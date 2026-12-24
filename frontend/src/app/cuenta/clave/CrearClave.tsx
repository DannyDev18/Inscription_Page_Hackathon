"use client";

import { useEffect, useState } from "react";
import { ClaveNueva, validarClaveNueva } from "@/components/Clave";
import { Boton, Mensaje } from "@/components/ui";
import { api, comoError, enviar, type Esquemas } from "@/lib/api/navegador";
import { enfocar } from "@/lib/errores";

const INCOMPLETO = { codigo: "enlace_incompleto", mensaje: "Este enlace está incompleto. Ábrelo desde el correo que recibiste." };

/** El enlace llega después de la almohadilla: así no queda en los registros de ningún servidor. */
export function CrearClave() {
  const [cuenta, setCuenta] = useState<Esquemas["DatosEnlace"] | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [claves, setClaves] = useState({ nueva: "", repetida: "" });
  const [errores, setErrores] = useState<{ nueva?: string; repetida?: string }>({});
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    const enlace = location.hash.slice(1);
    const respuesta = enlace
      ? api.POST("/api/sesion/enlace", { body: { enlace } }).catch((error: unknown) => ({ data: undefined, error }))
      : Promise.resolve({ data: undefined, error: INCOMPLETO });
    respuesta.then(({ data, error }) => (data ? setCuenta(data) : setFallo(comoError(error).mensaje)));
  }, []);

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const malos = validarClaveNueva(claves.nueva, claves.repetida, cuenta!.clave_minimo);
    setErrores(malos ?? {});
    if (malos) return enfocar(Object.keys(malos)[0]);
    setOcupado(true);
    const error = await enviar(
      api.POST("/api/sesion/clave-nueva", { body: { enlace: location.hash.slice(1), clave: claves.nueva } }),
    );
    // Navegación completa: esa ruta pone la galleta del panel. replace quita el enlace usado del historial
    if (!error) return location.replace("/cuenta/panel");
    setOcupado(false);
    if (error.campo === "clave") setErrores({ nueva: error.mensaje });
    else setFallo(error.mensaje);
  }

  if (!cuenta) {
    return fallo ? (
      <div className="space-y-4">
        <Mensaje error>{fallo}</Mensaje>
        <p>Pide otro desde «¿Olvidaste tu contraseña?» en la entrada del panel, o a quien administra las cuentas.</p>
      </div>
    ) : (
      <p>Comprobando el enlace…</p>
    );
  }
  return (
    <form onSubmit={guardar} noValidate className="space-y-5">
      <p>
        Hola, {cuenta.nombre}. Tu cuenta es <strong className="break-all">{cuenta.correo}</strong>.
      </p>
      <input type="hidden" name="username" autoComplete="username" value={cuenta.correo} readOnly />
      <ClaveNueva
        minimo={cuenta.clave_minimo}
        {...claves}
        cambiar={(cambios) => {
          setClaves({ ...claves, ...cambios });
          setErrores({});
        }}
        errores={errores}
      />
      {fallo && <Mensaje error>{fallo}</Mensaje>}
      <Boton type="submit" disabled={ocupado}>
        {ocupado ? "Guardando…" : "Guardar y entrar"}
      </Boton>
    </form>
  );
}
