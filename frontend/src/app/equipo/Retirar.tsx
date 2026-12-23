"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Boton, Mensaje } from "@/components/ui";
import { api, enviar } from "@/lib/api/navegador";

export function Retirar() {
  const router = useRouter();
  const [seguro, setSeguro] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function retirar() {
    const fallo = await enviar(api.DELETE("/api/equipo"));
    setError(fallo?.mensaje ?? null);
    if (!fallo) router.refresh();
  }

  if (!seguro) {
    return (
      <button type="button" onClick={() => setSeguro(true)} className="min-h-11 text-alerta underline underline-offset-4">
        Retirar a mi equipo
      </button>
    );
  }
  return (
    <div className="max-w-md space-y-3">
      <p>
        Se borrarán los datos del equipo, los comprobantes y las entregas. No se puede deshacer. Si ya pagaste, la
        devolución la decide la organización.
      </p>
      {error && <Mensaje error>{error}</Mensaje>}
      <div className="flex flex-wrap gap-3">
        <Boton tono="peligro" onClick={retirar}>
          Sí, retirar y borrar todo
        </Boton>
        <Boton tono="claro" onClick={() => setSeguro(false)}>
          No, seguir dentro
        </Boton>
      </div>
    </div>
  );
}
