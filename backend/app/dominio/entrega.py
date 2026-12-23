"""Avisos, reto, entregas y fechas del evento."""

import re
from uuid import uuid4

from app.dominio.acceso import Sesion, exigir, exigir_lider
from app.dominio.errores import ArchivoMuyGrande, ConflictoDeEstado, DatoInvalido, NoEncontrado, SinPermiso
from app.dominio.fases import Evento, entrega_a_tiempo, validar_evento
from app.dominio.pagos import tipo_real
from app.dominio.puertos import Fila, Recursos

MAX_PRESENTACION = 10 * 1024 * 1024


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
        bd.guardar_evento(evento)
        nuevo = evento.como_dict()
        viejo = antes.como_dict() if antes else {}
        cambios = {k: [str(viejo.get(k)), str(v)] for k, v in nuevo.items() if viejo.get(k) != v}
        bd.anotar(autor, "cambiar_evento", "evento", "1", detalle=cambios)
        reto = bd.reto()
        if antes and reto and reto["liberado_en"] and evento.entrega_cierra != antes.entrega_cierra:
            bd.crear_aviso(
                "Cambió la hora límite de entrega",
                "La organización cambió la hora límite para todos los equipos. Mírala en tu panel.",
                True,
                r.ahora(),
                autor,
            )
    return evento


# --- Textos de la página y parámetros ---


def listar_contenido(r: Recursos, quien: Sesion | None) -> list[Fila]:
    exigir(quien, "contenido")
    with r.bd as bd:
        return bd.contenido()


def guardar_contenido(r: Recursos, quien: Sesion | None, clave: str, valor: str, confirmado: bool) -> None:
    autor = exigir(quien, "contenido")
    valor = valor.strip()
    if confirmado and not valor:
        raise DatoInvalido("Escribe el texto antes de publicarlo.", campo="valor")
    with r.bd as bd:
        if not bd.guardar_contenido(clave, valor, confirmado):
            raise NoEncontrado("Ese texto no existe.")
        bd.anotar(autor, "guardar_contenido", "contenido", clave, detalle={"confirmado": confirmado})


def listar_parametros(r: Recursos, quien: Sesion | None) -> list[Fila]:
    exigir(quien, "evento")
    with r.bd as bd:
        return bd.lista_parametros()


def guardar_parametro(r: Recursos, quien: Sesion | None, clave: str, valor: int) -> None:
    autor = exigir(quien, "evento")
    with r.bd as bd:
        actual = next((p for p in bd.lista_parametros() if p["clave"] == clave), None)
        if not actual:
            raise NoEncontrado("Ese parámetro no existe.")
        if not actual["minimo"] <= valor <= actual["maximo"]:
            raise DatoInvalido(f"El valor va de {actual['minimo']} a {actual['maximo']}.", campo="valor")
        bd.guardar_parametro(clave, valor)
        bd.anotar(
            autor, "guardar_parametro", "parametro", clave, detalle={"antes": actual["valor"], "ahora": valor}
        )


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


def guardar_aviso(
    r: Recursos,
    quien: Sesion | None,
    titulo: str,
    cuerpo: str,
    *,
    solo_confirmados: bool,
    publicar: bool,
    enviar_correo: bool = False,
    aviso_id: str | None = None,
) -> None:
    autor = exigir(quien, "avisos")
    titulo = _texto(titulo, "titulo", 120, "Escribe un título de 3 a 120 caracteres.")
    cuerpo = _texto(cuerpo, "cuerpo", 5000, "Escribe el aviso.")
    with r.bd as bd:
        if aviso_id:
            anterior = bd.aviso(aviso_id)
            if not anterior:
                raise NoEncontrado("Ese aviso no existe.")
            publicado = (anterior["publicado_en"] or r.ahora()) if publicar else None
            bd.actualizar_aviso(aviso_id, titulo, cuerpo, solo_confirmados, publicado)
        else:
            aviso_id = bd.crear_aviso(
                titulo, cuerpo, solo_confirmados, r.ahora() if publicar else None, autor
            )
        if publicar and enviar_correo:
            bd.encolar_a_equipos(
                f"aviso:{aviso_id}", "aviso", {"titulo": titulo, "cuerpo": cuerpo}, solo_confirmados
            )
        bd.anotar(autor, "publicar_aviso" if publicar else "guardar_aviso", "aviso", aviso_id)


# --- Reto ---


def ver_reto_admin(r: Recursos, quien: Sesion | None) -> Fila | None:
    exigir(quien, "reto")
    with r.bd as bd:
        return bd.reto()


def guardar_reto(r: Recursos, quien: Sesion | None, titulo: str, cuerpo: str) -> None:
    autor = exigir(quien, "reto")
    titulo = _texto(titulo, "titulo", 200, "Escribe el título del reto.")
    cuerpo = _texto(cuerpo, "cuerpo", 50_000, "Escribe el reto.")
    with r.bd as bd:
        bd.guardar_reto(titulo, cuerpo)
        bd.anotar(autor, "guardar_reto", "reto", "1")


def liberar_reto(r: Recursos, quien: Sesion | None) -> None:
    autor = exigir(quien, "reto")
    ahora = r.ahora()
    with r.bd as bd:
        evento = bd.evento()
        if not evento or ahora < evento.inicia:
            raise ConflictoDeEstado(
                "El reto se libera cuando empiece el evento.", codigo="evento_no_iniciado"
            )
        if not bd.reto():
            raise ConflictoDeEstado("Primero escribe el reto.")
        if not bd.liberar_reto(autor, ahora):
            raise ConflictoDeEstado("El reto ya estaba liberado.")
        bd.encolar_a_equipos("reto", "reto", {}, solo_confirmados=True)
        bd.anotar(autor, "liberar_reto", "reto", "1")


def _equipo_en_evento(bd, correo: str, ahora) -> tuple[Fila, Evento, Fila]:
    """Las tres condiciones: equipo confirmado, evento iniciado y reto liberado."""
    equipo = bd.equipo_de(correo, bloquear=True)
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
        return reto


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
    ahora = r.ahora()  # la hora de llegada, antes de guardar el archivo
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
    temporal = r.archivos.guardar_temporal(presentacion) if presentacion else None
    ruta = None
    try:
        with r.bd as bd:
            equipo, evento, _ = _equipo_en_evento(bd, correo, ahora)
            if not entrega_a_tiempo(evento, ahora):
                raise ConflictoDeEstado("La hora límite de entrega ya pasó.", codigo="entrega_cerrada")
            ruta = f"{equipo['id']}/{uuid4()}" if temporal else None
            entrega_id = bd.crear_entrega(equipo["id"], repositorio, proyecto, enlace, ruta, ahora)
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
        return bd.ultimas_entregas()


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
