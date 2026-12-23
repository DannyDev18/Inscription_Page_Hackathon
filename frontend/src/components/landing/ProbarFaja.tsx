"use client";

import { useState } from "react";
import { Faja } from "@/components/tejido/Dibujos";
import { Campo } from "@/components/ui";

/** Escribe un nombre y mira la faja que tendría ese equipo. */
export function ProbarFaja({ maximo }: { maximo: number }) {
  const [nombre, setNombre] = useState("");
  const [personas, setPersonas] = useState(maximo);

  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
        <Campo id="probar-nombre" etiqueta="Nombre de tu equipo">
          {(p) => (
            <input
              {...p}
              value={nombre}
              maxLength={40}
              autoComplete="off"
              onChange={(e) => setNombre(e.target.value)}
            />
          )}
        </Campo>
        <Campo id="probar-personas" etiqueta="Personas">
          {(p) => (
            <select {...p} value={personas} onChange={(e) => setPersonas(Number(e.target.value))}>
              {Array.from({ length: maximo }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          )}
        </Campo>
      </div>
      <Faja nombre={nombre.trim() || "Hatary Shunko"} integrantes={personas} className="h-auto w-full" />
    </div>
  );
}
