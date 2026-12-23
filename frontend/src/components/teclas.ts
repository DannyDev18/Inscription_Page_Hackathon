// Distribución del teclado y letras de cada placa. Funciones puras, sin dibujo.

export type Tecla = { id: string; texto: string; x: number; y: number; ancho: number };

/** Ancho del teclado, en teclas de tamaño normal. */
export const ANCHO = 15;

const letras = (fila: string): [string, number][] => [...fila].map((letra) => [letra, 1]);
const FILAS: [string, number][][] = [
  [...letras("º1234567890'¡"), ["retroceso", 2]],
  [["tab", 1.5], ...letras("qwertyuiop`+"), ["ç", 1.5]],
  [["mayús", 1.75], ...letras("asdfghjklñ´"), ["entrar", 2.25]],
  [["⇧", 1.25], ...letras("<zxcvbnm,.-"), ["⇧ ", 2.75]],
  [["ctrl", 1.25], ["fn", 1.25], ["alt", 1.25], ["espacio", 6.25], ["altgr", 1.25], ["◂", 1.25], ["▾", 1.25], ["▸", 1.25]],
];

export const TECLAS: Tecla[] = FILAS.flatMap((fila, y) => {
  let x = 0;
  return fila.map(([id, ancho]) => {
    const tecla = { id, texto: id === "espacio" ? "" : id.length === 1 ? id.toUpperCase() : id.trim(), x, y, ancho };
    x += ancho;
    return tecla;
  });
});

/** Teclas que hay que pulsar, en orden, para escribir un texto. La ñ tiene la suya; las tildes no cuentan. */
export function pulsaciones(texto: string): string[] {
  return [...texto.toLowerCase()]
    .map((letra) => (letra === "ñ" ? letra : letra.normalize("NFD").replace(/\p{M}/gu, "")))
    .map((letra) => (letra === " " ? "espacio" : letra))
    .filter((id) => TECLAS.some((tecla) => tecla.id === id));
}

const partidor = new Intl.Segmenter("es", { granularity: "grapheme" });

/** Palabras de un nombre, separadas en letras completas aunque lleven tilde o sean un emoji. */
export const palabras = (nombre: string): string[][] =>
  nombre
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((palabra) => [...partidor.segment(palabra.toLocaleUpperCase("es"))].map(({ segment }) => segment));
