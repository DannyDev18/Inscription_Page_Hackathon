"""Las dos frases que acompañan al nombre en el banner."""

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """insert into contenido (orden, clave, etiqueta, formato, valor, confirmado) values
        (25, 'antetitulo', 'Inicio: línea sobre el nombre', 'texto', 'Concurso de programación', true),
        (26, 'lema', 'Inicio: línea bajo el nombre', 'texto', 'Demuestra tus habilidades', true)"""
    )


def downgrade() -> None:
    op.execute("delete from contenido where clave in ('antetitulo', 'lema')")
