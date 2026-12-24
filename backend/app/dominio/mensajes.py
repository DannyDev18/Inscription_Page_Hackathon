"""Texto de los correos y su envío desde la cola."""

import logging
from datetime import datetime, timedelta

from app.dominio.fases import ECUADOR
from app.dominio.puertos import Cartero, Fila, Recursos

registro = logging.getLogger(__name__)

DIAS = ("lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo")
MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()


def fecha_larga(valor: str | datetime | None) -> str:
    if not valor:
        return "fecha por confirmar"
    fecha = (datetime.fromisoformat(valor) if isinstance(valor, str) else valor).astimezone(ECUADOR)
    return f"{DIAS[fecha.weekday()]} {fecha.day} de {MESES[fecha.month - 1]} de {fecha.year}, {fecha:%H:%M}"


def redactar(plantilla: str, datos: dict, textos: dict[str, str], sitio: str) -> tuple[str, str]:
    """`textos` son los contenidos confirmados de la base; lo que falte no se menciona."""
    d = {clave: valor for clave, valor in datos.items() if isinstance(valor, str)}
    if plantilla == "codigo":
        asunto = f"{d['codigo']} es tu código de {textos.get('nombre', 'ingreso')}"
        cuerpo = (
            f"Tu código es {d['codigo']}. Vale por {datos['minutos']} minutos.\n\n"
            "Si no lo pediste, ignora este correo."
        )
    elif plantilla in ("invitacion", "restablecer"):
        invita = plantilla == "invitacion"
        evento = textos.get("nombre", "el evento")
        asunto = f"Crea tu contraseña para {evento}" if invita else f"Cambia tu contraseña de {evento}"
        motivo = (
            "Tienes una cuenta en el panel de organización" if invita else "Pediste cambiar tu contraseña"
        )
        cuerpo = (
            f"Hola, {d['nombre']}. {motivo}.\n\n"
            f"Elige tu contraseña aquí:\n{sitio}/cuenta/clave#{d['enlace']}\n\n"
            f"El enlace sirve una sola vez y vale por {datos['horas']} horas.\n"
            "Si no lo esperabas, ignora este correo."
        )
    elif plantilla == "recibida":
        asunto = f"Recibimos la inscripción de {d['nombre']}"
        cuerpo = (
            f"Tu equipo {d['nombre']} quedó registrado con el código {d['codigo']}.\n"
            f"Estado: Pago por revisar. Finanzas está revisando tu pago y te avisaremos por correo.\n\n"
            f"Sigue tu inscripción en {sitio}/equipo"
        )
    elif plantilla == "confirmada":
        asunto = f"{d['nombre']} está dentro"
        cuerpo = (
            f"Aprobamos el pago: la inscripción de {d['nombre']} está confirmada.\n\n"
            f"Empieza: {fecha_larga(d.get('inicia'))}\n"
        )
        cuerpo += f"Lugar: {textos['lugar']}\n" if "lugar" in textos else ""
        cuerpo += f"Qué llevar: {textos['que_llevar']}\n" if "que_llevar" in textos else ""
        cuerpo += f"\nTu panel: {sitio}/equipo"
    elif plantilla == "rechazada":
        asunto = f"No pudimos aprobar el pago de {d['nombre']}"
        cuerpo = (
            f"Motivo: {d['motivo']}\n\nPuedes subir otro comprobante hasta el "
            f"{fecha_larga(d.get('plazo'))} en {sitio}/equipo"
        )
    elif plantilla == "recordatorio":
        asunto = "Tu inscripción todavía no está completa"
        cuerpo = (
            f"Falta un comprobante de pago válido de {d['nombre']}. Las inscripciones cierran el "
            f"{fecha_larga(d.get('cierra'))}.\n\nSúbelo en {sitio}/equipo"
        )
    elif plantilla == "recordatorio_entrega":
        asunto = f"Falta la entrega de {d['nombre']}"
        cuerpo = (
            f"Todavía no recibimos el proyecto de {d['nombre']}. La hora límite es el "
            f"{fecha_larga(d.get('cierra'))}.\n\nEntrégalo en {sitio}/equipo/entrega"
        )
    elif plantilla == "reto":
        asunto = "El reto ya está disponible"
        cuerpo = f"El reto ya está en tu panel: {sitio}/equipo/reto"
    elif plantilla == "aviso":
        asunto = d["titulo"]
        cuerpo = f"{d['cuerpo']}\n\nMira todos los avisos en {sitio}/equipo"
    else:
        raise ValueError("Plantilla desconocida")
    firma = "\n".join(textos[c] for c in ("nombre", "organiza") if c in textos)
    return " ".join(asunto.split()), f"{cuerpo}\n\n{firma}\n"


def enviar_siguiente(r: Recursos, cartero: Cartero, sitio: str) -> bool:
    """Envía un correo de la cola. Devuelve False cuando no queda ninguno listo."""
    ahora = r.ahora()
    with r.bd as bd:
        parametros = bd.parametros()
        maximo = parametros["correo_intentos"]
        fila = bd.tomar_correo(ahora, maximo)
        if not fila:
            return False
        datos = dict(fila["datos"])
        try:
            if fila["plantilla"] == "codigo":
                if not bd.codigo_vigente(datos["codigo_id"], ahora):
                    bd.correo_fallido(fila["id"], "El código ya venció", ahora, maximo)
                    return True
                datos["codigo"] = r.seguridad.codigo_para(datos["codigo_id"])
                datos["minutos"] = parametros["codigo_minutos"]
            elif fila["plantilla"] in ("invitacion", "restablecer"):
                if not bd.enlace(datos["enlace_id"], ahora):
                    bd.correo_fallido(fila["id"], "El enlace ya venció", ahora, maximo)
                    return True
                datos["enlace"] = r.seguridad.enlace_para(datos["enlace_id"])
                datos["horas"] = parametros["enlace_clave_horas"]
            asunto, texto = redactar(fila["plantilla"], datos, bd.textos_confirmados(), sitio)
            cartero.enviar(fila["para"], asunto, texto, clave=fila["clave"])
        except Exception as error:
            intentos = fila["intentos"] + 1
            espera = timedelta(minutes=min(2 ** (intentos - 1), 60))
            bd.correo_fallido(fila["id"], type(error).__name__, ahora + espera, intentos)
            registro.warning("No salió un correo %s (%s)", fila["plantilla"], type(error).__name__)
        else:
            bd.correo_enviado(fila["id"], ahora)
    return True


def recordar_pendientes(r: Recursos) -> None:
    ahora = r.ahora()
    with r.bd as bd:
        evento = bd.evento()
        antes = timedelta(hours=bd.parametros()["recordatorio_horas"])
        if evento and evento.inscripcion_cierra - antes <= ahora < evento.inscripcion_cierra:
            bd.encolar_recordatorios(evento.inscripcion_cierra)


def publicar_programados(r: Recursos) -> None:
    """Avisos con hora puesta de antemano."""
    ahora = r.ahora()
    with r.bd as bd:
        for aviso in bd.avisos_por_publicar(ahora):
            bd.publicar_aviso(aviso["id"], ahora)
            if aviso["enviar_correo"]:
                encolar_aviso(bd, aviso)
            bd.anotar(None, "publicar_aviso", "aviso", aviso["id"], detalle={"programado": True})


def encolar_aviso(bd, aviso: Fila) -> None:
    datos = {"titulo": aviso["titulo"], "cuerpo": aviso["cuerpo"]}
    bd.encolar_a_equipos(f"aviso:{aviso['id']}", "aviso", datos, aviso["solo_confirmados"])


def limpiar_vencidos(r: Recursos) -> None:
    with r.bd as bd:
        bd.borrar_vencidos(r.ahora())
