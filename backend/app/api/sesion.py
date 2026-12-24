"""Ingreso de líderes (código por correo) y de organizadores (contraseña)."""

from fastapi import APIRouter, Request, Response

from app.api.dependencias import Limites, Quien, R, leer_token, nombre_cookie
from app.api.esquemas import (
    CambiarClave,
    CorreoCuenta,
    CrearClave,
    DatosEnlace,
    EnlaceClave,
    EntrarAdmin,
    EntrarLider,
    NombrePropio,
    PedirCodigo,
    SesionActual,
)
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
def quien_soy(r: R, quien: Quien) -> SesionActual:
    if quien is None:
        raise SinSesion()
    return SesionActual(
        tipo="organizador" if quien.organizador_id else "lider",
        correo=quien.correo,
        nombre=quien.nombre,
        rol=quien.rol,
        rol_nombre=quien.rol_nombre,
        clave_minimo=_parametros(r)["clave_minimo"] if quien.organizador_id else None,
        debe_cambiar_clave=quien.debe_cambiar_clave,
        permisos=sorted(quien.permisos),
    )


@enrutador.patch("", status_code=204)
def cambiar_nombre(datos: NombrePropio, r: R, quien: Quien) -> None:
    acceso.cambiar_nombre(r, quien, datos.nombre)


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


@enrutador.post("/recuperar", status_code=202)
def recuperar_clave(datos: CorreoCuenta, request: Request, r: R, limites: Limites) -> None:
    """Responde lo mismo exista o no la cuenta."""
    correo, p = acceso.limpiar_correo(datos.correo), _parametros(r)
    limites.contar(f"codigo-ip:{ip_de(request)}", p["limite_por_red"], p["ventana"])
    limites.contar(f"recuperar:{correo}", p["limite_codigos_correo"], p["ventana"])
    acceso.recuperar_clave(r, correo)


# El enlace viaja en el cuerpo y no en la dirección, para que no quede en los registros
@enrutador.post("/enlace")
def ver_enlace(datos: EnlaceClave, request: Request, r: R, limites: Limites) -> DatosEnlace:
    p = _parametros(r)
    limites.contar(f"enlace-ip:{ip_de(request)}", p["limite_por_red"], p["ventana"])
    return DatosEnlace(**acceso.ver_enlace(r, datos.enlace))


@enrutador.post("/clave-nueva", status_code=204)
def crear_clave(datos: CrearClave, request: Request, response: Response, r: R, limites: Limites) -> None:
    p = _parametros(r)
    limites.contar(f"enlace-ip:{ip_de(request)}", p["limite_por_red"], p["ventana"])
    _poner_cookie(request, response, acceso.crear_clave(r, datos.enlace, datos.clave, leer_token(request)))
