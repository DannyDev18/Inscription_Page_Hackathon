"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ElegirArchivo } from "@/components/ElegirArchivo";
import { Boton } from "@/components/ui";
import { subir } from "@/lib/api/navegador";
import { validarArchivo } from "@/lib/validar";

export function SubirComprobante() {
  const router = useRouter();
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [avance, setAvance] = useState<number | null>(null);

  async function enviar() {
    if (!archivo) return setError("Sube el comprobante de pago.");
    const formulario = new FormData();
    formulario.append("archivo", archivo);
    setAvance(0);
    const fallo = await subir("/api/equipo/comprobante", formulario, setAvance);
    setAvance(null);
    setError(fallo?.mensaje ?? null);
    if (!fallo) router.refresh();
  }

  return (
    <div className="space-y-4">
      <ElegirArchivo
        id="archivo"
        etiqueta="Comprobante de pago"
        ayuda="JPG, PNG o PDF de hasta 5 MB. Si aparece un número de cuenta que no hace falta, puedes taparlo."
        acepta="image/jpeg,image/png,application/pdf"
        archivo={archivo}
        error={error}
        elegir={(nuevo) => {
          setArchivo(nuevo);
          setError(nuevo && validarArchivo(nuevo, 5));
        }}
      />
      <Boton disabled={avance !== null || Boolean(archivo && error)} onClick={enviar}>
        {avance === null ? "Enviar comprobante" : `Subiendo: ${avance} %`}
      </Boton>
    </div>
  );
}
