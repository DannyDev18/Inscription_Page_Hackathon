"""Pruebas de validación de repositorios, congelamiento al cierre y evaluación en SkillProof (B3-B5)."""

import json
from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from conftest import FECHAS

from app.dominio.acceso import Sesion
from app.dominio.errores import (
    ConflictoDeEstado,
    DatoInvalido,
    EntregaRechazada,
    EvaluadorNoDisponible,
    SinPermiso,
    SinSesion,
)
from app.dominio.evaluacion import (
    actualizar_resultados,
    cerrar_envio,
    congelar_commits,
    enviar_siguiente_entrega,
    ordenar,
    validar_ajuste,
    validar_repositorio,
    ver,
)

REPO = "https://github.com/killa/lab"
CIERRE = datetime(2027, 2, 5, 20, 0, tzinfo=UTC)
DATOS = {"repositorio_url": REPO, "presentacion_url": "https://slides.ejemplo.com/1"}
EVENTO_ID = "11111111-1111-1111-1111-111111111111"


def exigir_github(sistema) -> None:
    sistema.sql("update parametros set valor = 1 where clave = 'repositorio_github'")
    ajustar(sistema, "skillproof_url", "https://skillproof.ejemplo.com")


def ajustar(sistema, clave: str, valor: str) -> None:
    sistema.sql("update integracion set valor = :v where clave = :c", v=valor, c=clave)


def entregado(sistema):
    lider, equipo_id = sistema.confirmado()
    sistema.empezar_evento()
    exigir_github(sistema)
    sistema.repositorios.commits[REPO] = "a" * 40
    assert lider.post("/api/equipo/entregas", data=DATOS).status_code == 204
    return lider, equipo_id


@pytest.mark.parametrize("url", [REPO, f"{REPO}/", f"{REPO}.git"])
def test_repositorio_se_guarda_igual(url):
    assert validar_repositorio(url) == REPO


@pytest.mark.parametrize(
    "url",
    [
        "https://gitlab.com/a/b",
        "https://github.com/killa",
        f"{REPO}/tree/main",
        "https://github.com.malo.ec/a/b",
        "https://github.com/killa/.",
        "https://github.com/killa/..",
    ],
)
def test_repositorio_que_no_es_de_github(url):
    with pytest.raises(DatoInvalido) as error:
        validar_repositorio(url)
    assert error.value.campo == "repositorio_url"


def test_repositorio_privado_se_avisa_al_entregar(sistema):
    lider, _ = sistema.confirmado()
    sistema.empezar_evento()
    exigir_github(sistema)
    respuesta = lider.post("/api/equipo/entregas", data=DATOS)
    assert (respuesta.status_code, respuesta.json()["codigo"]) == (422, "repositorio_no_visible")
    assert respuesta.json()["campo"] == "repositorio_url"
    sistema.repositorios.commits[REPO] = "a" * 40
    assert lider.post("/api/equipo/entregas", data=DATOS).status_code == 204
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "a" * 40}]


def test_github_caido_no_impide_entregar(sistema):
    lider, _ = sistema.confirmado()
    sistema.empezar_evento()
    exigir_github(sistema)
    sistema.repositorios.caido = True
    assert lider.post("/api/equipo/entregas", data=DATOS).status_code == 204
    assert sistema.sql("select commit_sha, commit_en from entregas") == [
        {"commit_sha": None, "commit_en": None}
    ]


def test_sin_el_parametro_no_se_consulta_github(sistema):
    lider, _ = sistema.confirmado()
    sistema.empezar_evento()
    assert lider.post("/api/equipo/entregas", data=DATOS).status_code == 204
    assert sistema.repositorios.consultas == []


def test_congela_el_ultimo_commit_solo_despues_del_cierre(sistema):
    entregado(sistema)
    sistema.repositorios.commits[REPO] = "b" * 40
    sistema.ahora = CIERRE
    congelar_commits(sistema.recursos())
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "a" * 40}]
    sistema.ahora = CIERRE + timedelta(seconds=1)
    congelar_commits(sistema.recursos())
    sistema.repositorios.commits[REPO] = "c" * 40  # lo que se suba después no cuenta
    congelar_commits(sistema.recursos())
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "b" * 40}]


def test_si_se_amplia_el_plazo_se_vuelve_a_congelar(sistema):
    entregado(sistema)
    sistema.ahora = CIERRE + timedelta(minutes=1)
    congelar_commits(sistema.recursos())
    sistema.sql("update evento set entrega_cierra = entrega_cierra + interval '1 hour'")
    sistema.repositorios.commits[REPO] = "d" * 40
    sistema.ahora = CIERRE + timedelta(minutes=61)
    congelar_commits(sistema.recursos())
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "d" * 40}]


def test_si_el_repositorio_desaparece_queda_el_commit_de_la_entrega(sistema):
    entregado(sistema)
    sistema.repositorios.commits.clear()
    sistema.ahora = CIERRE + timedelta(minutes=1)
    congelar_commits(sistema.recursos())
    fila = sistema.sql("select commit_sha, commit_error, commit_en from entregas")[0]
    assert (fila["commit_sha"], fila["commit_en"]) == ("a" * 40, sistema.ahora)
    assert fila["commit_error"]


def test_github_caido_se_reintenta_en_la_siguiente_ronda(sistema):
    entregado(sistema)
    sistema.ahora = CIERRE + timedelta(minutes=1)
    sistema.repositorios.caido = True
    congelar_commits(sistema.recursos())
    sistema.repositorios.caido = False
    sistema.repositorios.commits[REPO] = "b" * 40
    congelar_commits(sistema.recursos())
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "b" * 40}]


def test_enlace_no_github_anterior_queda_con_error_sin_reintentar(sistema):
    lider, _ = sistema.confirmado()
    sistema.empezar_evento()
    datos = DATOS | {"repositorio_url": "https://gitlab.com/killa/lab"}
    assert lider.post("/api/equipo/entregas", data=datos).status_code == 204
    exigir_github(sistema)
    primera = CIERRE + timedelta(minutes=1)
    sistema.ahora = primera
    congelar_commits(sistema.recursos())
    fila = sistema.sql("select commit_sha, commit_error, commit_en from entregas")[0]
    assert fila["commit_sha"] is None
    assert fila["commit_en"] == primera
    assert fila["commit_error"]
    assert sistema.repositorios.consultas == []

    sistema.ahora = CIERRE + timedelta(minutes=5)
    congelar_commits(sistema.recursos())
    otra = sistema.sql("select commit_sha, commit_error, commit_en from entregas")[0]
    assert otra == fila
    assert sistema.repositorios.consultas == []


def test_con_evaluacion_iniciada_no_congela(sistema):
    entregado(sistema)
    sistema.repositorios.consultas.clear()
    sistema.repositorios.commits[REPO] = "b" * 40
    sistema.ahora = CIERRE + timedelta(minutes=1)
    sistema.sql(
        """insert into evaluacion (iniciada_en, iniciada_por)
           select :ahora, id from organizadores limit 1""",
        ahora=sistema.ahora,
    )
    congelar_commits(sistema.recursos())
    assert sistema.repositorios.consultas == []
    assert sistema.sql("select commit_sha from entregas") == [{"commit_sha": "a" * 40}]


def test_con_parametro_apagado_congelar_no_consulta_github(sistema):
    lider, _ = sistema.confirmado()
    sistema.empezar_evento()
    assert lider.post("/api/equipo/entregas", data=DATOS).status_code == 204
    sistema.repositorios.commits[REPO] = "b" * 40
    sistema.ahora = CIERRE + timedelta(minutes=1)
    congelar_commits(sistema.recursos())
    assert sistema.repositorios.consultas == []
    assert sistema.sql("select commit_sha, commit_en, commit_error from entregas") == [
        {"commit_sha": None, "commit_en": None, "commit_error": None}
    ]


# --- Paso B5: enviar, cerrar y consultar la evaluación en SkillProof ---


def sesion_de(sistema, rol: str = "organizador") -> Sesion:
    correo = f"{rol}@uta.edu.ec"
    if not sistema.sql("select 1 as x from organizadores where correo = :c", c=correo):
        sistema.organizador(rol)
    fila = sistema.sql(
        """select o.id::text as id, o.correo, o.nombre, o.rol,
                  array(select permiso_id from roles_permisos p where p.rol_id = o.rol) as permisos
           from organizadores o where o.correo = :c""",
        c=correo,
    )[0]
    return Sesion(
        correo=fila["correo"],
        organizador_id=fila["id"],
        nombre=fila["nombre"],
        rol=fila["rol"],
        permisos=frozenset(fila["permisos"]),
    )


def lista(sistema, n: int = 1) -> list[str]:
    lideres = [sistema.confirmado(f"e{i}@uta.edu.ec", f"Equipo {i}") for i in range(1, n + 1)]
    sistema.empezar_evento()
    exigir_github(sistema)
    sistema.repositorios.commits[REPO] = "a" * 40
    for lider, _ in lideres:
        assert lider.post("/api/equipo/entregas", data=DATOS).status_code == 204
    sistema.ahora = CIERRE + timedelta(minutes=1)
    congelar_commits(sistema.recursos())
    ordenar(sistema.recursos(), sesion_de(sistema), "iniciar")
    filas = sistema.sql("select id::text as id, codigo from equipos")
    por_id = {fila["id"]: fila["codigo"] for fila in filas}
    return [por_id[equipo_id] for _, equipo_id in lideres]


def _enviar_todo(sistema) -> None:
    """Una ronda del servicio de tareas."""
    while enviar_siguiente_entrega(sistema.recursos(), sistema.evaluador):
        pass


def _evaluaciones_por_codigo(sistema) -> dict[str, dict]:
    filas = sistema.sql(
        """select e.codigo, v.estado, v.intentos, v.proximo_intento, v.ultimo_error,
                  v.total, v.criterios, v.alertas, v.actualizado_en
           from evaluaciones v
           join entregas n on n.id = v.entrega_id
           join equipos e on e.id = n.equipo_id"""
    )
    return {fila["codigo"]: fila for fila in filas}


def test_no_se_envia_antes_del_cierre(sistema):
    entregado(sistema)
    quien = sesion_de(sistema)
    sistema.ahora = CIERRE
    estado = ver(sistema.recursos(), quien)
    assert estado["activa"] is True
    assert estado["plazo_cerrado"] is False
    with pytest.raises(ConflictoDeEstado):
        ordenar(sistema.recursos(), quien, "iniciar")

    sistema.ahora = CIERRE + timedelta(seconds=1)
    estado = ver(sistema.recursos(), quien)
    assert estado["plazo_cerrado"] is True
    assert estado["por_congelar"] == 1
    with pytest.raises(ConflictoDeEstado):
        ordenar(sistema.recursos(), quien, "iniciar")

    congelar_commits(sistema.recursos())
    assert ver(sistema.recursos(), quien)["por_congelar"] == 0
    ordenar(sistema.recursos(), quien, "iniciar")
    estado = ver(sistema.recursos(), quien)
    assert estado["iniciada_en"] == sistema.ahora
    assert estado["pendientes"] == 1


def test_iniciar_dos_veces(sistema):
    lista(sistema, 2)
    quien = sesion_de(sistema)
    with pytest.raises(ConflictoDeEstado):
        ordenar(sistema.recursos(), quien, "iniciar")
    assert sistema.sql("select count(*) as n from evaluaciones")[0]["n"] == 2


def test_sin_skillproof_no_se_inicia(sistema):
    entregado(sistema)
    sistema.ahora = CIERRE + timedelta(minutes=1)
    congelar_commits(sistema.recursos())
    quien = sesion_de(sistema)

    ajustar(sistema, "skillproof_url", "")
    assert ver(sistema.recursos(), quien)["activa"] is False
    with pytest.raises(ConflictoDeEstado):
        ordenar(sistema.recursos(), quien, "iniciar")

    ajustar(sistema, "skillproof_url", "https://skillproof.ejemplo.com")
    sistema.sql("update parametros set valor = 0 where clave = 'repositorio_github'")
    assert ver(sistema.recursos(), quien)["activa"] is False
    with pytest.raises(ConflictoDeEstado):
        ordenar(sistema.recursos(), quien, "iniciar")


def test_envia_codigo_y_no_datos_personales(sistema):
    [codigo] = lista(sistema, 1)
    estado_en_red: list[dict] = []
    enviar_original = sistema.evaluador.enviar

    def comprobar_durante_envio(conexion, referencia: str, repositorio: str, commit: str) -> None:
        estado_en_red.append(_evaluaciones_por_codigo(sistema)[referencia])
        enviar_original(conexion, referencia, repositorio, commit)

    sistema.evaluador.enviar = comprobar_durante_envio
    assert enviar_siguiente_entrega(sistema.recursos(), sistema.evaluador) is True
    assert enviar_siguiente_entrega(sistema.recursos(), sistema.evaluador) is False
    assert sistema.evaluador.enviadas == {codigo: (REPO, "a" * 40)}
    assert estado_en_red[0]["intentos"] == 1
    assert estado_en_red[0]["proximo_intento"] > sistema.ahora


def test_falla_pasajera_espera_y_no_repite_las_enviadas(sistema):
    c1, c2 = lista(sistema, 2)
    sistema.evaluador.fallas[c1] = EvaluadorNoDisponible("HTTP 503")

    # Dos rondas: la que falla corta la suya, y en la siguiente sale la otra
    _enviar_todo(sistema)
    _enviar_todo(sistema)
    filas = _evaluaciones_por_codigo(sistema)
    assert filas[c1]["estado"] == "pendiente"
    assert filas[c1]["intentos"] == 1
    assert filas[c1]["proximo_intento"] > sistema.ahora
    assert filas[c1]["ultimo_error"] == "HTTP 503"
    assert filas[c2]["estado"] == "enviada"
    assert filas[c2]["intentos"] == 1

    # No se repite la que ya fue enviada ni se reintenta antes de proximo_intento
    sistema.evaluador.fallas.pop(c1)
    sistema.evaluador.fallas[c2] = AssertionError("no debe reenviarse")
    assert enviar_siguiente_entrega(sistema.recursos(), sistema.evaluador) is False

    sistema.ahora = filas[c1]["proximo_intento"]
    _enviar_todo(sistema)
    filas = _evaluaciones_por_codigo(sistema)
    assert filas[c1]["estado"] == "enviada"
    assert filas[c1]["intentos"] == 2
    assert filas[c2]["estado"] == "enviada"
    assert filas[c2]["intentos"] == 1


def test_si_skillproof_no_responde_la_ronda_se_corta_y_se_avisa(sistema):
    codigos = lista(sistema, 3)
    sistema.evaluador.fallas = {codigo: EvaluadorNoDisponible("sin conexión") for codigo in codigos}

    _enviar_todo(sistema)
    assert len(sistema.evaluador.intentadas) == 1  # no espera 30 segundos por cada equipo
    assert ver(sistema.recursos(), sesion_de(sistema))["ultimo_error"] == "sin conexión"

    sistema.evaluador.fallas = {}
    _enviar_todo(sistema)
    estado = ver(sistema.recursos(), sesion_de(sistema))
    assert (estado["enviadas"], estado["ultimo_error"]) == (2, None)


def test_agotar_intentos_marca_error(sistema):
    [codigo] = lista(sistema, 1)
    sistema.evaluador.fallas[codigo] = EvaluadorNoDisponible("sin conexión")
    maximo = sistema.sql("select valor from parametros where clave = 'evaluacion_intentos'")[0]["valor"]

    for intento in range(1, maximo + 1):
        _enviar_todo(sistema)
        fila = _evaluaciones_por_codigo(sistema)[codigo]
        assert fila["intentos"] == intento
        esperado = "error" if intento == maximo else "pendiente"
        assert fila["estado"] == esperado
        sistema.ahora = fila["proximo_intento"]

    assert enviar_siguiente_entrega(sistema.recursos(), sistema.evaluador) is False
    estado = ver(sistema.recursos(), sesion_de(sistema))
    assert (estado["pendientes"], estado["fallidas"]) == (0, 1)


def test_si_el_servicio_se_reinicia_en_el_ultimo_intento_no_queda_atascada(sistema):
    [codigo] = lista(sistema, 1)
    # Reservó el último intento y se apagó antes de anotar el resultado
    sistema.sql(
        """update evaluaciones
           set intentos = (select valor from parametros where clave = 'evaluacion_intentos')"""
    )
    sistema.evaluador.fallas[codigo] = EvaluadorNoDisponible("sin conexión")
    _enviar_todo(sistema)
    assert _evaluaciones_por_codigo(sistema)[codigo]["estado"] == "error"


def test_rechazo_definitivo_no_se_reintenta(sistema):
    [codigo] = lista(sistema, 1)
    sistema.evaluador.fallas[codigo] = EntregaRechazada("repo_not_public")

    assert enviar_siguiente_entrega(sistema.recursos(), sistema.evaluador) is True
    fila = _evaluaciones_por_codigo(sistema)[codigo]
    assert fila["estado"] == "error"
    assert fila["intentos"] == 1
    assert fila["ultimo_error"] == "repo_not_public"

    sistema.ahora += timedelta(hours=2)
    assert enviar_siguiente_entrega(sistema.recursos(), sistema.evaluador) is False


def test_no_cierra_con_fallidas_sin_permiso(sistema):
    c1, c2 = lista(sistema, 2)
    sistema.evaluador.fallas[c1] = EntregaRechazada("commit_not_found")
    _enviar_todo(sistema)

    cerrar_envio(sistema.recursos(), sistema.evaluador)
    assert sistema.evaluador.cerrado_con is None
    assert ver(sistema.recursos(), sesion_de(sistema))["cerrada_en"] is None

    ordenar(sistema.recursos(), sesion_de(sistema), "continuar")
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    assert sistema.evaluador.cerrado_con == 1
    estado = ver(sistema.recursos(), sesion_de(sistema))
    assert estado["cerrada_en"] == sistema.ahora
    assert (estado["enviadas"], estado["fallidas"]) == (1, 1)


def test_guarda_resultados_y_alertas(sistema):
    c1, c2 = lista(sistema, 2)
    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)

    sistema.evaluador.respuesta = {
        "event": {"id": EVENTO_ID, "name": "Hatary 2027", "status": "review"},
        "similarity_ready": True,
        "submissions": [
            {
                "external_ref": c1,
                "commit_sha": "a" * 40,
                "status": "scored",
                "error": None,
                "total": 82.5,
                "criteria": [
                    {
                        "key": "tecnica",
                        "name": "Técnica",
                        "weight": 40,
                        "score": 8,
                        "justification": "Código claro y pruebas completas.",
                    }
                ],
            },
            {
                "external_ref": c2,
                "commit_sha": "a" * 40,
                "status": "scored",
                "error": None,
                "total": 74.26,
                "criteria": [
                    {
                        "key": "arquitectura",
                        "name": "A" * 250,
                        "weight": 60,
                        "score": 7,
                        "justification": "M" * 2500,
                    }
                ],
            },
        ],
        "similarity": [{"a": c1, "b": c2, "signal": "shared_code", "score": 0.72}],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)

    filas = _evaluaciones_por_codigo(sistema)
    assert filas[c1]["estado"] == "calificada"
    assert filas[c1]["total"] == Decimal("82.5")
    assert filas[c1]["criterios"] == [
        {
            "nombre": "Técnica",
            "peso": 40.0,
            "nota": 8,
            "motivo": "Código claro y pruebas completas.",
        }
    ]
    assert filas[c1]["alertas"] == [{"codigo": c2, "senal": "shared_code", "puntaje": 0.72}]

    assert filas[c2]["estado"] == "calificada"
    assert filas[c2]["total"] == Decimal("74.3")
    assert len(filas[c2]["criterios"][0]["nombre"]) == 200
    assert len(filas[c2]["criterios"][0]["motivo"]) == 2000
    assert filas[c2]["alertas"] == [{"codigo": c1, "senal": "shared_code", "puntaje": 0.72}]

    estado = ver(sistema.recursos(), sesion_de(sistema))
    assert estado["enviadas"] == 0
    assert estado["calificadas"] == 2
    assert estado["terminada_en"] == sistema.ahora
    assert estado["enlace"] == f"https://skillproof.ejemplo.com/org/integrity/{EVENTO_ID}"
    assert estado["ultimo_error"] is None


def test_no_termina_hasta_comparar_el_codigo(sistema):
    [codigo] = lista(sistema, 1)
    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)

    sistema.evaluador.respuesta = {
        "event": {"id": EVENTO_ID, "name": "Hatary 2027", "status": "review"},
        "similarity_ready": False,
        "submissions": [
            {
                "external_ref": codigo,
                "commit_sha": "a" * 40,
                "status": "scored",
                "error": None,
                "total": 82.5,
                "criteria": [],
            }
        ],
        "similarity": [],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    estado = ver(sistema.recursos(), sesion_de(sistema))
    assert estado["terminada_en"] is None
    assert estado["calificadas"] == 1
    assert estado["enviadas"] == 0

    sistema.evaluador.respuesta["similarity_ready"] = True
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    assert ver(sistema.recursos(), sesion_de(sistema))["terminada_en"] == sistema.ahora


def test_respuesta_con_equipo_desconocido(sistema):
    [codigo] = lista(sistema, 1)
    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)

    sistema.evaluador.respuesta = {
        "event": {"id": EVENTO_ID, "name": "Hatary 2027", "status": "published"},
        "similarity_ready": True,
        "submissions": [
            {
                "external_ref": "HS-9999",
                "commit_sha": "b" * 40,
                "status": "scored",
                "error": None,
                "total": 99.0,
                "criteria": [],
            },
            {
                "external_ref": codigo,
                "commit_sha": "a" * 40,
                "status": "scored",
                "error": None,
                "total": 80.0,
                "criteria": [],
            },
        ],
        "similarity": [
            {"a": codigo, "b": "HS-9999", "signal": "shared_code", "score": 0.9},
            {"a": "HS-8888", "b": "HS-9999", "signal": "same_repo", "score": 1.0},
        ],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)

    filas = _evaluaciones_por_codigo(sistema)
    assert list(filas) == [codigo]
    assert filas[codigo]["estado"] == "calificada"
    assert filas[codigo]["total"] == Decimal("80.0")
    assert filas[codigo]["alertas"] == []
    assert ver(sistema.recursos(), sesion_de(sistema))["terminada_en"] == sistema.ahora


def test_no_se_mueve_el_cierre_con_la_evaluacion_iniciada(sistema):
    lista(sistema, 1)
    admin = sistema.organizador("admin")

    con_otro_cierre = FECHAS | {"entrega_cierra": "2027-02-05T21:00:00Z"}
    assert admin.patch("/api/admin/evento", json=con_otro_cierre).status_code == 409

    con_otro_costo = FECHAS | {"costo_centavos": 3000}
    respuesta = admin.patch("/api/admin/evento", json=con_otro_costo)
    assert respuesta.status_code == 200
    assert respuesta.json()["costo_centavos"] == 3000


def test_el_lider_no_ve_la_evaluacion(sistema):
    lider, equipo_id = entregado(sistema)
    sistema.repositorios.commits.clear()  # deja commit_error pero conserva commit_sha de la entrega
    sistema.ahora = CIERRE + timedelta(minutes=1)
    congelar_commits(sistema.recursos())
    ordenar(sistema.recursos(), sesion_de(sistema), "iniciar")
    codigo = sistema.sql("select codigo from equipos where id = :id", id=equipo_id)[0]["codigo"]
    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    sistema.evaluador.respuesta = {
        "event": {"id": EVENTO_ID, "name": "Hatary 2027", "status": "review"},
        "similarity_ready": True,
        "submissions": [
            {
                "external_ref": codigo,
                "commit_sha": "a" * 40,
                "status": "scored",
                "error": None,
                "total": 82.5,
                "criteria": [
                    {
                        "key": "tecnica",
                        "name": "Técnica",
                        "weight": 40,
                        "score": 8,
                        "justification": "Motivo interno del jurado",
                    }
                ],
            }
        ],
        "similarity": [],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)

    respuesta = lider.get("/api/equipo/entregas")
    assert respuesta.status_code == 200
    entrega = respuesta.json()[0]
    for campo in ("total", "criterios", "alertas", "commit_error", "evaluacion_total", "evaluacion_estado"):
        assert campo not in entrega
    assert "Motivo interno del jurado" not in respuesta.text
    assert "82.5" not in respuesta.text


def test_sin_permiso_entregas_no_puede_ver_ni_ordenar(sistema):
    finanzas = sesion_de(sistema, "finanzas")
    lider = Sesion(correo="ana@uta.edu.ec")

    for quien in (finanzas, lider):
        with pytest.raises(SinPermiso):
            ver(sistema.recursos(), quien)
        with pytest.raises(SinPermiso):
            ordenar(sistema.recursos(), quien, "iniciar")

    with pytest.raises(SinSesion):
        ver(sistema.recursos(), None)
    with pytest.raises(SinSesion):
        ordenar(sistema.recursos(), None, "iniciar")


def test_cada_orden_queda_en_la_bitacora(sistema):
    c1, _ = lista(sistema, 2)
    quien = sesion_de(sistema)

    sistema.evaluador.fallas[c1] = EntregaRechazada("commit_not_found")
    _enviar_todo(sistema)
    ordenar(sistema.recursos(), quien, "reintentar")
    assert _evaluaciones_por_codigo(sistema)[c1]["estado"] == "pendiente"
    assert _evaluaciones_por_codigo(sistema)[c1]["intentos"] == 0

    _enviar_todo(sistema)
    ordenar(sistema.recursos(), quien, "continuar")
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    ordenar(sistema.recursos(), quien, "consultar")

    acciones = [
        fila["accion"]
        for fila in sistema.sql("select accion from bitacora where entidad = 'evaluacion' order by id")
    ]
    assert acciones == [
        "evaluacion_iniciar",
        "evaluacion_reintentar",
        "evaluacion_continuar",
        "evaluacion_consultar",
    ]


def test_ordenes_en_estado_incorrecto_dan_conflicto(sistema):
    quien = sesion_de(sistema)
    for accion in ("reintentar", "continuar", "consultar"):
        with pytest.raises(ConflictoDeEstado):
            ordenar(sistema.recursos(), quien, accion)

    lista(sistema, 1)
    with pytest.raises(ConflictoDeEstado):
        ordenar(sistema.recursos(), quien, "continuar")
    with pytest.raises(ConflictoDeEstado):
        ordenar(sistema.recursos(), quien, "consultar")

    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    with pytest.raises(ConflictoDeEstado):
        ordenar(sistema.recursos(), quien, "reintentar")
    with pytest.raises(ConflictoDeEstado):
        ordenar(sistema.recursos(), quien, "continuar")


def test_respuesta_mal_formada_no_rompe_ni_guarda_basura(sistema):
    [codigo] = lista(sistema, 1)
    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    quien = sesion_de(sistema)

    # 1. Sin event
    sistema.evaluador.respuesta = {"similarity_ready": True, "submissions": []}
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    assert ver(sistema.recursos(), quien)["terminada_en"] is None

    # 2. submissions que no es lista
    sistema.evaluador.respuesta = {
        "event": {"id": EVENTO_ID, "name": "Hatary", "status": "review"},
        "similarity_ready": True,
        "submissions": "no-es-lista",
        "similarity": [],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    assert _evaluaciones_por_codigo(sistema)[codigo]["estado"] == "enviada"
    assert ver(sistema.recursos(), quien)["terminada_en"] is None

    # 3. total que no es un número de 0 a 100: se avisa y se vuelve a consultar
    for total_malo in (-1, 100.5, "ochenta"):
        sistema.evaluador.respuesta = {
            "event": {"id": EVENTO_ID, "name": "Hatary", "status": "review"},
            "similarity_ready": True,
            "submissions": [
                {
                    "external_ref": codigo,
                    "status": "scored",
                    "total": total_malo,
                    "criteria": [],
                }
            ],
            "similarity": [],
        }
        actualizar_resultados(sistema.recursos(), sistema.evaluador)
        fila = _evaluaciones_por_codigo(sistema)[codigo]
        assert fila["estado"] == "enviada"
        assert fila["total"] is None
        estado = ver(sistema.recursos(), quien)
        assert estado["terminada_en"] is None
        assert codigo in estado["ultimo_error"]

    # 4. Criterio sin nota (score ausente o nulo) y criterio con nota inválida: no rompe ni guarda basura
    sistema.evaluador.respuesta = {
        "event": {"id": EVENTO_ID, "name": "Hatary", "status": "review"},
        "similarity_ready": True,
        "submissions": [
            {
                "external_ref": codigo,
                "status": "scored",
                "total": 85.0,
                "criteria": [
                    {"key": "ux", "name": "UX", "weight": 40, "justification": "Lo revisa el jurado"},
                    {"key": "malo", "name": "Malo", "weight": 60, "score": 99, "justification": "Basura"},
                ],
            }
        ],
        "similarity": [],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    fila = _evaluaciones_por_codigo(sistema)[codigo]
    assert fila["estado"] == "calificada"
    assert fila["total"] == Decimal("85.0")
    assert fila["criterios"] == [
        {"nombre": "UX", "peso": 40.0, "nota": None, "motivo": "Lo revisa el jurado"}
    ]


def test_calificada_sin_total_se_guarda_y_termina(sistema):
    """El contrato permite total nulo: por ejemplo, si todos los criterios los califica el jurado."""
    [codigo] = lista(sistema, 1)
    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    criterio = {"name": "Video", "weight": 100, "score": None, "justification": "Lo revisa el jurado"}
    sistema.evaluador.respuesta = {
        "event": {"id": EVENTO_ID, "status": "review"},
        "similarity_ready": True,
        "submissions": [{"external_ref": codigo, "status": "scored", "total": None, "criteria": [criterio]}],
        "similarity": [],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    fila = _evaluaciones_por_codigo(sistema)[codigo]
    assert (fila["estado"], fila["total"], len(fila["criterios"])) == ("calificada", None, 1)
    assert ver(sistema.recursos(), sesion_de(sistema))["terminada_en"] == sistema.ahora


def test_no_termina_si_una_entrega_se_esta_analizando(sistema):
    """Pasa al pedir allá que se califique otra vez una entrega de un evento ya revisado."""
    c1, c2 = lista(sistema, 2)
    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    otra = {"external_ref": c2, "status": "analyzing", "total": None, "criteria": []}
    sistema.evaluador.respuesta = {
        "event": {"id": EVENTO_ID, "status": "review"},
        "similarity_ready": True,
        "submissions": [{"external_ref": c1, "status": "scored", "total": 80, "criteria": []}, otra],
        "similarity": [],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    assert ver(sistema.recursos(), sesion_de(sistema))["terminada_en"] is None
    otra.update(status="scored", total=75)
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    estado = ver(sistema.recursos(), sesion_de(sistema))
    assert (estado["terminada_en"], estado["calificadas"]) == (sistema.ahora, 2)


def test_despues_de_continuar_no_se_reintenta(sistema):
    """Si se reintentara mientras SkillProof cierra, esas entregas quedarían pendientes para siempre."""
    c1, _ = lista(sistema, 2)
    sistema.evaluador.fallas[c1] = EntregaRechazada("commit_not_found")
    _enviar_todo(sistema)
    quien = sesion_de(sistema)
    assert ver(sistema.recursos(), quien)["omitir_fallidas"] is False
    ordenar(sistema.recursos(), quien, "continuar")
    assert ver(sistema.recursos(), quien)["omitir_fallidas"] is True
    with pytest.raises(ConflictoDeEstado):
        ordenar(sistema.recursos(), quien, "reintentar")
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    assert ver(sistema.recursos(), quien)["pendientes"] == 0


def test_una_entrega_que_termina_de_guardarse_con_la_evaluacion_iniciada_no_entra(sistema):
    """Llegó a tiempo, pero GitHub tardó y mientras tanto ya se envió la versión anterior."""
    lider, _ = entregado(sistema)
    consultar = sistema.repositorios.ultimo_commit

    def tardar(url: str, espera_segundos: int) -> str:
        sistema.sql(
            """insert into evaluacion (iniciada_en, iniciada_por)
               select :ahora, id from organizadores limit 1""",
            ahora=sistema.ahora,
        )
        return consultar(url, espera_segundos)

    sistema.repositorios.ultimo_commit = tardar
    respuesta = lider.post("/api/equipo/entregas", data=DATOS)
    assert (respuesta.status_code, respuesta.json()["codigo"]) == (409, "entrega_cerrada")
    assert sistema.sql("select count(*) as n from entregas") == [{"n": 1}]


def test_event_id_invalido_deja_enlace_nulo(sistema):
    [codigo] = lista(sistema, 1)
    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)

    sistema.evaluador.respuesta = {
        "event": {"id": "../../admin", "name": "Hatary", "status": "review"},
        "similarity_ready": True,
        "submissions": [{"external_ref": codigo, "status": "scored", "total": 90.0, "criteria": []}],
        "similarity": [],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    estado = ver(sistema.recursos(), sesion_de(sistema))
    assert estado["enlace"] is None
    assert estado["terminada_en"] == sistema.ahora


def test_actualizar_resultados_solo_consulta_entre_cierre_y_fin(sistema):
    [codigo] = lista(sistema, 1)
    llamadas = 0

    def contar_resultados(_conexion) -> dict:
        nonlocal llamadas
        llamadas += 1
        return {
            "event": {"id": EVENTO_ID, "name": "Hatary", "status": "review"},
            "similarity_ready": True,
            "submissions": [{"external_ref": codigo, "status": "scored", "total": 88.0, "criteria": []}],
            "similarity": [],
        }

    sistema.evaluador.resultados = contar_resultados

    # Sin cerrar todavía: no llama a SkillProof
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    assert llamadas == 0

    _enviar_todo(sistema)
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    assert llamadas == 0

    # Cerrada: consulta y marca terminada
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    assert llamadas == 1

    # Ya terminada: no vuelve a llamar
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    assert llamadas == 1

    # Al ordenar volver a consultar, consulta una vez más
    ordenar(sistema.recursos(), sesion_de(sistema), "consultar")
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    assert llamadas == 2


def test_ver_muestra_equipos_sin_codigo_y_error_de_cierre(sistema):
    lider1, id1 = sistema.confirmado("e1@uta.edu.ec", "Equipo 1")
    lider2, id2 = sistema.confirmado("e2@uta.edu.ec", "Equipo 2")
    sistema.empezar_evento()
    exigir_github(sistema)

    sistema.repositorios.commits[REPO] = "a" * 40
    assert lider1.post("/api/equipo/entregas", data=DATOS).status_code == 204

    sistema.repositorios.caido = True
    datos_otro = DATOS | {"repositorio_url": "https://github.com/otro/privado"}
    assert lider2.post("/api/equipo/entregas", data=datos_otro).status_code == 204
    sistema.repositorios.caido = False

    sistema.ahora = CIERRE + timedelta(minutes=1)
    congelar_commits(sistema.recursos())
    codigos = {f["id"]: f["codigo"] for f in sistema.sql("select id::text as id, codigo from equipos")}
    quien = sesion_de(sistema)

    estado = ver(sistema.recursos(), quien)
    assert estado["por_congelar"] == 0
    assert estado["sin_codigo"] == [codigos[id2]]

    ordenar(sistema.recursos(), quien, "iniciar")
    assert list(_evaluaciones_por_codigo(sistema)) == [codigos[id1]]
    _enviar_todo(sistema)

    def fallar_cierre(_conexion, _cantidad: int) -> None:
        raise EvaluadorNoDisponible("count_mismatch")

    cerrar_original = sistema.evaluador.cerrar
    sistema.evaluador.cerrar = fallar_cierre
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    estado = ver(sistema.recursos(), quien)
    assert estado["cerrada_en"] is None
    assert estado["ultimo_error"] == "count_mismatch"

    sistema.evaluador.cerrar = cerrar_original
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    estado = ver(sistema.recursos(), quien)
    assert estado["cerrada_en"] == sistema.ahora
    assert estado["ultimo_error"] is None


# --- Lo acordado con SkillProof vive en la base ---


def ajuste(formato: str, marcador: str | None = None) -> dict:
    return {"clave": "prueba", "formato": formato, "marcador": marcador, "maximo": 200}


@pytest.mark.parametrize(
    ("formato", "marcador", "valor", "limpio"),
    [
        ("direccion", None, "", ""),
        ("direccion", None, " https://SkillProof.ejemplo.com/ ", "https://skillproof.ejemplo.com"),
        ("ruta", None, "/api/v2/close", "/api/v2/close"),
        ("ruta", "codigo", "/api/v2/teams/{codigo}/code", "/api/v2/teams/{codigo}/code"),
        ("lista", None, "review,published , review", "review, published"),
        ("estados", None, "done|calificada\n\n failed | error ", "done | calificada\nfailed | error"),
        ("textos", None, "same_repo | Mismo repositorio que", "same_repo | Mismo repositorio que"),
    ],
)
def test_ajuste_valido_queda_limpio(formato, marcador, valor, limpio):
    assert validar_ajuste(ajuste(formato, marcador), valor) == limpio


@pytest.mark.parametrize(
    ("formato", "marcador", "valor"),
    [
        ("direccion", None, "http://skillproof.ejemplo.com"),
        ("direccion", None, "https://skillproof.ejemplo.com/api"),
        ("direccion", None, "https://skillproof.ejemplo.com?x=1"),
        ("direccion", None, "https://usuario:clave@skillproof.ejemplo.com"),
        ("direccion", None, "https://skillproof.ejemplo.com:99999"),
        ("direccion", None, "https://127.0.0.1"),
        ("direccion", None, "https://[::1]"),
        ("direccion", None, "https://localhost"),
        ("direccion", None, "https://hatary-db:5432"),
        ("ruta", None, ""),
        ("ruta", None, "api/close"),
        ("ruta", None, "//otro.ejemplo.com/close"),
        ("ruta", None, "/api/../admin"),
        ("ruta", None, "/api/close?x=1"),
        ("ruta", None, "/api/{codigo}"),
        ("ruta", "codigo", "/api/submissions"),
        ("ruta", "codigo", "/api/{codigo}/{codigo}"),
        ("lista", None, " , "),
        ("lista", None, "Repo No Visible"),
        ("lista", None, "repo_404"),  # el cliente descarta códigos con números: podrían ser la clave
        ("estados", None, "scored"),
        ("estados", None, "scored | lista"),
        ("estados", None, "failed | error"),
        ("textos", None, "same_repo |"),
        ("textos", None, "x | " + "a" * 200),
    ],
)
def test_ajuste_invalido_se_rechaza_en_su_campo(formato, marcador, valor):
    with pytest.raises(DatoInvalido) as fallo:
        validar_ajuste(ajuste(formato, marcador), valor)
    assert fallo.value.campo == "prueba"


def test_los_ajustes_de_la_migracion_son_validos_y_estan_apagados(sistema):
    filas = sistema.organizador().get("/api/admin/integracion").json()
    assert next(f for f in filas if f["clave"] == "skillproof_url")["valor"] == ""
    completas = sistema.sql("select clave, valor, formato, marcador, maximo from integracion")
    assert len(completas) == len(filas) == 9
    for fila in completas:
        assert validar_ajuste(fila, fila["valor"]) == fila["valor"]


def test_cambiar_la_conexion_desde_el_panel(sistema):
    admin = sistema.organizador()
    malo = {"skillproof_url": "https://nueva.ejemplo.com", "skillproof_ruta_envio": "/sin-codigo"}
    respuesta = admin.put("/api/admin/integracion", json={"valores": malo})
    assert (respuesta.status_code, respuesta.json()["campo"]) == (422, "skillproof_ruta_envio")
    [fila] = sistema.sql("select valor from integracion where clave = 'skillproof_url'")
    assert fila["valor"] == ""  # si algo está mal, no se guarda nada

    bueno = {"skillproof_url": "https://nueva.ejemplo.com/", "skillproof_finales": "review, published"}
    assert admin.put("/api/admin/integracion", json={"valores": bueno}).status_code == 204
    assert sistema.sql("select entidad_id, detalle from bitacora where accion = 'guardar_integracion'") == [
        {"entidad_id": "skillproof_url", "detalle": {"antes": "", "ahora": "https://nueva.ejemplo.com"}}
    ]
    [cambio, *_] = admin.get("/api/admin/auditoria").json()["movimientos"]
    assert cambio["sobre"] == "Dirección de SkillProof"

    otro = admin.put("/api/admin/integracion", json={"valores": {"no_existe": "x"}})
    assert otro.status_code == 404


def test_un_cambio_en_la_base_se_usa_en_la_siguiente_ronda(sistema):
    [codigo] = lista(sistema, 1)
    ajustar(sistema, "skillproof_url", "https://nueva.ejemplo.com")
    ajustar(sistema, "skillproof_ruta_envio", "/v2/teams/{codigo}")
    ajustar(sistema, "skillproof_ruta_comparacion", "/compare/{evento}")
    ajustar(sistema, "skillproof_estados", "done | calificada")
    ajustar(sistema, "skillproof_finales", "closed")
    ajustar(sistema, "skillproof_senales", "twin | Gemelo de\notra | Se parece a")
    _enviar_todo(sistema)
    conexion = sistema.evaluador.conexion
    assert (conexion.url, conexion.ruta_envio) == ("https://nueva.ejemplo.com", "/v2/teams/{codigo}")
    assert conexion.espera_segundos == 30
    cerrar_envio(sistema.recursos(), sistema.evaluador)

    entrega = {"external_ref": codigo, "status": "done", "total": 70, "criteria": []}
    sistema.evaluador.respuesta = {
        "event": {"id": EVENTO_ID, "status": "closed"},
        "similarity_ready": True,
        "submissions": [entrega],
        "similarity": [],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    estado = ver(sistema.recursos(), sesion_de(sistema))
    assert (estado["calificadas"], estado["terminada_en"]) == (1, sistema.ahora)
    assert estado["enlace"] == f"https://nueva.ejemplo.com/compare/{EVENTO_ID}"

    alertas = [{"codigo": "HS-0002", "senal": s, "puntaje": 0.9} for s in ("twin", "nueva")]
    sistema.sql("update evaluaciones set alertas = cast(:a as jsonb)", a=json.dumps(alertas))
    [fila] = sistema.organizador("organizador").get("/api/admin/entregas").json()
    assert [alerta["texto"] for alerta in fila["alertas"]] == ["Gemelo de", "Se parece a"]
    assert (fila["evaluacion_estado"], fila["evaluacion_total"]) == ("calificada", 70)


def test_un_estado_que_no_esta_en_la_base_se_avisa_y_no_termina(sistema):
    [codigo] = lista(sistema, 1)
    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    sistema.evaluador.respuesta = {
        "event": {"id": EVENTO_ID, "status": "review"},
        "similarity_ready": True,
        "submissions": [{"external_ref": codigo, "status": "rejudging", "total": 70, "criteria": []}],
        "similarity": [],
    }
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    estado = ver(sistema.recursos(), sesion_de(sistema))
    assert estado["terminada_en"] is None
    assert "rejudging" in estado["ultimo_error"]


def test_vaciar_la_direccion_detiene_el_envio(sistema):
    lista(sistema, 1)
    ajustar(sistema, "skillproof_url", "")
    _enviar_todo(sistema)
    cerrar_envio(sistema.recursos(), sistema.evaluador)
    actualizar_resultados(sistema.recursos(), sistema.evaluador)
    assert sistema.evaluador.intentadas == []
    assert sistema.evaluador.cerrado_con is None
