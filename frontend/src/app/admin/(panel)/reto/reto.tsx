"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { api, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { fechaHora } from "@/lib/formato";

type Reto = Esquemas["RetoAdmin"];

const CAMPOS_RETO = new Set(["titulo", "cuerpo"]);

export function PanelReto({ reto }: { reto: Reto | null }) {
  const router = useRouter();
  const [titulo, setTitulo] = useState(reto?.titulo ?? "");
  const [cuerpo, setCuerpo] = useState(reto?.cuerpo ?? "");
  const [enviando, setEnviando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const liberado = Boolean(reto?.liberado_en);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(api.PUT("/api/admin/reto", { body: { titulo, cuerpo } }));
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setExito(
      liberado
        ? "Cambios guardados. Los equipos confirmados ya ven la versión actualizada."
        : "Reto guardado.",
    );
    router.refresh();
  }

  async function liberar() {
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(api.POST("/api/admin/reto/liberar"));
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setConfirmando(false);
    setExito("Reto liberado. Se avisará por correo a los equipos confirmados.");
    router.refresh();
  }

  const errorGeneral = error && (!error.campo || !CAMPOS_RETO.has(error.campo)) ? error.mensaje : null;

  return (
    <div className="space-y-8">
      <div className="space-y-2 border-b border-brillo/30 pb-4">
        <p className="font-semibold">
          {reto?.liberado_en
            ? `Estado: Liberado el ${fechaHora(reto.liberado_en)}.`
            : reto
              ? "Estado: Sin liberar. Solo lo ven los organizadores."
              : "Estado: Todavía no se ha guardado un reto."}
        </p>
        {liberado && (
          <Mensaje>
            El reto ya fue liberado. Si guardas cambios, los equipos confirmados los verán de inmediato.
          </Mensaje>
        )}
      </div>

      <form onSubmit={(e) => void guardar(e)} className="space-y-4">
        <Campo
          id="reto-titulo"
          etiqueta="Título"
          error={error?.campo === "titulo" ? error.mensaje : null}
        >
          {(props) => (
            <input
              {...props}
              type="text"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
            />
          )}
        </Campo>

        <Campo
          id="reto-cuerpo"
          etiqueta="Descripción del reto"
          error={error?.campo === "cuerpo" ? error.mensaje : null}
        >
          {(props) => (
            <textarea
              {...props}
              rows={14}
              required
              value={cuerpo}
              onChange={(e) => setCuerpo(e.target.value)}
            />
          )}
        </Campo>

        {errorGeneral && <Mensaje error>{errorGeneral}</Mensaje>}
        {exito && <Mensaje>{exito}</Mensaje>}

        <div className="flex flex-wrap gap-3">
          <Boton type="submit" disabled={enviando}>
            {liberado ? "Guardar cambios" : "Guardar borrador"}
          </Boton>
        </div>
      </form>

      {!liberado && (
        <section className="space-y-4 border-t border-brillo/30 pt-6">
          <h2 className="text-2xl font-bold">Liberación</h2>
          {confirmando ? (
            <div className="space-y-4 border-2 border-alerta p-4">
              <p className="font-semibold">
                Lo verán todos los equipos confirmados y se les avisará por correo. No se puede deshacer.
              </p>
              <div className="flex flex-wrap gap-3">
                <Boton tono="peligro" disabled={enviando} onClick={() => void liberar()}>
                  Confirmar liberación
                </Boton>
                <Boton tono="claro" disabled={enviando} onClick={() => setConfirmando(false)}>
                  Cancelar
                </Boton>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Boton tono="peligro" disabled={enviando || !reto} onClick={() => setConfirmando(true)}>
                Liberar reto
              </Boton>
              {!reto && (
                <p className="text-sm text-claro/75">Guarda el reto primero para poder liberarlo.</p>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
