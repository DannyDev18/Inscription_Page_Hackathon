"use client";

import { useState } from "react";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { api, enviar } from "@/lib/api/navegador";

/** Escribir el código de 6 dígitos que llegó al correo. Al acertar queda abierta la sesión del líder. */
export function Codigo({
  correo,
  boton,
  alEntrar,
  cambiarCorreo,
}: {
  correo: string;
  boton: string;
  alEntrar: () => Promise<void> | void;
  cambiarCorreo: () => void;
}) {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function entrar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!/^\d{6}$/.test(codigo.trim())) return setError("Escribe los 6 dígitos del código.");
    setOcupado(true);
    setNota(null);
    const fallo = await enviar(api.POST("/api/sesion/lider", { body: { correo, codigo } }));
    setError(fallo?.mensaje ?? null);
    if (!fallo) await alEntrar();
    setOcupado(false);
  }

  async function reenviar() {
    setOcupado(true);
    const fallo = await enviar(api.POST("/api/sesion/codigo", { body: { correo } }));
    setError(fallo?.mensaje ?? null);
    setNota(fallo ? null : "Enviamos otro código. El anterior ya no sirve.");
    setOcupado(false);
  }

  return (
    <form onSubmit={entrar} className="space-y-5" noValidate>
      <p>
        Enviamos un código de 6 dígitos a <strong className="break-all">{correo}</strong>. Si no llega en un minuto,
        revisa el correo no deseado.
      </p>
      <Campo id="codigo" etiqueta="Código" error={error}>
        {(p) => (
          <input
            {...p}
            className={`${p.className} max-w-48 text-2xl tracking-widest`}
            value={codigo}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            onChange={(e) => setCodigo(e.target.value)}
          />
        )}
      </Campo>
      <Mensaje>{nota}</Mensaje>
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" disabled={ocupado}>
          {ocupado ? "Un momento…" : boton}
        </Boton>
        <Boton tono="claro" disabled={ocupado} onClick={reenviar}>
          Enviar otro código
        </Boton>
        <Boton tono="claro" disabled={ocupado} onClick={cambiarCorreo}>
          Cambiar el correo
        </Boton>
      </div>
    </form>
  );
}
