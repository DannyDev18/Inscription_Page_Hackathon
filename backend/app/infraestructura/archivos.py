"""Sonda de salud del volumen de archivos."""

import tempfile
from pathlib import Path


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
