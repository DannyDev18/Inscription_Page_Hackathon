"""Envío de correos mediante SMTP."""

import smtplib
import ssl
from email.message import EmailMessage


class CarteroSmtp:
    def __init__(
        self,
        host: str,
        puerto: int,
        usuario: str,
        clave: str,
        remitente: str,
        *,
        exigir_tls: bool = True,
    ) -> None:
        self._host = host
        self._puerto = puerto
        self._usuario = usuario
        self._clave = clave
        self._remitente = remitente
        self._exigir_tls = exigir_tls

    def enviar(self, para: str, asunto: str, texto: str, *, clave: str | None = None) -> None:
        mensaje = EmailMessage()
        mensaje["From"] = self._remitente
        mensaje["To"] = para
        mensaje["Subject"] = asunto
        if clave:
            # Resend descarta el segundo envío con la misma clave; otros servidores la ignoran
            mensaje["Resend-Idempotency-Key"] = clave
        mensaje.set_content(texto)

        contexto = ssl.create_default_context()
        if self._puerto == 465:
            with smtplib.SMTP_SSL(self._host, self._puerto, timeout=20, context=contexto) as servidor:
                if self._usuario:
                    servidor.login(self._usuario, self._clave)
                servidor.send_message(mensaje)
            return

        with smtplib.SMTP(self._host, self._puerto, timeout=20) as servidor:
            servidor.ehlo()
            if self._exigir_tls or servidor.has_extn("starttls"):
                servidor.starttls(context=contexto)
                servidor.ehlo()
            if self._usuario:
                servidor.login(self._usuario, self._clave)
            servidor.send_message(mensaje)
