"""Inscripción de equipos: datos, reglas y casos de uso."""

import re
import secrets
import unicodedata
from dataclasses import dataclass, field

from app.dominio.acceso import Sesion, exigir, exigir_lider, limpiar_correo
from app.dominio.errores import ConflictoDeEstado, DatoInvalido, NoEncontrado
from app.dominio.fases import Evento, exigir_inscripcion_abierta, plazo_comprobante
from app.dominio.puertos import Fila, Recursos

ESTADOS = ("pendiente", "en_revision", "confirmada", "rechazada")
POR_PAGINA = 25


@dataclass(frozen=True)
class DatosEquipo:
    nombre: str
    universidad: str
    semestre: int
    lider_nombre: str
    lider_celular: str
    integrantes: list[str] = field(default_factory=list)


def juntar_espacios(texto: str) -> str:
    visible = "".join(c if c.isprintable() else " " for c in unicodedata.normalize("NFC", texto))
    return " ".join(visible.split())


def normalizar_nombre(nombre: str) -> str:
    sin_tildes = "".join(c for c in unicodedata.normalize("NFD", nombre) if not unicodedata.combining(c))
    return juntar_espacios(sin_tildes).casefold()


def normalizar_celular(celular: str) -> str:
    limpio = re.sub(r"[\s().-]", "", celular)
    limpio = re.sub(r"^\+5939", "09", limpio)
    if not re.fullmatch(r"09[0-9]{8}", limpio):
        raise DatoInvalido("Escribe un celular que empiece con 09 y tenga 10 dígitos.", campo="lider_celular")
    return limpio


def _solo(texto: str, signos: str) -> bool:
    return all(c.isalnum() or c in signos for c in texto)


def _letras(texto: str) -> int:
    return sum(c.isalpha() for c in texto)


def validar_persona(nombre: str, campo: str) -> str:
    """Letras de cualquier alfabeto, con apóstrofo o guion por dentro, y dos palabras de dos letras o más."""
    limpio = juntar_espacios(nombre)
    palabras = limpio.split()
    formadas = all(re.fullmatch(r"[^\W\d_]+(['’-][^\W\d_]+)*", palabra) for palabra in palabras)
    if not formadas or sum(_letras(p) >= 2 for p in palabras) < 2:
        raise DatoInvalido("Escribe al menos un nombre y un apellido, sin números.", campo=campo)
    if len(limpio) > 120:
        raise DatoInvalido("El nombre va hasta 120 caracteres.", campo=campo)
    return limpio


def validar_nombre(nombre: str) -> str:
    limpio = juntar_espacios(nombre)
    if not 2 <= len(limpio) <= 40 or not _letras(limpio):
        raise DatoInvalido("Usa de 2 a 40 caracteres, con al menos una letra.", campo="nombre")
    if not _solo(limpio, " .-_&"):
        raise DatoInvalido("Usa solo letras, números, espacios y los signos . - _ &", campo="nombre")
    return limpio


def validar_universidad(escrita: str, catalogo: str = "") -> str:
    """Por nombre o por siglas devuelve el nombre oficial; si no está en la lista, vale la que se escriba."""
    limpia = juntar_espacios(escrita)
    buscada = normalizar_nombre(limpia)
    for linea in catalogo.splitlines():
        oficial, _, siglas = (parte.strip() for parte in linea.partition("|"))
        if buscada and buscada in (normalizar_nombre(oficial), normalizar_nombre(siglas)):
            return oficial
    if _letras(limpia) < 3 or len(limpia) > 120 or not _solo(limpia, " .,-'’&()"):
        raise DatoInvalido("Elige tu universidad de la lista.", campo="universidad")
    return limpia


def validar_integrantes(lider: str, integrantes: list[str]) -> list[str]:
    limpios = [validar_persona(n, f"integrantes.{i}") for i, n in enumerate(integrantes)]
    vistos = {normalizar_nombre(lider)}
    for i, nombre in enumerate(limpios):
        if normalizar_nombre(nombre) in vistos:
            raise DatoInvalido("Esta persona ya está en el equipo.", campo=f"integrantes.{i}")
        vistos.add(normalizar_nombre(nombre))
    return limpios


def validar_equipo(datos: DatosEquipo, evento: Evento, catalogo: str = "") -> DatosEquipo:
    nombre = validar_nombre(datos.nombre)
    universidad = validar_universidad(datos.universidad, catalogo)
    if not 1 <= datos.semestre <= 10:
        raise DatoInvalido("Elige el semestre.", campo="semestre")
    lider = validar_persona(datos.lider_nombre, "lider_nombre")
    celular = normalizar_celular(datos.lider_celular)
    personas = len(datos.integrantes) + 1
    if personas > evento.max_integrantes:
        raise DatoInvalido(
            f"El equipo puede tener hasta {evento.max_integrantes} personas.", campo="integrantes"
        )
    if personas < evento.min_integrantes:
        raise DatoInvalido(
            f"El equipo necesita al menos {evento.min_integrantes} personas.", campo="integrantes"
        )
    integrantes = validar_integrantes(lider, datos.integrantes)
    return DatosEquipo(nombre, universidad, datos.semestre, lider, celular, integrantes)


def _nombre_repetido() -> ConflictoDeEstado:
    return ConflictoDeEstado(
        "Ya hay un equipo con ese nombre. Prueba otro.", campo="nombre", codigo="nombre_repetido"
    )


def nombre_disponible(r: Recursos, nombre: str, quien: Sesion | None = None) -> bool:
    with r.bd as bd:
        propio = bd.equipo_de(quien.correo) if quien and not quien.organizador_id else None
        return not bd.nombre_ocupado(normalizar_nombre(nombre), propio["id"] if propio else None)


def _codigo_libre(bd) -> str:
    for _ in range(50):
        codigo = f"HS-{secrets.randbelow(10000):04d}"
        if not bd.codigo_ocupado(codigo):
            return codigo
    raise ConflictoDeEstado("No pudimos generar el código. Intenta de nuevo.")


def inscribir_equipo(r: Recursos, quien: Sesion | None, datos: DatosEquipo, *, acepta: bool) -> Fila:
    correo = exigir_lider(quien)
    with r.bd as bd:
        evento = exigir_inscripcion_abierta(bd.evento(), r.ahora())
        if not acepta:
            raise DatoInvalido("Debes aceptar para inscribir al equipo.", campo="acepta")
        textos = bd.textos()
        limpio = validar_equipo(datos, evento, textos["universidades"])
        if bd.equipo_de(correo):
            raise ConflictoDeEstado(
                "Ya inscribiste un equipo con este correo. Entra a tu panel.",
                campo="lider_correo",
                codigo="correo_repetido",
            )
        norma = normalizar_nombre(limpio.nombre)
        if bd.nombre_ocupado(norma):
            raise _nombre_repetido()
        equipo_id = bd.crear_equipo(_codigo_libre(bd), norma, correo, limpio, r.ahora())
        bd.guardar_integrantes(equipo_id, limpio.integrantes)
        bd.aceptar(equipo_id, "reglas_y_datos", textos["version_textos"], r.ahora())
        bd.anotar(None, "inscribir_equipo", "equipo", equipo_id, equipo_id=equipo_id)
    return ver_equipo(r, quien)


def ver_equipo(r: Recursos, quien: Sesion | None) -> Fila:
    correo = exigir_lider(quien)
    ahora = r.ahora()
    with r.bd as bd:
        equipo = bd.equipo_de(correo)
        if not equipo:
            raise NoEncontrado("Todavía no has inscrito un equipo.", codigo="sin_equipo")
        evento = bd.evento()
        ultimo = next(iter(bd.comprobantes_de(equipo["id"])), None)
        equipo["integrantes"] = bd.integrantes(equipo["id"])
        gracia = bd.parametros()["gracia_rechazo_horas"]
    rechazado = equipo["estado"] == "rechazada" and ultimo
    plazo = plazo_comprobante(evento, equipo["estado"], ultimo["revisado_en"] if ultimo else None, gracia)
    return equipo | {
        "motivo_rechazo": ultimo["motivo_rechazo"] if rechazado else None,
        "plazo_comprobante": plazo,
        "puede_subir": equipo["estado"] in ("pendiente", "rechazada") and ahora <= plazo,
        "puede_corregir": ahora <= evento.inscripcion_cierra,
    }


def corregir_equipo(r: Recursos, quien: Sesion | None, datos: DatosEquipo) -> Fila:
    correo = exigir_lider(quien)
    with r.bd as bd:
        evento = bd.evento()
        equipo = bd.equipo_de(correo, bloquear=True)
        if not equipo or not evento:
            raise NoEncontrado("Todavía no has inscrito un equipo.", codigo="sin_equipo")
        if r.ahora() > evento.inscripcion_cierra:
            raise ConflictoDeEstado("El plazo para corregir datos ya cerró.", codigo="inscripcion_cerrada")
        limpio = validar_equipo(datos, evento, bd.textos()["universidades"])
        norma = normalizar_nombre(limpio.nombre)
        if bd.nombre_ocupado(norma, equipo["id"]):
            raise _nombre_repetido()
        bd.actualizar_equipo(equipo["id"], norma, limpio, r.ahora())
        bd.guardar_integrantes(equipo["id"], limpio.integrantes)
        bd.anotar(None, "corregir_equipo", "equipo", equipo["id"], equipo_id=equipo["id"])
    return ver_equipo(r, quien)


def retirar_equipo(r: Recursos, quien: Sesion | None) -> None:
    correo = exigir_lider(quien)
    with r.bd as bd:
        equipo = bd.equipo_de(correo, bloquear=True)
        if not equipo:
            raise NoEncontrado("Todavía no has inscrito un equipo.", codigo="sin_equipo")
        bd.borrar_equipo(equipo["id"], correo)
        bd.anotar(None, "retirar_equipo", "equipo", equipo["id"], equipo_id=equipo["id"])
    r.archivos.borrar_equipo(equipo["id"])


def listar_equipos(
    r: Recursos,
    quien: Sesion | None,
    buscar: str = "",
    estado: str | None = None,
    orden: str = "prioridad",
    pagina: int = 1,
) -> Fila:
    exigir(quien, "ver_equipos")
    if estado is not None and estado not in ESTADOS:
        raise DatoInvalido("Ese estado no existe.", campo="estado")
    with r.bd as bd:
        filas = bd.listar_equipos(
            juntar_espacios(buscar), estado, orden, POR_PAGINA, (pagina - 1) * POR_PAGINA
        )
        return {
            "totales": bd.totales(),
            "equipos": filas,
            "encontrados": filas[0]["encontrados"] if filas else 0,
            "por_pagina": POR_PAGINA,
        }


def detalle_equipo(r: Recursos, quien: Sesion | None, equipo_id: str) -> Fila:
    exigir(quien, "ver_equipos")
    with r.bd as bd:
        equipo = bd.equipo(equipo_id)
        if not equipo:
            raise NoEncontrado("Ese equipo no existe.")
        comprobantes = bd.comprobantes_de(equipo_id)
        for fila in comprobantes:
            fila["repetido_en"] = bd.repetidos("sha256", fila["sha256"], equipo_id)
            fila["numero_repetido_en"] = bd.repetidos("numero_norm", fila["numero_norm"], equipo_id)
        return equipo | {
            "integrantes": bd.integrantes(equipo_id),
            "comprobantes": comprobantes,
            "historial": bd.historial(equipo_id),
            "correos": bd.correos_de(equipo["lider_correo"]),
            "aceptacion": bd.aceptacion(equipo_id),
            "motivos_rechazo": bd.textos()["motivos_rechazo"].splitlines(),
        }


def exportar_equipos(r: Recursos, quien: Sesion | None) -> bytes:
    autor = exigir(quien, "exportar_equipos")
    with r.bd as bd:
        filas = bd.listar_equipos("", None)
        todos = bd.integrantes_por_equipo()
        bd.anotar(autor, "descargar_excel", "equipos", None, detalle={"filas": len(filas)})
    return r.excel([fila | {"integrantes": todos.get(fila["id"], [])} for fila in filas])


def cambiar_correo_lider(r: Recursos, quien: Sesion | None, equipo_id: str, correo: str) -> None:
    autor = exigir(quien, "corregir_equipos")
    correo = limpiar_correo(correo)
    with r.bd as bd:
        equipo = bd.equipo(equipo_id)
        if not equipo:
            raise NoEncontrado("Ese equipo no existe.")
        if bd.organizador_por_correo(correo):
            raise ConflictoDeEstado("Ese correo es de un organizador.", campo="correo")
        if bd.equipo_de(correo):
            raise ConflictoDeEstado(
                "Ese correo ya tiene un equipo.", campo="correo", codigo="correo_repetido"
            )
        bd.cambiar_correo(equipo_id, correo)
        bd.borrar_sesiones(lider_correo=equipo["lider_correo"])
        bd.anotar(autor, "cambiar_correo_lider", "equipo", equipo_id, equipo_id=equipo_id)
