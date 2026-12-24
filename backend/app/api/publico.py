"""Rutas sin sesión: datos del evento y disponibilidad del nombre."""

from fastapi import APIRouter, Request, Response

from app.api.dependencias import Limites, Quien, R
from app.api.esquemas import DatosEvento, Disponible, EventoPublico
from app.api.proteccion import ip_de
from app.dominio.entrega import ver_imagen
from app.dominio.equipo import nombre_disponible
from app.dominio.fases import fase

enrutador = APIRouter(prefix="/api", tags=["público"])


@enrutador.get("/evento")
def ver_evento(r: R) -> EventoPublico:
    ahora = r.ahora()
    with r.bd as bd:
        evento, textos = bd.evento(), bd.textos_confirmados()
    return EventoPublico(
        fase=fase(evento, ahora),
        ahora=ahora,
        fechas=DatosEvento(**evento.como_dict()) if evento else None,
        textos=textos,
    )


@enrutador.get("/equipos/nombre-disponible")
def ver_nombre(nombre: str, request: Request, r: R, quien: Quien, limites: Limites) -> Disponible:
    with r.bd as bd:
        p = bd.parametros()
    limites.contar(f"nombre:{ip_de(request)}", p["limite_por_red"] * 5, p["ventana_minutos"] * 60)
    return Disponible(disponible=nombre_disponible(r, nombre[:300], quien))


@enrutador.get("/imagenes/{imagen_id}", response_class=Response)
def imagen(imagen_id: str, r: R) -> Response:
    """Cada foto nueva tiene otra dirección, así que el navegador puede guardarla."""
    contenido, tipo = ver_imagen(r, imagen_id)
    cabeceras = {
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Security-Policy": "default-src 'none'; sandbox",
    }
    return Response(contenido, media_type=tipo, headers=cabeceras)
