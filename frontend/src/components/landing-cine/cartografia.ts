import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";

export const ESTILO = "https://tiles.openfreemap.org/styles/positron";

const MARCA = ["noche", "marino", "indigo", "brillo", "ambar", "claro"] as const;
type Marca = Record<(typeof MARCA)[number], string>;

/** Los seis colores de globals.css: si cambian allá, el mapa cambia con ellos. */
export function leerMarca(nodo: Element): Marca {
  const estilo = getComputedStyle(nodo);
  return Object.fromEntries(MARCA.map((color) => [color, estilo.getPropertyValue(`--${color}`).trim()])) as Marca;
}

/** Mezcla dos colores #rrggbb. MapLibre no entiende color-mix(). */
export function mezclar(a: string, b: string, parte: number) {
  const canal = (color: string, i: number) => parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) => Math.round(canal(a, i) + (canal(b, i) - canal(a, i)) * parte).toString(16).padStart(2, "0"))
    .join("")}`;
}

/** Aquí se decide qué color de la marca lleva cada parte del mapa. */
const colores = ({ noche, marino, indigo, brillo, claro }: Marca) => ({
  fondo: marino,
  agua: noche,
  parques: mezclar(marino, indigo, 0.5),
  edificios: mezclar(marino, brillo, 0.2),
  bordeEdificios: mezclar(marino, brillo, 0.38),
  senderos: mezclar(marino, brillo, 0.3),
  calles: mezclar(marino, brillo, 0.42),
  avenidas: brillo,
  bordeAvenidas: noche,
  letras: claro,
  letrasMenores: mezclar(brillo, claro, 0.6),
  contorno: noche,
});

type Paleta = ReturnType<typeof colores>;
type Pintura = (c: Paleta) => Record<string, unknown>;

const relleno = (color: keyof Paleta): Pintura => (c) => ({ "fill-color": c[color] });
const linea = (color: keyof Paleta): Pintura => (c) => ({ "line-color": c[color] });
const letra = (color: keyof Paleta): Pintura => (c) => ({
  "text-color": c[color],
  "text-halo-color": c.contorno,
  "text-halo-width": 1.6,
  "text-halo-blur": 0,
});

/** Las capas de Positron que se quedan, por su id real. Escudos de ruta, aeropuertos y límites no aparecen. */
const CAPAS: Record<string, Pintura> = {
  background: (c) => ({ "background-color": c.fondo }),
  park: relleno("parques"),
  water: relleno("agua"),
  landcover_wood: relleno("parques"),
  waterway: linea("agua"),
  building: (c) => ({ "fill-color": c.edificios, "fill-outline-color": c.bordeEdificios }),
  tunnel_motorway_casing: linea("bordeAvenidas"),
  tunnel_motorway_inner: linea("avenidas"),
  highway_path: linea("senderos"),
  highway_minor: linea("calles"),
  highway_major_casing: linea("bordeAvenidas"),
  highway_major_inner: linea("avenidas"),
  highway_motorway_casing: linea("bordeAvenidas"),
  highway_motorway_inner: linea("avenidas"),
  highway_motorway_bridge_casing: linea("bordeAvenidas"),
  highway_motorway_bridge_inner: linea("avenidas"),
  waterway_line_label: letra("letrasMenores"),
  water_name_point_label: letra("letrasMenores"),
  water_name_line_label: letra("letrasMenores"),
  "highway-name-path": letra("letrasMenores"),
  "highway-name-minor": letra("letrasMenores"),
  "highway-name-major": letra("letras"),
  label_other: letra("letrasMenores"),
  label_village: letra("letras"),
  label_town: letra("letras"),
  label_city: letra("letras"),
};

const NOMBRE: ExpressionSpecification = ["coalesce", ["get", "name:es"], ["get", "name"]];

/** Convierte el estilo de OpenFreeMap en el de la marca, sin tocar el original. */
export function vestir(estilo: StyleSpecification, marca: Marca, origen: string): StyleSpecification {
  const paleta = colores(marca);
  const layers = estilo.layers
    .filter((capa) => capa.id in CAPAS)
    .map((capa) => {
      const nueva = { ...capa, paint: { ...capa.paint, ...CAPAS[capa.id](paleta) } } as LayerSpecification;
      if (nueva.type !== "symbol") return nueva;
      const fuente = capa.id === "highway-name-major" || /^label_(village|town|city)$/.test(capa.id) ? "poppins-semibold" : "poppins-medium";
      const layout = { ...nueva.layout, "text-field": NOMBRE, "text-font": [fuente] };
      delete layout["icon-image"];
      return { ...nueva, layout };
    });
  const usadas = new Set(layers.map((capa) => "source" in capa && capa.source));
  return {
    version: 8,
    sources: Object.fromEntries(Object.entries(estilo.sources).filter(([id]) => usadas.has(id))),
    glyphs: `${origen}/mapa/{fontstack}/{range}.pbf`,
    layers,
  };
}

/** Los caracteres que Poppins no trae se piden a OpenFreeMap, en Noto Sans. */
export function pedirGlifos(url: string) {
  const rango = url.match(/\/mapa\/poppins-[a-z]+\/(\d+-\d+)\.pbf$/)?.[1];
  const propio = !rango || ["0-255", "256-511", "8192-8447"].includes(rango);
  return { url: propio ? url : `https://tiles.openfreemap.org/fonts/Noto%20Sans%20Regular/${rango}.pbf` };
}

/** De "latitud, longitud", como lo copia Google Maps, a [longitud, latitud], como lo pide MapLibre. */
export function leerPunto(texto = ""): [number, number] | null {
  const partes = texto.split(",").map((parte) => parte.trim());
  const [latitud, longitud] = partes.map(Number);
  const valido = partes.length === 2 && partes.every(Boolean) && Math.abs(latitud) <= 90 && Math.abs(longitud) <= 180;
  return valido ? [longitud, latitud] : null;
}

export const enlaceRuta = (punto: [number, number] | null, direccion: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(punto ? `${punto[1]},${punto[0]}` : direccion)}`;
