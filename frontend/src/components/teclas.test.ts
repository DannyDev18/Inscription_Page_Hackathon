import { describe, expect, it } from "vitest";
import { ANCHO, palabras, pulsaciones, TECLAS } from "./teclas";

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
