"use client";

import { useState } from "react";

/** Copia un dato y lo confirma. Si el navegador no lo permite, el dato sigue a la vista para copiarlo a mano. */
export function Copiar({ texto, que }: { texto: string; que: string }) {
  const [listo, setListo] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setListo(true);
      setTimeout(() => setListo(false), 2500);
    } catch {
      setListo(false);
    }
  }
  return (
    <button
      type="button"
      onClick={copiar}
      aria-label={`Copiar: ${que}`}
      className="min-h-11 shrink-0 cursor-pointer px-2 text-sm font-semibold underline underline-offset-4"
    >
      <span role="status">{listo ? "Copiado" : "Copiar"}</span>
    </button>
  );
}

/** Los datos para pagar, uno por fila. Una línea sin nombre se muestra tal cual. */
export function DatosDePago({ datos }: { datos: { titulo: string; detalle: string }[] }) {
  return (
    <dl className="divide-y divide-brillo/30 rounded-lg border-2 border-brillo/30">
      {datos.map(({ titulo, detalle }, i) => (
        <div key={i} className="flex items-center justify-between gap-4 px-4 py-2">
          <div className="min-w-0">
            <dt className={detalle ? "text-sm text-claro/75" : "font-semibold break-words"}>{titulo}</dt>
            {detalle && <dd className="font-semibold break-words">{detalle}</dd>}
          </div>
          {detalle && <Copiar texto={detalle} que={titulo} />}
        </div>
      ))}
    </dl>
  );
}
