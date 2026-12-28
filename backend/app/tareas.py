"""Proceso de tareas periódicas y pruebas de correo."""

import argparse
import logging
import signal
from collections.abc import Callable, Iterable, Sequence
from threading import Event
from time import monotonic

from app.ajustes import Ajustes, ConfiguracionInvalida, obtener_ajustes
from app.dominio.entrega import liberar_a_la_hora
from app.dominio.evaluacion import (
    actualizar_resultados,
    cerrar_envio,
    congelar_commits,
    enviar_siguiente_entrega,
)
from app.dominio.mensajes import enviar_siguiente, limpiar_vencidos, publicar_programados, recordar_pendientes
from app.infraestructura.archivos import Volumen
from app.infraestructura.base import crear_motor
from app.infraestructura.correo import CarteroSmtp
from app.infraestructura.skillproof import SkillProof
from app.main import ahora_utc, fabrica_recursos

registro = logging.getLogger(__name__)

Tarea = Callable[[], None]

# Los correos se revisan seguido porque quien entra está esperando su código
SEGUNDOS_CORREO = 3.0
SEGUNDOS_LIMPIEZA = 60.0


def crear_cartero(ajustes: Ajustes) -> CarteroSmtp:
    return CarteroSmtp(
        host=ajustes.smtp_host,
        puerto=ajustes.smtp_port,
        usuario=ajustes.smtp_user,
        clave=ajustes.smtp_pass.get_secret_value(),
        remitente=str(ajustes.correo_remitente),
        exigir_tls=not ajustes.es_desarrollo,
    )


def ejecutar_ronda(tareas: Iterable[Tarea]) -> None:
    for tarea in tareas:
        try:
            tarea()
        except Exception as error:
            nombre = getattr(tarea, "__name__", type(tarea).__name__)
            registro.error("Falló la tarea %s (%s)", nombre, type(error).__name__)


def ejecutar_bucle(
    tareas: Sequence[Tarea],
    *,
    intervalo_segundos: float = SEGUNDOS_CORREO,
    detener: Event | None = None,
) -> None:
    evento_detener = detener or Event()
    while not evento_detener.is_set():
        ejecutar_ronda(tareas)
        if evento_detener.wait(intervalo_segundos):
            break


def crear_tareas(ajustes: Ajustes, detener: Event) -> tuple[Tarea, ...]:
    crear_recursos = fabrica_recursos(
        ajustes, crear_motor(ajustes.database_url.get_secret_value()), ahora_utc
    )
    cartero = crear_cartero(ajustes)
    volumen = Volumen(ajustes.ruta_archivos)
    # La dirección y el resto de la conexión se leen de la base en cada ronda; aquí solo va la clave
    evaluador = SkillProof(ajustes.skillproof_clave.get_secret_value().strip())

    def enviar_correos() -> None:
        while not detener.is_set() and enviar_siguiente(crear_recursos(), cartero, ajustes.site_url):
            pass

    def enviar_entregas() -> None:
        while not detener.is_set() and enviar_siguiente_entrega(crear_recursos(), evaluador):
            pass

    def cada_minuto(tarea: Tarea) -> Tarea:
        ultima = float("-inf")

        def quizas() -> None:
            nonlocal ultima
            if monotonic() - ultima >= SEGUNDOS_LIMPIEZA:
                ultima = monotonic()
                tarea()

        return quizas

    return (
        enviar_correos,
        cada_minuto(lambda: liberar_a_la_hora(crear_recursos())),
        cada_minuto(lambda: publicar_programados(crear_recursos())),
        cada_minuto(lambda: recordar_pendientes(crear_recursos())),
        cada_minuto(lambda: limpiar_vencidos(crear_recursos())),
        cada_minuto(volumen.limpiar_temporales),
        cada_minuto(lambda: congelar_commits(crear_recursos())),
        cada_minuto(enviar_entregas),
        cada_minuto(lambda: cerrar_envio(crear_recursos(), evaluador)),
        cada_minuto(lambda: actualizar_resultados(crear_recursos(), evaluador)),
    )


def enviar_correo_prueba(destino: str, ajustes: Ajustes | None = None) -> int:
    try:
        config = ajustes if ajustes is not None else obtener_ajustes()
    except ConfiguracionInvalida as error:
        registro.error("No se pudo enviar el correo de prueba: %s", error)
        return 1

    cartero = crear_cartero(config)
    try:
        cartero.enviar(
            para=destino,
            asunto="Correo de prueba — Hatari Shunku Innovation 2",
            texto="Este es un correo de prueba del servicio de tareas de Hatari Shunku Innovation 2.",
        )
    except Exception as error:
        registro.error(
            "No se pudo enviar el correo de prueba (%s). Revisa la configuración SMTP.",
            type(error).__name__,
        )
        return 1

    registro.info("Correo de prueba enviado correctamente.")
    return 0


def _instalar_senales(detener: Event) -> None:
    def _manejar_senal(_numero: int, _marco: object) -> None:
        detener.set()

    signal.signal(signal.SIGINT, _manejar_senal)
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, _manejar_senal)


def main(argv: Sequence[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s [%(name)s] %(message)s")

    analizador = argparse.ArgumentParser(description="Servicio de tareas de Hatari Shunku Innovation 2.")
    analizador.add_argument(
        "--correo-prueba",
        dest="correo_prueba",
        metavar="DESTINO",
        help="Envía un correo de prueba a la dirección indicada y finaliza.",
    )
    argumentos = analizador.parse_args(argv)

    if argumentos.correo_prueba:
        return enviar_correo_prueba(argumentos.correo_prueba)

    detener = Event()
    _instalar_senales(detener)
    ejecutar_bucle(crear_tareas(obtener_ajustes(), detener), detener=detener)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
