"""Esquemas Pydantic de entrada y salida de la API."""

from datetime import datetime
from typing import Literal

from pydantic import AwareDatetime, BaseModel, Field

EstadoEquipo = Literal["pendiente", "en_revision", "confirmada", "rechazada"]
EstadoComprobante = Literal["en_revision", "aprobado", "rechazado"]
Fase = Literal["preparacion", "proximamente", "inscripcion", "previa", "evento", "cierre", "terminado"]


class RespuestaError(BaseModel):
    codigo: str
    mensaje: str
    campo: str | None = None


class RespuestaSalud(BaseModel):
    estado: Literal["ok", "falla"]
    partes: dict[str, bool]


class Disponible(BaseModel):
    disponible: bool


# --- Evento ---


class DatosEvento(BaseModel):
    inscripcion_abre: AwareDatetime
    inscripcion_cierra: AwareDatetime
    inicia: AwareDatetime
    entrega_cierra: AwareDatetime
    termina: AwareDatetime
    costo_centavos: int = Field(ge=0, le=1_000_000)
    max_integrantes: int = Field(default=5, ge=1, le=5)
    min_integrantes: int = Field(default=1, ge=1, le=5)


class EventoPublico(BaseModel):
    """`fechas` es null mientras un Admin no las confirme en Ajustes."""

    fase: Fase
    ahora: datetime
    fechas: DatosEvento | None
    textos: dict[str, str] = Field(description="Solo los textos confirmados")


# --- Sesión ---


class PedirCodigo(BaseModel):
    correo: str = Field(max_length=300)


class EntrarLider(BaseModel):
    correo: str = Field(max_length=300)
    codigo: str = Field(max_length=20)


class EntrarAdmin(BaseModel):
    correo: str = Field(max_length=300)
    clave: str = Field(max_length=200)
    codigo: str | None = Field(default=None, max_length=20)


class CambiarClave(BaseModel):
    actual: str = Field(max_length=200)
    nueva: str = Field(max_length=200)


class SesionActual(BaseModel):
    tipo: Literal["lider", "organizador"]
    correo: str
    nombre: str | None = None
    rol: str | None = None
    debe_cambiar_clave: bool = False
    permisos: list[str] = []


# --- Equipo ---


class EntradaEquipo(BaseModel):
    nombre: str = Field(max_length=300)
    universidad: str = Field(max_length=500)
    semestre: int
    lider_nombre: str = Field(max_length=500)
    lider_celular: str = Field(max_length=50)
    integrantes: list[str] = Field(default=[], max_length=20)


class NuevoEquipo(EntradaEquipo):
    acepta: bool = False


class EquipoBase(BaseModel):
    id: str
    codigo: str
    nombre: str
    universidad: str
    semestre: int
    lider_nombre: str
    lider_correo: str
    lider_celular: str
    estado: EstadoEquipo
    creado_en: datetime


class MiEquipo(EquipoBase):
    integrantes: list[str]
    motivo_rechazo: str | None
    plazo_comprobante: datetime
    puede_subir: bool
    puede_corregir: bool


class AvisoPublico(BaseModel):
    id: str
    titulo: str
    cuerpo: str
    publicado_en: datetime


class RetoPublico(BaseModel):
    titulo: str
    cuerpo: str
    liberado_en: datetime


class Entrega(BaseModel):
    id: str
    version: int
    repositorio_url: str
    proyecto_url: str | None
    presentacion_url: str | None
    tiene_pdf: bool
    entregado_en: datetime


# --- Administración ---


class EquipoEnLista(EquipoBase):
    personas: int
    subido_en: datetime | None
    repetido: bool


class ListaEquipos(BaseModel):
    totales: dict[str, int]
    equipos: list[EquipoEnLista]


class ComprobanteAdmin(BaseModel):
    id: str
    tipo_mime: str
    tamano_bytes: int
    estado: EstadoComprobante
    motivo_rechazo: str | None
    subido_en: datetime
    revisado_en: datetime | None
    revisado_por: str | None
    repetido_en: list[str]


class Movimiento(BaseModel):
    accion: str
    motivo: str | None
    creado_en: datetime
    quien: str | None


class CorreoAdmin(BaseModel):
    plantilla: str
    enviado_en: datetime | None
    intentos: int
    ultimo_error: str | None
    proximo_intento: datetime


class DetalleEquipo(EquipoBase):
    integrantes: list[str]
    comprobantes: list[ComprobanteAdmin]
    historial: list[Movimiento]
    correos: list[CorreoAdmin]


class Motivo(BaseModel):
    motivo: str = Field(max_length=2000)


class CorreoNuevo(BaseModel):
    correo: str = Field(max_length=300)


class EntradaAviso(BaseModel):
    titulo: str = Field(max_length=500)
    cuerpo: str = Field(max_length=20_000)
    solo_confirmados: bool = False
    publicar: bool = False
    enviar_correo: bool = False


class AvisoAdmin(BaseModel):
    id: str
    titulo: str
    cuerpo: str
    solo_confirmados: bool
    publicado_en: datetime | None
    autor: str


class EntradaReto(BaseModel):
    titulo: str = Field(max_length=500)
    cuerpo: str = Field(max_length=100_000)


class RetoAdmin(BaseModel):
    titulo: str
    cuerpo: str
    liberado_en: datetime | None


class EntregaAdmin(Entrega):
    equipo_id: str
    equipo: str
    codigo: str
    revisado_en: datetime | None
    notas: str | None


class RevisarEntrega(BaseModel):
    notas: str = Field(default="", max_length=20_000)
    revisada: bool = True


class Cuenta(BaseModel):
    id: str
    correo: str
    nombre: str
    rol: str = Field(max_length=30)
    activo: bool
    debe_cambiar_clave: bool
    creado_en: datetime


class NuevaCuenta(BaseModel):
    correo: str = Field(max_length=300)
    nombre: str = Field(max_length=300)
    rol: str = Field(max_length=30)
    clave: str = Field(max_length=200)


class CambiosCuenta(BaseModel):
    rol: str | None = None
    activo: bool | None = None
    clave: str | None = Field(default=None, max_length=200)


class Rol(BaseModel):
    id: str
    nombre: str
    segundo_factor: bool
    permisos: list[str]


class Permiso(BaseModel):
    id: str
    descripcion: str


class ListaRoles(BaseModel):
    roles: list[Rol]
    permisos: list[Permiso]


class EntradaRol(BaseModel):
    nombre: str = Field(max_length=100)
    segundo_factor: bool = False
    permisos: list[str] = Field(max_length=50)


class Contenido(BaseModel):
    clave: str
    etiqueta: str
    formato: Literal["texto", "lista", "pares"]
    valor: str
    confirmado: bool


class EntradaContenido(BaseModel):
    valor: str = Field(max_length=20_000)
    confirmado: bool = False


class Parametro(BaseModel):
    clave: str
    valor: int
    minimo: int
    maximo: int
    descripcion: str


class EntradaParametro(BaseModel):
    valor: int
