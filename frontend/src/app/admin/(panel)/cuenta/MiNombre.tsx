"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Boton, Campo } from "@/components/ui";
import { api, enviar } from "@/lib/api/navegador";

export function MiNombre({ nombre }: { nombre: string }) {
  const router = useRouter();
  const [valor, setValor] = useState(nombre);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const fallo = await enviar(api.PATCH("/api/sesion", { body: { nombre: valor } }));
    setError(fallo?.mensaje ?? null);
    setListo(!fallo);
    if (!fallo) router.refresh();
  }

  return (
    <form onSubmit={guardar} noValidate className="max-w-md space-y-4">
      <Campo id="nombre" etiqueta="Tu nombre" cuenta={[valor.length, 80]} error={error}>
        {(p) => (
          <input
            {...p}
            autoComplete="name"
            maxLength={80}
            value={valor}
            onChange={(e) => {
              setValor(e.target.value);
              setError(null);
              setListo(false);
            }}
          />
        )}
      </Campo>
      <div className="flex items-center gap-4">
        <Boton type="submit" tono="claro" disabled={valor.trim() === nombre}>
          Guardar nombre
        </Boton>
        <p role="status">{listo && "Nombre guardado."}</p>
      </div>
    </form>
  );
}
