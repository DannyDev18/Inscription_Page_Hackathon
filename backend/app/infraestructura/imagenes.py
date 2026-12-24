"""Imágenes que suben las personas: se abren y se vuelven a escribir, así no queda nada escondido dentro."""

from io import BytesIO
from threading import Lock

from PIL import Image, ImageOps

from app.dominio.errores import DatoInvalido

LADO_MAXIMO = 2400
PESO_PNG = 4 * 1024 * 1024
# El contenedor tiene 512 MB: un JPEG se abre reducido, un PNG hay que abrirlo entero
PIXELES = {"JPEG": 50_000_000, "PNG": 25_000_000}
_turno = Lock()  # una imagen a la vez, por la memoria


def limpiar_imagen(contenido: bytes) -> tuple[bytes, str]:
    try:
        with _turno, Image.open(BytesIO(contenido), formats=tuple(PIXELES)) as original:
            formato = original.format
            if original.width * original.height > PIXELES[formato]:
                raise DatoInvalido(
                    "La imagen es demasiado grande. Sube una captura o una foto más pequeña.", campo="archivo"
                )
            original.draft("RGB", (LADO_MAXIMO, LADO_MAXIMO))
            imagen = ImageOps.exif_transpose(original)
            imagen.thumbnail((LADO_MAXIMO, LADO_MAXIMO))
            transparente = imagen.has_transparency_data
            imagen = imagen.convert("RGBA" if transparente else "RGB")
            salida = BytesIO()
            if formato == "PNG":
                Image.frombytes(imagen.mode, imagen.size, imagen.tobytes()).save(salida, "PNG")
                if salida.tell() <= PESO_PNG:
                    return salida.getvalue(), "image/png"
                salida = BytesIO()
            if transparente:
                fondo = Image.new("RGB", imagen.size, "white")
                fondo.paste(imagen, mask=imagen.getchannel("A"))
                imagen = fondo
            Image.frombytes("RGB", imagen.size, imagen.tobytes()).save(salida, "JPEG", quality=85)
            return salida.getvalue(), "image/jpeg"
    except DatoInvalido:
        raise
    except Exception:  # Pillow lanza errores muy distintos según cómo esté dañado el archivo
        raise DatoInvalido(
            "El archivo no es una imagen válida. Vuelve a guardarla o sube otra.",
            campo="archivo",
            codigo="tipo_no_valido",
        ) from None
