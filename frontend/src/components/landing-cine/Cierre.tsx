"use client";

import { type ReactNode, useRef } from "react";
import { TECLAS } from "@/components/teclas";
import c from "./cine.module.css";
import { estado } from "./estado";
import { animar, entrar, entrarPorLineas, gsap, useGSAP } from "./movimiento";

const ENTRAR = TECLAS.findIndex((tecla) => tecla.id === "entrar");

/** Último llamado. Al pasar por el botón se hunde la tecla "entrar" del teclado 3D. */
export function Cierre({ titular, texto, children }: { titular: string; texto: string; children: ReactNode }) {
  const zona = useRef<HTMLElement>(null);

  const { contextSafe } = useGSAP(
    () => {
      const todo = () => {
        entrarPorLineas(zona.current!.querySelector("[data-titular]"));
        entrar("[data-bloque]", zona.current, "top 60%");
      };
      animar({ amplia: todo, sencilla: todo });
    },
    { scope: zona },
  );
  // La capa de la entrada ya terminó: esta tecla queda libre para el botón
  const hundir = contextSafe((h: number) => gsap.to(estado.entrada[ENTRAR], { h, duration: 0.16, ease: "power2.out", overwrite: true }));

  return (
    <section ref={zona} id="cierre" data-escena="cierre" className={c.escena}>
      <div className={`${c.cuadro} max-md:justify-start! max-md:pt-24!`}>
        <div className="md:w-[62%]">
          <h2 data-titular className={`${c.gigante} text-claro`}>
            {titular}
          </h2>
          <p data-bloque className="mt-5 max-w-md text-xl">
            {texto}
          </p>
          <div
            data-bloque
            className="mt-8 flex w-fit flex-wrap gap-4"
            onPointerEnter={() => hundir(1)}
            onPointerLeave={() => hundir(0)}
            onFocus={() => hundir(1)}
            onBlur={() => hundir(0)}
          >
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
