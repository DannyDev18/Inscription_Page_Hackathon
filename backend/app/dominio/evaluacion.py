"""Validación de repositorios, congelamiento de commits y evaluación con SkillProof.

El contrato con SkillProof (dirección, rutas, estados y códigos) está en la tabla integracion; aquí solo se
comprueba y se usa.
"""

import logging
import math
import re
from datetime import timedelta
from typing import Any

from app.dominio.acceso import Sesion, exigir
from app.dominio.errores import (
    ConflictoDeEstado,
    DatoInvalido,
    EntregaRechazada,
    EvaluadorNoDisponible,
    NoEncontrado,
    RepositorioNoVisible,
)
from app.dominio.puertos import Conexion, Evaluador, Fila, Recursos

registro = logging.getLogger(__name__)

REPOSITORIO = re.compile(
    r"https://github\.com/([A-Za-z0-9][A-Za-z0-9-]{0,38})/([A-Za-z0-9._-]{1,100}?)(?:\.git)?/?"
)
_UUID = re.compile(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
# Un dominio con https, sin usuario, puerto ni ruta. No admite IP ni nombres de contenedores
_DIRECCION = re.compile(r"https://(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}")
_RUTA = re.compile(r"(?:/[A-Za-z0-9._~-]+)+")
_CODIGO = re.compile(r"[a-z_]{1,40}")
_ESTADOS = ("enviada", "calificada", "error")  # los de la tabla evaluaciones
_MAX_NOMBRE = 200
_MAX_MOTIVO = 2000
_MAX_ERROR = 500
_MAX_SENAL = 60


def _lista(valor: str) -> list[str]:
    return [parte.strip() for parte in re.split(r"[,\n]", valor) if parte.strip()]


def _pares(valor: str) -> dict[str, str]:
    partes = (linea.partition("|") for linea in valor.splitlines() if linea.strip())
    return {codigo.strip(): texto.strip() for codigo, _, texto in partes}


def validar_ajuste(ajuste: Fila, valor: str) -> str:
    """Devuelve el valor limpio, o dice qué corregir. `ajuste` es una fila de la tabla integracion."""

    def falla(mensaje: str) -> DatoInvalido:
        return DatoInvalido(mensaje, campo=ajuste["clave"])

    valor, formato = valor.strip(), ajuste["formato"]
    if len(valor) > ajuste["maximo"]:
        raise falla(f"Usa {ajuste['maximo']} caracteres o menos.")
    if formato == "direccion":
        limpia = valor.lower().rstrip("/")
        if limpia and not _DIRECCION.fullmatch(limpia):
            raise falla("Escribe solo https:// y el dominio, como https://skillproof.ejemplo.com")
        return limpia
    if formato == "ruta":
        marca = f"{{{ajuste['marcador']}}}" if ajuste["marcador"] else None
        if marca and valor.count(marca) != 1:
            raise falla(f"La ruta debe llevar {marca} una vez.")
        sin_marca = valor.replace(marca, "x") if marca else valor
        if not _RUTA.fullmatch(sin_marca) or {".", ".."} & set(sin_marca.split("/")):
            raise falla("Escribe una ruta que empiece con /, sin espacios ni signos como ? o #.")
        return valor
    if formato == "lista":
        codigos = list(dict.fromkeys(_lista(valor)))
        if not codigos or not all(_CODIGO.fullmatch(codigo) for codigo in codigos):
            raise falla("Escribe códigos en minúsculas y separados por comas, como repo_not_found.")
        return ", ".join(codigos)
    pares = _pares(valor)
    if not pares or not all(_CODIGO.fullmatch(codigo) and texto for codigo, texto in pares.items()):
        raise falla("Escribe uno por línea, así: código | texto.")
    if formato == "estados":
        if not set(pares.values()) <= set(_ESTADOS):
            raise falla("Después de | va enviada, calificada o error.")
        if "calificada" not in pares.values():
            raise falla("Falta decir qué estado significa calificada.")
    return "\n".join(f"{codigo} | {texto}" for codigo, texto in pares.items())


def listar_integracion(r: Recursos, quien: Sesion | None) -> list[Fila]:
    exigir(quien, "seguridad")
    with r.bd as bd:
        return bd.lista_integracion()


def guardar_integracion(r: Recursos, quien: Sesion | None, valores: dict[str, str]) -> None:
    """Pide el permiso de seguridad: quien cambia la dirección decide a dónde viaja la clave."""
    autor = exigir(quien, "seguridad")
    with r.bd as bd:
        actuales = {ajuste["clave"]: ajuste for ajuste in bd.lista_integracion()}
        for clave, valor in valores.items():
            if clave not in actuales:
                raise NoEncontrado("Ese ajuste no existe.")
            antes, ahora = actuales[clave]["valor"], validar_ajuste(actuales[clave], valor)
            if ahora != antes:
                bd.guardar_integracion(clave, ahora)
                detalle = {"antes": antes, "ahora": ahora}
                bd.anotar(autor, "guardar_integracion", "integracion", clave, detalle=detalle)


def con_textos_de_alerta(bd: Any, entregas: list[Fila]) -> list[Fila]:
    """Pone en cada alerta el texto que tiene su señal en la tabla integracion."""
    textos = _pares(bd.integracion()["skillproof_senales"])
    for entrega in entregas:
        for alerta in entrega["alertas"]:
            alerta["texto"] = textos.get(alerta["senal"]) or textos.get("otra") or alerta["senal"]
    return entregas


def _leer_conexion(bd: Any) -> Conexion:
    valores = bd.integracion()
    return Conexion(
        url=valores["skillproof_url"],
        ruta_envio=valores["skillproof_ruta_envio"],
        ruta_cierre=valores["skillproof_ruta_cierre"],
        ruta_resultados=valores["skillproof_ruta_resultados"],
        ruta_comparacion=valores["skillproof_ruta_comparacion"],
        estados=_pares(valores["skillproof_estados"]),
        finales=frozenset(_lista(valores["skillproof_finales"])),
        rechazos=frozenset(_lista(valores["skillproof_rechazos"])),
        espera_segundos=bd.parametros()["skillproof_espera_segundos"],
    )


def validar_repositorio(url: str) -> str:
    coincidencia = REPOSITORIO.fullmatch(url.strip())
    if not coincidencia or coincidencia.group(2) in {".", ".."}:
        raise DatoInvalido(
            "Pega la dirección del repositorio, como https://github.com/usuario/proyecto",
            campo="repositorio_url",
        )
    dueno, nombre = coincidencia.groups()
    return f"https://github.com/{dueno}/{nombre}"


def congelar_commits(r: Recursos) -> None:
    """Fija el último commit de cada entrega al cierre, consultando GitHub fuera de toda transacción."""
    ahora = r.ahora()
    with r.bd as bd:
        parametros = bd.parametros()
        if not parametros["repositorio_github"]:
            return
        evento = bd.evento()
        if not evento or ahora <= evento.entrega_cierra or bd.evaluacion():
            return
        cierre = evento.entrega_cierra
        pendientes = bd.por_congelar(cierre)

    for entrega in pendientes:
        try:
            url = validar_repositorio(entrega["repositorio_url"])
            commit: str | None = r.repositorios.ultimo_commit(url, parametros["github_espera_segundos"])
            error: str | None = None
        except RepositorioNoVisible as fallo:
            commit, error = None, fallo.mensaje
        except DatoInvalido:
            commit, error = None, "El enlace no es un repositorio de GitHub."
        except Exception as fallo:
            registro.warning("No se pudo leer GitHub al congelar (%s)", type(fallo).__name__)
            return

        with r.bd as bd:
            bd.guardar_commit(entrega["id"], commit, error, ahora, cierre)


def _evaluacion_activa(bd: Any) -> bool:
    return bool(bd.integracion()["skillproof_url"]) and bool(bd.parametros()["repositorio_github"])


def _numero_finito(valor: Any) -> float | None:
    if isinstance(valor, bool) or not isinstance(valor, (int, float)):
        return None
    numero = float(valor)
    return numero if math.isfinite(numero) else None


def _texto_error(mensaje: str) -> str:
    return mensaje.strip()[:_MAX_ERROR]


def _enlace_comparacion(conexion: Conexion, evento: Fila) -> str | None:
    evento_id = evento.get("id")
    if not isinstance(evento_id, str) or not _UUID.fullmatch(evento_id):
        return None
    return conexion.url + conexion.ruta_comparacion.replace("{evento}", evento_id)


def _parsear_criterios(crudos: Any) -> list[Fila]:
    if not isinstance(crudos, list):
        return []
    salida: list[Fila] = []
    for item in crudos[:50]:
        if not isinstance(item, dict):
            continue
        nombre = item.get("name")
        peso = _numero_finito(item.get("weight"))
        if not isinstance(nombre, str) or not nombre.strip() or peso is None or not 0 <= peso <= 1000:
            continue
        nota_cruda = item.get("score")
        if nota_cruda is None:
            nota: int | None = None
        else:
            nota_num = _numero_finito(nota_cruda)
            if nota_num is None or not 1 <= nota_num <= 10 or not nota_num.is_integer():
                continue
            nota = int(nota_num)
        motivo_crudo = item.get("justification")
        motivo = motivo_crudo.strip()[:_MAX_MOTIVO] if isinstance(motivo_crudo, str) else ""
        salida.append(
            {
                "nombre": nombre.strip()[:_MAX_NOMBRE],
                "peso": round(peso, 1),
                "nota": nota,
                "motivo": motivo,
            }
        )
    return salida


def _parsear_alertas(crudos: Any, conocidos: set[str]) -> dict[str, list[Fila]] | None:
    if not isinstance(crudos, list):
        return None
    por_equipo: dict[str, list[Fila]] = {codigo: [] for codigo in conocidos}
    for item in crudos:
        if not isinstance(item, dict):
            continue
        a, b = item.get("a"), item.get("b")
        senal = item.get("signal")
        puntaje = _numero_finito(item.get("score"))
        if not isinstance(a, str) or not isinstance(b, str) or a == b:
            continue
        if a not in conocidos or b not in conocidos:
            continue
        if not isinstance(senal, str) or not senal.strip():
            continue
        if puntaje is None or not 0 <= puntaje <= 1:
            continue
        senal_limpia = senal.strip()[:_MAX_SENAL]
        puntaje_limpio = round(puntaje, 4)
        if len(por_equipo[a]) < 200:
            por_equipo[a].append({"codigo": b, "senal": senal_limpia, "puntaje": puntaje_limpio})
        if len(por_equipo[b]) < 200:
            por_equipo[b].append({"codigo": a, "senal": senal_limpia, "puntaje": puntaje_limpio})
    return por_equipo


def ver(r: Recursos, quien: Sesion | None) -> Fila:
    exigir(quien, "entregas")
    ahora = r.ahora()
    with r.bd as bd:
        activa = _evaluacion_activa(bd)
        evento = bd.evento()
        ev = bd.evaluacion()
        plazo_cerrado = bool(evento and ahora > evento.entrega_cierra)
        por_congelar = 0 if (ev or not evento) else len(bd.por_congelar(evento.entrega_cierra))
        sin_codigo = bd.equipos_sin_codigo(evento.entrega_cierra) if evento else []
        conteo = bd.conteo_evaluaciones()
    return {
        "activa": activa,
        "plazo_cerrado": plazo_cerrado,
        "por_congelar": por_congelar,
        "sin_codigo": sin_codigo,
        "pendientes": conteo.get("pendiente", 0),
        "enviadas": conteo.get("enviada", 0),
        "calificadas": conteo.get("calificada", 0),
        "fallidas": conteo.get("error", 0),
        "omitir_fallidas": bool(ev and ev["omitir_fallidas"]),
        "iniciada_en": ev["iniciada_en"] if ev else None,
        "cerrada_en": ev["cerrada_en"] if ev else None,
        "terminada_en": ev["terminada_en"] if ev else None,
        "enlace": ev["enlace"] if ev else None,
        "ultimo_error": ev["ultimo_error"] if ev else None,
    }


def ordenar(r: Recursos, quien: Sesion | None, accion: str) -> None:
    autor = exigir(quien, "entregas")
    if accion not in {"iniciar", "reintentar", "continuar", "consultar"}:
        raise DatoInvalido("Acción de evaluación no válida.", campo="accion")
    ahora = r.ahora()
    with r.bd as bd:
        bd.bloquear_evaluacion()
        ev = bd.evaluacion()
        if accion == "iniciar":
            if not _evaluacion_activa(bd):
                raise ConflictoDeEstado("La evaluación con SkillProof no está activa.")
            if ev is not None:
                raise ConflictoDeEstado("La evaluación ya fue iniciada.")
            evento = bd.evento()
            if not evento or ahora <= evento.entrega_cierra:
                raise ConflictoDeEstado("Todavía no cierra el plazo de entrega.")
            if bd.por_congelar(evento.entrega_cierra):
                raise ConflictoDeEstado("Todavía falta guardar el código de algunas entregas.")
            if not bd.crear_evaluacion(autor, ahora):
                raise ConflictoDeEstado("La evaluación ya fue iniciada.")
            if bd.crear_evaluaciones_pendientes(ahora) == 0:
                raise ConflictoDeEstado("No hay entregas con código para enviar a SkillProof.")
        elif accion == "reintentar":
            if ev is None:
                raise ConflictoDeEstado("La evaluación todavía no ha empezado.")
            if ev["cerrada_en"] is not None:
                raise ConflictoDeEstado("El envío a SkillProof ya está cerrado.")
            if ev["omitir_fallidas"]:
                raise ConflictoDeEstado("Ya se decidió continuar sin las entregas que fallaron.")
            bd.reintentar_evaluaciones(ahora)
        elif accion == "continuar":
            if ev is None:
                raise ConflictoDeEstado("La evaluación todavía no ha empezado.")
            if ev["cerrada_en"] is not None:
                raise ConflictoDeEstado("El envío a SkillProof ya está cerrado.")
            if bd.conteo_evaluaciones().get("enviada", 0) == 0:
                raise ConflictoDeEstado("Todavía no hay entregas enviadas para continuar.")
            bd.omitir_fallidas_evaluacion()
        else:
            if ev is None or ev["cerrada_en"] is None:
                raise ConflictoDeEstado("La evaluación todavía no se ha cerrado en SkillProof.")
            bd.reabrir_consulta_evaluacion()
        bd.anotar(autor, f"evaluacion_{accion}", "evaluacion", "1")


def enviar_siguiente_entrega(r: Recursos, evaluador: Evaluador) -> bool:
    """Envía una entrega y dice si conviene seguir con otra. No deja una transacción abierta durante la red.

    Si SkillProof no responde, la ronda se corta: insistir con las demás haría esperar a los correos.
    """
    ahora = r.ahora()
    with r.bd as bd:
        ev = bd.evaluacion()
        conexion = _leer_conexion(bd)
        if not ev or ev["cerrada_en"] is not None or not conexion.url:
            return False
        parametros = bd.parametros()
        maximo = parametros["evaluacion_intentos"]
        fila = bd.tomar_evaluacion(ahora)
        if not fila:
            return False
        intentos = fila["intentos"] + 1
        espera = timedelta(minutes=min(2 ** (intentos - 1), parametros["evaluacion_espera_minutos"]))
        bd.reservar_evaluacion(fila["entrega_id"], intentos, ahora + espera, ahora)

    try:
        repositorio = validar_repositorio(fila["repositorio_url"])
    except DatoInvalido:
        repositorio = fila["repositorio_url"]

    responde = True
    try:
        evaluador.enviar(conexion, fila["codigo"], repositorio, fila["commit_sha"])
    except EntregaRechazada as error:
        estado, detalle_error = "error", _texto_error(error.mensaje)
        registro.warning("SkillProof rechazó una entrega (%s)", detalle_error)
    except EvaluadorNoDisponible as error:
        responde = False
        estado = "error" if intentos >= maximo else "pendiente"
        detalle_error = _texto_error(error.mensaje)
        registro.warning("SkillProof no disponible al enviar una entrega (%s)", detalle_error)
    except Exception as error:
        responde = False
        estado = "error" if intentos >= maximo else "pendiente"
        detalle_error = type(error).__name__
        registro.warning("Fallo inesperado al enviar una entrega a SkillProof (%s)", detalle_error)
    else:
        estado, detalle_error = "enviada", None

    with r.bd as bd:
        bd.registrar_envio(fila["entrega_id"], estado, detalle_error, r.ahora())
        bd.error_evaluacion(None if responde else detalle_error)
    return responde


def cerrar_envio(r: Recursos, evaluador: Evaluador) -> None:
    """Cierra el envío en SkillProof cuando no quedan pendientes ni fallidas sin omitir."""
    with r.bd as bd:
        ev = bd.evaluacion()
        conexion = _leer_conexion(bd)
        if not ev or ev["cerrada_en"] is not None or not conexion.url:
            return
        conteo = bd.conteo_evaluaciones()
        pendientes = conteo.get("pendiente", 0)
        enviadas = conteo.get("enviada", 0)
        fallidas = conteo.get("error", 0)
        if pendientes > 0 or enviadas == 0:
            return
        if fallidas > 0 and not ev["omitir_fallidas"]:
            return

    try:
        evaluador.cerrar(conexion, enviadas)
    except (EntregaRechazada, EvaluadorNoDisponible) as error:
        detalle = _texto_error(error.mensaje)
        registro.warning("No se pudo cerrar la evaluación en SkillProof (%s)", detalle)
        with r.bd as bd:
            bd.error_evaluacion(detalle)
        return
    except Exception as error:
        detalle = type(error).__name__
        registro.warning("Fallo inesperado al cerrar la evaluación en SkillProof (%s)", detalle)
        with r.bd as bd:
            bd.error_evaluacion(detalle)
        return

    with r.bd as bd:
        bd.cerrar_evaluacion(r.ahora())


def actualizar_resultados(r: Recursos, evaluador: Evaluador) -> None:
    """Consulta y guarda los resultados de SkillProof solo entre cerrada_en y terminada_en."""
    with r.bd as bd:
        ev = bd.evaluacion()
        conexion = _leer_conexion(bd)
        if not ev or ev["cerrada_en"] is None or ev["terminada_en"] is not None or not conexion.url:
            return

    try:
        respuesta = evaluador.resultados(conexion)
    except (EntregaRechazada, EvaluadorNoDisponible) as error:
        detalle = _texto_error(error.mensaje)
        registro.warning("No se pudo consultar resultados en SkillProof (%s)", detalle)
        with r.bd as bd:
            bd.error_evaluacion(detalle)
        return
    except Exception as error:
        detalle = type(error).__name__
        registro.warning("Fallo inesperado al consultar resultados en SkillProof (%s)", detalle)
        with r.bd as bd:
            bd.error_evaluacion(detalle)
        return

    evento_sp = respuesta.get("event")
    if not isinstance(evento_sp, dict):
        registro.warning("Respuesta de SkillProof sin datos del evento")
        with r.bd as bd:
            bd.error_evaluacion("la respuesta no trae los datos del evento")
        return

    estado_evento = evento_sp.get("status")
    terminado = isinstance(estado_evento, str) and estado_evento in conexion.finales
    enlace = _enlace_comparacion(conexion, evento_sp)
    aviso: str | None = None
    similitud_lista = respuesta.get("similarity_ready") is True
    entregas_sp = respuesta.get("submissions")
    incompleta = not isinstance(entregas_sp, list)

    ahora = r.ahora()
    with r.bd as bd:
        ev = bd.evaluacion()
        if not ev or ev["cerrada_en"] is None or ev["terminada_en"] is not None:
            return
        por_codigo = bd.entregas_evaluacion()
        alertas_por_codigo = _parsear_alertas(respuesta.get("similarity"), set(por_codigo))
        if similitud_lista and alertas_por_codigo is None:
            incompleta = True

        actualizadas: set[str] = set()
        if isinstance(entregas_sp, list):
            for item in entregas_sp:
                if not isinstance(item, dict):
                    incompleta = True
                    continue
                codigo = item.get("external_ref")
                if not isinstance(codigo, str) or codigo not in por_codigo:
                    continue
                estado_sp = item.get("status")
                estado = conexion.estados.get(estado_sp) if isinstance(estado_sp, str) else None
                if estado is None:
                    incompleta = True
                    if isinstance(estado_sp, str) and _CODIGO.fullmatch(estado_sp):
                        aviso = f"estado desconocido «{estado_sp}»; agrégalo en Seguridad y límites"
                    continue
                total_crudo = item.get("total")
                total_num = _numero_finito(total_crudo)
                total = round(total_num, 1) if total_num is not None and 0 <= total_num <= 100 else None
                if total_crudo is not None and total is None:  # nulo sí vale: puede no haber nota de la IA
                    incompleta = True
                    aviso = f"la nota de {codigo} no es un número de 0 a 100"
                    continue
                if estado == "enviada":
                    incompleta = True
                criterios = _parsear_criterios(item.get("criteria"))
                error_crudo = item.get("error")
                if estado == "error":
                    error_entrega: str | None = (
                        error_crudo.strip()[:_MAX_ERROR]
                        if isinstance(error_crudo, str) and error_crudo.strip()
                        else estado_sp
                    )
                else:
                    error_entrega = None
                alertas = alertas_por_codigo[codigo] if alertas_por_codigo is not None else None
                bd.guardar_resultado_evaluacion(
                    por_codigo[codigo],
                    estado,
                    error_entrega,
                    total if estado == "calificada" else None,
                    criterios,
                    alertas,
                    ahora,
                )
                actualizadas.add(codigo)

        if alertas_por_codigo is not None:
            for codigo, alertas in alertas_por_codigo.items():
                if codigo not in actualizadas and alertas:
                    bd.guardar_alertas_evaluacion(por_codigo[codigo], alertas, ahora)

        terminar = terminado and similitud_lista and not incompleta
        bd.actualizar_estado_evaluacion(enlace, terminar, aviso, ahora)
