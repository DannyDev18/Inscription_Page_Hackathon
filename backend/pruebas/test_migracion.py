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
    "enlaces_clave",
    "reto_archivos",
    "imagenes",
    "contenido_historial",
}
NOMBRE_ANTES, NOMBRE = "Hatary Shunko Innovation", "Hatari Shunku Innovation 2"
CUENTA = "Banco | Banco Pichincha\nTipo de cuenta | Cuenta Transaccional\nNúmero de cuenta | 2215466788"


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


@pytest.mark.bd
def test_la_revision_de_qa_conserva_los_datos_y_se_puede_deshacer() -> None:
    url_pruebas = os.environ.get("DATABASE_URL_PRUEBAS")
    if not url_pruebas:
        pytest.skip("DATABASE_URL_PRUEBAS no está definida.")
    nombre_bd = f"hatary_prueba_{uuid.uuid4().hex[:12]}"
    url = make_url(url_pruebas).set(database=nombre_bd).render_as_string(hide_password=False)
    admin = create_engine(make_url(url_pruebas), isolation_level="AUTOCOMMIT", poolclass=pool.NullPool)
    with admin.connect() as cx:
        cx.execute(text(f'create database "{nombre_bd}"'))
    motor = create_engine(url, poolclass=pool.NullPool)
    config = Config(str(RAIZ_BACKEND / "alembic.ini"))
    config.attributes["url"] = url

    def leer(consulta: str) -> list:
        with motor.connect() as cx:
            return [tuple(fila) for fila in cx.execute(text(consulta))]

    textos = "select clave, valor, confirmado from contenido where clave <> 'universidades' order by clave"
    try:
        command.upgrade(config, "0004")
        with motor.begin() as cx:
            cx.exec_driver_sql(
                """insert into organizadores (correo, nombre, clave_hash, rol)
                   values ('a@uta.edu.ec', 'Ada', 'x', 'admin');
                   insert into equipos (codigo, nombre, nombre_norm, universidad, semestre, lider_nombre,
                                        lider_correo, lider_celular)
                   values ('HS-0001', 'Alfa', 'alfa', 'UTA', 5, 'Ana Paz', 'ana@uta.edu.ec', '0991234567');
                   insert into comprobantes (equipo_id, ruta, tipo_mime, tamano_bytes, sha256)
                   select id, 'x/1', 'image/png', 10, repeat('a', 64) from equipos;
                   insert into avisos (titulo, cuerpo, autor_id) select 'Hola', 'Hola a todos', id
                   from organizadores;
                   insert into reto (titulo, cuerpo) values ('Reto', 'Texto');
                   update contenido set valor = 'Mi texto', confirmado = true where clave = 'lema'"""
            )
        antes = leer(textos)
        permisos = "select rol_id, permiso_id from roles_permisos order by 1, 2"
        permisos_antes = leer(permisos)

        command.upgrade(config, "0005")
        assert leer(textos) == antes
        assert set(permisos_antes) <= set(leer(permisos))
        assert leer("select numero, fecha_pago from comprobantes") == [(None, None)]
        assert leer("select activo, pendiente from organizadores") == [(True, False)]
        assert leer("select id from roles where protegido") == [("admin",)]
        nuevos = set(leer(permisos)) - set(permisos_antes)
        assert {p for rol, p in nuevos if rol == "finanzas"} == {"exportar_equipos", "ver_comprobantes"}
        assert {p for rol, p in nuevos if rol == "organizador"} == {"exportar_equipos", "liberar_reto"}
        assert leer("select count(*) from contenido where grupo = 'General' and columnas is null") == [(0,)]

        command.downgrade(config, "0004")
        assert leer(textos) == antes
        assert leer(permisos) == permisos_antes
        command.upgrade(config, "head")
    finally:
        motor.dispose()
        with admin.connect() as cx:
            cx.execute(text(f'drop database if exists "{nombre_bd}" with (force)'))
        admin.dispose()


@pytest.mark.bd
@pytest.mark.parametrize(
    ("nombre", "pago", "esperado"),
    [
        # Recién instalada: la cuenta estaba vacía y oculta
        (NOMBRE_ANTES, ("", False), (NOMBRE, CUENTA)),
        # Como está en producción: publicada con un texto de ejemplo
        (NOMBRE_ANTES, ("Ejemplo: transferencia a la cuenta", True), (NOMBRE, CUENTA)),
        # Lo que alguien ya escribió en el panel no se toca
        ("Otro nombre", ("Banco | Otro banco", True), ("Otro nombre", "Banco | Otro banco")),
    ],
)
def test_la_segunda_edicion_respeta_lo_editado_y_se_puede_deshacer(nombre, pago, esperado) -> None:
    url_pruebas = os.environ.get("DATABASE_URL_PRUEBAS")
    if not url_pruebas:
        pytest.skip("DATABASE_URL_PRUEBAS no está definida.")
    nombre_bd = f"hatary_prueba_{uuid.uuid4().hex[:12]}"
    url = make_url(url_pruebas).set(database=nombre_bd).render_as_string(hide_password=False)
    admin = create_engine(make_url(url_pruebas), isolation_level="AUTOCOMMIT", poolclass=pool.NullPool)
    with admin.connect() as cx:
        cx.execute(text(f'create database "{nombre_bd}"'))
    motor = create_engine(url, poolclass=pool.NullPool)
    config = Config(str(RAIZ_BACKEND / "alembic.ini"))
    config.attributes["url"] = url

    def leer(consulta: str) -> list:
        with motor.connect() as cx:
            return [tuple(fila) for fila in cx.execute(text(consulta))]

    textos = "select clave, valor, confirmado, ayuda from contenido order by clave"
    cambian = (
        "select valor, confirmado from contenido where clave in ('nombre', 'formas_pago') order by orden"
    )
    try:
        command.upgrade(config, "0006")
        with motor.begin() as cx:
            cambiar = text("update contenido set valor = :v, confirmado = :c where clave = :clave")
            cx.execute(cambiar, {"clave": "nombre", "v": nombre, "c": True})
            cx.execute(cambiar, {"clave": "formas_pago", "v": pago[0], "c": pago[1]})
        antes = leer(textos)

        command.upgrade(config, "0007")
        assert leer(cambian) == [(esperado[0], True), (esperado[1], True)]
        # El valor anterior queda en el historial, para poder recuperarlo desde el panel
        guardados = {("nombre", nombre, True), ("formas_pago", *pago)} if esperado[0] == NOMBRE else set()
        assert set(leer("select clave, valor, confirmado from contenido_historial")) == guardados
        nuevos = "select clave from contenido where confirmado and orden between 31 and 33 order by orden"
        assert leer(nuevos) == [("edicion",), ("campana_titulo",), ("campana_texto",)]

        command.downgrade(config, "0006")
        assert leer(textos) == antes
        assert leer("select count(*) from contenido_historial") == [(0,)]
        command.upgrade(config, "head")
    finally:
        motor.dispose()
        with admin.connect() as cx:
            cx.execute(text(f'drop database if exists "{nombre_bd}" with (force)'))
        admin.dispose()


@pytest.mark.bd
@pytest.mark.parametrize("editado", [False, True])
def test_la_separacion_con_skillproof_quita_la_integracion_y_se_puede_deshacer(editado: bool) -> None:
    url_pruebas = os.environ.get("DATABASE_URL_PRUEBAS")
    if not url_pruebas:
        pytest.skip("DATABASE_URL_PRUEBAS no está definida.")
    nombre_bd = f"hatary_prueba_{uuid.uuid4().hex[:12]}"
    url = make_url(url_pruebas).set(database=nombre_bd).render_as_string(hide_password=False)
    admin = create_engine(make_url(url_pruebas), isolation_level="AUTOCOMMIT", poolclass=pool.NullPool)
    with admin.connect() as cx:
        cx.execute(text(f'create database "{nombre_bd}"'))
    motor = create_engine(url, poolclass=pool.NullPool)
    config = Config(str(RAIZ_BACKEND / "alembic.ini"))
    config.attributes["url"] = url

    def leer(consulta: str) -> list:
        with motor.connect() as cx:
            return [tuple(fila) for fila in cx.execute(text(consulta))]

    columnas = """select table_name, column_name, data_type, is_nullable from information_schema.columns
                  where table_schema = 'public' order by 1, 2"""
    textos = "select * from contenido order by clave"
    limites = "select * from parametros order by clave"
    conexion = "select * from integracion order by clave"
    legal = "select valor, confirmado from contenido where clave = 'datos_evaluacion'"
    try:
        command.upgrade(config, "0007")
        with motor.begin() as cx:
            cambio = "valor = 'Texto propio'," if editado else ""
            cx.execute(
                text(f"update contenido set {cambio} confirmado = true where clave = 'datos_evaluacion'")
            )
        antes = [leer(consulta) for consulta in (columnas, textos, limites, conexion)]

        command.upgrade(config, "0008")
        assert leer(
            "select to_regclass('evaluacion'), to_regclass('evaluaciones'), to_regclass('integracion')"
        ) == [(None, None, None)]
        assert not leer(
            """select 1 from information_schema.columns
               where table_name = 'entregas' and column_name like 'commit%'"""
        )
        assert not leer("select 1 from parametros where grupo = 'Evaluación del código'")
        # Sin dirección publicada, la entrega sigue en Hatary
        assert leer("select valor, confirmado from contenido where clave = 'entrega_url'") == [("", False)]
        [(valor, visible)] = leer(legal)
        if editado:
            assert (valor, visible) == ("Texto propio", True)
        else:  # el anterior decía que no se comparten correos: ya no vale y hay que aprobar el nuevo
            assert "correo del líder" in valor and not visible

        command.downgrade(config, "0007")
        assert [leer(consulta) for consulta in (columnas, textos, limites, conexion)] == antes
        assert leer("select count(*) from contenido_historial where clave = 'datos_evaluacion'") == [(0,)]
        command.upgrade(config, "head")
    finally:
        motor.dispose()
        with admin.connect() as cx:
            cx.execute(text(f'drop database if exists "{nombre_bd}" with (force)'))
        admin.dispose()
