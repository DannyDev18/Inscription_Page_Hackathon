"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Boton, Campo } from "@/components/ui";
import { api, type ErrorApi, enviar } from "@/lib/api/navegador";

export function CambiarClave({ correo }: { correo: string }) {
  const router = useRouter();
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [error, setError] = useState<ErrorApi | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    setOcupado(true);
    const fallo = await enviar(api.POST("/api/sesion/clave", { body: { actual, nueva } }));
    setOcupado(false);
    setError(fallo);
    if (!fallo) {
      router.replace("/admin");
      router.refresh();
    }
  }

  return (
    <form onSubmit={guardar} className="space-y-5">
      <input type="hidden" name="username" autoComplete="username" value={correo} readOnly />
      <Campo id="actual" etiqueta="Contraseña actual" error={error?.campo === "nueva" ? null : error?.mensaje}>
        {(p) => (
          <input
            {...p}
            type="password"
            autoComplete="current-password"
            required
            value={actual}
            onChange={(e) => setActual(e.target.value)}
          />
        )}
      </Campo>
      <Campo
        id="nueva"
        etiqueta="Contraseña nueva"
        ayuda="12 caracteres o más. Una frase larga funciona bien."
        error={error?.campo === "nueva" ? error.mensaje : null}
      >
        {(p) => (
          <input
            {...p}
            type="password"
            autoComplete="new-password"
            required
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
          />
        )}
      </Campo>
      <Boton type="submit" disabled={ocupado}>
        {ocupado ? "Guardando…" : "Guardar"}
      </Boton>
    </form>
  );
}
