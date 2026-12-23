"use client";

import { type CSSProperties, type ReactNode, useRef } from "react";
import { dinero } from "@/lib/formato";
import c from "./cine.module.css";
import { animar, entrar, gsap, useGSAP } from "./movimiento";

/** El costo llena la pantalla y luego deja sitio a los pasos, unidos por una línea que se dibuja. */
export function Costo({
  titulo,
  centavos,
  pasos,
  detalle,
  accion,
}: {
  titulo: string;
  centavos: number | null;
  pasos: string[];
  detalle: ReactNode;
  accion: ReactNode;
}) {
  const zona = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const cifra = zona.current!.querySelector("[data-cifra]");
      const contar = () => {
        const cuenta = { v: 0 };
        return gsap.to(cuenta, {
          v: centavos ?? 0,
          duration: 1,
          ease: "none",
          onUpdate: () => {
            if (cifra) cifra.textContent = dinero(Math.round(cuenta.v / 25) * 25);
          },
        });
      };
      animar({
        amplia: () => {
          const llegada = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: zona.current, start: "top 75%", end: "top -8%", scrub: 1 },
          });
          if (cifra) {
            const precio = zona.current!.querySelector<HTMLElement>("[data-precio]")!;
            llegada
              .add(contar(), 0)
              .fromTo(
                precio,
                // offset* no cuenta las transformaciones: sirve aunque se mida a mitad de camino
                { scale: 1.9, x: () => window.innerWidth / 2 - precio.offsetLeft - precio.offsetWidth / 2, transformOrigin: "50% 50%" },
                { scale: 1, x: 0, duration: 0.45 },
                0.75,
              )
              .from("[data-junto]", { opacity: 0, y: 30, duration: 0.25, stagger: 0.05 }, 0.95);
          }
          llegada.from("[data-numero]", { opacity: 0, x: 60, duration: 0.3, stagger: 0.04 }, 0.95);
          const linea = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: zona.current, start: "top 4%", end: "bottom 108%", scrub: 1 },
          });
          linea.fromTo("[data-trazo]", { scaleY: 0 }, { scaleY: 1, duration: pasos.length }, 0);
          gsap.utils.toArray<HTMLElement>("[data-tapa]").forEach((tapa, i) => linea.fromTo(tapa, { opacity: 0 }, { opacity: 1, duration: 0.4 }, i));
        },
        sencilla: () => {
          entrar("[data-junto], [data-numero]", zona.current, "top 65%");
          gsap.fromTo(
            "[data-trazo]",
            { scaleY: 0 },
            { scaleY: 1, ease: "none", scrollTrigger: { trigger: "[data-lista]", start: "top 70%", end: "bottom 60%", scrub: 1 } },
          );
        },
      });
    },
    { scope: zona },
  );

  return (
    <section
      ref={zona}
      id="inscripcion"
      data-escena="inscripcion"
      className={`${c.escena} ${c.alta} ${c.banda} bg-[linear-gradient(150deg,var(--indigo),#1c2069_70%,var(--marino))]`}
      style={{ "--alto": "150svh", "--ancla": "46svh" } as CSSProperties}
    >
      <div className={`${c.cuadro} ${c.ventana}`}>
        <div className={`${c.panel} grid gap-10 md:grid-cols-2 md:items-center md:gap-12 lg:gap-24`}>
          <div>
            <h2 data-junto className={`etiqueta ${c.rotulo}`}>{titulo}</h2>
            {centavos !== null && (
              <p className="mt-6">
                <span data-precio className="font-titulo block w-fit text-[clamp(5.5rem,17vw,16rem)] leading-none text-ambar">
                  <span className="sr-only">{dinero(centavos)}</span>
                  <span aria-hidden="true" className="grid">
                    {/* Reserva el ancho final para que el conteo no mueva nada */}
                    <span className="invisible [grid-area:1/1]">{dinero(centavos)}</span>
                    <span data-cifra className="text-center [grid-area:1/1]">
                      {dinero(centavos)}
                    </span>
                  </span>
                </span>{" "}
                <span data-junto className="mt-2 block text-2xl font-semibold">
                  por equipo
                </span>
              </p>
            )}
            <div data-junto>{detalle}</div>
          </div>
          <div>
            <ol data-lista className="relative space-y-5 lg:space-y-7">
              {/* De un paso al siguiente */}
              <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 4 100" className="absolute top-6 left-[1.4rem] h-[calc(100%-3rem)] w-1">
                <line x1="2" x2="2" y1="0" y2="100" strokeWidth="4" className="stroke-brillo/35" />
                <line data-trazo x1="2" x2="2" y1="0" y2="100" strokeWidth="4" className="origin-top stroke-ambar" />
              </svg>
              {pasos.map((paso, i) => (
                <li key={paso} data-numero className="relative flex items-center gap-5 text-lg lg:text-xl">
                  <span aria-hidden="true" className="font-titulo relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-brillo bg-marino text-2xl">
                    {i + 1}
                    <span data-tapa className="absolute inset-0 grid place-items-center bg-ambar text-noche">
                      {i + 1}
                    </span>
                  </span>
                  <span>{paso}</span>
                </li>
              ))}
            </ol>
            {accion}
          </div>
        </div>
      </div>
    </section>
  );
}
