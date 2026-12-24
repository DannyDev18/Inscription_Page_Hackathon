"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Codigo } from "@/components/Codigo";
import { Boton, Campo } from "@/components/ui";
import { api, enviar } from "@/lib/api/navegador";
import { ERROR_CORREO, esCorreo } from "@/lib/validar";

export function Ingreso() {
  const router = useRouter();
  const [correo, setCorreo] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function pedir(evento: React.FormEvent) {
    evento.preventDefault();
    if (!esCorreo(correo)) return setError(ERROR_CORREO);
    setOcupado(true);
    const fallo = await enviar(api.POST("/api/sesion/codigo", { body: { correo } }));
    setError(fallo?.mensaje ?? null);
    setEnviado(!fallo);
    setOcupado(false);
  }

  if (enviado) {
    return (
      <Codigo
        correo={correo.trim().toLowerCase()}
        boton="Entrar"
        cambiarCorreo={() => setEnviado(false)}
        alEntrar={() => {
          router.replace("/equipo");
          router.refresh();
        }}
      />
    );
  }
  return (
    <form onSubmit={pedir} className="space-y-5" noValidate>
      <Campo
        id="correo"
        etiqueta="Correo del líder"
        ayuda="Te enviaremos un código para entrar. No hace falta contraseña."
        error={error}
      >
        {(p) => (
          <input
            {...p}
            type="email"
            autoComplete="email"
            value={correo}
            onChange={(e) => {
              setCorreo(e.target.value);
              setError(null);
            }}
            maxLength={254}
          />
        )}
      </Campo>
      <Boton type="submit" disabled={ocupado}>
        {ocupado ? "Enviando…" : "Enviar código"}
      </Boton>
    </form>
  );
}
