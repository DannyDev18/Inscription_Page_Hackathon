"""Proceso de tareas periódicas y pruebas de correo."""

import argparse
import logging
import signal
from collections.abc import Callable, Iterable, Sequence
from threading import Event

from app.ajustes import Ajustes, ConfiguracionInvalida, obtener_ajustes
from app.infraestructura.correo import CarteroSmtp

registro = logging.getLogger(__name__)

Tarea = Callable[[], None]
TAREAS: tuple[Tarea, ...] = ()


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
    tareas: Sequence[Tarea] = TAREAS,
    *,
    intervalo_segundos: float = 60.0,
    detener: Event | None = None,
) -> None:
    evento_detener = detener or Event()
    while not evento_detener.is_set():
        ejecutar_ronda(tareas)
        if evento_detener.wait(intervalo_segundos):
            break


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
            asunto="Correo de prueba — Hatary Shunko Innovation",
            texto=(
                "Este es un correo de prueba enviado desde el servicio de tareas de Hatary Shunko Innovation."
            ),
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

    analizador = argparse.ArgumentParser(description="Servicio de tareas de Hatary Shunko Innovation.")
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
    ejecutar_bucle(TAREAS, intervalo_segundos=60.0, detener=detener)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
