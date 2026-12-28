"""Punto de entrada de FastAPI: crea la aplicación y une las capas."""

from collections.abc import AsyncIterator, Callable, Sequence
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Any

from fastapi import FastAPI

from app.ajustes import Ajustes, obtener_ajustes
from app.api import admin, equipo, publico, salud, sesion
from app.api.errores import registrar_manejadores
from app.api.proteccion import Limitador, Proteccion
from app.dominio.acceso import crear_primer_admin
from app.dominio.puertos import Recursos, Repositorios, Sonda
from app.infraestructura.archivos import SondaVolumen, Volumen
from app.infraestructura.base import Almacen, SondaBase, crear_motor
from app.infraestructura.excel import libro_equipos
from app.infraestructura.github import RepositoriosGithub
from app.infraestructura.imagenes import limpiar_imagen
from app.infraestructura.seguridad import SeguridadLocal


def ahora_utc() -> datetime:
    return datetime.now(UTC)


def fabrica_recursos(
    ajustes: Ajustes,
    motor: Any,
    ahora: Callable[[], datetime],
    repositorios: Repositorios | None = None,
) -> Callable[[], Recursos]:
    seguridad = SeguridadLocal(ajustes.clave_secreta.get_secret_value())
    archivos = Volumen(ajustes.ruta_archivos)
    if repositorios is None:
        repositorios = RepositoriosGithub(ajustes.github_token.get_secret_value())
    return lambda: Recursos(
        Almacen(motor),
        ahora,
        seguridad,
        archivos,
        libro_equipos,
        limpiar_imagen,
        repositorios,
    )


def crear_app(
    ajustes: Ajustes | None = None,
    *,
    sondas: Sequence[Sonda] | None = None,
    ahora: Callable[[], datetime] = ahora_utc,
    repositorios: Repositorios | None = None,
) -> FastAPI:
    """Sin ajustes solo sirve para exportar el esquema de la API."""
    es_desarrollo = ajustes is not None and ajustes.es_desarrollo
    motor = crear_motor(ajustes.database_url.get_secret_value()) if ajustes else None

    @asynccontextmanager
    async def ciclo_de_vida(app: FastAPI) -> AsyncIterator[None]:
        if ajustes and ajustes.admin_correo and ajustes.admin_clave_inicial.get_secret_value():
            crear_primer_admin(
                app.state.crear_recursos(),
                ajustes.admin_correo,
                ajustes.admin_clave_inicial.get_secret_value(),
            )
        yield
        if motor is not None:
            motor.dispose()

    app = FastAPI(
        title="Hatari Shunku Innovation 2",
        docs_url="/api/docs" if es_desarrollo else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if es_desarrollo else None,
        lifespan=ciclo_de_vida,
    )
    if ajustes:
        app.state.crear_recursos = fabrica_recursos(ajustes, motor, ahora, repositorios=repositorios)
        app.state.sondas = (
            sondas if sondas is not None else (SondaBase(motor), SondaVolumen(ajustes.ruta_archivos))
        )
        app.state.cookie_segura = not es_desarrollo
        app.add_middleware(Proteccion, sitio=ajustes.site_url)
    elif sondas is not None:
        app.state.sondas = sondas
    app.state.limitador = Limitador()
    registrar_manejadores(app)
    for modulo in (salud, publico, sesion, equipo, admin):
        app.include_router(modulo.enrutador)
    return app


def __getattr__(nombre: str) -> Any:
    # uvicorn pide `app`; así importar el módulo en las pruebas no exige variables de entorno
    if nombre == "app":
        return crear_app(obtener_ajustes())
    raise AttributeError(f"El módulo {__name__!r} no tiene el atributo {nombre!r}")
