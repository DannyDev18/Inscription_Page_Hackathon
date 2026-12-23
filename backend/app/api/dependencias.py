"""Dependencias de FastAPI que entregan puertos del dominio a las rutas."""

from collections.abc import Sequence

from fastapi import Request

from app.dominio.puertos import Sonda


def obtener_sondas(request: Request) -> Sequence[Sonda]:
    return tuple(request.app.state.sondas)
