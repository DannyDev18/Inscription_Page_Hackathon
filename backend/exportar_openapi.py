"""Exporta el esquema OpenAPI a openapi.json sin requerir variables de entorno ni base de datos."""

import json
from pathlib import Path

from app.main import crear_app


def exportar(destino: Path = Path(__file__).parent / "openapi.json") -> Path:
    aplicacion = crear_app()
    esquema = aplicacion.openapi()
    contenido = json.dumps(esquema, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
    destino.write_text(contenido, encoding="utf-8", newline="\n")
    return destino


if __name__ == "__main__":
    exportar()
