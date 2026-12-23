"use client";

import { useRef } from "react";
import c from "./cine.module.css";
import { animar, entrar, entrarPorLineas, useGSAP } from "./movimiento";

export function Preguntas({ preguntas }: { preguntas: { titulo: string; detalle: string }[] }) {
  const zona = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const todo = () => {
        entrarPorLineas(zona.current!.querySelector("[data-titular]"));
        entrar("[data-pregunta]", zona.current, "top 60%");
      };
      animar({ amplia: todo, sencilla: todo });
    },
    { scope: zona },
  );

  return (
    <section ref={zona} id="preguntas" data-escena="preguntas" className="relative scroll-mt-4 px-5 py-28 sm:px-10 lg:px-16 lg:py-40">
      <h2 data-titular className={`${c.gigante} text-claro`}>
        Preguntas
      </h2>
      <div className="mt-10 max-w-4xl divide-y divide-brillo/40 border-y border-brillo/40">
        {preguntas.map(({ titulo, detalle }) => (
          <details key={titulo} data-pregunta className={c.pregunta}>
            <summary className="min-h-14 cursor-pointer py-5 text-xl font-semibold lg:text-2xl">{titulo}</summary>
            <p className="max-w-3xl pb-6 text-lg">{detalle}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
