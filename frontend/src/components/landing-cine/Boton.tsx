"use client";

import Link from "next/link";
import { type ComponentProps, useRef } from "react";
import c from "./cine.module.css";
import { gsap, useGSAP } from "./movimiento";

/** Enlace que se hunde como una tecla y se acerca un poco al mouse. */
export function Boton({ tono = "ambar", chico, className = "", ...resto }: ComponentProps<typeof Link> & { tono?: "ambar" | "fria"; chico?: boolean }) {
  const boton = useRef<HTMLAnchorElement>(null);

  useGSAP((_, seguro) => {
    const media = gsap.matchMedia();
    media.add("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
      const nodo = boton.current!;
      const x = gsap.quickTo(nodo, "x", { duration: 0.4, ease: "power3" });
      const y = gsap.quickTo(nodo, "y", { duration: 0.4, ease: "power3" });
      const mover = seguro!((e: PointerEvent) => {
        const caja = nodo.getBoundingClientRect();
        x((e.clientX - caja.left - caja.width / 2) * 0.12);
        y((e.clientY - caja.top - caja.height / 2) * 0.18);
      });
      const soltar = seguro!(() => {
        x(0);
        y(0);
      });
      nodo.addEventListener("pointermove", mover);
      nodo.addEventListener("pointerleave", soltar);
      return () => {
        nodo.removeEventListener("pointermove", mover);
        nodo.removeEventListener("pointerleave", soltar);
      };
    });
  });

  return (
    <Link ref={boton} {...resto} className={`${c.boton} ${tono === "fria" ? c.fria : ""} ${chico ? c.chico : ""} ${className}`} />
  );
}
