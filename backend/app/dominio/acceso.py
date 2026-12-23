"""Quién entra, con qué permisos, y las cuentas de los organizadores.

Qué puede hacer cada rol está en las tablas roles y roles_permisos; aquí solo se comprueba.
"""

import hmac
import re
from dataclasses import dataclass
from datetime import timedelta
from uuid import uuid4

from app.dominio.errores import ConflictoDeEstado, DatoInvalido, NoEncontrado, SinPermiso, SinSesion
from app.dominio.puertos import Fila, Recursos


@dataclass(frozen=True)
class Sesion:
    correo: str
    organizador_id: str | None = None
    nombre: str | None = None
    rol: str | None = None
    debe_cambiar_clave: bool = False
    permisos: frozenset[str] = frozenset()


def exigir(quien: Sesion | None, permiso: str) -> str:
    """Comprueba el permiso de un organizador y devuelve su identificador."""
    if quien is None:
        raise SinSesion()
    if quien.organizador_id is None or permiso not in quien.permisos:
        raise SinPermiso()
    if quien.debe_cambiar_clave:
        raise SinPermiso("Cambia tu contraseña antes de continuar.", codigo="cambiar_clave")
    return quien.organizador_id


def exigir_lider(quien: Sesion | None) -> str:
    if quien is None:
        raise SinSesion()
    if quien.organizador_id is not None:
        raise SinPermiso()
    return quien.correo


def limpiar_correo(correo: str) -> str:
    limpio = correo.strip().lower()
    if len(limpio) > 254 or not re.fullmatch(r"[^@\s,;<>\"]+@[^@\s,;<>\"]+\.[^@\s,;<>\".]{2,}", limpio):
        raise DatoInvalido("Escribe un correo completo, como nombre@uta.edu.ec.", campo="correo")
    return limpio


def validar_clave(clave: str, minimo: int, campo: str = "clave") -> str:
    if not minimo <= len(clave) <= 200:
        raise DatoInvalido(f"La contraseña debe tener {minimo} caracteres o más.", campo=campo)
    return clave


def _crear_codigo(r: Recursos, bd, correo: str) -> None:
    ahora = r.ahora()
    codigo_id = str(uuid4())
    huella = r.seguridad.huella(r.seguridad.codigo_para(codigo_id))
    vence = ahora + timedelta(minutes=bd.parametros()["codigo_minutos"])
    bd.crear_codigo(codigo_id, correo, huella, vence, ahora)
    # El correo lleva solo el identificador: el código nunca se guarda en claro
    bd.encolar(f"codigo:{codigo_id}", correo, "codigo", {"codigo_id": codigo_id})


def _gastar_codigo(r: Recursos, bd, correo: str, codigo: str) -> bool:
    """Un código sirve una vez. El intento fallido se cuenta en la misma transacción."""
    ahora = r.ahora()
    fila = bd.ultimo_codigo(correo)
    if not fila or fila["usado_en"] or fila["vence_en"] <= ahora:
        return False
    if fila["intentos"] >= bd.parametros()["codigo_intentos"]:
        return False
    if not hmac.compare_digest(fila["codigo_hash"], r.seguridad.huella(codigo.strip())):
        bd.sumar_intento(fila["id"])
        return False
    bd.usar_codigo(fila["id"], ahora)
    return True


def _codigo_incorrecto() -> DatoInvalido:
    return DatoInvalido("El código no es correcto o ya venció. Pide uno nuevo.", campo="codigo")


def pedir_codigo(r: Recursos, correo: str) -> None:
    """No informa si el correo existe ni si pertenece a un organizador."""
    correo = limpiar_correo(correo)
    with r.bd as bd:
        if not bd.organizador_por_correo(correo):
            _crear_codigo(r, bd, correo)


def _abrir_sesion(r: Recursos, bd, horas: int, anterior: str | None, **dueno: str) -> tuple[str, timedelta]:
    if anterior:  # no se dejan abiertas sesiones que el navegador ya no usa
        bd.borrar_sesion(r.seguridad.huella(anterior))
    token, dura = r.seguridad.nuevo_token(), timedelta(hours=horas)
    bd.crear_sesion(r.seguridad.huella(token), r.ahora() + dura, **dueno)
    return token, dura


def entrar_lider(r: Recursos, correo: str, codigo: str, anterior: str | None = None) -> tuple[str, timedelta]:
    correo = limpiar_correo(correo)
    abierta = None
    with r.bd as bd:
        # Un organizador no puede saltarse su contraseña entrando con código
        if not bd.organizador_por_correo(correo) and _gastar_codigo(r, bd, correo, codigo):
            horas = bd.parametros()["sesion_lider_horas"]
            abierta = _abrir_sesion(r, bd, horas, anterior, lider_correo=correo)
    if abierta is None:  # fuera de la transacción, para que el intento fallido quede guardado
        raise _codigo_incorrecto()
    return abierta


def entrar_organizador(
    r: Recursos, correo: str, clave: str, codigo: str | None = None, anterior: str | None = None
) -> tuple[str, timedelta]:
    correo = correo.strip().lower()
    with r.bd as bd:
        fila = bd.organizador_por_correo(correo)
    # Se verifica aunque no exista, para tardar lo mismo
    correcta = r.seguridad.clave_correcta(clave, fila["clave_hash"] if fila else None)
    if not fila or not correcta or not fila["activo"]:
        raise SinSesion("El correo o la contraseña no son correctos.", codigo="ingreso_incorrecto")
    abierta = None
    with r.bd as bd:
        if fila["segundo_factor"] and not codigo:
            _crear_codigo(r, bd, correo)
        elif not fila["segundo_factor"] or _gastar_codigo(r, bd, correo, codigo or ""):
            quien, horas = str(fila["id"]), bd.parametros()["sesion_organizador_horas"]
            abierta = _abrir_sesion(r, bd, horas, anterior, organizador_id=quien)
            bd.anotar(quien, "ingresar", "organizador", quien)
    if abierta is None and not codigo:
        raise SinSesion(
            "Te enviamos un código a tu correo. Escríbelo para entrar.", codigo="codigo_requerido"
        )
    if abierta is None:
        raise _codigo_incorrecto()
    return abierta


def sesion_actual(r: Recursos, token: str | None) -> Sesion | None:
    if not token:
        return None
    with r.bd as bd:
        fila = bd.sesion(r.seguridad.huella(token), r.ahora())
    if not fila:
        return None
    if fila["lider_correo"]:
        return Sesion(correo=fila["lider_correo"])
    return Sesion(
        correo=fila["correo"],
        organizador_id=str(fila["organizador_id"]),
        nombre=fila["nombre"],
        rol=fila["rol"],
        debe_cambiar_clave=fila["debe_cambiar_clave"],
        permisos=frozenset(fila["permisos"]),
    )


def salir(r: Recursos, token: str | None) -> None:
    if token:
        with r.bd as bd:
            bd.borrar_sesion(r.seguridad.huella(token))


def cambiar_clave(r: Recursos, quien: Sesion | None, token: str, actual: str, nueva: str) -> None:
    if quien is None:
        raise SinSesion()
    if quien.organizador_id is None:
        raise SinPermiso()
    with r.bd as bd:
        fila = bd.organizador(quien.organizador_id)
        minimo = bd.parametros()["clave_minimo"]
    validar_clave(nueva, minimo, "nueva")
    if not r.seguridad.clave_correcta(actual, fila["clave_hash"]):
        raise DatoInvalido("La contraseña actual no es correcta.", campo="actual")
    if actual == nueva:
        raise DatoInvalido("La contraseña nueva debe ser distinta.", campo="nueva")
    cifrada = r.seguridad.cifrar_clave(nueva)
    with r.bd as bd:
        bd.actualizar_organizador(quien.organizador_id, clave_hash=cifrada, debe_cambiar_clave=False)
        bd.borrar_sesiones(organizador_id=quien.organizador_id, excepto=r.seguridad.huella(token))
        bd.anotar(quien.organizador_id, "cambiar_clave", "organizador", quien.organizador_id)


def crear_primer_admin(r: Recursos, correo: str, clave: str) -> bool:
    """Solo si todavía no hay ningún organizador."""
    with r.bd as bd:
        if bd.organizadores():
            return False
        rol, minimo = bd.rol_con_permiso("cuentas"), bd.parametros()["clave_minimo"]
    correo = limpiar_correo(correo)
    cifrada = r.seguridad.cifrar_clave(validar_clave(clave, minimo))
    with r.bd as bd:
        bd.crear_organizador(correo, "Administración", cifrada, rol)
    return True


def _exigir_rol(bd, rol: str) -> None:
    if rol not in {fila["id"] for fila in bd.roles()}:
        raise DatoInvalido("Elige un rol.", campo="rol")


def _exigir_responsable(bd) -> None:
    """Se llama al final de cada cambio: si nadie pudiera gestionar cuentas, no se guarda."""
    if not bd.hay_quien_pueda("cuentas"):
        raise ConflictoDeEstado("Tiene que quedar al menos una cuenta activa que gestione cuentas.")


def listar_cuentas(r: Recursos, quien: Sesion | None) -> list[Fila]:
    exigir(quien, "cuentas")
    with r.bd as bd:
        return bd.organizadores()


def crear_cuenta(r: Recursos, quien: Sesion | None, correo: str, nombre: str, rol: str, clave: str) -> None:
    autor = exigir(quien, "cuentas")
    correo = limpiar_correo(correo)
    nombre = " ".join(nombre.split())
    if not 2 <= len(nombre) <= 120:
        raise DatoInvalido("Escribe el nombre de la persona.", campo="nombre")
    with r.bd as bd:
        minimo = bd.parametros()["clave_minimo"]
        _exigir_rol(bd, rol)
    cifrada = r.seguridad.cifrar_clave(validar_clave(clave, minimo))
    with r.bd as bd:
        if bd.equipo_de(correo):
            raise ConflictoDeEstado("Ese correo ya es de un líder de equipo.", campo="correo")
        nueva = bd.crear_organizador(correo, nombre, cifrada, rol)
        bd.borrar_sesiones(lider_correo=correo)
        bd.anotar(autor, "crear_cuenta", "organizador", nueva, detalle={"rol": rol})


def editar_cuenta(
    r: Recursos,
    quien: Sesion | None,
    cuenta_id: str,
    *,
    rol: str | None = None,
    activo: bool | None = None,
    clave: str | None = None,
) -> None:
    autor = exigir(quien, "cuentas")
    cambios: dict[str, object] = {}
    if rol is not None:
        cambios["rol"] = rol
    if activo is not None:
        cambios["activo"] = activo
    if clave is not None:
        with r.bd as bd:
            minimo = bd.parametros()["clave_minimo"]
        cifrada = r.seguridad.cifrar_clave(validar_clave(clave, minimo))
        cambios |= {"clave_hash": cifrada, "debe_cambiar_clave": True}
    if not cambios:
        return
    with r.bd as bd:
        if not bd.organizador(cuenta_id):
            raise NoEncontrado()
        if rol is not None:
            _exigir_rol(bd, rol)
        bd.bloquear_accesos()
        bd.actualizar_organizador(cuenta_id, **cambios)
        _exigir_responsable(bd)
        if cuenta_id != autor:
            bd.borrar_sesiones(organizador_id=cuenta_id)
        detalle = {"rol": rol, "activo": activo, "clave_nueva": clave is not None}
        bd.anotar(autor, "editar_cuenta", "organizador", cuenta_id, detalle=detalle)


# --- Roles y permisos ---


def listar_roles(r: Recursos, quien: Sesion | None) -> Fila:
    exigir(quien, "cuentas")
    with r.bd as bd:
        return {"roles": bd.roles(), "permisos": bd.permisos()}


def guardar_rol(
    r: Recursos, quien: Sesion | None, rol_id: str, nombre: str, permisos: list[str], segundo_factor: bool
) -> None:
    autor = exigir(quien, "cuentas")
    nombre = " ".join(nombre.split())
    if not re.fullmatch(r"[a-z][a-z_]{1,29}", rol_id):
        raise DatoInvalido("El identificador lleva solo letras minúsculas y guion bajo.", campo="id")
    if not 2 <= len(nombre) <= 60:
        raise DatoInvalido("Escribe el nombre del rol.", campo="nombre")
    with r.bd as bd:
        bd.bloquear_accesos()
        if set(permisos) - {fila["id"] for fila in bd.permisos()}:
            raise DatoInvalido("Ese permiso no existe.", campo="permisos")
        if segundo_factor and not bd.salio_algun_correo():
            raise ConflictoDeEstado("Primero comprueba que los correos salen: sin ellos nadie podría entrar.")
        bd.guardar_rol(rol_id, nombre, sorted(set(permisos)), segundo_factor)
        _exigir_responsable(bd)
        detalle = {"permisos": sorted(set(permisos)), "segundo_factor": segundo_factor}
        bd.anotar(autor, "guardar_rol", "rol", rol_id, detalle=detalle)


def borrar_rol(r: Recursos, quien: Sesion | None, rol_id: str) -> None:
    autor = exigir(quien, "cuentas")
    with r.bd as bd:
        if any(cuenta["rol"] == rol_id for cuenta in bd.organizadores()):
            raise ConflictoDeEstado("Hay cuentas con ese rol. Cámbialas primero.")
        if not bd.borrar_rol(rol_id):
            raise NoEncontrado("Ese rol no existe.")
        bd.anotar(autor, "borrar_rol", "rol", rol_id)
