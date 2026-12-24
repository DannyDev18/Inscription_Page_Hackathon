"""Lista de equipos en .xlsx. Todo va como texto: ninguna celda se interpreta como fórmula."""

from io import BytesIO
from typing import Any

import xlsxwriter

from app.dominio.fases import ECUADOR

COLUMNAS = (
    ("Código", 10),
    ("Equipo", 28),
    ("Universidad", 34),
    ("Semestre", 10),
    ("Líder", 32),
    ("Correo", 32),
    ("Celular", 13),
    ("Integrante 2", 30),
    ("Integrante 3", 30),
    ("Integrante 4", 30),
    ("Integrante 5", 30),
    ("Personas", 10),
    ("Estado", 14),
    ("Inscrito", 18),
)
ESTADOS = {
    "pendiente": "Falta comprobante",
    "en_revision": "Pago por revisar",
    "confirmada": "Confirmada",
    "rechazada": "Rechazada",
}


def libro_equipos(equipos: list[dict[str, Any]]) -> bytes:
    salida = BytesIO()
    with xlsxwriter.Workbook(salida, {"in_memory": True}) as libro:
        hoja = libro.add_worksheet("Equipos")
        negrita = libro.add_format({"bold": True, "bottom": 1})
        for columna, (titulo, ancho) in enumerate(COLUMNAS):
            hoja.set_column(columna, columna, ancho)
            hoja.write_string(0, columna, titulo, negrita)
        for fila, e in enumerate(equipos, start=1):
            otros = (e["integrantes"] + [""] * 4)[:4]
            inscrito = e["creado_en"].astimezone(ECUADOR).strftime("%Y-%m-%d %H:%M")
            textos = {
                0: e["codigo"],
                1: e["nombre"],
                2: e["universidad"],
                4: e["lider_nombre"],
                5: e["lider_correo"],
                6: e["lider_celular"],
                **dict(enumerate(otros, start=7)),
                12: ESTADOS[e["estado"]],
                13: inscrito,
            }
            for columna, texto in textos.items():
                hoja.write_string(fila, columna, texto)
            hoja.write_number(fila, 3, e["semestre"])
            hoja.write_number(fila, 11, e["personas"])
        hoja.freeze_panes(1, 0)
        hoja.autofilter(0, 0, max(len(equipos), 1), len(COLUMNAS) - 1)
    return salida.getvalue()
