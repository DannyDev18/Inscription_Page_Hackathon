"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { restante } from "./tiempo";

/** Cuánto falta para el cierre de inscripciones, con la hora del servidor y no la del equipo de quien mira. */
export function CuentaRegresiva({ hasta, ahora }: { hasta: string; ahora: string }) {
  const [falta, setFalta] = useState(() => Date.parse(hasta) - Date.parse(ahora));
  const router = useRouter();
  const cerrada = falta <= 0;

  useEffect(() => {
    if (cerrada) return;
    const desfase = Date.parse(ahora) - Date.now();
    const reloj = setInterval(() => {
      const queda = Date.parse(hasta) - Date.now() - desfase;
      setFalta(queda);
      // Al vencer, el servidor dice qué toca mostrar ahora
      if (queda <= 0) router.refresh();
    }, 1000);
    return () => clearInterval(reloj);
  }, [hasta, ahora, cerrada, router]);

  if (cerrada) return <p className="text-xl font-bold text-ambar">Inscripciones cerradas</p>;
  const partes = restante(falta);
  return (
    <div role="timer" aria-label="Tiempo que queda para inscribirse" className="flex gap-x-5 sm:gap-x-7">
      {partes.map(([valor, unidad]) => (
        <span key={unidad} className="flex flex-col">
          <span className="font-titulo text-3xl leading-tight tabular-nums sm:text-4xl">{valor}</span>
          <span className="text-sm text-claro/80">{unidad}</span>
        </span>
      ))}
    </div>
  );
}
