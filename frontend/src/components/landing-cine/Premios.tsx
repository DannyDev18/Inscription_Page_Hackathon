"use client";

import { type CSSProperties, useRef } from "react";
import c from "./cine.module.css";
import { animar, entrar, gsap, useGSAP } from "./movimiento";

/** Se revelan del último al primero; el primer lugar llega al final, en ámbar. */
export function Premios({ premios }: { premios: { titulo: string; detalle: string }[] }) {
  const zona = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      animar({
        amplia: () => {
          entrar("[data-cabeza]", zona.current, "top 45%");
          const linea = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: zona.current, start: "top 22%", end: "bottom 108%", scrub: 1 },
          });
          gsap.utils
            .toArray<HTMLElement>("[data-premio]")
            .reverse()
            .forEach((premio, i) =>
              linea.fromTo(premio.querySelectorAll("[data-linea]"), { yPercent: 115 }, { yPercent: 0, duration: 0.55, stagger: 0.12 }, i),
            );
        },
        sencilla: () => gsap.utils.toArray<HTMLElement>("[data-premio], [data-cabeza]").forEach((premio) => entrar(premio, premio, "top 88%")),
      });
    },
    { scope: zona },
  );

  return (
    <section
      ref={zona}
      id="premios"
      data-escena="premios"
      className={`${c.escena} ${c.alta}`}
      style={{ "--alto": "150svh", "--ancla": "48svh" } as CSSProperties}
    >
      <div className={`${c.cuadro} ${c.ventana}`}>
        <div className={c.panel}>
          <h2 data-cabeza className={`etiqueta ${c.rotulo} mb-6`}>
            Premios
          </h2>
          <dl className={premios.length > 3 ? "space-y-4" : "space-y-8"}>
            {premios.map(({ titulo, detalle }, i) => (
              <div key={titulo} data-premio className={i === 0 ? "" : "md:max-w-[48%]"}>
                <dt className="overflow-hidden">
                  <span
                    data-linea
                    className={`block ${i === 0 ? `${c.gigante} text-ambar` : "font-titulo text-3xl leading-tight uppercase lg:text-5xl"}`}
                  >
                    {titulo}
                  </span>
                </dt>
                <dd className="overflow-hidden">
                  <span data-linea className={`mt-1 block md:max-w-[26rem] ${i === 0 ? "text-2xl font-semibold" : "text-lg"}`}>
                    {detalle}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
