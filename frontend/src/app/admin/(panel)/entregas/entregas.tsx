"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { api, comoError, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { fechaCorta } from "@/lib/formato";

type Entrega = Esquemas["EntregaAdmin"];

function FilaEntrega({ entrega }: { entrega: Entrega }) {
  const router = useRouter();
  const [notas, setNotas] = useState(entrega.notas ?? "");
  const [revisada, setRevisada] = useState(Boolean(entrega.revisado_en));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [cargandoPdf, setCargandoPdf] = useState(false);
  const [errorPdf, setErrorPdf] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  async function alternarPdf() {
    if (pdfUrl) {
      setPdfUrl(null);
      return;
    }
    setCargandoPdf(true);
    setErrorPdf(null);
    try {
      const respuesta = await fetch(
        `/api/admin/entregas/${encodeURIComponent(entrega.id)}/presentacion`,
      );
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
      setPdfUrl(URL.createObjectURL(archivo));
    } catch {
      setErrorPdf("No pudimos descargar la presentación.");
    }
    setCargandoPdf(false);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(
      api.PATCH("/api/admin/entregas/{entrega_id}", {
        params: { path: { entrega_id: entrega.id } },
        body: { notas, revisada },
      }),
    );
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setExito("Revisión guardada.");
    router.refresh();
  }

  const errorGeneral = error && error.campo !== "notas" ? error.mensaje : null;

  return (
    <article className="space-y-4 border-b border-brillo/30 pb-6">
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold">
            {entrega.equipo} <span className="font-normal text-claro/75">({entrega.codigo})</span>
          </h2>
          <span className="font-semibold">
            {entrega.revisado_en ? `Revisada (${fechaCorta(entrega.revisado_en)})` : "Sin revisar"}
          </span>
        </div>
        <p className="text-sm text-claro/75">
          Versión {entrega.version} · Recibida: {fechaCorta(entrega.entregado_en)}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <a
          href={entrega.repositorio_url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline hover:text-ambar"
        >
          Repositorio
        </a>
        {entrega.proyecto_url && (
          <a
            href={entrega.proyecto_url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline hover:text-ambar"
          >
            Proyecto
          </a>
        )}
        {entrega.presentacion_url && (
          <a
            href={entrega.presentacion_url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline hover:text-ambar"
          >
            Presentación
          </a>
        )}
        {entrega.tiene_pdf && (
          <Boton tono="claro" disabled={cargandoPdf} onClick={() => void alternarPdf()}>
            {pdfUrl ? "Cerrar PDF" : cargandoPdf ? "Cargando PDF..." : "Ver presentación (PDF)"}
          </Boton>
        )}
      </div>

      {errorPdf && <Mensaje error>{errorPdf}</Mensaje>}

      {pdfUrl && (
        <div className="space-y-2 border border-brillo/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">Presentación en PDF de {entrega.equipo}</p>
            <Boton tono="claro" onClick={() => setPdfUrl(null)}>
              Cerrar
            </Boton>
          </div>
          <iframe
            src={pdfUrl}
            title={`Presentación de ${entrega.equipo}`}
            className="h-[70vh] w-full border border-brillo/30"
          />
        </div>
      )}

      <form onSubmit={(e) => void guardar(e)} className="space-y-4">
        <Campo
          id={`entrega-${entrega.id}-notas`}
          etiqueta="Notas"
          error={error?.campo === "notas" ? error.mensaje : null}
        >
          {(props) => (
            <textarea
              {...props}
              rows={3}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
            />
          )}
        </Campo>

        <div className="flex flex-wrap items-center gap-4">
          <label htmlFor={`entrega-${entrega.id}-revisada`} className="inline-flex min-h-11 items-center gap-3">
            <input
              id={`entrega-${entrega.id}-revisada`}
              type="checkbox"
              className="size-5 shrink-0 accent-ambar"
              checked={revisada}
              onChange={(e) => setRevisada(e.target.checked)}
            />
            <span>Revisada</span>
          </label>

          <Boton type="submit" disabled={enviando}>
            Guardar revisión
          </Boton>
        </div>

        {errorGeneral && <Mensaje error>{errorGeneral}</Mensaje>}
        {exito && <Mensaje>{exito}</Mensaje>}
      </form>
    </article>
  );
}

export function PanelEntregas({ entregas }: { entregas: Entrega[] }) {
  if (entregas.length === 0) {
    return <p className="text-claro/75">Todavía no hay entregas registradas.</p>;
  }

  return (
    <div className="space-y-6">
      {entregas.map((entrega) => (
        <FilaEntrega key={entrega.id} entrega={entrega} />
      ))}
    </div>
  );
}
