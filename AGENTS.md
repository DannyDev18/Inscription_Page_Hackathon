# Instrucciones para agentes

Lee docs/ESPECIFICACION.md completo antes de escribir código.
- Construye una sola fase por vez y detente al cumplir sus criterios.
- El backend es FastAPI y contiene todas las reglas. El frontend es Next y solo muestra datos de la API.
- Respeta las tres capas planas de la sección 4: api, dominio e infraestructura. No crees más capas ni subcarpetas dentro de ellas. El dominio no importa librerías externas.
- No uses Supabase, Firebase ni Vercel. Todo se despliega con Dokploy en el servidor privado.
- Un solo .env en la raíz. No crees otros.
- No inventes datos del evento. Los textos viven en la tabla `contenido`: lo pendiente queda con confirmado = false y no se muestra.
- No fijes en el código roles, permisos, límites ni textos del evento: están en la base y se cambian desde /admin.
- Cada caso de uso comprueba el permiso en el backend.
- Para animar, usa las skills gsap-react, gsap-timeline, gsap-scrolltrigger y gsap-performance.
- Escribe la prueba de cada regla del dominio antes de implementarla.
- Toda la interfaz va en español, con los textos de la sección 5.
- No agregues `ports:`, secretos ni volúmenes de otros proyectos al compose. No despliegues sin que te lo pidan.
- Al cerrar una fase, ejecuta lint, tipos, pruebas y build de ambos proyectos, y muestra el resultado real.
