"""Lo que las rutas reciben de FastAPI."""

from collections.abc import Sequence
from typing import Annotated
from urllib.parse import quote

from fastapi import Depends, Request, Response

from app.api.proteccion import Limitador
from app.dominio.acceso import Sesion, sesion_actual
from app.dominio.puertos import Recursos, Sonda


def nombre_cookie(request: Request) -> str:
    # __Host- impide que otra app en un subdominio vecino pise o lea esta cookie; exige HTTPS
    return "__Host-hatary_sesion" if request.app.state.cookie_segura else "hatary_sesion"


def leer_token(request: Request) -> str | None:
    return request.cookies.get(nombre_cookie(request))


def obtener_sondas(request: Request) -> Sequence[Sonda]:
    return tuple(request.app.state.sondas)


def obtener_recursos(request: Request) -> Recursos:
    return request.app.state.crear_recursos()


def obtener_limitador(request: Request) -> Limitador:
    return request.app.state.limitador


R = Annotated[Recursos, Depends(obtener_recursos)]
Limites = Annotated[Limitador, Depends(obtener_limitador)]


def obtener_sesion(request: Request, r: R) -> Sesion | None:
    return sesion_actual(r, leer_token(request))


# El permiso lo comprueba cada caso de uso; aquí solo se averigua quién es
Quien = Annotated[Sesion | None, Depends(obtener_sesion)]


def descarga(contenido: bytes, tipo: str, nombre: str | None = None) -> Response:
    """Con nombre se descarga; sin él se abre, aislado, en el navegador."""
    modo = f"attachment; filename*=UTF-8''{quote(nombre, safe='')}" if nombre else "inline"
    cabeceras = {
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": modo,
    }
    return Response(contenido, media_type=tipo, headers=cabeceras)
