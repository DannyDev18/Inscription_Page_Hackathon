"""Claves, códigos y huellas."""

import hashlib
import hmac
import secrets
from threading import BoundedSemaphore

from pwdlib import PasswordHash


class SeguridadLocal:
    def __init__(self, clave_secreta: str) -> None:
        self._secreta = clave_secreta.encode()
        self._cifrador = PasswordHash.recommended()
        # Argon2 usa 64 MB por cálculo: sin este límite, muchos ingresos a la vez agotan la memoria
        self._turnos = BoundedSemaphore(2)
        self._relleno = self._cifrador.hash(secrets.token_urlsafe(16))

    def nuevo_token(self) -> str:
        return secrets.token_urlsafe(32)

    def _firma(self, uso: str, valor: str) -> bytes:
        return hmac.new(self._secreta, f"{uso}:{valor}".encode(), hashlib.sha256).digest()

    def huella(self, valor: str) -> str:
        return self._firma("huella", valor).hex()

    def codigo_para(self, codigo_id: str) -> str:
        """El código sale de su identificador: el proceso de correos lo recalcula sin guardarlo en claro."""
        return f"{int.from_bytes(self._firma('codigo', codigo_id)[:8]) % 1_000_000:06d}"

    def enlace_para(self, enlace_id: str) -> str:
        """Lo que va en el correo de invitación. Igual que el código: se recalcula y no se guarda."""
        return f"{enlace_id}.{self._firma('enlace', enlace_id).hex()}"

    def cifrar_clave(self, clave: str) -> str:
        with self._turnos:
            return self._cifrador.hash(clave)

    def clave_correcta(self, clave: str, cifrada: str | None) -> bool:
        with self._turnos:
            correcta = self._cifrador.verify(clave[:200], cifrada or self._relleno)
        return correcta and cifrada is not None
