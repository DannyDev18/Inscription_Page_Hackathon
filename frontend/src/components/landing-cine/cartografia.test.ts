import type { StyleSpecification } from "maplibre-gl";
import { describe, expect, it } from "vitest";
import { enlaceRuta, leerPunto, mezclar, pedirGlifos, vestir } from "./cartografia";

const MARCA = { noche: "#070b23", marino: "#0e1644", indigo: "#2832ae", brillo: "#7c89ff", ambar: "#fab13e", claro: "#fcfbf7" };

describe("el punto de la sede", () => {
  it("se escribe como en Google Maps y se entrega en el orden de MapLibre", () => {
    expect(leerPunto("-1.267872, -78.624224")).toEqual([-78.624224, -1.267872]);
  });

  it("se descarta si está incompleto, no es un número o no existe en la Tierra", () => {
    for (const malo of [undefined, "", "-1.26", "-1.26,", "norte, sur", "-100, 20", "10, 200", "1, 2, 3"]) expect(leerPunto(malo)).toBeNull();
  });

  it("da la ruta con el punto, o con la dirección si no hay punto", () => {
    expect(enlaceRuta([-78.6, -1.2], "x")).toBe("https://www.google.com/maps/dir/?api=1&destination=-1.2%2C-78.6");
    expect(enlaceRuta(null, "Av. Uno y Dos")).toContain("destination=Av.%20Uno%20y%20Dos");
  });
});

describe("el estilo del mapa", () => {
  const original = {
    version: 8,
    sprite: "https://x/sprite",
    sources: { sombra: { type: "raster", tiles: [] }, calles: { type: "vector", url: "https://x" } },
    layers: [
      { id: "background", type: "background", paint: { "background-color": "white" } },
      { id: "highway_major_inner", type: "line", source: "calles", "source-layer": "t", paint: { "line-color": "#fff", "line-width": 4 } },
      { id: "highway_minor", type: "line", source: "calles", "source-layer": "t", paint: { "line-color": "#ddd" } },
      { id: "label_town", type: "symbol", source: "calles", "source-layer": "p", layout: { "icon-image": "punto", "text-font": ["Noto Sans Regular"] } },
      { id: "airport", type: "symbol", source: "calles", "source-layer": "a" },
    ],
  } as StyleSpecification;
  const vestido = vestir(original, MARCA, "https://hatary.ec");
  const capa = (id: string) => vestido.layers.find((l) => l.id === id) as { paint: Record<string, unknown>; layout: Record<string, unknown> };

  it("usa la marca, distingue avenidas de calles y conserva los anchos", () => {
    expect(capa("background").paint["background-color"]).toBe(MARCA.marino);
    expect(capa("highway_major_inner").paint).toEqual({ "line-color": MARCA.brillo, "line-width": 4 });
    expect(capa("highway_minor").paint["line-color"]).not.toBe(MARCA.brillo);
  });

  it("escribe con la letra propia y quita lo que distrae", () => {
    expect(capa("label_town").layout).toMatchObject({ "text-font": ["poppins-semibold"] });
    expect(capa("label_town").layout).not.toHaveProperty("icon-image");
    expect(capa("airport")).toBeUndefined();
    expect(Object.keys(vestido.sources)).toEqual(["calles"]);
    expect(vestido.sprite).toBeUndefined();
  });

  it("no cambia el estilo original", () => {
    expect(original.layers[0].paint).toEqual({ "background-color": "white" });
  });

  it("mezcla colores", () => {
    expect(mezclar("#000000", "#ffffff", 0.5)).toBe("#808080");
  });

  it("pide fuera solo los caracteres que Poppins no trae", () => {
    expect(pedirGlifos("https://hatary.ec/mapa/poppins-medium/0-255.pbf").url).toContain("hatary.ec");
    expect(pedirGlifos("https://hatary.ec/mapa/poppins-medium/1024-1279.pbf").url).toContain("Noto%20Sans%20Regular/1024-1279.pbf");
  });
});
