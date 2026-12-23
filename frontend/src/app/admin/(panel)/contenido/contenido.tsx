"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { api, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";

type Contenido = Esquemas["Contenido"];

const FILAS_FORMATO: Record<Contenido["formato"], number> = {
  texto: 3,
  lista: 5,
  pares: 6,
};

const AYUDA_FORMATO: Record<Contenido["formato"], string | undefined> = {
  texto: undefined,
  lista: "Un elemento por línea.",
  pares: "Uno por línea, así: título | detalle",
};

function FormularioTexto({ texto }: { texto: Contenido }) {
  const router = useRouter();
  const [valor, setValor] = useState(texto.valor);
  const [confirmado, setConfirmado] = useState(texto.confirmado);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(
      api.PUT("/api/admin/contenido/{clave}", {
        params: { path: { clave: texto.clave } },
        body: { valor, confirmado },
      }),
    );
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setExito("Guardado.");
    router.refresh();
  }

  const errorGeneral = error && error.campo !== "valor" ? error.mensaje : null;

  return (
    <form onSubmit={(e) => void guardar(e)} className="space-y-4 border-b border-brillo/30 pb-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-claro/75">
          Estado: {texto.confirmado ? "Confirmado" : "Pendiente"}
        </p>
      </div>

      <Campo
        id={`contenido-${texto.clave}`}
        etiqueta={texto.etiqueta}
        ayuda={AYUDA_FORMATO[texto.formato]}
        error={error?.campo === "valor" ? error.mensaje : null}
      >
        {(props) => (
          <textarea
            {...props}
            rows={FILAS_FORMATO[texto.formato]}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
          />
        )}
      </Campo>

      <div className="flex flex-wrap items-center gap-4">
        <label
          htmlFor={`contenido-${texto.clave}-confirmado`}
          className="inline-flex min-h-11 items-center gap-3"
        >
          <input
            id={`contenido-${texto.clave}-confirmado`}
            type="checkbox"
            className="size-5 shrink-0 accent-ambar"
            checked={confirmado}
            onChange={(e) => setConfirmado(e.target.checked)}
          />
          <span>Confirmado: mostrar en la página</span>
        </label>

        <Boton type="submit" disabled={enviando}>
          Guardar
        </Boton>
      </div>

      {errorGeneral && <Mensaje error>{errorGeneral}</Mensaje>}
      {exito && <Mensaje>{exito}</Mensaje>}
    </form>
  );
}

export function PanelContenido({ textos }: { textos: Contenido[] }) {
  const pendientes = textos.filter((texto) => !texto.confirmado).length;

  return (
    <div className="space-y-6">
      <Mensaje>
        {pendientes === 0
          ? "Todos los textos están confirmados y visibles en la página."
          : pendientes === 1
            ? "Queda 1 texto pendiente por confirmar."
            : `Quedan ${pendientes} textos pendientes por confirmar.`}
      </Mensaje>

      {textos.length === 0 ? (
        <p className="text-claro/75">No hay textos configurados.</p>
      ) : (
        <div className="space-y-6">
          {textos.map((texto) => (
            <FormularioTexto key={texto.clave} texto={texto} />
          ))}
        </div>
      )}
    </div>
  );
}
