"""Lo que el dominio necesita de afuera. Las implementaciones viven en infraestructura."""

from collections.abc import Callable, Mapping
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


class Repositorios(Protocol):
    def ultimo_commit(self, url: str, espera_segundos: int) -> str:
        """RepositorioNoVisible si no es público, no existe o está vacío. Otro error es pasajero."""


@dataclass(frozen=True)
class Conexion:
    """Lo acordado con SkillProof. Sale de las tablas integracion y parametros; la clave no está aquí."""

    url: str
    ruta_envio: str
    ruta_cierre: str
    ruta_resultados: str
    ruta_comparacion: str
    estados: Mapping[str, str]
    finales: frozenset[str]
    rechazos: frozenset[str]
    espera_segundos: int


class Evaluador(Protocol):
    """EntregaRechazada si reintentar no sirve; EvaluadorNoDisponible si conviene reintentar."""

    def enviar(self, conexion: Conexion, referencia: str, repositorio: str, commit: str) -> None: ...
    def cerrar(self, conexion: Conexion, cantidad: int) -> None: ...
    def resultados(self, conexion: Conexion) -> Fila: ...


@dataclass(frozen=True)
class Recursos:
    """Un objeto por petición. `bd` es infraestructura.base.Almacen: `with bd:` abre una transacción."""

    bd: Any
    ahora: Callable[[], datetime]
    seguridad: Seguridad
    archivos: Archivos
    excel: Callable[[list[Fila]], bytes]
    limpiar_imagen: Callable[[bytes], tuple[bytes, str]]
    repositorios: Repositorios
