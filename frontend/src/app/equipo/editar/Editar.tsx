"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CamposDelEquipo, CamposPersonas } from "@/components/CamposEquipo";
import { Boton, claseBoton, Mensaje } from "@/components/ui";
import type { Catalogo } from "@/components/Universidad";
import { SinGuardar } from "@/components/Ventanas";
import { api, enviar } from "@/lib/api/navegador";
import { enfocar, useErrores } from "@/lib/errores";
import { type DatosEquipo, paraEnviar, validarEquipo, validarPersonas } from "@/lib/validar";

export function Editar({
  inicial,
  minimo,
  maximo,
  universidades,
}: {
  inicial: DatosEquipo;
  minimo: number;
  maximo: number;
  universidades: Catalogo;
}) {
  const router = useRouter();
  const [datos, setDatos] = useState(inicial);
  const { errores, tocar, limpiar, delServidor, comprobar } = useErrores({
    ...validarEquipo(datos),
    ...validarPersonas(datos, minimo),
  });
  const [fallo, setFallo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [guardado, setGuardado] = useState(false);
  function cambiar(cambios: Partial<DatosEquipo>) {
    setDatos({ ...datos, ...cambios });
    Object.keys(cambios).forEach((campo) => limpiar(campo));
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!comprobar()) return;
    setOcupado(true);
    const error = await enviar(api.PATCH("/api/equipo", { body: paraEnviar(datos) }));
    setOcupado(false);
    setFallo(error?.mensaje ?? null);
    delServidor(error);
    if (error?.campo) enfocar(error.campo);
    if (!error) {
      setGuardado(true);
      router.push("/equipo");
      router.refresh();
    }
  }

  return (
    <form onSubmit={guardar} noValidate className="space-y-8">
      <SinGuardar hay={!guardado && JSON.stringify(datos) !== JSON.stringify(inicial)} />
      {fallo && <Mensaje error>{fallo}</Mensaje>}
      <CamposDelEquipo datos={datos} errores={errores} cambiar={cambiar} tocar={tocar} universidades={universidades} />
      <CamposPersonas
        datos={datos}
        errores={errores}
        cambiar={cambiar}
        tocar={tocar}
        olvidarIntegrantes={() => limpiar("integrantes", true)}
        minimo={minimo}
        maximo={maximo}
      />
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
