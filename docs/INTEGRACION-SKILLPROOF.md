# Hatary y SkillProof: quién hace qué

Hatary inscribe a los equipos. [SkillProof](https://github.com/SebasTix02/SkillProof) recibe el código y lo evalúa. **Son dos sistemas separados: no comparten base, cuentas ni claves, y sus servidores no se hablan.**

**Para quién es:** la organización del evento y quien mantenga Hatary.

Esta guía reemplaza a la integración por servidor del 28 de diciembre de 2026, que se retiró antes de usarse. Su código sigue en el historial de Git (`e27788a`).

## Reparto

| Hatary | SkillProof |
|---|---|
| Inscripción, integrantes y pagos | Cuenta de cada líder y entrega del repositorio |
| Fechas, avisos y reto | Congelar el último commit al cerrar |
| Lista de líderes confirmados | Notas con IA y detección de copias |
| Botón que lleva a SkillProof | Revisión del jurado y resultados |

El traspaso es la lista de correos de los líderes con el pago aprobado. Una persona la copia de Hatary y la pega en SkillProof.

## Preparación

### En SkillProof
Hace falta una cuenta de organizador, que da quien administra SkillProof.

1. Crea el evento con estos datos:

| Campo | Valor |
|---|---|
| Acceso | Por invitación |
| Inicio | El mismo de Hatary. Antes de esa hora los equipos pueden unirse, pero no entregar |
| Hora límite | Unas horas después de la oficial. **No se puede cambiar**, así que ese margen permite dar más tiempo |
| Idioma | Español |
| Criterios | Los que se pueden ver en el código, con sus pesos. Si uno califica la demostración, SkillProof pide un video de YouTube |

2. Abre el evento: en borrador nadie puede unirse.
3. Copia la dirección de su página para los participantes, que termina en `/e/<nombre-del-evento>`.

### En Hatary
1. En **Contenido → Entrega del proyecto**, pega la dirección y márcala como «Visible en la web». Ahí también se cambian el nombre de la plataforma y los pasos que lee el equipo.
2. En **Contenido → Legal**, publica «Entrega y evaluación del proyecto» cuando la UTA apruebe el texto. Dice que se comparte el correo del líder.
3. En **Entregas → A quién invitar**, copia los correos y pégalos en la lista de invitados de SkillProof. Repítelo si apruebas más pagos: los correos repetidos no se duplican.

## Qué hace el equipo

1. Se inscribe y paga en Hatary.
2. Con el pago aprobado, su panel muestra **Preparar la entrega**: los pasos, el correo que debe usar y el nombre con su código (`HS-0000 Nombre`).
3. Crea su cuenta en SkillProof con ese correo, la confirma y se une al evento.
4. El día del concurso ve el reto en Hatary y entrega su repositorio en SkillProof.

## El día del evento

| Momento | Qué hacer |
|---|---|
| Antes de empezar | Confirmar en SkillProof que todos los líderes invitados ya se unieron |
| Una hora antes del cierre | Publicar un aviso en Hatary: repositorio público y último commit subido |
| A la hora oficial | **Cerrar el evento a mano en SkillProof.** En ese momento se congela el último commit de cada equipo |
| Después | El jurado revisa notas y copias en SkillProof, corrige lo necesario y publica |

Al publicar, cada participante ve la tabla con los totales de todos. Por eso el jurado corrige antes.

La hora límite de Hatary es la que leen los equipos, pero no cierra SkillProof. Si das más tiempo, cámbiala en Hatary y cierra SkillProof más tarde.

## Si SkillProof falla

Oculta la dirección en **Contenido → Entrega del proyecto**. Al instante, los equipos vuelven a entregar en Hatary y el jurado revisa en **Entregas**. No hace falta desplegar. Avisa a los equipos: lo que ya entregaron en SkillProof no pasa a Hatary.

## Límites conocidos

- Hatary no sabe quién entregó en SkillProof. Por eso no muestra ese conteo ni envía recordatorios de entrega mientras la dirección esté visible.
- Si un equipo se retira, hay que quitarlo también en SkillProof.
- SkillProof recibe la presentación como enlace, no como PDF.
- Con 7 equipos o menos, si tres comparten el mismo código, SkillProof puede tomarlo por una plantilla y no avisar.

## Antes de usarlo

- [ ] Un ensayo con dos o tres equipos: invitar, crear la cuenta, unirse, entregar, cerrar y publicar.
- [ ] En ese ensayo, comparar las notas de la IA con las del jurado y medir cuánto tarda.
- [ ] Texto de uso de datos aprobado y publicado.
