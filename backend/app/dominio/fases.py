"""Fechas del evento. Todo se decide con la hora del servidor."""

from dataclasses import asdict, dataclass
from datetime import datetime, timedelta, timezone

from app.dominio.errores import ConflictoDeEstado, DatoInvalido

ECUADOR = timezone(timedelta(hours=-5))  # sin horario de verano


@dataclass(frozen=True)
class Evento:
    inscripcion_abre: datetime
    inscripcion_cierra: datetime
    inicia: datetime
    entrega_cierra: datetime
    termina: datetime
    costo_centavos: int
    max_integrantes: int = 5
    min_integrantes: int = 1

    def como_dict(self) -> dict:
        return asdict(self)


def validar_evento(evento: Evento) -> None:
    orden = (
        ("inscripcion_cierra", evento.inscripcion_abre < evento.inscripcion_cierra),
        ("inicia", evento.inscripcion_cierra <= evento.inicia),
        ("entrega_cierra", evento.inicia < evento.entrega_cierra),
        ("termina", evento.entrega_cierra <= evento.termina),
    )
    for campo, correcto in orden:
        if not correcto:
            raise DatoInvalido("Las fechas no están en orden. Revisa esta fecha.", campo=campo)
    if evento.costo_centavos < 0:
        raise DatoInvalido("El costo no puede ser negativo.", campo="costo_centavos")
    if not 1 <= evento.min_integrantes <= evento.max_integrantes <= 5:
        raise DatoInvalido("El tamaño del equipo va de 1 a 5 personas.", campo="min_integrantes")


def fase(evento: Evento | None, ahora: datetime) -> str:
    if evento is None:
        return "preparacion"
    if ahora < evento.inscripcion_abre:
        return "proximamente"
    if ahora <= evento.inscripcion_cierra:
        return "inscripcion"
    if ahora < evento.inicia:
        return "previa"
    if ahora <= evento.entrega_cierra:
        return "evento"
    if ahora < evento.termina:
        return "cierre"
    return "terminado"


def exigir_inscripcion_abierta(evento: Evento | None, ahora: datetime) -> Evento:
    if evento is None or fase(evento, ahora) != "inscripcion":
        raise ConflictoDeEstado("Las inscripciones no están abiertas.", codigo="inscripcion_cerrada")
    return evento


def plazo_comprobante(
    evento: Evento, estado: str, rechazado_en: datetime | None, gracia_horas: int
) -> datetime:
    """Quien fue rechazado cerca del cierre tiene unas horas más, contadas desde el rechazo."""
    if estado == "rechazada" and rechazado_en:
        return max(evento.inscripcion_cierra, rechazado_en + timedelta(hours=gracia_horas))
    return evento.inscripcion_cierra


def entrega_a_tiempo(evento: Evento, ahora: datetime) -> bool:
    return evento.inicia <= ahora <= evento.entrega_cierra
