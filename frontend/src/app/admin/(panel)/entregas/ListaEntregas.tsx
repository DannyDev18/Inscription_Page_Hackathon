"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Elegir } from "@/components/Elegir";
import { Cabecera, conParametros, Etiqueta, Tabla, Vacio } from "@/components/panel";
import { Boton, Campo, claseBoton, Mensaje } from "@/components/ui";
import { Confirmar, IrA, Lateral } from "@/components/Ventanas";
import { api, comoError, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { enfocar } from "@/lib/errores";
import { cuantos, duracion, fechaCorta, fechaHora } from "@/lib/formato";
import { CodigoEntregado, type EstadoEvaluacion, Evaluacion } from "./Evaluacion";

export type FiltroEntregas = "entrego" | "falta" | "fuera";

type Entrega = Esquemas["EntregaAdmin"];
type ResumenEntregas = Esquemas["ResumenEntregas"];
type EquipoSinEntrega = Esquemas["EquipoSinEntrega"];

type GrupoEquipo = {
  equipo_id: string;
  equipo: string;
  codigo: string;
  ultima: Entrega;
  anteriores: Entrega[];
  versiones: Entrega[];
};

function agrupar(entregas: Entrega[]): GrupoEquipo[] {
  const porEquipo = new Map<string, Entrega[]>();
  for (const entrega of entregas) {
    const lista = porEquipo.get(entrega.equipo_id) ?? [];
    lista.push(entrega);
    porEquipo.set(entrega.equipo_id, lista);
  }
  return [...porEquipo.values()]
    .map((lista) => {
      const versiones = [...lista].sort(
        (a, b) => b.version - a.version || Date.parse(b.entregado_en) - Date.parse(a.entregado_en),
      );
      const [ultima, ...anteriores] = versiones;
      return {
        equipo_id: ultima.equipo_id,
        equipo: ultima.equipo,
        codigo: ultima.codigo,
        ultima,
        anteriores,
        versiones,
      };
    })
    .sort((a, b) => Date.parse(b.ultima.entregado_en) - Date.parse(a.ultima.entregado_en));
}

export function ListaEntregas({
  entregas,
  resumen,
  evaluacion,
  ver,
}: {
  entregas: Entrega[];
  resumen: ResumenEntregas;
  evaluacion?: EstadoEvaluacion;
  ver?: FiltroEntregas;
}) {
  const router = useRouter();
  const [revisando, setRevisando] = useState<{ equipoId: string; entregaId: string } | null>(null);
  const [recordando, setRecordando] = useState(false);
  const [resultado, setResultado] = useState<string | null>(null);

  const grupos = agrupar(entregas);
  const ahoraMs = Date.parse(resumen.ahora);
  const iniciaMs = resumen.inicia ? Date.parse(resumen.inicia) : null;
  const cierraMs = resumen.entrega_cierra ? Date.parse(resumen.entrega_cierra) : null;
  const termino = cierraMs !== null && ahoraMs >= cierraMs;
  const plazoAbierto = iniciaMs !== null && cierraMs !== null && ahoraMs >= iniciaMs && ahoraMs < cierraMs;
  const restanteMs = cierraMs !== null ? cierraMs - ahoraMs : null;

  const faltan = termino ? [] : resumen.faltan;
  const fuera = termino ? resumen.faltan : [];
  const totalTodos = grupos.length + resumen.faltan.length;

  const filtros: { clave?: FiltroEntregas; nombre: string; total: number }[] = [
    { nombre: "Todos", total: totalTodos },
    { clave: "entrego", nombre: "Entregó", total: grupos.length },
    { clave: "falta", nombre: "Falta", total: faltan.length },
    { clave: "fuera", nombre: "Fuera de plazo", total: fuera.length },
  ];

  const gruposVisibles = !ver || ver === "entrego" ? grupos : [];
  const sinEntregaVisibles: EquipoSinEntrega[] =
    ver === "entrego" ? [] : ver === "falta" ? faltan : ver === "fuera" ? fuera : resumen.faltan;

  const grupoActivo = revisando ? grupos.find((g) => g.equipo_id === revisando.equipoId) ?? null : null;

  const filas = [
    ...gruposVisibles.map((grupo) => {
      const { ultima, anteriores } = grupo;
      return {
        id: `entrega-${grupo.equipo_id}`,
        celdas: [
          <div key="eq" className="min-w-0">
            <span className="block font-semibold break-words">{grupo.equipo}</span>
            <span className="font-mono text-sm text-claro/75">{grupo.codigo}</span>
          </div>,
          <Etiqueta key="es" tono={ultima.revisado_en ? "bien" : "atencion"}>
            {ultima.revisado_en ? "Revisada" : "Sin revisar"}
          </Etiqueta>,
          <div key="en" className="space-y-1">
            <p>
              Versión {ultima.version} ·{" "}
              <time dateTime={ultima.entregado_en} className="whitespace-nowrap">
                {fechaCorta(ultima.entregado_en)}
              </time>
            </p>
            {anteriores.length > 0 && (
              <details className="text-sm text-claro/80">
                <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">
                  {cuantos(anteriores.length, "versión anterior", "versiones anteriores")}
                </summary>
                <ul className="mt-1 space-y-1">
                  {anteriores.map((anterior) => (
                    <li key={anterior.id}>
                      <button
                        type="button"
                        onClick={() => setRevisando({ equipoId: grupo.equipo_id, entregaId: anterior.id })}
                        className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4"
                      >
                        Versión {anterior.version} · {fechaCorta(anterior.entregado_en)}
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>,
          <span key="no" className="text-sm text-claro/85">
            {ultima.notas?.trim() ? ultima.notas : "—"}
          </span>,
          <Boton
            key="ac"
            tono="claro"
            onClick={() => setRevisando({ equipoId: grupo.equipo_id, entregaId: ultima.id })}
          >
            Revisar
          </Boton>,
        ],
      };
    }),
    ...sinEntregaVisibles.map((equipo) => ({
      id: `falta-${equipo.equipo_id}`,
      celdas: [
        <div key="eq" className="min-w-0">
          <span className="block font-semibold break-words">{equipo.equipo}</span>
          <span className="font-mono text-sm text-claro/75">{equipo.codigo}</span>
        </div>,
        <Etiqueta key="es" tono={termino ? "mal" : "neutro"}>
          {termino ? "Fuera de plazo" : "Falta"}
        </Etiqueta>,
        <span key="en" className="text-claro/75">
          Sin entrega
        </span>,
        <span key="no" className="text-claro/75">
          —
        </span>,
        <span key="ac" className="text-claro/75">
          —
        </span>,
      ],
    })),
  ];

  async function enviarRecordatorio(): Promise<ErrorApi | null> {
    try {
      const { data, error } = await api.POST("/api/admin/entregas/recordar");
      if (!data) return comoError(error);
      setResultado(
        data.equipos === 0
          ? "No se envió ningún correo porque quienes faltan ya recibieron el recordatorio."
          : `Enviamos el recordatorio a ${cuantos(data.equipos, "equipo", "equipos")}.`,
      );
      router.refresh();
      return null;
    } catch {
      return comoError(null);
    }
  }

  return (
    <>
      <Cabecera titulo="Entregas" descripcion="Proyectos recibidos de los equipos confirmados.">
        {plazoAbierto && resumen.faltan.length > 0 && (
          <Boton onClick={() => setRecordando(true)}>Recordar a quienes faltan</Boton>
        )}
      </Cabecera>

      <div className="mb-6 space-y-5">
        <ul className="grid gap-4 sm:grid-cols-3">
          <li className="rounded-2xl border border-brillo/40 bg-marino/70 p-5">
            <span className="block text-sm text-claro/75">Fecha límite</span>
            <strong className="mt-1 block text-lg">
              {resumen.entrega_cierra ? fechaHora(resumen.entrega_cierra) : "Sin definir"}
            </strong>
          </li>
          <li className="rounded-2xl border border-brillo/40 bg-marino/70 p-5">
            <span className="block text-sm text-claro/75">Estado del plazo</span>
            <strong className="mt-1 block text-2xl">
              {!resumen.entrega_cierra
                ? "Sin fechas"
                : termino
                  ? "El plazo terminó"
                  : duracion(restanteMs ?? 0)}
            </strong>
            {resumen.entrega_cierra && !termino && (
              <span className="block text-sm text-claro/75">
                {iniciaMs !== null && ahoraMs < iniciaMs ? "El evento todavía no empieza" : "Tiempo restante"}
              </span>
            )}
          </li>
          <li className="rounded-2xl border border-brillo/40 bg-marino/70 p-5">
            <span className="block text-sm text-claro/75">Avance</span>
            <strong className="mt-1 block text-2xl">
              {grupos.length} de {resumen.confirmados}
            </strong>
            <span className="block text-sm text-claro/75">equipos entregaron</span>
          </li>
        </ul>

        <Mensaje>La calificación del jurado se hace fuera de este sistema. Aquí se reciben y revisan las entregas.</Mensaje>

        {resultado && <Mensaje>{resultado}</Mensaje>}
      </div>

      {evaluacion && <Evaluacion estado={evaluacion} listas={grupos.filter(({ ultima }) => ultima.commit_sha).length} />}

      <nav aria-label="Filtrar entregas" className="mb-6 flex flex-wrap gap-2">
        {filtros.map(({ clave, nombre, total }) => {
          const activo = clave === ver;
          return (
            <Link
              key={nombre}
              href={conParametros("/admin/entregas", { ver: clave })}
              aria-current={activo ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors ${
                activo
                  ? "border-brillo bg-indigo text-claro"
                  : "border-brillo/30 bg-marino text-claro hover:border-brillo"
              }`}
            >
              <span>{nombre}</span>
              <span className={activo ? "text-claro/90" : "text-claro/75"}>({total})</span>
            </Link>
          );
        })}
      </nav>

      {filas.length === 0 ? (
        <EstadoVacio ver={ver} termino={termino} />
      ) : (
        <>
          <Tabla nombre="Entregas" columnas={["Equipo", "Estado", "Entrega", "Notas", "Revisión"]} filas={filas} />
          <p className="mt-4 text-sm text-claro/75">{cuantos(filas.length, "equipo", "equipos")}</p>
        </>
      )}

      {grupoActivo && revisando && (
        <PanelRevision
          grupo={grupoActivo}
          entregaIdInicial={revisando.entregaId}
          cerrar={() => setRevisando(null)}
          listo={() => {
            setResultado(`Revisión de ${grupoActivo.equipo} guardada.`);
            setRevisando(null);
            router.refresh();
          }}
        />
      )}

      <Confirmar
        titulo="Recordar a quienes faltan"
        abierto={recordando}
        cerrar={() => setRecordando(false)}
        accion="Enviar recordatorio"
        hacer={enviarRecordatorio}
      >
        <p>Se enviará un correo a {cuantos(resumen.faltan.length, "equipo", "equipos")}.</p>
        <p className="text-sm text-claro/80">Quienes ya recibieron este recordatorio no volverán a recibirlo.</p>
      </Confirmar>
    </>
  );
}

function EstadoVacio({ ver, termino }: { ver?: FiltroEntregas; termino: boolean }) {
  if (!ver) {
    return (
      <Vacio titulo="Todavía no hay entregas">
        <p>Cuando haya equipos confirmados y suban su proyecto, aparecerán aquí.</p>
      </Vacio>
    );
  }
  if (ver === "entrego") {
    return (
      <Vacio titulo="Ningún equipo ha entregado todavía">
        <IrA href="/admin/entregas">Ver todos</IrA>
      </Vacio>
    );
  }
  if (ver === "falta") {
    return termino ? (
      <Vacio titulo="El plazo ya terminó">
        <p>Los equipos que no entregaron aparecen en «Fuera de plazo».</p>
        <IrA href="/admin/entregas?ver=fuera">Ver fuera de plazo</IrA>
      </Vacio>
    ) : (
      <Vacio titulo="No falta ningún equipo">
        <p>Todos los equipos confirmados ya entregaron su proyecto.</p>
        <IrA href="/admin/entregas">Ver todos</IrA>
      </Vacio>
    );
  }
  return termino ? (
    <Vacio titulo="Ningún equipo quedó fuera de plazo">
      <p>Todos los equipos confirmados entregaron antes del cierre.</p>
      <IrA href="/admin/entregas">Ver todos</IrA>
    </Vacio>
  ) : (
    <Vacio titulo="El plazo todavía no termina">
      <p>Quienes aún no entregan aparecen en «Falta».</p>
      <IrA href="/admin/entregas?ver=falta">Ver quienes faltan</IrA>
    </Vacio>
  );
}

function PanelRevision({
  grupo,
  entregaIdInicial,
  cerrar,
  listo,
}: {
  grupo: GrupoEquipo;
  entregaIdInicial: string;
  cerrar: () => void;
  listo: () => void;
}) {
  const [entregaId, setEntregaId] = useState(entregaIdInicial);
  const entrega = grupo.versiones.find((v) => v.id === entregaId) ?? grupo.ultima;
  const esUltima = entrega.id === grupo.ultima.id;

  const [notas, setNotas] = useState(entrega.notas ?? "");
  const [revisada, setRevisada] = useState(Boolean(entrega.revisado_en));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [cargandoPdf, setCargandoPdf] = useState(false);
  const [errorPdf, setErrorPdf] = useState<string | null>(null);
  const solicitudPdf = useRef(0);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const conCambios = notas !== (entrega.notas ?? "") || revisada !== Boolean(entrega.revisado_en);

  function cambiarVersion(nueva: Entrega) {
    solicitudPdf.current += 1;
    setEntregaId(nueva.id);
    setNotas(nueva.notas ?? "");
    setRevisada(Boolean(nueva.revisado_en));
    setError(null);
    setPdfUrl(null);
    setErrorPdf(null);
    setCargandoPdf(false);
  }

  async function alternarPdf() {
    if (pdfUrl) {
      solicitudPdf.current += 1;
      setPdfUrl(null);
      return;
    }
    const numero = solicitudPdf.current + 1;
    solicitudPdf.current = numero;
    setCargandoPdf(true);
    setErrorPdf(null);
    try {
      const respuesta = await fetch(`/api/admin/entregas/${encodeURIComponent(entrega.id)}/presentacion`);
      if (solicitudPdf.current !== numero) return;
      if (!respuesta.ok) {
        let cuerpo: unknown = null;
        try {
          cuerpo = await respuesta.json();
        } catch {
          cuerpo = null;
        }
        setErrorPdf(comoError(cuerpo).mensaje);
        setCargandoPdf(false);
        return;
      }
      const archivo = await respuesta.blob();
      if (solicitudPdf.current !== numero) return;
      setPdfUrl(URL.createObjectURL(archivo));
    } catch {
      if (solicitudPdf.current === numero) setErrorPdf("No pudimos descargar la presentación.");
    }
    if (solicitudPdf.current === numero) setCargandoPdf(false);
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    setOcupado(true);
    setError(null);
    const fallo = await enviar(
      api.PATCH("/api/admin/entregas/{entrega_id}", {
        params: { path: { entrega_id: entrega.id } },
        body: { notas, revisada },
      }),
    );
    setOcupado(false);
    if (fallo) {
      setError(fallo);
      if (fallo.campo === "notas") enfocar("notas");
      return;
    }
    listo();
  }

  const errorGeneral = error && error.campo !== "notas" ? error.mensaje : null;

  return (
    <Lateral
      titulo={`${grupo.equipo} (${grupo.codigo})`}
      abierto
      cerrar={cerrar}
      conCambios={conCambios}
      ancho="sm:max-w-2xl"
      pie={
        <Boton type="submit" form="revision" disabled={ocupado || !conCambios}>
          {ocupado ? "Guardando…" : "Guardar revisión"}
        </Boton>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-claro/80">
            Versión {entrega.version} · Recibida el <time dateTime={entrega.entregado_en}>{fechaHora(entrega.entregado_en)}</time>
          </p>
          <Etiqueta tono={entrega.revisado_en ? "bien" : "atencion"}>
            {entrega.revisado_en ? `Revisada (${fechaCorta(entrega.revisado_en)})` : "Sin revisar"}
          </Etiqueta>
        </div>

        {grupo.versiones.length > 1 && (
          <div className="space-y-2">
            <Elegir
              id="version-entrega"
              etiqueta="Versión de la entrega"
              opciones={grupo.versiones.map((v, i) => ({
                id: v.id,
                nombre: `Versión ${v.version}${i === 0 ? " (última)" : ""}`,
                detalle: fechaCorta(v.entregado_en),
              }))}
              valor={entrega.id}
              cambiar={(id) => {
                const elegida = grupo.versiones.find((v) => v.id === id);
                if (elegida) cambiarVersion(elegida);
              }}
            />
            {!esUltima && (
              <p className="text-sm text-ambar">
                Estás viendo una versión anterior. La entrega vigente es la versión {grupo.ultima.version}.
              </p>
            )}
          </div>
        )}

        <section className="space-y-3 rounded-lg border border-brillo/40 bg-marino/50 p-4">
          <h3 className="text-sm font-semibold text-claro/75">Enlaces y presentación</h3>
          <div className="flex flex-wrap gap-3">
            <a
              href={entrega.repositorio_url}
              target="_blank"
              rel="noopener noreferrer"
              className={claseBoton("claro")}
            >
              Repositorio
            </a>
            {entrega.proyecto_url && (
              <a
                href={entrega.proyecto_url}
                target="_blank"
                rel="noopener noreferrer"
                className={claseBoton("claro")}
              >
                Proyecto
              </a>
            )}
            {entrega.presentacion_url && (
              <a
                href={entrega.presentacion_url}
                target="_blank"
                rel="noopener noreferrer"
                className={claseBoton("claro")}
              >
                Presentación
              </a>
            )}
            {entrega.tiene_pdf && (
              <Boton tono="claro" disabled={cargandoPdf} onClick={() => void alternarPdf()}>
                {pdfUrl ? "Ocultar PDF" : cargandoPdf ? "Cargando PDF…" : "Ver presentación (PDF)"}
              </Boton>
            )}
          </div>

          {errorPdf && <Mensaje error>{errorPdf}</Mensaje>}

          {pdfUrl && (
            <div className="space-y-2 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">Presentación en PDF</p>
                <a
                  href={`/api/admin/entregas/${encodeURIComponent(entrega.id)}/presentacion`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
                >
                  Abrir en otra pestaña
                </a>
              </div>
              <iframe
                src={pdfUrl}
                title={`Presentación de ${entrega.equipo}`}
                className="h-[60vh] w-full rounded-lg border border-brillo/30 bg-noche"
              />
            </div>
          )}
        </section>

        <CodigoEntregado entrega={entrega} />

        <form id="revision" onSubmit={guardar} noValidate className="space-y-4">
          <Campo id="notas" etiqueta="Notas" error={error?.campo === "notas" ? error.mensaje : null}>
            {(p) => (
              <textarea
                {...p}
                rows={4}
                value={notas}
                onChange={(e) => {
                  setNotas(e.target.value);
                  setError(null);
                }}
              />
            )}
          </Campo>

          <label htmlFor="revisada" className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              id="revisada"
              type="checkbox"
              className="size-5 shrink-0 accent-ambar"
              checked={revisada}
              onChange={(e) => {
                setRevisada(e.target.checked);
                setError(null);
              }}
            />
            <span>Revisada</span>
          </label>

          {errorGeneral && <Mensaje error>{errorGeneral}</Mensaje>}
        </form>
      </div>
    </Lateral>
  );
}
