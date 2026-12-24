"use client";

import { hoyEnEcuador } from "@/lib/formato";
import type { DatosPago, Errores } from "@/lib/validar";
import { CampoFecha } from "./CampoFecha";
import { ElegirArchivo } from "./ElegirArchivo";
import { Campo } from "./ui";

/** Número, fecha y archivo del pago: igual al inscribirse y al subir otro comprobante. */
export function CamposPago({
  pago,
  archivo,
  errores,
  cambiar,
  elegir,
  tocar,
}: {
  pago: DatosPago;
  archivo: File | null;
  errores: Errores;
  cambiar: (cambios: Partial<DatosPago>) => void;
  elegir: (archivo: File | null) => void;
  tocar: (campo: string) => void;
}) {
  return (
    <div className="space-y-5">
      <Campo
        id="numero"
        etiqueta="Número de comprobante"
        ayuda="El que aparece en el recibo de la transferencia o del depósito."
        error={errores.numero}
      >
        {(p) => (
          <input
            {...p}
            value={pago.numero}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => cambiar({ numero: e.target.value })}
            onBlur={() => tocar("numero")}
          />
        )}
      </Campo>
      <CampoFecha
        id="fecha_pago"
        etiqueta="Fecha del pago"
        valor={pago.fecha_pago}
        maximo={hoyEnEcuador()}
        cambiar={(fecha_pago) => cambiar({ fecha_pago })}
        alSalir={() => tocar("fecha_pago")}
        error={errores.fecha_pago}
      />
      <ElegirArchivo
        id="archivo"
        etiqueta="Comprobante de pago"
        ayuda="JPG, PNG o PDF de hasta 5 MB. Si aparece un número de cuenta que no hace falta, puedes taparlo."
        acepta="image/jpeg,image/png,application/pdf"
        archivo={archivo}
        error={errores.archivo}
        elegir={(nuevo) => {
          elegir(nuevo);
          if (nuevo) tocar("archivo");
        }}
      />
    </div>
  );
}

export function formularioDePago(pago: DatosPago, archivo: File) {
  const formulario = new FormData();
  formulario.append("numero", pago.numero);
  formulario.append("fecha_pago", pago.fecha_pago);
  formulario.append("archivo", archivo);
  return formulario;
}

export function Progreso({ avance }: { avance: number }) {
  return (
    <label className="block">
      Subiendo el comprobante: {avance} %
      <progress value={avance} max={100} className="block h-3 w-full accent-ambar" />
    </label>
  );
}
