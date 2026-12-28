"""Segunda edición: nombre nuevo, cuenta para pagar y frases de la campaña.

Son valores iniciales: todo se cambia después desde Contenido. No toca lo que alguien ya haya editado,
y lo que reemplaza queda en el historial.
"""

from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None

NOMBRE = "Hatari Shunku Innovation 2"
CUENTA = "\n".join(
    (
        "Banco | Banco Pichincha",
        "Tipo de cuenta | Cuenta Transaccional",
        "Número de cuenta | 2215466788",
    )
)
NUEVOS = {"nombre": NOMBRE, "cuenta": CUENTA}

# Solo se reemplaza el nombre de la primera edición y la cuenta vacía o de ejemplo
SIN_EDITAR = """(clave = 'nombre' and valor = 'Hatary Shunko Innovation')
                or (clave = 'formas_pago' and (trim(valor) = '' or starts_with(lower(valor), 'ejemplo')))"""


def _ejecutar(sentencia: str, datos: dict | None = None) -> None:
    # exec_driver_sql: sin interpretar los dos puntos de los textos
    op.get_bind().exec_driver_sql(sentencia, datos)


def upgrade() -> None:
    _ejecutar(
        f"""insert into contenido_historial (clave, valor, confirmado)
            select clave, valor, confirmado from contenido where {SIN_EDITAR}"""  # noqa: S608
    )
    _ejecutar(
        f"""update contenido set confirmado = true,
                   valor = case clave when 'nombre' then %(nombre)s else %(cuenta)s end
            where {SIN_EDITAR}""",  # noqa: S608
        NUEVOS,
    )
    _ejecutar(
        """update contenido set ayuda = 'Si termina en un número, la portada lo destaca como en el logo.'
           where clave = 'nombre'"""
    )
    _ejecutar(
        """insert into contenido (orden, clave, etiqueta, formato, valor, confirmado, maximo, ayuda) values
             (31, 'edicion', 'Edición', 'texto', 'Segunda edición', true, 40, ''),
             (32, 'campana_titulo', 'Frase de la campaña', 'texto', 'Volvemos a compilar.', true, 40,
              'Acompaña a los videos en la portada. Si la ocultas, también se ocultan los videos.'),
             (33, 'campana_texto', 'Texto de la campaña', 'texto',
              'Regresa el concurso de programación de la FISEI: 1 reto, 3 ganadores.', true, 160, '')"""
    )


def downgrade() -> None:
    _ejecutar("delete from contenido where clave in ('edicion', 'campana_titulo', 'campana_texto')")
    _ejecutar(
        """update contenido set ayuda = 'La última palabra se escribe a mano en la portada.'
           where clave = 'nombre'"""
    )
    # Vuelve a lo que guardó upgrade(), que son las únicas versiones sin autor
    _ejecutar(
        """update contenido c set valor = h.valor, confirmado = h.confirmado from contenido_historial h
           where h.clave = c.clave and h.organizador_id is null
             and c.valor = case c.clave when 'nombre' then %(nombre)s else %(cuenta)s end""",
        NUEVOS,
    )
    _ejecutar(
        "delete from contenido_historial where organizador_id is null and clave in ('nombre', 'formas_pago')"
    )
