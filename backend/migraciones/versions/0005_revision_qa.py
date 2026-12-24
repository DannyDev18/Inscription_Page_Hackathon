"""Revisión de QA: permisos más finos, invitaciones, datos del pago, avisos programados y textos por grupo.

Solo agrega. El único texto que cambia es el catálogo de universidades, y solo si nadie lo ha editado.
"""

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

UNIVERSIDADES_ANTES = "\n".join(
    (
        "Universidad Técnica de Ambato",
        "Universidad Indoamérica",
        "UNIANDES",
        "Pontificia Universidad Católica del Ecuador",
        "Escuela Superior Politécnica de Chimborazo",
        "Universidad Nacional de Chimborazo",
        "Universidad de las Fuerzas Armadas ESPE",
        "Escuela Politécnica Nacional",
        "Universidad Central del Ecuador",
    )
)
UNIVERSIDADES = "\n".join(
    (
        "Universidad Técnica de Ambato | UTA",
        "Universidad Indoamérica | UTI",
        "Universidad Regional Autónoma de los Andes | UNIANDES",
        "Pontificia Universidad Católica del Ecuador | PUCE",
        "Escuela Superior Politécnica de Chimborazo | ESPOCH",
        "Universidad Nacional de Chimborazo | UNACH",
        "Universidad de las Fuerzas Armadas | ESPE",
        "Escuela Politécnica Nacional | EPN",
        "Universidad Central del Ecuador | UCE",
    )
)

ESQUEMA = """
alter table permisos
  add column grupo text not null default 'Configuración',
  add column orden smallint not null default 0,
  add column requiere text references permisos;

insert into permisos (id, descripcion) values
  ('exportar_equipos', 'Descargar la lista de equipos en Excel'),
  ('ver_comprobantes', 'Ver los comprobantes de pago'),
  ('liberar_reto', 'Publicar el reto para los equipos'),
  ('seguridad', 'Cambiar los límites de seguridad y los plazos'),
  ('auditoria', 'Ver quién hizo cada cambio');

update permisos p set descripcion = n.descripcion, grupo = n.grupo, orden = n.orden, requiere = n.requiere
from (values
  ('ver_equipos', 'Ver los equipos y su contacto', 'Participantes', 1, null),
  ('exportar_equipos', 'Descargar la lista de equipos en Excel', 'Participantes', 2, 'ver_equipos'),
  ('corregir_equipos', 'Cambiar el correo de un líder y reabrir inscripciones', 'Participantes', 3, 'ver_equipos'),
  ('ver_comprobantes', 'Ver los comprobantes de pago', 'Participantes', 4, 'ver_equipos'),
  ('revisar_pagos', 'Aprobar o rechazar pagos', 'Participantes', 5, 'ver_comprobantes'),
  ('avisos', 'Publicar avisos', 'Evento', 6, null),
  ('reto', 'Preparar el reto', 'Evento', 7, null),
  ('liberar_reto', 'Publicar el reto para los equipos', 'Evento', 8, 'reto'),
  ('entregas', 'Revisar entregas', 'Evento', 9, null),
  ('contenido', 'Editar los textos y las fotos de la página', 'Sitio web', 10, null),
  ('evento', 'Cambiar fechas, costo y tamaño de los equipos', 'Configuración', 11, null),
  ('seguridad', 'Cambiar los límites de seguridad y los plazos', 'Configuración', 12, null),
  ('cuentas', 'Gestionar cuentas, roles y permisos', 'Configuración', 13, null),
  ('auditoria', 'Ver quién hizo cada cambio', 'Configuración', 14, null)
) as n (id, descripcion, grupo, orden, requiere) where p.id = n.id;

-- Quien tenía el permiso amplio conserva todo lo que podía hacer
insert into roles_permisos (rol_id, permiso_id)
  select r.rol_id, n.nuevo from roles_permisos r
  join (values ('ver_equipos', 'exportar_equipos'), ('revisar_pagos', 'ver_comprobantes'),
               ('revisar_pagos', 'ver_equipos'), ('corregir_equipos', 'ver_equipos'),
               ('reto', 'liberar_reto'), ('evento', 'seguridad'), ('cuentas', 'auditoria')
       ) as n (tenia, nuevo) on n.tenia = r.permiso_id
  on conflict do nothing;

alter table roles add column protegido boolean not null default false;

update roles set protegido = true where id = 'admin';

insert into roles_permisos (rol_id, permiso_id)
  select r.id, p.id from roles r cross join permisos p where r.protegido on conflict do nothing;

alter table organizadores add column pendiente boolean not null default false;

create table enlaces_clave (
  id uuid primary key,
  organizador_id uuid not null references organizadores on delete cascade,
  vence_en timestamptz not null,
  creado_en timestamptz not null default now()
);

create index enlaces_clave_organizador on enlaces_clave (organizador_id);

alter table sesiones add column usada_en timestamptz not null default now();

alter table comprobantes add column numero text, add column numero_norm text, add column fecha_pago date;

create index comprobantes_numero on comprobantes (numero_norm);

alter table avisos
  add column programado_para timestamptz,
  add column enviar_correo boolean not null default false,
  add constraint avisos_programado_check check (programado_para is null or publicado_en is null);

alter table reto
  add column automatico boolean not null default false,
  add column enlaces jsonb not null default '[]';

create table reto_archivos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 120),
  ruta text not null unique,
  tipo_mime text not null,
  tamano_bytes integer not null check (tamano_bytes between 1 and 10485760),
  subido_en timestamptz not null default now()
);

create table imagenes (
  id uuid primary key,
  ruta text not null unique,
  tipo_mime text not null check (tipo_mime in ('image/jpeg','image/png')),
  tamano_bytes integer not null check (tamano_bytes > 0),
  subida_por uuid references organizadores,
  creado_en timestamptz not null default now()
);

create table contenido_historial (
  id bigint generated always as identity primary key,
  clave text not null references contenido on delete cascade,
  valor text not null,
  confirmado boolean not null,
  organizador_id uuid references organizadores,
  creado_en timestamptz not null default now()
);

create index contenido_historial_clave on contenido_historial (clave, id desc);

alter table contenido
  add column grupo text not null default 'General',
  add column publico boolean not null default true,
  add column maximo integer not null default 3000,
  add column ayuda text not null default '',
  add column columnas text[] not null default '{}';

alter table contenido drop constraint contenido_formato_check;

alter table contenido add constraint contenido_formato_check
  check (formato in ('texto','lista','pares','imagen','fotos'));

update contenido c set etiqueta = n.etiqueta, grupo = n.grupo, formato = n.formato, maximo = n.maximo,
       publico = n.publico, columnas = n.columnas::text[], ayuda = n.ayuda
from (values
  ('nombre', 'Nombre del evento', 'General', 'texto', 60, true, '{}', 'La última palabra se escribe a mano en la portada.'),
  ('antetitulo', 'Línea sobre el nombre', 'General', 'texto', 60, true, '{}', ''),
  ('lema', 'Línea bajo el nombre', 'General', 'texto', 60, true, '{}', ''),
  ('organiza', 'Quién organiza', 'General', 'texto', 120, true, '{}', ''),
  ('significado', 'Significado del nombre', 'General', 'texto', 300, true, '{}', 'Debe revisarlo una persona que hable kichwa.'),
  ('participantes', 'Quién puede participar', 'General', 'texto', 200, true, '{}', ''),
  ('agenda', 'Agenda', 'General', 'pares', 3000, true, '{"Hora o día","Actividad"}', ''),
  ('que_llevar', 'Qué llevar al evento', 'General', 'texto', 500, true, '{}', 'Sale en el correo de confirmación.'),
  ('fotos', 'Fotos de la edición anterior', 'General', 'fotos', 5000, true, '{"Foto","Descripción"}', 'Sube solo fotos con autorización de quienes aparecen.'),
  ('formas_pago', 'Datos para pagar', 'Inscripción y pago', 'pares', 2000, true, '{"Dato","Valor"}', 'Banco, tipo y número de cuenta, titular e identificación. El equipo podrá copiar cada valor.'),
  ('categorias', 'Categorías', 'Inscripción y pago', 'pares', 2000, true, '{"Nombre","Descripción"}', ''),
  ('universidades', 'Universidades', 'Inscripción y pago', 'pares', 10000, false, '{"Nombre oficial","Siglas"}', 'El formulario busca por nombre o por siglas.'),
  ('motivos_rechazo', 'Motivos rápidos para rechazar un pago', 'Inscripción y pago', 'lista', 1000, false, '{"Motivo"}', 'Solo los ve quien revisa pagos.'),
  ('reglas', 'Reglas', 'Reglas y premios', 'lista', 8000, true, '{"Regla"}', ''),
  ('criterios', 'Criterios de evaluación', 'Reglas y premios', 'pares', 2000, true, '{"Criterio","Porcentaje"}', ''),
  ('premios', 'Premios', 'Reglas y premios', 'pares', 2000, true, '{"Puesto","Premio"}', ''),
  ('jurado', 'Jurado', 'Reglas y premios', 'pares', 3000, true, '{"Nombre","Cargo"}', ''),
  ('auspiciantes', 'Auspiciantes', 'Reglas y premios', 'lista', 2000, true, '{"Nombre"}', ''),
  ('preguntas', 'Preguntas frecuentes', 'Reglas y premios', 'pares', 8000, true, '{"Pregunta","Respuesta"}', ''),
  ('resultados', 'Resultados', 'Reglas y premios', 'pares', 2000, true, '{"Puesto","Equipo"}', ''),
  ('lugar', 'Lugar', 'Sede y contacto', 'texto', 160, true, '{}', 'Escribe los espacios después de dos puntos.'),
  ('direccion', 'Dirección', 'Sede y contacto', 'texto', 200, true, '{}', ''),
  ('ubicacion', 'Punto en el mapa', 'Sede y contacto', 'texto', 40, true, '{}', 'Latitud y longitud, separadas por una coma.'),
  ('foto_sede', 'Foto de la sede', 'Sede y contacto', 'imagen', 200, true, '{}', ''),
  ('contacto', 'Contacto', 'Sede y contacto', 'pares', 1000, true, '{"Medio","Dato"}', 'Los participantes lo necesitan para pedir ayuda.'),
  ('datos_responsable', 'Responsable de los datos y su contacto', 'Legal', 'texto', 500, true, '{}', ''),
  ('datos_base_legal', 'Base legal para tratar los datos', 'Legal', 'texto', 2000, true, '{}', ''),
  ('datos_plazo', 'Cuánto tiempo se guardan los datos', 'Legal', 'texto', 1000, true, '{}', ''),
  ('version_textos', 'Versión de los textos que se aceptan', 'Legal', 'texto', 40, false, '{}', 'Cámbiala cada vez que cambien las reglas o el uso de los datos. Se guarda con la fecha en cada inscripción.')
) as n (clave, etiqueta, grupo, formato, maximo, publico, columnas, ayuda) where c.clave = n.clave;

alter table parametros
  add column unidad text not null default '',
  add column grupo text not null default 'Límites de intentos',
  add column orden smallint not null default 0;

insert into parametros (clave, valor, minimo, maximo, descripcion) values
  ('sesion_inactividad_minutos', 120, 15, 1440, ''),
  ('enlace_clave_horas', 24, 1, 168, '');

update parametros p set descripcion = n.descripcion, unidad = n.unidad, grupo = n.grupo, orden = n.orden
from (values
  ('clave_minimo', 'Largo mínimo de la contraseña', 'caracteres', 'Contraseñas y sesiones', 1),
  ('enlace_clave_horas', 'Validez del enlace para crear o cambiar la contraseña', 'horas', 'Contraseñas y sesiones', 2),
  ('sesion_organizador_horas', 'Duración máxima de la sesión de un organizador', 'horas', 'Contraseñas y sesiones', 3),
  ('sesion_inactividad_minutos', 'Cierre de la sesión de un organizador sin actividad', 'minutos', 'Contraseñas y sesiones', 4),
  ('sesion_lider_horas', 'Duración de la sesión de un líder', 'horas', 'Contraseñas y sesiones', 5),
  ('codigo_minutos', 'Validez del código enviado por correo', 'minutos', 'Códigos por correo', 6),
  ('codigo_intentos', 'Intentos permitidos por código', 'intentos', 'Códigos por correo', 7),
  ('limite_codigos_correo', 'Máximo de códigos enviados a un mismo correo por periodo', 'códigos', 'Códigos por correo', 8),
  ('ventana_minutos', 'Periodo para contar intentos', 'minutos', 'Límites de intentos', 9),
  ('limite_fallos_admin', 'Intentos fallidos antes de bloquear la cuenta en una misma red', 'intentos', 'Límites de intentos', 10),
  ('limite_fallos_cuenta', 'Intentos fallidos antes de bloquear la cuenta en todas las redes', 'intentos', 'Límites de intentos', 11),
  ('limite_ingresos_lider', 'Máximo de ingresos de un líder por periodo', 'ingresos', 'Límites de intentos', 12),
  ('limite_por_red', 'Máximo de ingresos por red (la universidad comparte una sola)', 'ingresos', 'Límites de intentos', 13),
  ('gracia_rechazo_horas', 'Tiempo para subir otro comprobante después de un rechazo', 'horas', 'Plazos y correos', 14),
  ('recordatorio_horas', 'Antelación del recordatorio a equipos sin pago aprobado', 'horas', 'Plazos y correos', 15),
  ('correo_intentos', 'Intentos por cada correo', 'intentos', 'Plazos y correos', 16)
) as n (clave, descripcion, unidad, grupo, orden) where p.clave = n.clave;
"""

REVERSA = """
alter table parametros drop column unidad, drop column grupo, drop column orden;

delete from parametros where clave in ('sesion_inactividad_minutos', 'enlace_clave_horas');

update contenido set formato = 'lista' where clave in ('formas_pago', 'universidades');

update contenido set formato = 'pares' where formato = 'fotos';

update contenido set formato = 'texto' where formato = 'imagen';

alter table contenido drop constraint contenido_formato_check;

alter table contenido add constraint contenido_formato_check check (formato in ('texto','lista','pares'));

alter table contenido drop column grupo, drop column publico, drop column maximo, drop column ayuda, drop column columnas;

drop table contenido_historial, imagenes, reto_archivos, enlaces_clave;

alter table reto drop column automatico, drop column enlaces;

alter table avisos drop column programado_para, drop column enviar_correo;

alter table comprobantes drop column numero, drop column numero_norm, drop column fecha_pago;

alter table sesiones drop column usada_en;

alter table organizadores drop column pendiente;

alter table roles drop column protegido;

delete from roles_permisos where permiso_id in
  ('exportar_equipos', 'ver_comprobantes', 'liberar_reto', 'seguridad', 'auditoria');

alter table permisos drop column requiere, drop column grupo, drop column orden;

delete from permisos where id in
  ('exportar_equipos', 'ver_comprobantes', 'liberar_reto', 'seguridad', 'auditoria');
"""


def _ejecutar(guion: str) -> None:
    for sentencia in guion.split(";\n"):
        if sentencia.strip():
            # exec_driver_sql: sin interpretar los dos puntos de los textos
            op.get_bind().exec_driver_sql(sentencia)


def _cambiar_universidades(antes: str, despues: str) -> None:
    op.get_bind().exec_driver_sql(
        "update contenido set valor = %(despues)s where clave = 'universidades' and valor = %(antes)s",
        {"antes": antes, "despues": despues},
    )


def upgrade() -> None:
    _ejecutar(ESQUEMA)
    _cambiar_universidades(UNIVERSIDADES_ANTES, UNIVERSIDADES)


def downgrade() -> None:
    _cambiar_universidades(UNIVERSIDADES, UNIVERSIDADES_ANTES)
    _ejecutar(REVERSA)
