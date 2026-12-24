import { juntarEspacios, normalizar } from "@/lib/validar";

export type FormatoFilas = "lista" | "pares" | "fotos";

const TIPOS_IMAGEN = ["image/jpeg", "image/png"];
const MAXIMO_IMAGEN_BYTES = 5 * 1024 * 1024;

/** Reemplaza saltos de línea por espacios y, en formatos con separador, «|» por «/». */
export function limpiarCelda(texto: string, sinBarra: boolean) {
  const unaLinea = texto.replace(/[\r\n]+/g, " ");
  return sinBarra ? unaLinea.replaceAll("|", "/") : unaLinea;
}

/** Convierte el texto guardado en la base en filas editables. */
export function textoAFilas(texto: string, formato: FormatoFilas): string[][] {
  const lineas = texto
    .split("\n")
    .map((linea) => linea.trim())
    .filter(Boolean);
  if (formato === "lista") return lineas.map((linea) => [linea]);
  return lineas.map((linea) => {
    const [primero, ...resto] = linea.split("|");
    return [primero.trim(), resto.join("|").trim()];
  });
}

const juntar = (celda: string | undefined, sinBarra: boolean) => juntarEspacios(limpiarCelda(celda ?? "", sinBarra));

/** Convierte las filas del editor en el texto que se envía a la API, sin espacios de más. */
export function filasATexto(filas: readonly (readonly string[])[], formato: FormatoFilas): string {
  if (formato === "lista") {
    return filas
      .map((fila) => juntar(fila[0], false))
      .filter(Boolean)
      .join("\n");
  }
  return filas
    .map((fila) => {
      const primero = juntar(fila[0], true);
      const segundo = juntar(fila[1], true);
      if (!primero && !segundo) return "";
      return segundo ? `${primero} | ${segundo}` : primero;
    })
    .filter(Boolean)
    .join("\n");
}

/** Mueve un elemento de posición sin mutar la lista original. */
export function moverFila<T>(filas: readonly T[], desde: number, hacia: number): T[] {
  if (desde === hacia || desde < 0 || hacia < 0 || desde >= filas.length || hacia >= filas.length) {
    return [...filas];
  }
  const copia = [...filas];
  const [movido] = copia.splice(desde, 1);
  copia.splice(hacia, 0, movido);
  return copia;
}

/** Detecta la palabra «ejemplo» fuera de la expresión «por ejemplo». */
export function diceEjemplo(texto: string) {
  return /\bejemplos?\b/i.test(texto.replace(/\bpor\s+ejemplo\b/gi, ""));
}

/** Columnas cuyo detalle suele llevar frases largas y conviene editar en un textarea que crece. */
export function esDetalleLargo(columna: string) {
  const nombre = normalizar(columna);
  return ["respuesta", "descripcion", "detalle", "regla"].some((palabra) => nombre.includes(palabra));
}

/** Índices de las filas cuyo nombre en la primera columna repite otro anterior (sin tildes ni mayúsculas). */
export function nombresRepetidos(filas: readonly (readonly string[])[]): number[] {
  const vistos = new Set<string>();
  const repetidos: number[] = [];
  filas.forEach((fila, i) => {
    const clave = normalizar(fila[0] ?? "");
    if (!clave) return;
    if (vistos.has(clave)) repetidos.push(i);
    else vistos.add(clave);
  });
  return repetidos;
}

/** Comprueba tipo y peso de una imagen antes de subirla. */
export function validarImagen(archivo: File): string | null {
  if (!TIPOS_IMAGEN.includes(archivo.type)) return "Sube una imagen JPG o PNG.";
  if (archivo.size > MAXIMO_IMAGEN_BYTES) return "La imagen pesa más de 5 MB. Sube una más liviana.";
  return null;
}

export const estaPendiente = (texto: { publico: boolean; confirmado: boolean; de_ejemplo: boolean }) =>
  texto.publico && (!texto.confirmado || texto.de_ejemplo);
