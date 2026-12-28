"""Esquemas Pydantic de entrada y salida de la API."""

from datetime import date, datetime
from typing import Annotated, Any, Literal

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


class CorreoCuenta(BaseModel):
    correo: str = Field(max_length=300)


class NombrePropio(BaseModel):
    nombre: str = Field(max_length=300)


class EnlaceClave(BaseModel):
    enlace: str = Field(max_length=200)


class CrearClave(EnlaceClave):
    clave: str = Field(max_length=200)


class DatosEnlace(BaseModel):
    nombre: str
    correo: str
    clave_minimo: int


class SesionActual(BaseModel):
    tipo: Literal["lider", "organizador"]
    correo: str
    nombre: str | None = None
    rol: str | None = None
    rol_nombre: str | None = None
    debe_cambiar_clave: bool = False
    clave_minimo: int | None = Field(
        default=None, description="Largo de la contraseña, solo para organizadores"
    )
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


class Enlace(BaseModel):
    nombre: str = Field(max_length=300)
    url: str = Field(max_length=600)


class ArchivoReto(BaseModel):
    id: str
    nombre: str
    tipo_mime: str
    tamano_bytes: int


class RetoBase(BaseModel):
    titulo: str
    cuerpo: str
    enlaces: list[Enlace]
    archivos: list[ArchivoReto]


class RetoPublico(RetoBase):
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
    encontrados: int
    por_pagina: int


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
    numero: str | None
    fecha_pago: date | None
    numero_repetido_en: list[str]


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


class Aceptacion(BaseModel):
    version: str
    aceptado_en: datetime


class DetalleEquipo(EquipoBase):
    integrantes: list[str]
    comprobantes: list[ComprobanteAdmin]
    historial: list[Movimiento]
    correos: list[CorreoAdmin]
    aceptacion: Aceptacion | None
    motivos_rechazo: list[str]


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
    programado_para: AwareDatetime | None = None


class AvisoAdmin(BaseModel):
    id: str
    titulo: str
    cuerpo: str
    solo_confirmados: bool
    publicado_en: datetime | None
    programado_para: datetime | None
    enviar_correo: bool
    autor: str


class Alcance(BaseModel):
    """Cuántos equipos leerán el aviso; cada uno recibe un solo correo, en el del líder."""

    todos: int
    confirmados: int


class EntradaReto(BaseModel):
    titulo: str = Field(max_length=500)
    cuerpo: str = Field(max_length=100_000)
    enlaces: list[Enlace] = Field(default=[], max_length=50)
    automatico: bool = False


class RetoGuardado(RetoBase):
    liberado_en: datetime | None
    automatico: bool


class RetoAdmin(BaseModel):
    inicia: datetime | None
    confirmados: int
    reto: RetoGuardado | None


class CriterioEvaluado(BaseModel):
    nombre: str
    peso: float
    nota: int | None
    motivo: str


class AlertaCodigo(BaseModel):
    codigo: str
    senal: str
    puntaje: float
    texto: str


class EntregaAdmin(Entrega):
    """Lo del código y la evaluación solo lo ve la organización: no va en Entrega, que es la del líder."""

    equipo_id: str
    equipo: str
    codigo: str
    revisado_en: datetime | None
    notas: str | None
    commit_sha: str | None
    commit_error: str | None
    evaluacion_estado: Literal["pendiente", "enviada", "calificada", "error"] | None
    evaluacion_error: str | None
    evaluacion_total: float | None
    criterios: list[CriterioEvaluado]
    alertas: list[AlertaCodigo]


class EvaluacionAdmin(BaseModel):
    activa: bool
    plazo_cerrado: bool
    por_congelar: int
    sin_codigo: list[str]
    pendientes: int
    enviadas: int
    calificadas: int
    fallidas: int
    omitir_fallidas: bool
    iniciada_en: datetime | None
    cerrada_en: datetime | None
    terminada_en: datetime | None
    enlace: str | None
    ultimo_error: str | None


class OrdenEvaluacion(BaseModel):
    accion: Literal["iniciar", "reintentar", "continuar", "consultar"]


class RevisarEntrega(BaseModel):
    notas: str = Field(default="", max_length=20_000)
    revisada: bool = True


class EquipoSinEntrega(BaseModel):
    equipo_id: str
    equipo: str
    codigo: str


class ResumenEntregas(BaseModel):
    ahora: datetime
    inicia: datetime | None
    entrega_cierra: datetime | None
    confirmados: int
    faltan: list[EquipoSinEntrega]


class Recordados(BaseModel):
    equipos: int


class Cuenta(BaseModel):
    id: str
    correo: str
    nombre: str
    rol: str
    activo: bool
    pendiente: bool = Field(description="Todavía no crea su contraseña")
    creado_en: datetime
    ultimo_acceso: datetime | None


class NuevaCuenta(BaseModel):
    correo: str = Field(max_length=300)
    nombre: str = Field(max_length=300)
    rol: str = Field(max_length=30)


class Invitacion(BaseModel):
    enlace: str | None = Field(description="Solo mientras el servidor no haya enviado ningún correo")


class CambiosCuenta(BaseModel):
    nombre: str | None = Field(default=None, max_length=300)
    rol: str | None = Field(default=None, max_length=30)
    activo: bool | None = None


class Rol(BaseModel):
    id: str
    nombre: str
    segundo_factor: bool
    protegido: bool
    cuentas: int
    permisos: list[str]


class Permiso(BaseModel):
    id: str
    descripcion: str
    grupo: str
    requiere: str | None


class ListaRoles(BaseModel):
    roles: list[Rol]
    permisos: list[Permiso]


class EntradaRol(BaseModel):
    nombre: str = Field(max_length=100)
    segundo_factor: bool = False
    permisos: list[str] = Field(max_length=50)


class RolCreado(BaseModel):
    id: str


class Contenido(BaseModel):
    clave: str
    etiqueta: str
    formato: Literal["texto", "lista", "pares", "imagen", "fotos"]
    valor: str
    confirmado: bool
    grupo: str
    publico: bool
    maximo: int
    ayuda: str
    columnas: list[str]
    de_ejemplo: bool = Field(description="Se ve en la web y todavía dice «ejemplo»")


class TextoNuevo(BaseModel):
    clave: str = Field(max_length=60)
    valor: str = Field(max_length=20_000)
    confirmado: bool = False


class EntradaContenido(BaseModel):
    textos: list[TextoNuevo] = Field(max_length=60)


class VersionTexto(BaseModel):
    id: int
    valor: str
    confirmado: bool
    creado_en: datetime = Field(description="Cuándo dejó de estar vigente")
    quien: str | None


class ImagenSubida(BaseModel):
    ruta: str


class Parametro(BaseModel):
    clave: str
    valor: int
    minimo: int
    maximo: int
    descripcion: str
    unidad: str
    grupo: str


class EntradaParametros(BaseModel):
    valores: dict[str, int] = Field(max_length=60)


class AjusteIntegracion(BaseModel):
    clave: str
    valor: str
    formato: Literal["direccion", "ruta", "lista", "estados", "textos"]
    grupo: str
    etiqueta: str
    ayuda: str
    maximo: int


class EntradaIntegracion(BaseModel):
    valores: dict[str, Annotated[str, Field(max_length=2000)]] = Field(max_length=20)


class Cambio(BaseModel):
    id: int
    accion: str
    entidad: str
    sobre: str | None
    quien: str | None
    detalle: dict[str, Any]
    creado_en: datetime


class ListaCambios(BaseModel):
    movimientos: list[Cambio]
    encontrados: int
    por_pagina: int


class ResumenAdmin(BaseModel):
    """Lo que la persona no puede ver llega vacío."""

    totales: dict[str, int] | None
    entregas: int | None
    textos_pendientes: int
    textos_de_ejemplo: list[str]
    roles_sin_codigo: list[str]
    correos_probados: bool
    movimientos: list[Cambio]
