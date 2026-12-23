"""Puertos del dominio definidos como protocolos."""

from typing import Protocol


class Sonda(Protocol):
    nombre: str

    def comprobar(self) -> None: ...


class Cartero(Protocol):
    def enviar(self, para: str, asunto: str, texto: str) -> None: ...
