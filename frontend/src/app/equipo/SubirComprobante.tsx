"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CamposPago, formularioDePago, Progreso } from "@/components/CamposPago";
import { Boton, Mensaje } from "@/components/ui";
import { subir } from "@/lib/api/navegador";
import { enfocar, useErrores } from "@/lib/errores";
import { hoyEnEcuador } from "@/lib/formato";
import { type DatosPago, validarPago } from "@/lib/validar";

export function SubirComprobante() {
  const router = useRouter();
  const [pago, setPago] = useState<DatosPago>({ numero: "", fecha_pago: "" });
  const [archivo, setArchivo] = useState<File | null>(null);
  const [avance, setAvance] = useState<number | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const { errores, tocar, limpiar, delServidor, comprobar } = useErrores(validarPago(pago, archivo, hoyEnEcuador()));

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!comprobar() || !archivo || avance !== null) return;
    setFallo(null);
    setAvance(0);
    const error = await subir("/api/equipo/comprobante", formularioDePago(pago, archivo), setAvance);
    setAvance(null);
    delServidor(error);
    if (error?.campo) enfocar(error.campo);
    else setFallo(error?.mensaje ?? null);
    if (!error) router.refresh();
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-5">
      <CamposPago
        pago={pago}
        archivo={archivo}
        errores={errores}
        cambiar={(cambios) => {
          setPago({ ...pago, ...cambios });
          Object.keys(cambios).forEach((campo) => limpiar(campo));
        }}
        elegir={(nuevo) => {
          setArchivo(nuevo);
          limpiar("archivo");
        }}
        tocar={tocar}
      />
      {fallo && <Mensaje error>{fallo}</Mensaje>}
      {avance !== null && <Progreso avance={avance} />}
      <Boton type="submit" disabled={avance !== null}>
        {avance === null ? "Enviar comprobante" : "Enviando…"}
      </Boton>
    </form>
  );
}
