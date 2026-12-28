# Hatari Shunku Innovation 2

Página pública, inscripción de equipos y panel de administración de la hackatón de la Célula Académica de la FISEI (Universidad Técnica de Ambato).

- Especificación: [docs/ESPECIFICACION.md](docs/ESPECIFICACION.md)
- Evaluación del código con SkillProof, opcional: [docs/INTEGRACION-SKILLPROOF.md](docs/INTEGRACION-SKILLPROOF.md)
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

## Primeros pasos en el panel

1. Con `ADMIN_CORREO` y `ADMIN_CLAVE_INICIAL` en el entorno, el primer arranque crea la cuenta Admin. Entra por `/<RUTA_PANEL>` (la dirección secreta de tu `.env`; `/admin` solo responde después de pasar por ella) y cambia la contraseña; después borra esas dos variables.
2. En **Fechas y costo**, guarda las fechas, el costo y el tamaño de los equipos. Sin eso, las inscripciones no abren.
3. En **Contenido**, completa lo que se publica y márcalo como «Visible en la web»: datos para pagar, reglas, uso de los datos, contacto. **Resumen** dice qué falta. Un texto que todavía dice «ejemplo» no se puede publicar.
4. En **Cuentas**, invita a cada persona: le llega un enlace de un solo uso para crear su contraseña. Si el servidor todavía no ha enviado ningún correo, el panel muestra ese enlace para que se lo entregues.
5. En **Roles**, ajusta los permisos. Cuando el correo esté probado, activa el código por correo para Admin y Finanzas.

Las fotos se suben desde **Contenido** (JPG o PNG de hasta 5 MB) y se guardan con los demás archivos. Las que ya estaban en `frontend/public/fotos/` siguen funcionando.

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

### Pruebas de extremo a extremo

Recorren en un navegador la inscripción, el pago, el reto y la entrega, con imágenes de producción y un buzón de correo falso. Usan su propia base, que se borra al terminar. Compose lee el `.env` de la raíz para interpolar, pero este entorno no usa sus valores.

```bash
docker compose -f docker-compose.dokploy.yml -f docker-compose.pruebas.yml up -d --build --wait
cd frontend && npx playwright install chromium && npx playwright test && cd ..
docker compose -f docker-compose.dokploy.yml -f docker-compose.pruebas.yml down -v
```

Para repetirlas hay que empezar otra vez desde la base vacía (`down -v`).

Si cambia la API: `uv run python exportar_openapi.py` en `backend/` y luego `npm run api:tipos` en `frontend/`.

El despliegue en Dokploy está en la sección 15 de la especificación.
