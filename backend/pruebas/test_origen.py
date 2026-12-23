import pytest
from starlette.applications import Starlette
from starlette.responses import PlainTextResponse
from starlette.routing import Route
from starlette.testclient import TestClient

from app.api.proteccion import Proteccion


def estado(sitio: str, origen: str) -> int:
    app = Starlette(routes=[Route("/", lambda _: PlainTextResponse("ok"), methods=["POST"])])
    return TestClient(Proteccion(app, sitio=sitio)).post("/", headers={"Origin": origen}).status_code


@pytest.mark.parametrize(
    ("sitio", "origen"),
    [
        ("http://localhost:3200", "http://127.0.0.1:3200"),
        ("http://127.0.0.1:3000", "http://localhost:3000"),
    ],
)
def test_localhost_y_127_son_el_mismo_sitio(sitio, origen):
    assert estado(sitio, origen) == 200


@pytest.mark.parametrize(
    ("sitio", "origen"),
    [
        ("http://localhost:3200", "http://127.0.0.1:3000"),
        ("http://localhost:3200", "https://127.0.0.1:3200"),
        ("http://localhost:3200", "http://otra.ejemplo.com:3200"),
        ("https://hatary.ejemplo.com", "http://localhost"),
        ("https://localhost.ejemplo.com", "https://127.0.0.1.ejemplo.com"),
    ],
)
def test_ningun_otro_origen_entra(sitio, origen):
    assert estado(sitio, origen) == 403
