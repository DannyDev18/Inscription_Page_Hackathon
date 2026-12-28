# Portada cinematográfica en 3D: prompt adaptado a Hatari Shunku Innovation 2

> **Propuesta anterior, reemplazada.** La portada construida sigue otro guion, descrito en la sección 13 de `ESPECIFICACION.md`. Este texto queda como referencia.

Actúa como creative developer senior en WebGL y motion. Convierte la portada (`frontend/src/app/page.tsx`) en un recorrido de una sola página donde **un teclado mecánico iluminado en 3D** es el protagonista y todo avanza y retrocede con el scroll. El objetivo de la página no cambia: **que un equipo se inscriba**.

Lee antes `AGENTS.md` y las secciones 5, 12 y 13 de `docs/ESPECIFICACION.md`, y las skills `gsap-react`, `gsap-timeline`, `gsap-scrolltrigger` y `gsap-performance`.

## Datos

- **Marca:** Hatari Shunku Innovation 2, de la Célula Académica FISEI (Universidad Técnica de Ambato).
- **Protagonista:** teclado mecánico de cinco filas en español, carcasa azul noche, teclas de plástico mate con canto índigo y luz ámbar. Es el del banner publicitario.
- **Modelo 3D:** no hay. Se modela con geometría procedural a partir de `TECLAS` en `frontend/src/components/teclas.ts`, la misma distribución que usa el teclado SVG.
- **Imágenes:** no hay fotos todavía. Las de la edición anterior van en `frontend/public/fotos/` y se publican con el texto `fotos` de `/admin/contenido`.
- **Tono:** directo y técnico, en español, con frases cortas.

**De dónde sale el contenido.** Fechas, costo, tamaño de equipo y textos llegan de `leerEvento()`. No escribas en el código ni fechas, ni precios, ni premios, ni nombres. No inventes métricas, patrocinadores ni testimonios. Lo que no está confirmado **no se muestra**: la escena se acorta o se omite, sin carteles de "pendiente". No copies marca, textos ni archivos de otros sitios.

## Tecnología

Ya están: Next.js 16, React 19, TypeScript, Tailwind 4, `gsap`, `@gsap/react`. Se agregan `three`, `@types/three`, `@react-three/fiber`, `@react-three/drei` y `lenis`.

- El 3D se carga con `next/dynamic` y solo en la portada. El formulario y los paneles no descargan `three`.
- La CSP solo permite archivos propios y no se relaja. Por eso no se usan los `preset` de `<Environment>` ni el `<Text>` de drei con su fuente por defecto, que descargan de otros dominios, ni decodificadores WASM. La luz de estudio se arma con `<Lightformer>`.
- Carpeta plana: todo en `frontend/src/components/landing/`.

## Arquitectura del scroll

- Un único `<Canvas>` fijo a pantalla completa detrás del HTML, con `aria-hidden`. El teclado es **el mismo objeto** en toda la página y nunca se desmonta.
- Cada escena es una `<section>` alta con contenido fijado y una línea de tiempo con `scrub: 1`. Al subir, todo se revierte exactamente.
- Las líneas de tiempo escriben en un objeto mutable (`estado.ts`) y `useFrame` lo lee con amortiguación. Nada de `setState` por fotograma.
- Las teclas son un `InstancedMesh`. Cada una tiene hundimiento y luz propios, y así el teclado puede escribir palabras en cualquier escena.
- Lenis se sincroniza con `gsap.ticker` y `ScrollTrigger.update`. Solo con mouse o trackpad; en táctil se usa el scroll del sistema.

## Estilo

El del banner, ya definido en `frontend/src/app/globals.css`:

| Variable | Color | Uso |
|---|---|---|
| `--noche` | `#070b23` | Fondo |
| `--marino` | `#0e1644` | Teclas y bandas |
| `--indigo` | `#2832ae` | Resplandor que entra desde el borde y cantos |
| `--brillo` | `#7c89ff` | Contornos, cotas y luz de borde |
| `--ambar` | `#fab13e` | Teclas encendidas, etiquetas y botón principal |
| `--claro` | `#fcfbf7` | Texto y el fondo luminoso de la escena 7 |

- Anton en titulares, Nothing You Could Do solo para "Innovation" y Poppins en el resto. Los títulos de sección usan `.etiqueta`.
- Fijos en pantalla: nombre arriba a la izquierda; menú con la sección activa y **botón de inscripción siempre visible** arriba a la derecha; barra de progreso vertical a la derecha; "Sigue bajando" abajo al centro, solo en la escena 1. Cambian de claro a oscuro según el fondo.

## Escenas

El prompt original tenía 14. Aquí son 9, porque esta página informa e inscribe: con 14 habría que recorrer más de 30 pantallas, y varias no tendrían contenido real.

1. **Inicio.** Teclado grande, tumbado en diagonal como en el banner. Escribe HATARY SHUNKO tecla por tecla y aparece "Innovation" a mano. Fecha, lugar y botón según la fase. Con el scroll, el teclado rota y se aleja mientras los textos salen.
2. **Qué es.** Entra el resplandor índigo desde la izquierda. El teclado sube de frente sobre un pedestal de luz. Texto `significado` y `participantes`, si están confirmados.
3. **Tu equipo.** El teclado se encoge y gira de perfil. Se dibujan un marco punteado, un círculo y marcas de medida en SVG (`stroke-dashoffset`). Se levantan tantas teclas como personas admite un equipo, según `max_integrantes`.
4. **La edición anterior.** *Solo si hay tres fotos confirmadas o más.* El marco punteado se vuelve una ventana central y las fotos pasan en horizontal: apagadas a los lados, a todo color en el centro. La última se expande hasta llenar la pantalla y devuelve al teclado sobre una mesa.
5. **El reto.** Todo se funde a oscuro y el teclado pasa a líneas y puntos ámbar, como un plano. Las cotas son las fechas reales: inicio, hora límite y fin. Dato grande abajo a la izquierda: las horas para construir, calculadas entre `inicia` y `entrega_cierra`. El texto se ilumina palabra por palabra. Nunca muestra ni insinúa el contenido del reto.
6. **Inscripción.** La cámara queda encima de una mesa de trabajo con cuaderno, cable y lápiz. El teclado escribe una palabra por paso: EQUIPO, PAGO, DATOS. Aparecen el costo y las formas de pago. Al final, la cámara baja casi a ras y se acerca a la tecla Entrar, con poca profundidad de campo, hasta que se hunde.
7. **Evaluación y premios.** Al hundirse Entrar, el teclado se descompone en gránulos (`Points` con shader y `uProgress` de 0 a 1). La pantalla se parte por una grieta horizontal y deja ver un fondo claro. Ahí van los criterios con su peso y los premios confirmados. Luego los gránulos vuelven a formar el teclado.
8. **Agenda y sede.** Paneles altos en horizontal: agenda, sede con enlace al mapa, jurado y auspiciantes. Solo los confirmados. Con menos de dos paneles, la sección es vertical y sin fijar.
9. **La placa de tu equipo.** Corte a negro y teclado a contraluz, con solo el borde iluminado. Nombre del evento gigante. Al escribir el nombre de tu equipo, se hunden y encienden las teclas de verdad. Tres botones cambian la luz: ámbar, azul o blanca. Es un juego visual y no se guarda. Botón final según la fase: **"Inscribir a mi equipo"** mientras están abiertas.

Después siguen **reglas, preguntas y pie**, en scroll normal: son textos que se leen y se buscan, no se animan.

## Mapa de scroll

Sin la escena 4 el recorrido mide 1900vh; con ella, 2200vh. Los porcentajes son sin ella.

| Escena | Alto | Tramo | Cámara | Teclado |
|---|---|---|---|---|
| 1. Inicio | 200vh | 0–11 % | Frontal, algo elevada | Tumbado 50°, girado −17°; termina al 70 % de tamaño |
| 2. Qué es | 150vh | 11–18 % | Frontal, a su altura | De frente, sube desde abajo |
| 3. Tu equipo | 200vh | 18–29 % | Lateral | De perfil, al 45 %, con teclas levantadas |
| 4. Edición anterior | 300vh | Opcional | Fija | Oculto tras la foto; reaparece en la mesa |
| 5. El reto | 250vh | 29–42 % | Tres cuartos, giro lento | Líneas y puntos ámbar |
| 6. Inscripción | 300vh | 42–58 % | Cenital y luego a ras de la mesa | Quieto; escribe y hunde Entrar |
| 7. Evaluación y premios | 300vh | 58–74 % | Frontal, se aleja | Gránulos que se separan y vuelven |
| 8. Agenda y sede | 300vh | 74–89 % | Se desplaza de lado | Pequeño, al fondo |
| 9. Tu placa | 200vh | 89–100 % | Frontal, cercana | A contraluz; responde a lo que se escribe |

## Transiciones

- Sin cortes, salvo el paso a la 9. Cada escena empieza donde termina la anterior, con un solape de 10 a 15 %.
- Texto: entra por líneas con máscara (`yPercent` de 110 a 0, `stagger` 0.08) y sale antes de que llegue el siguiente.
- `ease: "none"` en lo que lleva `scrub`; `power3.out` en entradas de texto.
- Inclinación sutil del teclado con el mouse, 5° como máximo.

## Luz y render

Material PBR con rugosidad por textura propia, luz principal azul, contraluz `--brillo` y teclas ámbar que iluminan a sus vecinas. Sombra de contacto, ACES, y `bloom` y grano muy leves.

## Rendimiento y accesibilidad

- 60 fps en una laptop media: `dpr` máximo 1.75, render en pausa con la pestaña oculta o cuando el lienzo no se ve.
- **El contenido no espera al 3D.** El HTML y el botón de inscripción se ven y funcionan desde el primer momento; el teclado SVG actual ocupa el lugar hasta que el lienzo esté listo. No hay pantalla de carga que bloquee.
- Si no hay WebGL, falla la carga o el equipo pide ahorro de datos, se queda la portada actual con el teclado SVG.
- Celular (menos de 1024 px): sin fijar, menos partículas, sin profundidad de campo, y fotos y paneles con deslizamiento nativo.
- `prefers-reduced-motion`: sin fijar ni `scrub`; la portada actual, quieta y completa.
- Texto real en HTML, legible sin JavaScript. Los enlaces del menú llevan a su escena y el foco nunca queda en contenido oculto.
- `ScrollTrigger.refresh()` al cargar fuentes y al montar el lienzo. Limpiar triggers, geometrías y materiales al desmontar.

## Plan de archivos

En `frontend/src/components/landing/`:

| Archivo | Qué hace |
|---|---|
| `estado.ts` | Objeto mutable: cámara, teclado, luces, fondo, `uProgress` |
| `Lienzo.tsx` | `<Canvas>` fijo, luces, cámara, pausa y plan B sin WebGL |
| `Teclado3D.tsx` | Teclas instanciadas, carcasa, versión de líneas y gránulos |
| `Recorrido.tsx` | Lenis, barra de progreso, sección activa y colores de lo fijo |
| `Escenas.tsx` | Las `<section>` y sus líneas de tiempo |
| `ProbarPlaca.tsx` | Ya existe; además escribe en el teclado 3D |

`Inicio.tsx`, `ComoFunciona.tsx` y `Teclado.tsx` se conservan como versión sin 3D. No cambian el backend ni las demás páginas.

## Forma de trabajo

1. Confirma este plan y el mapa de scroll. **Espera el visto bueno antes de escribir código.**
2. Lienzo, Lenis y escenas 1 a 3. Verifícalas en el navegador.
3. Escenas 4 a 6 y luego 7 a 9. Revisa cada bloque al bajar **y** al subir.
4. Al final, revisa a 390, 768, 1440 y 1920 px, con la consola sin errores, y corre lint, tipos, pruebas, build y las pruebas de extremo a extremo.
5. No hagas commits ni despliegues: entrega un bloque de comandos de Git.
