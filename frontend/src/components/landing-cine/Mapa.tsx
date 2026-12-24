"use client";

import { AttributionControl, Map, Marker, NavigationControl, Popup, setWorkerUrl, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import Image from "next/image";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ESTILO, leerMarca, pedirGlifos, vestir } from "./cartografia";
import { rutaFoto } from "@/lib/formato";
import c from "./mapa.module.css";
import { CON_MOVIMIENTO, gsap, useGSAP } from "./movimiento";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

const TEXTOS = {
  "CooperativeGesturesHandler.WindowsHelpText": "Usa Ctrl + la rueda para acercar el mapa",
  "CooperativeGesturesHandler.MacHelpText": "Usa ⌘ + la rueda para acercar el mapa",
  "CooperativeGesturesHandler.MobileHelpText": "Usa dos dedos para mover el mapa",
  "NavigationControl.ZoomIn": "Acercar",
  "NavigationControl.ZoomOut": "Alejar",
  "Map.Title": "Mapa de la sede",
  "Marker.Title": "Sede",
  "Popup.Close": "Cerrar",
};

type Nodos = { pin: HTMLElement; ficha: HTMLElement };

export default function Mapa({
  lugar,
  punto: [longitud, latitud],
  foto,
  alFallar,
  children,
}: {
  lugar: string;
  punto: [number, number];
  foto?: string;
  alFallar: () => void;
  children: ReactNode;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const avisos = useRef(alFallar);
  const [nodos, setNodos] = useState<Nodos | null>(null);
  const [abierta, setAbierta] = useState(false);
  const [sinFoto, setSinFoto] = useState(false);

  useEffect(() => {
    const zona = caja.current!;
    const corte = new AbortController();
    let mapa: Map | undefined;
    let espera = 0;
    const fallar = () => !corte.signal.aborted && avisos.current();

    const montar = async () => {
      const respuesta = await fetch(ESTILO, { signal: corte.signal });
      if (!respuesta.ok) throw new Error("El estilo del mapa no respondió");
      const estilo = vestir((await respuesta.json()) as StyleSpecification, leerMarca(zona), location.origin);
      if (corte.signal.aborted) return;

      const centro: [number, number] = [longitud, latitud];
      mapa = new Map({
        container: zona,
        style: estilo,
        center: centro,
        zoom: 15.5,
        minZoom: 11,
        maxZoom: 19,
        cooperativeGestures: true,
        dragRotate: false,
        touchPitch: false,
        attributionControl: false,
        transformRequest: pedirGlifos,
        locale: TEXTOS,
        ...(!matchMedia(CON_MOVIMIENTO).matches && { fadeDuration: 0 }),
      });
      const vista = mapa;
      vista.touchZoomRotate.disableRotation();
      vista.keyboard.disableRotation();
      vista.addControl(new AttributionControl({ compact: false }));
      vista.addControl(new NavigationControl({ showCompass: false }), "bottom-right");

      // El panel de la sede tapa la izquierda: el centro del mapa es el centro de lo que queda libre
      const encuadrar = () => {
        const [marco, panel] = [zona, zona.closest("section")!.querySelector("[data-panel]")!].map((n) => n.getBoundingClientRect());
        vista.setPadding({ left: getComputedStyle(zona.parentElement!).position === "absolute" ? panel.right - marco.left : 0, top: 0, right: 0, bottom: 0 });
      };
      encuadrar();
      vista.jumpTo({ center: centro });
      vista.on("resize", encuadrar);

      const pin = document.createElement("div");
      const ficha = document.createElement("div");
      new Marker({ element: pin, anchor: "bottom" }).setLngLat(centro).addTo(vista);
      const tarjeta = new Popup({ anchor: "bottom", offset: 92, maxWidth: "min(20rem, calc(100vw - 2.5rem))" }).setLngLat(centro).setDOMContent(ficha);

      // En el nodo y no en React: si el clic llega al mapa, este cierra la tarjeta que se acaba de abrir
      pin.addEventListener("click", (e) => {
        e.stopPropagation();
        if (tarjeta.isOpen()) return tarjeta.remove();
        tarjeta.addTo(vista);
        // Si el mapa es bajo, el marcador baja para que la tarjeta quepa encima
        vista.easeTo({ center: centro, offset: [0, Math.max(0, 336 - vista.getContainer().clientHeight / 2)], duration: 500 });
      });
      ficha.addEventListener("keydown", (e) => e.key === "Escape" && tarjeta.remove());
      tarjeta.on("open", () => setAbierta(true));
      tarjeta.on("close", () => {
        setAbierta(false);
        if (!corte.signal.aborted) pin.querySelector("button")?.focus({ preventScroll: true });
      });

      espera = window.setTimeout(fallar, 15_000);
      // Una imagen suelta puede fallar; sin la fuente de datos no hay mapa
      vista.on("error", (e) => "sourceId" in e && !("tile" in e) && fallar());
      vista.once("load", () => {
        clearTimeout(espera);
        if (!vista.queryRenderedFeatures().length) return fallar();
        setNodos({ pin, ficha });
      });
    };
    montar().catch(fallar);

    return () => {
      corte.abort();
      clearTimeout(espera);
      setNodos(null);
      mapa?.remove();
    };
  }, [longitud, latitud]);

  // El marcador cae una sola vez, cuando el mapa ya se ve. Se mueve la pieza de adentro: MapLibre usa el transform del contenedor
  useGSAP(
    () => {
      if (!nodos || !matchMedia(CON_MOVIMIENTO).matches) return;
      const pieza = nodos.pin.querySelector("[data-pieza]");
      const sombra = nodos.pin.querySelector("[data-sombra]");
      const caida = gsap
        .timeline({ paused: true })
        .fromTo(pieza, { y: -190, opacity: 0 }, { y: 0, duration: 0.45, ease: "power2.in" }, 0)
        .to(pieza, { opacity: 1, duration: 0.15 }, 0)
        .fromTo(sombra, { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "power2.in" }, 0)
        .to(pieza, { scaleY: 0.88, scaleX: 1.08, duration: 0.08, ease: "power1.out" })
        .to(pieza, { y: -26, scaleY: 1, scaleX: 1, duration: 0.2, ease: "power2.out" })
        .to(pieza, { y: 0, duration: 0.2, ease: "power2.in" })
        .to(pieza, { y: -7, duration: 0.12, ease: "power2.out" })
        .to(pieza, { y: 0, duration: 0.12, ease: "power2.in" });
      const vigia = new IntersectionObserver(
        ([entrada]) => {
          if (!entrada.isIntersecting) return;
          vigia.disconnect();
          caida.play();
        },
        { threshold: 0.5 },
      );
      vigia.observe(caja.current!);
      return () => vigia.disconnect();
    },
    { dependencies: [nodos], revertOnUpdate: true },
  );

  return (
    <>
      <div ref={caja} className={c.mapa} data-listo={nodos ? "" : undefined} />
      {nodos &&
        createPortal(
          <button type="button" className={c.pin} aria-expanded={abierta} aria-label={`${lugar}: ver dirección y horario`}>
            <span data-sombra className={c.sombra} />
            <span data-pieza className={c.pieza}>
              <span className={c.circulo}>
                {foto && !sinFoto ? (
                  <Image src={rutaFoto(foto)} unoptimized={foto.startsWith("/")} alt="" width={128} height={128} onError={() => setSinFoto(true)} />
                ) : (
                  <span className={c.tecla}>H</span>
                )}
              </span>
            </span>
          </button>,
          nodos.pin,
        )}
      {nodos && createPortal(children, nodos.ficha)}
    </>
  );
}
