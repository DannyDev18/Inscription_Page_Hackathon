"""Pruebas del caso de uso de salud y de la ruta GET /api/salud."""

import logging

from fastapi.testclient import TestClient

from app.dominio.salud import Salud, consultar_salud
from app.main import crear_app


class SondaExitosa:
    def __init__(self, nombre: str) -> None:
        self.nombre = nombre

    def comprobar(self) -> None:
        return None


class SondaFallida:
    def __init__(self, nombre: str, error: Exception) -> None:
        self.nombre = nombre
        self._error = error

    def comprobar(self) -> None:
        raise self._error


def test_consultar_salud_todas_sanas() -> None:
    resultado = consultar_salud([SondaExitosa("base"), SondaExitosa("archivos")])

    assert resultado == Salud(
        sana=True,
        partes={"api": True, "base": True, "archivos": True},
    )


def test_consultar_salud_una_falla_y_no_filtra_mensaje(caplog) -> None:
    secreto = "postgresql://usuario:clave_super_secreta@db:5432/hatary"
    sondas = [
        SondaFallida("base", ConnectionError(f"Error conectando a {secreto}")),
        SondaExitosa("archivos"),
    ]

    with caplog.at_level(logging.WARNING, logger="app.dominio.salud"):
        resultado = consultar_salud(sondas)

    assert resultado == Salud(
        sana=False,
        partes={"api": True, "base": False, "archivos": True},
    )
    assert len(caplog.records) == 1
    texto_log = caplog.records[0].getMessage()
    assert "base" in texto_log
    assert "ConnectionError" in texto_log
    assert secreto not in texto_log
    assert "clave_super_secreta" not in texto_log


def test_ruta_salud_ok() -> None:
    app = crear_app(sondas=[SondaExitosa("base"), SondaExitosa("archivos")])
    with TestClient(app) as cliente:
        respuesta = cliente.get("/api/salud")

    assert respuesta.status_code == 200
    assert respuesta.headers["cache-control"] == "no-store"
    assert respuesta.json() == {
        "estado": "ok",
        "partes": {"api": True, "base": True, "archivos": True},
    }


def test_ruta_salud_falla_devuelve_503() -> None:
    app = crear_app(
        sondas=[
            SondaFallida("base", RuntimeError("secreto://db")),
            SondaExitosa("archivos"),
        ]
    )
    with TestClient(app) as cliente:
        respuesta = cliente.get("/api/salud")

    assert respuesta.status_code == 503
    assert respuesta.headers["cache-control"] == "no-store"
    assert respuesta.json() == {
        "estado": "falla",
        "partes": {"api": True, "base": False, "archivos": True},
    }
