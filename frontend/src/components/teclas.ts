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

/** Colores de las teclas encendidas, tomados del teclado de los afiches. */
export const COLOR_TECLA = {
  ambar: "#ffbe2e",
  claro: "#fff4e3",
  naranja: "#f0622a",
  turquesa: "#1ba298",
  fucsia: "#dc2f7c",
};
export type Tono = keyof typeof COLOR_TECLA;

/** Repartidos para que dos teclas vecinas del nombre no queden iguales. Las demás van en ámbar. */
const TONOS: Record<string, Tono> = {
  h: "claro",
  i: "claro",
  espacio: "claro",
  a: "naranja",
  n: "naranja",
  s: "turquesa",
  u: "turquesa",
  e: "turquesa",
  r: "fucsia",
  o: "fucsia",
  v: "fucsia",
};
export const tonoDe = (id: string): Tono => TONOS[id] ?? "ambar";
/** Sobre estos colores la letra va oscura; en los demás, clara. */
export const conLetraOscura = (tono: Tono) => tono === "ambar" || tono === "claro";

/** Un número suelto al final del nombre: la edición, que se destaca como en el logo. */
export function separarNumero(texto: string): [string, string] {
  const [, antes, numero] = texto.match(/^(.*\s)(\d+)$/) ?? [];
  return numero ? [antes, numero] : [texto, ""];
}

/** El nombre en una o dos líneas de largo parecido. El número final nunca queda solo. */
export function enLineas(nombre: string): string[] {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length > 1 && /^\d+$/.test(partes[partes.length - 1])) partes.push(partes.splice(-2).join(" "));
  if (partes.length < 2) return partes;
  const cortes = partes.slice(1).map((_, i) => [partes.slice(0, i + 1).join(" "), partes.slice(i + 1).join(" ")]);
  const largo = (lineas: string[]) => Math.max(...lineas.map((linea) => linea.length));
  return cortes.reduce((mejor, corte) => (largo(corte) < largo(mejor) ? corte : mejor));
}
