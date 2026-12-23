"""Ruta de estado de salud del servicio."""

from collections.abc import Sequence

from fastapi import APIRouter, Depends, Response

from app.api.dependencias import obtener_sondas
from app.api.esquemas import RespuestaSalud
from app.dominio.puertos import Sonda
from app.dominio.salud import consultar_salud

enrutador = APIRouter(tags=["salud"])


@enrutador.get(
    "/api/salud",
    response_model=RespuestaSalud,
    responses={
        200: {"model": RespuestaSalud},
        503: {"model": RespuestaSalud},
    },
)
def obtener_salud(
    response: Response,
    sondas: Sequence[Sonda] = Depends(obtener_sondas),
) -> RespuestaSalud:
    salud = consultar_salud(sondas)
    response.headers["Cache-Control"] = "no-store"
    response.status_code = 200 if salud.sana else 503
    return RespuestaSalud(
        estado="ok" if salud.sana else "falla",
        partes=salud.partes,
    )
