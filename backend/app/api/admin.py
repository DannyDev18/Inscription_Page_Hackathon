"""Rutas del panel de administración. El permiso lo comprueba cada caso de uso."""

from fastapi import APIRouter, Response

from app.api import esquemas as e
from app.api.dependencias import Quien, R
from app.dominio import acceso, entrega, equipo, pagos
from app.dominio.fases import Evento

enrutador = APIRouter(prefix="/api/admin", tags=["administración"])
EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _archivo(contenido: bytes, tipo: str) -> Response:
    cabeceras = {
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": "inline",
    }
    return Response(contenido, media_type=tipo, headers=cabeceras)


@enrutador.get("/equipos")
def listar_equipos(
    r: R, quien: Quien, buscar: str = "", estado: e.EstadoEquipo | None = None
) -> e.ListaEquipos:
    return e.ListaEquipos(**equipo.listar_equipos(r, quien, buscar[:100], estado))


@enrutador.get("/equipos.xlsx", response_class=Response)
def descargar_excel(r: R, quien: Quien) -> Response:
    contenido = equipo.exportar_equipos(r, quien)
    return Response(
        contenido,
        media_type=EXCEL,
        headers={"Content-Disposition": 'attachment; filename="equipos-hatary-shunko.xlsx"'},
    )


@enrutador.get("/equipos/{equipo_id}")
def ver_equipo(equipo_id: str, r: R, quien: Quien) -> e.DetalleEquipo:
    return e.DetalleEquipo(**equipo.detalle_equipo(r, quien, equipo_id))


@enrutador.patch("/equipos/{equipo_id}/correo", status_code=204)
def cambiar_correo(equipo_id: str, datos: e.CorreoNuevo, r: R, quien: Quien) -> None:
    equipo.cambiar_correo_lider(r, quien, equipo_id, datos.correo)


@enrutador.post("/equipos/{equipo_id}/reabrir", status_code=204)
def reabrir(equipo_id: str, datos: e.Motivo, r: R, quien: Quien) -> None:
    pagos.reabrir_inscripcion(r, quien, equipo_id, datos.motivo)


@enrutador.get("/comprobantes/{comprobante_id}/archivo", response_class=Response)
def ver_comprobante(comprobante_id: str, r: R, quien: Quien) -> Response:
    return _archivo(*pagos.ver_comprobante(r, quien, comprobante_id))


@enrutador.post("/comprobantes/{comprobante_id}/aprobar", status_code=204)
def aprobar(comprobante_id: str, r: R, quien: Quien) -> None:
    pagos.aprobar_pago(r, quien, comprobante_id)


@enrutador.post("/comprobantes/{comprobante_id}/rechazar", status_code=204)
def rechazar(comprobante_id: str, datos: e.Motivo, r: R, quien: Quien) -> None:
    pagos.rechazar_pago(r, quien, comprobante_id, datos.motivo)


@enrutador.get("/avisos")
def listar_avisos(r: R, quien: Quien) -> list[e.AvisoAdmin]:
    return [e.AvisoAdmin(**fila) for fila in entrega.listar_avisos(r, quien)]


@enrutador.post("/avisos", status_code=204)
def crear_aviso(datos: e.EntradaAviso, r: R, quien: Quien) -> None:
    entrega.guardar_aviso(r, quien, **datos.model_dump())


@enrutador.patch("/avisos/{aviso_id}", status_code=204)
def editar_aviso(aviso_id: str, datos: e.EntradaAviso, r: R, quien: Quien) -> None:
    entrega.guardar_aviso(r, quien, **datos.model_dump(), aviso_id=aviso_id)


@enrutador.get("/reto")
def ver_reto(r: R, quien: Quien) -> e.RetoAdmin | None:
    fila = entrega.ver_reto_admin(r, quien)
    return e.RetoAdmin(**fila) if fila else None


@enrutador.put("/reto", status_code=204)
def guardar_reto(datos: e.EntradaReto, r: R, quien: Quien) -> None:
    entrega.guardar_reto(r, quien, datos.titulo, datos.cuerpo)


@enrutador.post("/reto/liberar", status_code=204)
def liberar_reto(r: R, quien: Quien) -> None:
    entrega.liberar_reto(r, quien)


@enrutador.get("/entregas")
def listar_entregas(r: R, quien: Quien) -> list[e.EntregaAdmin]:
    return [e.EntregaAdmin(**fila) for fila in entrega.listar_entregas(r, quien)]


@enrutador.patch("/entregas/{entrega_id}", status_code=204)
def revisar_entrega(entrega_id: str, datos: e.RevisarEntrega, r: R, quien: Quien) -> None:
    entrega.revisar_entrega(r, quien, entrega_id, datos.notas, datos.revisada)


@enrutador.get("/entregas/{entrega_id}/presentacion", response_class=Response)
def ver_presentacion(entrega_id: str, r: R, quien: Quien) -> Response:
    return _archivo(entrega.ver_presentacion(r, quien, entrega_id), "application/pdf")


@enrutador.get("/evento")
def ver_evento(r: R, quien: Quien) -> e.DatosEvento | None:
    acceso.exigir(quien, "evento")
    with r.bd as bd:
        evento = bd.evento()
    return e.DatosEvento(**evento.como_dict()) if evento else None


@enrutador.patch("/evento")
def guardar_evento(datos: e.DatosEvento, r: R, quien: Quien) -> e.DatosEvento:
    return e.DatosEvento(**entrega.guardar_evento(r, quien, Evento(**datos.model_dump())).como_dict())


@enrutador.get("/cuentas")
def listar_cuentas(r: R, quien: Quien) -> list[e.Cuenta]:
    return [e.Cuenta(**fila) for fila in acceso.listar_cuentas(r, quien)]


@enrutador.post("/cuentas", status_code=204)
def crear_cuenta(datos: e.NuevaCuenta, r: R, quien: Quien) -> None:
    acceso.crear_cuenta(r, quien, **datos.model_dump())


@enrutador.patch("/cuentas/{cuenta_id}", status_code=204)
def editar_cuenta(cuenta_id: str, datos: e.CambiosCuenta, r: R, quien: Quien) -> None:
    acceso.editar_cuenta(r, quien, cuenta_id, **datos.model_dump())


@enrutador.get("/roles")
def listar_roles(r: R, quien: Quien) -> e.ListaRoles:
    return e.ListaRoles(**acceso.listar_roles(r, quien))


@enrutador.put("/roles/{rol_id}", status_code=204)
def guardar_rol(rol_id: str, datos: e.EntradaRol, r: R, quien: Quien) -> None:
    acceso.guardar_rol(r, quien, rol_id, **datos.model_dump())


@enrutador.delete("/roles/{rol_id}", status_code=204)
def borrar_rol(rol_id: str, r: R, quien: Quien) -> None:
    acceso.borrar_rol(r, quien, rol_id)


@enrutador.get("/contenido")
def listar_contenido(r: R, quien: Quien) -> list[e.Contenido]:
    return [e.Contenido(**fila) for fila in entrega.listar_contenido(r, quien)]


@enrutador.put("/contenido/{clave}", status_code=204)
def guardar_contenido(clave: str, datos: e.EntradaContenido, r: R, quien: Quien) -> None:
    entrega.guardar_contenido(r, quien, clave, datos.valor, datos.confirmado)


@enrutador.get("/parametros")
def listar_parametros(r: R, quien: Quien) -> list[e.Parametro]:
    return [e.Parametro(**fila) for fila in entrega.listar_parametros(r, quien)]


@enrutador.put("/parametros/{clave}", status_code=204)
def guardar_parametro(clave: str, datos: e.EntradaParametro, r: R, quien: Quien) -> None:
    entrega.guardar_parametro(r, quien, clave, datos.valor)
