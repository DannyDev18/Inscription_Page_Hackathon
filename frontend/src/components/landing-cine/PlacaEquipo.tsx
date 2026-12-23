"use client";

import { type CSSProperties, useRef, useState } from "react";
import { Placa } from "@/components/Teclado";
import { Campo } from "@/components/ui";
import c from "./cine.module.css";
import { placa } from "./distribuciones";
import { estado } from "./estado";
import { animar, entrar, entrarPorLineas, gsap, useGSAP } from "./movimiento";

const VACIO = "Tu equipo";

/** Cambia la placa 3D. Las letras nuevas caen con peso y rebotan poco. */
function formarNombre(texto: string) {
  if (texto === estado.nombreEquipo) return;
  estado.nombreEquipo = texto;
  const i = estado.formas.findIndex((forma) => forma.nombre === "placa");
  if (i < 0) return;
  const antes = estado.formas[i].piezas;
  const ahora = placa(texto);
  estado.formas[i] = { nombre: "placa", ...ahora };
  let turno = 0;
  ahora.piezas.forEach((pieza, k) => {
    if (pieza.orden === undefined || (antes[k].orden !== undefined && antes[k].letra === pieza.letra)) return;
    gsap.fromTo(estado.caida[k], { y: 5 }, { y: 0, duration: 0.55, delay: turno++ * 0.03, ease: "bounce.out", overwrite: true });
  });
}

/** Escribe un nombre y las teclas del teclado 3D caen hasta formarlo. Es un juego: no se guarda. */
export function PlacaEquipo() {
  const zona = useRef<HTMLElement>(null);
  const [nombre, setNombre] = useState("");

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

  const escribir = contextSafe((valor: string) => {
    setNombre(valor);
    formarNombre(valor.trim() || VACIO);
  });

  return (
    <section ref={zona} id="placa" data-escena="placa" className={`${c.escena} ${c.alta}`} style={{ "--alto": "120svh" } as CSSProperties}>
      <div className={`${c.cuadro} ${c.ventana} justify-start!`}>
        <div className={`${c.panel} grid gap-6 md:grid-cols-[3fr_2fr] md:items-end md:gap-12`}>
          <div>
            <h2 data-titular className={`${c.grande} text-claro`}>
              La placa de tu equipo
            </h2>
            <p data-bloque className="mt-3 max-w-xl text-lg">
              Al inscribirse, cada equipo recibe su nombre escrito en teclas. Prueba con el tuyo.
            </p>
          </div>
          <div data-bloque>
            <Campo id="probar-nombre" etiqueta="Nombre de tu equipo">
              {(p) => <input {...p} value={nombre} maxLength={40} autoComplete="off" onChange={(e) => escribir(e.target.value)} />}
            </Campo>
          </div>
          <div className={`${c.placaDibujada} md:col-span-2 md:mt-10`}>
            <Placa nombre={nombre.trim() || VACIO} />
          </div>
        </div>
      </div>
    </section>
  );
}
