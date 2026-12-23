"use client";

import Link from "next/link";
import { type CSSProperties, useRef } from "react";
import c from "./cine.module.css";
import { estado } from "./estado";
import { animar, entrar, gsap, ScrollTrigger, useGSAP } from "./movimiento";

/** Las reglas se encienden palabra por palabra junto al plano técnico del teclado, con sus cotas. */
export function Reglas({ reglas }: { reglas: string[] }) {
  const zona = useRef<HTMLElement>(null);
  const cotas = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const iluminar = () => {
        gsap.utils.toArray<HTMLElement>("[data-regla]").forEach((regla) =>
          gsap.fromTo(
            regla.querySelectorAll("[data-palabra]"),
            { opacity: 0.5 },
            { opacity: 1, stagger: 0.1, ease: "none", scrollTrigger: { trigger: regla, start: "top 88%", end: "top 48%", scrub: 1 } },
          ),
        );
        entrar("[data-cabeza]", zona.current, "top 65%");
      };
      const acotar = () => {
        iluminar();
        const svg = cotas.current!;
        const trazos = svg.querySelectorAll("line");
        const rotulos = svg.querySelectorAll("text");
        // El lienzo dice dónde quedó el teclado; aquí solo se dibujan las medidas
        const dibujar = (p: number[]) => {
          [0, 4].forEach((k, n) => {
            const [x1, y1, x2, y2] = p.slice(k, k + 4);
            const [dx, dy] = [x2 - x1, y2 - y1];
            const largo = Math.hypot(dx, dy) || 1;
            const [nx, ny] = [(-dy / largo) * 7, (dx / largo) * 7];
            const lineas = [
              [x1, y1, x2, y2],
              [x1 - nx, y1 - ny, x1 + nx, y1 + ny],
              [x2 - nx, y2 - ny, x2 + nx, y2 + ny],
            ];
            lineas.forEach((l, j) => ["x1", "y1", "x2", "y2"].forEach((a, m) => trazos[n * 3 + j].setAttribute(a, l[m].toFixed(1))));
            rotulos[n].setAttribute("x", (x1 + dx / 2 + (n ? 24 : 0)).toFixed(1));
            rotulos[n].setAttribute("y", (y1 + dy / 2 + 26).toFixed(1));
          });
        };
        ScrollTrigger.create({
          trigger: zona.current,
          start: "top 60%",
          end: "bottom 60%",
          onToggle: ({ isActive }) => (estado.cotas = isActive ? dibujar : null),
        });
        gsap
          .timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: zona.current, start: "top 30%", end: "top -2%", scrub: 1 } })
          .fromTo(trazos, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1, stagger: 0.1 })
          .fromTo(rotulos, { opacity: 0 }, { opacity: 1, duration: 0.3 });
        gsap.fromTo(svg, { opacity: 1 }, { opacity: 0, ease: "none", scrollTrigger: { trigger: zona.current, start: "bottom 98%", end: "bottom 80%", scrub: true } });
        return () => void (estado.cotas = null);
      };
      animar({ amplia: acotar, sencilla: iluminar });
    },
    { scope: zona },
  );

  return (
    <section ref={zona} id="reglas" data-escena="reglas" className={`${c.escena} ${c.banda} bg-marino`}>
      <svg ref={cotas} aria-hidden="true" className={`${c.cotas} stroke-ambar max-md:hidden`} strokeWidth={1.5}>
        {Array.from({ length: 6 }, (_, i) => (
          <line key={i} pathLength={1} strokeDasharray={1} strokeDashoffset={1} />
        ))}
        {/* Medidas reales del modelo, en teclas */}
        <text textAnchor="middle" opacity={0} className="fill-ambar stroke-none text-base font-semibold">
          15 teclas
        </text>
        <text opacity={0} className="fill-ambar stroke-none text-base font-semibold">
          5 filas
        </text>
      </svg>
      <div className={`${c.cuadro} ${c.ventana}`}>
        <div className={`${c.panel} md:w-1/2 lg:w-[46%]`}>
          <h2 data-cabeza className={`etiqueta ${c.rotulo} mb-8`}>
            Reglas
          </h2>
          <ul className="space-y-6">
            {reglas.map((regla) => (
              <li
                key={regla}
                data-regla
                className="text-2xl leading-snug font-semibold lg:text-[clamp(1.6rem,2.6vw,2.6rem)]"
              >
                {regla.split(/\s+/).map((palabra, i) => (
                  <span key={i} data-palabra>
                    {palabra}{" "}
                  </span>
                ))}
              </li>
            ))}
          </ul>
          <p className="mt-8 text-lg">
            <Link href="/reglas" className="inline-flex min-h-11 items-center underline underline-offset-4">
              Leer las reglas completas
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

/** Cada criterio es una columna de teclas tan alta como su peso. */
export function Criterios({ criterios, id }: { criterios: { titulo: string; detalle: string }[]; id?: string }) {
  const zona = useRef<HTMLElement>(null);
  const enFila = criterios.length <= 6;

  useGSAP(
    () => {
      const contar = (scrollTrigger: ScrollTrigger.Vars) => {
        const linea = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger });
        gsap.utils.toArray<HTMLElement>("[data-peso]").forEach((nodo) => {
          const final = nodo.dataset.peso!;
          const cifra = parseFloat(final.replace(",", "."));
          if (!Number.isFinite(cifra)) return;
          const cuenta = { v: 0 };
          linea.to(
            cuenta,
            {
              v: cifra,
              duration: 1,
              onUpdate: () => {
                nodo.textContent = cuenta.v >= cifra ? final : final.replace(/\d+([.,]\d+)?/, String(Math.round(cuenta.v)));
              },
            },
            0,
          );
        });
        // Barras para la versión sin 3D
        linea.fromTo("[data-barra]", { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0);
      };
      animar({
        amplia: () => {
          contar({ trigger: zona.current, start: "top 55%", end: "top -10%", scrub: 1 });
          entrar("[data-cabeza], [data-criterio]", zona.current, "top 50%");
        },
        sencilla: () => {
          contar({ trigger: zona.current, start: "top 60%", end: "top 10%", scrub: 1 });
          entrar("[data-cabeza]", zona.current, "top 65%");
        },
      });
    },
    { scope: zona },
  );

  return (
    <section
      ref={zona}
      id={id}
      data-escena="criterios"
      className={`${c.escena} ${c.alta} ${c.banda} bg-marino`}
      style={{ "--alto": "130svh", "--ancla": "15svh", "--n": criterios.length } as CSSProperties}
    >
      <div className={`${c.cuadro} ${c.ventana} justify-between!`}>
        <h2 data-cabeza className={`etiqueta ${c.rotulo} self-start max-md:mb-6`}>
          Cómo se evalúa
        </h2>
        {/* 84 % del ancho: el mismo que usan las columnas en direccion.ts */}
        <dl
          className={
            enFila
              ? "grid gap-6 md:mx-auto md:w-[84vw] md:grid-cols-[repeat(var(--n),minmax(0,1fr))] md:gap-0 md:text-center"
              : "grid gap-x-10 gap-y-3 md:grid-cols-3"
          }
        >
          {criterios.map(({ titulo, detalle }) => (
            <div key={titulo} data-criterio className="flex flex-col-reverse md:px-3">
              <dt className="text-lg">{titulo}</dt>
              <dd>
                <span className={`font-titulo leading-tight text-ambar ${enFila ? "text-5xl lg:text-7xl" : "text-3xl"}`}>
                  <span className="sr-only">{detalle}</span>
                  <span aria-hidden="true" data-peso={detalle}>
                    {detalle}
                  </span>
                </span>
                <span
                  data-barra
                  aria-hidden="true"
                  className={`${c.placaDibujada} mt-1 block h-3 origin-left md:mx-auto rounded-full bg-ambar`}
                  style={{ width: `${Math.min(100, parseFloat(detalle) || 0)}%` }}
                />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
