"""Esquema inicial (sección 7 de docs/ESPECIFICACION.md)."""

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

ESQUEMA = """
create type estado_inscripcion as enum ('pendiente','en_revision','confirmada','rechazada');
create type estado_comprobante as enum ('en_revision','aprobado','rechazado');
create type rol_organizador as enum ('admin','finanzas','organizador');

create table evento (
  id smallint primary key default 1 check (id = 1),
  inscripcion_abre timestamptz not null,
  inscripcion_cierra timestamptz not null,
  inicia timestamptz not null,
  entrega_cierra timestamptz not null,
  termina timestamptz not null,
  costo_centavos integer not null check (costo_centavos >= 0),
  max_integrantes smallint not null default 5 check (max_integrantes between 1 and 5),
  min_integrantes smallint not null default 1 check (min_integrantes >= 1),
  check (min_integrantes <= max_integrantes),
  check (inscripcion_abre < inscripcion_cierra and inscripcion_cierra <= inicia
         and inicia < entrega_cierra and entrega_cierra <= termina)
);

create table equipos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^HS-[0-9]{4}$'),
  nombre text not null check (char_length(nombre) between 2 and 40),
  nombre_norm text not null unique,
  universidad text not null,
  semestre smallint not null check (semestre between 1 and 10),
  lider_nombre text not null,
  lider_correo text not null unique check (lider_correo = lower(lider_correo)),
  lider_celular text not null check (lider_celular ~ '^09[0-9]{8}$'),
  estado estado_inscripcion not null default 'pendiente',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index equipos_estado on equipos (estado, creado_en);

-- El líder es la persona 1 y vive en equipos. Aquí van las personas 2 a 5.
create table integrantes (
  equipo_id uuid not null references equipos on delete cascade,
  orden smallint not null check (orden between 2 and 5),
  nombre text not null,
  primary key (equipo_id, orden)
);

create table aceptaciones (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos on delete cascade,
  tipo text not null check (tipo in ('reglas_y_datos','fotos','otros_eventos')),
  version_texto text not null,
  aceptado_en timestamptz not null default now(),
  retirado_en timestamptz
);

create table comprobantes (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos on delete cascade,
  ruta text not null unique,
  tipo_mime text not null check (tipo_mime in ('image/jpeg','image/png','application/pdf')),
  tamano_bytes integer not null check (tamano_bytes between 1 and 5242880),
  sha256 text not null,
  estado estado_comprobante not null default 'en_revision',
  motivo_rechazo text,
  subido_en timestamptz not null default now(),
  revisado_por uuid,
  revisado_en timestamptz,
  check (estado <> 'rechazado' or char_length(trim(coalesce(motivo_rechazo,''))) >= 5)
);
create unique index comprobante_activo on comprobantes (equipo_id) where estado = 'en_revision';
create index comprobantes_sha on comprobantes (sha256);

create table organizadores (
  id uuid primary key default gen_random_uuid(),
  correo text not null unique check (correo = lower(correo)),
  nombre text not null,
  clave_hash text not null,
  debe_cambiar_clave boolean not null default true,
  rol rol_organizador not null,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table codigos_acceso (
  id uuid primary key default gen_random_uuid(),
  correo text not null,
  codigo_hash text not null,
  intentos smallint not null default 0 check (intentos <= 5),
  vence_en timestamptz not null,
  usado_en timestamptz,
  creado_en timestamptz not null default now()
);
create index codigos_correo on codigos_acceso (correo, creado_en desc);

-- Una sesión es de un organizador o de un líder, nunca de ambos.
create table sesiones (
  token_hash text primary key,
  organizador_id uuid references organizadores on delete cascade,
  lider_correo text,
  vence_en timestamptz not null,
  creado_en timestamptz not null default now(),
  check (num_nonnulls(organizador_id, lider_correo) = 1)
);

create table avisos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  cuerpo text not null,
  solo_confirmados boolean not null default false,
  publicado_en timestamptz,
  autor_id uuid not null references organizadores
);

create table reto (
  id smallint primary key default 1 check (id = 1),
  titulo text not null,
  cuerpo text not null,
  liberado_en timestamptz,
  liberado_por uuid references organizadores
);

create table entregas (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos on delete cascade,
  version integer not null check (version > 0),
  repositorio_url text not null check (repositorio_url like 'https://%'),
  proyecto_url text check (proyecto_url like 'https://%'),
  presentacion_url text check (presentacion_url like 'https://%'),
  presentacion_ruta text,
  entregado_en timestamptz not null default now(),
  revisado_en timestamptz,
  notas text,
  unique (equipo_id, version),
  check (num_nonnulls(presentacion_url, presentacion_ruta) = 1)
);

create table correos (
  id uuid primary key default gen_random_uuid(),
  clave text not null unique,
  para text not null,
  plantilla text not null,
  datos jsonb not null,
  intentos smallint not null default 0,
  proximo_intento timestamptz not null default now(),
  enviado_en timestamptz,
  ultimo_error text
);

create table bitacora (
  id bigint generated always as identity primary key,
  organizador_id uuid,
  equipo_id uuid,
  accion text not null,
  entidad text not null,
  entidad_id text,
  detalle jsonb not null default '{}',
  creado_en timestamptz not null default now()
);

alter table comprobantes
  add constraint comprobantes_revisado_por_fkey foreign key (revisado_por) references organizadores;
"""

TABLAS = [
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
]
TIPOS = ["estado_inscripcion", "estado_comprobante", "rol_organizador"]


def upgrade() -> None:
    for sentencia in ESQUEMA.split(";\n"):
        if sentencia.strip():
            op.execute(sentencia)


def downgrade() -> None:
    op.execute(f"drop table {', '.join(TABLAS)}")
    for tipo in TIPOS:
        op.execute(f"drop type {tipo}")
