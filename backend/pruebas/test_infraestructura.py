"""Pruebas de infraestructura: SondaVolumen y CarteroSmtp."""

import smtplib
import ssl
import tempfile
from email.message import EmailMessage
from pathlib import Path

import pytest

from app.infraestructura.archivos import SondaVolumen
from app.infraestructura.correo import CarteroSmtp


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
