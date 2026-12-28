import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const CON_MOVIMIENTO = "(prefers-reduced-motion: no-preference)";
// Debe coincidir con la media de cine.module.css. Un celular acostado es ancho pero muy bajo: ahí no se fija nada
const AMPLIA = `(min-width: 768px) and (min-height: 600px) and ${CON_MOVIMIENTO}`;
const ESTRECHA = `(max-width: 767.98px) and ${CON_MOVIMIENTO}, (max-height: 599.98px) and ${CON_MOVIMIENTO}`;

let webgl: boolean | undefined;
function hayWebGL() {
  if (webgl === undefined) {
    // Sin tarjeta gráfica el navegador dibuja por software y todo iría a tirones: mejor la versión sencilla
    const contexto = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    const datos = contexto?.getExtension("WEBGL_debug_renderer_info");
    const tarjeta = datos ? String(contexto!.getParameter(datos.UNMASKED_RENDERER_WEBGL)) : "";
    webgl = Boolean(contexto) && !/swiftshader|llvmpipe|basic render/i.test(tarjeta);
    contexto?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return webgl;
}

/** Si la persona acepta movimiento y no está ahorrando datos. */
export function conMovimiento() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return matchMedia(CON_MOVIMIENTO).matches && !connection?.saveData;
}

/** Si además este equipo puede con la versión en 3D. */
export const conCine = () => conMovimiento() && hayWebGL();

/** Prepara las animaciones de una escena: con recorrido fijo, o con entradas sencillas. */
export function animar({ amplia, sencilla }: { amplia: () => void; sencilla: () => void }) {
  const media = gsap.matchMedia();
  if (conCine()) media.add(AMPLIA, amplia).add(ESTRECHA, sencilla);
  else media.add(CON_MOVIMIENTO, sencilla);
}

/** El titular entra por líneas, cada una detrás de su máscara, y sale por donde vino al subir. */
export function entrarPorLineas(titular: Element | null, inicio = "top 82%") {
  if (!titular) return;
  SplitText.create(titular, {
    type: "lines",
    mask: "lines",
    autoSplit: true,
    onSplit: ({ lines }) =>
      gsap.from(lines, {
        yPercent: 110,
        duration: 0.8,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: { trigger: titular, start: inicio, toggleActions: "play none none reverse" },
      }),
  });
}

/** Entrada sencilla para bloques de texto. */
export function entrar(bloques: gsap.TweenTarget, trigger: Element | null, inicio = "top 78%") {
  gsap.from(bloques, {
    y: 36,
    opacity: 0,
    duration: 0.7,
    stagger: 0.08,
    ease: "power3.out",
    scrollTrigger: { trigger, start: inicio, toggleActions: "play none none reverse" },
  });
}

export { AMPLIA, CON_MOVIMIENTO, gsap, ScrollTrigger, useGSAP };
