"""Rutas del líder: su equipo, avisos, reto y entregas."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, File, Form, Request, Response, UploadFile

from app.api.dependencias import Limites, Quien, R, descarga
from app.api.esquemas import AvisoPublico, EntradaEquipo, Entrega, MiEquipo, NuevoEquipo, RetoPublico
from app.api.proteccion import ip_de
from app.dominio import entrega as casos
from app.dominio.equipo import DatosEquipo, corregir_equipo, inscribir_equipo, retirar_equipo, ver_equipo
from app.dominio.pagos import MAX_COMPROBANTE, subir_comprobante

enrutador = APIRouter(prefix="/api", tags=["equipo"])


def _datos(entrada: EntradaEquipo) -> DatosEquipo:
    return DatosEquipo(**entrada.model_dump(exclude={"acepta"}))


@enrutador.post("/equipo", status_code=201)
def inscribir(datos: NuevoEquipo, request: Request, r: R, quien: Quien, limites: Limites) -> MiEquipo:
    with r.bd as bd:
        p = bd.parametros()
    limites.contar(f"inscribir-ip:{ip_de(request)}", p["limite_por_red"], p["ventana_minutos"] * 60)
    return MiEquipo(**inscribir_equipo(r, quien, _datos(datos), acepta=datos.acepta))


@enrutador.get("/equipo")
def ver(r: R, quien: Quien) -> MiEquipo:
    return MiEquipo(**ver_equipo(r, quien))


@enrutador.patch("/equipo")
def corregir(datos: EntradaEquipo, r: R, quien: Quien) -> MiEquipo:
    return MiEquipo(**corregir_equipo(r, quien, _datos(datos)))


@enrutador.delete("/equipo", status_code=204)
def retirar(r: R, quien: Quien) -> None:
    retirar_equipo(r, quien)


@enrutador.post("/equipo/comprobante", status_code=204)
def comprobante(
    archivo: Annotated[UploadFile, File()],
    numero: Annotated[str, Form(max_length=100)],
    fecha_pago: Annotated[date, Form()],
    r: R,
    quien: Quien,
) -> None:
    # Un byte de más basta para saber que se pasó del límite
    subir_comprobante(r, quien, archivo.file.read(MAX_COMPROBANTE + 1), numero, fecha_pago)


@enrutador.get("/avisos")
def avisos(r: R, quien: Quien) -> list[AvisoPublico]:
    return [AvisoPublico(**fila) for fila in casos.avisos_del_lider(r, quien)]


@enrutador.get("/reto")
def reto(r: R, quien: Quien) -> RetoPublico:
    return RetoPublico(**casos.ver_reto(r, quien))


@enrutador.get("/reto/archivos/{archivo_id}", response_class=Response)
def archivo_reto(archivo_id: str, r: R, quien: Quien) -> Response:
    return descarga(*casos.ver_archivo_reto(r, quien, archivo_id))


@enrutador.get("/equipo/entregas")
def entregas(r: R, quien: Quien) -> list[Entrega]:
    return [Entrega(**fila) for fila in casos.mis_entregas(r, quien)]


@enrutador.post("/equipo/entregas", status_code=204)
def entregar(
    r: R,
    quien: Quien,
    repositorio_url: Annotated[str, Form(max_length=600)],
    proyecto_url: Annotated[str, Form(max_length=600)] = "",
    presentacion_url: Annotated[str, Form(max_length=600)] = "",
    presentacion: Annotated[UploadFile | None, File()] = None,
) -> None:
    contenido = presentacion.file.read(casos.MAX_PRESENTACION + 1) if presentacion else None
    casos.entregar_proyecto(r, quien, repositorio_url, proyecto_url, presentacion_url, contenido)
