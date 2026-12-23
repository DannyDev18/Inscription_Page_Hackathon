"""Manejadores de errores HTTP con formato uniforme en español."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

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

registro = logging.getLogger(__name__)

ESTADOS_DOMINIO: tuple[tuple[type[ErrorDeDominio], int], ...] = (
    (SinSesion, 401),
    (SinPermiso, 403),
    (NoEncontrado, 404),
    (ConflictoDeEstado, 409),
    (ArchivoMuyGrande, 413),
    (DatoInvalido, 422),
    (DemasiadosIntentos, 429),
)

MENSAJES_HTTP: dict[int, tuple[str, str]] = {
    400: ("solicitud_invalida", "La solicitud no es válida."),
    401: ("sin_sesion", "Debes iniciar sesión para continuar."),
    403: ("sin_permiso", "No tienes permiso para realizar esta acción."),
    404: ("no_encontrado", "No se encontró el recurso solicitado."),
    405: ("metodo_no_permitido", "El método HTTP no está permitido para esta ruta."),
    413: ("archivo_muy_grande", "El archivo supera el tamaño máximo permitido."),
    415: ("tipo_no_soportado", "El tipo de contenido enviado no es compatible."),
    422: ("dato_invalido", "Los datos enviados no son válidos."),
    429: ("demasiados_intentos", "Demasiados intentos. Intenta nuevamente más tarde."),
}


def _estado_para_error(error: ErrorDeDominio) -> int:
    for tipo, estado in ESTADOS_DOMINIO:
        if isinstance(error, tipo):
            return estado
    return 400


def _cuerpo_error(codigo: str, mensaje: str, campo: str | None = None) -> dict[str, str | None]:
    return {"codigo": codigo, "mensaje": mensaje, "campo": campo}


def registrar_manejadores(app: FastAPI) -> None:
    @app.exception_handler(ErrorDeDominio)
    def manejar_error_dominio(_request: Request, error: ErrorDeDominio) -> JSONResponse:
        return JSONResponse(
            status_code=_estado_para_error(error),
            content=_cuerpo_error(error.codigo, error.mensaje, error.campo),
        )

    @app.exception_handler(RequestValidationError)
    def manejar_error_validacion(_request: Request, error: RequestValidationError) -> JSONResponse:
        errores = error.errors()
        campo: str | None = None
        if errores:
            ubicacion = errores[0].get("loc", ())
            if ubicacion:
                campo = str(ubicacion[-1])
        return JSONResponse(
            status_code=422,
            content=_cuerpo_error(
                "dato_invalido",
                "Los datos enviados no son válidos.",
                campo,
            ),
        )

    @app.exception_handler(StarletteHTTPException)
    def manejar_error_http(_request: Request, error: StarletteHTTPException) -> JSONResponse:
        codigo, mensaje = MENSAJES_HTTP.get(
            error.status_code,
            ("error_http", "No se pudo completar la solicitud."),
        )
        return JSONResponse(
            status_code=error.status_code,
            content=_cuerpo_error(codigo, mensaje),
            headers=error.headers,
        )

    @app.exception_handler(Exception)
    def manejar_error_interno(_request: Request, error: Exception) -> JSONResponse:
        registro.error("Error interno no controlado (%s)", type(error).__name__)
        return JSONResponse(
            status_code=500,
            content=_cuerpo_error(
                "error_interno",
                "Ocurrió un error interno. Intenta nuevamente más tarde.",
            ),
        )
