"""Matriz de permisos de todas las rutas y reglas puras del dominio y de exportación."""

import re
import zipfile
from datetime import UTC, datetime, timedelta
from io import BytesIO
from uuid import uuid4

import pytest
from conftest import FECHAS, PAGO, PNG, equipo

from app.dominio.entrega import validar_url
from app.dominio.equipo import (
    DatosEquipo,
    normalizar_celular,
    normalizar_nombre,
    validar_equipo,
    validar_persona,
)
from app.dominio.errores import DatoInvalido
from app.dominio.fases import Evento, entrega_a_tiempo, fase, plazo_comprobante, validar_evento
from app.infraestructura.excel import libro_equipos
from app.main import crear_app

ID = str(uuid4())
ROL_PRUEBA = "rol_prueba"
CLAVE_CONTENIDO = "significado"
ARCHIVO = {"archivo": ("foto.png", PNG)}  # se envía como formulario, no como JSON

TODOS = {"admin", "finanzas", "organizador"}
PAGOS = {"admin", "finanzas"}
OPERACION = {"admin", "organizador"}
SOLO_ADMIN = {"admin"}

# Escrita a mano desde la especificación de roles, nunca calculada desde la base.
MATRIZ: list[tuple[str, str, dict | None, set[str]]] = [
    # cualquier cuenta del panel
    ("GET", "/api/admin/resumen", None, TODOS),
    # ver_equipos y exportar_equipos: los tres roles
    ("GET", "/api/admin/equipos", None, TODOS),
    ("GET", "/api/admin/equipos.xlsx", None, TODOS),
    ("GET", f"/api/admin/equipos/{ID}", None, TODOS),
    # corregir_equipos: solo admin
    ("PATCH", f"/api/admin/equipos/{ID}/correo", {"correo": "cambio@uta.edu.ec"}, SOLO_ADMIN),
    ("POST", f"/api/admin/equipos/{ID}/reabrir", {"motivo": "Revisar comprobante otra vez"}, SOLO_ADMIN),
    # ver_comprobantes y revisar_pagos: admin y finanzas
    ("GET", f"/api/admin/comprobantes/{ID}/archivo", None, PAGOS),
    ("POST", f"/api/admin/comprobantes/{ID}/aprobar", None, PAGOS),
    ("POST", f"/api/admin/comprobantes/{ID}/rechazar", {"motivo": "Comprobante borroso"}, PAGOS),
    # avisos: admin y organizador
    ("GET", "/api/admin/avisos", None, OPERACION),
    ("GET", "/api/admin/avisos/alcance", None, OPERACION),
    ("DELETE", f"/api/admin/avisos/{ID}", None, OPERACION),
    ("POST", "/api/admin/avisos", {"titulo": "Aviso de prueba", "cuerpo": "Texto del aviso"}, OPERACION),
    (
        "PATCH",
        f"/api/admin/avisos/{ID}",
        {"titulo": "Aviso editado", "cuerpo": "Texto editado del aviso"},
        OPERACION,
    ),
    # reto y liberar_reto: admin y organizador
    ("GET", "/api/admin/reto", None, OPERACION),
    ("PUT", "/api/admin/reto", {"titulo": "Reto de prueba", "cuerpo": "Descripción del reto"}, OPERACION),
    ("POST", "/api/admin/reto/liberar", None, OPERACION),
    ("POST", "/api/admin/reto/archivos", ARCHIVO, OPERACION),
    ("GET", f"/api/admin/reto/archivos/{ID}", None, OPERACION),
    ("DELETE", f"/api/admin/reto/archivos/{ID}", None, OPERACION),
    # entregas: admin y organizador
    ("GET", "/api/admin/entregas", None, OPERACION),
    ("GET", "/api/admin/entregas/resumen", None, OPERACION),
    ("POST", "/api/admin/entregas/recordar", None, OPERACION),
    ("PATCH", f"/api/admin/entregas/{ID}", {"notas": "Revisado", "revisada": True}, OPERACION),
    ("GET", f"/api/admin/entregas/{ID}/presentacion", None, OPERACION),
    ("GET", "/api/admin/evaluacion", None, OPERACION),
    ("POST", "/api/admin/evaluacion", {"accion": "consultar"}, OPERACION),
    # evento, seguridad, contenido, cuentas, roles y auditoria: solo admin
    ("GET", "/api/admin/evento", None, SOLO_ADMIN),
    ("PATCH", "/api/admin/evento", FECHAS, SOLO_ADMIN),
    ("GET", "/api/admin/cuentas", None, SOLO_ADMIN),
    (
        "POST",
        "/api/admin/cuentas",
        {"correo": "nueva_cuenta@uta.edu.ec", "nombre": "Cuenta Nueva", "rol": "finanzas"},
        SOLO_ADMIN,
    ),
    ("PATCH", f"/api/admin/cuentas/{ID}", {"activo": True}, SOLO_ADMIN),
    ("POST", f"/api/admin/cuentas/{ID}/restablecer", None, SOLO_ADMIN),
    ("GET", "/api/admin/roles", None, SOLO_ADMIN),
    ("POST", "/api/admin/roles", {"nombre": "Rol prueba", "permisos": ["ver_equipos"]}, SOLO_ADMIN),
    (
        "PUT",
        f"/api/admin/roles/{ROL_PRUEBA}",
        {"nombre": "Rol de prueba", "permisos": ["ver_equipos"], "segundo_factor": False},
        SOLO_ADMIN,
    ),
    ("DELETE", f"/api/admin/roles/{ROL_PRUEBA}", None, SOLO_ADMIN),
    ("GET", "/api/admin/contenido", None, SOLO_ADMIN),
    (
        "PUT",
        "/api/admin/contenido",
        {"textos": [{"clave": CLAVE_CONTENIDO, "valor": "Borrador", "confirmado": False}]},
        SOLO_ADMIN,
    ),
    ("GET", f"/api/admin/contenido/{CLAVE_CONTENIDO}/historial", None, SOLO_ADMIN),
    ("POST", "/api/admin/imagenes", ARCHIVO, SOLO_ADMIN),
    ("GET", "/api/admin/parametros", None, SOLO_ADMIN),
    ("PUT", "/api/admin/parametros", {"valores": {"codigo_minutos": 10}}, SOLO_ADMIN),
    ("GET", "/api/admin/integracion", None, SOLO_ADMIN),
    ("PUT", "/api/admin/integracion", {"valores": {"skillproof_url": ""}}, SOLO_ADMIN),
    ("GET", "/api/admin/auditoria", None, SOLO_ADMIN),
]

METODOS_HTTP = {"GET", "POST", "PUT", "PATCH", "DELETE"}

RUTAS_LIDER: list[tuple[str, str, dict]] = [
    ("GET", "/api/equipo", {}),
    ("POST", "/api/equipo", {"json": equipo()}),
    ("PATCH", "/api/equipo", {"json": {k: v for k, v in equipo().items() if k != "acepta"}}),
    ("DELETE", "/api/equipo", {}),
    ("POST", "/api/equipo/comprobante", {"data": PAGO, "files": {"archivo": ("pago.png", PNG)}}),
    ("GET", "/api/avisos", {}),
    ("GET", "/api/reto", {}),
    ("GET", f"/api/reto/archivos/{ID}", {}),
    ("GET", "/api/equipo/entregas", {}),
    (
        "POST",
        "/api/equipo/entregas",
        {
            "data": {
                "repositorio_url": "https://github.com/equipo/proyecto",
                "presentacion_url": "https://ejemplo.com/slides",
            }
        },
    ),
]


def _como_plantilla(ruta: str) -> str:
    """Reemplaza los identificadores concretos de MATRIZ por las plantillas {parametro} de OpenAPI."""
    partes = ruta.split("/")
    plantillas = {
        "equipos": "{equipo_id}",
        "comprobantes": "{comprobante_id}",
        "avisos": "{aviso_id}",
        "entregas": "{entrega_id}",
        "cuentas": "{cuenta_id}",
        "roles": "{rol_id}",
        "contenido": "{clave}",
        "archivos": "{archivo_id}",
    }
    valores = {ID, ROL_PRUEBA, CLAVE_CONTENIDO}
    return "/".join(
        plantillas[partes[i - 1]] if i > 0 and parte in valores and partes[i - 1] in plantillas else parte
        for i, parte in enumerate(partes)
    )


def _pedir(cliente, metodo: str, ruta: str, cuerpo: dict | None):
    if cuerpo is None:
        return cliente.request(metodo, ruta)
    if cuerpo is ARCHIVO:
        return cliente.request(metodo, ruta, files=cuerpo)
    return cliente.request(metodo, ruta, json=cuerpo)


def _codigo_error(respuesta) -> str | None:
    try:
        cuerpo = respuesta.json()
    except ValueError:
        return None
    return cuerpo.get("codigo") if isinstance(cuerpo, dict) else None


def _evento_base(**cambios) -> Evento:
    base = {
        "inscripcion_abre": datetime(2027, 1, 18, 13, 0, tzinfo=UTC),
        "inscripcion_cierra": datetime(2027, 1, 30, 4, 59, tzinfo=UTC),
        "inicia": datetime(2027, 2, 4, 13, 0, tzinfo=UTC),
        "entrega_cierra": datetime(2027, 2, 5, 20, 0, tzinfo=UTC),
        "termina": datetime(2027, 2, 5, 23, 0, tzinfo=UTC),
        "costo_centavos": 2500,
        "max_integrantes": 5,
        "min_integrantes": 1,
    }
    return Evento(**(base | cambios))


def _datos_equipo(**cambios) -> DatosEquipo:
    base = {
        "nombre": "Killa Lab",
        "universidad": "Universidad Técnica de Ambato",
        "semestre": 5,
        "lider_nombre": "Ana María Pérez",
        "lider_celular": "+593 99 123 4567",
        "integrantes": ["Beto Ruiz Mora", "Carla Paz León"],
    }
    return DatosEquipo(**(base | cambios))


# --- Permisos de todas las rutas ---


def test_matriz_cubre_todas_las_rutas_admin():
    esquema = crear_app().openapi()["paths"]
    rutas_api = {
        (metodo.upper(), ruta)
        for ruta, operaciones in esquema.items()
        if ruta.startswith("/api/admin")
        for metodo in operaciones
        if metodo.upper() in METODOS_HTTP
    }
    rutas_matriz = [(metodo, _como_plantilla(ruta)) for metodo, ruta, _, _ in MATRIZ]
    assert len(rutas_matriz) == len(set(rutas_matriz)), "Hay rutas repetidas en MATRIZ."
    assert set(rutas_matriz) == rutas_api


@pytest.mark.parametrize("visitante", ["sin_sesion", "lider", "admin", "finanzas", "organizador"])
def test_permisos_de_rutas_admin(sistema, visitante):
    if visitante == "sin_sesion":
        cliente = sistema.cliente()
    elif visitante == "lider":
        cliente = sistema.lider()
    else:
        cliente = sistema.organizador(visitante)

    fallos: list[str] = []
    for metodo, ruta, cuerpo, permitidos in MATRIZ:
        respuesta = _pedir(cliente, metodo, ruta, cuerpo)
        estado = respuesta.status_code
        codigo = _codigo_error(respuesta)

        if visitante == "sin_sesion":
            if estado != 401:
                fallos.append(f"sin_sesion {metodo} {ruta}: esperaba 401, llegó {estado}")
        elif visitante == "lider":
            if estado != 403:
                fallos.append(f"lider {metodo} {ruta}: esperaba 403, llegó {estado}")
        elif visitante in permitidos:
            if estado in (401, 403):
                fallos.append(f"{visitante} {metodo} {ruta}: permitido, pero llegó {estado} ({codigo})")
        elif estado != 403 or codigo != "sin_permiso":
            fallos.append(f"{visitante} {metodo} {ruta}: esperaba 403 sin_permiso, llegó {estado} ({codigo})")

    sistema.sql("delete from roles where nombre = 'Rol prueba'")
    assert not fallos, "\n".join(fallos)


def test_rutas_de_lider_rechazan_sin_sesion_y_organizadores(sistema):
    visitantes = [
        ("sin_sesion", sistema.cliente(), 401),
        ("admin", sistema.organizador("admin"), 403),
        ("finanzas", sistema.organizador("finanzas"), 403),
        ("organizador", sistema.organizador("organizador"), 403),
    ]
    fallos: list[str] = []
    for nombre, cliente, esperado in visitantes:
        for metodo, ruta, opciones in RUTAS_LIDER:
            respuesta = cliente.request(metodo, ruta, **opciones)
            if respuesta.status_code != esperado:
                fallos.append(f"{nombre} {metodo} {ruta}: esperaba {esperado}, llegó {respuesta.status_code}")
    assert not fallos, "\n".join(fallos)


def test_admin_con_debe_cambiar_clave_es_bloqueado_en_todas_las_rutas(sistema):
    admin = sistema.organizador("admin")
    sistema.sql(
        "update organizadores set debe_cambiar_clave = true where correo = :c",
        c="admin@uta.edu.ec",
    )
    fallos: list[str] = []
    for metodo, ruta, cuerpo, _ in MATRIZ:
        respuesta = _pedir(admin, metodo, ruta, cuerpo)
        codigo = _codigo_error(respuesta)
        if respuesta.status_code != 403 or codigo != "cambiar_clave":
            fallos.append(
                f"{metodo} {ruta}: esperaba 403 cambiar_clave, llegó {respuesta.status_code} ({codigo})"
            )
    assert not fallos, "\n".join(fallos)


# --- Reglas puras del dominio: equipo ---


@pytest.mark.parametrize(
    ("entrada", "esperado"),
    [
        ("Killa Lab", "killa lab"),
        ("  KÍLLÀ\t\n  LÁB  ", "killa lab"),
        ("Ñandú   Ágil", "nandu agil"),
        ("Killa\x00Lab", "killa lab"),
    ],
)
def test_normalizar_nombre(entrada, esperado):
    assert normalizar_nombre(entrada) == esperado


@pytest.mark.parametrize(
    ("entrada", "esperado"),
    [
        ("0991234567", "0991234567"),
        ("099 123-4567", "0991234567"),
        ("(099) 123.4567", "0991234567"),
        ("+593 99 123 4567", "0991234567"),
        ("+593991234567", "0991234567"),
    ],
)
def test_normalizar_celular_valido(entrada, esperado):
    assert normalizar_celular(entrada) == esperado


@pytest.mark.parametrize(
    "invalido",
    ["", "099123456", "09912345678", "0891234567", "+593891234567", "099123456a", "991234567"],
)
def test_normalizar_celular_invalido(invalido):
    with pytest.raises(DatoInvalido) as error:
        normalizar_celular(invalido)
    assert error.value.campo == "lider_celular"


def test_validar_persona():
    assert validar_persona("  Ana   María  Pérez ", "lider_nombre") == "Ana María Pérez"
    exacto = "A" * 59 + " " + "B" * 60
    assert len(exacto) == 120
    assert validar_persona(exacto, "lider_nombre") == exacto

    for invalido in ("", "   ", "Ana", "A" * 60 + " " + "B" * 60):
        with pytest.raises(DatoInvalido) as error:
            validar_persona(invalido, "integrantes.0")
        assert error.value.campo == "integrantes.0"


def test_validar_equipo_limites():
    evento = _evento_base(min_integrantes=2, max_integrantes=4)

    valido = validar_equipo(_datos_equipo(nombre="  AB  ", integrantes=["Beto Ruiz"]), evento)
    assert valido.nombre == "AB"
    assert valido.lider_celular == "0991234567"

    # Límites de nombre (2 a 40)
    assert validar_equipo(_datos_equipo(nombre="A" * 40), evento).nombre == "A" * 40
    for mal_nombre in ("A", "A" * 41, "\u0301\u0301"):
        with pytest.raises(DatoInvalido) as error:
            validar_equipo(_datos_equipo(nombre=mal_nombre), evento)
        assert error.value.campo == "nombre"

    # Límites de universidad (3 letras a 120 caracteres)
    assert validar_equipo(_datos_equipo(universidad="U" * 120), evento).universidad == "U" * 120
    for mal_u in ("UT", "U" * 121):
        with pytest.raises(DatoInvalido) as error:
            validar_equipo(_datos_equipo(universidad=mal_u), evento)
        assert error.value.campo == "universidad"

    # Límites de semestre (1 a 10)
    assert validar_equipo(_datos_equipo(semestre=1), evento).semestre == 1
    assert validar_equipo(_datos_equipo(semestre=10), evento).semestre == 10
    for mal_semestre in (0, 11):
        with pytest.raises(DatoInvalido) as error:
            validar_equipo(_datos_equipo(semestre=mal_semestre), evento)
        assert error.value.campo == "semestre"

    # Límites de integrantes (min_integrantes=2, max_integrantes=4 -> entre 1 y 3 acompañantes)
    otros = ["Beto Ruiz", "Carla Paz", "Dino Vaca", "Elsa Ríos"]
    assert len(validar_equipo(_datos_equipo(integrantes=otros[:3]), evento).integrantes) == 3
    with pytest.raises(DatoInvalido) as error:
        validar_equipo(_datos_equipo(integrantes=[]), evento)
    assert error.value.campo == "integrantes"
    with pytest.raises(DatoInvalido) as error:
        validar_equipo(_datos_equipo(integrantes=otros), evento)
    assert error.value.campo == "integrantes"

    # Integrante con nombre incompleto señala su posición
    with pytest.raises(DatoInvalido) as error:
        validar_equipo(_datos_equipo(integrantes=["Beto Ruiz", "SoloNombre"]), evento)
    assert error.value.campo == "integrantes.1"


# --- Reglas puras del dominio: fases ---


def test_fase_en_fronteras_exactas():
    evento = _evento_base()
    us = timedelta(microseconds=1)
    assert fase(None, evento.inscripcion_abre) == "preparacion"
    assert fase(evento, evento.inscripcion_abre - us) == "proximamente"
    assert fase(evento, evento.inscripcion_abre) == "inscripcion"
    assert fase(evento, evento.inscripcion_cierra) == "inscripcion"
    assert fase(evento, evento.inscripcion_cierra + us) == "previa"
    assert fase(evento, evento.inicia - us) == "previa"
    assert fase(evento, evento.inicia) == "evento"
    assert fase(evento, evento.entrega_cierra) == "evento"
    assert fase(evento, evento.entrega_cierra + us) == "cierre"
    assert fase(evento, evento.termina - us) == "cierre"
    assert fase(evento, evento.termina) == "terminado"
    assert fase(evento, evento.termina + us) == "terminado"


def test_validar_evento_orden_y_limites():
    evento = _evento_base()
    validar_evento(evento)
    # Igualdades permitidas: cierre de inscripción == inicio y cierre de entrega == fin
    validar_evento(
        _evento_base(
            inicia=evento.inscripcion_cierra,
            termina=evento.entrega_cierra,
            costo_centavos=0,
        )
    )

    casos_invalidos = [
        ({"inscripcion_cierra": evento.inscripcion_abre}, "inscripcion_cierra"),
        ({"inscripcion_cierra": evento.inscripcion_abre - timedelta(seconds=1)}, "inscripcion_cierra"),
        ({"inicia": evento.inscripcion_cierra - timedelta(seconds=1)}, "inicia"),
        ({"entrega_cierra": evento.inicia}, "entrega_cierra"),
        ({"entrega_cierra": evento.inicia - timedelta(seconds=1)}, "entrega_cierra"),
        ({"termina": evento.entrega_cierra - timedelta(seconds=1)}, "termina"),
        ({"costo_centavos": -1}, "costo_centavos"),
        ({"min_integrantes": 0}, "min_integrantes"),
        ({"min_integrantes": 4, "max_integrantes": 3}, "min_integrantes"),
        ({"max_integrantes": 6}, "min_integrantes"),
    ]
    for cambios, campo in casos_invalidos:
        with pytest.raises(DatoInvalido) as error:
            validar_evento(_evento_base(**cambios))
        assert error.value.campo == campo


def test_plazo_comprobante():
    evento = _evento_base()
    rechazo_temprano = evento.inscripcion_cierra - timedelta(days=5)
    rechazo_tardio = evento.inscripcion_cierra - timedelta(hours=2)

    # Estados distintos de rechazada o sin fecha de rechazo mantienen el cierre normal
    assert plazo_comprobante(evento, "pendiente", rechazo_tardio, 24) == evento.inscripcion_cierra
    assert plazo_comprobante(evento, "rechazada", None, 24) == evento.inscripcion_cierra
    # Un rechazo temprano nunca acorta el cierre
    assert plazo_comprobante(evento, "rechazada", rechazo_temprano, 24) == evento.inscripcion_cierra
    # Un rechazo cercano al cierre suma las horas de gracia
    assert plazo_comprobante(evento, "rechazada", rechazo_tardio, 24) == rechazo_tardio + timedelta(hours=24)


def test_entrega_a_tiempo_en_segundo_exacto_y_un_microsegundo_despues():
    evento = _evento_base()
    us = timedelta(microseconds=1)
    assert entrega_a_tiempo(evento, evento.inicia - us) is False
    assert entrega_a_tiempo(evento, evento.inicia) is True
    assert entrega_a_tiempo(evento, evento.entrega_cierra) is True
    assert entrega_a_tiempo(evento, evento.entrega_cierra + us) is False


# --- Reglas puras del dominio: entrega ---


def test_validar_url():
    assert validar_url(None, "proyecto_url") is None
    assert validar_url("", "proyecto_url") is None
    assert validar_url("   ", "proyecto_url") is None
    assert validar_url("  https://github.com/equipo/repo  ", "repositorio_url", obligatoria=True) == (
        "https://github.com/equipo/repo"
    )
    en_limite = "https://ejemplo.com/" + "a" * (500 - len("https://ejemplo.com/"))
    assert len(en_limite) == 500
    assert validar_url(en_limite, "repositorio_url", obligatoria=True) == en_limite

    for vacia in (None, "", "   "):
        with pytest.raises(DatoInvalido) as error:
            validar_url(vacia, "repositorio_url", obligatoria=True)
        assert error.value.campo == "repositorio_url"

    for mala in (
        "http://github.com/equipo",
        "javascript:alert(1)",
        "ftp://ejemplo.com/a",
        "github.com/equipo",
        "https://localhost/repo",
        "https://ejemplo.com/con espacio",
        'https://ejemplo.com/"comilla',
        "https://ejemplo.com/<etiqueta>",
        en_limite + "a",
    ):
        with pytest.raises(DatoInvalido) as error:
            validar_url(mala, "proyecto_url")
        assert error.value.campo == "proyecto_url"


# --- Infraestructura: exportación Excel ---


def test_excel_guarda_celular_como_texto_y_evita_formulas():
    contenido = libro_equipos(
        [
            {
                "codigo": "HS-0001",
                "nombre": "=1+1",
                "universidad": "Universidad Técnica de Ambato",
                "semestre": 5,
                "lider_nombre": "Ana María Pérez",
                "lider_correo": "ana@uta.edu.ec",
                "lider_celular": "0991234567",
                "integrantes": ["Beto Ruiz Mora"],
                "personas": 2,
                "estado": "confirmada",
                "creado_en": datetime(2027, 1, 20, 15, 0, tzinfo=UTC),
            }
        ]
    )

    with zipfile.ZipFile(BytesIO(contenido)) as archivo:
        hoja_xml = archivo.read("xl/worksheets/sheet1.xml").decode("utf-8")
        cadenas_xml = archivo.read("xl/sharedStrings.xml").decode("utf-8")

    assert "<f>" not in hoja_xml
    assert "<f " not in hoja_xml

    cadenas = re.findall(r"<t[^>]*>(.*?)</t>", cadenas_xml)
    celda_equipo = re.search(r'<c r="B2"[^>]*t="s"[^>]*><v>(\d+)</v></c>', hoja_xml)
    celda_celular = re.search(r'<c r="G2"[^>]*t="s"[^>]*><v>(\d+)</v></c>', hoja_xml)

    assert celda_equipo is not None
    assert cadenas[int(celda_equipo.group(1))] == "=1+1"
    assert celda_celular is not None
    assert cadenas[int(celda_celular.group(1))] == "0991234567"
