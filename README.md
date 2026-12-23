# Hatary Shunko Innovation

Página pública, inscripción de equipos y panel de administración de la hackatón de la Célula Académica de la FISEI (Universidad Técnica de Ambato).

- Especificación: [docs/ESPECIFICACION.md](docs/ESPECIFICACION.md)
- `frontend/`: Next.js, solo muestra datos.
- `backend/`: FastAPI, contiene las reglas, los permisos y el acceso a la base.

## Arrancar en tu computadora

Hace falta Docker. Copia `.env.example` como `.env` en la raíz, pon `ENTORNO=desarrollo` y `SITE_URL=http://localhost:3000`, y completa el resto.

```bash
docker compose -f docker-compose.dokploy.yml -f docker-compose.dev.yml up --build
```

- Página: http://localhost:3000
- Estado: http://localhost:3000/estado
- Documentación de la API: http://localhost:3000/api/docs (solo en desarrollo)

Correo de prueba, con los datos SMTP reales en `.env`:

```bash
docker compose -f docker-compose.dokploy.yml -f docker-compose.dev.yml exec hatary-tareas python -m app.tareas --correo-prueba alguien@dominio.com
```

## Comprobar los cambios

```bash
# backend/ (necesita uv)
uv sync
uv run ruff check . && uv run ruff format --check . && uv run lint-imports
uv run pytest                 # con DATABASE_URL_PRUEBAS también prueba la migración

# frontend/
npm ci
npm run lint && npm run tipos && npm test && npm run build
```

Si cambia la API: `uv run python exportar_openapi.py` en `backend/` y luego `npm run api:tipos` en `frontend/`.

El despliegue en Dokploy está en la sección 15 de la especificación.
