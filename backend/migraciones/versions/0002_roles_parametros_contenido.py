"""Roles, permisos, parámetros y textos públicos pasan a la base."""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

ESQUEMA = """
create table roles (
  id text primary key check (id ~ '^[a-z][a-z_]{1,29}$'),
  nombre text not null unique check (char_length(nombre) between 2 and 60),
  segundo_factor boolean not null default false
);

create table permisos (
  id text primary key,
  descripcion text not null
);

create table roles_permisos (
  rol_id text not null references roles on delete cascade,
  permiso_id text not null references permisos,
  primary key (rol_id, permiso_id)
);

create table parametros (
  clave text primary key,
  valor integer not null,
  minimo integer not null,
  maximo integer not null,
  descripcion text not null,
  check (valor between minimo and maximo)
);

create table contenido (
  clave text primary key,
  etiqueta text not null,
  formato text not null check (formato in ('texto','lista','pares')),
  valor text not null default '',
  confirmado boolean not null default false,
  orden smallint not null,
  check (not confirmado or char_length(trim(valor)) > 0)
);

insert into roles (id, nombre) values
  ('admin', 'Admin'), ('finanzas', 'Finanzas'), ('organizador', 'Organizador');

insert into permisos (id, descripcion) values
  ('ver_equipos', 'Ver equipos, su contacto y descargar el Excel'),
  ('revisar_pagos', 'Ver comprobantes y aprobar o rechazar inscripciones'),
  ('corregir_equipos', 'Cambiar el correo de un líder y reabrir inscripciones confirmadas'),
  ('avisos', 'Publicar avisos'),
  ('reto', 'Cargar y liberar el reto'),
  ('entregas', 'Revisar entregas'),
  ('contenido', 'Editar los textos de la página'),
  ('evento', 'Cambiar fechas, costo y parámetros'),
  ('cuentas', 'Gestionar cuentas, roles y permisos');

insert into roles_permisos (rol_id, permiso_id)
  select 'admin', id from permisos
  union all select 'finanzas', id from permisos where id in ('ver_equipos','revisar_pagos')
  union all select 'organizador', id from permisos where id in ('ver_equipos','avisos','reto','entregas');

alter table organizadores alter column rol type text using rol::text;

alter table organizadores add constraint organizadores_rol_fkey foreign key (rol) references roles;

drop type rol_organizador;

insert into parametros (clave, valor, minimo, maximo, descripcion) values
  ('codigo_minutos', 10, 5, 30, 'Minutos que vale el código enviado por correo'),
  ('codigo_intentos', 5, 3, 5, 'Intentos por cada código'),
  ('sesion_lider_horas', 168, 1, 336, 'Horas que dura la sesión de un líder'),
  ('sesion_organizador_horas', 8, 1, 24, 'Horas que dura la sesión de un organizador'),
  ('clave_minimo', 12, 12, 64, 'Caracteres mínimos de la contraseña'),
  ('ventana_minutos', 15, 5, 120, 'Minutos en que se cuentan los intentos'),
  ('limite_codigos_correo', 5, 2, 20, 'Códigos por correo en esa ventana'),
  ('limite_ingresos_lider', 15, 5, 50, 'Intentos de ingreso por líder en esa ventana'),
  ('limite_fallos_admin', 5, 3, 10, 'Contraseñas incorrectas por cuenta y red en esa ventana'),
  ('limite_fallos_cuenta', 30, 10, 100, 'Contraseñas incorrectas por cuenta, desde cualquier red'),
  ('limite_por_red', 200, 50, 1000, 'Peticiones de ingreso por red (la universidad comparte una sola)'),
  ('gracia_rechazo_horas', 24, 0, 72, 'Horas para subir otro comprobante después de un rechazo'),
  ('recordatorio_horas', 48, 1, 168, 'Horas antes del cierre para recordar a los pendientes'),
  ('correo_intentos', 10, 1, 20, 'Intentos por cada correo');

insert into contenido (orden, clave, etiqueta, formato, valor, confirmado) values
  (1, 'nombre', 'Nombre del evento', 'texto', 'Hatary Shunko Innovation', true),
  (2, 'lugar', 'Lugar', 'texto', 'FISEI, Universidad Técnica de Ambato: Auditorio y Audiovisuales', true),
  (3, 'organiza', 'Organiza', 'texto', 'Célula Académica FISEI', true),
  (4, 'significado', 'Significado del nombre (revisado por alguien que hable kichwa)', 'texto', '', false),
  (5, 'participantes', 'Quién puede participar', 'texto', 'Estudiantes universitarios', false),
  (6, 'agenda', 'Agenda: hora o día | actividad', 'pares', '', false),
  (7, 'formas_pago', 'Formas de pago y datos de la cuenta', 'lista', '', false),
  (8, 'categorias', 'Categorías: nombre | descripción', 'pares', '', false),
  (9, 'reglas', 'Reglas', 'lista', '', false),
  (10, 'criterios', 'Criterios de evaluación: nombre | porcentaje', 'pares', '', false),
  (11, 'premios', 'Premios: puesto | premio', 'pares', '', false),
  (12, 'jurado', 'Jurado: nombre | cargo', 'pares', '', false),
  (13, 'auspiciantes', 'Auspiciantes', 'lista', '', false),
  (14, 'fotos', 'Fotos anteriores: archivo en /fotos | descripción', 'pares', '', false),
  (15, 'contacto', 'Contacto: medio | dato', 'pares',
   'Oficina | Edificio 2 FISEI, aula J01\nTeléfono | 0987788607\nTeléfono | 0994168504', false),
  (16, 'preguntas', 'Preguntas frecuentes: pregunta | respuesta', 'pares', '', false),
  (17, 'que_llevar', 'Qué llevar al evento', 'texto', '', false),
  (18, 'resultados', 'Resultados: puesto | equipo', 'pares', '', false),
  (19, 'datos_responsable', 'Responsable de los datos personales y su contacto', 'texto', '', false),
  (20, 'datos_base_legal', 'Base legal para tratar los datos', 'texto', '', false),
  (21, 'datos_plazo', 'Cuánto tiempo se guardan los datos', 'texto',
   'Comprobantes: 30 días después del evento. Demás datos: 6 meses.', false),
  (22, 'version_textos', 'Versión de las reglas y del uso de datos que se acepta', 'texto', 'borrador-1', false),
  (23, 'universidades', 'Universidades que sugiere el formulario', 'lista',
   'Universidad Técnica de Ambato\nUniversidad Indoamérica\nUNIANDES\nPontificia Universidad Católica del Ecuador\nEscuela Superior Politécnica de Chimborazo\nUniversidad Nacional de Chimborazo\nUniversidad de las Fuerzas Armadas ESPE\nEscuela Politécnica Nacional\nUniversidad Central del Ecuador', true),
  (24, 'motivos_rechazo', 'Motivos rápidos para rechazar un pago', 'lista',
   'Monto incorrecto\nImagen ilegible\nComprobante repetido', true);
"""


def upgrade() -> None:
    for sentencia in ESQUEMA.split(";\n"):
        if sentencia.strip():
            # exec_driver_sql: sin interpretar los dos puntos de los textos
            op.get_bind().exec_driver_sql(sentencia)


def downgrade() -> None:
    op.execute("create type rol_organizador as enum ('admin','finanzas','organizador')")
    op.execute("alter table organizadores drop constraint organizadores_rol_fkey")
    op.execute("alter table organizadores alter column rol type rol_organizador using rol::rol_organizador")
    op.execute("drop table contenido, parametros, roles_permisos, permisos, roles")
