"""Seguridad del ingreso, las sesiones, los roles y los permisos."""

from datetime import timedelta

import pytest
from conftest import CLAVE, SITIO, equipo


def entrar(cliente, correo="admin@uta.edu.ec", clave=CLAVE, **mas):
    return cliente.post("/api/sesion/admin", json={"correo": correo, "clave": clave} | mas)


def test_codigo_vence_se_usa_una_vez_y_tiene_intentos(sistema):
    cliente = sistema.cliente()
    correo = "ana@uta.edu.ec"

    def entrar_con(codigo):
        return cliente.post("/api/sesion/lider", json={"correo": correo, "codigo": codigo}).status_code

    cliente.post("/api/sesion/codigo", json={"correo": correo})
    bueno = sistema.codigo_de(correo)
    malo = "000000" if bueno != "000000" else "111111"
    assert entrar_con(bueno) == 204
    assert entrar_con(bueno) == 422

    cliente.post("/api/sesion/codigo", json={"correo": correo})
    for _ in range(5):
        assert entrar_con(malo) == 422
    assert entrar_con(sistema.codigo_de(correo)) == 422

    cliente.post("/api/sesion/codigo", json={"correo": correo})
    sistema.ahora += timedelta(minutes=10)
    assert entrar_con(sistema.codigo_de(correo)) == 422


def test_codigo_nunca_se_guarda_en_claro(sistema):
    sistema.cliente().post("/api/sesion/codigo", json={"correo": "ana@uta.edu.ec"})
    codigo = sistema.codigo_de("ana@uta.edu.ec")
    volcado = str(sistema.sql("select codigo_hash from codigos_acceso")) + str(
        sistema.sql("select datos from correos")
    )
    assert codigo not in volcado
    [(para, asunto, texto)] = sistema.enviar_correos()
    assert para == "ana@uta.edu.ec" and codigo in asunto and codigo in texto


def test_un_organizador_no_entra_con_codigo_ni_se_revela_que_existe(sistema):
    cliente = sistema.cliente()
    existe = cliente.post("/api/sesion/codigo", json={"correo": "admin@uta.edu.ec"})
    nadie = cliente.post("/api/sesion/codigo", json={"correo": "nadie@uta.edu.ec"})
    assert (existe.status_code, existe.text) == (nadie.status_code, nadie.text)
    assert sistema.sql("select correo from codigos_acceso") == [{"correo": "nadie@uta.edu.ec"}]
    assert entrar(cliente, clave="otra clave cualquiera").text == entrar(cliente, "nadie@uta.edu.ec").text


def test_quien_pasa_a_organizador_pierde_la_entrada_con_codigo(sistema):
    cliente = sistema.cliente()
    cliente.post("/api/sesion/codigo", json={"correo": "nuevo@uta.edu.ec"})
    codigo = sistema.codigo_de("nuevo@uta.edu.ec")
    cuenta = {"correo": "nuevo@uta.edu.ec", "nombre": "Nuevo", "rol": "finanzas", "clave": CLAVE}
    assert sistema.organizador().post("/api/admin/cuentas", json=cuenta).status_code == 204
    datos = {"correo": "nuevo@uta.edu.ec", "codigo": codigo}
    assert cliente.post("/api/sesion/lider", json=datos).status_code == 422


def test_bloqueo_tras_cinco_claves_incorrectas(sistema):
    cliente = sistema.cliente(**{"CF-Connecting-IP": "10.0.0.1"})
    for _ in range(5):
        assert entrar(cliente, clave="incorrecta").status_code == 401
    assert entrar(cliente).status_code == 429
    assert entrar(sistema.cliente(**{"CF-Connecting-IP": "10.0.0.2"})).status_code == 204


def test_cookie_y_token(sistema):
    cliente = sistema.cliente()
    cabecera = entrar(cliente).headers["set-cookie"]
    for parte in ("__Host-hatary_sesion=", "HttpOnly", "Secure", "SameSite=lax", "Path=/"):
        assert parte in cabecera
    assert "Domain" not in cabecera
    token = cliente.cookies["__Host-hatary_sesion"]
    assert token not in str(sistema.sql("select token_hash from sesiones"))
    assert cliente.delete("/api/sesion").status_code == 204
    cliente.cookies.set("__Host-hatary_sesion", token)
    assert cliente.get("/api/sesion").status_code == 401


def test_la_sesion_vence_en_el_servidor(sistema):
    admin = sistema.organizador()
    sistema.ahora += timedelta(hours=8, seconds=1)
    assert admin.get("/api/sesion").status_code == 401


@pytest.mark.parametrize("origen", [None, "https://otra.ejemplo.com", "https://cuadre.ejemplo.com", "null"])
def test_peticiones_de_otro_origen_se_rechazan(sistema, origen):
    admin = sistema.organizador()
    if origen is None:
        del admin.headers["Origin"]
    else:
        admin.headers["Origin"] = origen
    assert admin.post("/api/admin/avisos", json={"titulo": "Hola", "cuerpo": "Hola"}).status_code == 403
    assert admin.delete("/api/sesion").status_code == 403


def test_cuenta_nueva_debe_cambiar_su_clave(sistema):
    cuenta = {"correo": "fin@uta.edu.ec", "nombre": "Fin", "rol": "finanzas", "clave": CLAVE}
    sistema.organizador().post("/api/admin/cuentas", json=cuenta)
    cliente = sistema.cliente()
    entrar(cliente, "fin@uta.edu.ec")
    assert cliente.get("/api/admin/equipos").json()["codigo"] == "cambiar_clave"
    corta = cliente.post("/api/sesion/clave", json={"actual": CLAVE, "nueva": "corta"})
    assert corta.json()["campo"] == "nueva"
    nueva = {"actual": CLAVE, "nueva": "otra clave bien larga"}
    assert cliente.post("/api/sesion/clave", json=nueva).status_code == 204
    assert cliente.get("/api/admin/equipos").status_code == 200


def test_desactivar_una_cuenta_cierra_sus_sesiones(sistema):
    finanzas, admin = sistema.organizador("finanzas"), sistema.organizador()
    cuenta = next(c for c in admin.get("/api/admin/cuentas").json() if c["rol"] == "finanzas")
    assert admin.patch(f"/api/admin/cuentas/{cuenta['id']}", json={"activo": False}).status_code == 204
    assert finanzas.get("/api/sesion").status_code == 401
    assert entrar(sistema.cliente(), "finanzas@uta.edu.ec").status_code == 401


def test_los_permisos_salen_de_la_base_y_cambian_al_instante(sistema):
    admin, organizador = sistema.organizador(), sistema.organizador("organizador")
    assert organizador.get("/api/admin/contenido").status_code == 403
    rol = next(r for r in admin.get("/api/admin/roles").json()["roles"] if r["id"] == "organizador")
    cambios = {"nombre": rol["nombre"], "permisos": rol["permisos"] + ["contenido"]}
    try:
        assert admin.put("/api/admin/roles/organizador", json=cambios).status_code == 204
        assert organizador.get("/api/admin/contenido").status_code == 200
    finally:
        cambios["permisos"] = rol["permisos"]
        admin.put("/api/admin/roles/organizador", json=cambios)
    assert organizador.get("/api/admin/contenido").status_code == 403


def test_siempre_queda_alguien_que_gestione_cuentas(sistema):
    admin = sistema.organizador()
    propia = next(c for c in admin.get("/api/admin/cuentas").json() if c["rol"] == "admin")
    assert admin.patch(f"/api/admin/cuentas/{propia['id']}", json={"activo": False}).status_code == 409
    assert admin.patch(f"/api/admin/cuentas/{propia['id']}", json={"rol": "finanzas"}).status_code == 409
    sin_cuentas = {"nombre": "Admin", "permisos": ["ver_equipos"]}
    assert admin.put("/api/admin/roles/admin", json=sin_cuentas).status_code == 409
    assert "cuentas" in admin.get("/api/sesion").json()["permisos"]


def test_segundo_factor(sistema):
    admin = sistema.organizador()
    permisos = next(r for r in admin.get("/api/admin/roles").json()["roles"] if r["id"] == "admin")[
        "permisos"
    ]
    rol = {"nombre": "Admin", "permisos": permisos, "segundo_factor": True}
    assert admin.put("/api/admin/roles/admin", json=rol).status_code == 409  # aún no ha salido ningún correo
    sistema.cliente().post("/api/sesion/codigo", json={"correo": "ana@uta.edu.ec"})
    sistema.enviar_correos()
    try:
        assert admin.put("/api/admin/roles/admin", json=rol).status_code == 204
        cliente = sistema.cliente()
        primero = entrar(cliente)
        assert (primero.status_code, primero.json()["codigo"]) == (401, "codigo_requerido")
        assert "set-cookie" not in primero.headers
        codigo = sistema.codigo_de("admin@uta.edu.ec")
        assert entrar(cliente, clave="incorrecta", codigo=codigo).status_code == 401
        assert entrar(cliente, codigo="12345").status_code == 422
        assert entrar(cliente, codigo=codigo).status_code == 204
        assert entrar(sistema.cliente(), codigo=codigo).status_code == 422
    finally:
        admin.put("/api/admin/roles/admin", json=rol | {"segundo_factor": False})


def test_un_lider_no_alcanza_datos_de_otro_ni_del_panel(sistema):
    _, equipo_id, comprobante = sistema.inscrito()
    otro = sistema.lider("beto@uta.edu.ec")
    otro.post("/api/equipo", json=equipo("Otro equipo"))
    assert otro.get("/api/equipo").json()["nombre"] == "Otro equipo"
    for ruta in (f"/api/admin/equipos/{equipo_id}", f"/api/admin/comprobantes/{comprobante}/archivo"):
        assert otro.get(ruta).status_code == 403
        assert sistema.cliente().get(ruta).status_code == 401


def test_comprobante_se_sirve_aislado(sistema):
    _, _, comprobante = sistema.inscrito()
    ruta = f"/api/admin/comprobantes/{comprobante}/archivo"
    assert sistema.organizador("organizador").get(ruta).status_code == 403
    respuesta = sistema.organizador("finanzas").get(ruta)
    assert respuesta.headers["content-type"] == "image/png"
    assert respuesta.headers["cache-control"] == "private, no-store"
    assert respuesta.headers["x-content-type-options"] == "nosniff"
    assert "sandbox" in respuesta.headers["content-security-policy"]
    assert sistema.sql("select 1 as x from bitacora where accion = 'ver_comprobante'")


def test_cambiar_correo_del_lider_cierra_su_sesion(sistema):
    lider, equipo_id, _ = sistema.inscrito()
    admin = sistema.organizador()
    ruta = f"/api/admin/equipos/{equipo_id}/correo"
    assert admin.patch(ruta, json={"correo": "admin@uta.edu.ec"}).status_code == 409
    assert admin.patch(ruta, json={"correo": "nueva@uta.edu.ec"}).status_code == 204
    assert lider.get("/api/equipo").status_code == 401
    assert sistema.lider("nueva@uta.edu.ec").get("/api/equipo").json()["id"] == equipo_id


def test_identificadores_raros_dan_404(sistema):
    admin = sistema.organizador()
    assert admin.get("/api/admin/equipos/no-es-uuid").status_code == 404
    assert admin.post("/api/admin/comprobantes/x' or 1=1--/aprobar").status_code in (404, 409)
    assert admin.get("/api/admin/equipos", params={"buscar": "%_\\' or 1=1"}).json()["equipos"] == []
    assert admin.base_url == SITIO
