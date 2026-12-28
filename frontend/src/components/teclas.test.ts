import { describe, expect, it } from "vitest";
import { ANCHO, COLOR_TECLA, enLineas, palabras, pulsaciones, separarNumero, TECLAS, tonoDe } from "./teclas";

describe("teclado", () => {
  it("todas las filas llenan el ancho y no hay teclas repetidas", () => {
    for (let y = 0; y < 5; y++) {
      expect(TECLAS.filter((t) => t.y === y).reduce((total, t) => total + t.ancho, 0)).toBe(ANCHO);
    }
    expect(new Set(TECLAS.map((t) => t.id)).size).toBe(TECLAS.length);
  });

  it("escribe un texto tecla por tecla", () => {
    expect(pulsaciones("Año Ágil")).toEqual(["a", "ñ", "o", "espacio", "a", "g", "i", "l"]);
    expect(pulsaciones("a😀b")).toEqual(["a", "b"]);
  });
});

describe("nombre del evento", () => {
  it("se reparte en dos líneas parejas, como el logo", () => {
    expect(enLineas("Hatari Shunku Innovation 2")).toEqual(["Hatari Shunku", "Innovation 2"]);
    expect(enLineas("  Uno   Dos ")).toEqual(["Uno", "Dos"]);
    expect(enLineas("Hackatón")).toEqual(["Hackatón"]);
    expect(enLineas("")).toEqual([]);
  });

  it("no deja el número de la edición solo en una línea", () => {
    expect(enLineas("Innovation 2")).toEqual(["Innovation 2"]);
  });

  it("separa el número final, que va destacado", () => {
    expect(separarNumero("Innovation 2")).toEqual(["Innovation ", "2"]);
    expect(separarNumero("Innovation")).toEqual(["Innovation", ""]);
    expect(separarNumero("Web3")).toEqual(["Web3", ""]);
  });

  it("cada tecla encendida tiene un color conocido", () => {
    for (const { id } of TECLAS) expect(COLOR_TECLA[tonoDe(id)]).toMatch(/^#[0-9a-f]{6}$/);
    expect(tonoDe("2")).toBe("ambar");
  });
});

describe("placa del equipo", () => {
  it("separa palabras y letras completas", () => {
    expect(palabras("  killa   ñandú ")).toEqual([
      ["K", "I", "L", "L", "A"],
      ["Ñ", "A", "N", "D", "Ú"],
    ]);
    expect(palabras("a👩‍💻")).toEqual([["A", "👩‍💻"]]);
    expect(palabras("   ")).toEqual([]);
  });
});
