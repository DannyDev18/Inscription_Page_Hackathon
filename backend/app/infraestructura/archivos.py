"""Archivos en el volumen privado: `<equipo_id>/<uuid>` y una carpeta de temporales."""

import os
import shutil
import tempfile
import time
from pathlib import Path
from uuid import uuid4

from app.dominio.errores import NoEncontrado

HORAS_TEMPORALES = 24


class SondaVolumen:
    nombre = "archivos"

    def __init__(self, ruta: Path | str) -> None:
        self._ruta = Path(ruta)

    def comprobar(self) -> None:
        if not self._ruta.is_dir():
            raise NotADirectoryError("La ruta configurada no es un directorio accesible.")
        with tempfile.NamedTemporaryFile(dir=self._ruta, prefix=".sonda_", delete=True) as archivo:
            archivo.write(b"ok")
            archivo.flush()


class Volumen:
    def __init__(self, raiz: Path | str) -> None:
        self._raiz = Path(raiz).resolve()

    def _absoluta(self, ruta: str) -> Path:
        destino = (self._raiz / ruta).resolve()
        if self._raiz not in destino.parents:
            raise ValueError("Ruta fuera del volumen.")
        return destino

    def guardar_temporal(self, contenido: bytes) -> str:
        ruta = f"temporales/{uuid4()}"
        destino = self._absoluta(ruta)
        destino.parent.mkdir(exist_ok=True)
        with destino.open("wb") as archivo:
            archivo.write(contenido)
            archivo.flush()
            os.fsync(archivo.fileno())
        return ruta

    def mover(self, temporal: str, ruta: str) -> None:
        destino = self._absoluta(ruta)
        destino.parent.mkdir(exist_ok=True)
        self._absoluta(temporal).replace(destino)

    def leer(self, ruta: str) -> bytes:
        try:
            return self._absoluta(ruta).read_bytes()
        except FileNotFoundError:
            raise NoEncontrado("El archivo ya no existe.") from None

    def borrar(self, ruta: str) -> None:
        self._absoluta(ruta).unlink(missing_ok=True)

    def borrar_equipo(self, equipo_id: str) -> None:
        shutil.rmtree(self._absoluta(equipo_id), ignore_errors=True)

    def limpiar_temporales(self) -> None:
        limite = time.time() - HORAS_TEMPORALES * 3600
        for archivo in self._absoluta("temporales").glob("*"):
            if archivo.stat().st_mtime < limite:
                archivo.unlink(missing_ok=True)
