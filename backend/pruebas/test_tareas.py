"""Pruebas del proceso de tareas periódicas y del envío de correo de prueba."""

import logging
import time
from pathlib import Path
from threading import Event

import pytest
from pydantic import SecretStr

from app.ajustes import Ajustes
from app.infraestructura.skillproof import SkillProof
from app.tareas import crear_cartero, crear_tareas, ejecutar_bucle, enviar_correo_prueba


def _ajustes_ejemplo(tmp_path: Path, entorno: str) -> Ajustes:
    return Ajustes(
        entorno=entorno,
        site_url="https://hatary.ejemplo.com",
        clave_secreta=SecretStr("x" * 32),
        database_url=SecretStr("postgresql+psycopg://u:p@localhost:5432/hatary"),
        ruta_archivos=tmp_path,
        smtp_host="smtp.ejemplo.com",
        smtp_port=587,
        smtp_user="usuario",
        smtp_pass=SecretStr("clave_smtp_secreta"),
        correo_remitente="avisos@ejemplo.com",
    )


def test_bucle_sobrevive_a_tarea_fallida_y_se_detiene_con_evento(caplog) -> None:
    detener = Event()
    ejecuciones: list[str] = []
    secreto = "credencial_en_error_777"

    def tarea_que_falla() -> None:
        ejecuciones.append("falla")
        raise ValueError(f"Error con {secreto}")

    def tarea_sana() -> None:
        ejecuciones.append("sana")
        if ejecuciones.count("sana") >= 2:
            detener.set()

    with caplog.at_level(logging.ERROR, logger="app.tareas"):
        inicio = time.monotonic()
        ejecutar_bucle(
            [tarea_que_falla, tarea_sana],
            intervalo_segundos=0.01,
            detener=detener,
        )
        duracion = time.monotonic() - inicio

    assert ejecuciones == ["falla", "sana", "falla", "sana"]
    assert duracion < 1.0
    assert len(caplog.records) == 2
    mensaje_log = caplog.records[0].getMessage()
    assert "tarea_que_falla" in mensaje_log
    assert "ValueError" in mensaje_log
    assert secreto not in mensaje_log


def test_crear_cartero_deshabilita_exigir_tls_en_desarrollo(tmp_path: Path) -> None:
    cartero_dev = crear_cartero(_ajustes_ejemplo(tmp_path, "desarrollo"))
    cartero_prod = crear_cartero(_ajustes_ejemplo(tmp_path, "produccion"))

    assert cartero_dev._exigir_tls is False
    assert cartero_prod._exigir_tls is True


def test_enviar_correo_prueba_exito(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    enviados: list[tuple[str, str, str]] = []

    class CarteroFalso:
        def enviar(self, para: str, asunto: str, texto: str) -> None:
            enviados.append((para, asunto, texto))

    monkeypatch.setattr("app.tareas.crear_cartero", lambda _ajustes: CarteroFalso())

    codigo = enviar_correo_prueba("lider@ejemplo.com", ajustes=_ajustes_ejemplo(tmp_path, "desarrollo"))

    assert codigo == 0
    assert len(enviados) == 1
    assert enviados[0][0] == "lider@ejemplo.com"


def test_enviar_correo_prueba_error_sin_secretos(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog,
) -> None:
    secreto = "contrasena_smtp_no_mostrar"

    class CarteroFallido:
        def enviar(self, para: str, asunto: str, texto: str) -> None:
            raise OSError(f"fallo de autenticación {secreto}")

    monkeypatch.setattr("app.tareas.crear_cartero", lambda _ajustes: CarteroFallido())

    with caplog.at_level(logging.ERROR, logger="app.tareas"):
        codigo = enviar_correo_prueba("lider@ejemplo.com", ajustes=_ajustes_ejemplo(tmp_path, "produccion"))

    assert codigo == 1
    assert caplog.records
    texto_error = caplog.records[-1].getMessage()
    assert "OSError" in texto_error
    assert secreto not in texto_error


def test_tareas_de_evaluacion_una_vez_por_minuto_y_se_cortan_al_detener(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Siempre corren: si la integración está apagada lo dice la base, no las variables de entorno."""
    llamadas: list[str] = []
    evaluadores: list[object] = []
    envios = iter([True, True, False])

    def enviar(_recursos, evaluador) -> bool:
        evaluadores.append(evaluador)
        llamadas.append("enviar")
        return next(envios)

    monkeypatch.setattr("app.tareas.crear_motor", lambda _url: object())
    monkeypatch.setattr("app.tareas.fabrica_recursos", lambda *_args, **_kwargs: lambda: object())
    monkeypatch.setattr("app.tareas.enviar_siguiente", lambda *_args: False)
    for nombre in ("liberar_a_la_hora", "publicar_programados", "recordar_pendientes", "limpiar_vencidos"):
        monkeypatch.setattr(f"app.tareas.{nombre}", lambda _recursos: None)
    monkeypatch.setattr("app.tareas.congelar_commits", lambda _recursos: llamadas.append("congelar"))
    monkeypatch.setattr("app.tareas.enviar_siguiente_entrega", enviar)
    monkeypatch.setattr("app.tareas.cerrar_envio", lambda *_args: llamadas.append("cerrar"))
    monkeypatch.setattr("app.tareas.actualizar_resultados", lambda *_args: llamadas.append("consultar"))

    detener = Event()
    ajustes = _ajustes_ejemplo(tmp_path, "produccion")
    tareas = crear_tareas(ajustes, detener)
    for tarea in tareas * 2:  # la segunda vuelta llega antes de un minuto y no repite
        tarea()
    assert llamadas == ["congelar", "enviar", "enviar", "enviar", "cerrar", "consultar"]
    assert isinstance(evaluadores[0], SkillProof)

    def enviar_y_detener(*_args) -> bool:
        llamadas.append("ultimo")
        detener.set()
        return True

    monkeypatch.setattr("app.tareas.enviar_siguiente_entrega", enviar_y_detener)
    for tarea in crear_tareas(ajustes, detener):
        tarea()
    assert llamadas.count("ultimo") == 1
