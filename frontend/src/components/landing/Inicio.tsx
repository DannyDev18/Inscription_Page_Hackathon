"use client";

import { type ReactNode, useRef } from "react";
import { pulsaciones } from "@/components/teclas";
import { CON_MOVIMIENTO, gsap, ScrollTrigger, useGSAP } from "./gsap";

/** Al cargar, el teclado escribe el nombre del evento una vez y al final aparece la palabra a mano. */
export function Inicio({ escribe, className, children }: { escribe: string; className: string; children: ReactNode }) {
  const zona = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(CON_MOVIMIENTO, () => {
        // La clase esconde lo que falta escribir solo hasta aquí; si este código no llega, el CSS lo muestra igual
        zona.current?.classList.remove("por-teclear");
        gsap.set("[data-encendida]", { opacity: 0 });
        const linea = gsap.timeline({ delay: 0.3 });
        pulsaciones(escribe).forEach((id, i) => {
          const momento = i * 0.12;
          linea
            .to(`[data-tecla="${id}"]`, { y: 5, duration: 0.06, repeat: 1, yoyo: true }, momento)
            .to(`[data-luz="${id}"]`, { opacity: 1, duration: 0.06 }, momento);
        });
        linea.from("[data-mano]", { opacity: 0, x: -40, duration: 0.6, ease: "power3.out" }, ">-0.1");
      });
      // Las letras cambian la altura de la página: se recalculan las posiciones al llegar
      void document.fonts.ready.then(() => ScrollTrigger.refresh());
    },
    { scope: zona },
  );

  return (
    <section ref={zona} id="inicio" aria-label="Inicio" className={`por-teclear ${className}`}>
      {children}
    </section>
  );
}
