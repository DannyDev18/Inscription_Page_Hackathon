"""Pruebas de creación de la aplicación, documentación por entorno y ajustes."""

import importlib
import json
from pathlib import Path
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr

import exportar_openapi
from app.ajustes import Ajustes, ConfiguracionInvalida, obtener_ajustes
from app.main import crear_app


def _crear_ajustes(tmp_path: Path, entorno: str) -> Ajustes:
    return Ajustes(
        entorno=entorno,
        site_url="https://hatary.ejemplo.com",
        clave_secreta=SecretStr("x" * 32),
        database_url=SecretStr("postgresql+psycopg://usuario:clave@localhost:5432/hatary"),
        ruta_archivos=tmp_path,
        smtp_host="smtp.ejemplo.com",
        smtp_port=587,
        smtp_user="usuario",
        smtp_pass=SecretStr("clave_smtp_secreta"),
        correo_remitente="avisos@ejemplo.com",
    )


def test_docs_ocultos_en_produccion(tmp_path: Path) -> None:
    app = crear_app(_crear_ajustes(tmp_path, "produccion"), sondas=[])
    with TestClient(app) as cliente:
        assert cliente.get("/api/docs").status_code == 404
        assert cliente.get("/api/openapi.json").status_code == 404
        assert cliente.get("/redoc").status_code == 404


def test_docs_visibles_en_desarrollo_y_redoc_deshabilitado(tmp_path: Path) -> None:
    app = crear_app(_crear_ajustes(tmp_path, "desarrollo"), sondas=[])
    with TestClient(app) as cliente:
        assert cliente.get("/api/docs").status_code == 200
        resp_openapi = cliente.get("/api/openapi.json")
        assert resp_openapi.status_code == 200
        assert resp_openapi.json()["info"]["title"] == "Hatari Shunku Innovation 2"
        assert cliente.get("/redoc").status_code == 404


def test_lifespan_libera_motor(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    motor_falso = MagicMock()
    monkeypatch.setattr("app.main.crear_motor", lambda _url: motor_falso)

    app = crear_app(_crear_ajustes(tmp_path, "produccion"))
    with TestClient(app):
        pass

    motor_falso.dispose.assert_called_once()


def test_importar_main_no_exige_variables_de_entorno(monkeypatch: pytest.MonkeyPatch) -> None:
    for clave in (
        "SITE_URL",
        "CLAVE_SECRETA",
        "DATABASE_URL",
        "RUTA_ARCHIVOS",
        "SMTP_HOST",
        "SMTP_USER",
        "SMTP_PASS",
        "CORREO_REMITENTE",
    ):
        monkeypatch.delenv(clave, raising=False)

    modulo = importlib.reload(importlib.import_module("app.main"))
    assert callable(modulo.crear_app)


def test_ajustes_variable_faltante_nombra_variable(monkeypatch: pytest.MonkeyPatch) -> None:
    obtener_ajustes.cache_clear()
    variables = {
        "SITE_URL": "https://hatary.ejemplo.com",
        "CLAVE_SECRETA": "a" * 32,
        "RUTA_ARCHIVOS": "/datos/archivos",
        "SMTP_HOST": "smtp.ejemplo.com",
        "SMTP_USER": "usuario",
        "SMTP_PASS": "secreto_smtp",
        "CORREO_REMITENTE": "avisos@ejemplo.com",
    }
    for clave, valor in variables.items():
        monkeypatch.setenv(clave, valor)
    monkeypatch.delenv("DATABASE_URL", raising=False)

    try:
        with pytest.raises(ConfiguracionInvalida) as exc_info:
            obtener_ajustes()
        assert "DATABASE_URL" in str(exc_info.value)
    finally:
        obtener_ajustes.cache_clear()


def test_ajustes_no_filtra_secretos_en_mensaje(monkeypatch: pytest.MonkeyPatch) -> None:
    obtener_ajustes.cache_clear()
    secreto_corto = "clave_corta_muy_sensible_999"
    variables = {
        "SITE_URL": "https://hatary.ejemplo.com",
        "CLAVE_SECRETA": secreto_corto,
        "DATABASE_URL": "postgresql+psycopg://u:p@localhost:5432/bd",
        "RUTA_ARCHIVOS": "/datos/archivos",
        "SMTP_HOST": "smtp.ejemplo.com",
        "SMTP_USER": "usuario",
        "SMTP_PASS": "secreto_smtp",
        "CORREO_REMITENTE": "avisos@ejemplo.com",
    }
    for clave, valor in variables.items():
        monkeypatch.setenv(clave, valor)

    try:
        with pytest.raises(ConfiguracionInvalida) as exc_info:
            obtener_ajustes()
        mensaje = str(exc_info.value)
        assert "CLAVE_SECRETA" in mensaje
        assert secreto_corto not in mensaje
    finally:
        obtener_ajustes.cache_clear()


def test_exportar_openapi_sin_entorno(tmp_path: Path) -> None:
    salida = tmp_path / "openapi.json"
    exportar_openapi.exportar(salida)

    texto = salida.read_text(encoding="utf-8")
    assert texto.endswith("\n")
    esquema = json.loads(texto)
    assert esquema["info"]["title"] == "Hatari Shunku Innovation 2"
    assert "/api/salud" in esquema["paths"]
