"""Conexión a PostgreSQL y sonda de salud de la base de datos."""

from sqlalchemy import Engine, create_engine, text


def crear_motor(url: str) -> Engine:
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=5,
        hide_parameters=True,  # los errores de SQL no deben llevar datos personales a los registros
        connect_args={"connect_timeout": 3},
    )


class SondaBase:
    nombre = "base"

    def __init__(self, motor: Engine) -> None:
        self._motor = motor

    def comprobar(self) -> None:
        with self._motor.connect() as conexion:
            conexion.execute(text("SELECT 1"))
