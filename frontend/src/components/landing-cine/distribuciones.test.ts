import { describe, expect, it } from "vitest";
import { TECLAS } from "@/components/teclas";
import { agenda, columnas, equipo, mapa, placa, podio, renglones, teclado } from "./distribuciones";

const visibles = (d: ReturnType<typeof teclado>) => d.piezas.filter((p) => p.esc > 0);

describe("todas las formaciones", () => {
  it("usan siempre las mismas teclas, sin valores rotos", () => {
    const todas = [teclado(), equipo(5), placa("Killa Lab"), agenda(["08:00"]), columnas([40, 60], 20), podio(3), mapa()];
    for (const { piezas, base } of todas) {
      expect(piezas).toHaveLength(TECLAS.length);
      const numeros = [...piezas, base].flatMap((p) => Object.values(p).filter((v) => typeof v === "number"));
      expect(numeros.every(Number.isFinite)).toBe(true);
    }
  });
});

describe("equipo", () => {
  it("levanta tantas teclas como personas admite y solo una es la del líder", () => {
    const suelo = teclado().piezas;
    for (const n of [1, 5, 8]) {
      const levantadas = equipo(n).piezas.filter((p, i) => p.y !== suelo[i].y);
      expect(levantadas).toHaveLength(n);
      expect(levantadas.filter((p) => p.luz === 1)).toHaveLength(1);
    }
  });
});

describe("placa", () => {
  it("escribe el nombre en orden, con la inicial de cada palabra encendida", () => {
    const letras = placa("Año Ñandú").piezas.filter((p) => p.orden !== undefined);
    letras.sort((a, b) => a.orden! - b.orden!);
    expect(letras.map((p) => p.letra).join("")).toBe("AÑOÑANDÚ");
    expect(letras.filter((p) => p.luz === 1).map((p) => p.letra)).toEqual(["A", "Ñ"]);
  });

  it("acepta el nombre más largo sin repetir teclas ni salirse", () => {
    for (const nombre of ["a".repeat(40), "Los programadores del volcán Tungurahua", "🚀🚀 equipo"]) {
      const letras = placa(nombre).piezas.filter((p) => p.orden !== undefined);
      expect(letras).toHaveLength([...nombre.replaceAll(" ", "")].length);
      expect(Math.max(...letras.map((p) => Math.abs(p.x) + p.esc / 2))).toBeLessThanOrEqual(6.6);
    }
  });

  it("no parte palabras que caben", () => {
    expect(renglones("Los del volcán").map((r) => r.join(""))).not.toContain("volc");
  });
});

describe("agenda", () => {
  it("una tecla grande por hito, de izquierda a derecha", () => {
    const grandes = agenda(["08:00", "15:00", "18:00"]).piezas.filter((p) => p.grupo !== undefined);
    grandes.sort((a, b) => a.x - b.x);
    expect(grandes.map((p) => p.letra)).toEqual(["08:00", "15:00", "18:00"]);
  });
});

describe("columnas", () => {
  it("la altura de cada columna es proporcional a su porcentaje", () => {
    const pesos = [40, 35, 25];
    const piezas = columnas(pesos, 20).piezas;
    const altos = pesos.map((_, i) => piezas.filter((p) => p.grupo === i).reduce((suma, p) => suma + p.h + p.junta!, 0));
    expect(altos[1] / altos[0]).toBeCloseTo(35 / 40, 2);
    expect(altos[2] / altos[0]).toBeCloseTo(25 / 40, 2);
  });

  it("funciona con un criterio, con muchos y con pesos sin número", () => {
    for (const pesos of [[100], Array(12).fill(8), [0, 0]]) {
      const piezas = columnas(pesos, 20).piezas;
      pesos.forEach((_, i) => expect(piezas.some((p) => p.grupo === i)).toBe(true));
    }
  });
});

describe("podio", () => {
  it("el primer lugar va al centro y es el más alto", () => {
    const piezas = podio(3).piezas;
    const cima = (r: number) => Math.max(...piezas.filter((p) => p.grupo === r).map((p) => p.y));
    expect(cima(0)).toBeGreaterThan(cima(1));
    expect(cima(1)).toBeGreaterThan(cima(2));
    const centro = piezas.filter((p) => p.grupo === 0);
    expect(centro.reduce((s, p) => s + p.x, 0) / centro.length).toBeCloseTo(0);
  });

  it("acepta de uno a muchos premios", () => {
    for (const n of [1, 2, 4, 6, 9]) expect(visibles(podio(n)).length).toBeGreaterThan(0);
  });
});
