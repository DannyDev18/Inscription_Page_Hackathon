"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Boton } from "./Boton";
import c from "./cine.module.css";
import { gsap, useGSAP } from "./movimiento";

/** Menú fijo: transparente al inicio, compacto después, con la sección activa y el avance de la página. */
export function Menu({ enlaces, accion }: { enlaces: [string, string][]; accion?: [string, string] }) {
  const [compacto, setCompacto] = useState(false);
  const [oculto, setOculto] = useState(false);
  const [activa, setActiva] = useState("");
  const hoja = useRef<HTMLDialogElement>(null);
  const avance = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let antes = window.scrollY;
    const mirar = () => {
      const y = window.scrollY;
      const fuera = y > window.innerHeight * 0.45;
      setCompacto(fuera);
      if (Math.abs(y - antes) > 6 || !fuera) {
        setOculto(fuera && y > antes);
        antes = y;
      }
    };
    mirar();
    window.addEventListener("scroll", mirar, { passive: true });

    // La sección que cruza el centro de la pantalla
    const vigia = new IntersectionObserver(
      (entradas) => entradas.forEach((e) => e.isIntersecting && setActiva(`#${e.target.id}`)),
      { rootMargin: "-50% 0px -50% 0px" },
    );
    document.querySelectorAll("main section[id]").forEach((zona) => vigia.observe(zona));
    return () => {
      window.removeEventListener("scroll", mirar);
      vigia.disconnect();
    };
  }, []);

  useGSAP(() => {
    gsap.to(avance.current, { scaleY: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: true } });
  });

  const cerrar = () => hoja.current?.close();
  const lista = (clase: string) =>
    enlaces.map(([titulo, destino]) => (
      <a key={destino} href={destino} onClick={cerrar} aria-current={activa === destino ? "location" : undefined} className={`${c.enlace} ${clase}`}>
        {titulo}
      </a>
    ));

  return (
    <>
      <header className={c.menu} data-compacto={compacto || undefined} data-oculto={oculto || undefined}>
        <nav aria-label="Principal" className="flex items-center gap-x-5 px-5 py-3 sm:px-10 lg:px-16 xl:gap-x-7">
          {/* Donde no caben los dos, al bajar cede su sitio a la inscripción */}
          <a
            href="#inicio"
            className={`mr-auto inline-flex min-h-11 shrink-0 items-center ${accion && compacto ? "max-sm:hidden min-[900px]:max-xl:hidden" : ""}`}
          >
            <Image src="/marca/fisei.webp" alt="FISEI, Célula Académica: ir al inicio" width={683} height={207} unoptimized loading="eager" className="h-8 w-auto sm:h-9" />
          </a>
          <div className="hidden items-center gap-x-5 min-[900px]:max-xl:mr-auto min-[900px]:flex min-[900px]:max-xl:gap-x-4 min-[900px]:max-xl:text-sm xl:gap-x-7">
            {lista("")}
          </div>
          {accion && compacto && (
            <span className="max-sm:mr-auto">
              <Boton href={accion[1]} chico>
                {accion[0]}
              </Boton>
            </span>
          )}
          {/* En pantallas angostas cede su sitio a la inscripción: sigue dentro del menú */}
          <span className={accion && compacto ? "max-xl:hidden" : "max-sm:ml-auto"}>
            <Boton href="/equipo" chico tono="fria">
              Mi equipo
            </Boton>
          </span>
          <button
            type="button"
            aria-label="Abrir el menú"
            onClick={() => hoja.current?.showModal()}
            className="-mr-2 inline-flex size-11 cursor-pointer flex-col items-center justify-center gap-1.5 min-[900px]:hidden"
          >
            <span className="h-0.5 w-6 rounded bg-claro" />
            <span className="h-0.5 w-6 rounded bg-claro" />
          </button>
        </nav>
      </header>

      <dialog ref={hoja} aria-label="Menú" className={c.hoja} data-lenis-prevent>
        <div className="flex min-h-full flex-col">
          <button
            type="button"
            onClick={cerrar}
            className="ml-auto inline-flex min-h-11 cursor-pointer items-center px-2 font-semibold underline underline-offset-4"
          >
            Cerrar
          </button>
          <nav aria-label="Secciones" className="font-titulo my-auto flex flex-col items-start py-6 text-4xl">
            {lista("py-1")}
          </nav>
          <div className="flex flex-wrap gap-4">
            {accion && <Boton href={accion[1]}>{accion[0]}</Boton>}
            <Link href="/equipo" className="inline-flex min-h-13 items-center underline underline-offset-4">
              Mi equipo
            </Link>
          </div>
        </div>
      </dialog>

      <div className={`${c.avance} max-sm:hidden`} aria-hidden="true">
        <span ref={avance} />
      </div>
    </>
  );
}
