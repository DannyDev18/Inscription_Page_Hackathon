"""Cliente HTTP de GitHub para obtener el último commit de un repositorio público."""

import re

import httpx

from app.dominio.errores import RepositorioNoVisible
from app.dominio.evaluacion import REPOSITORIO

_COMMIT = re.compile(r"[0-9a-f]{40}")


class RepositoriosGithub:
    def __init__(self, token: str = "", transporte: httpx.BaseTransport | None = None) -> None:
        self._token = token
        self._transporte = transporte

    def ultimo_commit(self, url: str, espera_segundos: int) -> str:
        coincidencia = REPOSITORIO.fullmatch(url)
        if not coincidencia:
            raise RepositorioNoVisible()
        dueno, nombre = coincidencia.groups()
        if nombre in {".", ".."}:
            raise RepositorioNoVisible()

        cabeceras = {"Accept": "application/vnd.github.sha", "User-Agent": "hatary"}
        if self._token:
            cabeceras["Authorization"] = f"Bearer {self._token}"

        try:
            # httpx quita Authorization al redirigir hacia otro dominio
            with httpx.Client(
                timeout=espera_segundos,
                follow_redirects=True,
                transport=self._transporte,
            ) as cliente:
                respuesta = cliente.get(
                    f"https://api.github.com/repos/{dueno}/{nombre}/commits/HEAD",
                    headers=cabeceras,
                )
        except httpx.HTTPError:
            raise OSError("sin conexión") from None

        if respuesta.status_code == 200:
            commit = respuesta.text.strip().lower()
            if _COMMIT.fullmatch(commit):
                return commit
            raise RuntimeError("HTTP 200")
        if respuesta.status_code in {404, 409, 422}:
            raise RepositorioNoVisible()
        raise RuntimeError(f"HTTP {respuesta.status_code}")
