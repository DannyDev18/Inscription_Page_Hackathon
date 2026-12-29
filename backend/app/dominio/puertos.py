"""Lo que el dominio necesita de afuera. Las implementaciones viven en infraestructura."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Protocol

Fila = dict[str, Any]


class Sonda(Protocol):
    nombre: str

    def comprobar(self) -> None: ...


class Cartero(Protocol):
    def enviar(self, para: str, asunto: str, texto: str, *, clave: str | None = None) -> None: ...


class Seguridad(Protocol):
    def nuevo_token(self) -> str: ...
    def huella(self, valor: str) -> str: ...
    def codigo_para(self, codigo_id: str) -> str: ...
    def enlace_para(self, enlace_id: str) -> str: ...
    def cifrar_clave(self, clave: str) -> str: ...
    def clave_correcta(self, clave: str, cifrada: str | None) -> bool: ...


class Archivos(Protocol):
    def guardar_temporal(self, contenido: bytes) -> str: ...
    def mover(self, temporal: str, ruta: str) -> None: ...
    def leer(self, ruta: str) -> bytes: ...
    def borrar(self, ruta: str) -> None: ...
    def borrar_equipo(self, equipo_id: str) -> None: ...


@dataclass(frozen=True)
class Recursos:
    """Un objeto por petición. `bd` es infraestructura.base.Almacen: `with bd:` abre una transacción."""

    bd: Any
    ahora: Callable[[], datetime]
    seguridad: Seguridad
    archivos: Archivos
    excel: Callable[[list[Fila]], bytes]
    limpiar_imagen: Callable[[bytes], tuple[bytes, str]]
