"use client";

import Lenis from "lenis";
import dynamic from "next/dynamic";
import { Component, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { pulsaciones, TECLAS } from "@/components/teclas";
import c from "./cine.module.css";
import { dirigir } from "./direccion";
import { alListo, type Datos, estado, marcarListo } from "./estado";
import { CON_MOVIMIENTO, conCine, gsap, ScrollTrigger } from "./movimiento";

const Lienzo = dynamic(() => import("./Lienzo"), { ssr: false });

const PEQUENA = "(max-width: 767.98px)";
const seguir = (media: string) => (avisar: () => void) => {
  const lista = matchMedia(media);
  lista.addEventListener("change", avisar);
  return () => lista.removeEventListener("change", avisar);
};
const seguirMovimiento = seguir(CON_MOVIMIENTO);
const seguirAncho = seguir(PEQUENA);

/** Si el 3D falla, la página sigue con el teclado dibujado. */
class Resguardo extends Component<{ alFallar: () => void; children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError() {
    return { fallo: true };
  }
  componentDidCatch() {
    this.props.alFallar();
  }
  render() {
    return this.state.fallo ? null : this.props.children;
  }
}

const ESPECIALES: Record<string, string> = {
  Enter: "entrar",
  Backspace: "retroceso",
  Tab: "tab",
  CapsLock: "mayús",
  Shift: "⇧",
  ArrowLeft: "◂",
  ArrowRight: "▸",
  ArrowDown: "▾",
};

/** Raíz de la portada: decide si hay 3D, suaviza el scroll y pone la película en marcha. */
export function Cine({ datos, children }: { datos: Datos; children: ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null);
  const [fallo, setFallo] = useState(false);
  const modo = useSyncExternalStore(seguirMovimiento, () => (conCine() ? "cine" : "sencillo"), () => "inicial");
  const pequena = useSyncExternalStore(seguirAncho, () => matchMedia(PEQUENA).matches, () => false);
  const activo = modo === "cine";
  // Los datos llegan del servidor en cada visita: se comparan por contenido
  const firma = JSON.stringify(datos);

  useEffect(() => {
    if (!activo) return;
    const zona = raiz.current!;
    const suave = new Lenis({ autoRaf: false, lerp: 0.11 });
    suave.on("scroll", ScrollTrigger.update);
    const cuadro = (tiempo: number) => suave.raf(tiempo * 1000);
    gsap.ticker.add(cuadro);
    gsap.ticker.lagSmoothing(0);

    const parar = dirigir(zona, JSON.parse(firma));
    ScrollTrigger.refresh();
    const olvidar = alListo(() => {
      zona.dataset.lienzo = "listo";
      ScrollTrigger.refresh();
    });

    const irA = (id: string, deGolpe: boolean) => {
      const destino = id && document.getElementById(id);
      if (!destino) return false;
      suave.scrollTo(destino, deGolpe ? { immediate: true, force: true } : { duration: 1.5 });
      return destino;
    };
    // Las fuentes cambian el alto de las reglas y las preguntas: se vuelve a medir y a apuntar
    let movido = false;
    void document.fonts.ready.then(() => {
      if (!zona.isConnected) return;
      ScrollTrigger.refresh();
      if (!movido) irA(decodeURIComponent(location.hash.slice(1)), true);
    });

    const enlace = (e: MouseEvent) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const destino = irA(a.hash.slice(1), false);
      if (!destino) return;
      e.preventDefault();
      history.pushState(null, "", a.hash);
      destino.tabIndex = -1;
      destino.focus({ preventScroll: true });
    };
    const mover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      estado.raton.x = (e.clientX / window.innerWidth) * 2 - 1;
      estado.raton.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const teclear = (e: KeyboardEvent) => {
      movido = true;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as Element).closest?.("input, textarea, select, [contenteditable]")) return;
      const id = ESPECIALES[e.key] ?? (e.key.length === 1 ? pulsaciones(e.key)[0] : undefined);
      const i = TECLAS.findIndex((tecla) => tecla.id === id);
      if (i >= 0) Object.assign(estado.libre[i], { h: 1.3, l: 1.2 });
    };
    const rueda = () => (movido = true);

    zona.addEventListener("click", enlace);
    window.addEventListener("pointermove", mover, { passive: true });
    window.addEventListener("keydown", teclear);
    window.addEventListener("wheel", rueda, { passive: true });
    window.addEventListener("touchmove", rueda, { passive: true });
    return () => {
      olvidar();
      parar();
      gsap.ticker.remove(cuadro);
      gsap.ticker.lagSmoothing(500, 33);
      suave.destroy();
      delete zona.dataset.lienzo;
      zona.removeEventListener("click", enlace);
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("keydown", teclear);
      window.removeEventListener("wheel", rueda);
      window.removeEventListener("touchmove", rueda);
    };
  }, [activo, firma]);

  return (
    <div ref={raiz} className={c.raiz} data-modo={modo}>
      {activo && !fallo && (
        <div className={c.lienzo} aria-hidden="true">
          <Resguardo
            alFallar={() => {
              marcarListo(false);
              delete raiz.current?.dataset.lienzo;
              setFallo(true);
            }}
          >
            <Lienzo sencillo={pequena} key={pequena ? "sencillo" : "completo"} />
          </Resguardo>
        </div>
      )}
      {children}
    </div>
  );
}
