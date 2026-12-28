"""Evaluación con SkillProof: código congelado al cierre, envíos y resultados. Solo agrega y queda apagada.

La tabla integracion guarda el contrato con SkillProof (dirección, rutas, estados y códigos) para cambiarlo
desde el panel sin tocar el código. La clave no va aquí: es un secreto y solo la recibe hatary-tareas.
"""

from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None

ESQUEMA = """
alter table entregas
  add column commit_sha text check (commit_sha ~ '^[0-9a-f]{40}$'),
  add column commit_en timestamptz,
  add column commit_error text;

create table evaluacion (
  id smallint primary key default 1 check (id = 1),
  iniciada_en timestamptz not null,
  iniciada_por uuid not null references organizadores,
  omitir_fallidas boolean not null default false,
  cerrada_en timestamptz,
  terminada_en timestamptz,
  enlace text check (starts_with(enlace, 'https://')),
  ultimo_error text
);

create table evaluaciones (
  entrega_id uuid primary key references entregas on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente','enviada','calificada','error')),
  intentos smallint not null default 0,
  proximo_intento timestamptz not null default now(),
  ultimo_error text,
  total numeric(4,1) check (total between 0 and 100),
  criterios jsonb not null default '[]',
  alertas jsonb not null default '[]',
  actualizado_en timestamptz
);

create table integracion (
  clave text primary key,
  valor text not null default '',
  formato text not null check (formato in ('direccion','ruta','lista','estados','textos')),
  marcador text,
  grupo text not null,
  etiqueta text not null,
  ayuda text not null,
  maximo smallint not null default 200,
  orden smallint not null,
  check (length(valor) <= maximo),
  check (formato <> 'direccion' or valor = '' or starts_with(valor, 'https://'))
);

insert into integracion (orden, clave, valor, formato, marcador, grupo, etiqueta, maximo, ayuda) values
  (1, 'skillproof_url', '', 'direccion', null, 'Conexión con SkillProof', 'Dirección de SkillProof', 200,
   'Empieza con https:// y va sin nada después del dominio. Vacía, la integración queda apagada.'),
  (2, 'skillproof_ruta_envio', '/api/integrations/v1/submissions/{codigo}', 'ruta', 'codigo', 'Conexión con SkillProof', 'Ruta para enviar una entrega', 200,
   'Debe llevar {codigo}, que se cambia por el código HS del equipo.'),
  (3, 'skillproof_ruta_cierre', '/api/integrations/v1/close', 'ruta', null, 'Conexión con SkillProof', 'Ruta para cerrar el envío', 200,
   'Se llama una vez, cuando ya se enviaron todas las entregas.'),
  (4, 'skillproof_ruta_resultados', '/api/integrations/v1/results', 'ruta', null, 'Conexión con SkillProof', 'Ruta para leer los resultados', 200,
   'Se consulta cada minuto hasta que SkillProof termina.'),
  (5, 'skillproof_ruta_comparacion', '/org/integrity/{evento}', 'ruta', 'evento', 'Conexión con SkillProof', 'Página de comparación de código', 200,
   'Debe llevar {evento}. Es el enlace que se abre desde Entregas.'),
  (6, 'skillproof_estados', 'scored | calificada\ncanceled | error\nerror | error\nsubmitted | enviada\nqueued | enviada\nanalyzing | enviada\npaused | enviada', 'estados', null, 'Respuestas de SkillProof', 'Estados de una entrega', 1000,
   'Uno por línea: estado de SkillProof | enviada, calificada o error.'),
  (7, 'skillproof_finales', 'review, published', 'lista', null, 'Respuestas de SkillProof', 'Estados del evento que indican que terminó', 300,
   'Separados por comas.'),
  (8, 'skillproof_rechazos', 'invalid_input, invalid_repo, repo_not_found, repo_not_public, commit_not_found, event_closed', 'lista', null, 'Respuestas de SkillProof', 'Errores que no se reintentan', 1000,
   'Códigos separados por comas. Cualquier otro error se vuelve a intentar.'),
  (9, 'skillproof_senales', 'same_repo | Mismo repositorio que\nsame_fork_parent | Copia del mismo proyecto que\nidentical_files | Archivos idénticos a los de\notra | Código parecido al de', 'textos', null, 'Respuestas de SkillProof', 'Avisos de código parecido', 2000,
   'Uno por línea: señal de SkillProof | texto, que va seguido del código del otro equipo. «otra» sirve para las señales que no estén aquí.');

insert into parametros (clave, valor, minimo, maximo, descripcion, unidad, grupo, orden) values
  ('repositorio_github', 0, 0, 1, 'Exigir un repositorio público de GitHub y guardar su código al cierre', '(1 sí, 0 no)', 'Evaluación del código', 17),
  ('evaluacion_intentos', 8, 1, 20, 'Intentos por cada entrega que se envía a SkillProof', 'intentos', 'Evaluación del código', 18),
  ('evaluacion_espera_minutos', 30, 1, 240, 'Espera más larga antes de volver a enviar una entrega que falló', 'minutos', 'Evaluación del código', 19),
  ('skillproof_espera_segundos', 30, 5, 120, 'Tiempo que se espera una respuesta de SkillProof', 'segundos', 'Evaluación del código', 20),
  ('github_espera_segundos', 5, 1, 30, 'Tiempo que se espera una respuesta de GitHub', 'segundos', 'Evaluación del código', 21);

insert into contenido (orden, clave, etiqueta, formato, valor, confirmado, grupo, maximo, ayuda) values
  (30, 'datos_evaluacion', 'Evaluación del código con SkillProof', 'texto',
   'El código que entregas se analiza con SkillProof, un servicio externo que usa inteligencia artificial de Google (Gemini). Le enviamos el código HS del equipo, la dirección del repositorio público y la versión entregada. No le enviamos nombres, correos ni celulares, pero el repositorio puede mostrar los usuarios de GitHub de quienes lo escribieron. La herramienta sugiere notas y avisa si hay código parecido; las decisiones las toma el jurado.',
   false, 'Legal', 2000, 'Sale en Uso de los datos. Es una propuesta: publícala solo si se usa SkillProof y la universidad aprobó el texto.');
"""

REVERSA = """
delete from contenido where clave = 'datos_evaluacion';

delete from parametros where grupo = 'Evaluación del código';

drop table evaluaciones, evaluacion, integracion;

alter table entregas drop column commit_sha, drop column commit_en, drop column commit_error;
"""


def _ejecutar(guion: str) -> None:
    for sentencia in guion.split(";\n"):
        if sentencia.strip():
            # exec_driver_sql: sin interpretar los dos puntos de los textos
            op.get_bind().exec_driver_sql(sentencia)


def upgrade() -> None:
    _ejecutar(ESQUEMA)


def downgrade() -> None:
    _ejecutar(REVERSA)
