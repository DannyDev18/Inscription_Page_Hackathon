"use client";

import { useRef } from "react";
import { Corazon } from "@/components/tejido/Dibujos";
import { ESCRITORIO, gsap, useGSAP } from "./gsap";

/** Momento principal: el corazón queda fijo, sus hilos se separan y vuelven a unirse al avanzar. */
export function QueEs({ pasos }: { pasos: { titulo: string; texto: string }[] }) {
  const zona = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(ESCRITORIO, () => {
        const [uno, dos, tres] = gsap.utils.toArray<HTMLElement>("[data-paso]");
        gsap.set([dos, tres], { opacity: 0.25 });
        gsap
          .timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: zona.current, start: "top top", end: "+=140%", pin: true, scrub: 1 },
          })
          .to("[data-hilo]", { x: (i) => (i - 2) * 34, y: (i) => Math.abs(i - 2) * -14, duration: 1 }, 0.15)
          .to(uno, { opacity: 0.25, duration: 0.3 }, 0.3)
          .to(dos, { opacity: 1, duration: 0.3 }, 0.3)
          .to("[data-hilo]", { x: 0, y: 0, duration: 1 }, 1.7)
          .to(dos, { opacity: 0.25, duration: 0.3 }, 2)
          .to(tres, { opacity: 1, duration: 0.3 }, 2)
          .to({}, { duration: 0.3 });
      });
    },
    { scope: zona },
  );

  return (
    <section
      ref={zona}
      id="que-es"
      className="grid items-center gap-12 overflow-hidden px-5 py-20 sm:px-10 lg:min-h-dvh lg:grid-cols-2 lg:gap-24 lg:px-16"
    >
      <div className="space-y-10">
        {pasos.map(({ titulo, texto }) => (
          <div key={titulo} data-paso>
            <h2 className="titulo-seccion">{titulo}</h2>
            <p className="mt-3 max-w-lg text-lg">{texto}</p>
          </div>
        ))}
      </div>
      <Corazon
        separarHilos={5}
        className="mx-auto h-auto w-full max-w-xs overflow-visible [--trama:var(--anil)] lg:max-w-md"
      />
    </section>
  );
}
