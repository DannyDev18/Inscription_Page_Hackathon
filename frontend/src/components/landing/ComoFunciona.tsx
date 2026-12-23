"use client";

import { useRef } from "react";
import { Teclado } from "@/components/Teclado";
import { pulsaciones } from "@/components/teclas";
import { ESCRITORIO, gsap, useGSAP } from "./gsap";

export type Paso = { palabra: string; titulo: string; texto: string };

/** Momento principal: el teclado se endereza y escribe la palabra de cada paso mientras se avanza. */
export function ComoFunciona({ pasos, introduccion }: { pasos: Paso[]; introduccion: string }) {
  const zona = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(ESCRITORIO, () => {
        const textos = gsap.utils.toArray<HTMLElement>("[data-paso]");
        gsap.set("[data-luz]", { opacity: 0 });
        gsap.set(textos.slice(1), { opacity: 0.35 });
        const linea = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: zona.current, start: "top top", end: "+=170%", pin: true, scrub: 1 },
        });
        linea.from("[data-plano]", { rotationX: 55, rotationZ: -14, scale: 0.8, duration: 1 }, 0);
        pasos.forEach(({ palabra }, i) => {
          const inicio = 0.5 + i * 1.5;
          const teclas = pulsaciones(palabra);
          teclas.forEach((id, j) => {
            const momento = inicio + (j * 0.8) / teclas.length;
            linea
              .to(`[data-tecla="${id}"]`, { y: 5, duration: 0.06, repeat: 1, yoyo: true }, momento)
              .to(`[data-luz="${id}"]`, { opacity: 1, duration: 0.06 }, momento);
          });
          if (i === pasos.length - 1) return;
          linea
            .to(teclas.map((id) => `[data-luz="${id}"]`).join(), { opacity: 0, duration: 0.15 }, inicio + 1.25)
            .to(textos[i], { opacity: 0.35, duration: 0.2 }, inicio + 1.3)
            .to(textos[i + 1], { opacity: 1, duration: 0.2 }, inicio + 1.3);
        });
        linea.to(textos, { opacity: 1, duration: 0.2 }, ">0.2").to({}, { duration: 0.2 });
      });
    },
    { scope: zona },
  );

  return (
    <section
      ref={zona}
      id="que-es"
      className="flex flex-col justify-center gap-10 overflow-hidden px-5 py-20 sm:px-10 lg:min-h-dvh lg:gap-8 lg:px-16 lg:py-8"
    >
      <div>
        <h2 className="etiqueta">Cómo funciona</h2>
        <p className="mt-4 max-w-3xl text-lg">{introduccion}</p>
      </div>
      <ol className="grid gap-8 lg:grid-cols-3 lg:gap-12">
        {pasos.map(({ titulo, texto }) => (
          <li key={titulo} data-paso>
            <h3 className="font-titulo text-3xl uppercase lg:text-4xl">{titulo}</h3>
            <p className="mt-2 max-w-md">{texto}</p>
          </li>
        ))}
      </ol>
      <div className="escena">
        <div data-plano className="mx-auto max-w-4xl">
          <Teclado texto={pasos[0].palabra} className="h-auto max-h-[46dvh] w-full" />
        </div>
      </div>
    </section>
  );
}
