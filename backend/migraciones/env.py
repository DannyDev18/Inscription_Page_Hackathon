import os
from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine, pool

if context.config.config_file_name is not None:
    fileConfig(context.config.config_file_name, disable_existing_loggers=False)

# Las migraciones solo necesitan la base; no se exige el resto de la configuración.
url = context.config.attributes.get("url") or os.environ["DATABASE_URL"]


def migrar() -> None:
    motor = create_engine(url, poolclass=pool.NullPool)
    with motor.connect() as conexion:
        context.configure(connection=conexion, target_metadata=None)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    raise SystemExit("Las migraciones se ejecutan contra una base real.")
migrar()
