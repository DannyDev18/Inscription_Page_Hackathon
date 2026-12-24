"""Comprobantes de pago: subir, aprobar, rechazar y reabrir."""

import hashlib
import re
from datetime import date, timedelta
from uuid import uuid4

from app.dominio.acceso import Sesion, exigir, exigir_lider
from app.dominio.errores import ArchivoMuyGrande, ConflictoDeEstado, DatoInvalido, NoEncontrado
from app.dominio.fases import ECUADOR, plazo_comprobante
from app.dominio.puertos import Fila, Recursos

MAX_COMPROBANTE = 5 * 1024 * 1024
FIRMAS = (
    (b"\xff\xd8\xff", "image/jpeg"),
    (b"\x89PNG\r\n\x1a\n", "image/png"),
    (b"%PDF-", "application/pdf"),
)


def tipo_real(contenido: bytes) -> str | None:
    """Mira los primeros bytes; la extensión y el tipo declarado no cuentan."""
    return next((tipo for firma, tipo in FIRMAS if contenido.startswith(firma)), None)


def validar_comprobante(contenido: bytes) -> str:
    if len(contenido) > MAX_COMPROBANTE:
        raise ArchivoMuyGrande("El archivo pesa más de 5 MB. Sube uno más liviano.", campo="archivo")
    tipo = tipo_real(contenido)
    if tipo is None:
        raise DatoInvalido("Sube una imagen JPG o PNG, o un PDF.", campo="archivo", codigo="tipo_no_valido")
    return tipo


def normalizar_numero(numero: str) -> str:
    """Dos bancos escriben el mismo número con espacios, guiones o ceros por delante."""
    return re.sub(r"[^0-9a-z]", "", numero.lower()).lstrip("0")


def validar_pago(numero: str, fecha: date, hoy: date) -> tuple[str, str]:
    limpio = " ".join(numero.split())
    norma = normalizar_numero(limpio)
    if (
        not re.fullmatch(r"[0-9A-Za-z .\-/]{3,40}", limpio)
        or len(norma) < 3
        or not re.search(r"[0-9]", norma)
    ):
        raise DatoInvalido("Escribe el número que aparece en el comprobante.", campo="numero")
    if fecha > hoy:
        raise DatoInvalido("La fecha del pago no puede ser futura.", campo="fecha_pago")
    if fecha < hoy - timedelta(days=365):
        raise DatoInvalido("Revisa la fecha del pago: es de hace más de un año.", campo="fecha_pago")
    return limpio, norma


def validar_motivo(motivo: str) -> str:
    limpio = " ".join(motivo.split())
    if not 5 <= len(limpio) <= 500:
        raise DatoInvalido("Escribe el motivo, con 5 caracteres o más.", campo="motivo")
    return limpio


def _exigir_plazo(r: Recursos, bd, equipo: Fila | None) -> Fila:
    evento = bd.evento()
    if not equipo or not evento:
        raise NoEncontrado("Todavía no has inscrito un equipo.", codigo="sin_equipo")
    if equipo["estado"] not in ("pendiente", "rechazada"):
        raise ConflictoDeEstado("Tu equipo ya tiene un comprobante enviado.")
    ultimo = next(iter(bd.comprobantes_de(equipo["id"])), None)
    gracia = bd.parametros()["gracia_rechazo_horas"]
    plazo = plazo_comprobante(evento, equipo["estado"], ultimo["revisado_en"] if ultimo else None, gracia)
    if r.ahora() > plazo:
        raise ConflictoDeEstado("El plazo para subir el comprobante ya cerró.", codigo="fuera_de_plazo")
    return equipo


def subir_comprobante(
    r: Recursos, quien: Sesion | None, contenido: bytes, numero: str, fecha_pago: date
) -> None:
    correo = exigir_lider(quien)
    tipo = validar_comprobante(contenido)
    pago = validar_pago(numero, fecha_pago, r.ahora().astimezone(ECUADOR).date())
    with r.bd as bd:  # abrir una imagen cuesta memoria: solo para quien puede subirla
        _exigir_plazo(r, bd, bd.equipo_de(correo))
    huella = hashlib.sha256(contenido).hexdigest()  # del original: así se reconoce el mismo archivo
    if tipo != "application/pdf":
        contenido, tipo = r.limpiar_imagen(contenido)
    temporal = r.archivos.guardar_temporal(contenido)
    ruta = None
    try:
        with r.bd as bd:
            equipo = _exigir_plazo(r, bd, bd.equipo_de(correo, bloquear=True))
            ruta = f"{equipo['id']}/{uuid4()}"
            comprobante_id = bd.crear_comprobante(
                equipo["id"], ruta, tipo, len(contenido), huella, *pago, fecha_pago, r.ahora()
            )
            bd.cambiar_estado(equipo["id"], equipo["estado"], "en_revision")
            bd.encolar(
                f"recibida:{comprobante_id}",
                correo,
                "recibida",
                {"nombre": equipo["nombre"], "codigo": equipo["codigo"]},
            )
            bd.anotar(None, "subir_comprobante", "comprobante", comprobante_id, equipo_id=equipo["id"])
            r.archivos.mover(temporal, ruta)
    except Exception:
        r.archivos.borrar(temporal)
        if ruta:
            r.archivos.borrar(ruta)
        raise


def _ya_revisado() -> ConflictoDeEstado:
    return ConflictoDeEstado("Otra persona ya revisó este comprobante.", codigo="ya_revisado")


def aprobar_pago(r: Recursos, quien: Sesion | None, comprobante_id: str) -> None:
    autor = exigir(quien, "revisar_pagos")
    with r.bd as bd:
        equipo = bd.resolver_comprobante(comprobante_id, "aprobado", autor, r.ahora())
        if equipo is None or not bd.cambiar_estado(equipo["id"], "en_revision", "confirmada"):
            raise _ya_revisado()
        evento = bd.evento()
        datos = {"nombre": equipo["nombre"], "inicia": evento.inicia.isoformat() if evento else None}
        bd.encolar(
            f"confirmada:{comprobante_id}:{equipo['veces']}", equipo["lider_correo"], "confirmada", datos
        )
        bd.anotar(autor, "aprobar_pago", "comprobante", comprobante_id, equipo_id=equipo["id"])


def rechazar_pago(r: Recursos, quien: Sesion | None, comprobante_id: str, motivo: str) -> None:
    autor = exigir(quien, "revisar_pagos")
    motivo = validar_motivo(motivo)
    ahora = r.ahora()
    with r.bd as bd:
        equipo = bd.resolver_comprobante(comprobante_id, "rechazado", autor, ahora, motivo)
        if equipo is None or not bd.cambiar_estado(equipo["id"], "en_revision", "rechazada"):
            raise _ya_revisado()
        evento = bd.evento()
        gracia = bd.parametros()["gracia_rechazo_horas"]
        plazo = plazo_comprobante(evento, "rechazada", ahora, gracia).isoformat() if evento else None
        datos = {"nombre": equipo["nombre"], "motivo": motivo, "plazo": plazo}
        bd.encolar(
            f"rechazada:{comprobante_id}:{equipo['veces']}", equipo["lider_correo"], "rechazada", datos
        )
        bd.anotar(
            autor,
            "rechazar_pago",
            "comprobante",
            comprobante_id,
            equipo_id=equipo["id"],
            detalle={"motivo": motivo},
        )


def reabrir_inscripcion(r: Recursos, quien: Sesion | None, equipo_id: str, motivo: str) -> None:
    """Devuelve una Confirmada a En revisión, con motivo."""
    autor = exigir(quien, "corregir_equipos")
    motivo = validar_motivo(motivo)
    with r.bd as bd:
        if not bd.cambiar_estado(equipo_id, "confirmada", "en_revision"):
            raise ConflictoDeEstado("Solo se puede reabrir una inscripción confirmada.")
        bd.reabrir_comprobante(equipo_id)
        bd.anotar(
            autor, "reabrir_inscripcion", "equipo", equipo_id, equipo_id=equipo_id, detalle={"motivo": motivo}
        )


def ver_comprobante(r: Recursos, quien: Sesion | None, comprobante_id: str) -> tuple[bytes, str]:
    autor = exigir(quien, "ver_comprobantes")
    with r.bd as bd:
        fila = bd.comprobante(comprobante_id)
        if not fila:
            raise NoEncontrado("Ese comprobante no existe.")
        bd.anotar(autor, "ver_comprobante", "comprobante", comprobante_id, equipo_id=fila["equipo_id"])
    return r.archivos.leer(fila["ruta"]), fila["tipo_mime"]
