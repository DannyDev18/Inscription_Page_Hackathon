"use client";

import { type CSSProperties, useRef } from "react";
import c from "./cine.module.css";
import { animar, entrar, gsap, useGSAP } from "./movimiento";

export type Paso = { titulo: string; texto: string };

/** Tres pasos, uno a la vez, mientras el teclado escribe la palabra de cada uno. */
export function ComoFunciona({ pasos, introduccion }: { pasos: Paso[]; introduccion: string }) {
  const zona = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      animar({
        amplia: () => {
          const linea = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: zona.current, start: "top 12%", end: "bottom bottom", scrub: 1 },
          });
          const fichas = gsap.utils.toArray<HTMLElement>("[data-paso]");
          fichas.forEach((ficha, i) => {
            const partes = ficha.querySelectorAll("[data-linea]");
            if (i > 0) linea.fromTo(partes, { yPercent: 110 }, { yPercent: 0, duration: 0.14, stagger: 0.02 }, i - 0.09);
            if (i < fichas.length - 1) linea.to(partes, { yPercent: -110, duration: 0.1, stagger: 0.015 }, i + 0.85);
          });
          linea.set({}, {}, fichas.length);
          entrar("[data-cabeza], [data-paso]:first-child > *", zona.current, "top 55%");
        },
        sencilla: () => gsap.utils.toArray<HTMLElement>("[data-paso]").forEach((ficha) => entrar(ficha, ficha, "top 88%")),
      });
    },
    { scope: zona },
  );

  return (
    <section
      ref={zona}
      id="que-es"
      data-escena="que-es"
      className={`${c.escena} ${c.alta}`}
      style={{ "--alto": "250svh", "--ancla": "8svh" } as CSSProperties}
    >
      <div className={`${c.cuadro} ${c.ventana} justify-start!`}>
        <div className={c.panel}>
          <div data-cabeza className="mb-6">
            <h2 className={`etiqueta ${c.rotulo}`}>Cómo funciona</h2>
            <p className="mt-3 max-w-3xl text-lg">{introduccion}</p>
          </div>
          <ol className={c.pasos}>
            {pasos.map(({ titulo, texto }, i) => (
              <li key={titulo} data-paso className="flex gap-6 lg:gap-12">
                <span className="shrink-0 overflow-hidden">
                  <span data-linea aria-hidden="true" className={`${c.numero} block`}>
                    {i + 1}
                  </span>
                </span>
                <div className="self-center">
                  <h3 className="overflow-hidden">
                    <span data-linea className={`${c.grande} block`}>
                      {titulo}
                    </span>
                  </h3>
                  <div className="overflow-hidden">
                    <p data-linea className="mt-2 max-w-md text-lg">
                      {texto}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
