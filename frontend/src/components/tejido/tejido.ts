// Funciones puras: mismo dato de entrada, mismo tejido. El patrón es geométrico e inventado.

export type Trazo = { d: string; hilo: number; color: string };
export type Fila = { indice: number; trazos: Trazo[] };
export type Tejido = { ancho: number; alto: number; filas: Fila[] };
/** null es un hueco sin hilo. */
export type Celda = { hilo: number; color: string } | null;

const PUNTADA = 10;
const MAX_HILOS = 5;
const COLORES_FAJA = ["var(--rosa)", "var(--turquesa)", "var(--naranja)", "var(--sol)", "var(--coch)"];
// Sin cochinilla: el corazón va sobre ese fondo
const COLORES_CORAZON = ["var(--sol)", "var(--rosa)", "var(--turquesa)", "var(--naranja)", "var(--sol)"];

function exigirHilos(cantidad: number) {
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_HILOS) {
    throw new RangeError(`Los hilos deben ser un entero de 1 a ${MAX_HILOS}.`);
  }
}

export function normalizar(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/** Números de 0 a 1 siempre iguales para la misma semilla (FNV-1a y mulberry32). */
export function azar(semilla: string): () => number {
  let estado = 2166136261;
  for (let i = 0; i < semilla.length; i++) {
    estado = Math.imul(estado ^ semilla.charCodeAt(i), 16777619);
  }
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Convierte celdas en puntadas cruzadas, con un solo trazo por fila, hilo y color. */
export function tejer(celdas: Celda[][]): Tejido {
  const filas = celdas.map((fila, y) => {
    const trazos = new Map<string, Trazo>();
    fila.forEach((celda, x) => {
      if (!celda) return;
      const [x0, y0, x1, y1] = [x * PUNTADA, y * PUNTADA, (x + 1) * PUNTADA, (y + 1) * PUNTADA];
      const puntada = (x + y) % 2 === 0 ? `M${x0} ${y1}L${x1} ${y0}` : `M${x0} ${y0}L${x1} ${y1}`;
      const clave = `${celda.hilo} ${celda.color}`;
      const trazo = trazos.get(clave);
      if (trazo) trazo.d += puntada;
      else trazos.set(clave, { ...celda, d: puntada });
    });
    return { indice: y, trazos: [...trazos.values()] };
  });
  return { ancho: (celdas[0]?.length ?? 0) * PUNTADA, alto: celdas.length * PUNTADA, filas };
}

/** Faja única por equipo, con un hilo por integrante y simétrica de izquierda a derecha. */
export function celdasFaja(nombre: string, integrantes: number): Celda[][] {
  exigirHilos(integrantes);
  const siguiente = azar(normalizar(nombre));
  const entero = (min: number, max: number) => min + Math.floor(siguiente() * (max - min + 1));

  const colores = [...COLORES_FAJA];
  for (let i = colores.length - 1; i > 0; i--) {
    const j = entero(0, i);
    [colores[i], colores[j]] = [colores[j], colores[i]];
  }

  const MITAD = 24;
  const CENTRO = 6;
  const periodo = entero(5, 9);
  const [pasoX, pasoY, grosor, fase] = [entero(1, 2), entero(1, 3), entero(2, 4), entero(0, 4)];
  const nudos = Array.from({ length: CENTRO }, () => Array.from({ length: periodo + 1 }, () => siguiente() < 0.22));

  return Array.from({ length: CENTRO * 2 + 1 }, (_, y) =>
    Array.from({ length: MITAD * 2 }, (_, x) => {
      const dx = x < MITAD ? MITAD - 1 - x : x - MITAD;
      const dy = Math.abs(y - CENTRO);
      let hilo: number;
      if (dy === CENTRO) {
        // El borde recorre todos los hilos: así ningún integrante queda fuera
        hilo = Math.floor(dx / 3) % integrantes;
      } else {
        const enRombo = Math.abs((dx % (periodo * 2)) - periodo);
        const nudo = nudos[dy][enRombo] ? 1 : 0;
        hilo = (Math.floor((enRombo * pasoX + dy * pasoY) / grosor) + fase + nudo) % integrantes;
      }
      return { hilo, color: colores[hilo] };
    }),
  );
}

/** Corazón hecho de células; cada hilo ocupa un grupo de columnas seguidas. */
export function celdasCorazon(hilos: number = MAX_HILOS): Celda[][] {
  exigirHilos(hilos);
  const COLUMNAS = 35;
  const FILAS = 32;
  const centro = (COLUMNAS - 1) / 2;
  return Array.from({ length: FILAS }, (_, y) =>
    Array.from({ length: COLUMNAS }, (_, x) => {
      const h = ((x - centro) / centro) * 1.14;
      const v = 1.24 - (y / (FILAS - 1)) * 2.24;
      if ((h * h + v * v - 1) ** 3 - h * h * v ** 3 > 0) return null;
      const hilo = Math.floor((x * hilos) / COLUMNAS);
      const rombo = (Math.abs(x - centro) + Math.abs(y - 13)) % 7;
      return { hilo, color: rombo === 0 ? "var(--trama, var(--papel))" : COLORES_CORAZON[hilo] };
    }),
  ).filter((fila) => fila.some(Boolean));
}

/** Parte un tejido a lo ancho en tramos que encajan, para tejerlo de lado a lado. */
export function enTramos(celdas: Celda[][], cantidad: number): Tejido[] {
  const columnas = celdas[0]?.length ?? 0;
  return Array.from({ length: cantidad }, (_, i) => {
    const [desde, hasta] = [Math.floor((i * columnas) / cantidad), Math.floor(((i + 1) * columnas) / cantidad)];
    return tejer(celdas.map((fila) => fila.map((celda, x) => (x >= desde && x < hasta ? celda : null))));
  });
}

export const faja = (nombre: string, integrantes: number) => tejer(celdasFaja(nombre, integrantes));
export const corazon = (hilos?: number) => tejer(celdasCorazon(hilos));
