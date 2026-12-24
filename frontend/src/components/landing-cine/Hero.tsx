"use client";

import { type CSSProperties, type ReactNode, useRef } from "react";
import { Teclado } from "@/components/Teclado";
import { pulsaciones, TECLAS } from "@/components/teclas";
import c from "./cine.module.css";
import { alListo, estado } from "./estado";
import { animar, conCine, gsap, useGSAP } from "./movimiento";

/** Cuánto se espera al 3D antes de empezar con el teclado dibujado. */
const PACIENCIA = 0.6;
const SALTAN = ["wheel", "touchmove", "pointerdown", "keydown"] as const;

type Props = {
  nombre: string;
  partes: string[];
  aMano: string | null;
  antetitulo?: string;
  lema?: string;
  children: ReactNode;
};

/** Primera pantalla: se anima sola al cargar. El texto y el botón están desde el primer momento. */
export function Hero({ nombre, partes, aMano, antetitulo, lema, children }: Props) {
  const zona = useRef<HTMLElement>(null);
  const escribe = partes.join(" ");
  let n = 0;

  useGSAP(
    (_, seguro) => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const { intro, entrada } = estado;
        const encuentra = gsap.utils.selector(zona);
        const letras = encuentra("[data-letra]");
        const con3D = conCine();
        zona.current!.classList.remove(c.espera);

        // Si se entra a otra sección o se vuelve atrás en la página, no hay entrada que mostrar
        const alInicio = window.scrollY < window.innerHeight * 0.4;
        Object.assign(intro, { cerca: 1, nivel: 0, rasante: -1.2 });
        entrada.forEach((tecla) => Object.assign(tecla, { h: 0, l: 0 }));

        gsap.set(letras, { opacity: 0.2 });
        gsap.set("[data-mano]", { "--trazo": 0 });
        gsap.set("[data-encendida]", { opacity: 0 });

        const linea = gsap.timeline({ paused: true });
        linea
          .to(intro, { nivel: 0.45, duration: 0.5, ease: "power1.out" }, 0)
          .to(intro, { rasante: 1.2, duration: 1.1, ease: "power1.inOut" }, 0.2)
          .to(intro, { nivel: 1, duration: 1.2, ease: "power1.inOut" }, 0.9);
        const paso = 1.2 / Math.max(1, escribe.length);
        let visible = 0;
        [...escribe].forEach((letra, i) => {
          const t = 0.6 + i * paso;
          const [id] = pulsaciones(letra);
          const tecla = entrada[TECLAS.findIndex((x) => x.id === id)];
          if (tecla)
            linea
              .to(tecla, { h: 1, l: 1, duration: 0.07 }, t)
              .to(tecla, { h: 0, duration: 0.14 }, t + 0.09)
              .to(`[data-tecla="${id}"]`, { y: 5, duration: 0.06, repeat: 1, yoyo: true }, t)
              .to(`[data-luz="${id}"]`, { opacity: 1, duration: 0.06 }, t);
          if (letra === " ") return;
          const destino = letras[visible++];
          linea
            .to(destino, { opacity: 1, duration: 0.12 }, t + 0.03)
            .fromTo(destino, { yPercent: 0 }, { yPercent: 3, duration: 0.06, repeat: 1, yoyo: true }, t);
        });
        linea
          .to("[data-mano]", { "--trazo": 1, duration: 0.6, ease: "power1.inOut" }, 1.8)
          .to(intro, { cerca: 0, duration: 1, ease: "power2.inOut" }, 1.75)
          .from("[data-entra]", { y: -12, opacity: 0.75, duration: 0.55, stagger: 0.06, ease: "power3.out" }, 2.1)
          .from("[data-accion]", { scale: 0.96, duration: 0.5, ease: "back.out(3)", clearProps: "transform" }, 2.2);

        let espera: gsap.core.Tween | undefined;
        // Sin seguro(): lo llama un delayedCall de este matchMedia, y GSAP enlazaría los dos contextos en un ciclo
        const empezar = () => {
          espera?.kill();
          if (linea.paused() && linea.progress() === 0) linea.play();
        };
        const saltar = seguro!(() => {
          SALTAN.forEach((tipo) => window.removeEventListener(tipo, saltar));
          espera?.kill();
          if (linea.progress() < 1) gsap.to(linea.pause(), { progress: 1, duration: 0.45, ease: "power2.out", overwrite: true });
        });
        let olvidar = () => {};
        if (!alInicio) linea.progress(1);
        else {
          espera = gsap.delayedCall(con3D ? PACIENCIA : 0.2, empezar);
          if (con3D) olvidar = alListo(empezar);
          SALTAN.forEach((tipo) => window.addEventListener(tipo, saltar, { passive: true }));
        }
        return () => {
          olvidar();
          SALTAN.forEach((tipo) => window.removeEventListener(tipo, saltar));
        };
      });

      // Al bajar, los textos salen por líneas y la cámara se eleva (ver direccion.ts)
      animar({
        amplia: () => {
          gsap.to("[data-sale]", {
            y: -90,
            autoAlpha: 0,
            stagger: 0.12,
            ease: "none",
            scrollTrigger: { trigger: zona.current, start: "top top", end: "+=62%", scrub: 1 },
          });
          gsap.to("[data-sigue]", { autoAlpha: 0, scrollTrigger: { start: 0, end: "+=15%", scrub: true } });
        },
        sencilla: () => {},
      });
    },
    { scope: zona },
  );

  return (
    <section
      ref={zona}
      id="inicio"
      data-escena="inicio"
      aria-label="Inicio"
      className={`${c.escena} ${c.alta} ${c.espera}`}
      style={{ "--alto": "150svh" } as CSSProperties}
    >
      <div
        className={`${c.cuadro} ${c.banda} isolate justify-start! gap-4 overflow-hidden bg-[radial-gradient(70%_80%_at_85%_75%,var(--indigo),transparent_75%),linear-gradient(160deg,var(--noche)_20%,var(--marino))] pt-[4.6rem]! pb-6! sm:pb-10!`}
      >
        <div data-sale>
          {antetitulo && <p className="espaciado text-xs sm:text-base lg:text-xl">{antetitulo}</p>}
          <h1
            aria-label={nombre}
            className="relative mt-1"
            style={{ "--largo": escribe.length, "--palabra": Math.max(...partes.map((p) => p.length)) } as CSSProperties}
          >
            <span aria-hidden="true" className={`${c.titulo} block`}>
              {partes.map((parte, i) => (
                <span key={i} className={c.palabra}>
                  {[...parte].map((letra, j) => (
                    <span key={j} data-letra className={c.letra} style={{ "--i": n++ } as CSSProperties}>
                      {letra}
                    </span>
                  ))}{" "}
                </span>
              ))}
            </span>
            {aMano && (
              <span aria-hidden="true" data-mano className={`manuscrito ${c.mano}`}>
                {aMano}
              </span>
            )}
          </h1>
        </div>
        {lema && (
          <p data-sale className="espaciado relative z-10 -mt-2 text-xs sm:-mt-4 sm:text-base lg:text-lg">
            <span data-entra className="block">
              {lema}
            </span>
          </p>
        )}
        <div data-sale className={`${c.penumbra} relative z-10 sm:my-auto sm:w-fit`}>
          {children}
        </div>

        <div className={`${c.provisional} escena pointer-events-none absolute -right-[12vw] -bottom-[6vh] -z-10 w-[118vw] md:-right-[17vw] md:-bottom-[4vw] md:w-[76vw]`}>
          <div className="tumbado relative">
            <Teclado texto={escribe} className="h-auto w-full" />
            <span className={c.barrido} aria-hidden="true" />
          </div>
        </div>
        <p data-sigue className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-noche/70 px-4 py-1 text-sm max-md:hidden [@media(max-height:760px)]:hidden">
          Sigue bajando{" "}
          <span aria-hidden="true" className={`${c.baja} inline-block`}>
            ↓
          </span>
        </p>
      </div>
    </section>
  );
}
