"use client";

import dynamic from "next/dynamic";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { Boton } from "./Boton";
import { enlaceRuta } from "./cartografia";
import c from "./cine.module.css";
import m from "./mapa.module.css";
import { animar, entrar, entrarPorLineas, useGSAP } from "./movimiento";

const Mapa = dynamic(() => import("./Mapa"), { ssr: false });

type Punto = [number, number];

/**
 * La sede y cómo llegar, en una sola pantalla: el mapa ocupa todo el fondo y el panel va encima.
 * Sin punto confirmado no hay mapa: detrás queda el dibujo de teclas en 3D.
 */
export function Sede({
  lugar,
  espacios,
  direccion,
  horario,
  punto,
  foto,
  children,
}: {
  lugar: string;
  espacios: string;
  direccion?: string;
  horario?: string;
  punto: Punto | null;
  foto?: string;
  children?: ReactNode;
}) {
  const zona = useRef<HTMLElement>(null);
  const [cerca, setCerca] = useState(false);
  const [fallo, setFallo] = useState(false);

  // El mapa se pide cuando la sección se acerca
  useEffect(() => {
    const vigia = new IntersectionObserver(([entrada]) => entrada.isIntersecting && setCerca(true), { rootMargin: "800px 0px" });
    vigia.observe(zona.current!);
    return () => vigia.disconnect();
  }, []);

  useGSAP(
    () => {
      const todo = () => {
        entrar("[data-panel]", zona.current, "top 50%");
        entrarPorLineas(zona.current!.querySelector("[data-titular]"), "top 85%");
      };
      animar({ amplia: todo, sencilla: todo });
    },
    { scope: zona },
  );

  const ruta = (chico: boolean) => (
    <Boton href={enlaceRuta(punto, [lugar, direccion].filter(Boolean).join(", "))} target="_blank" rel="noreferrer" chico={chico} className={chico ? "mt-3 sm:mt-4" : "mt-7"}>
      Cómo llegar
    </Boton>
  );

  return (
    <section
      ref={zona}
      id="sede"
      data-escena="sede"
      data-tapa={punto ? "" : undefined}
      className={`${c.escena} ${c.alta} ${punto ? m.tapa : c.banda} bg-[linear-gradient(20deg,var(--indigo),#1c2069_60%,var(--marino))]`}
      style={{ "--alto": punto ? "140svh" : "120svh", "--ancla": "18svh" } as CSSProperties}
    >
      <div className={`${c.cuadro} ${punto ? m.cuadro : c.ventana}`}>
        <div data-panel className={`${c.vidrio} ${m.panel} p-6 sm:p-9 md:w-[56%] lg:w-[46%] lg:p-12`}>
          <h2 className={`etiqueta ${c.rotulo}`}>Sede</h2>
          <p data-titular className="font-titulo mt-6 text-[clamp(2.2rem,4.4vw,4.5rem)] leading-tight uppercase">
            {lugar}
          </p>
          {espacios && <p className="mt-3 text-xl font-semibold">{espacios}</p>}
          {direccion && <p className="mt-2 text-lg">{direccion}</p>}
          {fallo && <p className="mt-2 text-lg">No pudimos cargar el mapa.</p>}
          {/* Con el mapa a la vista, la ruta se abre desde el marcador */}
          {(!punto || fallo) && ruta(false)}
          {children}
        </div>
        {punto && (
          <div className={m.marco}>
            {cerca && !fallo && (
              <Mapa lugar={lugar} punto={punto} foto={foto} alFallar={() => setFallo(true)}>
                <p className="font-titulo text-xl leading-tight uppercase sm:text-2xl">{lugar}</p>
                {direccion && <p className="mt-2 leading-snug">{direccion}</p>}
                {horario && <p className="mt-1 leading-snug font-semibold text-ambar">{horario}</p>}
                {ruta(true)}
              </Mapa>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
