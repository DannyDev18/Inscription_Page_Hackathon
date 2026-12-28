"""Pruebas de infraestructura: SondaVolumen y CarteroSmtp."""

import json
import smtplib
import ssl
import tempfile
from dataclasses import replace
from email.message import EmailMessage
from pathlib import Path

import httpx
import pytest

from app.dominio.errores import EntregaRechazada, ErrorDeDominio, EvaluadorNoDisponible, RepositorioNoVisible
from app.dominio.puertos import Conexion
from app.infraestructura.archivos import SondaVolumen
from app.infraestructura.correo import CarteroSmtp
from app.infraestructura.github import RepositoriosGithub
from app.infraestructura.skillproof import SkillProof


def test_sonda_volumen_directorio_escribible_y_limpio(tmp_path: Path) -> None:
    sonda = SondaVolumen(tmp_path)

    sonda.comprobar()

    assert list(tmp_path.iterdir()) == []


def test_sonda_volumen_falla_si_no_existe(tmp_path: Path) -> None:
    sonda = SondaVolumen(tmp_path / "no_existe")

    with pytest.raises(NotADirectoryError):
        sonda.comprobar()


def test_sonda_volumen_falla_si_es_archivo(tmp_path: Path) -> None:
    archivo = tmp_path / "archivo.txt"
    archivo.write_text("contenido", encoding="utf-8")
    sonda = SondaVolumen(archivo)

    with pytest.raises(NotADirectoryError):
        sonda.comprobar()


def test_sonda_volumen_falla_si_no_es_escribible(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def fallar_escritura(*_args, **_kwargs):
        raise PermissionError("Sin permisos de escritura")

    monkeypatch.setattr(tempfile, "NamedTemporaryFile", fallar_escritura)
    sonda = SondaVolumen(tmp_path)

    with pytest.raises(PermissionError):
        sonda.comprobar()


class _ServidorSmtpFalso:
    def __init__(
        self,
        host: str,
        puerto: int,
        *,
        timeout: int,
        context: ssl.SSLContext | None = None,
        ofrece_starttls: bool = True,
        registro: list[tuple] | None = None,
    ) -> None:
        self.host = host
        self.puerto = puerto
        self.timeout = timeout
        self.context = context
        self._ofrece_starttls = ofrece_starttls
        self.registro = registro if registro is not None else []
        self.registro.append(("init", host, puerto, timeout, context))

    def __enter__(self) -> "_ServidorSmtpFalso":
        return self

    def __exit__(self, *_exc) -> None:
        return None

    def ehlo(self) -> None:
        self.registro.append(("ehlo",))

    def has_extn(self, nombre: str) -> bool:
        return nombre.lower() == "starttls" and self._ofrece_starttls

    def starttls(self, *, context: ssl.SSLContext) -> None:
        if not self._ofrece_starttls:
            raise smtplib.SMTPNotSupportedError("STARTTLS no soportado")
        self.registro.append(("starttls", context))

    def login(self, usuario: str, clave: str) -> None:
        self.registro.append(("login", usuario, clave))

    def send_message(self, mensaje: EmailMessage) -> None:
        self.registro.append(("send_message", mensaje))


def test_cartero_smtp_puerto_465_usa_ssl(monkeypatch: pytest.MonkeyPatch) -> None:
    eventos: list[tuple] = []

    def crear_ssl(host: str, puerto: int, *, timeout: int, context: ssl.SSLContext):
        return _ServidorSmtpFalso(host, puerto, timeout=timeout, context=context, registro=eventos)

    monkeypatch.setattr(smtplib, "SMTP_SSL", crear_ssl)

    cartero = CarteroSmtp("smtp.ejemplo.com", 465, "usr", "pwd", "avisos@ejemplo.com")
    cartero.enviar("lider@ejemplo.com", "Asunto", "Hola equipo")

    assert eventos[0][0] == "init"
    assert eventos[0][1:4] == ("smtp.ejemplo.com", 465, 20)
    assert isinstance(eventos[0][4], ssl.SSLContext)
    assert ("login", "usr", "pwd") in eventos
    enviado = [ev[1] for ev in eventos if ev[0] == "send_message"][0]
    assert enviado["From"] == "avisos@ejemplo.com"
    assert enviado["To"] == "lider@ejemplo.com"
    assert enviado["Subject"] == "Asunto"
    assert "Hola equipo" in enviado.get_content()


def test_cartero_smtp_587_usa_starttls_y_login(monkeypatch: pytest.MonkeyPatch) -> None:
    eventos: list[tuple] = []

    def crear_smtp(host: str, puerto: int, *, timeout: int):
        return _ServidorSmtpFalso(host, puerto, timeout=timeout, ofrece_starttls=True, registro=eventos)

    monkeypatch.setattr(smtplib, "SMTP", crear_smtp)

    cartero = CarteroSmtp("smtp.ejemplo.com", 587, "usr", "pwd", "avisos@ejemplo.com")
    cartero.enviar("lider@ejemplo.com", "Prueba", "Cuerpo")

    assert eventos[0][:4] == ("init", "smtp.ejemplo.com", 587, 20)
    pasos_starttls = [ev for ev in eventos if ev[0] == "starttls"]
    assert len(pasos_starttls) == 1
    assert isinstance(pasos_starttls[0][1], ssl.SSLContext)
    assert ("login", "usr", "pwd") in eventos
    assert any(ev[0] == "send_message" for ev in eventos)


def test_cartero_smtp_exigir_tls_falla_sin_starttls(monkeypatch: pytest.MonkeyPatch) -> None:
    def crear_smtp(host: str, puerto: int, *, timeout: int):
        return _ServidorSmtpFalso(host, puerto, timeout=timeout, ofrece_starttls=False)

    monkeypatch.setattr(smtplib, "SMTP", crear_smtp)

    cartero = CarteroSmtp("smtp.ejemplo.com", 587, "usr", "pwd", "avisos@ejemplo.com", exigir_tls=True)
    with pytest.raises(smtplib.SMTPNotSupportedError):
        cartero.enviar("lider@ejemplo.com", "Prueba", "Cuerpo")


def test_cartero_smtp_sin_exigir_tls_omite_starttls_si_no_hay(monkeypatch: pytest.MonkeyPatch) -> None:
    eventos: list[tuple] = []

    def crear_smtp(host: str, puerto: int, *, timeout: int):
        return _ServidorSmtpFalso(host, puerto, timeout=timeout, ofrece_starttls=False, registro=eventos)

    monkeypatch.setattr(smtplib, "SMTP", crear_smtp)

    cartero = CarteroSmtp("localhost", 1025, "usr", "pwd", "avisos@ejemplo.com", exigir_tls=False)
    cartero.enviar("lider@ejemplo.com", "Prueba", "Cuerpo")

    assert not any(ev[0] == "starttls" for ev in eventos)
    assert ("login", "usr", "pwd") in eventos
    assert any(ev[0] == "send_message" for ev in eventos)


_REPO = "https://github.com/killa/lab"
_COMMIT = "a" * 40
_URL_SKILLPROOF = "https://skillproof.ejemplo.com"
_CLAVE_SKILLPROOF = "sp_int_secreto_prueba_987654321"
_CONEXION = Conexion(
    url=_URL_SKILLPROOF,
    ruta_envio="/api/integrations/v1/submissions/{codigo}",
    ruta_cierre="/api/integrations/v1/close",
    ruta_resultados="/api/integrations/v1/results",
    ruta_comparacion="/org/integrity/{evento}",
    estados={"scored": "calificada"},
    finales=frozenset({"review"}),
    rechazos=frozenset(
        {
            "invalid_input",
            "invalid_repo",
            "repo_not_found",
            "repo_not_public",
            "commit_not_found",
            "event_closed",
        }
    ),
    espera_segundos=30,
)


def test_github_devuelve_ultimo_commit_y_envia_cabeceras() -> None:
    peticiones: list[httpx.Request] = []

    def responder(peticion: httpx.Request) -> httpx.Response:
        peticiones.append(peticion)
        return httpx.Response(200, text=f"{_COMMIT}\n")

    cliente = RepositoriosGithub("ghp_token_secreto", transporte=httpx.MockTransport(responder))
    assert cliente.ultimo_commit(_REPO, 5) == _COMMIT
    assert len(peticiones) == 1
    peticion = peticiones[0]
    assert peticion.method == "GET"
    assert str(peticion.url) == "https://api.github.com/repos/killa/lab/commits/HEAD"
    assert peticion.headers["accept"] == "application/vnd.github.sha"
    assert peticion.headers["user-agent"] == "hatary"
    assert peticion.headers["authorization"] == "Bearer ghp_token_secreto"


def test_github_sin_token_no_envia_authorization() -> None:
    peticiones: list[httpx.Request] = []

    def responder(peticion: httpx.Request) -> httpx.Response:
        peticiones.append(peticion)
        return httpx.Response(200, text=_COMMIT)

    cliente = RepositoriosGithub(transporte=httpx.MockTransport(responder))
    assert cliente.ultimo_commit(_REPO, 5) == _COMMIT
    assert "authorization" not in peticiones[0].headers


def test_github_sigue_redireccion_y_quita_authorization_al_cambiar_de_dominio() -> None:
    peticiones: list[httpx.Request] = []

    def responder(peticion: httpx.Request) -> httpx.Response:
        peticiones.append(peticion)
        if peticion.url.host == "api.github.com":
            return httpx.Response(302, headers={"Location": "https://otro.ejemplo.com/commit"})
        return httpx.Response(200, text="b" * 40)

    cliente = RepositoriosGithub("ghp_token_secreto", transporte=httpx.MockTransport(responder))
    assert cliente.ultimo_commit(_REPO, 5) == "b" * 40
    assert len(peticiones) == 2
    assert peticiones[0].headers["authorization"] == "Bearer ghp_token_secreto"
    assert "authorization" not in peticiones[1].headers


@pytest.mark.parametrize("estado", [404, 409, 422])
def test_github_repositorio_no_visible(estado: int) -> None:
    transporte = httpx.MockTransport(lambda _req: httpx.Response(estado, json={"message": "Not Found"}))
    cliente = RepositoriosGithub(transporte=transporte)

    with pytest.raises(RepositorioNoVisible):
        cliente.ultimo_commit(_REPO, 5)


@pytest.mark.parametrize(
    ("respuesta", "esperado"),
    [
        (httpx.Response(403, text="rate limit"), "HTTP 403"),
        (httpx.Response(429, text="too many requests"), "HTTP 429"),
        (httpx.Response(503, text="service unavailable"), "HTTP 503"),
        (httpx.Response(200, text="no-es-un-commit"), "HTTP 200"),
        (None, "sin conexión"),
    ],
)
def test_github_error_pasajero_sin_fugar_token(respuesta: httpx.Response | None, esperado: str) -> None:
    token = "ghp_secreto_no_debe_salir"

    def responder(peticion: httpx.Request) -> httpx.Response:
        if respuesta is None:
            raise httpx.ConnectError(f"fallo hacia {peticion.url} con {token}")
        return respuesta

    cliente = RepositoriosGithub(token, transporte=httpx.MockTransport(responder))
    with pytest.raises((OSError, RuntimeError)) as fallo:
        cliente.ultimo_commit(_REPO, 5)

    assert not isinstance(fallo.value, ErrorDeDominio)
    assert str(fallo.value) == esperado
    assert token not in str(fallo.value)
    assert token not in repr(fallo.value)
    assert "api.github.com" not in str(fallo.value)


def test_skillproof_envia_ruta_cuerpo_y_cabeceras() -> None:
    peticiones: list[httpx.Request] = []
    resultados_esperados = {
        "event": {"id": "11111111-1111-1111-1111-111111111111", "name": "Hatary", "status": "review"},
        "similarity_ready": True,
        "submissions": [],
        "similarity": [],
    }

    def responder(peticion: httpx.Request) -> httpx.Response:
        peticiones.append(peticion)
        if peticion.method == "PUT":
            return httpx.Response(200, json={"external_ref": "HS-0001", "commit_sha": _COMMIT})
        if peticion.method == "POST":
            return httpx.Response(200, json={"status": "judging"})
        return httpx.Response(200, json=resultados_esperados)

    cliente = SkillProof(_CLAVE_SKILLPROOF, transporte=httpx.MockTransport(responder))
    cliente.enviar(_CONEXION, "HS-0001", _REPO, _COMMIT)
    cliente.cerrar(_CONEXION, 24)
    assert cliente.resultados(_CONEXION) == resultados_esperados

    assert len(peticiones) == 3
    for peticion in peticiones:
        assert peticion.headers["authorization"] == f"Bearer {_CLAVE_SKILLPROOF}"
        assert _CLAVE_SKILLPROOF not in str(peticion.url)

    assert peticiones[0].method == "PUT"
    assert str(peticiones[0].url) == f"{_URL_SKILLPROOF}/api/integrations/v1/submissions/HS-0001"
    assert json.loads(peticiones[0].content) == {"repo_url": _REPO, "commit_sha": _COMMIT}

    assert peticiones[1].method == "POST"
    assert str(peticiones[1].url) == f"{_URL_SKILLPROOF}/api/integrations/v1/close"
    assert json.loads(peticiones[1].content) == {"expected": 24}

    assert peticiones[2].method == "GET"
    assert str(peticiones[2].url) == f"{_URL_SKILLPROOF}/api/integrations/v1/results"
    assert peticiones[2].content == b""


@pytest.mark.parametrize(
    ("estado", "codigo"),
    [
        (400, "invalid_input"),
        (400, "invalid_repo"),
        (400, "repo_not_found"),
        (400, "repo_not_public"),
        (400, "commit_not_found"),
        (409, "event_closed"),
    ],
)
def test_skillproof_codigos_definitivos_levantan_entrega_rechazada(estado: int, codigo: str) -> None:
    transporte = httpx.MockTransport(
        lambda _req: httpx.Response(estado, json={"error": {"code": codigo, "message": "texto interno"}})
    )
    cliente = SkillProof(_CLAVE_SKILLPROOF, transporte=transporte)

    with pytest.raises(EntregaRechazada) as fallo:
        cliente.enviar(_CONEXION, "HS-0001", _REPO, _COMMIT)

    assert str(fallo.value) == codigo
    assert "texto interno" not in str(fallo.value)


@pytest.mark.parametrize(
    ("respuesta", "esperado"),
    [
        (httpx.Response(409, json={"error": {"code": "count_mismatch", "message": "x"}}), "count_mismatch"),
        (httpx.Response(409, json={"error": {"code": "not_open", "message": "x"}}), "not_open"),
        (httpx.Response(401, json={"error": {"code": "unauthorized", "message": "x"}}), "unauthorized"),
        (httpx.Response(429, text="demasiadas peticiones"), "HTTP 429"),
        (httpx.Response(503, text="servidor caido"), "HTTP 503"),
        (httpx.Response(200, text="<html>no es json</html>"), "HTTP 200"),
        (httpx.Response(400, json={"error": {"code": "CODIGO-INVALIDO 123", "message": "x"}}), "HTTP 400"),
        (httpx.Response(400, json={"error": {"code": "a" * 41, "message": "x"}}), "HTTP 400"),
        (None, "sin conexión"),
    ],
)
def test_skillproof_errores_reintentables_levantan_no_disponible(
    respuesta: httpx.Response | None,
    esperado: str,
) -> None:
    def responder(_peticion: httpx.Request) -> httpx.Response:
        if respuesta is None:
            raise httpx.ConnectError("sin red")
        return respuesta

    cliente = SkillProof(_CLAVE_SKILLPROOF, transporte=httpx.MockTransport(responder))
    with pytest.raises(EvaluadorNoDisponible) as fallo:
        cliente.cerrar(_CONEXION, 1)

    assert str(fallo.value) == esperado


def test_skillproof_usa_las_rutas_y_los_rechazos_que_recibe() -> None:
    peticiones: list[httpx.Request] = []

    def responder(peticion: httpx.Request) -> httpx.Response:
        peticiones.append(peticion)
        return httpx.Response(400, json={"error": {"code": "team_banned"}})

    cliente = SkillProof(_CLAVE_SKILLPROOF, transporte=httpx.MockTransport(responder))
    nueva = replace(
        _CONEXION,
        url="https://nueva.ejemplo.com",
        ruta_envio="/v2/teams/{codigo}/code",
        rechazos=frozenset({"team_banned"}),
        espera_segundos=7,
    )
    with pytest.raises(EntregaRechazada):
        cliente.enviar(nueva, "HS-0001", _REPO, _COMMIT)
    assert str(peticiones[0].url) == "https://nueva.ejemplo.com/v2/teams/HS-0001/code"
    assert peticiones[0].extensions["timeout"]["read"] == 7
    with pytest.raises(EvaluadorNoDisponible):
        cliente.enviar(_CONEXION, "HS-0001", _REPO, _COMMIT)


def test_skillproof_sin_clave_no_llama_y_dice_que_falta() -> None:
    peticiones: list[httpx.Request] = []

    def responder(peticion: httpx.Request) -> httpx.Response:
        peticiones.append(peticion)
        return httpx.Response(200, json={})

    with pytest.raises(EvaluadorNoDisponible, match="SKILLPROOF_CLAVE"):
        SkillProof("", transporte=httpx.MockTransport(responder)).resultados(_CONEXION)
    assert peticiones == []


def test_skillproof_no_sigue_redirecciones() -> None:
    peticiones: list[httpx.Request] = []

    def responder(peticion: httpx.Request) -> httpx.Response:
        peticiones.append(peticion)
        return httpx.Response(302, headers={"Location": "https://otro.ejemplo.com/robar"})

    cliente = SkillProof(_CLAVE_SKILLPROOF, transporte=httpx.MockTransport(responder))
    with pytest.raises(EvaluadorNoDisponible) as fallo:
        cliente.resultados(_CONEXION)

    assert str(fallo.value) == "HTTP 302"
    assert len(peticiones) == 1


@pytest.mark.parametrize(
    "respuesta",
    [
        httpx.Response(
            400,
            json={"error": {"code": "invalid_input", "message": f"{_CLAVE_SKILLPROOF} {_URL_SKILLPROOF}"}},
        ),
        httpx.Response(
            401,
            json={"error": {"code": f"mal_{_CLAVE_SKILLPROOF}", "message": _CLAVE_SKILLPROOF}},
        ),
        httpx.Response(503, text=f"error con {_CLAVE_SKILLPROOF} en {_URL_SKILLPROOF}"),
        httpx.Response(200, text=f"<html>{_CLAVE_SKILLPROOF} {_URL_SKILLPROOF}</html>"),
        None,
    ],
)
def test_skillproof_nunca_expone_la_clave_ni_la_url_en_errores(respuesta: httpx.Response | None) -> None:
    def responder(_peticion: httpx.Request) -> httpx.Response:
        if respuesta is None:
            raise httpx.ConnectError(f"sin conexión a {_URL_SKILLPROOF} con {_CLAVE_SKILLPROOF}")
        return respuesta

    cliente = SkillProof(_CLAVE_SKILLPROOF, transporte=httpx.MockTransport(responder))
    with pytest.raises((EntregaRechazada, EvaluadorNoDisponible)) as fallo:
        cliente.enviar(_CONEXION, "HS-0001", _REPO, _COMMIT)

    assert _CLAVE_SKILLPROOF not in str(fallo.value)
    assert _CLAVE_SKILLPROOF not in repr(fallo.value)
    assert "skillproof.ejemplo.com" not in str(fallo.value)
    assert "skillproof.ejemplo.com" not in repr(fallo.value)
