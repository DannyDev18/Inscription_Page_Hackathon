"""Cada sistema hace lo suyo: Hatary inscribe y SkillProof recibe, congela y evalúa el código.

Quita la conexión entre servidores de la 0006, que nunca llegó a encenderse, y agrega los textos que llevan
al equipo a la otra plataforma. Sin dirección publicada, la entrega sigue en Hatary: es el respaldo.
"""

from pathlib import Path
from runpy import run_path

from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None

LEGAL = (
    "Entrega y evaluación del proyecto",
    "El proyecto se entrega y se evalúa en SkillProof, un servicio externo que analiza el código con inteligencia "
    "artificial de Google (Gemini). Para invitarte le damos el correo del líder. Allí creas tu propia cuenta y "
    "entregas la dirección de un repositorio público, que puede mostrar los usuarios de GitHub de quienes lo "
    "escribieron. La herramienta sugiere notas y avisa si hay código parecido; las decisiones las toma el jurado.",
    "Sale en Uso de los datos. Es una propuesta: publícala solo si se usa SkillProof y la universidad aprobó "
    "el texto.",
)
SIN_EDITAR = (
    "clave = 'datos_evaluacion' and starts_with(valor, 'El código que entregas se analiza con SkillProof')"
)


def _ejecutar(sentencia: str, datos: tuple | None = None) -> None:
    # exec_driver_sql: sin interpretar los dos puntos de los textos
    op.get_bind().exec_driver_sql(sentencia, datos)


def _sentencias(guion: str) -> list[str]:
    """Las de la 0006, menos la del texto legal: esa fila se conserva."""
    anterior = run_path(str(Path(__file__).with_name("0006_evaluacion.py")))
    return [s for s in anterior[guion].split(";\n") if s.strip() and "datos_evaluacion" not in s]


def upgrade() -> None:
    for sentencia in _sentencias("REVERSA"):
        _ejecutar(sentencia)
    _ejecutar("alter table contenido drop constraint contenido_formato_check")
    _ejecutar(
        """alter table contenido add constraint contenido_formato_check
           check (formato in ('texto','lista','pares','imagen','fotos','enlace'))"""
    )
    _ejecutar(
        """insert into contenido (orden, clave, etiqueta, formato, valor, confirmado, grupo, maximo, columnas, ayuda)
           values
             (34, 'entrega_url', 'Dónde se entrega el proyecto', 'enlace', '', false, 'Entrega del proyecto', 300, '{}',
              'Dirección del evento en la otra plataforma. Mientras esté visible, los equipos entregan allá y aquí no se reciben entregas. Si la ocultas, vuelven a entregar aquí.'),
             (35, 'entrega_plataforma', 'Nombre de la plataforma', 'texto', 'SkillProof', true, 'Entrega del proyecto', 40, '{}',
              'Sale en el botón: «Entregar en…».'),
             (36, 'entrega_pasos', 'Pasos para entregar', 'lista', %s, true, 'Entrega del proyecto', 1500, '{"Paso"}',
              'Los ve cada equipo confirmado en su panel, junto con su código. Solo se usan con la dirección visible.')""",
        (
            "\n".join(
                (
                    "Crea tu cuenta con el mismo correo con el que inscribiste a tu equipo y confírmala.",
                    "Únete al evento antes de que empiece.",
                    "Entrega la dirección de tu repositorio de GitHub. Debe ser público.",
                    "En el nombre del equipo escribe el que te damos aquí, con el código.",
                )
            ),
        ),
    )
    # El texto anterior decía que no se comparten correos. Si alguien ya lo cambió, no se toca
    _ejecutar(
        f"""insert into contenido_historial (clave, valor, confirmado)
            select clave, valor, confirmado from contenido where {SIN_EDITAR}"""  # noqa: S608
    )
    _ejecutar(
        f"""update contenido set etiqueta = %s, valor = %s, ayuda = %s, confirmado = false
            where {SIN_EDITAR}""",  # noqa: S608
        LEGAL,
    )


def downgrade() -> None:
    _ejecutar(
        """update contenido c
           set valor = h.valor, confirmado = h.confirmado, etiqueta = 'Evaluación del código con SkillProof',
               ayuda = 'Sale en Uso de los datos. Es una propuesta: publícala solo si se usa SkillProof y la universidad aprobó el texto.'
           from contenido_historial h
           where c.clave = 'datos_evaluacion' and h.clave = c.clave and h.organizador_id is null and c.valor = %s""",
        (LEGAL[1],),
    )
    _ejecutar("delete from contenido_historial where organizador_id is null and clave = 'datos_evaluacion'")
    _ejecutar("delete from contenido where clave in ('entrega_url', 'entrega_plataforma', 'entrega_pasos')")
    _ejecutar("alter table contenido drop constraint contenido_formato_check")
    _ejecutar(
        """alter table contenido add constraint contenido_formato_check
           check (formato in ('texto','lista','pares','imagen','fotos'))"""
    )
    for sentencia in _sentencias("ESQUEMA"):
        _ejecutar(sentencia)
