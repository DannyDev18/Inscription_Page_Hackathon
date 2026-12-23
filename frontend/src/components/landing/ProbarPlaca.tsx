"use client";

import { useState } from "react";
import { Placa } from "@/components/Teclado";
import { Campo } from "@/components/ui";

/** Escribe un nombre y mira la placa que tendría ese equipo. */
export function ProbarPlaca() {
  const [nombre, setNombre] = useState("");
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,22rem)_1fr] lg:items-center lg:gap-16">
      <Campo id="probar-nombre" etiqueta="Nombre de tu equipo">
        {(p) => (
          <input {...p} value={nombre} maxLength={40} autoComplete="off" onChange={(e) => setNombre(e.target.value)} />
        )}
      </Campo>
      <Placa nombre={nombre.trim() || "Tu equipo"} />
    </div>
  );
}
