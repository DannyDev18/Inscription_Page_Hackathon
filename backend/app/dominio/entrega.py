"""Avisos, reto, entregas, fechas del evento y textos de la página."""

import logging
import re
from datetime import datetime
from pathlib import PurePath
from uuid import uuid4

from app.dominio.acceso import Sesion, exigir, exigir_lider
from app.dominio.errores import (
    ArchivoMuyGrande,
    ConflictoDeEstado,
    DatoInvalido,
    NoEncontrado,
    RepositorioNoVisible,
    SinPermiso,
)
from app.dominio.evaluacion import con_textos_de_alerta, validar_repositorio
from app.dominio.fases import Evento, entrega_a_tiempo, validar_evento
from app.dominio.mensajes import encolar_aviso
from app.dominio.pagos import tipo_real
from app.dominio.puertos import Fila, Recursos

registro = logging.getLogger(__name__)

MAX_PRESENTACION = 10 * 1024 * 1024
MAX_ADJUNTO = 10 * 1024 * 1024
MAX_IMAGEN = 5 * 1024 * 1024
MAX_ADJUNTOS = 10

_OFFICE = "application/vnd.openxmlformats-officedocument"
# Extensión: tipo con que se sirve y primeros bytes que debe tener. Sin firma, tiene que ser texto
ADJUNTOS: dict[str, tuple[str, bytes | None]] = {
    ".pdf": ("application/pdf", b"%PDF-"),
    ".png": ("image/png", b"\x89PNG\r\n\x1a\n"),
    ".jpg": ("image/jpeg", b"\xff\xd8\xff"),
    ".zip": ("application/zip", b"PK"),
    ".xlsx": (f"{_OFFICE}.spreadsheetml.sheet", b"PK"),
    ".docx": (f"{_OFFICE}.wordprocessingml.document", b"PK"),
    ".csv": ("text/csv", None),
    ".json": ("application/json", None),
    ".txt": ("text/plain", None),
}


def _texto(valor: str, campo: str, maximo: int, mensaje: str) -> str:
    limpio = valor.strip()
    if not 3 <= len(limpio) <= maximo:
        raise DatoInvalido(mensaje, campo=campo)
    return limpio


def validar_url(url: str | None, campo: str, *, obligatoria: bool = False) -> str | None:
    limpia = (url or "").strip()
    if not limpia and not obligatoria:
        return None
    if len(limpia) > 500 or not re.fullmatch(r"https://[^\s/<>\"']+\.[^\s<>\"']+", limpia):
        raise DatoInvalido("Escribe un enlace completo que empiece con https://", campo=campo)
    return limpia


# --- Fechas y costo ---


def guardar_evento(r: Recursos, quien: Sesion | None, evento: Evento) -> Evento:
    autor = exigir(quien, "evento")
    validar_evento(evento)
    with r.bd as bd:
        antes = bd.evento()
        if antes and evento.entrega_cierra != antes.entrega_cierra:
            bd.bloquear_evaluacion()
            if bd.evaluacion():
                raise ConflictoDeEstado(
                    "No puedes cambiar la hora límite de entrega porque la evaluación ya empezó.",
                    campo="entrega_cierra",
                    codigo="evaluacion_iniciada",
                )
        bd.guardar_evento(evento)
        nuevo = evento.como_dict()
        viejo = antes.como_dict() if antes else {}
        cambios = {k: [str(viejo.get(k)), str(v)] for k, v in nuevo.items() if viejo.get(k) != v}
        bd.anotar(autor, "cambiar_evento", "evento", "1", detalle=cambios)
        reto = bd.reto()
        if antes and reto and reto["liberado_en"] and evento.entrega_cierra != antes.entrega_cierra:
            bd.crear_aviso(
                autor,
                titulo="Cambió la hora límite de entrega",
                cuerpo="La organización cambió la hora límite para todos los equipos. Mírala en tu panel.",
                solo_confirmados=True,
                publicado_en=r.ahora(),
                programado_para=None,
                enviar_correo=False,
            )
    return evento


# --- Textos de la página, fotos y límites ---


def parece_ejemplo(valor: str) -> bool:
    return bool(re.search(r"(?<!por )\bejemplos?\b", valor, re.IGNORECASE))


def _ordenar_lineas(formato: str, valor: str) -> str:
    """Una línea por elemento, sin líneas vacías; en los pares, "título | detalle"."""
    lineas = [" ".join(linea.split()) for linea in valor.splitlines() if linea.strip()]
    if formato == "lista":
        return "\n".join(lineas)
    partes = [[p.strip() for p in linea.split("|", 1)] for linea in lineas]
    return "\n".join(" | ".join(filter(None, par)) if par[0] else f"| {par[-1]}" for par in partes)


def validar_texto(ficha: Fila, valor: str, confirmado: bool) -> str:
    clave, formato = ficha["clave"], ficha["formato"]
    valor = valor.strip() if formato in ("texto", "imagen") else _ordenar_lineas(formato, valor)
    if len(valor) > ficha["maximo"]:
        raise DatoInvalido(f"Este texto va hasta {ficha['maximo']} caracteres.", campo=clave)
    if any(linea.startswith("|") for linea in valor.splitlines()):
        raise DatoInvalido("Completa la primera columna de cada fila.", campo=clave)
    if confirmado and not valor:
        raise DatoInvalido("Escribe el texto antes de mostrarlo en la web.", campo=clave)
    if confirmado and ficha["publico"] and parece_ejemplo(valor):
        raise DatoInvalido(
            "Todavía es un texto de ejemplo. Escribe el definitivo antes de mostrarlo en la web.", campo=clave
        )
    return valor


def listar_contenido(r: Recursos, quien: Sesion | None) -> list[Fila]:
    exigir(quien, "contenido")
    with r.bd as bd:
        return [
            fila | {"de_ejemplo": fila["publico"] and fila["confirmado"] and parece_ejemplo(fila["valor"])}
            for fila in bd.contenido()
        ]


def guardar_contenido(r: Recursos, quien: Sesion | None, textos: list[Fila]) -> None:
    """Se guardan todos los que cambiaron o ninguno. El error dice en qué texto está."""
    autor = exigir(quien, "contenido")
    with r.bd as bd:
        fichas = {fila["clave"]: fila for fila in bd.contenido()}
        for texto in textos:
            ficha = fichas.get(texto["clave"])
            if not ficha:
                raise NoEncontrado("Ese texto no existe.")
            clave, confirmado = ficha["clave"], texto["confirmado"]
            if not ficha["publico"]:  # no se muestra en la web: no hay nada que confirmar
                confirmado = bool(texto["valor"].strip())
            valor = validar_texto(ficha, texto["valor"], confirmado)
            if (valor, confirmado) == (ficha["valor"], ficha["confirmado"]):
                continue
            bd.guardar_version(ficha, autor, r.ahora())
            bd.guardar_contenido(clave, valor, confirmado)
            bd.anotar(autor, "guardar_contenido", "contenido", clave, detalle={"confirmado": confirmado})


def historial_contenido(r: Recursos, quien: Sesion | None, clave: str) -> list[Fila]:
    exigir(quien, "contenido")
    with r.bd as bd:
        return bd.versiones(clave)


def subir_imagen(r: Recursos, quien: Sesion | None, contenido: bytes) -> str:
    autor = exigir(quien, "contenido")
    if len(contenido) > MAX_IMAGEN:
        raise ArchivoMuyGrande("La foto pesa más de 5 MB. Sube una más liviana.", campo="archivo")
    contenido, tipo = r.limpiar_imagen(contenido)
    imagen_id = str(uuid4())
    with r.bd as bd:
        bd.crear_imagen(imagen_id, f"imagenes/{imagen_id}", tipo, len(contenido), autor)
        bd.anotar(autor, "subir_imagen", "imagen", imagen_id)
        r.archivos.mover(r.archivos.guardar_temporal(contenido), f"imagenes/{imagen_id}")
    return imagen_id


def ver_imagen(r: Recursos, imagen_id: str) -> tuple[bytes, str]:
    """Pública: solo hay fotos que alguien subió para la página."""
    with r.bd as bd:
        fila = bd.imagen(imagen_id)
    if not fila:
        raise NoEncontrado("Esa imagen no existe.")
    return r.archivos.leer(fila["ruta"]), fila["tipo_mime"]


def listar_parametros(r: Recursos, quien: Sesion | None) -> list[Fila]:
    exigir(quien, "seguridad")
    with r.bd as bd:
        return bd.lista_parametros()


def guardar_parametros(r: Recursos, quien: Sesion | None, valores: dict[str, int]) -> None:
    autor = exigir(quien, "seguridad")
    with r.bd as bd:
        actuales = {p["clave"]: p for p in bd.lista_parametros()}
        for clave, valor in valores.items():
            actual = actuales.get(clave)
            if not actual:
                raise NoEncontrado("Ese límite no existe.")
            if not actual["minimo"] <= valor <= actual["maximo"]:
                raise DatoInvalido(f"El valor va de {actual['minimo']} a {actual['maximo']}.", campo=clave)
            if valor != actual["valor"]:
                bd.guardar_parametro(clave, valor)
                detalle = {"antes": actual["valor"], "ahora": valor}
                bd.anotar(autor, "guardar_parametro", "parametro", clave, detalle=detalle)


# --- Avisos ---


def avisos_del_lider(r: Recursos, quien: Sesion | None) -> list[Fila]:
    correo = exigir_lider(quien)
    with r.bd as bd:
        equipo = bd.equipo_de(correo)
        if not equipo:
            return []
        return bd.avisos_publicados(confirmado=equipo["estado"] == "confirmada")


def listar_avisos(r: Recursos, quien: Sesion | None) -> list[Fila]:
    exigir(quien, "avisos")
    with r.bd as bd:
        return bd.avisos()


def alcance_avisos(r: Recursos, quien: Sesion | None) -> Fila:
    exigir(quien, "avisos")
    with r.bd as bd:
        totales = bd.totales()
    return {"todos": sum(totales.values()), "confirmados": totales.get("confirmada", 0)}


def guardar_aviso(
    r: Recursos,
    quien: Sesion | None,
    titulo: str,
    cuerpo: str,
    *,
    solo_confirmados: bool,
    publicar: bool,
    enviar_correo: bool = False,
    programado_para: datetime | None = None,
    aviso_id: str | None = None,
) -> None:
    autor, ahora = exigir(quien, "avisos"), r.ahora()
    titulo = _texto(titulo, "titulo", 80, "Escribe un título de 3 a 80 caracteres.")
    cuerpo = _texto(cuerpo, "cuerpo", 2000, "Escribe el aviso, de 3 a 2000 caracteres.")
    if publicar:
        programado_para = None
    elif programado_para and programado_para <= ahora:
        raise DatoInvalido("Elige una hora futura, o publica ahora.", campo="programado_para")
    with r.bd as bd:
        anterior = bd.aviso(aviso_id) if aviso_id else None
        if aviso_id and not anterior:
            raise NoEncontrado("Ese aviso no existe.")
        aviso = {
            "titulo": titulo,
            "cuerpo": cuerpo,
            "solo_confirmados": solo_confirmados,
            "publicado_en": ((anterior and anterior["publicado_en"]) or ahora) if publicar else None,
            "programado_para": programado_para,
            "enviar_correo": enviar_correo,
        }
        if aviso_id:
            bd.actualizar_aviso(aviso_id, **aviso)
        else:
            aviso_id = bd.crear_aviso(autor, **aviso)
        if publicar and enviar_correo:
            encolar_aviso(bd, aviso | {"id": aviso_id})
        accion = "publicar_aviso" if publicar else "programar_aviso" if programado_para else "guardar_aviso"
        bd.anotar(autor, accion, "aviso", aviso_id)


def borrar_aviso(r: Recursos, quien: Sesion | None, aviso_id: str) -> None:
    autor = exigir(quien, "avisos")
    with r.bd as bd:
        if not bd.borrar_aviso(aviso_id):
            raise NoEncontrado("Ese aviso no existe.")
        bd.anotar(autor, "borrar_aviso", "aviso", aviso_id)


# --- Reto ---


def validar_enlaces(enlaces: list[Fila]) -> list[Fila]:
    limpios = []
    for enlace in enlaces:
        nombre = " ".join(enlace["nombre"].split())
        if not 1 <= len(nombre) <= 80:
            raise DatoInvalido("Cada enlace necesita un nombre de hasta 80 caracteres.", campo="enlaces")
        limpios.append({"nombre": nombre, "url": validar_url(enlace["url"], "enlaces", obligatoria=True)})
    if len(limpios) > MAX_ADJUNTOS:
        raise DatoInvalido(f"El reto lleva hasta {MAX_ADJUNTOS} enlaces.", campo="enlaces")
    return limpios


def tipo_adjunto(nombre: str, contenido: bytes) -> str:
    """El tipo sale de esta lista, nunca de lo que diga el navegador, y el contenido debe corresponder."""
    tipo, firma = ADJUNTOS.get(PurePath(nombre).suffix.lower().replace(".jpeg", ".jpg"), (None, None))
    if tipo and contenido:
        if firma is not None and contenido.startswith(firma):
            return tipo
        if firma is None and b"\0" not in contenido:
            return tipo
    raise DatoInvalido(
        "Sube un PDF, una imagen, un ZIP, un Excel, un Word, o datos en CSV, JSON o TXT.",
        campo="archivo",
        codigo="tipo_no_valido",
    )


def _con_archivos(bd, reto: Fila | None) -> Fila | None:
    return reto | {"archivos": bd.archivos_reto()} if reto else None


def ver_reto_admin(r: Recursos, quien: Sesion | None) -> Fila:
    exigir(quien, "reto")
    with r.bd as bd:
        evento = bd.evento()
        return {
            "inicia": evento.inicia if evento else None,
            "confirmados": bd.totales().get("confirmada", 0),
            "reto": _con_archivos(bd, bd.reto()),
        }


def guardar_reto(
    r: Recursos, quien: Sesion | None, titulo: str, cuerpo: str, enlaces: list[Fila], automatico: bool
) -> None:
    autor = exigir(quien, "reto")
    titulo = _texto(titulo, "titulo", 200, "Escribe el título del reto, de 3 a 200 caracteres.")
    cuerpo = _texto(cuerpo, "cuerpo", 50_000, "Escribe el reto.")
    enlaces = validar_enlaces(enlaces)
    with r.bd as bd:
        actual = bd.reto()
        if automatico != bool(actual and actual["automatico"]):
            exigir(quien, "liberar_reto")  # dejarlo programado también es publicarlo
        bd.guardar_reto(titulo, cuerpo, enlaces, automatico)
        bd.anotar(autor, "guardar_reto", "reto", "1", detalle={"automatico": automatico})


def _liberar(bd, autor: str | None, ahora: datetime) -> None:
    if not bd.liberar_reto(autor, ahora):
        raise ConflictoDeEstado("El reto ya estaba publicado.")
    bd.encolar_a_equipos("reto", "reto", {}, solo_confirmados=True)
    bd.anotar(autor, "liberar_reto", "reto", "1")


def liberar_reto(r: Recursos, quien: Sesion | None) -> None:
    autor = exigir(quien, "liberar_reto")
    ahora = r.ahora()
    with r.bd as bd:
        evento = bd.evento()
        if not evento or ahora < evento.inicia:
            raise ConflictoDeEstado(
                "El reto se publica cuando empiece el evento.", codigo="evento_no_iniciado"
            )
        if not bd.reto():
            raise ConflictoDeEstado("Primero escribe el reto.")
        _liberar(bd, autor, ahora)


def liberar_a_la_hora(r: Recursos) -> None:
    """La llama el proceso de tareas: publica el reto si quedó programado y el evento ya empezó."""
    ahora = r.ahora()
    with r.bd as bd:
        evento, reto = bd.evento(), bd.reto()
        if evento and evento.inicia <= ahora <= evento.termina and reto and reto["automatico"]:
            if not reto["liberado_en"]:
                _liberar(bd, None, ahora)


def subir_archivo_reto(r: Recursos, quien: Sesion | None, nombre: str, contenido: bytes) -> None:
    autor = exigir(quien, "reto")
    nombre = " ".join(PurePath(nombre.replace("\\", "/")).name.split())[-120:]
    if len(contenido) > MAX_ADJUNTO:
        raise ArchivoMuyGrande("El archivo pesa más de 10 MB.", campo="archivo")
    tipo = tipo_adjunto(nombre, contenido)
    ruta = f"reto/{uuid4()}"
    with r.bd as bd:
        if len(bd.archivos_reto()) >= MAX_ADJUNTOS:
            raise ConflictoDeEstado(f"El reto lleva hasta {MAX_ADJUNTOS} archivos.", campo="archivo")
        archivo_id = bd.crear_archivo_reto(nombre, ruta, tipo, len(contenido))
        bd.anotar(autor, "subir_archivo_reto", "reto_archivo", archivo_id)
        r.archivos.mover(r.archivos.guardar_temporal(contenido), ruta)


def borrar_archivo_reto(r: Recursos, quien: Sesion | None, archivo_id: str) -> None:
    autor = exigir(quien, "reto")
    with r.bd as bd:
        ruta = bd.borrar_archivo_reto(archivo_id)
        if not ruta:
            raise NoEncontrado("Ese archivo no existe.")
        bd.anotar(autor, "borrar_archivo_reto", "reto_archivo", archivo_id)
    r.archivos.borrar(ruta)


def _leer_archivo_reto(r: Recursos, fila: Fila | None) -> tuple[bytes, str, str]:
    if not fila:
        raise NoEncontrado("Ese archivo no existe.")
    return r.archivos.leer(fila["ruta"]), fila["tipo_mime"], fila["nombre"]


def ver_archivo_reto_admin(r: Recursos, quien: Sesion | None, archivo_id: str) -> tuple[bytes, str, str]:
    exigir(quien, "reto")
    with r.bd as bd:
        fila = bd.archivo_reto(archivo_id)
    return _leer_archivo_reto(r, fila)


def ver_archivo_reto(r: Recursos, quien: Sesion | None, archivo_id: str) -> tuple[bytes, str, str]:
    """Con las mismas tres condiciones que el texto del reto."""
    correo = exigir_lider(quien)
    with r.bd as bd:
        _equipo_en_evento(bd, correo, r.ahora())
        fila = bd.archivo_reto(archivo_id)
    return _leer_archivo_reto(r, fila)


def _equipo_en_evento(bd, correo: str, ahora, *, bloquear: bool = True) -> tuple[Fila, Evento, Fila]:
    """Las tres condiciones: equipo confirmado, evento iniciado y reto liberado."""
    equipo = bd.equipo_de(correo, bloquear=bloquear)
    if not equipo or equipo["estado"] != "confirmada":
        raise SinPermiso("Tu equipo todavía no está confirmado.", codigo="equipo_no_confirmado")
    evento, reto = bd.evento(), bd.reto()
    if not evento or ahora < evento.inicia or not reto or not reto["liberado_en"]:
        raise NoEncontrado("El reto todavía no está disponible.", codigo="reto_no_disponible")
    return equipo, evento, reto


def ver_reto(r: Recursos, quien: Sesion | None) -> Fila:
    correo = exigir_lider(quien)
    with r.bd as bd:
        _, _, reto = _equipo_en_evento(bd, correo, r.ahora())
        return _con_archivos(bd, reto)


# --- Entregas ---


def mis_entregas(r: Recursos, quien: Sesion | None) -> list[Fila]:
    correo = exigir_lider(quien)
    with r.bd as bd:
        equipo, _, _ = _equipo_en_evento(bd, correo, r.ahora())
        return bd.entregas_de(equipo["id"])


def entregar_proyecto(
    r: Recursos,
    quien: Sesion | None,
    repositorio: str,
    proyecto: str | None,
    presentacion_url: str | None,
    presentacion: bytes | None,
) -> None:
    correo = exigir_lider(quien)
    ahora = r.ahora()  # la hora de llegada, antes de consultar GitHub y guardar el archivo
    repositorio = validar_url(repositorio, "repositorio_url", obligatoria=True)
    proyecto = validar_url(proyecto, "proyecto_url")
    enlace = validar_url(presentacion_url, "presentacion_url")
    if bool(enlace) == bool(presentacion):
        raise DatoInvalido("Sube la presentación en PDF o pega su enlace, solo uno.", campo="presentacion")
    if presentacion:
        if len(presentacion) > MAX_PRESENTACION:
            raise ArchivoMuyGrande("La presentación pesa más de 10 MB.", campo="presentacion")
        if tipo_real(presentacion) != "application/pdf":
            raise DatoInvalido(
                "La presentación debe ser un PDF.", campo="presentacion", codigo="tipo_no_valido"
            )
    with r.bd as bd:
        parametros = bd.parametros()
        exigir_github = bool(parametros["repositorio_github"])
        if exigir_github:
            _, evento, _ = _equipo_en_evento(bd, correo, ahora, bloquear=False)
            if not entrega_a_tiempo(evento, ahora):
                raise ConflictoDeEstado("La hora límite de entrega ya pasó.", codigo="entrega_cerrada")
    commit: str | None = None
    if exigir_github:
        repositorio = validar_repositorio(repositorio)
        try:
            commit = r.repositorios.ultimo_commit(repositorio, parametros["github_espera_segundos"])
        except RepositorioNoVisible as error:
            raise RepositorioNoVisible(error.mensaje, campo="repositorio_url") from None
        except Exception as error:
            registro.warning("No se pudo comprobar GitHub al entregar (%s)", type(error).__name__)
    temporal = r.archivos.guardar_temporal(presentacion) if presentacion else None
    ruta = None
    try:
        with r.bd as bd:
            equipo, evento, _ = _equipo_en_evento(bd, correo, ahora)
            if not entrega_a_tiempo(evento, ahora):
                raise ConflictoDeEstado("La hora límite de entrega ya pasó.", codigo="entrega_cerrada")
            if exigir_github:
                # Pudo empezar mientras GitHub respondía: esta versión ya no se evaluaría
                bd.bloquear_evaluacion()
                if bd.evaluacion():
                    raise ConflictoDeEstado(
                        "La evaluación ya empezó: esta versión no se pudo recibir.", codigo="entrega_cerrada"
                    )
            ruta = f"{equipo['id']}/{uuid4()}" if temporal else None
            entrega_id = bd.crear_entrega(equipo["id"], repositorio, proyecto, enlace, ruta, ahora, commit)
            bd.anotar(None, "entregar_proyecto", "entrega", entrega_id, equipo_id=equipo["id"])
            if temporal:
                r.archivos.mover(temporal, ruta)
    except Exception:
        for sobra in filter(None, (temporal, ruta)):
            r.archivos.borrar(sobra)
        raise


def listar_entregas(r: Recursos, quien: Sesion | None) -> list[Fila]:
    exigir(quien, "entregas")
    with r.bd as bd:
        return con_textos_de_alerta(bd, bd.ultimas_entregas())


def resumen_entregas(r: Recursos, quien: Sesion | None) -> Fila:
    """Quiénes faltan. Las tardías no existen: el servidor las rechaza."""
    exigir(quien, "entregas")
    with r.bd as bd:
        evento = bd.evento()
        return {
            "ahora": r.ahora(),
            "inicia": evento.inicia if evento else None,
            "entrega_cierra": evento.entrega_cierra if evento else None,
            "confirmados": bd.totales().get("confirmada", 0),
            "faltan": bd.equipos_sin_entrega(),
        }


def recordar_entregas(r: Recursos, quien: Sesion | None) -> int:
    """Un correo por equipo y por hora como máximo, aunque se pulse varias veces."""
    autor, ahora = exigir(quien, "entregas"), r.ahora()
    with r.bd as bd:
        evento = bd.evento()
        if not evento or not entrega_a_tiempo(evento, ahora):
            raise ConflictoDeEstado("El recordatorio se envía mientras se puede entregar.")
        equipos = bd.equipos_sin_entrega()
        for equipo in equipos:
            datos = {"nombre": equipo["equipo"], "cierra": evento.entrega_cierra.isoformat()}
            clave = f"falta_entrega:{ahora:%Y%m%d%H}:{equipo['equipo_id']}"
            bd.encolar(clave, equipo["lider_correo"], "recordatorio_entrega", datos)
        bd.anotar(autor, "recordar_entregas", "entregas", None, detalle={"equipos": len(equipos)})
    return len(equipos)


def revisar_entrega(r: Recursos, quien: Sesion | None, entrega_id: str, notas: str, revisada: bool) -> None:
    autor = exigir(quien, "entregas")
    if len(notas) > 5000:
        raise DatoInvalido("Las notas van hasta 5000 caracteres.", campo="notas")
    with r.bd as bd:
        if not bd.revisar_entrega(entrega_id, notas.strip() or None, r.ahora() if revisada else None):
            raise NoEncontrado("Esa entrega no existe.")
        bd.anotar(autor, "revisar_entrega", "entrega", entrega_id)


def ver_presentacion(r: Recursos, quien: Sesion | None, entrega_id: str) -> bytes:
    exigir(quien, "entregas")
    with r.bd as bd:
        ruta = bd.ruta_presentacion(entrega_id)
    if not ruta:
        raise NoEncontrado("Esa entrega no tiene un PDF.")
    return r.archivos.leer(ruta)
