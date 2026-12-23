"""Caso de uso para consultar la salud de las dependencias del servicio."""

import logging
from collections.abc import Iterable
from dataclasses import dataclass

from app.dominio.puertos import Sonda

registro = logging.getLogger(__name__)


@dataclass(frozen=True)
class Salud:
    sana: bool
    partes: dict[str, bool]


def consultar_salud(sondas: Iterable[Sonda]) -> Salud:
    partes: dict[str, bool] = {"api": True}
    for sonda in sondas:
        try:
            sonda.comprobar()
        except Exception as error:
            partes[sonda.nombre] = False
            # Solo el nombre de la clase: el mensaje puede incluir credenciales o la cadena de conexión.
            registro.warning("Falló la sonda %s (%s)", sonda.nombre, type(error).__name__)
        else:
            partes[sonda.nombre] = True
    return Salud(sana=all(partes.values()), partes=partes)
