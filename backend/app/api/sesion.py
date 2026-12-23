"""Ingreso de líderes (código por correo) y de organizadores (contraseña)."""

from fastapi import APIRouter, Request, Response

from app.api.dependencias import Limites, Quien, R, leer_token, nombre_cookie
from app.api.esquemas import CambiarClave, EntrarAdmin, EntrarLider, PedirCodigo, SesionActual
from app.api.proteccion import ip_de
from app.dominio import acceso
from app.dominio.errores import DatoInvalido, SinSesion

enrutador = APIRouter(prefix="/api/sesion", tags=["sesión"])


def _parametros(r: R) -> dict[str, int]:
    with r.bd as bd:
        parametros = bd.parametros()
    return parametros | {"ventana": parametros["ventana_minutos"] * 60}


def _poner_cookie(request: Request, response: Response, abierta) -> None:
    token, dura = abierta
    response.set_cookie(
        nombre_cookie(request),
        token,
        max_age=int(dura.total_seconds()),
        httponly=True,
        secure=request.app.state.cookie_segura,
        samesite="lax",
        path="/",
    )


# El límite por red es amplio: muchos equipos se inscriben desde la misma red de la universidad
@enrutador.post("/codigo", status_code=202)
def pedir_codigo(datos: PedirCodigo, request: Request, r: R, limites: Limites) -> None:
    correo, p = acceso.limpiar_correo(datos.correo), _parametros(r)
    limites.contar(f"codigo-ip:{ip_de(request)}", p["limite_por_red"], p["ventana"])
    limites.contar(f"codigo:{correo}", p["limite_codigos_correo"], p["ventana"])
    acceso.pedir_codigo(r, correo)


@enrutador.post("/lider", status_code=204)
def entrar_lider(datos: EntrarLider, request: Request, response: Response, r: R, limites: Limites) -> None:
    correo, p = acceso.limpiar_correo(datos.correo), _parametros(r)
    limites.contar(f"lider-ip:{ip_de(request)}", p["limite_por_red"], p["ventana"])
    limites.contar(f"lider:{correo}", p["limite_ingresos_lider"], p["ventana"])
    _poner_cookie(request, response, acceso.entrar_lider(r, correo, datos.codigo, leer_token(request)))


@enrutador.post("/admin", status_code=204)
def entrar_admin(datos: EntrarAdmin, request: Request, response: Response, r: R, limites: Limites) -> None:
    """Con segundo factor, la primera respuesta es 401 `codigo_requerido` y se repite con el código."""
    correo, ip, p = datos.correo.strip().lower(), ip_de(request), _parametros(r)
    topes = (
        (f"admin:{correo}:{ip}", p["limite_fallos_admin"]),
        (f"admin:{correo}", p["limite_fallos_cuenta"]),
        (f"admin-ip:{ip}", p["limite_por_red"]),
    )
    for clave, maximo in topes:
        limites.comprobar(clave, maximo, p["ventana"])
    try:
        abierta = acceso.entrar_organizador(r, correo, datos.clave, datos.codigo, leer_token(request))
    except (SinSesion, DatoInvalido) as error:
        if error.codigo == "codigo_requerido":
            limites.contar(f"codigo:{correo}", p["limite_codigos_correo"], p["ventana"])
        else:
            for clave, _ in topes:
                limites.anotar(clave)
        raise
    _poner_cookie(request, response, abierta)


@enrutador.get("")
def quien_soy(quien: Quien) -> SesionActual:
    if quien is None:
        raise SinSesion()
    return SesionActual(
        tipo="organizador" if quien.organizador_id else "lider",
        correo=quien.correo,
        nombre=quien.nombre,
        rol=quien.rol,
        debe_cambiar_clave=quien.debe_cambiar_clave,
        permisos=sorted(quien.permisos),
    )


@enrutador.delete("", status_code=204)
def salir(request: Request, response: Response, r: R) -> None:
    acceso.salir(r, leer_token(request))
    response.delete_cookie(
        nombre_cookie(request), path="/", secure=request.app.state.cookie_segura, httponly=True
    )


@enrutador.post("/clave", status_code=204)
def cambiar_clave(datos: CambiarClave, request: Request, r: R, quien: Quien, limites: Limites) -> None:
    p = _parametros(r)
    limites.contar(
        f"clave:{quien.correo if quien else ip_de(request)}", p["limite_fallos_admin"], p["ventana"]
    )
    acceso.cambiar_clave(r, quien, leer_token(request) or "", datos.actual, datos.nueva)
