"""Punto de entrada de FastAPI: crea la aplicación y une las capas."""

from collections.abc import AsyncIterator, Sequence
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI

from app.ajustes import Ajustes, obtener_ajustes
from app.api.errores import registrar_manejadores
from app.api.salud import enrutador as enrutador_salud
from app.dominio.puertos import Sonda
from app.infraestructura.archivos import SondaVolumen
from app.infraestructura.base import SondaBase, crear_motor


def crear_app(
    ajustes: Ajustes | None = None,
    *,
    sondas: Sequence[Sonda] | None = None,
) -> FastAPI:
    es_desarrollo = ajustes.es_desarrollo if ajustes is not None else False
    motor = (
        crear_motor(ajustes.database_url.get_secret_value())
        if ajustes is not None and sondas is None
        else None
    )

    if sondas is not None:
        sondas_activas: tuple[Sonda, ...] = tuple(sondas)
    elif ajustes is not None and motor is not None:
        sondas_activas = (SondaBase(motor), SondaVolumen(ajustes.ruta_archivos))
    else:
        sondas_activas = ()

    @asynccontextmanager
    async def ciclo_de_vida(_app: FastAPI) -> AsyncIterator[None]:
        try:
            yield
        finally:
            if motor is not None:
                motor.dispose()

    aplicacion = FastAPI(
        title="Hatary Shunko Innovation",
        docs_url="/api/docs" if es_desarrollo else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if es_desarrollo else None,
        lifespan=ciclo_de_vida,
    )
    aplicacion.state.motor = motor
    aplicacion.state.sondas = sondas_activas
    registrar_manejadores(aplicacion)
    aplicacion.include_router(enrutador_salud)
    return aplicacion


def __getattr__(nombre: str) -> Any:
    if nombre == "app":
        return crear_app(obtener_ajustes())
    raise AttributeError(f"El módulo {__name__!r} no tiene el atributo {nombre!r}")
