"""Límites de intentos, origen de las peticiones, tamaño del cuerpo y cabeceras."""

import time
from collections import deque
from threading import Lock
from urllib.parse import urlsplit

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.datastructures import Headers, MutableHeaders
from starlette.exceptions import HTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.dominio.errores import DemasiadosIntentos

KB, MB = 1024, 1024 * 1024
CUERPO_NORMAL = 128 * KB
CUERPO_POR_RUTA = {
    "/api/equipo/comprobante": 5 * MB + 64 * KB,
    "/api/equipo/entregas": 10 * MB + 64 * KB,
    "/api/admin/imagenes": 5 * MB + 64 * KB,
    "/api/admin/reto/archivos": 10 * MB + 64 * KB,
    "/api/admin/contenido": 512 * KB,
}
CABECERAS = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
}


class Limitador:
    """En memoria: basta porque hay una sola instancia del backend."""

    def __init__(self) -> None:
        self._marcas: dict[str, deque[float]] = {}
        self._candado = Lock()

    def comprobar(self, clave: str, maximo: int, segundos: int) -> None:
        with self._candado:
            limite = time.monotonic() - segundos
            marcas = self._marcas.get(clave, deque())
            while marcas and marcas[0] < limite:
                marcas.popleft()
            if len(marcas) >= maximo:
                raise DemasiadosIntentos()

    def anotar(self, clave: str) -> None:
        with self._candado:
            if len(self._marcas) > 20_000:
                hace_una_hora = time.monotonic() - 3600
                self._marcas = {c: m for c, m in self._marcas.items() if m and m[-1] > hace_una_hora}
            self._marcas.setdefault(clave, deque(maxlen=1000)).append(time.monotonic())

    def contar(self, clave: str, maximo: int, segundos: int) -> None:
        self.comprobar(clave, maximo, segundos)
        self.anotar(clave)


def ip_de(request: Request) -> str:
    # Válida porque todo el tráfico entra por el túnel de Cloudflare
    return request.headers.get("cf-connecting-ip") or "local"


def origenes_de(sitio: str) -> set[str]:
    """En local, el navegador puede entrar por localhost o por 127.0.0.1: es el mismo equipo."""
    partes = urlsplit(sitio)
    locales = ("localhost", "127.0.0.1")
    if partes.hostname not in locales:
        return {sitio}
    puerto = f":{partes.port}" if partes.port else ""
    return {f"{partes.scheme}://{nombre}{puerto}" for nombre in locales}


class Proteccion:
    def __init__(self, app: ASGIApp, *, sitio: str) -> None:
        self._app = app
        self._origenes = origenes_de(sitio)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self._app(scope, receive, send)

        async def enviar(mensaje: Message) -> None:
            if mensaje["type"] == "http.response.start":
                cabeceras = MutableHeaders(scope=mensaje)
                for nombre, valor in CABECERAS.items():
                    cabeceras.setdefault(nombre, valor)
            await send(mensaje)

        entrada = Headers(scope=scope)
        if scope["method"] not in ("GET", "HEAD", "OPTIONS") and entrada.get("origin") not in self._origenes:
            cuerpo = {
                "codigo": "origen_no_permitido",
                "mensaje": "La petición no viene de esta página.",
                "campo": None,
            }
            return await JSONResponse(cuerpo, status_code=403)(scope, receive, enviar)

        maximo = CUERPO_POR_RUTA.get(scope["path"], CUERPO_NORMAL)
        leido = 0

        async def recibir() -> Message:
            nonlocal leido
            mensaje = await receive()
            leido += len(mensaje.get("body", b""))
            if leido > maximo:
                raise HTTPException(status_code=413)
            return mensaje

        await self._app(scope, recibir, enviar)
