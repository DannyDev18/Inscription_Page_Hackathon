"""Configuración leída del entorno. Si falta algo, la aplicación no arranca y dice qué falta."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import EmailStr, Field, SecretStr, ValidationError
from pydantic_settings import BaseSettings, SettingsConfigDict


class ConfiguracionInvalida(RuntimeError):
    pass


class Ajustes(BaseSettings):
    # Compose entrega las variables; no se lee ningún .env desde aquí.
    model_config = SettingsConfigDict(env_file=None, extra="ignore", hide_input_in_errors=True)

    entorno: Literal["desarrollo", "produccion"] = "produccion"
    site_url: str = Field(pattern=r"^https?://[^/]+$")
    clave_secreta: SecretStr = Field(min_length=32)
    database_url: SecretStr
    ruta_archivos: Path
    smtp_host: str = Field(min_length=1)
    smtp_port: int = 587
    smtp_user: str = Field(min_length=1)
    smtp_pass: SecretStr
    correo_remitente: EmailStr
    admin_correo: str = ""
    admin_clave_inicial: SecretStr = SecretStr("")
    skillproof_clave: SecretStr = SecretStr("")
    github_token: SecretStr = SecretStr("")

    @property
    def es_desarrollo(self) -> bool:
        return self.entorno == "desarrollo"


@lru_cache
def obtener_ajustes() -> Ajustes:
    try:
        return Ajustes()
    except ValidationError as error:
        # Solo nombres y motivos: nunca los valores, que pueden ser secretos.
        detalle = "; ".join(f"{str(e['loc'][0]).upper()}: {e['msg']}" for e in error.errors())
        raise ConfiguracionInvalida(f"Configuración incompleta o inválida. {detalle}") from None
