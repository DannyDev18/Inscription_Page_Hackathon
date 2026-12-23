"use client";

import { type CSSProperties, useRef } from "react";
import c from "./cine.module.css";
import { estado } from "./estado";
import { animar, entrar, gsap, useGSAP } from "./movimiento";

export type Hito = { hora: string; fecha: string; detalle: string };

/** Un hito a la vez mientras la cámara recorre la línea de tiempo. En celular se pasa con el dedo. */
export function Agenda({ hitos }: { hitos: Hito[] }) {
  const zona = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      animar({
        amplia: () => {
          const fichas = gsap.utils.toArray<HTMLElement>("[data-hito]");
          const linea = gsap.timeline({
            defaults: { ease: "none" },
            // Los mismos límites con que la cámara va del primero al último
            scrollTrigger: { trigger: zona.current, start: () => `top+=${innerHeight * 0.08} top`, end: () => `bottom-=${innerHeight * 0.08} bottom`, scrub: 1 },
          });
          fichas.forEach((ficha, i) => {
            const partes = ficha.querySelectorAll("[data-linea]");
            if (i > 0) linea.fromTo(partes, { yPercent: 115 }, { yPercent: 0, duration: 0.3, stagger: 0.05 }, i - 0.4);
            if (i < fichas.length - 1) linea.to(partes, { yPercent: -115, duration: 0.3, stagger: 0.05 }, i + 0.2);
          });
          linea.set({}, {}, Math.max(0.01, fichas.length - 1));
          entrar("[data-cabeza], [data-hito]:first-child > *", zona.current, "top 45%");
        },
        sencilla: () => {
          entrar("[data-cabeza], [data-lista]", zona.current, "top 60%");
          const lista = zona.current!.querySelector<HTMLElement>("[data-lista]")!;
          const pasar = () => {
            const recorrido = lista.scrollWidth - lista.clientWidth;
            estado.mundo.hito = recorrido > 0 ? (lista.scrollLeft / recorrido) * (hitos.length - 1) : 0;
          };
          lista.addEventListener("scroll", pasar, { passive: true });
          return () => lista.removeEventListener("scroll", pasar);
        },
      });
    },
    { scope: zona },
  );

  return (
    <section
      ref={zona}
      id="agenda"
      data-escena="agenda"
      className={`${c.escena} ${c.alta}`}
      style={{ "--alto": `${Math.min(320, 100 + Math.max(1, hitos.length - 1) * 50)}svh`, "--ancla": "4svh" } as CSSProperties}
    >
      <div className={`${c.cuadro} ${c.ventana} justify-between!`}>
        <h2 data-cabeza className={`etiqueta ${c.rotulo} self-start max-md:mb-6`}>
          Agenda
        </h2>
        <ol data-lista tabIndex={0} aria-label="Momentos del evento" className={c.hitos}>
          {hitos.map(({ hora, fecha, detalle }, i) => (
            <li key={i} data-hito className="max-md:rounded-2xl max-md:border max-md:border-brillo/50 max-md:bg-noche/85 max-md:p-5">
              <p className="overflow-hidden">
                <span data-linea className="block text-xl font-bold text-ambar lg:text-2xl">
                  {[fecha, hora].filter(Boolean).join(", ")}
                </span>
              </p>
              <h3 className="overflow-hidden">
                <span data-linea className={`${c.gigante} block max-md:text-4xl!`}>
                  {detalle || fecha || hora}
                </span>
              </h3>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
