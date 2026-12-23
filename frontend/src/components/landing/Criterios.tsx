"use client";

import { useRef } from "react";
import { CON_MOVIMIENTO, gsap, useGSAP } from "./gsap";

const HILOS = ["bg-coch", "bg-turquesa", "bg-naranja", "bg-rosa", "bg-sol"];

/** Peso de cada criterio. Las barras crecen una vez. */
export function Criterios({ criterios }: { criterios: { titulo: string; detalle: string }[] }) {
  const zona = useRef<HTMLDListElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(CON_MOVIMIENTO, () => {
        gsap.from("[data-barra]", {
          scaleX: 0,
          duration: 0.9,
          ease: "power2.out",
          stagger: 0.08,
          scrollTrigger: { trigger: zona.current, start: "top 75%", once: true },
        });
      });
    },
    { scope: zona },
  );

  return (
    <dl ref={zona} className="space-y-5">
      {criterios.map(({ titulo, detalle }, i) => (
        <div key={titulo}>
          <div className="flex justify-between gap-4 text-lg">
            <dt>{titulo}</dt>
            <dd className="font-semibold">{detalle}</dd>
          </div>
          <div
            data-barra
            aria-hidden="true"
            className={`mt-1 h-3 origin-left ${HILOS[i % HILOS.length]}`}
            style={{ width: `${Math.min(100, parseFloat(detalle) || 0)}%` }}
          />
        </div>
      ))}
    </dl>
  );
}
