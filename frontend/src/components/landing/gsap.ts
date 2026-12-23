import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const CON_MOVIMIENTO = "(prefers-reduced-motion: no-preference)";
// En pantallas bajas no se fija: el texto no entraría completo
const ESCRITORIO = `(min-width: 1024px) and (min-height: 740px) and ${CON_MOVIMIENTO}`;

export { CON_MOVIMIENTO, ESCRITORIO, gsap, ScrollTrigger, useGSAP };
