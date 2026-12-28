"""Cliente HTTP del contrato de integración con SkillProof."""

import re
from urllib.parse import quote

import httpx

from app.dominio.errores import EntregaRechazada, EvaluadorNoDisponible
from app.dominio.puertos import Conexion, Fila

_CODIGO_CONTRATO = re.compile(r"[a-z_]{1,40}")


def _codigo_de_error(respuesta: httpx.Response) -> str | None:
    try:
        datos = respuesta.json()
    except ValueError:
        return None
    if not isinstance(datos, dict):
        return None
    error = datos.get("error")
    if not isinstance(error, dict):
        return None
    codigo = error.get("code")
    if isinstance(codigo, str) and _CODIGO_CONTRATO.fullmatch(codigo):
        return codigo
    return None


class SkillProof:
    """Solo conoce la clave. A dónde llamar y cómo leer los errores llega en cada llamada, desde la base."""

    def __init__(self, clave: str, transporte: httpx.BaseTransport | None = None) -> None:
        self._clave = clave
        self._transporte = transporte

    def enviar(self, conexion: Conexion, referencia: str, repositorio: str, commit: str) -> None:
        ruta = conexion.ruta_envio.replace("{codigo}", quote(referencia, safe=""))
        self._pedir(conexion, "PUT", ruta, {"repo_url": repositorio, "commit_sha": commit})

    def cerrar(self, conexion: Conexion, cantidad: int) -> None:
        self._pedir(conexion, "POST", conexion.ruta_cierre, {"expected": cantidad})

    def resultados(self, conexion: Conexion) -> Fila:
        return self._pedir(conexion, "GET", conexion.ruta_resultados)

    def _pedir(self, conexion: Conexion, metodo: str, ruta: str, cuerpo: Fila | None = None) -> Fila:
        if not self._clave:
            raise EvaluadorNoDisponible("falta SKILLPROOF_CLAVE en hatary-tareas")
        cabeceras = {"Authorization": f"Bearer {self._clave}", "Accept": "application/json"}
        try:
            # Sin redirecciones para que la clave nunca salga hacia otro dominio
            with httpx.Client(
                timeout=conexion.espera_segundos,
                follow_redirects=False,
                transport=self._transporte,
            ) as cliente:
                respuesta = cliente.request(
                    metodo,
                    f"{conexion.url}{ruta}",
                    headers=cabeceras,
                    json=cuerpo,
                )
        except httpx.HTTPError:
            raise EvaluadorNoDisponible("sin conexión") from None

        if not respuesta.is_success:
            codigo = _codigo_de_error(respuesta)
            detalle = codigo if codigo is not None else f"HTTP {respuesta.status_code}"
            if respuesta.status_code < 500 and respuesta.status_code != 429 and codigo in conexion.rechazos:
                raise EntregaRechazada(detalle)
            raise EvaluadorNoDisponible(detalle)

        try:
            datos = respuesta.json()
        except ValueError:
            raise EvaluadorNoDisponible(f"HTTP {respuesta.status_code}") from None
        if not isinstance(datos, dict):
            raise EvaluadorNoDisponible(f"HTTP {respuesta.status_code}")
        return datos
