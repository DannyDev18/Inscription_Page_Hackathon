"""El panel de la organización: invitaciones, roles, avisos, reto, entregas, textos y registro de cambios."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest
from conftest import CLAVE, FECHAS, JPG, PAGO, PDF, PNG, equipo

from app.dominio.entrega import liberar_a_la_hora
from app.dominio.mensajes import publicar_programados

NUEVA = "otra clave bien larga"
ORG = {"correo": "nueva@uta.edu.ec", "nombre": "Nina Paz", "rol": "organizador"}


def enlace_de(sistema, correo: str) -> str:
    [(_, _, texto)] = [c for c in sistema.enviar_correos() if c[0] == correo]
    return texto.split("/cuenta/clave#")[1].split()[0]


def entrar(cliente, correo, clave):
    return cliente.post("/api/sesion/admin", json={"correo": correo, "clave": clave})


def textos(cliente):
    return {t["clave"]: t for t in cliente.get("/api/admin/contenido").json()}


@pytest.fixture
def contenido_igual(sistema):
    """Los textos y roles vienen de la migración: se devuelven a como estaban."""
    antes = sistema.sql("select clave, valor, confirmado from contenido")
    yield
    for fila in antes:
        sistema.sql(
            "update contenido set valor = :valor, confirmado = :confirmado where clave = :clave", **fila
        )


# --- Cuentas ---


def test_invitacion_de_un_solo_uso(sistema):
    admin = sistema.organizador()
    creada = admin.post("/api/admin/cuentas", json=ORG)
    assert creada.status_code == 201
    a_mano = creada.json()["enlace"]
    enlace = enlace_de(sistema, ORG["correo"])
    assert a_mano == enlace  # todavía no había salido ningún correo
    assert enlace not in str(sistema.sql("select datos from correos")) + str(
        sistema.sql("select * from enlaces_clave")
    )

    persona = sistema.cliente()
    datos = persona.post("/api/sesion/enlace", json={"enlace": enlace}).json()
    assert datos == {"nombre": "Nina Paz", "correo": ORG["correo"], "clave_minimo": 12}
    falso = enlace[:-1] + ("0" if enlace[-1] != "0" else "1")
    assert persona.post("/api/sesion/enlace", json={"enlace": falso}).json()["codigo"] == "enlace_vencido"
    assert persona.post("/api/sesion/enlace", json={"enlace": "ñ"}).status_code == 422
    corta = persona.post("/api/sesion/clave-nueva", json={"enlace": enlace, "clave": "corta"})
    assert corta.json()["campo"] == "clave"
    lista = {"enlace": enlace, "clave": NUEVA}
    assert persona.post("/api/sesion/clave-nueva", json=lista).status_code == 204
    assert persona.get("/api/sesion").json()["rol"] == "organizador"
    assert sistema.cliente().post("/api/sesion/clave-nueva", json=lista).status_code == 422
    assert entrar(sistema.cliente(), ORG["correo"], NUEVA).status_code == 204

    otra = admin.post("/api/admin/cuentas", json=ORG | {"correo": "dos@uta.edu.ec"})
    assert otra.json() == {"enlace": None}  # los correos ya salen: el enlace solo llega por ahí


def test_la_cuenta_pendiente_no_entra_y_el_enlace_vence(sistema):
    admin = sistema.organizador()
    enlace = admin.post("/api/admin/cuentas", json=ORG).json()["enlace"]
    cuenta = next(c for c in admin.get("/api/admin/cuentas").json() if c["correo"] == ORG["correo"])
    assert (cuenta["pendiente"], cuenta["ultimo_acceso"]) == (True, None)
    assert entrar(sistema.cliente(), ORG["correo"], CLAVE).status_code == 401
    sistema.ahora += timedelta(hours=24)
    datos = {"enlace": enlace, "clave": NUEVA}
    assert sistema.cliente().post("/api/sesion/clave-nueva", json=datos).status_code == 422


def test_recuperar_la_clave_no_revela_quien_tiene_cuenta(sistema):
    sistema.organizador()
    cliente = sistema.cliente()
    existe = cliente.post("/api/sesion/recuperar", json={"correo": "admin@uta.edu.ec"})
    nadie = cliente.post("/api/sesion/recuperar", json={"correo": "nadie@uta.edu.ec"})
    assert (existe.status_code, existe.text) == (nadie.status_code, nadie.text) == (202, "null")
    assert entrar(cliente, "admin@uta.edu.ec", CLAVE).status_code == 204  # pedirlo no bloquea a nadie
    abierta = sistema.organizador()
    enlace = enlace_de(sistema, "admin@uta.edu.ec")
    assert cliente.post("/api/sesion/clave-nueva", json={"enlace": enlace, "clave": NUEVA}).status_code == 204
    assert abierta.get("/api/sesion").status_code == 401
    assert entrar(sistema.cliente(), "admin@uta.edu.ec", CLAVE).status_code == 401


def test_restablecer_el_acceso_de_otra_persona(sistema):
    admin, finanzas = sistema.organizador(), sistema.organizador("finanzas")
    cuentas = {c["rol"]: c["id"] for c in admin.get("/api/admin/cuentas").json()}
    assert admin.post(f"/api/admin/cuentas/{cuentas['admin']}/restablecer").status_code == 409
    assert admin.post(f"/api/admin/cuentas/{cuentas['finanzas']}/restablecer").status_code == 200
    assert finanzas.get("/api/sesion").status_code == 401
    assert entrar(sistema.cliente(), "finanzas@uta.edu.ec", CLAVE).status_code == 401
    enlace = enlace_de(sistema, "finanzas@uta.edu.ec")
    datos = {"enlace": enlace, "clave": NUEVA}
    assert sistema.cliente().post("/api/sesion/clave-nueva", json=datos).status_code == 204


def test_nombre_de_la_cuenta(sistema):
    admin = sistema.organizador()
    propia = admin.get("/api/admin/cuentas").json()[0]["id"]
    assert admin.patch(f"/api/admin/cuentas/{propia}", json={"nombre": "Ada Paz"}).status_code == 204
    assert admin.get("/api/sesion").json()["nombre"] == "Ada Paz"
    assert admin.patch("/api/sesion", json={"nombre": "Ada  Ruiz"}).status_code == 204
    assert admin.get("/api/sesion").json()["nombre"] == "Ada Ruiz"
    assert admin.patch("/api/sesion", json={"nombre": "A"}).json()["campo"] == "nombre"
    assert sistema.lider().patch("/api/sesion", json={"nombre": "Ana Paz"}).status_code == 403


def test_la_sesion_del_panel_se_cierra_sin_actividad_y_la_del_lider_no(sistema):
    admin, lider = sistema.organizador(), sistema.lider()
    for _ in range(3):
        sistema.ahora += timedelta(minutes=100)
        assert admin.get("/api/sesion").status_code == 200
    sistema.ahora += timedelta(minutes=121)
    assert admin.get("/api/sesion").status_code == 401
    assert lider.get("/api/sesion").status_code == 200


# --- Roles ---


def test_crear_un_rol_y_moverlo_todo_al_borrarlo(sistema):
    admin = sistema.organizador()
    creado = admin.post("/api/admin/roles", json={"nombre": "Mesa de Ayuda", "permisos": ["revisar_pagos"]})
    assert creado.json() == {"id": "mesa_de_ayuda"}
    repetido = admin.post("/api/admin/roles", json={"nombre": "Mesa de Ayuda", "permisos": []})
    assert repetido.json()["campo"] == "nombre"

    def rol():
        roles = admin.get("/api/admin/roles").json()["roles"]
        return next((r for r in roles if r["id"] == "mesa_de_ayuda"), None)

    # Revisar pagos trae consigo ver el comprobante y el equipo
    assert rol()["permisos"] == ["revisar_pagos", "ver_comprobantes", "ver_equipos"]
    admin.post("/api/admin/cuentas", json=ORG | {"rol": "mesa_de_ayuda"})
    assert rol()["cuentas"] == 1
    ruta = "/api/admin/roles/mesa_de_ayuda"
    assert admin.delete(ruta).json()["campo"] == "pasar_a"
    assert admin.delete(ruta, params={"pasar_a": "mesa_de_ayuda"}).status_code == 409
    assert admin.delete(ruta, params={"pasar_a": "organizador"}).status_code == 204
    assert rol() is None
    cuentas = admin.get("/api/admin/cuentas").json()
    assert next(c for c in cuentas if c["correo"] == ORG["correo"])["rol"] == "organizador"


def test_el_rol_protegido_y_los_que_no_existen(sistema):
    admin = sistema.organizador()
    assert admin.delete("/api/admin/roles/admin", params={"pasar_a": "finanzas"}).status_code == 409
    datos = {"nombre": "Inventado", "permisos": ["ver_equipos"]}
    assert admin.put("/api/admin/roles/inventado", json=datos).status_code == 404
    assert admin.delete("/api/admin/roles/inventado").status_code == 404
    malo = {"nombre": "Otro rol", "permisos": ["no_existe"]}
    assert admin.post("/api/admin/roles", json=malo).json()["campo"] == "permisos"


# --- Equipos y pagos ---


def test_orden_paginas_y_busqueda_de_equipos(sistema):
    for i in range(27):
        sistema.sql(
            """insert into equipos (codigo, nombre, nombre_norm, universidad, semestre, lider_nombre,
                                    lider_correo, lider_celular)
               values (:c, :n, :n, 'UTA', 5, 'Ana Paz', :m, '0991234567')""",
            c=f"HS-{i:04d}",
            n=f"equipo {i:02d}",
            m=f"l{i}@uta.edu.ec",
        )
    admin = sistema.organizador()
    pedir = lambda **p: admin.get("/api/admin/equipos", params=p).json()  # noqa: E731
    primera = pedir(orden="nombre")
    assert (len(primera["equipos"]), primera["encontrados"], primera["por_pagina"]) == (25, 27, 25)
    assert [e["nombre"] for e in pedir(orden="nombre", pagina=2)["equipos"]] == ["equipo 25", "equipo 26"]
    assert [e["codigo"] for e in pedir(buscar="l7@uta")["equipos"]] == ["HS-0007"]
    assert admin.get("/api/admin/equipos", params={"estado": "otro"}).status_code == 422
    assert admin.get("/api/admin/equipos", params={"orden": "1; drop table equipos"}).status_code == 422


def test_numero_de_pago_repetido_se_avisa(sistema):
    _, uno, _ = sistema.inscrito()
    sistema.inscrito("beto@uta.edu.ec", "Otro equipo", JPG)
    detalle = sistema.organizador("finanzas").get(f"/api/admin/equipos/{uno}").json()
    comprobante = detalle["comprobantes"][0]
    assert (comprobante["numero"], comprobante["fecha_pago"]) == (PAGO["numero"], PAGO["fecha_pago"])
    assert comprobante["repetido_en"] == [] and len(comprobante["numero_repetido_en"]) == 1
    assert detalle["aceptacion"]["version"]
    assert all(e["repetido"] for e in sistema.organizador().get("/api/admin/equipos").json()["equipos"])


def test_el_comprobante_pide_numero_y_fecha(sistema):
    lider = sistema.lider()
    lider.post("/api/equipo", json=equipo())
    archivo = {"archivo": ("pago.png", PNG)}
    ruta = "/api/equipo/comprobante"
    assert lider.post(ruta, files=archivo).status_code == 422
    malo = lider.post(ruta, data=PAGO | {"fecha_pago": "2027-01-21"}, files=archivo)
    assert malo.json()["campo"] == "fecha_pago"
    assert lider.post(ruta, data=PAGO | {"numero": "x"}, files=archivo).json()["campo"] == "numero"


def test_dos_envios_a_la_vez_del_comprobante_guardan_uno(sistema):
    lider = sistema.lider()
    lider.post("/api/equipo", json=equipo())

    def subir(_):
        archivo = {"archivo": ("pago.png", PNG)}
        return lider.post("/api/equipo/comprobante", data=PAGO, files=archivo).status_code

    with ThreadPoolExecutor(3) as hilos:
        assert sorted(hilos.map(subir, range(3))) == [204, 409, 409]
    assert len([a for a in sistema.archivos.rglob("*") if a.is_file()]) == 1


# --- Avisos ---


def test_aviso_programado_se_publica_solo_una_vez(sistema):
    lider, _ = sistema.confirmado()
    sistema.enviar_correos()
    org = sistema.organizador("organizador")
    assert org.get("/api/admin/avisos/alcance").json() == {"todos": 1, "confirmados": 1}
    aviso = {"titulo": "Mañana empezamos", "cuerpo": "Lleguen temprano", "enviar_correo": True}
    pasado = aviso | {"programado_para": (sistema.ahora - timedelta(minutes=1)).isoformat()}
    assert org.post("/api/admin/avisos", json=pasado).json()["campo"] == "programado_para"
    futuro = aviso | {"programado_para": (sistema.ahora + timedelta(minutes=30)).isoformat()}
    assert org.post("/api/admin/avisos", json=futuro).status_code == 204
    publicar_programados(sistema.recursos())
    assert lider.get("/api/avisos").json() == []
    sistema.ahora += timedelta(minutes=30)
    for _ in range(2):
        publicar_programados(sistema.recursos())
    assert [a["titulo"] for a in lider.get("/api/avisos").json()] == ["Mañana empezamos"]
    assert len(sistema.enviar_correos()) == 1
    [guardado] = org.get("/api/admin/avisos").json()
    assert guardado["publicado_en"] and guardado["programado_para"] is None


def test_borrar_un_aviso_y_sus_limites(sistema):
    org = sistema.organizador("organizador")
    largo = {"titulo": "T" * 81, "cuerpo": "Hola a todos"}
    assert org.post("/api/admin/avisos", json=largo).json()["campo"] == "titulo"
    assert org.post("/api/admin/avisos", json={"titulo": "Hola", "cuerpo": "x" * 2001}).status_code == 422
    org.post("/api/admin/avisos", json={"titulo": "Hola", "cuerpo": "Hola a todos"})
    [aviso] = org.get("/api/admin/avisos").json()
    assert org.delete(f"/api/admin/avisos/{aviso['id']}").status_code == 204
    assert org.delete(f"/api/admin/avisos/{aviso['id']}").status_code == 404


# --- Reto ---


def test_adjuntos_del_reto_solo_para_equipos_confirmados(sistema):
    lider, _ = sistema.confirmado()
    otro = sistema.lider("beto@uta.edu.ec")
    otro.post("/api/equipo", json=equipo("Otro equipo"))
    org = sistema.organizador("organizador")
    malo = org.post("/api/admin/reto/archivos", files={"archivo": ("virus.exe", b"MZ000")})
    assert malo.json()["codigo"] == "tipo_no_valido"
    disfraz = org.post("/api/admin/reto/archivos", files={"archivo": ("base.pdf", b"<html>")})
    assert disfraz.status_code == 422
    for nombre, contenido in (("../../guía año.pdf", PDF), ("datos.csv", b"a,b\n1,2\n")):
        subida = org.post("/api/admin/reto/archivos", files={"archivo": (nombre, contenido)})
        assert subida.status_code == 204, subida.text
    enlaces = [{"nombre": "Datos abiertos", "url": "https://datos.ejemplo.com"}]
    reto = {"titulo": "Reto", "cuerpo": "Secreto", "enlaces": enlaces}
    assert org.put("/api/admin/reto", json=reto).status_code == 204
    sin_https = reto | {"enlaces": [{"nombre": "Mal", "url": "javascript:alert(1)"}]}
    assert org.put("/api/admin/reto", json=sin_https).json()["campo"] == "enlaces"
    archivos = org.get("/api/admin/reto").json()["reto"]["archivos"]
    assert [a["nombre"] for a in archivos] == ["guía año.pdf", "datos.csv"]
    ruta = f"/api/reto/archivos/{archivos[0]['id']}"
    assert lider.get(ruta).status_code == 404  # todavía no empieza

    sistema.empezar_evento()
    visto = lider.get("/api/reto").json()
    assert len(visto["archivos"]) == 2
    respuesta = lider.get(ruta)
    assert respuesta.content == PDF
    assert respuesta.headers["content-disposition"].startswith("attachment")
    assert "sandbox" in respuesta.headers["content-security-policy"]
    assert otro.get(ruta).status_code == 403
    assert sistema.cliente().get(ruta).status_code == 401


def test_el_reto_programado_se_libera_al_empezar(sistema):
    lider, _ = sistema.confirmado()
    sistema.enviar_correos()
    admin = sistema.organizador()
    reto = {"titulo": "Reto", "cuerpo": "Secreto", "automatico": True}
    assert admin.put("/api/admin/reto", json=reto).status_code == 204
    liberar_a_la_hora(sistema.recursos())
    assert sistema.sql("select liberado_en from reto") == [{"liberado_en": None}]
    sistema.ahora = datetime(2027, 2, 4, 13, 0, tzinfo=UTC)
    sistema.sql("update sesiones set vence_en = :v", v=sistema.ahora + timedelta(days=2))
    for _ in range(2):
        liberar_a_la_hora(sistema.recursos())
    assert lider.get("/api/reto").json()["cuerpo"] == "Secreto"
    assert len(sistema.enviar_correos()) == 1


def test_programar_el_reto_exige_poder_liberarlo(sistema):
    org = sistema.organizador("organizador")
    sistema.sql("delete from roles_permisos where rol_id = 'organizador' and permiso_id = 'liberar_reto'")
    try:
        reto = {"titulo": "Reto", "cuerpo": "Secreto"}
        assert org.put("/api/admin/reto", json=reto).status_code == 204
        assert org.put("/api/admin/reto", json=reto | {"automatico": True}).status_code == 403
        assert org.post("/api/admin/reto/liberar").status_code == 403
    finally:
        sistema.sql("insert into roles_permisos values ('organizador', 'liberar_reto')")


# --- Entregas ---


def test_quienes_faltan_por_entregar(sistema):
    uno, _ = sistema.confirmado()
    sistema.confirmado("beto@uta.edu.ec", "Otro equipo")
    org = sistema.organizador("organizador")
    assert org.post("/api/admin/entregas/recordar").status_code == 409  # todavía no se puede entregar
    sistema.empezar_evento()
    datos = {"repositorio_url": "https://github.com/a/b", "presentacion_url": "https://slides.ejemplo.com/1"}
    assert uno.post("/api/equipo/entregas", data=datos).status_code == 204
    sistema.enviar_correos()
    resumen = org.get("/api/admin/entregas/resumen").json()
    assert (resumen["confirmados"], [e["equipo"] for e in resumen["faltan"]]) == (2, ["Otro equipo"])
    for _ in range(2):
        assert org.post("/api/admin/entregas/recordar").json() == {"equipos": 1}
    assert [para for para, _, _ in sistema.enviar_correos()] == ["beto@uta.edu.ec"]


def test_si_se_entrega_en_otra_plataforma_aqui_no_se_reciben_entregas(sistema, contenido_igual):
    lider, _ = sistema.confirmado()
    sistema.inscrito("beto@uta.edu.ec", "Sin confirmar")
    admin, org = sistema.organizador(), sistema.organizador("organizador")
    sistema.empezar_evento()
    sistema.enviar_correos()
    datos = {"repositorio_url": "https://github.com/a/b", "presentacion_url": "https://slides.ejemplo.com/1"}
    resumen = "/api/admin/entregas/resumen"
    assert org.get(resumen).json()["invitados"] is None

    enlace = {"clave": "entrega_url", "valor": "https://otra.ec/e/hsi", "confirmado": True}
    assert admin.put("/api/admin/contenido", json={"textos": [enlace]}).status_code == 204
    textos_web = sistema.cliente().get("/api/evento").json()["textos"]
    assert (textos_web["entrega_url"], textos_web["entrega_plataforma"]) == (enlace["valor"], "SkillProof")
    rechazo = lider.post("/api/equipo/entregas", data=datos)
    assert (rechazo.status_code, rechazo.json()["codigo"]) == (409, "entrega_externa")
    assert "SkillProof" in rechazo.json()["mensaje"]
    # Aquí no se sabe quién entregó allá: ni recordatorios ni conteo
    assert org.post("/api/admin/entregas/recordar").json()["codigo"] == "entrega_externa"
    assert sistema.enviar_correos() == []
    assert org.get("/api/admin/resumen").json()["entregas"] is None
    # Solo los líderes con el pago aprobado, y solo para quien puede ver los contactos
    assert org.get(resumen).json()["invitados"] == ["ana@uta.edu.ec"]
    sistema.sql("delete from roles_permisos where rol_id = 'organizador' and permiso_id = 'ver_equipos'")
    try:
        assert org.get(resumen).json()["invitados"] is None
    finally:
        sistema.sql("insert into roles_permisos values ('organizador', 'ver_equipos')")

    # Al ocultar la dirección vuelve la entrega propia: es el respaldo
    oculto = {"textos": [enlace | {"confirmado": False}]}
    assert admin.put("/api/admin/contenido", json=oculto).status_code == 204
    assert lider.post("/api/equipo/entregas", data=datos).status_code == 204


# --- Textos, fotos y límites ---


def test_los_textos_se_guardan_todos_o_ninguno(sistema, contenido_igual):
    admin = sistema.organizador()
    lema, lugar = textos(admin)["lema"], textos(admin)["lugar"]
    cambios = [
        {"clave": "lema", "valor": "Un lema nuevo", "confirmado": True},
        {"clave": "lugar", "valor": "Texto de ejemplo", "confirmado": True},
    ]
    malo = admin.put("/api/admin/contenido", json={"textos": cambios})
    assert (malo.status_code, malo.json()["campo"]) == (422, "lugar")
    assert textos(admin)["lema"] == lema
    cambios[1]["confirmado"] = False
    assert admin.put("/api/admin/contenido", json={"textos": cambios}).status_code == 204
    assert sistema.cliente().get("/api/evento").json()["textos"]["lema"] == "Un lema nuevo"
    assert "lugar" not in sistema.cliente().get("/api/evento").json()["textos"]
    [version] = admin.get("/api/admin/contenido/lugar/historial").json()
    assert (version["valor"], version["quien"]) == (lugar["valor"], "admin@uta.edu.ec")
    assert admin.put("/api/admin/contenido", json={"textos": cambios}).status_code == 204
    assert len(admin.get("/api/admin/contenido/lugar/historial").json()) == 1  # sin cambios no hay versión


def test_los_ejemplos_publicados_se_advierten_y_no_se_vuelven_a_guardar(sistema, contenido_igual):
    admin = sistema.organizador()
    sistema.sql("update contenido set valor = 'Premio de ejemplo', confirmado = true where clave = 'premios'")
    assert textos(admin)["premios"]["de_ejemplo"]
    assert "Premios" in admin.get("/api/admin/resumen").json()["textos_de_ejemplo"]
    otro = {"clave": "lema", "valor": "Otro lema", "confirmado": True}
    assert admin.put("/api/admin/contenido", json={"textos": [otro]}).status_code == 204


def test_los_motivos_de_rechazo_no_salen_en_la_web(sistema):
    assert "motivos_rechazo" not in sistema.cliente().get("/api/evento").json()["textos"]
    assert "universidades" in sistema.cliente().get("/api/evento").json()["textos"]


def test_subir_una_foto(sistema):
    admin = sistema.organizador()
    subida = admin.post("/api/admin/imagenes", files={"archivo": ("sede.jpg", JPG)})
    foto = sistema.cliente().get(subida.json()["ruta"])
    assert (foto.status_code, foto.headers["content-type"]) == (200, "image/jpeg")
    assert "immutable" in foto.headers["cache-control"]
    assert admin.post("/api/admin/imagenes", files={"archivo": ("a.svg", b"<svg/>")}).status_code == 422
    assert sistema.cliente().get("/api/imagenes/nada").status_code == 404


def test_limites_de_seguridad_en_un_solo_guardado(sistema):
    admin = sistema.organizador()
    malo = {"valores": {"codigo_minutos": 12, "clave_minimo": 1}}
    assert admin.put("/api/admin/parametros", json=malo).json()["campo"] == "clave_minimo"
    actuales = {p["clave"]: p for p in admin.get("/api/admin/parametros").json()}
    assert actuales["codigo_minutos"]["valor"] == 10 and actuales["codigo_minutos"]["unidad"] == "minutos"
    assert all(p["descripcion"] and p["unidad"] for p in actuales.values())


# --- Resumen y registro de cambios ---


def test_el_resumen_muestra_solo_lo_permitido(sistema):
    sistema.inscrito()
    finanzas = sistema.organizador("finanzas").get("/api/admin/resumen").json()
    assert finanzas["totales"] == {"en_revision": 1}
    assert finanzas["entregas"] is None and finanzas["movimientos"] == []
    admin = sistema.organizador().get("/api/admin/resumen").json()
    assert admin["entregas"] == 0 and admin["movimientos"] and "Admin" in admin["roles_sin_codigo"]


def test_registro_de_cambios(sistema):
    sistema.confirmado()
    admin = sistema.organizador()
    admin.patch("/api/admin/evento", json=FECHAS | {"costo_centavos": 3000})
    cambios = admin.get("/api/admin/auditoria").json()
    assert cambios["encontrados"] == len(cambios["movimientos"])
    aprobado = next(m for m in cambios["movimientos"] if m["accion"] == "aprobar_pago")
    assert aprobado["quien"] == "finanzas@uta.edu.ec" and "Killa Lab" in aprobado["sobre"]
    solo = admin.get("/api/admin/auditoria", params={"buscar": "aprobar pago"}).json()["movimientos"]
    assert [m["accion"] for m in solo] == ["aprobar_pago"]
    assert admin.get("/api/admin/auditoria", params={"pagina": 0}).status_code == 422
