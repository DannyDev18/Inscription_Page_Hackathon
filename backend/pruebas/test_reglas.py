"""Reglas de los datos que escriben las personas: equipo, correo, pago, textos y adjuntos."""

from datetime import date
from io import BytesIO

import pytest
from conftest import JPG, PDF, PNG
from PIL import Image

from app.dominio.acceso import identificador_de_rol, limpiar_correo
from app.dominio.entrega import parece_ejemplo, tipo_adjunto, validar_enlaces, validar_texto
from app.dominio.equipo import validar_integrantes, validar_nombre, validar_persona, validar_universidad
from app.dominio.errores import DatoInvalido
from app.dominio.pagos import normalizar_numero, validar_pago
from app.infraestructura.imagenes import limpiar_imagen

CATALOGO = "Universidad Técnica de Ambato | UTA\nEscuela Politécnica Nacional | EPN\nUniversidad Antigua"


@pytest.mark.parametrize("nombre", ["Killa Lab", "Ñandú & Cía.", "Equipo_7", "3-D", "R2 D2"])
def test_nombres_de_equipo_que_valen(nombre):
    assert validar_nombre(f"  {nombre} ") == nombre


@pytest.mark.parametrize(
    "nombre", ["@@@###<b>123</b>", "12345", "--", "A", "a" * 41, "Killa 🚀", "=1+1", "x;y"]
)
def test_nombres_de_equipo_que_no_valen(nombre):
    with pytest.raises(DatoInvalido) as error:
        validar_nombre(nombre)
    assert error.value.campo == "nombre"


@pytest.mark.parametrize(
    "nombre", ["Ana Pérez", "María de la Cruz", "Íñigo O'Neill", "Ana D’Angelo", "Eva Paz-León"]
)
def test_personas_que_valen(nombre):
    assert validar_persona(nombre, "lider_nombre") == nombre


@pytest.mark.parametrize(
    "nombre", ["123 456", "<b>x</b> y", "a b", "Ana", "Ana P", "Ana Pérez 2", "-- --", "Ana .."]
)
def test_personas_que_no_valen(nombre):
    with pytest.raises(DatoInvalido) as error:
        validar_persona(nombre, "lider_nombre")
    assert error.value.campo == "lider_nombre"


def test_no_se_repiten_personas_aunque_cambien_tildes_o_mayusculas():
    assert validar_integrantes("Ana Pérez", ["Beto Ruiz"]) == ["Beto Ruiz"]
    for integrantes, campo in (
        (["ana  PEREZ"], "integrantes.0"),
        (["Beto Ruiz", "Carla Paz", "béto ruiz"], "integrantes.2"),
    ):
        with pytest.raises(DatoInvalido) as error:
            validar_integrantes("Ana Pérez", integrantes)
        assert error.value.campo == campo


@pytest.mark.parametrize(
    ("escrito", "guardado"),
    [
        ("uta", "Universidad Técnica de Ambato"),
        ("universidad  tecnica de ambato", "Universidad Técnica de Ambato"),
        ("Universidad Antigua", "Universidad Antigua"),
        ("Instituto 17 de Julio", "Instituto 17 de Julio"),
    ],
)
def test_universidad_del_catalogo_o_escrita(escrito, guardado):
    assert validar_universidad(escrito, CATALOGO) == guardado


@pytest.mark.parametrize("escrita", ["12345 !!", "", "ab", "<b>Universidad</b>", "U" * 121, "1234567 abc !"])
def test_universidad_que_no_vale(escrita):
    with pytest.raises(DatoInvalido) as error:
        validar_universidad(escrita, CATALOGO)
    assert error.value.campo == "universidad"


def test_correos():
    assert limpiar_correo("  Ana.Perez+1@UTA.edu.ec ") == "ana.perez+1@uta.edu.ec"
    malos = (
        "a@b..com",
        "a..b@uta.edu.ec",
        ".a@uta.edu.ec",
        "a.@uta.edu.ec",
        "a@.uta.ec",
        "ana@uta",
        "a b@uta.ec",
    )
    for malo in (*malos, "a" * 250 + "@uta.edu.ec"):
        with pytest.raises(DatoInvalido):
            limpiar_correo(malo)


def test_numero_y_fecha_del_pago():
    hoy = date(2027, 1, 20)
    assert validar_pago(" 00-123 456 ", date(2027, 1, 20), hoy) == ("00-123 456", "123456")
    assert normalizar_numero("TRX-00ab") == normalizar_numero("trx 00AB")
    for numero, fecha, campo in (
        ("", hoy, "numero"),
        ("ab", hoy, "numero"),
        ("sin numero", hoy, "numero"),
        ("<b>123</b>", hoy, "numero"),
        ("0000", hoy, "numero"),
        ("1" * 41, hoy, "numero"),
        ("12345", date(2027, 1, 21), "fecha_pago"),
        ("12345", date(2026, 1, 1), "fecha_pago"),
    ):
        with pytest.raises(DatoInvalido) as error:
            validar_pago(numero, fecha, hoy)
        assert error.value.campo == campo


def test_textos_de_ejemplo():
    for si in ("Ejemplo de regla uno", "Primer lugar | Premio de ejemplo", "EJEMPLOS varios"):
        assert parece_ejemplo(si)
    for no in ("Trae tu equipo, por ejemplo una laptop", "Un equipo ejemplar", ""):
        assert not parece_ejemplo(no)


def test_un_texto_se_valida_segun_su_formato():
    texto = {"clave": "nombre", "formato": "texto", "publico": True, "maximo": 10}
    assert validar_texto(texto, "  Hatary ", True) == "Hatary"
    pares = texto | {"formato": "pares", "maximo": 100}
    assert validar_texto(pares, "Lunes|Inicio\n\n  Martes |  Fin ", True) == "Lunes | Inicio\nMartes | Fin"
    assert validar_texto(texto, "Ejemplo", False) == "Ejemplo"
    assert validar_texto(texto | {"publico": False}, "Ejemplo", False) == "Ejemplo"
    for ficha, valor in ((texto, "x" * 11), (texto, ""), (texto, "Ejemplo"), (pares, "| sin título")):
        with pytest.raises(DatoInvalido) as error:
            validar_texto(ficha, valor, True)
        assert error.value.campo == "nombre"


def test_un_enlace_debe_ser_https_aunque_siga_oculto():
    ficha = {"clave": "entrega_url", "formato": "enlace", "publico": True, "maximo": 300}
    assert validar_texto(ficha, " https://otro.ec/e/hsi ", True) == "https://otro.ec/e/hsi"
    assert validar_texto(ficha, " ", False) == ""
    for valor in ("http://otro.ec", "javascript:alert(1)", "otro.ec", "https://otro.ec/a b"):
        for visible in (True, False):
            with pytest.raises(DatoInvalido) as error:
                validar_texto(ficha, valor, visible)
            assert error.value.campo == "entrega_url"


def test_adjuntos_del_reto():
    assert tipo_adjunto("reto.pdf", PDF) == "application/pdf"
    assert tipo_adjunto("Datos.CSV", b"a,b\n1,2") == "text/csv"
    assert tipo_adjunto("datos.zip", b"PK\x03\x04resto") == "application/zip"
    for nombre, contenido in (
        ("reto.pdf", b"MZ programa"),
        ("datos.csv", b"\x00\x01\x02"),
        ("pagina.html", b"<script>"),
        ("sin_extension", PDF),
        ("vacio.txt", b""),
    ):
        with pytest.raises(DatoInvalido):
            tipo_adjunto(nombre, contenido)


def test_enlaces_del_reto():
    assert validar_enlaces([{"nombre": " Datos ", "url": "https://ejemplo.com/d"}]) == [
        {"nombre": "Datos", "url": "https://ejemplo.com/d"}
    ]
    for malo in ({"nombre": "", "url": "https://ejemplo.com"}, {"nombre": "X", "url": "javascript:alert(1)"}):
        with pytest.raises(DatoInvalido):
            validar_enlaces([malo])


def test_identificador_de_rol():
    assert identificador_de_rol("Mesa de Ayuda", set()) == "mesa_de_ayuda"
    assert identificador_de_rol("Mesa 2", {"mesa"}) == "mesa_b"
    assert identificador_de_rol("Ñ", set()) == "rol_n"
    assert len(identificador_de_rol("a" * 60, {"a" * 30})) <= 30


def test_la_imagen_se_regenera_sin_datos_ocultos():
    foto = Image.new("RGB", (4000, 3000), "red")
    exif = Image.Exif()
    exif[0x010E] = "ubicacion secreta"
    salida = BytesIO()
    foto.save(salida, "JPEG", exif=exif)
    limpia, tipo = limpiar_imagen(salida.getvalue() + b"<?php carga ?>")
    assert tipo == "image/jpeg"
    assert b"secreta" not in limpia and b"php" not in limpia
    with Image.open(BytesIO(limpia)) as abierta:
        assert max(abierta.size) == 2400
    assert limpiar_imagen(PNG)[1] == "image/png"
    assert limpiar_imagen(JPG)[1] == "image/jpeg"


@pytest.mark.parametrize(
    "contenido",
    [b"\x89PNG\r\n\x1a\n" + b"0" * 100, b"\xff\xd8\xff" + b"0" * 100, PNG[: len(PNG) // 2], b"texto"],
)
def test_una_imagen_falsa_o_cortada_se_rechaza(contenido):
    with pytest.raises(DatoInvalido) as error:
        limpiar_imagen(contenido)
    assert error.value.codigo == "tipo_no_valido"


def test_una_imagen_descomunal_se_rechaza_sin_abrirla():
    salida = BytesIO()
    Image.new("1", (9000, 9000)).save(salida, "PNG")
    with pytest.raises(DatoInvalido) as error:
        limpiar_imagen(salida.getvalue())
    assert "grande" in error.value.mensaje
