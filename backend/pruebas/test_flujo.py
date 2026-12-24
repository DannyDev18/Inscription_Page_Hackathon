"""El camino completo por la API: inscribir, rechazar, corregir, confirmar, ver el reto y entregar."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

from conftest import AHORA, FECHAS, PAGO, PDF, PNG, equipo

CIERRE_ENTREGA = datetime(2027, 2, 5, 20, 0, tzinfo=UTC)


def test_flujo_completo(sistema):
    lider, equipo_id, comprobante = sistema.inscrito()
    mio = lider.get("/api/equipo").json()
    assert mio["estado"] == "en_revision"
    assert mio["lider_celular"] == "0991234567"
    assert len(mio["integrantes"]) == 4

    finanzas = sistema.organizador("finanzas")
    rechazo = finanzas.post(
        f"/api/admin/comprobantes/{comprobante}/rechazar", json={"motivo": "Monto incorrecto"}
    )
    assert rechazo.status_code == 204
    mio = lider.get("/api/equipo").json()
    assert (mio["estado"], mio["motivo_rechazo"], mio["puede_subir"]) == (
        "rechazada",
        "Monto incorrecto",
        True,
    )

    sistema.ahora += timedelta(minutes=5)
    assert (
        lider.post("/api/equipo/comprobante", data=PAGO, files={"archivo": ("p.pdf", PDF)}).status_code == 204
    )
    detalle = finanzas.get(f"/api/admin/equipos/{equipo_id}").json()
    assert [c["estado"] for c in detalle["comprobantes"]] == ["en_revision", "rechazado"]
    nuevo = detalle["comprobantes"][0]["id"]
    assert finanzas.post(f"/api/admin/comprobantes/{nuevo}/aprobar").status_code == 204
    assert lider.get("/api/equipo").json()["estado"] == "confirmada"

    asuntos = [asunto for _, asunto, _ in sistema.enviar_correos()]
    assert any("Recibimos la inscripción" in a for a in asuntos)
    assert any("No pudimos aprobar" in a for a in asuntos)
    assert any("está dentro" in a for a in asuntos)

    assert lider.get("/api/reto").status_code == 404
    sistema.empezar_evento()
    assert lider.get("/api/reto").json()["cuerpo"] == "Secreto"
    datos = {"repositorio_url": "https://github.com/killa/lab"}
    archivos = {"presentacion": ("p.pdf", PDF)}
    assert lider.post("/api/equipo/entregas", data=datos, files=archivos).status_code == 204
    otra = datos | {"presentacion_url": "https://slides.ejemplo.com/1"}
    assert lider.post("/api/equipo/entregas", data=otra).status_code == 204
    assert [e["version"] for e in lider.get("/api/equipo/entregas").json()] == [2, 1]
    ultimas = sistema.organizador("organizador").get("/api/admin/entregas").json()
    assert [(e["equipo"], e["version"]) for e in ultimas] == [("Killa Lab", 2)]


def test_no_entra_una_sexta_persona(sistema):
    respuesta = sistema.lider().post("/api/equipo", json=equipo(personas=6))
    assert respuesta.status_code == 422
    assert respuesta.json()["campo"] == "integrantes"


def test_dos_envios_a_la_vez_con_el_mismo_nombre_guardan_uno(sistema):
    lideres = [sistema.lider(f"l{i}@uta.edu.ec") for i in range(6)]
    nombres = ["Killa Lab", "killa  láb"] * 3
    with ThreadPoolExecutor(6) as hilos:
        estados = list(
            hilos.map(
                lambda x: x[0].post("/api/equipo", json=equipo(x[1])).status_code,
                zip(lideres, nombres, strict=True),
            )
        )
    assert sorted(estados) == [201, 409, 409, 409, 409, 409]


def test_dos_revisores_a_la_vez_gana_uno(sistema):
    _, equipo_id, comprobante = sistema.inscrito()
    aprobar = lambda c: c.post(f"/api/admin/comprobantes/{comprobante}/aprobar")  # noqa: E731
    rechazar = lambda c: c.post(  # noqa: E731
        f"/api/admin/comprobantes/{comprobante}/rechazar", json={"motivo": "Imagen ilegible"}
    )
    clientes = [sistema.organizador("finanzas"), sistema.organizador("admin")] * 2
    with ThreadPoolExecutor(4) as hilos:
        estados = [
            f.result().status_code
            for f in [
                hilos.submit(a, c)
                for a, c in zip([aprobar, rechazar, aprobar, rechazar], clientes, strict=True)
            ]
        ]
    assert sorted(estados) == [204, 409, 409, 409]
    resueltos = "select count(*) as n from bitacora where equipo_id = :e and accion like '%_pago'"
    assert sistema.sql(resueltos, e=equipo_id)[0]["n"] == 1


def test_archivos_que_no_valen(sistema):
    lider = sistema.lider()
    lider.post("/api/equipo", json=equipo())
    grande = PNG + b"0" * (5 * 1024 * 1024 + 100_000)
    for contenido, estado in (
        (grande, 413),
        (PNG + b"0" * 5 * 1024 * 1024, 413),
        (b"MZ\x90\x00" + b"0" * 50, 422),
        (PNG[:8] + b"0" * 50, 422),  # la firma de una imagen y nada más
    ):
        respuesta = lider.post(
            "/api/equipo/comprobante",
            data=PAGO,
            files={"archivo": ("foto.jpg", contenido, "image/jpeg")},
        )
        assert respuesta.status_code == estado, respuesta.text
    assert lider.get("/api/equipo").json()["estado"] == "pendiente"
    assert [a for a in sistema.archivos.rglob("*") if a.is_file()] == []
    assert (
        lider.post("/api/equipo/comprobante", data=PAGO, files={"archivo": ("pago.png", PNG)}).status_code
        == 204
    )


def test_entrega_en_el_segundo_limite_y_un_segundo_tarde(sistema):
    lider, _ = sistema.confirmado()
    sistema.empezar_evento()
    datos = {"repositorio_url": "https://github.com/a/b", "presentacion_url": "https://slides.ejemplo.com/1"}
    sistema.ahora = CIERRE_ENTREGA
    assert lider.post("/api/equipo/entregas", data=datos).status_code == 204
    sistema.ahora = CIERRE_ENTREGA + timedelta(seconds=1)
    tarde = lider.post("/api/equipo/entregas", data=datos)
    assert (tarde.status_code, tarde.json()["codigo"]) == (409, "entrega_cerrada")


def test_el_reto_no_se_filtra_antes_de_tiempo(sistema):
    confirmado, _ = sistema.confirmado()
    pendiente = sistema.lider("beto@uta.edu.ec")
    pendiente.post("/api/equipo", json=equipo("Otro equipo"))
    admin = sistema.organizador()
    assert admin.put("/api/admin/reto", json={"titulo": "TITULO-X", "cuerpo": "CUERPO-X"}).status_code == 204
    assert admin.post("/api/admin/reto/liberar").status_code == 409
    rutas = ["/api/evento", "/api/reto", "/api/equipo", "/api/avisos", "/api/equipo/entregas", "/api/sesion"]
    for cliente in (confirmado, pendiente, sistema.cliente()):
        for ruta in rutas:
            assert "-X" not in cliente.get(ruta).text
    sistema.empezar_evento()
    assert confirmado.get("/api/reto").status_code == 200
    assert pendiente.get("/api/reto").status_code == 403
    assert pendiente.get("/api/equipo/entregas").status_code == 403


def test_plazo_de_un_rechazo_cerca_del_cierre(sistema):
    lider, _, comprobante = sistema.inscrito()
    sistema.sql("update sesiones set vence_en = vence_en + interval '20 days'")
    cierre = datetime.fromisoformat(FECHAS["inscripcion_cierra"])
    sistema.ahora = cierre - timedelta(hours=1)
    finanzas = sistema.organizador("finanzas")
    finanzas.post(f"/api/admin/comprobantes/{comprobante}/rechazar", json={"motivo": "Monto incorrecto"})
    sistema.ahora = cierre + timedelta(hours=22)
    mio = lider.get("/api/equipo").json()
    assert mio["puede_subir"] and not mio["puede_corregir"]
    sistema.ahora = cierre + timedelta(hours=24)
    tarde = lider.post("/api/equipo/comprobante", data=PAGO, files={"archivo": ("p.png", PNG)})
    assert tarde.json()["codigo"] == "fuera_de_plazo"


def test_retirarse_borra_datos_y_archivos(sistema):
    lider, equipo_id, _ = sistema.inscrito()
    assert (sistema.archivos / equipo_id).is_dir()
    assert lider.delete("/api/equipo").status_code == 204
    assert lider.get("/api/equipo").status_code == 404
    assert not (sistema.archivos / equipo_id).exists()
    for tabla in ("equipos", "integrantes", "comprobantes", "correos"):
        assert sistema.sql(f"select count(*) as n from {tabla}")[0]["n"] == 0


def test_correo_que_falla_se_reintenta_sin_perder_la_inscripcion(sistema):
    sistema.inscrito()
    sistema.enviar_correos()
    sistema.sql(
        """update correos set enviado_en = null, intentos = 0, proximo_intento = :a
           where plantilla = 'recibida'""",
        a=AHORA,
    )
    sistema.cartero.falla = True
    assert sistema.enviar_correos() == []
    fila = sistema.sql("select intentos, ultimo_error from correos where plantilla = 'recibida'")[0]
    assert fila == {"intentos": 1, "ultimo_error": "OSError"}
    sistema.cartero.falla = False
    assert sistema.enviar_correos() == []  # todavía no toca
    sistema.ahora += timedelta(minutes=2)
    assert len(sistema.enviar_correos()) == 1
