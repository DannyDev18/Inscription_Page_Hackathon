// Lo que GSAP escribe y el lienzo lee en cada fotograma. Es un objeto suelto a propósito: no provoca renders.
import { TECLAS } from "@/components/teclas";
import { agenda, columnas, type Distribucion, equipo, mapa, placa, podio, teclado } from "./distribuciones";

/** Punto que mira la cámara (o*), órbita en grados, y cuánto mundo entra a lo ancho y a lo alto. */
export const CAMARA = {
  ox: 0,
  oy: 0,
  oz: 0,
  az: -20,
  el: 40,
  giro: 0,
  ancho: 20,
  alto: 0,
  // Dónde queda ese punto en la pantalla: -1 a 1, con el centro en 0
  ux: 0,
  uy: 0,
};
export type Camara = typeof CAMARA;

export const MUNDO = {
  /** Formación actual; los decimales son el paso de una a la siguiente. */
  forma: 0,
  /** Brillo general del 3D. Baja cuando pasa detrás de un texto. */
  nivel: 1,
  indigo: 0.25,
  /** De qué color es la luz: morada, salvo en el reto (naranja) y en los premios (turquesa). */
  naranja: 0,
  turquesa: 0,
  halo: 1,
  haloX: 0.5,
  haloY: -0.5,
  /** Luz de amanecer en el horizonte. */
  alba: 0,
  principal: 1,
  contra: 1,
  foco: 0,
  plano: 0,
  piso: 1,
  /** Nombre del evento encendido en el teclado. */
  nombre: 1,
  onda: 0,
  pulso: 0,
  hito: 0,
  premios: 0,
  polvo: 0,
  mapa: 0,
  marcador: 0,
  borroso: 0,
  flota: 1,
};

export type Nombre = "teclado" | "equipo" | "placa" | "agenda" | "columnas" | "podio" | "mapa";
type Forma = Distribucion & { nombre: Nombre };
type Capa = { h: number; l: number }[];
const capa = (): Capa => TECLAS.map(() => ({ h: 0, l: 0 }));

export type Datos = {
  maximo: number;
  horas: string[];
  pesos: number[];
  premios: number;
  conAgenda: boolean;
  /** El mapa real tapa la escena de la sede. */
  conMapa: boolean;
};

export const estado = {
  camara: { ...CAMARA },
  mundo: { ...MUNDO },
  /** Lo que solo toca la entrada. */
  intro: { cerca: 1, nivel: 0, rasante: -1.2 },
  // Una capa por origen: ninguna pisa a otra, en pantalla se queda la mayor
  entrada: capa(),
  scroll: capa(),
  libre: capa(),
  /** Altura desde la que cae cada letra de la placa. */
  caida: TECLAS.map(() => ({ y: 0 })),
  raton: { x: 0, y: 0 },
  botonEncima: { v: 0 },
  formas: [{ nombre: "teclado", ...teclado() }] as Forma[],
  nombreEquipo: "Tu equipo",
  datos: { maximo: 5, horas: [], pesos: [], premios: 0, conAgenda: false, conMapa: false } as Datos,
  /** Recibe, en píxeles, dónde quedaron las esquinas del teclado para dibujar las cotas. */
  cotas: null as ((puntos: number[]) => void) | null,
  listo: false,
};

/** Orden de las formaciones según las secciones que de verdad hay en la página. */
export function guion(datos: Datos): Nombre[] {
  return [
    "teclado",
    "equipo",
    "teclado",
    "placa",
    ...(datos.conAgenda ? (["agenda"] as const) : []),
    "teclado",
    ...(datos.pesos.length ? (["columnas"] as const) : []),
    ...(datos.premios ? (["podio"] as const) : []),
    ...(datos.conMapa ? [] : (["mapa"] as const)),
    "teclado",
  ];
}

export function formar(nombres: Nombre[], datos: Datos, anchoColumnas: number) {
  const hacer: Record<Nombre, () => Distribucion> = {
    teclado,
    equipo: () => equipo(datos.maximo),
    placa: () => placa(estado.nombreEquipo),
    agenda: () => agenda(datos.horas),
    columnas: () => columnas(datos.pesos, anchoColumnas),
    podio: () => podio(datos.premios),
    mapa,
  };
  estado.formas = nombres.map((nombre) => ({ nombre, ...hacer[nombre]() }));
}

const enEspera = new Set<() => void>();
/** Avisa cuando el lienzo ya dibujó. Devuelve cómo dejar de esperar. */
export function alListo(avisar: () => void) {
  if (estado.listo) avisar();
  else enEspera.add(avisar);
  return () => void enEspera.delete(avisar);
}
export function marcarListo(listo: boolean) {
  estado.listo = listo;
  if (!listo) return;
  enEspera.forEach((avisar) => avisar());
  enEspera.clear();
}
