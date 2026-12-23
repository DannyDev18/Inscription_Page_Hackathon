"use client";

import { useRef } from "react";
import { Corazon } from "@/components/tejido/Dibujos";
import { CON_MOVIMIENTO, gsap, ScrollTrigger, useGSAP } from "./gsap";

/** El corazón se teje fila por fila una sola vez, al cargar. */
export function CorazonInicial({ className }: { className?: string }) {
  const zona = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(CON_MOVIMIENTO, () => {
        // La clase lo esconde solo hasta aquí; si este código no llega, el CSS lo muestra igual
        zona.current?.classList.remove("por-tejer");
        gsap.from("[data-fila]", {
          x: (i) => (i % 2 ? 60 : -60),
          opacity: 0,
          duration: 0.7,
          ease: "power3.out",
          stagger: 0.045,
        });
      });
      // Las letras cambian la altura de la página: se recalculan las posiciones al llegar
      void document.fonts.ready.then(() => ScrollTrigger.refresh());
    },
    { scope: zona },
  );

  return (
    <div ref={zona} className="por-tejer">
      <Corazon className={className} />
    </div>
  );
}
