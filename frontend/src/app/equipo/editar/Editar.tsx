"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CamposDelEquipo, CamposPersonas } from "@/components/CamposEquipo";
import { Boton, claseBoton, Mensaje } from "@/components/ui";
import { api, enviar } from "@/lib/api/navegador";
import { type DatosEquipo, type Errores, paraEnviar, validarEquipo, validarPersonas } from "@/lib/validar";

export function Editar({
  inicial,
  minimo,
  maximo,
  universidades,
}: {
  inicial: DatosEquipo;
  minimo: number;
  maximo: number;
  universidades: string[];
}) {
  const router = useRouter();
  const [datos, setDatos] = useState(inicial);
  const [errores, setErrores] = useState<Errores>({});
  const [fallo, setFallo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cambiar = (cambios: Partial<DatosEquipo>) => setDatos({ ...datos, ...cambios });

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const nuevos = { ...validarEquipo(datos), ...validarPersonas(datos, minimo) };
    setErrores(nuevos);
    const primero = Object.keys(nuevos)[0];
    if (primero) return document.getElementById(primero)?.focus();
    setOcupado(true);
    const error = await enviar(api.PATCH("/api/equipo", { body: paraEnviar(datos) }));
    setOcupado(false);
    setFallo(error?.mensaje ?? null);
    if (error?.campo) setErrores({ [error.campo]: error.mensaje });
    if (!error) {
      router.push("/equipo");
      router.refresh();
    }
  }

  return (
    <form onSubmit={guardar} noValidate className="space-y-8">
      {fallo && <Mensaje error>{fallo}</Mensaje>}
      <CamposDelEquipo datos={datos} errores={errores} cambiar={cambiar} universidades={universidades} />
      <CamposPersonas datos={datos} errores={errores} cambiar={cambiar} maximo={maximo} />
      <p>El correo del líder solo lo cambia la organización.</p>
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" disabled={ocupado}>
          {ocupado ? "Guardando…" : "Guardar cambios"}
        </Boton>
        <Link href="/equipo" className={claseBoton("claro")}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
