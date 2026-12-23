"""Pruebas de contratos de capas mediante import-linter."""

import os
import shutil
import subprocess
import sys
from pathlib import Path

RAIZ_BACKEND = Path(__file__).resolve().parent.parent


def _ejecutar_import_linter(directorio: Path) -> subprocess.CompletedProcess[str]:
    entorno = {clave: valor for clave, valor in os.environ.items() if clave != "PYTHONPATH"}
    codigo = (
        "import sys; from importlinter.cli import lint_imports; "
        "sys.exit(lint_imports(no_cache=True, no_logo=True))"
    )
    return subprocess.run(  # noqa: S603
        [sys.executable, "-c", codigo],
        cwd=directorio,
        env=entorno,
        capture_output=True,
        text=True,
        check=False,
    )


def test_contratos_de_capas_se_cumplen() -> None:
    resultado = _ejecutar_import_linter(RAIZ_BACKEND)
    assert resultado.returncode == 0, resultado.stdout + resultado.stderr


def test_detecta_violacion_de_dominio_importando_infraestructura(tmp_path: Path) -> None:
    shutil.copy2(RAIZ_BACKEND / "pyproject.toml", tmp_path / "pyproject.toml")
    shutil.copytree(
        RAIZ_BACKEND / "app",
        tmp_path / "app",
        ignore=shutil.ignore_patterns("__pycache__", "*.pyc"),
    )

    errores_py = tmp_path / "app" / "dominio" / "errores.py"
    contenido_original = errores_py.read_text(encoding="utf-8")
    errores_py.write_text(
        "import app.infraestructura.base\n" + contenido_original,
        encoding="utf-8",
    )

    resultado = _ejecutar_import_linter(tmp_path)
    assert resultado.returncode != 0
    assert "app.dominio.errores -> app.infraestructura.base" in resultado.stdout
