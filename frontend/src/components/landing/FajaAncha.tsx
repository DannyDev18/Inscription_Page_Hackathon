"use client";

import { useRef } from "react";
import { FajaPorTramos } from "@/components/tejido/Dibujos";
import { CON_MOVIMIENTO, gsap, useGSAP } from "./gsap";

/** Una faja que se teje a lo ancho mientras se avanza. */
export function FajaAncha({ nombre }: { nombre: string }) {
  const zona = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(CON_MOVIMIENTO, () => {
        gsap.from("[data-tramo]", {
          y: (i) => (i % 2 ? 50 : -50),
          opacity: 0,
          ease: "none",
          stagger: 0.25,
          scrollTrigger: { trigger: zona.current, start: "top bottom", end: "top 35%", scrub: 1 },
        });
      });
    },
    { scope: zona },
  );

  return (
    <div ref={zona} className="overflow-hidden">
      <FajaPorTramos nombre={nombre} tramos={12} className="h-auto w-[200%] max-w-none sm:w-full" />
    </div>
  );
}
