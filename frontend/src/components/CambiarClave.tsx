"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, enviar } from "@/lib/api/navegador";
import { enfocar } from "@/lib/errores";
import { Clave, ClaveNueva, validarClaveNueva } from "./Clave";
import { Boton, claseBoton, Mensaje } from "./ui";

type Errores = { actual?: string; nueva?: string; repetida?: string };

/** Dentro del panel, y en el primer ingreso con la clave inicial, donde no se puede cancelar. */
export function CambiarClave({ correo, minimo, obligatorio }: { correo: string; minimo: number; obligatorio?: boolean }) {
  const router = useRouter();
  const vacias = { actual: "", nueva: "", repetida: "" };
  const [claves, setClaves] = useState(vacias);
  const [errores, setErrores] = useState<Errores>({});
  const [listo, setListo] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const cambiar = (cambios: Partial<typeof vacias>) => {
    setClaves({ ...claves, ...cambios });
    setErrores({});
    setListo(false);
  };

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const malos: Errores | null = claves.actual
      ? validarClaveNueva(claves.nueva, claves.repetida, minimo)
      : { actual: "Escribe tu contraseña actual." };
    if (malos) {
      setErrores(malos);
      return enfocar(Object.keys(malos)[0]);
    }
    setOcupado(true);
    const fallo = await enviar(api.POST("/api/sesion/clave", { body: { actual: claves.actual, nueva: claves.nueva } }));
    setOcupado(false);
    if (fallo) return setErrores({ [fallo.campo === "nueva" ? "nueva" : "actual"]: fallo.mensaje });
    if (obligatorio) router.replace("/admin");
    else {
      setClaves(vacias);
      setListo(true);
    }
    router.refresh();
  }

  return (
    <form onSubmit={guardar} noValidate className="max-w-md space-y-5">
      <input type="hidden" name="username" autoComplete="username" value={correo} readOnly />
      <Clave id="actual" etiqueta="Contraseña actual" valor={claves.actual} cambiar={(actual) => cambiar({ actual })} error={errores.actual} />
      <ClaveNueva minimo={minimo} nueva={claves.nueva} repetida={claves.repetida} cambiar={cambiar} errores={errores} />
      {listo && <Mensaje>Contraseña cambiada. Se cerraron tus otras sesiones.</Mensaje>}
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" disabled={ocupado}>
          {ocupado ? "Guardando…" : "Cambiar contraseña"}
        </Boton>
        {!obligatorio && (
          <Link href="/admin" className={claseBoton("claro")}>
            Cancelar
          </Link>
        )}
      </div>
    </form>
  );
}
