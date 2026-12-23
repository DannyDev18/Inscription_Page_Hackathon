// Dónde va cada tecla en cada escena. Siempre son las mismas: solo cambian de sitio y de tamaño.
// Funciones puras, sin three. Unidad: una tecla normal. El teclado está acostado sobre el plano XZ.
import { ANCHO, palabras, TECLAS } from "@/components/teclas";

export type Pieza = {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  w: number;
  h: number;
  d: number;
  esc: number;
  letra: string;
  /** Alto de la letra, en unidades. */
  cuerpo: number;
  /** Luz ámbar y luz fría que la tecla tiene por estar en su sitio, de 0 a 1. */
  luz: number;
  frio: number;
  /** Cuánto tarda en salir hacia su sitio, de 0 a 1. */
  aire: number;
  /** Hito, criterio o puesto al que pertenece. */
  grupo?: number;
  /** Posición de la letra en el nombre del equipo. */
  orden?: number;
  /** Separación hasta la tecla de encima, en las columnas. */
  junta?: number;
};
export type Base = { x: number; y: number; z: number; rx: number; w: number; h: number; d: number; esc: number };
export type Distribucion = { piezas: Pieza[]; base: Base };

const DE_PIE = Math.PI / 2;
/** Separación entre hitos de la agenda. */
export const PASO_AGENDA = 9;

/** Azar repetible: la misma tecla cae siempre en el mismo lugar. */
export const azar = (i: number, semilla: number) => {
  const v = Math.sin(i * 127.1 + semilla * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const pieza = (cambios: Partial<Pieza>): Pieza => ({
  x: 0,
  y: 0,
  z: 0,
  rx: 0,
  ry: 0,
  rz: 0,
  w: 0.88,
  h: 0.5,
  d: 0.88,
  esc: 1,
  letra: "",
  cuerpo: 0.46,
  luz: 0,
  frio: 0,
  aire: 0,
  ...cambios,
});

const indice = (id: string) => TECLAS.findIndex((tecla) => tecla.id === id);

export function teclado(): Distribucion {
  return {
    piezas: TECLAS.map(({ texto, x, y, ancho }) =>
      pieza({
        x: x + ancho / 2 - ANCHO / 2,
        y: 0.3,
        z: y - 2,
        w: ancho - 0.12,
        letra: texto,
        cuerpo: [...texto].length === 1 ? 0.46 : 0.27,
        aire: (x / ANCHO + y / 5) / 2,
      }),
    ),
    base: { x: 0, y: -0.28, z: 0, rx: 0, w: ANCHO + 0.7, h: 0.5, d: 5.7, esc: 1 },
  };
}

/** Una tecla por persona sale del teclado y se agrupa; la del líder brilla más. */
export function equipo(personas: number): Distribucion {
  const { piezas, base } = teclado();
  const ids = [..."equiporas"].filter((id, i, todas) => todas.indexOf(id) === i);
  const resto = TECLAS.map(({ id }) => id).filter((id) => id.length === 1 && /[a-z]/.test(id) && !ids.includes(id));
  const elegidas = [...ids, ...resto].slice(0, Math.max(1, personas));
  elegidas.forEach((id, i) => {
    const vuelta = ((i - 1) / Math.max(1, elegidas.length - 1)) * Math.PI * 2 - Math.PI / 4;
    const radio = i === 0 ? 0 : 1.15 + elegidas.length * 0.05;
    const p = piezas[indice(id)];
    Object.assign(p, {
      x: 4.9 + Math.cos(vuelta) * radio * 1.25,
      y: i === 0 ? 3.4 : 2.7,
      z: -5.3 + Math.sin(vuelta) * radio * 1.1,
      esc: i === 0 ? 1.45 : 1.05,
      rx: i === 0 ? 0 : Math.sin(vuelta) * 0.18,
      rz: i === 0 ? 0 : -Math.cos(vuelta) * 0.18,
      luz: i === 0 ? 1 : 0,
      frio: i === 0 ? 0 : 0.75,
      aire: i / elegidas.length,
    });
  });
  return { piezas, base };
}

const TOPE = 16;

/** Reparte el nombre en renglones buscando que las teclas queden lo más grandes posible. */
export function renglones(nombre: string): string[][] {
  const trozos = palabras(nombre).flatMap((letras) =>
    Array.from({ length: Math.ceil(letras.length / TOPE) }, (_, i) => letras.slice(i * TOPE, (i + 1) * TOPE)),
  );
  const minimo = Math.max(1, ...trozos.map((t) => t.length));
  const total = trozos.reduce((suma, t) => suma + t.length + 1, 0);
  let mejor: { escala: number; filas: string[][] } = { escala: 0, filas: [] };
  for (let ancho = minimo; ancho <= Math.max(minimo, total); ancho++) {
    const filas: string[][] = [];
    for (const trozo of trozos) {
      const ultima = filas.at(-1);
      // El espacio ocupa un lugar vacío
      if (ultima && ultima.length + 1 + trozo.length <= ancho) ultima.push("", ...trozo);
      else filas.push([...trozo]);
    }
    const escala = Math.min(ESCALA_MAXIMA, 12 / Math.max(...filas.map((f) => f.length)), 4.7 / filas.length);
    if (escala > mejor.escala + 1e-6) mejor = { escala, filas };
  }
  return mejor.filas;
}
const ESCALA_MAXIMA = 1.7;

/** El nombre de un equipo, escrito de frente sobre una placa. */
export function placa(nombre: string): Distribucion {
  const filas = renglones(nombre);
  const columnasUsadas = Math.max(1, ...filas.map((f) => f.length));
  const alto = Math.max(1, filas.length);
  const esc = Math.min(ESCALA_MAXIMA, 12 / columnasUsadas, 4.7 / alto);
  const piezas: (Pieza | undefined)[] = TECLAS.map(() => undefined);

  let orden = 0;
  filas.forEach((fila, r) =>
    fila.forEach((letra, c) => {
      if (!letra) return;
      const propia = TECLAS.findIndex(({ id }, i) => !piezas[i] && id === letra.toLowerCase());
      const libre = propia >= 0 ? propia : piezas.findIndex((p) => !p);
      if (libre < 0) return;
      piezas[libre] = pieza({
        x: (c - (fila.length - 1) / 2) * esc,
        y: ((alto - 1) / 2 - r) * esc,
        z: 0.3 * esc,
        rx: DE_PIE,
        esc,
        letra,
        cuerpo: 0.5,
        luz: c === 0 || !fila[c - 1] ? 1 : 0,
        frio: 0.14,
        aire: Math.min(1, orden / 14),
        orden: orden++,
      });
    }),
  );

  return {
    // Las que no se usan quedan flotando al fondo
    piezas: piezas.map(
      (p, i) =>
        p ??
        pieza({
          x: (azar(i, 1) - 0.5) * 40,
          y: (azar(i, 2) - 0.8) * 17,
          z: -9 - azar(i, 3) * 14,
          rx: azar(i, 4) * 6,
          ry: azar(i, 5) * 6,
          rz: azar(i, 6) * 6,
          w: TECLAS[i].ancho - 0.12,
          letra: TECLAS[i].texto,
          cuerpo: [...TECLAS[i].texto].length === 1 ? 0.46 : 0.27,
          aire: azar(i, 7),
        }),
    ),
    base: { x: 0, y: 0, z: -0.2, rx: DE_PIE, w: columnasUsadas * esc + 1, h: 0.45, d: alto * esc + 1, esc: 1 },
  };
}

/** Teclas grandes con la hora de cada hito; las demás forman la línea de tiempo. */
export function agenda(horas: string[]): Distribucion {
  const grandes = Math.min(horas.length, 12);
  const linea = TECLAS.length - grandes;
  const inicio = -PASO_AGENDA * 0.75;
  const largo = PASO_AGENDA * (Math.max(1, grandes) - 1 + 1.5);
  return {
    piezas: TECLAS.map((_, i) =>
      i < grandes
        ? pieza({
            x: i * PASO_AGENDA,
            y: 0.2,
            rx: 0.95,
            w: 4,
            h: 1,
            d: 2.1,
            letra: horas[i],
            cuerpo: 1.45,
            aire: i / grandes,
            grupo: i,
          })
        : pieza({
            x: inicio + ((i - grandes + 0.5) / linea) * largo,
            y: -1.7,
            z: 0.4,
            w: (largo / linea) * 0.7,
            h: 0.6,
            d: 0.6,
            esc: 0.5,
            frio: 0.8,
            aire: (i - grandes) / linea,
          }),
    ),
    base: { x: ((grandes - 1) * PASO_AGENDA) / 2, y: -2.05, z: 0.4, rx: 0, w: largo + 1, h: 0.5, d: 0.6, esc: 1 },
  };
}

/** Teclas apiladas: la altura de cada columna equivale a su porcentaje. `ancho` es el espacio disponible. */
export function columnas(pesos: number[], ancho: number): Distribucion {
  const ALTO = 5.6;
  const valores = pesos.slice(0, 20);
  const mayor = Math.max(...valores, 0) || 1;
  const altos = valores.map((peso) => Math.max(0.22, (peso / mayor) * ALTO));
  // Lo más fino que permite el número de teclas
  const grosor = Math.max(0.36, altos.reduce((a, b) => a + b, 0) / Math.max(1, TECLAS.length - valores.length));
  const separacion = ancho / Math.max(1, valores.length);
  const lado = Math.min(2.8, separacion * 0.6);
  const piezas: Pieza[] = [];
  altos.forEach((alto, grupo) => {
    const cuantas = Math.ceil(alto / grosor - 1e-6);
    for (let n = 0; n < cuantas && piezas.length < TECLAS.length; n++) {
      const tramo = Math.min(grosor, alto - n * grosor);
      const junta = tramo * 0.14;
      piezas.push(
        pieza({
          x: (grupo - (valores.length - 1) / 2) * separacion,
          y: n * grosor + tramo / 2,
          w: lado,
          h: tramo - junta,
          d: Math.min(lado, 2),
          luz: n === cuantas - 1 ? 1 : 0,
          frio: 0.16,
          aire: n / Math.ceil(ALTO / grosor),
          grupo,
          junta,
        }),
      );
    }
  });
  while (piezas.length < TECLAS.length) piezas.push(pieza({ esc: 0, y: -0.2, aire: 0 }));
  return { piezas, base: { x: 0, y: -0.2, z: 0, rx: 0, w: separacion * valores.length, h: 0.5, d: 2.8, esc: 1 } };
}

/** Bloques de teclas: el primer lugar al centro, el segundo a su izquierda, el tercero a su derecha. */
export function podio(premios: number): Distribucion {
  const puestos = Math.min(Math.max(1, premios), 6);
  const lado = puestos > 4 ? 2 : 3;
  const FILAS = [5, 4, 3, 2, 2, 2];
  const PASO = 1.02;
  const sitio = (r: number) => (r === 0 ? 0 : Math.ceil(r / 2) * (r % 2 ? -1 : 1));
  const sitios = Array.from({ length: puestos }, (_, r) => sitio(r));
  const centro = puestos === 1 ? 0 : (Math.min(...sitios) + Math.max(...sitios)) / 2;
  const piezas: Pieza[] = [];
  sitios.forEach((lugar, grupo) => {
    // Con tres o más, el primero queda en x = 0; con dos, el conjunto se centra solo
    const cx = (lugar - (puestos % 2 ? 0 : centro)) * (lado * PASO + 0.35);
    for (let c = 0; c < lado; c++) {
      const x = cx + (c - (lado - 1) / 2) * PASO;
      const filas = FILAS[grupo];
      for (let f = 0; f < filas; f++) {
        const rotulo = f === filas - 2 && c === Math.floor(lado / 2);
        piezas.push(
          pieza({
            x,
            y: (f + 0.5) * PASO,
            rx: DE_PIE,
            w: 0.94,
            d: 0.94,
            letra: rotulo ? String(grupo + 1) : "",
            cuerpo: 0.7,
            aire: (f / 6) * 0.8,
            grupo,
          }),
        );
      }
      piezas.push(pieza({ x, y: filas * PASO + 0.05, z: -0.55, w: 0.94, d: 1.2, h: 0.3, aire: 0.9, grupo }));
    }
  });
  while (piezas.length < TECLAS.length) piezas.push(pieza({ esc: 0, z: -2, y: 0.5 }));
  return { piezas, base: { x: 0, y: -0.25, z: -0.4, rx: 0, w: puestos * (lado * PASO + 0.35) + 1.6, h: 0.45, d: 3.4, esc: 1 } };
}

/** Manzanas de una ciudad abstracta alrededor del marcador. No representa calles reales. */
export function mapa(): Distribucion {
  const sitios: [number, number][] = [];
  for (let f = -3; f <= 3; f++) for (let c = -5; c <= 5; c++) if (Math.abs(f) + Math.abs(c) > 1) sitios.push([c, f]);
  sitios.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const marcador = indice("entrar");
  let siguiente = 0;
  return {
    piezas: TECLAS.map((_, i) => {
      if (i === marcador) return pieza({ y: 0.25, w: 1.7, d: 1.7, h: 0.5, luz: 1 });
      const [c, f] = sitios[siguiente++];
      const h = 0.35 + azar(i, 11) ** 2 * 1.5;
      return pieza({
        x: c * 2.3 + (azar(i, 12) - 0.5) * 0.4,
        y: h / 2,
        z: f * 2.3 + (azar(i, 13) - 0.5) * 0.4,
        w: 1 + azar(i, 14) * 0.7,
        d: 1 + azar(i, 15) * 0.7,
        h,
        frio: 0.1 + azar(i, 16) * 0.12,
        aire: Math.min(1, Math.hypot(c, f) / 6),
      });
    }),
    base: { x: 0, y: -0.35, z: 0, rx: 0, w: 32, h: 0.5, d: 22, esc: 0 },
  };
}
