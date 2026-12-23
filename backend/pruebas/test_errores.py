"""Pruebas de errores del dominio y manejadores HTTP uniformes."""

import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field

from app.dominio.errores import (
    ArchivoMuyGrande,
    ConflictoDeEstado,
    DatoInvalido,
    DemasiadosIntentos,
    ErrorDeDominio,
    NoEncontrado,
    SinPermiso,
    SinSesion,
)
from app.main import crear_app


def test_error_dominio_sobrescribe_mensaje_campo_y_codigo() -> None:
    error = ConflictoDeEstado("Nombre ocupado.", campo="nombre", codigo="nombre_repetido")

    assert error.mensaje == "Nombre ocupado."
    assert error.campo == "nombre"
    assert error.codigo == "nombre_repetido"
    assert str(error) == "Nombre ocupado."


@pytest.mark.parametrize(
    ("error", "estado_esperado", "codigo_esperado", "campo_esperado"),
    [
        (SinSesion(), 401, "sin_sesion", None),
        (SinPermiso(), 403, "sin_permiso", None),
        (NoEncontrado(), 404, "no_encontrado", None),
        (
            ConflictoDeEstado(
                "Ya existe un equipo con ese nombre.", campo="nombre", codigo="nombre_repetido"
            ),
            409,
            "nombre_repetido",
            "nombre",
        ),
        (ArchivoMuyGrande(), 413, "archivo_muy_grande", None),
        (DatoInvalido("Correo inválido.", campo="correo"), 422, "dato_invalido", "correo"),
        (DemasiadosIntentos(), 429, "demasiados_intentos", None),
    ],
)
def test_manejador_errores_de_dominio(
    error: ErrorDeDominio,
    estado_esperado: int,
    codigo_esperado: str,
    campo_esperado: str | None,
) -> None:
    app = crear_app(sondas=[])

    @app.get("/api/_prueba_error")
    def lanzar_error() -> None:
        raise error

    with TestClient(app) as cliente:
        respuesta = cliente.get("/api/_prueba_error")

    assert respuesta.status_code == estado_esperado
    assert respuesta.json() == {
        "codigo": codigo_esperado,
        "mensaje": error.mensaje,
        "campo": campo_esperado,
    }


def test_manejador_validacion_no_repite_entrada() -> None:
    app = crear_app(sondas=[])

    class EntradaPrueba(BaseModel):
        semestre: int = Field(ge=1, le=10)

    @app.post("/api/_prueba_validacion")
    def validar(datos: EntradaPrueba) -> dict[str, int]:
        return {"semestre": datos.semestre}

    entrada_sensible = "VALOR_SENSIBLE_NO_ECHO_999"
    with TestClient(app) as cliente:
        respuesta = cliente.post("/api/_prueba_validacion", json={"semestre": entrada_sensible})

    assert respuesta.status_code == 422
    cuerpo = respuesta.json()
    assert cuerpo["codigo"] == "dato_invalido"
    assert cuerpo["campo"] == "semestre"
    assert isinstance(cuerpo["mensaje"], str) and cuerpo["mensaje"]
    assert entrada_sensible not in respuesta.text


def test_manejador_http_404_y_405_en_espanol() -> None:
    app = crear_app(sondas=[])
    with TestClient(app) as cliente:
        resp_404 = cliente.get("/api/ruta-inexistente")
        resp_405 = cliente.post("/api/salud")

    assert resp_404.status_code == 404
    assert resp_404.json()["codigo"] == "no_encontrado"
    assert resp_404.json()["campo"] is None
    assert "no se encontró" in resp_404.json()["mensaje"].lower()

    assert resp_405.status_code == 405
    assert resp_405.json()["codigo"] == "metodo_no_permitido"
    assert resp_405.json()["campo"] is None
    assert "método" in resp_405.json()["mensaje"].lower()


def test_manejador_excepcion_no_controlada_devuelve_500_generico() -> None:
    app = crear_app(sondas=[])

    @app.get("/api/_prueba_boom")
    def explotar() -> None:
        raise RuntimeError("detalle_interno_secreto_12345")

    with TestClient(app, raise_server_exceptions=False) as cliente:
        respuesta = cliente.get("/api/_prueba_boom")

    assert respuesta.status_code == 500
    cuerpo = respuesta.json()
    assert cuerpo["codigo"] == "error_interno"
    assert cuerpo["campo"] is None
    assert "detalle_interno_secreto_12345" not in respuesta.text
