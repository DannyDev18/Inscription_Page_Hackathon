import Image from "next/image";
import Link from "next/link";
import { CorazonInicial } from "@/components/landing/CorazonInicial";
import { Criterios } from "@/components/landing/Criterios";
import { FajaAncha } from "@/components/landing/FajaAncha";
import { ProbarFaja } from "@/components/landing/ProbarFaja";
import { QueEs } from "@/components/landing/QueEs";
import { claseBoton } from "@/components/ui";
import { leerEvento } from "@/lib/api/servidor";
import { dinero, fechaHora, lineas, pares, rangoDias } from "@/lib/formato";

const LINEAS = [
  { texto: "Hatary", ancho: 140 },
  { texto: "Shunko", ancho: 136.2 },
  { texto: "Innovation", ancho: 94.2 },
];
const SECCION = "px-5 py-20 sm:px-10 lg:px-16";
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
    ["Qué es", "#que-es", true],
    ["Inscripción", "#inscripcion", true],
    ["Agenda", "#agenda", Boolean(fechas)],
    ["Reglas", "#reglas", reglas.length + criterios.length > 0],
    ["Premios", "#premios", premios.length > 0],
    ["Sede", "#sede", Boolean(textos.lugar)],
    ["Preguntas", "#preguntas", preguntas.length > 0],
  ] as const;

  return (
    <>
      <header className="absolute inset-x-0 top-0 z-10 px-5 py-4 text-papel sm:px-10 lg:px-16">
        <nav aria-label="Principal" className="flex flex-wrap items-center justify-end gap-x-6">
          {menu.map(
            ([nombre, destino, visible]) =>
              visible && (
                <a key={destino} href={destino} className="hidden min-h-11 items-center hover:underline sm:inline-flex">
                  {nombre}
                </a>
              ),
          )}
          <Link href="/equipo" className={`inline-flex min-h-11 items-center font-semibold ${ENLACE}`}>
            Ingresar
          </Link>
        </nav>
      </header>

      <main>
        <section
          aria-label="Inicio"
          className="grid min-h-dvh items-center gap-10 overflow-hidden bg-coch px-5 pt-20 pb-12 text-papel sm:px-10 lg:grid-cols-[auto_1fr] lg:gap-16 lg:px-16"
        >
          <div>
            <h1 className="titulo" aria-label="Hatary Shunko Innovation">
              {LINEAS.map((linea) => (
                <span key={linea.texto} aria-hidden="true" style={{ fontStretch: `${linea.ancho}%` }}>
                  {linea.texto}
                </span>
              ))}
            </h1>
            {fechas && (
              <p className="mt-8 font-titulo text-2xl font-bold">{rangoDias(fechas.inicia, fechas.termina)}</p>
            )}
            <p className={`${fechas ? "mt-2" : "mt-8"} max-w-md text-xl`}>{texto}</p>
            {botones.length > 0 && (
              <p className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                {botones.map(([nombre, destino], i) => (
                  <Link
                    key={destino}
                    href={destino}
                    className={
                      i === 0
                        ? "inline-flex min-h-14 items-center rounded-sm bg-sol px-7 text-lg font-bold text-anil transition-colors hover:bg-papel"
                        : `inline-flex min-h-11 items-center ${ENLACE}`
                    }
                  >
                    {nombre}
                  </Link>
                ))}
              </p>
            )}
            <div className="mt-8 max-w-md">
              {textos.lugar && <p>{textos.lugar}</p>}
              {textos.organiza && <p>Organiza: {textos.organiza}</p>}
            </div>
          </div>
          <CorazonInicial className="mx-auto h-auto w-full max-w-sm lg:max-w-2xl" />
        </section>

        {resultados.length > 0 && (
          <section id="resultados" className={`${SECCION} bg-sol`}>
            <h2 className="titulo-seccion mb-8">Resultados</h2>
            <Lista filas={resultados} />
          </section>
        )}

        <QueEs
          pasos={[
            {
              titulo: "Un equipo es un tejido",
              texto: textos.significado ?? "Hatary Shunko es una hackatón: un reto, un equipo y poco tiempo para resolverlo.",
            },
            {
              titulo: "Cada persona es un hilo",
              texto: [
                `Hasta ${maximo} personas por equipo, contando al líder.`,
                textos.participantes && `Pueden participar: ${textos.participantes}.`,
              ]
                .filter(Boolean)
                .join(" "),
            },
            {
              titulo: "Juntos forman el corazón",
              texto: "Reciben el reto cuando empieza el evento, construyen su solución y la presentan antes de la hora límite.",
            },
          ]}
        />

        <section id="inscripcion" className={`${SECCION} grid gap-16 bg-anil/5 lg:grid-cols-2 lg:gap-24`}>
          <div>
            <h2 className="titulo-seccion">{fechas ? "Costo e inscripción" : "Cómo será la inscripción"}</h2>
            {fechas && (
              <>
                <p className="mt-6">
                  <span className="font-titulo text-5xl font-extrabold text-coch">{dinero(fechas.costo_centavos)}</span>{" "}
                  por equipo
                </p>
                <p className="mt-2">Hasta el {fechaHora(fechas.inscripcion_cierra)}.</p>
              </>
            )}
            {formasPago.length > 0 && (
              <ul className="mt-4 list-disc pl-5">
                {formasPago.map((forma) => (
                  <li key={forma}>{forma}</li>
                ))}
              </ul>
            )}
            {categorias.length > 0 && <Lista filas={categorias} className="mt-6" />}
            <ol className="mt-8 list-decimal space-y-3 pl-6 text-lg marker:font-bold marker:text-coch">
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
          <div>
            <h2 className="titulo-seccion">Tu faja</h2>
            <p className="mt-3 mb-6 text-lg">
              Cada equipo recibe una faja única, tejida con su nombre y con un hilo por integrante. Prueba la tuya.
            </p>
            <ProbarFaja maximo={maximo} />
          </div>
        </section>

        {fechas && (
          <section id="agenda" className="bg-anil text-papel">
            <FajaAncha nombre="Agenda" />
            <div className={SECCION}>
              <h2 className="titulo-seccion mb-8">Agenda</h2>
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
            </div>
          </section>
        )}

        {reglas.length + criterios.length > 0 && (
          <section id="reglas" className={`${SECCION} grid gap-16 lg:grid-cols-2 lg:gap-24`}>
            {reglas.length > 0 && (
              <div>
                <h2 className="titulo-seccion mb-8">Reglas</h2>
                <ul className="list-disc space-y-3 pl-5 text-lg">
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
                <h2 className="titulo-seccion mb-8">Cómo se evalúa</h2>
                <Criterios criterios={criterios} />
              </div>
            )}
          </section>
        )}

        {premios.length > 0 && (
          <section id="premios" className={`${SECCION} bg-coch text-papel`}>
            <h2 className="titulo-seccion mb-8">Premios</h2>
            <Lista filas={premios} />
          </section>
        )}

        {jurado.length + auspiciantes.length > 0 && (
          <section id="jurado" className={`${SECCION} grid gap-16 lg:grid-cols-2 lg:gap-24`}>
            {jurado.length > 0 && (
              <div>
                <h2 className="titulo-seccion mb-8">Jurado</h2>
                <Lista filas={jurado} />
              </div>
            )}
            {auspiciantes.length > 0 && (
              <div>
                <h2 className="titulo-seccion mb-8">Auspiciantes</h2>
                <ul className="space-y-2 text-xl font-semibold">
                  {auspiciantes.map((nombre) => (
                    <li key={nombre}>{nombre}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {fotos.length > 0 && (
          <section id="fotos" className="py-20">
            <h2 className="titulo-seccion mb-8 px-5 sm:px-10 lg:px-16">La edición anterior</h2>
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
                    className="aspect-3/2 w-full object-cover"
                  />
                  <p className="mt-2">{detalle}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {textos.lugar && (
          <section id="sede" className={`${SECCION} grid gap-12 bg-sol lg:grid-cols-2 lg:gap-24`}>
            <div>
              <h2 className="titulo-seccion">Sede</h2>
              <p className="mt-4 max-w-md text-xl">{textos.lugar}</p>
              <p className="mt-4">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(textos.lugar.split(":")[0])}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex min-h-11 items-center ${ENLACE}`}
                >
                  Ver en el mapa
                </a>
              </p>
            </div>
            {contacto.length > 0 && (
              <div>
                <h2 className="titulo-seccion mb-4">Contacto</h2>
                <Lista filas={contacto} />
              </div>
            )}
          </section>
        )}

        {preguntas.length > 0 && (
          <section id="preguntas" className={SECCION}>
            <h2 className="titulo-seccion mb-8">Preguntas</h2>
            <div className="max-w-3xl divide-y-2 divide-anil/15">
              {preguntas.map(({ titulo, detalle }) => (
                <details key={titulo} className="py-4">
                  <summary className="cursor-pointer text-lg font-semibold">{titulo}</summary>
                  <p className="mt-2">{detalle}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="flex flex-wrap justify-between gap-6 bg-anil px-5 py-10 text-papel sm:px-10 lg:px-16">
        <p>{textos.organiza ?? "Hatary Shunko Innovation"}</p>
        <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6">
          {[
            ["Reglas", "/reglas"],
            ["Uso de los datos", "/uso-de-datos"],
            ["Administración", "/admin"],
          ].map(([nombre, destino]) => (
            <Link key={destino} href={destino} className={`inline-flex min-h-11 items-center ${ENLACE}`}>
              {nombre}
            </Link>
          ))}
        </nav>
      </footer>
    </>
  );
}

function Lista({ filas, className = "" }: { filas: { titulo: string; detalle: string }[]; className?: string }) {
  return (
    <dl className={`divide-y divide-current/25 border-y border-current/25 ${className}`}>
      {filas.map(({ titulo, detalle }, i) => (
        <div key={i} className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <dt className="text-lg font-bold">{titulo}</dt>
          <dd className="text-lg">{detalle}</dd>
        </div>
      ))}
    </dl>
  );
}
