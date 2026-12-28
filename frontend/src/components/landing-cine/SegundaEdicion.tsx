"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import c from "./cine.module.css";
import { animar, conMovimiento, entrar, entrarPorLineas, gsap, useGSAP } from "./movimiento";

/** Los videos de la campaña: el bucle entra como una tecla y crece hasta llenar la pantalla; el reel se abre aparte. */
export function SegundaEdicion({ edicion, titulo, texto }: { edicion?: string; titulo: string; texto?: string }) {
  const zona = useRef<HTMLElement>(null);
  const bucle = useRef<HTMLVideoElement>(null);
  const ventana = useRef<HTMLDialogElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [corre, setCorre] = useState(false);
  /** Si la persona lo detuvo, no vuelve a empezar solo. */
  const detenido = useRef(false);

  // Se reproduce solo mientras se ve, y nunca con movimiento reducido o ahorro de datos
  useEffect(() => {
    const video = bucle.current!;
    if (!conMovimiento()) return;
    const vigia = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (!isIntersecting) video.pause();
        else if (!detenido.current) void video.play().catch(() => {});
      },
      { rootMargin: "10% 0px" },
    );
    vigia.observe(video);
    return () => vigia.disconnect();
  }, []);

  useGSAP(
    () => {
      const textos = () => {
        entrarPorLineas(zona.current!.querySelector("[data-titular]"), "top 85%");
        entrar("[data-bloque]", zona.current, "top 45%");
      };
      animar({
        amplia: () => {
          textos();
          gsap.fromTo(
            "[data-marco]",
            { clipPath: "inset(20% 6% 22% 50% round 2.5rem)" },
            {
              clipPath: "inset(0% 0% 0% 0% round 0rem)",
              ease: "none",
              scrollTrigger: { trigger: zona.current, start: "top 25%", end: "bottom 135%", scrub: 1 },
            },
          );
        },
        sencilla: () => {
          textos();
          entrar("[data-marco]", zona.current!.querySelector("[data-marco]"), "top 90%");
        },
      });
    },
    { scope: zona },
  );

  function alternar() {
    const video = bucle.current!;
    detenido.current = !video.paused;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  }

  return (
    <section
      ref={zona}
      id="edicion"
      data-escena="edicion"
      data-cubre
      className={`${c.escena} ${c.alta} ${c.edicion}`}
      style={{ "--alto": "210svh", "--ancla": "70svh", "--tono": "var(--noche)" } as CSSProperties}
    >
      <div className={c.cuadro}>
        <div data-marco className={c.marco}>
          <video
            ref={bucle}
            src="/marca/bucle.mp4"
            poster="/marca/bucle.webp"
            muted
            loop
            playsInline
            preload="none"
            tabIndex={-1}
            aria-hidden="true"
            onPlay={() => setCorre(true)}
            onPause={() => setCorre(false)}
          />
        </div>
        <div className="relative md:w-[46%]">
          {edicion && (
            <p data-bloque className={`etiqueta ${c.rotulo} mb-5`}>
              {edicion}
            </p>
          )}
          <h2 data-titular className={c.grande}>
            {titulo}
            <span aria-hidden="true" className={`${c.cursor} ${c.bloque}`} />
          </h2>
          {texto && (
            <p data-bloque className="mt-4 max-w-md text-xl text-pretty">
              {texto}
            </p>
          )}
          <div data-bloque className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              className={c.boton}
              onClick={() => {
                setAbierto(true);
                ventana.current?.showModal();
              }}
            >
              Ver el video
            </button>
            <button type="button" onClick={alternar} className="min-h-11 cursor-pointer underline underline-offset-4">
              {corre ? "Pausar el fondo" : "Animar el fondo"}
            </button>
          </div>
        </div>
      </div>

      <dialog
        ref={ventana}
        aria-label={`Video: ${titulo}`}
        className={c.sala}
        data-lenis-prevent
        onClose={() => setAbierto(false)}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className={c.proyeccion}>
          <button
            type="button"
            onClick={() => ventana.current?.close()}
            className="ml-auto inline-flex min-h-11 cursor-pointer items-center px-2 font-semibold underline underline-offset-4"
          >
            Cerrar
          </button>
          {/* Solo existe mientras está abierto: así no se descarga antes y se detiene al cerrar */}
          {abierto && <video src="/marca/reel.mp4" poster="/marca/reel.webp" controls autoPlay playsInline />}
        </div>
      </dialog>
    </section>
  );
}
