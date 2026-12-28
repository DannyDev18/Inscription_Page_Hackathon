# Hatari Shunku Innovation 2: especificación para construir la app

Página pública, inscripción de equipos y panel de administración de la hackatón de la **Célula Académica de la FISEI**, Universidad Técnica de Ambato.

**Cómo usar este archivo:** guárdalo como `docs/ESPECIFICACION.md` en el repositorio. Pide a tu agente que construya una fase a la vez (sección 14).

**Si algo se contradice**, manda la sección 5 (inscripción). No hay mockup: lo visual sigue las secciones 12 y 13 y lo ya construido en `frontend/src/components/`.

---

## 1. Datos del evento

Nada marcado como pendiente se publica como si fuera definitivo.

| Dato | Valor | Estado |
|---|---|---|
| Nombre | Hatari Shunku Innovation 2 (segunda edición) | Confirmado |
| Fechas | 4 y 5 de febrero de 2027 (jueves y viernes) | Año por confirmar |
| Lugar | FISEI, UTA: Auditorio y Audiovisuales | Confirmado |
| Organiza | Célula Académica FISEI | Confirmado |
| Tamaño de equipo | Máximo 5, contando al líder | Confirmado |
| Mínimo de integrantes | 1 (solo el líder) mientras no se defina | **Pendiente** |
| Quién puede participar | Se pide universidad y semestre, así que se asume estudiantes universitarios | **Pendiente** |
| Costo | Sin definir. La edición anterior cobró $15 (parejas) y $25 (grupos de 4) | **Pendiente** |
| Categorías | La edición anterior tuvo Programación Pura y Programación Avanzada. Esta versión asume una sola | **Pendiente** |
| Formas de pago y cuenta | Banco Pichincha, Cuenta Transaccional, 2215466788. Se cambia en `/admin/contenido`, "Datos para pagar" | Confirmado. Faltan el titular y su cédula o RUC |
| Cierre de inscripciones | Propuesta: viernes 29 de enero de 2027, 23:59 | **Pendiente** |
| Horario | La edición anterior fue de 08:00 a 18:00 | **Pendiente** |
| Contacto | Afiche anterior: Edificio 2 FISEI, aula J01; 0987788607 y 0994168504 | Confirmar vigencia |
| Reglas, premios, criterios, jurado, auspiciantes | Sin definir | **Pendiente** |
| Fotos de la edición anterior | Faltan archivos y autorización de quienes aparecen | **Pendiente** |
| Dirección web | `https://hackaton.dannydevec.me` | Definida; confirmar si UTA prefiere otra |
| Responsable de los datos y correo para solicitudes | Sin definir | **Pendiente** |

**Regla:** una sección pública sin contenido confirmado se oculta. No se rellena con texto inventado.

---

## 2. Alcance

### Visitante
- Qué es la hackatón, fecha, lugar y horario.
- Quién puede participar y cuántos por equipo.
- Costo, formas de pago y fecha límite.
- Reglas, premios, criterios de evaluación y preguntas frecuentes.
- Jurado, auspiciantes y contacto.
- Fotos de la edición anterior.

### Líder del equipo
Es la única persona del equipo que tiene acceso.
- Registrar al equipo, aceptar reglas y uso de datos, y subir el comprobante.
- Ver su estado: pendiente, en revisión, confirmada o rechazada.
- Corregir datos antes del cierre y subir otro comprobante si fue rechazado.
- Ver avisos y cronograma.
- Ver el reto solo cuando inicie el evento.
- Entregar repositorio, enlace y presentación antes de la hora límite.

### Organizadores
| Acción | Admin | Finanzas | Organizador |
|---|:-:|:-:|:-:|
| Ver equipos y estado | Sí | Sí | Sí |
| Ver correo y celular del líder | Sí | Sí | Sí |
| Ver comprobantes; aprobar o rechazar inscripciones | Sí | Sí | No |
| Descargar lista en Excel (permiso aparte) | Sí | Sí | Sí |
| Publicar avisos | Sí | No | Sí |
| Cargar y liberar el reto | Sí | No | Sí |
| Revisar entregas | Sí | No | Sí |
| Cambiar fechas, costo, textos, límites, cuentas y roles; ver la auditoría | Sí | No | No |

### Mejoras incluidas
1. **Aviso de comprobante repetido:** si otro equipo ya subió el mismo archivo o declaró el mismo número, Finanzas ve una alerta.
2. **Motivo obligatorio al rechazar**, con motivos rápidos: monto incorrecto, imagen ilegible, comprobante repetido, otro.
3. **La portada cambia según la fecha:** inscribirse, consultar estado, ver reto, entregar, ver resultados.
4. **Bitácora:** queda registrado quién aprobó, rechazó, liberó o descargó, y cuándo.
5. **Entregas con versiones:** se puede reenviar hasta la hora límite y vale la última.
6. **Correos con reintento:** si falla un envío, la inscripción no se pierde.
7. **Recordatorio** antes del cierre a equipos pendientes o rechazados.
8. **Borrador** guardado en el navegador mientras se llena el formulario. Caduca a las 24 horas y se puede borrar.
9. **Placa del equipo:** su nombre escrito en teclas, con la inicial de cada palabra encendida.
10. **Evaluación del código con SkillProof, opcional y apagada por defecto:** sugiere una nota por criterio y avisa si hay código parecido. Decide el jurado. El detalle está en `docs/INTEGRACION-SKILLPROOF.md`.

### Fuera de esta versión
Pagos con tarjeta, calificación en línea del jurado (la pantalla Entregas dice que se califica aparte; SkillProof solo sugiere una nota), certificados automáticos, chat y app móvil.

---

## 3. Tecnología

Dos aplicaciones en un repositorio: **Next.js solo muestra** y **FastAPI decide**. Toda regla, permiso, archivo, correo y acceso a la base está en el backend.

**Todo corre en el servidor privado, desplegado con Dokploy.** No se usa Supabase, Firebase, Vercel ni otro backend alojado por terceros: base de datos, acceso y archivos son propios. Lo único externo es Cloudflare, por donde entra el tráfico, y el proveedor SMTP que envía los correos. Si se enciende la evaluación del código, se suman GitHub, para leer el último commit público, y SkillProof.

| Parte | Elección | Uso |
|---|---|---|
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS 4 | Portada, formulario, panel del líder y panel de administración |
| Animación | GSAP, `@gsap/react`, ScrollTrigger, Lenis | Solo en la portada |
| 3D | `three`, `@react-three/fiber`, `drei` y `postprocessing` | Solo en la portada, cargado aparte |
| Backend | Python 3.13 y **FastAPI** | API, reglas y permisos |
| Validación | Pydantic 2 | Entrada, salida y configuración |
| Base de datos | PostgreSQL 17, SQLAlchemy 2 y Alembic | Datos y migraciones |
| Acceso | Sesiones propias en base, `pwdlib` con Argon2 | Código por correo para líderes; contraseña para organizadores |
| Archivos | Volumen privado, solo visible para el backend | Comprobantes y presentaciones |
| Excel | XlsxWriter | Lista de equipos |
| Correo | `smtplib` desde un proceso aparte | Envíos con cola y reintentos |
| Servicios externos opcionales | `httpx` | GitHub y SkillProof |
| Cliente de la API | `openapi-typescript` y `openapi-fetch` | Tipos del frontend generados desde FastAPI |
| Pruebas | pytest, Vitest y Playwright | Reglas, API y flujos completos |
| Alojamiento | Docker Compose en Dokploy, con túnel de Cloudflare | Servidor propio (sección 15) |

Versiones publicadas al 23 de diciembre de 2026: `next` 16.5.3, `react` 19.3.1, `gsap` 3.15.1, `@gsap/react` 2.1.2, `fastapi` 0.168.4, `uvicorn` 0.58.0, `pydantic` 2.14.4, `pydantic-settings` 2.16.4, `sqlalchemy` 2.1.10, `alembic` 1.20.1, `psycopg` 3.3.11. Fijar las versiones exactas en `package-lock.json` y `uv.lock`.

### Límites que condicionan el diseño
1. **Subidas.** El backend corta la lectura al pasar 5 MB (comprobante) o 10 MB (presentación). Next corta por defecto en 10 MB lo que reenvía al backend, así que se sube a 12 MB en `next.config.ts`. Cloudflare admite hasta 100 MB por petición.
2. **Respuestas largas.** Cloudflare corta con error 524 si una respuesta tarda más de unos 100 segundos. Los correos salen por cola, nunca dentro de la petición.
3. **Memoria compartida.** El servidor tiene 7,4 GiB, con unos 4,3 GiB disponibles, y aloja otras apps. Cada servicio lleva `mem_limit`.
4. **Una sola instancia del backend.** Los archivos viven en un volumen local, así que no se escala a varias réplicas.

### Instalación
```bash
mkdir hatary-shunko && cd hatary-shunko && git init

npx create-next-app@latest frontend --typescript --tailwind --eslint --app --src-dir --disable-git
cd frontend
npm i gsap @gsap/react lenis openapi-fetch server-only
npm i three@0.187 @react-three/fiber @react-three/drei @react-three/postprocessing postprocessing
npm i -D openapi-typescript vitest @playwright/test
cd ..
npx skills add https://github.com/greensock/gsap-skills

uv init backend --python 3.13 --vcs none
cd backend
uv add fastapi "uvicorn[standard]" pydantic-settings "pydantic[email]" sqlalchemy alembic "psycopg[binary]" "pwdlib[argon2]" python-multipart xlsxwriter httpx
uv add --dev pytest ruff import-linter
```

---

## 4. Arquitectura en capas

```
Navegador
   |
hatary-web (Next.js)      solo presentación
   |  /api/*  por la red interna
hatary-api (FastAPI)      api -> dominio <- infraestructura
   |
hatary-db (PostgreSQL) y volumen de archivos
   |
hatary-tareas             mismo código del backend; envía correos y recordatorios
```

| Capa del backend | Qué contiene | Puede importar |
|---|---|---|
| `dominio` | Reglas, estados, fases, errores, casos de uso y permisos | Nada externo |
| `infraestructura` | SQLAlchemy, archivos, SMTP, Excel, claves | `dominio` |
| `api` | Rutas, esquemas Pydantic, dependencias | `dominio` |

**Pocas capas:** son tres carpetas planas, con un archivo por tema y sin subcarpetas. No se agregan capas ni interfaces "por si acaso".

```
hatary-shunko/
  .env                                 único, no va a Git
  .env.example
  docker-compose.dokploy.yml           producción
  docker-compose.dev.yml               cambios para desarrollo local
  docker-compose.pruebas.yml           entorno desechable para las pruebas de extremo a extremo
  docs/ESPECIFICACION.md
  frontend/
    Dockerfile
    next.config.ts
    src/
      app/
        page.tsx                       portada
        reglas/, uso-de-datos/
        inscripcion/                   formulario
        ingresar/                      código por correo del líder
        equipo/                        estado, avisos, cronograma
        equipo/editar/, equipo/reto/, equipo/entrega/
        admin/ingresar/, admin/clave/  correo, contraseña y cambio de contraseña
        admin/(panel)/equipos/, equipos/[id]/
        admin/(panel)/avisos/, reto/, entregas/, ajustes/, contenido/, cuentas/
      components/landing-cine/         portada: escenas y teclado 3D
      components/teclas.ts, Teclado.tsx  teclado y placa del equipo
      components/*.tsx                 botones, campos y piezas compartidas
      lib/api/                         cliente y tipos generados
  backend/
    Dockerfile
    pyproject.toml, uv.lock, alembic.ini
    migraciones/
    app/
      main.py                          crea FastAPI y une las capas
      ajustes.py                       lee la configuración del entorno
      tareas.py                        proceso de correos y recordatorios
      api/                             publico.py, sesion.py, equipo.py, admin.py, salud.py,
                                       esquemas.py, dependencias.py, errores.py
      dominio/                         equipo.py, pagos.py, entrega.py, evaluacion.py, fases.py,
                                       salud.py, errores.py, puertos.py
      infraestructura/                 base.py, archivos.py, correo.py, excel.py, seguridad.py,
                                       github.py, skillproof.py
    pruebas/
```

**Reglas de código**
- El frontend **no** se conecta a la base, no lee el volumen y no recibe secretos. Lo que valida es para ayudar al usuario; el backend vuelve a validar todo.
- Una ruta de FastAPI hace tres cosas: valida con Pydantic, llama a un caso de uso y traduce el resultado.
- **Cada caso de uso comprueba el permiso.** Ocultar un botón o redirigir en Next no protege nada.
- `import-linter` hace fallar las pruebas si una capa importa lo que no debe.
- El reloj se inyecta. Las reglas usan la hora del servidor, nunca la del navegador.
- La base guarda `timestamptz`; en pantalla se muestra `America/Guayaquil`.
- Los tipos del frontend se regeneran al cambiar la API. No se escriben a mano.
- Las páginas de Next que leen datos en el servidor llaman a `http://hatary-api:8000` y reenvían la cookie. No se guardan en caché.

**Conexión entre ambos.** Next reenvía `/api` al backend por la red interna. Así hay un solo dominio, no hace falta CORS y FastAPI nunca queda expuesto por su cuenta:
```ts
// frontend/next.config.ts
import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  // Next corta en 10 MB lo que reenvía; la presentación de 10 MB necesita algo más
  experimental: { proxyClientMaxBodySize: "12mb" },
  async rewrites() {
    return [{ source: "/api/:path*", destination: "http://hatary-api:8000/api/:path*" }];
  },
};
export default config;
```

---

## 5. Inscripción

Solo el líder inscribe. Formulario de una página con pasos, usable desde el celular.

### Campos

| # | Campo | Regla | Mensaje de error |
|---|---|---|---|
| 1 | Nombre del equipo | 2 a 40 caracteres: letras, números, espacios y `. - _ &`, con al menos una letra; no se repite | Ya hay un equipo con ese nombre. Prueba otro. |
| 2 | Universidad | Se elige de la lista, buscando por nombre o siglas; "Otra universidad" permite escribirla, de 3 a 120 caracteres | Elige tu universidad de la lista. |
| 3 | Semestre | Lista: 1 a 10 | Elige el semestre. |
| 4 | Líder: nombres y apellidos completos | Dos palabras o más de dos letras cada una, sin números, hasta 120 caracteres | Escribe al menos un nombre y un apellido, sin números. |
| 5 | Líder: correo | Correo válido, un equipo por correo. Sugiere la corrección de dominios mal escritos | Revisa el correo: debe ser como nombre@uta.edu.ec. |
| 6 | Líder: número de celular | `09` más 8 dígitos, o `+593 9` más 8 dígitos | Escribe un celular que empiece con 09 y tenga 10 dígitos. |
| 7 | Integrantes 2 a 5: nombres y apellidos completos | Igual que el líder y sin repetir personas; opcionales hasta definir el mínimo | Esta persona ya está en el equipo. |
| 8 | Número de comprobante y fecha del pago | Obligatorios; la fecha no puede ser futura | Escribe el número que aparece en el comprobante. |
| 9 | Comprobante de pago | JPG, PNG o PDF, máximo 5 MB | El archivo pesa más de 5 MB. Sube uno más liviano. |
| 10 | Acepto las reglas y el uso de los datos | Obligatoria, sin marcar por defecto | Debes aceptar para inscribir al equipo. |

**Semestre:** es un solo dato por equipo. Si los integrantes son de semestres distintos, se pone el del líder y la ayuda del campo lo dice.

**Nombre repetido:** se compara sin tildes, mayúsculas ni espacios de más. "Killa Lab" y "killa  láb" son iguales. Se avisa al salir del campo y se vuelve a comprobar al guardar, porque dos equipos pueden enviar a la vez.

**Agregar integrante**
- Empieza con el líder. Cada pulsación agrega una fila con su botón "Quitar".
- Con 5 personas el botón se desactiva y muestra "Llegaste al máximo de 5 personas".
- Al quitar a alguien se renumeran las filas y el botón se reactiva.
- Una fila agregada no puede quedar vacía: se llena o se quita.

**Comprobante**
- Antes de este paso se muestran el costo y los datos para pagar, cada uno con su botón "Copiar".
- Vista previa: miniatura para imágenes; nombre, tamaño y botón para abrir en PDF. Se puede cambiar o quitar.
- El navegador comprueba tipo y tamaño. El servidor los vuelve a comprobar con el contenido, no con la extensión: abre las imágenes, les quita los metadatos y las guarda de nuevo.
- El comprobante no se guarda en el borrador del navegador. Si se recarga la página, se pide de nuevo.

**Resumen:** antes de enviar se muestran todos los datos, el comprobante y un botón "Corregir" por bloque.

### Texto de la casilla obligatoria
> Acepto las [reglas] y el [uso de los datos] de mi equipo. Confirmo que mis compañeros saben que los inscribo y están de acuerdo.

El uso de fotos y los avisos de otros eventos **no van en esta casilla**. Si se quieren pedir, son casillas aparte, opcionales y sin marcar.

### Envío
1. El líder pulsa "Inscribir equipo".
2. Recibe un código de 6 dígitos y lo escribe. Así se comprueba el correo antes de guardar nada.
3. El servidor valida todo y crea el equipo como **Pendiente**, dentro de una transacción del backend.
4. El navegador envía el comprobante a `/api/equipo/comprobante`, con barra de progreso.
5. El backend lo guarda como temporal, comprueba tipo y tamaño, lo mueve a su lugar definitivo y pasa la inscripción a **En revisión**.
6. Se muestra la confirmación con el código `HS-0000` y la placa del equipo. Se envía el correo al líder.

Si falla el paso 4 o 5, el equipo queda **Pendiente** y el líder puede subir el comprobante desde su panel sin llenar todo otra vez.

### Estados

```
Pendiente --sube comprobante--> En revisión --Finanzas aprueba--> Confirmada
                                   ^      |
                                   |      +--Finanzas rechaza con motivo--> Rechazada
                                   +----------sube otro comprobante------------+
```

| Estado | Qué ve el líder | Qué puede hacer |
|---|---|---|
| Pendiente | Falta el comprobante de pago. | Subir comprobante, corregir datos |
| En revisión | Finanzas está revisando tu pago. | Corregir datos |
| Confirmada | Tu equipo está dentro. | Corregir datos; durante el evento, ver el reto y entregar |
| Rechazada | No pudimos aprobar tu pago: *motivo*. | Subir otro comprobante, corregir datos |

- Cualquier otro cambio de estado se rechaza. Solo Admin puede devolver una Confirmada a En revisión, con motivo.
- Los datos se corrigen hasta el cierre, en cualquier estado. El correo del líder no se edita: lo cambia un Admin.
- Propuesta: quien fue rechazado cerca del cierre tiene 24 horas desde el rechazo para subir otro comprobante. *Confirmar.*
- Al retirarse, se borran datos y comprobantes. Si ya había pagado, la devolución la decide la organización. *Definir política.*

---

## 6. Reto y entregas

- El reto se guarda antes como borrador que solo ven Admin y Organizador.
- Se muestra cuando se cumplen **las tres** condiciones: un organizador lo liberó, ya empezó el evento y el equipo está Confirmado.
- Antes de eso el servidor no envía ni título ni contenido. No basta con ocultarlo con CSS, y ninguna URL de sus archivos debe funcionar.
- Se publica a mano o solo, a la hora de inicio. Publicarlo a mano pide confirmación. Todo queda en la bitácora.
- Puede llevar hasta 10 enlaces y 10 archivos de 10 MB, que cumplen las mismas tres condiciones.
- Desde el panel se ve quién falta por entregar y se le puede enviar un recordatorio.

| Entrega | Regla |
|---|---|
| Repositorio | URL `https`, obligatoria |
| Enlace al proyecto | URL `https`, opcional |
| Presentación | PDF de hasta 10 MB o enlace, obligatoria |

- Se acepta si la hora **del servidor** es menor o igual a la hora límite.
- Cada envío crea una versión. Vale la última.
- Admin puede extender la hora límite para todos; queda en la bitácora y se publica un aviso.
- El equipo ve la hora límite, el tiempo restante y la hora exacta de su última entrega.
- **Repositorio de GitHub:** con el parámetro `repositorio_github` en 1, el repositorio debe ser público y de GitHub. Al entregar se comprueba, y al pasar la hora límite se congela el último commit: lo que se suba después no cuenta. Si GitHub no responde, la entrega se acepta igual y se reintenta. Con 0, vale cualquier enlace.
- **SkillProof:** con lo anterior activo, la dirección puesta en `/admin/seguridad` y la clave en `hatary-tareas`, un organizador envía las entregas congeladas desde `/admin/entregas`. Desde ese momento la hora límite no se mueve.

---

## 7. Base de datos

Esquema probado en PostgreSQL. Nada de esto se fija en el código: fechas, costo, textos, roles, permisos y límites están en la base y se cambian desde `/admin`.

El SQL de abajo es la primera migración. La segunda (`0002_roles_parametros_contenido.py`) agrega:

| Tabla | Qué guarda | Dónde se cambia |
|---|---|---|
| `roles`, `permisos`, `roles_permisos` | Qué puede hacer cada rol y si pide un código por correo al entrar. `organizadores.rol` apunta a `roles` | `/admin/cuentas` |
| `parametros` | Duración de códigos y sesiones, intentos, plazos y avisos, cada uno con mínimo y máximo | `/admin/ajustes` |
| `contenido` | Textos públicos. Solo se publican los que tienen `confirmado` | `/admin/contenido` |

La lista de permisos sí es fija, porque cada uno protege un caso de uso concreto. Siempre debe quedar al menos una cuenta activa que pueda gestionar cuentas.

```sql
create type estado_inscripcion as enum ('pendiente','en_revision','confirmada','rechazada');
create type estado_comprobante as enum ('en_revision','aprobado','rechazado');
create type rol_organizador as enum ('admin','finanzas','organizador');

create table evento (
  id smallint primary key default 1 check (id = 1),
  inscripcion_abre timestamptz not null,
  inscripcion_cierra timestamptz not null,
  inicia timestamptz not null,
  entrega_cierra timestamptz not null,
  termina timestamptz not null,
  costo_centavos integer not null check (costo_centavos >= 0),
  max_integrantes smallint not null default 5 check (max_integrantes between 1 and 5),
  min_integrantes smallint not null default 1 check (min_integrantes >= 1),
  check (min_integrantes <= max_integrantes),
  check (inscripcion_abre < inscripcion_cierra and inscripcion_cierra <= inicia
         and inicia < entrega_cierra and entrega_cierra <= termina)
);

create table equipos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^HS-[0-9]{4}$'),
  nombre text not null check (char_length(nombre) between 2 and 40),
  nombre_norm text not null unique,
  universidad text not null,
  semestre smallint not null check (semestre between 1 and 10),
  lider_nombre text not null,
  lider_correo text not null unique check (lider_correo = lower(lider_correo)),
  lider_celular text not null check (lider_celular ~ '^09[0-9]{8}$'),
  estado estado_inscripcion not null default 'pendiente',
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index equipos_estado on equipos (estado, creado_en);

-- El líder es la persona 1 y vive en equipos. Aquí van las personas 2 a 5.
create table integrantes (
  equipo_id uuid not null references equipos on delete cascade,
  orden smallint not null check (orden between 2 and 5),
  nombre text not null,
  primary key (equipo_id, orden)
);

create table aceptaciones (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos on delete cascade,
  tipo text not null check (tipo in ('reglas_y_datos','fotos','otros_eventos')),
  version_texto text not null,
  aceptado_en timestamptz not null default now(),
  retirado_en timestamptz
);

create table comprobantes (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos on delete cascade,
  ruta text not null unique,
  tipo_mime text not null check (tipo_mime in ('image/jpeg','image/png','application/pdf')),
  tamano_bytes integer not null check (tamano_bytes between 1 and 5242880),
  sha256 text not null,
  estado estado_comprobante not null default 'en_revision',
  motivo_rechazo text,
  subido_en timestamptz not null default now(),
  revisado_por uuid,
  revisado_en timestamptz,
  check (estado <> 'rechazado' or char_length(trim(coalesce(motivo_rechazo,''))) >= 5)
);
create unique index comprobante_activo on comprobantes (equipo_id) where estado = 'en_revision';
create index comprobantes_sha on comprobantes (sha256);

create table organizadores (
  id uuid primary key default gen_random_uuid(),
  correo text not null unique check (correo = lower(correo)),
  nombre text not null,
  clave_hash text not null,
  debe_cambiar_clave boolean not null default true,
  rol rol_organizador not null,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table codigos_acceso (
  id uuid primary key default gen_random_uuid(),
  correo text not null,
  codigo_hash text not null,
  intentos smallint not null default 0 check (intentos <= 5),
  vence_en timestamptz not null,
  usado_en timestamptz,
  creado_en timestamptz not null default now()
);
create index codigos_correo on codigos_acceso (correo, creado_en desc);

-- Una sesión es de un organizador o de un líder, nunca de ambos.
create table sesiones (
  token_hash text primary key,
  organizador_id uuid references organizadores on delete cascade,
  lider_correo text,
  vence_en timestamptz not null,
  creado_en timestamptz not null default now(),
  check (num_nonnulls(organizador_id, lider_correo) = 1)
);

create table avisos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  cuerpo text not null,
  solo_confirmados boolean not null default false,
  publicado_en timestamptz,
  autor_id uuid not null references organizadores
);

create table reto (
  id smallint primary key default 1 check (id = 1),
  titulo text not null,
  cuerpo text not null,
  liberado_en timestamptz,
  liberado_por uuid references organizadores
);

create table entregas (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references equipos on delete cascade,
  version integer not null check (version > 0),
  repositorio_url text not null check (repositorio_url like 'https://%'),
  proyecto_url text check (proyecto_url like 'https://%'),
  presentacion_url text check (presentacion_url like 'https://%'),
  presentacion_ruta text,
  entregado_en timestamptz not null default now(),
  revisado_en timestamptz,
  notas text,
  unique (equipo_id, version),
  check (num_nonnulls(presentacion_url, presentacion_ruta) = 1)
);

create table correos (
  id uuid primary key default gen_random_uuid(),
  clave text not null unique,
  para text not null,
  plantilla text not null,
  datos jsonb not null,
  intentos smallint not null default 0,
  proximo_intento timestamptz not null default now(),
  enviado_en timestamptz,
  ultimo_error text
);

create table bitacora (
  id bigint generated always as identity primary key,
  organizador_id uuid,
  equipo_id uuid,
  accion text not null,
  entidad text not null,
  entidad_id text,
  detalle jsonb not null default '{}',
  creado_en timestamptz not null default now()
);
```

- Este SQL es la referencia. En el proyecto se crea con la primera migración de Alembic; `comprobantes.revisado_por` lleva clave foránea a `organizadores`, agregada al final de esa migración.
- El líder se reconoce por su correo verificado: `sesiones.lider_correo` coincide con `equipos.lider_correo`. Si un Admin cambia ese correo, se cierran las sesiones anteriores.
- Los códigos y las sesiones se guardan como hash, nunca en claro.
- **La base no tiene salida pública:** solo el backend la alcanza, por la red interna de Docker.
- `correos.clave` evita duplicados, por ejemplo `confirmada:<comprobante_id>`.
- La bitácora guarda identificadores, no nombres, correos ni celulares.
- El celular se normaliza a `09XXXXXXXX` antes de guardar.
- La migración `0005` agrega permisos separados, el rol protegido, `enlaces_clave`, el número y la fecha del pago, los avisos programados, los archivos del reto, `imagenes` y `contenido_historial`. El detalle está en el archivo de la migración.
- La migración `0006` agrega el commit congelado en `entregas`, las tablas `evaluacion`, `evaluaciones` e `integracion`, los parámetros del grupo «Evaluación del código» y el texto `datos_evaluacion`, sin publicar. `integracion` guarda lo acordado con SkillProof: dirección, rutas, estados, códigos de error y textos de las alertas. Se lee en cada ronda, así que un cambio no necesita otro despliegue.
- La migración `0007` carga la segunda edición: nombre, cuenta para pagar y los textos `edicion`, `campana_titulo` y `campana_texto`. No pisa lo que alguien ya editó en el panel y guarda el valor anterior en `contenido_historial`.

---

## 8. API y casos de uso

FastAPI publica la documentación en `/api/docs` solo en desarrollo.

| Método y ruta | Acceso | Qué hace |
|---|---|---|
| `GET /api/evento` | Público | Fase, fechas, costo, límites de equipo y textos confirmados |
| `GET /api/equipos/nombre-disponible` | Público, con límite | Comprueba el nombre |
| `POST /api/sesion/codigo` | Público, con límite | Envía el código al correo |
| `POST /api/sesion/lider` | Público, con límite | Cambia el código por una sesión |
| `POST /api/sesion/admin` | Público, con límite | Ingreso con correo y contraseña |
| `GET`, `PATCH` y `DELETE /api/sesion` | Con sesión | Quién soy; cambiar mi nombre; salir |
| `POST /api/sesion/recuperar` | Público, con límite | Envía un enlace para crear otra contraseña; responde igual exista o no la cuenta |
| `POST /api/sesion/enlace` y `/clave-nueva` | Público, con límite | Comprueba el enlace de un solo uso; crea la contraseña y abre la sesión |
| `POST /api/equipo` | Líder | Inscribe al equipo |
| `GET`, `PATCH` y `DELETE /api/equipo` | Líder | Ver, corregir o retirar |
| `POST /api/equipo/comprobante` | Líder | Sube o reemplaza el comprobante |
| `GET /api/avisos` | Líder | Avisos publicados |
| `GET /api/reto` y `/api/reto/archivos/{id}` | Líder confirmado | Reto publicado y sus archivos |
| `GET` y `POST /api/equipo/entregas` | Líder confirmado | Ver y enviar entregas |
| `GET /api/admin/equipos` | Organizadores | Lista, filtros y totales |
| `GET /api/admin/equipos/{id}` | Organizadores | Detalle e historial |
| `GET /api/admin/comprobantes/{id}/archivo` | Admin, Finanzas | Muestra el comprobante |
| `POST /api/admin/comprobantes/{id}/aprobar` | Admin, Finanzas | Confirma la inscripción |
| `POST /api/admin/comprobantes/{id}/rechazar` | Admin, Finanzas | Rechaza con motivo |
| `GET /api/admin/equipos.xlsx` | Organizadores | Descarga el Excel |
| `GET`, `POST`, `PATCH` y `DELETE /api/admin/avisos` | Admin, Organizador | Gestiona avisos; `/alcance` dice a cuántos equipos llegan |
| `GET /api/admin/resumen` | Con sesión de organizador | Contadores y tareas según sus permisos |
| `GET /api/admin/auditoria` | Admin | Movimientos, con búsqueda y páginas |
| `GET` y `PUT /api/admin/reto`; `POST`, `GET` y `DELETE /api/admin/reto/archivos` | Admin, Organizador | Prepara el reto y sus archivos |
| `POST /api/admin/reto/liberar` | Admin, Organizador | Libera el reto |
| `GET` y `PATCH /api/admin/entregas` | Admin, Organizador | Revisa entregas; `/resumen` dice quién falta y `/recordar` les escribe |
| `GET /api/admin/entregas/{id}/presentacion` | Admin, Organizador | Abre el PDF |
| `GET` y `POST /api/admin/evaluacion` | Admin, Organizador | Estado de la evaluación con SkillProof; iniciar, reintentar, continuar sin las fallidas o volver a consultar |
| `GET` y `PATCH /api/admin/evento` | Admin | Fechas, costo y límites |
| `GET`, `POST` y `PATCH /api/admin/cuentas` | Admin | Invita, edita y desactiva organizadores; `/{id}/restablecer` envía otro enlace |
| `POST /api/sesion/clave` | Organizadores | Cambia la propia contraseña |
| `PATCH /api/admin/equipos/{id}/correo` | Admin | Cambia el correo del líder y cierra sus sesiones |
| `POST /api/admin/equipos/{id}/reabrir` | Admin | Devuelve una Confirmada a En revisión, con motivo |
| `GET`, `POST`, `PUT` y `DELETE /api/admin/roles` | Admin | Roles y sus permisos |
| `GET` y `PUT /api/admin/contenido` | Admin | Textos por grupo, todo o nada; `/{clave}/historial` da las versiones anteriores |
| `POST /api/admin/imagenes` y `GET /api/imagenes/{id}` | Admin; público | Sube una foto; la muestra en la página |
| `GET` y `PUT /api/admin/parametros` | Admin | Límites y plazos |
| `GET` y `PUT /api/admin/integracion` | Admin | Dirección, rutas y respuestas de SkillProof |
| `GET /api/salud` | Público | Estado de API, base y volumen |

La columna de acceso muestra los roles iniciales. Lo que se comprueba es el permiso, así que un rol nuevo funciona sin tocar el código.

**Errores:** siempre `{"codigo": "nombre_repetido", "mensaje": "Ya hay un equipo con ese nombre. Prueba otro.", "campo": "nombre"}`. Estados: 401 sin sesión, 403 sin permiso, 404 no existe, 409 choque de estado o nombre, 413 archivo grande, 422 dato inválido, 429 demasiados intentos.

### Ejemplo: aprobar un pago
```python
# backend/app/dominio/pagos.py
def aprobar_pago(r: Recursos, quien: Sesion | None, comprobante_id: str) -> None:
    autor = exigir(quien, "revisar_pagos")
    with r.bd as bd:
        equipo = bd.resolver_comprobante(comprobante_id, "aprobado", autor, r.ahora())
        if equipo is None or not bd.cambiar_estado(equipo["id"], "en_revision", "confirmada"):
            raise _ya_revisado()
        evento = bd.evento()
        datos = {"nombre": equipo["nombre"], "inicia": evento.inicia.isoformat() if evento else None}
        bd.encolar(
            f"confirmada:{comprobante_id}:{equipo['veces']}", equipo["lider_correo"], "confirmada", datos
        )
        bd.anotar(autor, "aprobar_pago", "comprobante", comprobante_id, equipo_id=equipo["id"])
```
Pago, inscripción, correo y bitácora se guardan juntos o no se guarda nada.

### Reglas por caso de uso

| Caso de uso | Quién | Reglas principales |
|---|---|---|
| `inscribirEquipo` | Líder con correo verificado | Inscripción abierta, nombre y correo sin usar, tamaño permitido, aceptación marcada |
| `subirComprobante` | Líder | Su propio equipo, Pendiente o Rechazado, con plazo vigente; tipo real y tamaño correctos; pasa a En revisión y encola el correo |
| `corregirEquipo` | Líder | Antes del cierre; mismas validaciones |
| `retirarEquipo` | Líder | Borra datos y archivos |
| `aprobarPago` | Finanzas, Admin | Comprobante todavía en revisión; una sola persona gana si dos pulsan a la vez |
| `rechazarPago` | Finanzas, Admin | Igual, con motivo de 5 caracteres o más |
| `verComprobante` | Finanzas, Admin | El backend lee el archivo tras comprobar el rol, con `Cache-Control: private, no-store`; queda en la bitácora |
| `exportarEquipos` | Organizadores | Excel; queda en la bitácora |
| `publicarAviso` | Admin, Organizador | Correo opcional a los equipos |
| `liberarReto` | Admin, Organizador | No antes del inicio del evento. Programarlo exige el mismo permiso |
| `guardarContenido` | Admin | Un texto público que todavía dice "ejemplo" no se puede confirmar |
| `borrarRol` | Admin | El rol protegido no se borra; si tiene cuentas, hay que decir a qué rol pasan |
| `verReto` | Líder | Las tres condiciones de la sección 6 |
| `entregarProyecto` | Líder | Confirmado, reto liberado y dentro de la hora límite |

**Tareas en segundo plano:** el servicio `hatary-tareas` ejecuta `python -m app.tareas`. Cada minuto revisa la cola de correos, los recordatorios, los avisos programados, el reto automático, los códigos y sesiones vencidos y los archivos temporales de más de 24 horas. Toma los correos con `for update skip locked`, para no enviarlos dos veces. También congela los commits al cierre y, si SkillProof está configurado, envía las entregas y trae los resultados.

Los cambios de estado usan `update ... where estado = 'en_revision'` y comprueban que se modificó una fila.

### Correos al líder
| Momento | Contenido |
|---|---|
| Verificación | Código de 6 dígitos, válido 10 minutos |
| Inscripción recibida | Código HS, resumen, estado En revisión |
| Confirmada | Fecha, lugar, qué llevar |
| Rechazada | Motivo, plazo y enlace para subir otro comprobante |
| Recordatorio | 48 horas antes del cierre, si está Pendiente o Rechazada |
| Reto liberado | Enlace al panel, nunca el contenido del reto |
| Recordatorio de entrega | Hora límite y enlace, a quien no ha entregado |

A los organizadores se les envían la invitación, el enlace para otra contraseña y el código de ingreso.

---

## 9. Panel de administración

- **Cómo se llega:** ninguna página lo enlaza y `/admin` responde 404 hasta que el navegador pasa por la dirección secreta `/<RUTA_PANEL>`, que abre el ingreso y lo recuerda 30 días. Solo oculta el panel: la protección sigue siendo el ingreso y los permisos.
- **Dónde:** `/admin`. Desde aquí el Admin aprueba inscripciones, publica avisos, libera el reto, revisa entregas, cambia fechas y costo, y gestiona cuentas. Cada acción la ejecuta y autoriza el backend.
- **Acceso:** el correo es el usuario, con contraseña de 12 caracteres o más. Las cuentas las crea un Admin; no hay registro público. La persona invitada elige su contraseña desde un enlace de un solo uso, así que nadie más la conoce. Mientras el servidor no haya enviado ningún correo, el panel muestra el enlace para entregarlo a mano. Máximo 5 intentos fallidos en 15 minutos. El segundo factor es un código por correo que se activa por rol en `/admin/roles`: actívalo para Admin y Finanzas cuando el envío de correos esté probado.
- **Dos accesos separados:** el código por correo de los líderes se rechaza si el correo es de un organizador. Si no, se podría entrar al panel sin contraseña.
- **Primera cuenta:** al arrancar, si no hay organizadores, el backend crea un Admin con `ADMIN_CORREO` y `ADMIN_CLAVE_INICIAL`. Debe cambiar la contraseña al entrar; después se borran ambas variables.
- **Sesión:** cookie `HttpOnly`, `Secure` y `SameSite=Lax`, de 8 horas para organizadores y 7 días para líderes. La de organizadores se cierra también por inactividad. Al desactivar una cuenta se cierran sus sesiones.
- **Nadie comparte cuentas:** si no, la bitácora no sirve.
- **Menú:** Resumen; Participantes (Equipos, Pagos por revisar); Evento (Avisos, Reto, Entregas); Sitio web (Contenido, Universidades); Configuración (Fechas y costo, Seguridad, Cuentas, Roles, Auditoría). Cada quien ve lo que su rol permite.
- **Cada pantalla:** título, un botón principal, filtros, lista y páginas. Crear y editar se abre en un panel lateral, y se avisa antes de perder cambios.
- **Contenido:** pestañas por grupo con un solo "Guardar cambios", filas para las listas, fotos que se suben desde ahí, vista previa e historial.
- **Equipos:** cuántos hay por estado, buscador por nombre, código, líder o universidad, y filtro por estado. Los que llevan más tiempo En revisión aparecen primero.
- **Detalle:** datos del equipo, comprobante con zoom o visor de PDF, historial y botones "Aprobar pago" y "Rechazar pago". Alerta si el comprobante está repetido. Al resolver uno, pasa al siguiente.
- **Excel (`.xlsx`):** una fila por equipo con código, nombre, universidad, semestre, líder, correo, celular, integrantes 2 a 5, número de personas, estado y fecha. Celular como texto para no perder el cero, encabezado fijo y filtros. Ninguna celda se interpreta como fórmula.

---

## 10. Datos personales

La [Ley Orgánica de Protección de Datos Personales](https://usgn.espe.edu.ec/wp-content/uploads/2025/06/LEY-ORGANICA-DE-PROTECCION-DE-DATOS-PERSONALES.pdf) pide un consentimiento libre, específico, informado e inequívoco (art. 8), e informar al recoger los datos (art. 12). **El texto final lo debe aprobar la UTA.**

La página `/uso-de-datos` debe decir:
1. Quién es el responsable y cómo contactarlo.
2. Qué se recoge: datos del líder, nombres de integrantes, universidad, semestre, y el comprobante, el número y la fecha del pago.
3. Para qué: inscripción, verificación del pago, comunicación e ingreso.
4. Base legal y cuánto tiempo se guardan.
5. Quién los ve y qué servicios intervienen: el servidor donde se alojan, Cloudflare, por donde pasa el tráfico, y el proveedor de correo. Si se usa SkillProof, también ese servicio: el texto `datos_evaluacion` lo explica y aparece solo cuando se publica.
6. Qué pasa si no se entregan o son incorrectos.
7. Cómo acceder, corregir, eliminar, oponerse, limitar, llevarse los datos y retirar el permiso.
8. Que no hay decisiones automáticas y dónde reclamar.

**Decisiones del diseño**
- De los integrantes 2 a 5 se pide **solo el nombre**. No se piden cédula, fecha de nacimiento ni datos de salud.
- **Punto por resolver:** el líder acepta en nombre de otras personas. La casilla registra su declaración, pero no reemplaza la aceptación de cada una. Propuesta: que cada integrante firme al ingresar al evento. Consultarlo con la UTA.
- **Servidor de un tercero:** los datos se guardarán en un servidor que no es de la UTA. Pedir autorización por escrito del responsable de los datos, con quién administra el servidor y cuándo se borra todo.
- El comprobante puede mostrar un número de cuenta. La ayuda del campo sugiere taparlo si no hace falta.
- Plazos propuestos: comprobantes, 30 días después del evento; demás datos, 6 meses. *Confirmar con Finanzas.*
- Solicitudes de acceso, corrección, eliminación u oposición: máximo 15 días (arts. 13 a 16).
- Se guarda la versión del texto aceptado y la fecha.

---

## 11. Seguridad

- [ ] Los archivos viven en `/datos/archivos`, en un volumen que solo monta el backend, y salen por rutas que comprueban el permiso.
- [ ] Se sirven con `nosniff`, tipo fijado por el servidor y CSP `sandbox`.
- [ ] El nombre del archivo lo genera el servidor: `<equipo_id>/<uuid>`. Nunca se usa el nombre original.
- [ ] Un líder no puede abrir datos de otro equipo aunque cambie el identificador en la URL.
- [ ] Un Organizador recibe 403 al pedir un comprobante.
- [ ] El contenedor de Next no recibe la contraseña de la base, las claves SMTP ni el volumen de archivos.
- [ ] `hatary-api` y `hatary-db` no están en `dokploy-network`: solo se llega a ellos por la red interna.
- [ ] Las peticiones que cambian datos exigen un `Origin` igual a `SITE_URL`. Si `SITE_URL` es local, `localhost` y `127.0.0.1` cuentan como el mismo sitio.
- [ ] Límite de intentos por IP y correo en códigos, inscripción e ingreso. La IP real se toma de `CF-Connecting-IP`, válida porque todo entra por el túnel.
- [ ] Los errores de ingreso no revelan si un correo existe.
- [ ] Cabeceras CSP, HSTS, `nosniff` y `frame-ancestors 'none'`. La CSP usa un nonce por visita (`frontend/src/proxy.ts`), así que ninguna página se genera al compilar.
- [ ] Los enlaces para crear contraseña van firmados, sirven una vez, vencen y viajan después de `#`, para que no queden en registros.
- [ ] Cloudflare no guarda en caché `/equipo`, `/admin` ni `/api`.
- [ ] Ningún servicio usa `ports:` en el compose.
- [ ] Sin datos personales en registros, analítica ni URLs.
- [ ] A SkillProof solo van el código HS, el repositorio público y el commit. Su clave vive solo en `hatary-tareas` y no aparece en la base, registros, errores ni URL.
- [ ] La dirección de SkillProof solo admite `https://` y un dominio, y cambiarla pide el permiso `seguridad`: decide a dónde viaja la clave.
- [ ] Copia de la base cada día desde que abren inscripciones, y una restauración probada.

### Un solo `.env`

Hay **un único archivo, en la raíz del repositorio**. No se crean `.env` dentro de `frontend/` ni de `backend/`. En producción es el que se escribe en el panel de Dokploy. Compose lo lee y entrega a cada servicio solo lo que necesita.

```bash
# .env.example: se copia como .env; los valores reales nunca van a Git
ENTORNO=produccion        # desarrollo en tu computadora
SITE_URL=https://hackaton.dannydevec.me   # http://localhost:3000 en desarrollo
POSTGRES_PASSWORD=        # openssl rand -hex 24
CLAVE_SECRETA=            # openssl rand -hex 32
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
CORREO_REMITENTE=
ADMIN_CORREO=             # solo para el primer arranque
ADMIN_CLAVE_INICIAL=      # solo para el primer arranque
SKILLPROOF_CLAVE=         # opcional; solo la recibe hatary-tareas. La dirección va en /admin/seguridad
GITHUB_TOKEN=             # opcional, sin permisos; sin él, 60 consultas por hora
```

- La contraseña de la base va en hexadecimal porque forma parte de una URL y otros símbolos la romperían.
- Con `ENTORNO=desarrollo` la cookie no exige HTTPS y se muestra `/api/docs`. En producción, ambas cosas al revés.
- `CLAVE_SECRETA` firma los hash de códigos de acceso. Cambiarla invalida los pendientes.
- El backend lee todo en `app/ajustes.py` con `pydantic-settings`. Si falta una variable, no arranca y dice cuál es.
- El frontend no usa variables con secretos. Nada sensible puede llevar el prefijo `NEXT_PUBLIC_`.

---

## 12. Identidad visual

Es la de la segunda edición: un teclado con teclas de colores, un color por mensaje y titulares condensados con el cursor amarillo del logo. La guía original está en la carpeta de marketing (`docs/assets/`, fuera de Git).

| Variable | Color | Uso |
|---|---|---|
| `--noche` | `#220b45` | Fondo |
| `--marino` | `#2f1160` | Teclas, bandas y encabezado del panel |
| `--indigo` | `#5a1e9e` | Resplandor, rótulos, bandas de costo y sede |
| `--brillo` | `#b794ff` | Contornos y bordes de campos |
| `--ambar` | `#ffbe2e` | Solo acentos: botón principal, cursor, teclas encendidas y cifras |
| `--claro` | `#fff4e3` | Texto |
| `--fucsia` | `#c20f66` | "Volvemos a compilar" |
| `--naranja` | `#c93a0c` | El reto ("Cómo funciona") |
| `--turquesa` | `#00696f` | Los premios |
| `--alerta` / `--exito` | `#ff9494` / `#5fe0a8` | Solo errores y estados |

- **Letra:** Archivo, variable en peso y ancho, en un solo archivo local con `next/font`. Titulares en 900 y muy angosta; el logo del evento, en 900 y ancha; el texto, normal. Los titulares no van en mayúsculas.
- **Nombre del evento:** se escribe con letra, no con imagen, para que siga lo que diga el panel (`components/Nombre.tsx`). Va en dos líneas y el número final, si lo hay, en amarillo y con cursor.
- **Etiqueta:** el rótulo pequeño de cada sección usa una tecla del color de su escena (`.etiqueta`, variable `--tono`).
- **Teclado:** la distribución está en `components/teclas.ts` y el dibujo en `components/Teclado.tsx` (SVG) y `components/landing-cine/Teclado3D.tsx`. Son propios; no usar fotos genéricas de teclados. El color de cada tecla encendida está en `COLOR_TECLA`.
- **Logos:** el de la FISEI va arriba a la izquierda, en una sola tinta crema, como en los afiches. Los demás, en archivos originales, sin redibujar ni recolorear.
- **Videos:** `public/marca/bucle.mp4` (fondo sin sonido) y `reel.mp4` (con sonido), con su imagen fija en `.webp`.
- **Estados:** siempre con texto, no solo con color.

---

## 13. Portada con GSAP

Las skills instaladas traen estas guías. El agente debe leerlas antes de animar:

| Skill | Para qué se usa aquí |
|---|---|
| `gsap-react` | `useGSAP`, alcance y limpieza en Next |
| `gsap-timeline` | Escritura en el teclado |
| `gsap-scrolltrigger` | Animaciones ligadas al scroll |
| `gsap-performance` | Rendimiento en celulares |
| `gsap-core`, `gsap-utils`, `gsap-plugins`, `gsap-frameworks` | Consulta puntual |

### Secciones y movimiento

El teclado es un objeto 3D procedural, el mismo de principio a fin. Todo avanza y retrocede con el scroll.

| # | Sección | Alto | Movimiento |
|---|---|---|---|
| 1 | Inicio | 150vh | Al cargar, el teclado escribe el nombre (2,8 s) y queda flotando. Al bajar, la cámara se eleva |
| 2 | Segunda edición | 210vh, los primeros 30 sobre el inicio | El video en bucle entra recortado como una tecla y crece hasta llenar la pantalla. Un botón abre el reel con sonido. Desaparece si se oculta `campana_titulo` |
| 3 | Cómo funciona | 250vh | Vista cenital: escribe EQUIPO, RETO y ENTREGA; una tecla por integrante sale y se agrupa. La luz pasa a naranja |
| 4 | Costo e inscripción | 150vh | El costo llena la pantalla y los pasos se unen con una línea |
| 5 | Placa del equipo | 120vh | Las teclas forman el nombre que se escribe. No se guarda |
| 6 | Agenda | 100vh + 50vh por hito extra | La cámara recorre los hitos, de amanecer a noche |
| 7 | Reglas y evaluación | Según el texto + 130vh | Plano técnico con cotas; luego, columnas de teclas según el peso |
| 8 | Premios | 150vh | Luz turquesa y podio con un color por puesto: el primer lugar se revela al final |
| 9 | Jurado, auspiciantes, categorías, fotos | Natural | Ninguno. Solo si hay datos |
| 10 | Sede, cómo llegar y contacto | 140vh | El mapa real ocupa toda la pantalla y el panel va encima (en celular, debajo del panel, 380 px). El marcador cae una vez |
| 11 | Preguntas | Natural | Teclado desenfocado al fondo |
| 12 | Cierre | 100vh | La cámara llega a "entrar", que se hunde al pasar por el botón |

Una sección sin datos confirmados no aparece y la película se ajusta sola.

### Reglas
- Un foco de atención a la vez. Todo el código está en `components/landing-cine/`, en una carpeta plana.
- `direccion.ts` tiene una sola línea de tiempo para cámara, teclado y luz de toda la página: así dos escenas nunca escriben el mismo valor. Los textos de cada sección se animan en su propio componente.
- GSAP escribe en `estado.ts` y el lienzo lo lee en cada fotograma. Nada de `setState` por fotograma.
- `distribuciones.ts` dice dónde va cada tecla en cada escena. Son funciones puras, con pruebas.
- Registrar plugins una vez, en `landing-cine/movimiento.ts`. Componentes animados con `"use client"`.
- `useGSAP` con `scope`, y `contextSafe` para eventos de clic.
- Animar solo `transform` y `opacity`, por filas o grupos del SVG, no célula por célula.
- ScrollTrigger en la línea de tiempo principal, nunca en animaciones hijas. No combinar `scrub` con `toggleActions`.
- Crear los ScrollTrigger en el orden de la página y llamar `ScrollTrigger.refresh()` cuando carguen fuentes y fotos.
- Fijar escenas desde 768 px de ancho y 600 px de alto, con `position: sticky` y no con el pin de GSAP. En celular, el 3D va simplificado y sin fijar.
- Sin tarjeta gráfica, sin WebGL o con ahorro de datos, queda el teclado SVG con entradas sencillas.
- Si caen los fotogramas, primero se quita el postprocesado y después baja la resolución.
- `three` se queda en 0.187 mientras `postprocessing` no admita 0.188.
- Con `prefers-reduced-motion`, todo quieto y completo, usando `gsap.matchMedia()`.
- El contenido debe leerse aunque falle el JavaScript. El scroll se suaviza con Lenis solo en la portada. Sin `markers` en producción.
- GSAP se carga solo en la portada, no en el formulario ni en los paneles.

### Mapa de la sede
- MapLibre con el estilo Positron de OpenFreeMap, sin clave. Se descarga solo al acercarse a la sección.
- Los datos están en `/admin/contenido`: `direccion`, `ubicacion` (latitud, longitud) y `foto_sede`. El horario sale de las fechas del evento. Sin `ubicacion` confirmada, detrás del panel queda el dibujo de teclas en 3D.
- `cartografia.ts` decide qué color de `globals.css` lleva cada capa. Una capa que no esté en su lista no se dibuja.
- Las letras del mapa son Poppins en formato PBF, en `public/mapa/` (rangos 0-255, 256-511 y 8192-8447, hechos con `fontnik`). Otros caracteres se piden a OpenFreeMap en Noto Sans.
- `next.config.ts` permite la conexión a `tiles.openfreemap.org` y a ningún otro sitio.
- La ruta en Google Maps se abre desde la tarjeta del marcador. Si el mapa falla, el botón aparece en el panel.
- Mientras el mapa o el video cubren la pantalla (`data-cubre`), el 3D no se dibuja y el teclado cambia de escena sin que se vea.
- La atribución debe quedar siempre visible.

`docs/PORTADA-3D.md` es la propuesta anterior y se conserva como referencia.

---

## 14. Plan de construcción

Fechas propuestas, contando hacia atrás desde el evento.

### Fase 0. Base (28 al 30 de diciembre)
Frontend y backend, capas, primera migración, `.env` único y pruebas en marcha.
- [ ] Todo arranca con un solo comando y un solo `.env`.
- [ ] Ambos compilan y pasan lint y pruebas. Importar infraestructura desde dominio da error.
- [ ] `/api/salud` responde a través de Next.
- [ ] Una página de prueba responde en `https://hackaton.dannydevec.me` desde datos móviles.
- [ ] La base y los archivos sobreviven a un nuevo despliegue.
- [ ] Llega un correo de prueba a una cuenta externa.

### Fase 1. Inscripción (31 de diciembre al 8 de enero)
- [ ] Un líder inscribe a un equipo de 5 desde un celular y recibe el correo.
- [ ] No se puede agregar una sexta persona, ni por la interfaz ni llamando al servidor.
- [ ] Dos envíos simultáneos con el mismo nombre: solo uno se guarda.
- [ ] Se rechazan un archivo de 5.1 MB y un `.exe` renombrado a `.jpg`.
- [ ] Si se corta la subida, el equipo queda Pendiente y se puede continuar.

### Fase 2. Panel y pagos (9 al 14 de enero)
- [ ] Un Admin entra a `/admin`, aprueba una inscripción y rechaza otra con motivo. Finanzas también puede. El líder recibe ambos correos.
- [ ] Llamar directamente a la API sin sesión da 401, y con el rol equivocado, 403.
- [ ] Dos personas revisan el mismo comprobante a la vez: solo una lo logra.
- [ ] Un rechazado sube otro comprobante y vuelve a En revisión.
- [ ] El rol Organizador no puede ver comprobantes.
- [ ] El Excel abre bien, con tildes y celulares con cero inicial.

### Fase 3. Portada (14 al 17 de enero)
- [ ] Contenido confirmado cargado y secciones vacías ocultas.
- [ ] Funciona a 360, 768, 1280 y 1920 px, y con movimiento reducido.
- [ ] En celular: LCP menor a 2.5 s, CLS menor a 0.1 e INP menor a 200 ms.

### Apertura de inscripciones: lunes 18 de enero

### Fase 4. Avisos, reto y entregas (18 al 24 de enero)
- [ ] Antes de la liberación, el reto no aparece en ninguna respuesta del servidor.
- [ ] Una entrega un segundo tarde se rechaza, aunque el reloj del navegador esté atrasado.
- [ ] Un equipo no confirmado no ve el reto ni entrega.

### Fase 5. Ensayo (25 al 29 de enero)
- [ ] Simulacro completo con 3 equipos y el equipo de Finanzas.
- [ ] 100 personas abren el reto a la vez, a través de Cloudflare, sin errores y sin afectar a las otras apps del servidor.
- [ ] Copia de base y archivos restaurada en otro equipo.
- [ ] Vuelta a un despliegue anterior ensayada.
- [ ] Desde el lunes 1 de febrero solo se corrigen errores graves.

### Fase 6. Evaluación con SkillProof (opcional)
El código de este lado está hecho y apagado. Para encenderlo faltan las rutas de SkillProof (parte A de `docs/INTEGRACION-SKILLPROOF.md`), la dirección, la clave, y el texto `datos_evaluacion` aprobado por la UTA.
- [ ] Sin las variables, `/admin/entregas` funciona como antes.
- [ ] Un ensayo completo con repositorios de prueba: entregar, congelar, enviar y ver los resultados.

### Pruebas mínimas
- **Unitarias:** normalizar nombre y celular, tamaño de equipo, cambios de estado, fases por fecha y límite de entrega exacto.
- **API (pytest con PostgreSQL real):** permisos de cada ruta por rol, choques de nombre y revisión simultánea.
- **De punta a punta:** inscribir, rechazar, subir otra vez, confirmar, ver reto y entregar.
- **Accesibilidad:** teclado completo, foco en el primer error, contraste AA y lector de pantalla en el formulario.

---

## 15. Despliegue en Dokploy

Datos del servidor verificados el 23 de diciembre de 2026 (Dokploy v0.31.13, Traefik 3.7.19, 4 CPU, 51 GB libres). La dirección de acceso y el identificador del túnel se quedan en el documento privado del servidor, no en este repositorio.

### Recorrido del tráfico
```
Internet --HTTPS--> Cloudflare --túnel--> cloudflared-apps --> dokploy-traefik:80 --> hatary-web:3000
                                                                                        |  red interna
                                                              hatary-db:5432 <-- hatary-api:8000
```
Cloudflare pone el HTTPS. En Dokploy el certificado queda **desactivado** y ningún contenedor publica puertos. El único servicio público es Next, que reenvía `/api` a FastAPI.

### Requisitos del proyecto

| Dato | Valor |
|---|---|
| Repositorio | **Uno propio.** No compartir repositorio ni rama con Cuadre: cada push despliega solo |
| Rama conectada | `main` |
| Servicio público | `hatary-web`, puerto interno 3000 |
| Backend | `hatary-api`, puerto interno 8000, sin dominio propio |
| Tareas | `hatary-tareas`, misma imagen del backend |
| Base de datos | `hatary-db`, contenedor y volumen propios |
| Redis | No hace falta |
| Archivos | Volumen `hatary_archivos` |
| Memoria máxima | 1,8 GiB en total |

Los servicios llevan el prefijo `hatary-` porque `dokploy-network` es compartida: un nombre genérico como `web` o `db` puede chocar con el de otra app.

### `docker-compose.dokploy.yml`
```yaml
x-backend: &backend
  build: ./backend
  restart: unless-stopped
  environment: &entorno-backend
    ENTORNO: ${ENTORNO:-produccion}
    SITE_URL: ${SITE_URL:?}
    CLAVE_SECRETA: ${CLAVE_SECRETA:?}
    DATABASE_URL: postgresql+psycopg://hatary:${POSTGRES_PASSWORD:?}@hatary-db:5432/hatary
    RUTA_ARCHIVOS: /datos/archivos
    SMTP_HOST: ${SMTP_HOST:?}
    SMTP_PORT: ${SMTP_PORT:-587}
    SMTP_USER: ${SMTP_USER:?}
    SMTP_PASS: ${SMTP_PASS:?}
    CORREO_REMITENTE: ${CORREO_REMITENTE:?}
    GITHUB_TOKEN: ${GITHUB_TOKEN:-}
    TZ: America/Guayaquil
  volumes:
    - hatary_archivos:/datos/archivos

services:
  hatary-web:
    build: ./frontend
    restart: unless-stopped
    environment:
      SITE_URL: ${SITE_URL:?}
      RUTA_PANEL: ${RUTA_PANEL:?}
      TZ: America/Guayaquil
    depends_on:
      hatary-api:
        condition: service_healthy
    mem_limit: 512m
    networks:
      default: null
      dokploy-network: null

  hatary-api:
    <<: *backend
    environment:
      <<: *entorno-backend
      ADMIN_CORREO: ${ADMIN_CORREO:-}
      ADMIN_CLAVE_INICIAL: ${ADMIN_CLAVE_INICIAL:-}
    depends_on:
      hatary-db:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/api/salud', timeout=4)"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 40s
    mem_limit: 512m

  hatary-tareas:
    <<: *backend
    command: ["python", "-m", "app.tareas"]
    environment:
      <<: *entorno-backend
      SKILLPROOF_CLAVE: ${SKILLPROOF_CLAVE:-}
    depends_on:
      hatary-api:
        condition: service_healthy
    mem_limit: 192m

  hatary-db:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: hatary
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?}
      POSTGRES_DB: hatary
    volumes:
      - hatary_db:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U hatary -d hatary"]
      interval: 10s
      timeout: 5s
      retries: 5
    mem_limit: 512m

  hatary-respaldo:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      PGHOST: hatary-db
      PGUSER: hatary
      PGPASSWORD: ${POSTGRES_PASSWORD:?}
      PGDATABASE: hatary
    volumes:
      - hatary_archivos:/archivos:ro
      - hatary_respaldos:/respaldos
    depends_on:
      hatary-db:
        condition: service_healthy
    entrypoint: ["/bin/sh", "-c"]
    command:
      - |
        while true; do
          f=$$(date +%Y%m%d-%H%M)
          if pg_dump -Fc -f /respaldos/tmp.dump && tar -czf /respaldos/tmp.tgz -C /archivos .; then
            mv /respaldos/tmp.dump /respaldos/base-$$f.dump
            mv /respaldos/tmp.tgz /respaldos/archivos-$$f.tgz
            find /respaldos -type f -mtime +14 -delete
            echo "respaldo $$f listo"
          else
            echo "ERROR: fallo el respaldo $$f" >&2
          fi
          sleep 43200
        done
    mem_limit: 128m

volumes:
  hatary_db:
  hatary_archivos:
  hatary_respaldos:

networks:
  default: {}
  dokploy-network:
    external: true
```

### `docker-compose.dev.yml`
Para trabajar en tu computadora con recarga automática y el mismo `.env`:
```yaml
services:
  hatary-web:
    build:
      context: ./frontend
      target: deps
    command: ["npm", "run", "dev"]
    volumes:
      - ./frontend:/app
      - /app/node_modules
    ports:
      - "127.0.0.1:3000:3000"
    mem_limit: 2g

  hatary-api:
    command: ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"]
    volumes:
      - ./backend/app:/app/app
      - ./backend/migraciones:/app/migraciones

  hatary-respaldo:
    profiles: ["respaldo"]

networks:
  dokploy-network:
    external: false
```
```bash
cp .env.example .env     # y completar los valores
docker compose -f docker-compose.dokploy.yml -f docker-compose.dev.yml up --build
```
Los `ports:` solo existen en este archivo de desarrollo.

### `frontend/Dockerfile`
```dockerfile
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
```

### `backend/Dockerfile`
```dockerfile
FROM python:3.13-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PATH="/app/.venv/bin:$PATH"
RUN pip install --no-cache-dir uv==0.14.0
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY alembic.ini ./
COPY migraciones ./migraciones
COPY app ./app
RUN useradd --uid 1000 --create-home hatary && mkdir -p /datos/archivos && chown -R hatary:hatary /datos
USER hatary
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
```
- Un `.dockerignore` en cada carpeta con `node_modules`, `.next`, `.venv`, `__pycache__`, `.git` y `.env*`.
- La compilación no necesita base de datos, backend ni secretos. Las páginas con datos se generan en cada petición.
- Las migraciones corren al arrancar el backend. Si fallan, no atiende tráfico y Next no arranca.
- Durante el evento, las migraciones solo agregan. Volver a un despliegue anterior no deshace cambios de la base.

### Pasos
1. **DNS en Cloudflare.** No hay comodín, así que `hackaton` necesita su registro. Crear un `CNAME` con proxy activado hacia el mismo destino que usa `vestidor`. La otra vía es agregarlo como *Public Hostname* en el túnel de las apps.
2. **Túnel.** Mirar qué servicio tiene configurado `vestidor` en Zero Trust y usar el mismo para `hackaton`. Debe apuntar a Traefik. *Este destino no está verificado.*
3. **Proyecto en Dokploy.** Nuevo, tipo Compose, conectado a su repositorio y a `main`, con ruta `docker-compose.dokploy.yml`.
4. **Variables.** Cargar las de la sección 11 en el panel. Nunca en Git ni en un chat; si alguna se filtra, se cambia.
5. **Dominio.** Servicio `hatary-web`, host `hackaton.dannydevec.me`, puerto 3000, HTTPS desactivado. No crear dominio para `hatary-api`.
6. **Desplegar** y revisar los registros de compilación y del contenedor.
7. **Comprobar** que Traefik tomó bien la configuración: entrypoint `web`, la regla con el subdominio y el puerto 3000.
   ```bash
   docker inspect <contenedor-hatary-web> --format '{{range $k,$v := .Config.Labels}}{{println $k "=" $v}}{{end}}' | grep '^traefik\.'
   ```
8. **Probar con datos móviles:** la página, `/api/salud`, un código por correo y una subida de 5 MB.
9. **Memoria:** revisar `free -h` después del primer despliegue.
10. **Cerrar:** entrar a `/admin`, cambiar la contraseña y borrar `ADMIN_CORREO` y `ADMIN_CLAVE_INICIAL`.

### Precauciones
- **Compilar consume memoria del servidor.** No desplegar mientras Cuadre procesa trabajos pesados: su proceso puede usar hasta 5 GB. Si la compilación falla por memoria, construir la imagen en GitHub Actions y que Dokploy solo la descargue.
- **Volúmenes:** no reutilizar los de otras apps ni borrar ninguno sin copia.
- **Copias fuera del servidor:** `hatary-respaldo` guarda dos al día durante 14 días, pero en el mismo disco. Copiarlas a diario a otro lugar, cifradas. Al borrar los datos del evento, borrar también las copias.
- **Protecciones de Cloudflare:** *Bot Fight Mode* puede bloquear clientes que no son navegadores. Los líderes usan navegador, así que se deja activo; revisar si el monitor de disponibilidad queda bloqueado.
- **Deshacer:** volver al despliegue anterior desde Dokploy. Para retirar la página, quitar el dominio, no el volumen.

### Durante el evento
- Desactivar el despliegue automático desde el lunes 1 de febrero.
- Acordar con quien administra el servidor que Cuadre y las otras apps no se desplieguen ni ejecuten trabajos pesados el 4 y 5 de febrero.
- Confirmar que el servidor tiene energía e internet de respaldo.
- Vigilar `/api/salud` desde fuera cada minuto, con alerta a la persona de soporte.

---

## 16. Publicación y soporte

**Antes de abrir inscripciones:** pasos de la sección 15 completos, SMTP probado, textos legales aprobados, una copia restaurada y pruebas hechas en local con otra base, nunca con la real.

| Momento | Soporte |
|---|---|
| Inscripciones abiertas | Revisar una vez al día correos fallidos y equipos Pendientes. Meta: revisar pagos en 24 horas hábiles |
| Cierre | Dos personas disponibles la última tarde |
| Días del evento | Una persona técnica en la sede y otra de respaldo, desde una hora antes de liberar el reto |
| Después | Exportar resultados, borrar datos en el plazo prometido y dejar constancia |

**Plan B**
- Si falla la app: volver al despliegue anterior.
- Si cae el servidor o su internet: levantar el mismo compose en otro equipo con la última copia y mover el subdominio. Ensayarlo en la Fase 5.
- Si cae la página al liberar el reto: PDF impreso y proyección en el auditorio.
- Si cae a la hora de entrega: un correo de respaldo; vale la hora de recepción.
- Si no llegan correos: Admin puede ver el estado y llamar al líder.

---

## 17. Decisiones pendientes

Bloquean la **Fase 1**
1. Año y horario exactos, y fecha de cierre.
2. Costo, cuenta bancaria, titular y formas de pago.
3. ¿Hay categorías con precio distinto, como en la edición anterior? Si las hay, se agrega un campo al formulario.
4. Mínimo de integrantes. ¿Se puede competir solo?
5. Autorización escrita para guardar los datos en el servidor de `dannydevec.me`, y quién lo administra durante el evento.
6. Cuenta de correo que enviará los mensajes.
7. Responsable legal de los datos y plazos para borrarlos.

Bloquean la **Fase 3**
8. Reglas, criterios con porcentaje, premios, jurado y auspiciantes.
9. Contactos vigentes y logos originales.
10. Fotos de la edición anterior con autorización.
11. Revisión del nombre y su traducción por una persona que hable kichwa.

---

## 18. Instrucciones para el agente

Copia esto en `AGENTS.md`:

```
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
```

Primer mensaje sugerido:

> Lee `docs/ESPECIFICACION.md`. Construye solo la Fase 0. Antes de empezar, dime qué decisiones de la sección 17 te bloquean y qué vas a asumir.
