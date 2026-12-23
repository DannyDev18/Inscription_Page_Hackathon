"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { api, enviar } from "@/lib/api/navegador";

export function IngresoAdmin() {
  const router = useRouter();
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [codigo, setCodigo] = useState("");
  const [pideCodigo, setPideCodigo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function entrar(evento: React.FormEvent) {
    evento.preventDefault();
    setOcupado(true);
    const cuerpo = { correo, clave, codigo: pideCodigo ? codigo : null };
    const fallo = await enviar(api.POST("/api/sesion/admin", { body: cuerpo }));
    setOcupado(false);
    if (fallo?.codigo === "codigo_requerido") {
      setPideCodigo(true);
      return setError(null);
    }
    setError(fallo?.mensaje ?? null);
    if (!fallo) {
      router.replace("/admin");
      router.refresh();
    }
  }

  return (
    <form onSubmit={entrar} className="space-y-5">
      <Campo id="correo" etiqueta="Correo">
        {(p) => (
          <input
            {...p}
            type="email"
            autoComplete="username"
            required
            readOnly={pideCodigo}
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
        )}
      </Campo>
      <Campo id="clave" etiqueta="Contraseña">
        {(p) => (
          <input
            {...p}
            type="password"
            autoComplete="current-password"
            required
            readOnly={pideCodigo}
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
        )}
      </Campo>
      {pideCodigo && (
        <Campo id="codigo" etiqueta="Código" ayuda="Te lo enviamos al correo. Vale por unos minutos.">
          {(p) => (
            <input
              {...p}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              autoFocus
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
            />
          )}
        </Campo>
      )}
      {error && <Mensaje error>{error}</Mensaje>}
      <Boton type="submit" disabled={ocupado}>
        {ocupado ? "Entrando…" : "Entrar"}
      </Boton>
    </form>
  );
}
