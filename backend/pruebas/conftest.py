"""Base PostgreSQL temporal, reloj que se puede mover y ayudas para usar la API como lo haría una persona."""

import os
import uuid
from datetime import UTC, datetime, timedelta
from io import BytesIO
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from PIL import Image
from pydantic import SecretStr
from sqlalchemy import create_engine, pool, text
from sqlalchemy.engine import make_url

from app.ajustes import Ajustes
from app.dominio.errores import RepositorioNoVisible
from app.dominio.mensajes import enviar_siguiente
from app.dominio.puertos import Conexion
from app.main import crear_app

RAIZ = Path(__file__).resolve().parent.parent
SITIO = "https://hatary.ejemplo.com"
CLAVE = "una clave bien larga"
AHORA = datetime(2027, 1, 20, 15, 0, tzinfo=UTC)
FECHAS = {
    "inscripcion_abre": "2027-01-18T13:00:00Z",
    "inscripcion_cierra": "2027-01-30T04:59:00Z",
    "inicia": "2027-02-04T13:00:00Z",
    "entrega_cierra": "2027-02-05T20:00:00Z",
    "termina": "2027-02-05T23:00:00Z",
    "costo_centavos": 2500,
    "max_integrantes": 5,
    "min_integrantes": 1,
}


def _imagen(formato: str, **opciones) -> bytes:
    salida = BytesIO()
    Image.effect_noise((60, 40), 50).convert("RGB").save(salida, formato, **opciones)
    return salida.getvalue()


PNG, JPG = _imagen("PNG"), _imagen("JPEG")
PDF = b"%PDF-1.7\n" + b"0" * 100
PAGO = {"numero": "000 123-456", "fecha_pago": "2027-01-19"}


def equipo(nombre: str = "Killa Lab", personas: int = 5, **cambios) -> dict:
    otros = ["Beto Ruiz Mora", "Carla Paz León", "Dino Vaca Sol", "Elsa Ríos Luz", "Fidel Mora Paz"]
    return {
        "nombre": nombre,
        "universidad": "Universidad Técnica de Ambato",
        "semestre": 5,
        "lider_nombre": "Ana María Pérez",
        "lider_celular": "+593 99 123 4567",
        "integrantes": otros[: personas - 1],
        "acepta": True,
    } | cambios


@pytest.fixture(scope="session")
def url_bd():
    base = os.environ.get("DATABASE_URL_PRUEBAS")
    if not base:
        pytest.skip("DATABASE_URL_PRUEBAS no está definida.")
    nombre = f"hatary_prueba_{uuid.uuid4().hex[:12]}"
    admin = create_engine(make_url(base), isolation_level="AUTOCOMMIT", poolclass=pool.NullPool)
    with admin.connect() as cx:
        cx.execute(text(f'create database "{nombre}"'))
    url = make_url(base).set(database=nombre).render_as_string(hide_password=False)
    config = Config(str(RAIZ / "alembic.ini"))
    config.attributes["url"] = url
    command.upgrade(config, "head")
    yield url
    with admin.connect() as cx:
        cx.execute(text(f'drop database if exists "{nombre}" with (force)'))


class CarteroFalso:
    def __init__(self) -> None:
        self.enviados: list[tuple[str, str, str]] = []
        self.falla = False

    def enviar(self, para: str, asunto: str, texto: str, *, clave: str | None = None) -> None:
        if self.falla:
            raise OSError("sin conexión")
        self.enviados.append((para, asunto, texto))


class RepositoriosFalsos:
    def __init__(self) -> None:
        self.commits: dict[str, str] = {}
        self.consultas: list[str] = []
        self.caido = False
        self.espera: int | None = None

    def ultimo_commit(self, url: str, espera_segundos: int) -> str:
        self.consultas.append(url)
        self.espera = espera_segundos
        if self.caido:
            raise OSError("sin conexión")
        if url not in self.commits:
            raise RepositorioNoVisible()
        return self.commits[url]


class EvaluadorFalso:
    def __init__(self) -> None:
        self.enviadas: dict[str, tuple[str, str]] = {}
        self.fallas: dict[str, Exception] = {}
        self.cerrado_con: int | None = None
        self.respuesta: dict = {}
        self.intentadas: list[str] = []
        self.conexion: Conexion | None = None

    def enviar(self, conexion: Conexion, referencia: str, repositorio: str, commit: str) -> None:
        self.conexion = conexion
        self.intentadas.append(referencia)
        if referencia in self.fallas:
            raise self.fallas[referencia]
        self.enviadas[referencia] = (repositorio, commit)

    def cerrar(self, conexion: Conexion, cantidad: int) -> None:
        self.cerrado_con = cantidad

    def resultados(self, conexion: Conexion) -> dict:
        return self.respuesta


class Sistema:
    """La aplicación entera, con hora controlada."""

    def __init__(self, url: str, archivos: Path) -> None:
        self.ahora = AHORA
        self.archivos = archivos
        self.cartero = CarteroFalso()
        self.repositorios = RepositoriosFalsos()
        self.evaluador = EvaluadorFalso()
        self.ajustes = Ajustes(
            entorno="produccion",
            site_url=SITIO,
            clave_secreta=SecretStr("x" * 32),
            database_url=SecretStr(url),
            ruta_archivos=archivos,
            smtp_host="smtp.ejemplo.com",
            smtp_user="u",
            smtp_pass=SecretStr("p"),
            correo_remitente="avisos@ejemplo.com",
        )
        self.motor = create_engine(url, poolclass=pool.NullPool)
        self.app = crear_app(self.ajustes, ahora=lambda: self.ahora, repositorios=self.repositorios)

    def sql(self, consulta: str, **datos):
        with self.motor.begin() as cx:
            resultado = cx.execute(text(consulta), datos)
            return [dict(f) for f in resultado.mappings()] if resultado.returns_rows else None

    def cliente(self, **cabeceras: str) -> TestClient:
        return TestClient(self.app, base_url=SITIO, headers={"Origin": SITIO} | cabeceras)

    def recursos(self):
        return self.app.state.crear_recursos()

    def enviar_correos(self) -> list[tuple[str, str, str]]:
        antes = len(self.cartero.enviados)
        while enviar_siguiente(self.recursos(), self.cartero, SITIO):
            pass
        return self.cartero.enviados[antes:]

    def codigo_de(self, correo: str) -> str:
        fila = self.sql(
            "select id::text as id from codigos_acceso where correo = :c order by creado_en desc limit 1",
            c=correo,
        )
        return self.recursos().seguridad.codigo_para(fila[0]["id"])

    def lider(self, correo: str = "ana@uta.edu.ec") -> TestClient:
        cliente = self.cliente()
        assert cliente.post("/api/sesion/codigo", json={"correo": correo}).status_code == 202
        datos = {"correo": correo, "codigo": self.codigo_de(correo)}
        assert cliente.post("/api/sesion/lider", json=datos).status_code == 204
        return cliente

    def organizador(self, rol: str = "admin") -> TestClient:
        correo = f"{rol}@uta.edu.ec"
        if not self.sql("select 1 as x from organizadores where correo = :c", c=correo):
            cifrada = self.recursos().seguridad.cifrar_clave(CLAVE)
            self.sql(
                """insert into organizadores (correo, nombre, clave_hash, rol, debe_cambiar_clave)
                   values (:c, :c, :h, :r, false)""",
                c=correo,
                h=cifrada,
                r=rol,
            )
        cliente = self.cliente()
        respuesta = cliente.post("/api/sesion/admin", json={"correo": correo, "clave": CLAVE})
        assert respuesta.status_code == 204, respuesta.text
        return cliente

    def inscrito(self, correo: str = "ana@uta.edu.ec", nombre: str = "Killa Lab", archivo: bytes = PNG):
        """Un líder con su equipo en revisión. Devuelve el cliente, el equipo y el comprobante."""
        lider = self.lider(correo)
        creado = lider.post("/api/equipo", json=equipo(nombre))
        assert creado.status_code == 201, creado.text
        subida = lider.post("/api/equipo/comprobante", data=PAGO, files={"archivo": ("pago.png", archivo)})
        assert subida.status_code == 204, subida.text
        comprobante = self.sql(
            "select id::text as id from comprobantes where equipo_id = :e order by subido_en desc",
            e=creado.json()["id"],
        )
        return lider, creado.json()["id"], comprobante[0]["id"]

    def confirmado(self, correo: str = "ana@uta.edu.ec", nombre: str = "Killa Lab"):
        lider, equipo_id, comprobante = self.inscrito(correo, nombre)
        respuesta = self.organizador("finanzas").post(f"/api/admin/comprobantes/{comprobante}/aprobar")
        assert respuesta.status_code == 204, respuesta.text
        return lider, equipo_id

    def empezar_evento(self) -> None:
        """Mueve el reloj una hora después del inicio, libera el reto y vuelve a dejar sesiones vigentes."""
        self.ahora = datetime(2027, 2, 4, 14, 0, tzinfo=UTC)
        self.sql(
            "update sesiones set vence_en = :v, usada_en = :a", v=self.ahora + timedelta(days=2), a=self.ahora
        )
        admin = self.organizador()
        assert admin.put("/api/admin/reto", json={"titulo": "Reto", "cuerpo": "Secreto"}).status_code == 204
        assert admin.post("/api/admin/reto/liberar").status_code == 204


@pytest.fixture
def sistema(url_bd, tmp_path):
    s = Sistema(url_bd, tmp_path)
    s.sql(
        """truncate evento, equipos, organizadores, codigos_acceso, sesiones, avisos, reto, reto_archivos,
                    correos, bitacora, evaluacion
           restart identity cascade"""
    )
    s.sql("update parametros set valor = 0 where clave = 'repositorio_github'")
    assert s.organizador().patch("/api/admin/evento", json=FECHAS).status_code == 200
    # La conexión con SkillProof viene de la migración: cada prueba la deja como estaba
    conexion = s.sql("select clave, valor from integracion")
    yield s
    for ajuste in conexion:
        s.sql("update integracion set valor = :valor where clave = :clave", **ajuste)
    s.motor.dispose()
    s.app.state.crear_recursos().bd._motor.dispose()
