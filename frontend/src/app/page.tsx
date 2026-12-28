import Image from "next/image";
import Link from "next/link";
import { Agenda } from "@/components/landing-cine/Agenda";
import { Boton } from "@/components/landing-cine/Boton";
import { Cierre } from "@/components/landing-cine/Cierre";
import { Cine } from "@/components/landing-cine/Cine";
import { leerPunto } from "@/components/landing-cine/cartografia";
import { ComoFunciona } from "@/components/landing-cine/ComoFunciona";
import { Costo } from "@/components/landing-cine/Costo";
import { CuentaRegresiva } from "@/components/landing-cine/CuentaRegresiva";
import { Hero } from "@/components/landing-cine/Hero";
import { Menu } from "@/components/landing-cine/Menu";
import { PlacaEquipo } from "@/components/landing-cine/PlacaEquipo";
import { Preguntas } from "@/components/landing-cine/Preguntas";
import { Premios } from "@/components/landing-cine/Premios";
import { Criterios, Reglas } from "@/components/landing-cine/Reglas";
import { Sede } from "@/components/landing-cine/Sede";
import { SegundaEdicion } from "@/components/landing-cine/SegundaEdicion";
import { hito } from "@/components/landing-cine/tiempo";
import cine from "@/components/landing-cine/cine.module.css";
import { Nombre } from "@/components/Nombre";
import { leerEvento } from "@/lib/api/servidor";
import { fechaHora, lineas, pares, rangoDias, rutaFoto } from "@/lib/formato";

const SECCION = `${cine.opaca} relative px-5 py-20 sm:px-10 lg:px-16 lg:py-28`;
const ROTULO = `etiqueta ${cine.rotulo}`;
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
          ["Mi equipo", "/equipo"],
        ],
      };
    case "previa":
      return { texto: "Las inscripciones ya cerraron.", botones: [["Mi equipo", "/equipo"]] };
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

  const nombre = textos.nombre ?? "Hatari Shunku Innovation 2";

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
  const formasPago = pares(textos.formas_pago);

  const hitos = !fechas
    ? []
    : agenda.length
      ? agenda.map(({ titulo, detalle }) => ({ ...hito(titulo), detalle }))
      : [
          { ...hito(fechaHora(fechas.inicia)), detalle: "Empieza el evento" },
          { ...hito(fechaHora(fechas.entrega_cierra)), detalle: "Hora límite de entrega" },
          { ...hito(fechaHora(fechas.termina)), detalle: "Termina el evento" },
        ];
  const [lugar, espacios = ""] = (textos.lugar ?? "").split(":").map((parte) => parte.trim());
  const punto = lugar ? leerPunto(textos.ubicacion) : null;

  const menu = (
    [
      ["Cómo funciona", "#que-es", true],
      ["Inscripción", "#inscripcion", true],
      ["Agenda", "#agenda", hitos.length > 0],
      ["Reglas", "#reglas", reglas.length + criterios.length > 0],
      ["Premios", "#premios", premios.length > 0],
      ["Sede", "#sede", Boolean(lugar)],
      ["Preguntas", "#preguntas", preguntas.length > 0],
    ] as [string, string, boolean][]
  )
    .filter(([, , visible]) => visible)
    .map(([titulo, destino]): [string, string] => [titulo, destino]);

  return (
    <Cine
      datos={{
        maximo,
        horas: hitos.map(({ hora }, i) => hora || String(i + 1)),
        pesos: criterios.map(({ detalle }) => Math.max(0, parseFloat(detalle.replace(",", ".")) || 0)),
        premios: premios.length,
        conAgenda: hitos.length > 0,
        conMapa: Boolean(punto),
      }}
    >
      <Menu enlaces={menu} accion={botones[0]} />

      <main>
        <Hero nombre={nombre} antetitulo={textos.antetitulo} lema={textos.lema}>
          <div className="max-w-xl">
            {fechas && (
              <p data-entra className="text-2xl font-bold text-ambar xl:text-3xl">
                {rangoDias(fechas.inicia, fechas.termina)}
              </p>
            )}
            {textos.lugar && (
              <p data-entra className="mt-1 max-sm:leading-snug">
                {textos.lugar}
              </p>
            )}
            <p data-entra className="mt-3 max-sm:leading-snug sm:text-lg">
              {texto}
            </p>
            {fechas && evento && (evento.fase === "inscripcion" || evento.fase === "previa") && (
              <div data-entra className="mt-3">
                <CuentaRegresiva key={evento.ahora} hasta={fechas.inscripcion_cierra} ahora={evento.ahora} />
              </div>
            )}
            {botones.length > 0 && (
              <p data-accion className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                {botones.map(([titulo, destino], i) =>
                  i === 0 ? (
                    <Boton key={destino} href={destino}>
                      {titulo}
                    </Boton>
                  ) : (
                    <Link key={destino} href={destino} className={`inline-flex min-h-11 items-center ${ENLACE}`}>
                      {titulo}
                    </Link>
                  ),
                )}
              </p>
            )}
          </div>
        </Hero>

        {textos.campana_titulo && <SegundaEdicion edicion={textos.edicion} titulo={textos.campana_titulo} texto={textos.campana_texto} />}

        {resultados.length > 0 && (
          <section id="resultados" className={SECCION}>
            <h2 className={`${ROTULO} mb-10`}>Resultados</h2>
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
              titulo: "Arma tu equipo",
              texto: `Hasta ${maximo} personas, contando al líder, que hace la inscripción.`,
            },
            {
              titulo: "Recibe el reto",
              texto: "Se publica cuando empieza el evento, a la misma hora para todos los equipos.",
            },
            {
              titulo: "Entrega a tiempo",
              texto: "Construyan su solución y súbanla antes de la hora límite. Vale la última versión.",
            },
          ]}
        />

        <Costo
          titulo={fechas ? "Costo e inscripción" : "Cómo será la inscripción"}
          centavos={fechas?.costo_centavos ?? null}
          pasos={[
            "Junta a tu equipo y elige quién lo lidera.",
            "Haz el pago y guarda el comprobante.",
            "El líder llena el formulario y sube el comprobante.",
            "Finanzas revisa el pago y el líder recibe la confirmación por correo.",
          ]}
          detalle={
            fechas && (
              <>
                <p className="mt-4 text-lg">Hasta el {fechaHora(fechas.inscripcion_cierra)}.</p>
                {formasPago.length > 0 && (
                  <dl className="mt-3 text-lg">
                    {formasPago.map(({ titulo, detalle }, i) => (
                      <div key={i} className="flex flex-wrap gap-x-2">
                        <dt>{detalle ? `${titulo}:` : titulo}</dt>
                        {detalle && <dd className="font-semibold">{detalle}</dd>}
                      </div>
                    ))}
                  </dl>
                )}
              </>
            )
          }
          accion={
            evento?.fase === "inscripcion" && (
              <Boton href="/inscripcion" className="mt-8">
                Inscribir a mi equipo
              </Boton>
            )
          }
        />

        {categorias.length > 0 && (
          <section id="categorias" className={SECCION}>
            <h2 className={`${ROTULO} mb-10`}>Categorías</h2>
            <Lista filas={categorias} />
          </section>
        )}

        <PlacaEquipo />

        {hitos.length > 0 && <Agenda hitos={hitos} />}

        {reglas.length > 0 && <Reglas reglas={reglas.slice(0, 6)} />}
        {criterios.length > 0 && <Criterios criterios={criterios} id={reglas.length ? undefined : "reglas"} />}

        {premios.length > 0 && <Premios premios={premios} />}

        {jurado.length + auspiciantes.length > 0 && (
          <section id="jurado" className={`${SECCION} grid gap-16 lg:grid-cols-2 lg:gap-24`}>
            {jurado.length > 0 && (
              <div>
                <h2 className={`${ROTULO} mb-10`}>Jurado</h2>
                <Lista filas={jurado} />
              </div>
            )}
            {auspiciantes.length > 0 && (
              <div>
                <h2 className={`${ROTULO} mb-10`}>Auspiciantes</h2>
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
          <section id="fotos" className={`${cine.opaca} relative py-20 lg:py-28`}>
            <div className="px-5 sm:px-10 lg:px-16">
              <h2 className={`${ROTULO} mb-10`}>La edición anterior</h2>
            </div>
            <ul
              tabIndex={0}
              aria-label="Fotos de la edición anterior"
              className="flex snap-x gap-4 overflow-x-auto px-5 pb-4 sm:px-10 lg:px-16"
            >
              {fotos.map(({ titulo, detalle }) => (
                <li key={titulo} className="w-[80vw] max-w-xl shrink-0 snap-center">
                  <Image
                    src={rutaFoto(titulo)}
                    // Las que se suben desde el panel ya vienen reducidas del servidor
                    unoptimized={titulo.startsWith("/")}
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

        {lugar && (
          <Sede
            lugar={lugar}
            espacios={espacios}
            direccion={textos.direccion}
            horario={fechas ? `Del ${fechaHora(fechas.inicia)} al ${fechaHora(fechas.termina)}` : undefined}
            punto={punto}
            foto={textos.foto_sede}
          >
            {contacto.length > 0 && (
              <div className="mt-8">
                <h3 className="mb-3 text-lg font-bold text-ambar">Contacto</h3>
                <Lista filas={contacto} />
              </div>
            )}
          </Sede>
        )}

        {preguntas.length > 0 && <Preguntas preguntas={preguntas} />}

        <Cierre titular={textos.lema ?? nombre} texto={texto}>
          {botones[0] && <Boton href={botones[0][1]}>{botones[0][0]}</Boton>}
        </Cierre>
      </main>

      <footer className="relative flex flex-wrap items-end justify-between gap-x-10 gap-y-6 border-t border-brillo/40 bg-noche/80 px-5 py-8 sm:px-10 lg:px-16">
        <Nombre texto={nombre} className="text-xl" />
        <div className="flex items-center gap-4">
          <Image src="/marca/fisei.webp" alt="" width={683} height={207} unoptimized className="h-9 w-auto" />
          {textos.organiza && <p>{textos.organiza}</p>}
        </div>
        <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6">
          {[
            ["Reglas", "/reglas"],
            ["Uso de los datos", "/uso-de-datos"],
          ].map(([titulo, destino]) => (
            <Link key={destino} href={destino} className={`inline-flex min-h-11 items-center ${ENLACE}`}>
              {titulo}
            </Link>
          ))}
        </nav>
      </footer>
    </Cine>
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
