"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Clave } from "@/components/Clave";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { api, enviar } from "@/lib/api/navegador";
import { enfocar } from "@/lib/errores";
import { ERROR_CORREO, esCorreo } from "@/lib/validar";

/** Entrada al panel. Con código por correo, el servidor lo pide después de comprobar la contraseña. */
export function IngresoAdmin() {
  const router = useRouter();
  const [paso, setPaso] = useState<"clave" | "codigo" | "recuperar" | "enviado">("clave");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [malCorreo, setMalCorreo] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const ir = (nuevo: typeof paso) => {
    setPaso(nuevo);
    setError(null);
  };

  async function enviarPaso(evento: React.FormEvent) {
    evento.preventDefault();
    if (!esCorreo(correo.trim())) {
      setMalCorreo(true);
      return enfocar("correo");
    }
    setOcupado(true);
    setError(null);
    if (paso === "recuperar") {
      const fallo = await enviar(api.POST("/api/sesion/recuperar", { body: { correo } }));
      setOcupado(false);
      return fallo ? setError(fallo.mensaje) : ir("enviado");
    }
    const cuerpo = { correo, clave, codigo: paso === "codigo" ? codigo : null };
    const fallo = await enviar(api.POST("/api/sesion/admin", { body: cuerpo }));
    setOcupado(false);
    if (fallo?.codigo === "codigo_requerido") return ir("codigo");
    if (fallo) return setError(fallo.mensaje);
    router.replace("/admin");
    router.refresh();
  }

  if (paso === "enviado") {
    return (
      <div className="space-y-5">
        <Mensaje>
          Si {correo.trim()} tiene una cuenta activa, le llegará un enlace para crear otra contraseña. Revisa también el correo no deseado.
        </Mensaje>
        <Boton tono="claro" onClick={() => ir("clave")}>
          Volver a entrar
        </Boton>
      </div>
    );
  }
  return (
    <form onSubmit={enviarPaso} noValidate className="space-y-5">
      {paso === "recuperar" && <p>Escribe tu correo y te enviaremos un enlace para crear otra contraseña.</p>}
      <Campo id="correo" etiqueta="Correo" error={malCorreo ? ERROR_CORREO : null}>
        {(p) => (
          <input
            {...p}
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            maxLength={254}
            readOnly={paso === "codigo"}
            value={correo}
            onChange={(e) => {
              setCorreo(e.target.value);
              setMalCorreo(false);
            }}
          />
        )}
      </Campo>
      {paso !== "recuperar" && <Clave id="clave" etiqueta="Contraseña" valor={clave} cambiar={setClave} soloLectura={paso === "codigo"} />}
      {paso === "codigo" && (
        <Campo id="codigo" etiqueta="Código" ayuda="Te lo enviamos al correo. Vale por unos minutos.">
          {(p) => (
            <input
              {...p}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
            />
          )}
        </Campo>
      )}
      {error && <Mensaje error>{error}</Mensaje>}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Boton type="submit" disabled={ocupado || (paso !== "recuperar" && !clave) || (paso === "codigo" && !codigo)}>
          {ocupado ? "Un momento…" : paso === "recuperar" ? "Enviar enlace" : "Entrar"}
        </Boton>
        <button
          type="button"
          onClick={() => ir(paso === "clave" ? "recuperar" : "clave")}
          className="min-h-11 cursor-pointer underline underline-offset-4"
        >
          {paso === "clave" ? "¿Olvidaste tu contraseña?" : "Volver"}
        </button>
      </div>
    </form>
  );
}
