"""Prueba de migración inicial contra una base PostgreSQL temporal."""

import os
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, pool, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import IntegrityError

RAIZ_BACKEND = Path(__file__).resolve().parent.parent

TABLAS_ESPERADAS = {
    "evento",
    "equipos",
    "integrantes",
    "aceptaciones",
    "comprobantes",
    "organizadores",
    "codigos_acceso",
    "sesiones",
    "avisos",
    "reto",
    "entregas",
    "correos",
    "bitacora",
}


@pytest.mark.bd
def test_migracion_inicial_crea_tablas_restricciones_y_revierte() -> None:
    url_pruebas = os.environ.get("DATABASE_URL_PRUEBAS")
    if not url_pruebas:
        pytest.skip("DATABASE_URL_PRUEBAS no está definida.")

    url_base = make_url(url_pruebas)
    nombre_bd = f"hatary_prueba_{uuid.uuid4().hex[:12]}"
    url_temporal = url_base.set(database=nombre_bd).render_as_string(hide_password=False)

    motor_admin = create_engine(url_base, isolation_level="AUTOCOMMIT", poolclass=pool.NullPool)
    with motor_admin.connect() as conexion:
        conexion.execute(text(f'CREATE DATABASE "{nombre_bd}"'))

    try:
        config = Config(str(RAIZ_BACKEND / "alembic.ini"))
        config.attributes["url"] = url_temporal
        command.upgrade(config, "head")

        motor = create_engine(url_temporal, poolclass=pool.NullPool)
        try:
            tablas = set(inspect(motor).get_table_names(schema="public"))
            assert TABLAS_ESPERADAS.issubset(tablas)

            with motor.begin() as conexion:
                equipo_id = conexion.execute(
                    text(
                        """
                        INSERT INTO equipos (
                            codigo, nombre, nombre_norm, universidad, semestre,
                            lider_nombre, lider_correo, lider_celular
                        )
                        VALUES (
                            'HS-0001', 'Equipo Alfa', 'equipo alfa', 'UTN', 5,
                            'Ana Pérez', 'ana@ejemplo.com', '0991234567'
                        )
                        RETURNING id
                        """
                    )
                ).scalar_one()

                conexion.execute(
                    text(
                        """
                        INSERT INTO comprobantes (
                            equipo_id, ruta, tipo_mime, tamano_bytes, sha256, estado
                        )
                        VALUES (
                            :equipo_id, 'comprobantes/1.pdf', 'application/pdf', 1024, :sha1, 'en_revision'
                        )
                        """
                    ),
                    {"equipo_id": equipo_id, "sha1": "a" * 64},
                )

                with pytest.raises(IntegrityError):
                    with conexion.begin_nested():
                        conexion.execute(
                            text(
                                """
                                INSERT INTO comprobantes (
                                    equipo_id, ruta, tipo_mime, tamano_bytes, sha256, estado
                                )
                                VALUES (
                                    :equipo_id, 'comprobantes/2.pdf', 'application/pdf',
                                    1024, :sha2, 'en_revision'
                                )
                                """
                            ),
                            {"equipo_id": equipo_id, "sha2": "b" * 64},
                        )

                organizador_id = conexion.execute(
                    text(
                        """
                        INSERT INTO organizadores (correo, nombre, clave_hash, rol)
                        VALUES ('org@ejemplo.com', 'Organizador', 'hash_prueba', 'admin')
                        RETURNING id
                        """
                    )
                ).scalar_one()

                with pytest.raises(IntegrityError):
                    with conexion.begin_nested():
                        conexion.execute(
                            text(
                                """
                                INSERT INTO sesiones (token_hash, organizador_id, lider_correo, vence_en)
                                VALUES ('token_duplicado', :org_id, 'ana@ejemplo.com', :vence_en)
                                """
                            ),
                            {
                                "org_id": organizador_id,
                                "vence_en": datetime.now(UTC) + timedelta(hours=1),
                            },
                        )
        finally:
            motor.dispose()

        command.downgrade(config, "base")

        motor_verificacion = create_engine(url_temporal, poolclass=pool.NullPool)
        try:
            tablas_restantes = set(inspect(motor_verificacion).get_table_names(schema="public"))
            assert TABLAS_ESPERADAS.isdisjoint(tablas_restantes)
        finally:
            motor_verificacion.dispose()
    finally:
        with motor_admin.connect() as conexion:
            conexion.execute(text(f'DROP DATABASE IF EXISTS "{nombre_bd}" WITH (FORCE)'))
        motor_admin.dispose()
