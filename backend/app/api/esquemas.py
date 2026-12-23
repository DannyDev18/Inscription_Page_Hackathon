"""Esquemas Pydantic de entrada y salida de la API."""

from typing import Literal

from pydantic import BaseModel


class RespuestaError(BaseModel):
    codigo: str
    mensaje: str
    campo: str | None = None


class RespuestaSalud(BaseModel):
    estado: Literal["ok", "falla"]
    partes: dict[str, bool]
