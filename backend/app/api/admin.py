"""Rutas del panel de administración. El permiso lo comprueba cada caso de uso."""

from typing import Annotated, Literal

from fastapi import APIRouter, File, Query, Response, UploadFile

from app.api import esquemas as e
from app.api.dependencias import Quien, R, descarga
from app.dominio import acceso, entrega, equipo, evaluacion, pagos, resumen
from app.dominio.fases import Evento

enrutador = APIRouter(prefix="/api/admin", tags=["administración"])
EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
Pagina = Annotated[int, Query(ge=1, le=10_000)]
Orden = Literal["prioridad", "nombre", "recientes", "antiguos", "codigo", "universidad"]


@enrutador.get("/resumen")
def ver_resumen(r: R, quien: Quien) -> e.ResumenAdmin:
    return e.ResumenAdmin(**resumen.ver_resumen(r, quien))


@enrutador.get("/auditoria")
def ver_auditoria(r: R, quien: Quien, buscar: str = "", pagina: Pagina = 1) -> e.ListaCambios:
    return e.ListaCambios(**resumen.ver_auditoria(r, quien, buscar[:100], pagina))


@enrutador.get("/equipos")
def listar_equipos(
    r: R,
    quien: Quien,
    buscar: str = "",
    estado: e.EstadoEquipo | None = None,
    orden: Orden = "prioridad",
    pagina: Pagina = 1,
) -> e.ListaEquipos:
    return e.ListaEquipos(**equipo.listar_equipos(r, quien, buscar[:100], estado, orden, pagina))


@enrutador.get("/equipos.xlsx", response_class=Response)
def descargar_excel(r: R, quien: Quien) -> Response:
    contenido = equipo.exportar_equipos(r, quien)
    return Response(
        contenido,
        media_type=EXCEL,
        headers={"Content-Disposition": 'attachment; filename="equipos-hatari-shunku.xlsx"'},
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
    return descarga(*pagos.ver_comprobante(r, quien, comprobante_id))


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


@enrutador.get("/avisos/alcance")
def alcance_avisos(r: R, quien: Quien) -> e.Alcance:
    return e.Alcance(**entrega.alcance_avisos(r, quien))


@enrutador.delete("/avisos/{aviso_id}", status_code=204)
def borrar_aviso(aviso_id: str, r: R, quien: Quien) -> None:
    entrega.borrar_aviso(r, quien, aviso_id)


@enrutador.patch("/avisos/{aviso_id}", status_code=204)
def editar_aviso(aviso_id: str, datos: e.EntradaAviso, r: R, quien: Quien) -> None:
    entrega.guardar_aviso(r, quien, **datos.model_dump(), aviso_id=aviso_id)


@enrutador.get("/reto")
def ver_reto(r: R, quien: Quien) -> e.RetoAdmin:
    return e.RetoAdmin(**entrega.ver_reto_admin(r, quien))


@enrutador.put("/reto", status_code=204)
def guardar_reto(datos: e.EntradaReto, r: R, quien: Quien) -> None:
    entrega.guardar_reto(r, quien, **datos.model_dump())


@enrutador.post("/reto/liberar", status_code=204)
def liberar_reto(r: R, quien: Quien) -> None:
    entrega.liberar_reto(r, quien)


@enrutador.post("/reto/archivos", status_code=204)
def subir_archivo_reto(archivo: Annotated[UploadFile, File()], r: R, quien: Quien) -> None:
    contenido = archivo.file.read(entrega.MAX_ADJUNTO + 1)
    entrega.subir_archivo_reto(r, quien, archivo.filename or "", contenido)


@enrutador.get("/reto/archivos/{archivo_id}", response_class=Response)
def ver_archivo_reto(archivo_id: str, r: R, quien: Quien) -> Response:
    return descarga(*entrega.ver_archivo_reto_admin(r, quien, archivo_id))


@enrutador.delete("/reto/archivos/{archivo_id}", status_code=204)
def borrar_archivo_reto(archivo_id: str, r: R, quien: Quien) -> None:
    entrega.borrar_archivo_reto(r, quien, archivo_id)


@enrutador.get("/entregas")
def listar_entregas(r: R, quien: Quien) -> list[e.EntregaAdmin]:
    return [e.EntregaAdmin(**fila) for fila in entrega.listar_entregas(r, quien)]


@enrutador.get("/entregas/resumen")
def resumen_entregas(r: R, quien: Quien) -> e.ResumenEntregas:
    return e.ResumenEntregas(**entrega.resumen_entregas(r, quien))


@enrutador.post("/entregas/recordar")
def recordar_entregas(r: R, quien: Quien) -> e.Recordados:
    return e.Recordados(equipos=entrega.recordar_entregas(r, quien))


@enrutador.patch("/entregas/{entrega_id}", status_code=204)
def revisar_entrega(entrega_id: str, datos: e.RevisarEntrega, r: R, quien: Quien) -> None:
    entrega.revisar_entrega(r, quien, entrega_id, datos.notas, datos.revisada)


@enrutador.get("/entregas/{entrega_id}/presentacion", response_class=Response)
def ver_presentacion(entrega_id: str, r: R, quien: Quien) -> Response:
    return descarga(entrega.ver_presentacion(r, quien, entrega_id), "application/pdf")


@enrutador.get("/evaluacion")
def ver_evaluacion(r: R, quien: Quien) -> e.EvaluacionAdmin:
    return e.EvaluacionAdmin(**evaluacion.ver(r, quien))


@enrutador.post("/evaluacion", status_code=204)
def ordenar_evaluacion(datos: e.OrdenEvaluacion, r: R, quien: Quien) -> None:
    evaluacion.ordenar(r, quien, datos.accion)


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


@enrutador.post("/cuentas", status_code=201)
def crear_cuenta(datos: e.NuevaCuenta, r: R, quien: Quien) -> e.Invitacion:
    return e.Invitacion(enlace=acceso.crear_cuenta(r, quien, **datos.model_dump()))


@enrutador.post("/cuentas/{cuenta_id}/restablecer")
def restablecer_acceso(cuenta_id: str, r: R, quien: Quien) -> e.Invitacion:
    return e.Invitacion(enlace=acceso.restablecer_acceso(r, quien, cuenta_id))


@enrutador.patch("/cuentas/{cuenta_id}", status_code=204)
def editar_cuenta(cuenta_id: str, datos: e.CambiosCuenta, r: R, quien: Quien) -> None:
    acceso.editar_cuenta(r, quien, cuenta_id, **datos.model_dump())


@enrutador.get("/roles")
def listar_roles(r: R, quien: Quien) -> e.ListaRoles:
    return e.ListaRoles(**acceso.listar_roles(r, quien))


@enrutador.post("/roles", status_code=201)
def crear_rol(datos: e.EntradaRol, r: R, quien: Quien) -> e.RolCreado:
    return e.RolCreado(id=acceso.crear_rol(r, quien, **datos.model_dump()))


@enrutador.put("/roles/{rol_id}", status_code=204)
def guardar_rol(rol_id: str, datos: e.EntradaRol, r: R, quien: Quien) -> None:
    acceso.guardar_rol(r, quien, rol_id, **datos.model_dump())


@enrutador.delete("/roles/{rol_id}", status_code=204)
def borrar_rol(rol_id: str, r: R, quien: Quien, pasar_a: str | None = None) -> None:
    acceso.borrar_rol(r, quien, rol_id, pasar_a)


@enrutador.get("/contenido")
def listar_contenido(r: R, quien: Quien) -> list[e.Contenido]:
    return [e.Contenido(**fila) for fila in entrega.listar_contenido(r, quien)]


@enrutador.put("/contenido", status_code=204)
def guardar_contenido(datos: e.EntradaContenido, r: R, quien: Quien) -> None:
    entrega.guardar_contenido(r, quien, datos.model_dump()["textos"])


@enrutador.get("/contenido/{clave}/historial")
def historial_contenido(clave: str, r: R, quien: Quien) -> list[e.VersionTexto]:
    return [e.VersionTexto(**fila) for fila in entrega.historial_contenido(r, quien, clave)]


@enrutador.post("/imagenes", status_code=201)
def subir_imagen(archivo: Annotated[UploadFile, File()], r: R, quien: Quien) -> e.ImagenSubida:
    imagen_id = entrega.subir_imagen(r, quien, archivo.file.read(entrega.MAX_IMAGEN + 1))
    return e.ImagenSubida(ruta=f"/api/imagenes/{imagen_id}")


@enrutador.get("/parametros")
def listar_parametros(r: R, quien: Quien) -> list[e.Parametro]:
    return [e.Parametro(**fila) for fila in entrega.listar_parametros(r, quien)]


@enrutador.put("/parametros", status_code=204)
def guardar_parametros(datos: e.EntradaParametros, r: R, quien: Quien) -> None:
    entrega.guardar_parametros(r, quien, datos.valores)


@enrutador.get("/integracion")
def listar_integracion(r: R, quien: Quien) -> list[e.AjusteIntegracion]:
    return [e.AjusteIntegracion(**fila) for fila in evaluacion.listar_integracion(r, quien)]


@enrutador.put("/integracion", status_code=204)
def guardar_integracion(datos: e.EntradaIntegracion, r: R, quien: Quien) -> None:
    evaluacion.guardar_integracion(r, quien, datos.valores)
