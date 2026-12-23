import Image from "next/image";
import Link from "next/link";
import { ComoFunciona } from "@/components/landing/ComoFunciona";
import { Criterios } from "@/components/landing/Criterios";
import { Inicio } from "@/components/landing/Inicio";
import { ProbarPlaca } from "@/components/landing/ProbarPlaca";
import { Teclado } from "@/components/Teclado";
import { claseBoton } from "@/components/ui";
import { leerEvento } from "@/lib/api/servidor";
import { dinero, fechaHora, lineas, pares, rangoDias } from "@/lib/formato";

const SECCION = "px-5 py-20 sm:px-10 lg:px-16 lg:py-28";
const ENLACE = "underline underline-offset-4";

type Evento = NonNullable<Awaited<ReturnType<typeof leerEvento>>>;

/** Qué se le propone a quien llega, según el momento del evento. */
function invitacion(evento: Evento | null): { texto: string; botones: [string, string][] } {
  const fechas = evento?.fechas;
  if (!evento || !fechas) return { texto: "Estamos preparando la página. Pronto abrimos las inscripciones.", botones: [] };
  switch (evento.fase) {
    case "proximamente":
      return { texto: `Las inscripciones abren el ${fechaHora(fechas.inscripcion_abre)}.`, botones: [] };
    case "inscripcion":
      return {
        texto: `Inscribe a tu equipo hasta el ${fechaHora(fechas.inscripcion_cierra)}.`,
        botones: [
          ["Inscribir a mi equipo", "/inscripcion"],
          ["Ver mi inscripción", "/equipo"],
        ],
      };
    case "previa":
      return { texto: "Las inscripciones ya cerraron.", botones: [["Ver el estado de mi equipo", "/equipo"]] };
    case "evento":
      return {
        texto: `Entrega hasta el ${fechaHora(fechas.entrega_cierra)}.`,
        botones: [
          ["Ver el reto", "/equipo/reto"],
          ["Entregar el proyecto", "/equipo/entrega"],
        ],
      };
    case "cierre":
      return { texto: "La hora de entrega ya pasó. Gracias por participar.", botones: [["Ver mi entrega", "/equipo/entrega"]] };
    default:
      return {
        texto: "Gracias por participar.",
        botones: evento.textos.resultados ? [["Ver resultados", "#resultados"]] : [],
      };
  }
}

export async function generateMetadata() {
  // Los buscadores entran cuando la organización confirma las fechas
  const abierta = Boolean((await leerEvento())?.fechas);
  return { robots: { index: abierta, follow: abierta } };
}

export default async function Portada() {
  const evento = await leerEvento();
  const fechas = evento?.fechas ?? null;
  const textos: Partial<Record<string, string>> = evento?.textos ?? {};
  const maximo = fechas?.max_integrantes ?? 5;
  const { texto, botones } = invitacion(evento);

  // Como en el banner: la última palabra del nombre va escrita a mano
  const nombre = textos.nombre ?? "Hatary Shunko Innovation";
  const partes = nombre.trim().split(/\s+/);
  const aMano = partes.length > 1 ? partes.pop() : null;
  const largo = partes.join(" ").length;
  const palabra = Math.max(...partes.map((parte) => parte.length));

  const agenda = pares(textos.agenda);
  const reglas = lineas(textos.reglas);
  const criterios = pares(textos.criterios);
  const premios = pares(textos.premios);
  const categorias = pares(textos.categorias);
  const jurado = pares(textos.jurado);
  const auspiciantes = lineas(textos.auspiciantes);
  const fotos = pares(textos.fotos);
  const contacto = pares(textos.contacto);
  const preguntas = pares(textos.preguntas);
  const resultados = pares(textos.resultados);
  const formasPago = lineas(textos.formas_pago);

  const menu = [
    ["Cómo funciona", "#que-es", true],
    ["Inscripción", "#inscripcion", true],
    ["Agenda", "#agenda", Boolean(fechas)],
    ["Reglas", "#reglas", reglas.length + criterios.length > 0],
    ["Premios", "#premios", premios.length > 0],
    ["Sede", "#sede", Boolean(textos.lugar)],
    ["Preguntas", "#preguntas", preguntas.length > 0],
  ] as const;

  return (
    <>
      <header className="absolute inset-x-0 top-0 z-20 px-5 py-4 sm:px-10 lg:px-16">
        <nav aria-label="Principal" className="flex flex-wrap items-center justify-end gap-x-7">
          {menu.map(
            ([titulo, destino, visible]) =>
              visible && (
                <a key={destino} href={destino} className="hidden min-h-11 items-center hover:text-ambar md:inline-flex">
                  {titulo}
                </a>
              ),
          )}
          <Link href="/equipo" className={claseBoton("claro")}>
            Ingresar
          </Link>
        </nav>
      </header>

      <main>
        <Inicio
          escribe={partes.join(" ")}
          className="relative isolate flex min-h-svh flex-col gap-10 overflow-hidden bg-[radial-gradient(70%_80%_at_85%_75%,var(--indigo),transparent_75%),linear-gradient(160deg,var(--noche)_20%,var(--marino))] pt-24 lg:pb-14"
        >
          <div className="px-5 sm:px-10 lg:px-16">
            {textos.antetitulo && <p className="espaciado text-xs sm:text-lg lg:text-2xl">{textos.antetitulo}</p>}
            <h1 aria-label={nombre} className="relative mt-3">
              <span
                aria-hidden="true"
                className="titular block"
                style={{ "--largo": largo, "--palabra": palabra } as React.CSSProperties}
              >
                {partes.map((parte, i) => (
                  <span key={i}>{parte} </span>
                ))}
              </span>
              {aMano && (
                <span
                  aria-hidden="true"
                  data-mano
                  className="manuscrito relative -mt-[0.35em] mr-[3vw] block w-fit -rotate-3 justify-self-end text-[13.5vw] sm:ml-auto sm:text-[min(9.5vw,24svh)]"
                >
                  {aMano}
                </span>
              )}
            </h1>
            {textos.lema && <p className="espaciado mt-4 text-xs sm:text-base lg:text-lg">{textos.lema}</p>}
          </div>

          <div className="px-5 sm:px-10 lg:mt-auto lg:px-16">
            <div className="max-w-md">
              {fechas && <p className="text-2xl font-bold text-ambar xl:text-3xl">{rangoDias(fechas.inicia, fechas.termina)}</p>}
              {textos.lugar && <p className="mt-1">{textos.lugar}</p>}
              <p className="mt-4 text-lg">{texto}</p>
              {botones.length > 0 && (
                <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                  {botones.map(([titulo, destino], i) => (
                    <Link
                      key={destino}
                      href={destino}
                      className={
                        i === 0
                          ? `${claseBoton()} min-h-14 px-8 text-lg`
                          : `inline-flex min-h-11 items-center ${ENLACE}`
                      }
                    >
                      {titulo}
                    </Link>
                  ))}
                </p>
              )}
            </div>
          </div>

          <div className="escena -mt-6 -mb-10 lg:absolute lg:-right-[17vw] lg:-bottom-[4vw] lg:-z-10 lg:m-0 lg:w-[76vw]">
            <div className="tumbado">
              <Teclado texto={partes.join(" ")} className="-mx-[12%] h-auto w-[135%] max-w-none lg:mx-0 lg:w-full" />
            </div>
          </div>
        </Inicio>

        {resultados.length > 0 && (
          <section id="resultados" className={`${SECCION} bg-indigo`}>
            <h2 className="etiqueta mb-10">Resultados</h2>
            <Lista filas={resultados} />
          </section>
        )}

        <ComoFunciona
          introduccion={[
            textos.significado ?? "Un reto, un equipo y poco tiempo para resolverlo.",
            textos.participantes && `Pueden participar: ${textos.participantes}.`,
          ]
            .filter(Boolean)
            .join(" ")}
          pasos={[
            {
              palabra: "equipo",
              titulo: "Arma tu equipo",
              texto: `Hasta ${maximo} personas, contando al líder, que hace la inscripción.`,
            },
            {
              palabra: "reto",
              titulo: "Recibe el reto",
              texto: "Se publica cuando empieza el evento, a la misma hora para todos los equipos.",
            },
            {
              palabra: "entrega",
              titulo: "Entrega a tiempo",
              texto: "Construyan su solución y súbanla antes de la hora límite. Vale la última versión.",
            },
          ]}
        />

        <section
          id="inscripcion"
          className={`${SECCION} bg-[linear-gradient(150deg,var(--indigo),#1c2069_70%,var(--marino))]`}
        >
          <h2 className="etiqueta">{fechas ? "Costo e inscripción" : "Cómo será la inscripción"}</h2>
          <div className="mt-10 grid gap-12 lg:grid-cols-2 lg:gap-24">
            {fechas && (
              <div>
                <p>
                  <span className="font-titulo text-8xl leading-none text-ambar sm:text-9xl">
                    {dinero(fechas.costo_centavos)}
                  </span>{" "}
                  <span className="text-xl">por equipo</span>
                </p>
                <p className="mt-4 text-lg">Hasta el {fechaHora(fechas.inscripcion_cierra)}.</p>
                {formasPago.length > 0 && (
                  <ul className="mt-4 list-disc pl-5">
                    {formasPago.map((forma) => (
                      <li key={forma}>{forma}</li>
                    ))}
                  </ul>
                )}
                {categorias.length > 0 && <Lista filas={categorias} className="mt-6" />}
              </div>
            )}
            <div>
              <ol className="list-decimal space-y-4 pl-7 text-lg marker:font-bold marker:text-ambar">
                <li>Junta a tu equipo y elige quién lo lidera.</li>
                <li>Haz el pago y guarda el comprobante.</li>
                <li>El líder llena el formulario y sube el comprobante.</li>
                <li>Finanzas revisa el pago y el líder recibe la confirmación por correo.</li>
              </ol>
              {evento?.fase === "inscripcion" && (
                <Link href="/inscripcion" className={`${claseBoton()} mt-8`}>
                  Inscribir a mi equipo
                </Link>
              )}
            </div>
          </div>
          <div className="mt-20">
            <h3 className="font-titulo text-3xl uppercase sm:text-4xl">La placa de tu equipo</h3>
            <p className="mt-2 mb-8 max-w-xl text-lg">
              Al inscribirse, cada equipo recibe su nombre escrito en teclas. Prueba con el tuyo.
            </p>
            <ProbarPlaca />
          </div>
        </section>

        {fechas && (
          <section id="agenda" className={SECCION}>
            <h2 className="etiqueta mb-10">Agenda</h2>
            <Lista
              filas={
                agenda.length
                  ? agenda
                  : [
                      { titulo: fechaHora(fechas.inicia), detalle: "Empieza el evento" },
                      { titulo: fechaHora(fechas.entrega_cierra), detalle: "Hora límite de entrega" },
                      { titulo: fechaHora(fechas.termina), detalle: "Termina el evento" },
                    ]
              }
            />
          </section>
        )}

        {reglas.length + criterios.length > 0 && (
          <section id="reglas" className={`${SECCION} grid gap-16 bg-marino lg:grid-cols-2 lg:gap-24`}>
            {reglas.length > 0 && (
              <div>
                <h2 className="etiqueta mb-10">Reglas</h2>
                <ul className="list-disc space-y-3 pl-5 text-lg marker:text-ambar">
                  {reglas.slice(0, 6).map((regla) => (
                    <li key={regla}>{regla}</li>
                  ))}
                </ul>
                <p className="mt-6">
                  <Link href="/reglas" className={ENLACE}>
                    Leer las reglas completas
                  </Link>
                </p>
              </div>
            )}
            {criterios.length > 0 && (
              <div>
                <h2 className="etiqueta mb-10">Cómo se evalúa</h2>
                <Criterios criterios={criterios} />
              </div>
            )}
          </section>
        )}

        {premios.length > 0 && (
          <section id="premios" className={SECCION}>
            <h2 className="etiqueta mb-10">Premios</h2>
            <dl className="space-y-8">
              {premios.map(({ titulo, detalle }) => (
                <div key={titulo}>
                  <dt className="font-titulo text-4xl uppercase sm:text-6xl">{titulo}</dt>
                  <dd className="mt-1 text-xl">{detalle}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {jurado.length + auspiciantes.length > 0 && (
          <section id="jurado" className={`${SECCION} grid gap-16 bg-marino lg:grid-cols-2 lg:gap-24`}>
            {jurado.length > 0 && (
              <div>
                <h2 className="etiqueta mb-10">Jurado</h2>
                <Lista filas={jurado} />
              </div>
            )}
            {auspiciantes.length > 0 && (
              <div>
                <h2 className="etiqueta mb-10">Auspiciantes</h2>
                <ul className="space-y-2 text-xl font-semibold">
                  {auspiciantes.map((auspiciante) => (
                    <li key={auspiciante}>{auspiciante}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {fotos.length > 0 && (
          <section id="fotos" className="py-20 lg:py-28">
            <div className="px-5 sm:px-10 lg:px-16">
              <h2 className="etiqueta mb-10">La edición anterior</h2>
            </div>
            <ul
              tabIndex={0}
              aria-label="Fotos de la edición anterior"
              className="flex snap-x gap-4 overflow-x-auto px-5 pb-4 sm:px-10 lg:px-16"
            >
              {fotos.map(({ titulo, detalle }) => (
                <li key={titulo} className="w-[80vw] max-w-xl shrink-0 snap-center">
                  <Image
                    src={`/fotos/${titulo}`}
                    alt={detalle}
                    width={960}
                    height={640}
                    className="aspect-3/2 w-full rounded-lg object-cover"
                  />
                  <p className="mt-2">{detalle}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {textos.lugar && (
          <section
            id="sede"
            className={`${SECCION} grid gap-16 bg-[linear-gradient(20deg,var(--indigo),#1c2069_60%,var(--marino))] lg:grid-cols-2 lg:gap-24`}
          >
            <div>
              <h2 className="etiqueta">Sede</h2>
              <p className="mt-8 max-w-md text-2xl font-semibold">{textos.lugar}</p>
              <p className="mt-6">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(textos.lugar.split(":")[0])}`}
                  target="_blank"
                  rel="noreferrer"
                  className={claseBoton("claro")}
                >
                  Ver en el mapa
                </a>
              </p>
            </div>
            {contacto.length > 0 && (
              <div>
                <h2 className="etiqueta mb-8">Contacto</h2>
                <Lista filas={contacto} />
              </div>
            )}
          </section>
        )}

        {preguntas.length > 0 && (
          <section id="preguntas" className={SECCION}>
            <h2 className="etiqueta mb-8">Preguntas</h2>
            <div className="max-w-3xl divide-y divide-brillo/40">
              {preguntas.map(({ titulo, detalle }) => (
                <details key={titulo} className="py-4">
                  <summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold marker:text-ambar">{titulo}</summary>
                  <p className="mt-2">{detalle}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-6 border-t border-brillo/40 px-5 py-10 sm:px-10 lg:px-16">
        <p>{textos.organiza ?? nombre}</p>
        <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6">
          {[
            ["Reglas", "/reglas"],
            ["Uso de los datos", "/uso-de-datos"],
            ["Administración", "/admin"],
          ].map(([titulo, destino]) => (
            <Link key={destino} href={destino} className={`inline-flex min-h-11 items-center ${ENLACE}`}>
              {titulo}
            </Link>
          ))}
        </nav>
      </footer>
    </>
  );
}

function Lista({ filas, className = "" }: { filas: { titulo: string; detalle: string }[]; className?: string }) {
  return (
    <dl className={`divide-y divide-brillo/40 border-y border-brillo/40 ${className}`}>
      {filas.map(({ titulo, detalle }, i) => (
        <div key={i} className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <dt className="text-lg font-semibold text-ambar">{titulo}</dt>
          <dd className="text-lg">{detalle}</dd>
        </div>
      ))}
    </dl>
  );
}
