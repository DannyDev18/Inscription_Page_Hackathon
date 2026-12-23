"""Datos de la sección "Cómo llegar"."""

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """insert into contenido (orden, clave, etiqueta, formato, valor, confirmado) values
        (27, 'direccion', 'Cómo llegar: dirección', 'texto', 'Av. Los Chasquis y Río Payamino, Ambato', true),
        (28, 'ubicacion', 'Cómo llegar: latitud, longitud', 'texto', '-1.267872, -78.624224', true),
        (29, 'foto_sede', 'Cómo llegar: foto de la sede, archivo en /fotos', 'texto', '', false)"""
    )


def downgrade() -> None:
    op.execute("delete from contenido where clave in ('direccion', 'ubicacion', 'foto_sede')")
