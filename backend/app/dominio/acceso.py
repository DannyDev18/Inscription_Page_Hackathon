"""Quién entra, con qué permisos, y las cuentas de los organizadores.

Qué puede hacer cada rol está en las tablas roles y roles_permisos; aquí solo se comprueba.
"""

import hmac
import re
import unicodedata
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
    rol_nombre: str | None = None
    debe_cambiar_clave: bool = False
    permisos: frozenset[str] = frozenset()


def exigir(quien: Sesion | None, permiso: str) -> str:
    """Comprueba el permiso de un organizador y devuelve su identificador."""
    if quien is not None and permiso not in quien.permisos:
        raise SinPermiso()
    return exigir_organizador(quien)


def exigir_organizador(quien: Sesion | None) -> str:
    """Para lo que puede ver cualquier cuenta del panel."""
    if quien is None:
        raise SinSesion()
    if quien.organizador_id is None:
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
    parte = r"[^@\s,;<>\".]+"  # sin puntos: así no valen dos seguidos ni al principio o al final
    if len(limpio) > 254 or not re.fullmatch(rf"{parte}(\.{parte})*@({parte}\.)+[^@\s,;<>\".]{{2,}}", limpio):
        raise DatoInvalido("Revisa el correo: debe ser como nombre@uta.edu.ec.", campo="correo")
    return limpio


def limpiar_nombre(nombre: str) -> str:
    limpio = " ".join(nombre.split())
    if not 2 <= len(limpio) <= 80:
        raise DatoInvalido("Escribe el nombre de la persona, de 2 a 80 caracteres.", campo="nombre")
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
    bd.crear_sesion(r.seguridad.huella(token), r.ahora() + dura, r.ahora(), **dueno)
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
    if not fila or not correcta or not fila["activo"] or fila["pendiente"]:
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
    huella, ahora = r.seguridad.huella(token), r.ahora()
    with r.bd as bd:
        fila = bd.sesion(huella, ahora)
        # Basta con saber el minuto: no se escribe en la base en cada petición
        if fila and fila["organizador_id"] and ahora - fila["usada_en"] > timedelta(minutes=1):
            bd.usar_sesion(huella, ahora)
    if not fila:
        return None
    if fila["lider_correo"]:
        return Sesion(correo=fila["lider_correo"])
    return Sesion(
        correo=fila["correo"],
        organizador_id=str(fila["organizador_id"]),
        nombre=fila["nombre"],
        rol=fila["rol"],
        rol_nombre=fila["rol_nombre"],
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


def cambiar_nombre(r: Recursos, quien: Sesion | None, nombre: str) -> None:
    autor = exigir_organizador(quien)
    with r.bd as bd:
        bd.actualizar_organizador(autor, nombre=limpiar_nombre(nombre))
        bd.anotar(autor, "cambiar_nombre", "organizador", autor)


# --- Enlaces de un solo uso para crear o cambiar la contraseña ---


def _crear_enlace(r: Recursos, bd, cuenta: Fila, plantilla: str) -> str:
    """Encola el correo y devuelve el enlace. El correo guarda solo el identificador, como con los códigos."""
    enlace_id, ahora = str(uuid4()), r.ahora()
    vence = ahora + timedelta(hours=bd.parametros()["enlace_clave_horas"])
    bd.crear_enlace(enlace_id, str(cuenta["id"]), vence, ahora)
    datos = {"enlace_id": enlace_id, "nombre": cuenta["nombre"]}
    bd.encolar(f"enlace:{enlace_id}", cuenta["correo"], plantilla, datos)
    return r.seguridad.enlace_para(enlace_id)


def _leer_enlace(r: Recursos, bd, enlace: str) -> Fila:
    enlace_id = enlace.split(".")[0]
    if re.fullmatch(r"[0-9a-f-]{36}", enlace_id) and hmac.compare_digest(
        enlace.encode(), r.seguridad.enlace_para(enlace_id).encode()
    ):
        fila = bd.enlace(enlace_id, r.ahora())
        if fila:
            return fila
    raise DatoInvalido(
        "Este enlace ya se usó o venció. Pide uno nuevo.", campo="enlace", codigo="enlace_vencido"
    )


def ver_enlace(r: Recursos, enlace: str) -> Fila:
    with r.bd as bd:
        return _leer_enlace(r, bd, enlace) | {"clave_minimo": bd.parametros()["clave_minimo"]}


def recuperar_clave(r: Recursos, correo: str) -> None:
    """No informa si la cuenta existe. La contraseña actual sigue valiendo hasta que se cree otra."""
    correo = limpiar_correo(correo)
    with r.bd as bd:
        cuenta = bd.organizador_por_correo(correo)
        if cuenta and cuenta["activo"]:
            _crear_enlace(r, bd, cuenta, "invitacion" if cuenta["pendiente"] else "restablecer")


def crear_clave(r: Recursos, enlace: str, clave: str, anterior: str | None = None) -> tuple[str, timedelta]:
    """Abre la sesión sin pedir otro código: quien tiene el enlace ya demostró que recibe el correo."""
    with r.bd as bd:
        _leer_enlace(r, bd, enlace)
        minimo = bd.parametros()["clave_minimo"]
    cifrada = r.seguridad.cifrar_clave(validar_clave(clave, minimo))
    with r.bd as bd:
        fila = _leer_enlace(r, bd, enlace)
        bd.borrar_enlaces(fila["organizador_id"])
        cambios = {"clave_hash": cifrada, "debe_cambiar_clave": False, "pendiente": False}
        bd.actualizar_organizador(fila["organizador_id"], **cambios)
        bd.borrar_sesiones(organizador_id=fila["organizador_id"])
        horas = bd.parametros()["sesion_organizador_horas"]
        abierta = _abrir_sesion(r, bd, horas, anterior, organizador_id=fila["organizador_id"])
        bd.anotar(fila["organizador_id"], "crear_clave", "organizador", fila["organizador_id"])
        bd.anotar(fila["organizador_id"], "ingresar", "organizador", fila["organizador_id"])
    return abierta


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


def _enlace_a_mano(bd, enlace: str) -> str | None:
    """Quien administra entrega el enlace solo mientras no haya salido ningún correo."""
    return None if bd.salio_algun_correo() else enlace


def crear_cuenta(r: Recursos, quien: Sesion | None, correo: str, nombre: str, rol: str) -> str | None:
    """La persona elige su contraseña desde el enlace: nadie más la conoce."""
    autor = exigir(quien, "cuentas")
    correo, nombre = limpiar_correo(correo), limpiar_nombre(nombre)
    cifrada = r.seguridad.cifrar_clave(r.seguridad.nuevo_token())
    with r.bd as bd:
        _exigir_rol(bd, rol)
        if bd.equipo_de(correo):
            raise ConflictoDeEstado("Ese correo ya es de un líder de equipo.", campo="correo")
        nueva = bd.crear_organizador(correo, nombre, cifrada, rol, pendiente=True)
        bd.borrar_sesiones(lider_correo=correo)
        bd.anotar(autor, "crear_cuenta", "organizador", nueva, detalle={"rol": rol})
        cuenta = {"id": nueva, "correo": correo, "nombre": nombre}
        return _enlace_a_mano(bd, _crear_enlace(r, bd, cuenta, "invitacion"))


def restablecer_acceso(r: Recursos, quien: Sesion | None, cuenta_id: str) -> str | None:
    """Anula la contraseña y las sesiones de la persona, y le envía un enlace nuevo."""
    autor = exigir(quien, "cuentas")
    if cuenta_id == autor:
        raise ConflictoDeEstado("Para tu propia cuenta, usa Mi cuenta.")
    cifrada = r.seguridad.cifrar_clave(r.seguridad.nuevo_token())
    with r.bd as bd:
        bd.bloquear_accesos()
        cuenta = bd.organizador(cuenta_id)
        if not cuenta:
            raise NoEncontrado("Esa cuenta no existe.")
        if not cuenta["activo"]:
            raise ConflictoDeEstado("Primero activa la cuenta.")
        bd.actualizar_organizador(cuenta_id, clave_hash=cifrada, pendiente=True)
        bd.borrar_sesiones(organizador_id=cuenta_id)
        bd.borrar_enlaces(cuenta_id)
        bd.anotar(autor, "restablecer_acceso", "organizador", cuenta_id)
        return _enlace_a_mano(bd, _crear_enlace(r, bd, cuenta, "invitacion"))


def editar_cuenta(
    r: Recursos,
    quien: Sesion | None,
    cuenta_id: str,
    *,
    nombre: str | None = None,
    rol: str | None = None,
    activo: bool | None = None,
) -> None:
    autor = exigir(quien, "cuentas")
    nombre = limpiar_nombre(nombre) if nombre is not None else None
    pedidos = {"nombre": nombre, "rol": rol, "activo": activo}
    with r.bd as bd:
        bd.bloquear_accesos()
        cuenta = bd.organizador(cuenta_id)
        if not cuenta:
            raise NoEncontrado("Esa cuenta no existe.")
        cambios = {campo: v for campo, v in pedidos.items() if v is not None and v != cuenta[campo]}
        if not cambios:
            return
        if "rol" in cambios:
            _exigir_rol(bd, rol)
        bd.actualizar_organizador(cuenta_id, **cambios)
        _exigir_responsable(bd)
        if cuenta_id != autor and cambios.keys() & {"rol", "activo"}:
            bd.borrar_sesiones(organizador_id=cuenta_id)
        if activo is False:
            bd.borrar_enlaces(cuenta_id)
        detalle = {campo: v for campo, v in cambios.items() if campo != "nombre"}
        bd.anotar(autor, "editar_cuenta", "organizador", cuenta_id, detalle=detalle)


# --- Roles y permisos ---


def listar_roles(r: Recursos, quien: Sesion | None) -> Fila:
    exigir(quien, "cuentas")
    with r.bd as bd:
        return {"roles": bd.roles(), "permisos": bd.permisos()}


def identificador_de_rol(nombre: str, ocupados: set[str]) -> str:
    """Sale del nombre, sin tildes ni números. Si ya existe, se le agrega una letra."""
    sin_tildes = unicodedata.normalize("NFD", nombre.lower())
    base = re.sub(r"[^a-z]+", "_", "".join(c for c in sin_tildes if not unicodedata.combining(c))).strip("_")
    base = (base if len(base) > 1 else f"rol_{base}".strip("_"))[:28].strip("_")
    candidatos = [base, *(f"{base}_{letra}" for letra in "bcdefghijklmnopqrstuvwxyz")]
    libre = next((c for c in candidatos if c not in ocupados), None)
    if libre is None:
        raise ConflictoDeEstado("Hay demasiados roles con ese nombre. Usa otro.", campo="nombre")
    return libre


def _guardar_rol(bd, autor: str, rol_id: str, nombre: str, permisos: list[str], segundo_factor: bool) -> None:
    nombre = " ".join(nombre.split())
    if not 2 <= len(nombre) <= 60:
        raise DatoInvalido("Escribe el nombre del rol, de 2 a 60 caracteres.", campo="nombre")
    catalogo = {fila["id"]: fila["requiere"] for fila in bd.permisos()}
    elegidos = set(permisos)
    if elegidos - catalogo.keys():
        raise DatoInvalido("Ese permiso no existe.", campo="permisos")
    for permiso in permisos:  # aprobar pagos no sirve sin ver el comprobante, ni este sin ver el equipo
        while permiso := catalogo[permiso]:
            elegidos.add(permiso)
    if segundo_factor and not bd.salio_algun_correo():
        raise ConflictoDeEstado("Primero comprueba que los correos salen: sin ellos nadie podría entrar.")
    bd.guardar_rol(rol_id, nombre, sorted(elegidos), segundo_factor)
    _exigir_responsable(bd)
    detalle = {"permisos": sorted(elegidos), "segundo_factor": segundo_factor}
    bd.anotar(autor, "guardar_rol", "rol", rol_id, detalle=detalle)


def crear_rol(
    r: Recursos, quien: Sesion | None, nombre: str, permisos: list[str], segundo_factor: bool
) -> str:
    autor = exigir(quien, "cuentas")
    with r.bd as bd:
        bd.bloquear_accesos()
        rol_id = identificador_de_rol(nombre, {fila["id"] for fila in bd.roles()})
        _guardar_rol(bd, autor, rol_id, nombre, permisos, segundo_factor)
    return rol_id


def _rol(bd, rol_id: str) -> Fila:
    rol = next((fila for fila in bd.roles() if fila["id"] == rol_id), None)
    if not rol:
        raise NoEncontrado("Ese rol no existe.")
    return rol


def guardar_rol(
    r: Recursos, quien: Sesion | None, rol_id: str, nombre: str, permisos: list[str], segundo_factor: bool
) -> None:
    autor = exigir(quien, "cuentas")
    with r.bd as bd:
        bd.bloquear_accesos()
        rol = _rol(bd, rol_id)
        if rol["protegido"] and set(rol["permisos"]) - set(permisos):
            raise ConflictoDeEstado(f"El rol {rol['nombre']} conserva siempre todos sus permisos.")
        _guardar_rol(bd, autor, rol_id, nombre, permisos, segundo_factor)


def borrar_rol(r: Recursos, quien: Sesion | None, rol_id: str, pasar_a: str | None = None) -> None:
    autor = exigir(quien, "cuentas")
    with r.bd as bd:
        bd.bloquear_accesos()
        rol = _rol(bd, rol_id)
        if rol["protegido"]:
            raise ConflictoDeEstado(f"El rol {rol['nombre']} no se puede eliminar.")
        if rol["cuentas"]:
            if not pasar_a or pasar_a == rol_id:
                raise ConflictoDeEstado("Elige a qué rol pasan sus cuentas.", campo="pasar_a")
            _exigir_rol(bd, pasar_a)
            bd.mover_cuentas(rol_id, pasar_a)
        bd.borrar_rol(rol_id)
        _exigir_responsable(bd)
        bd.anotar(autor, "borrar_rol", "rol", rol_id, detalle={"cuentas_a": pasar_a})
