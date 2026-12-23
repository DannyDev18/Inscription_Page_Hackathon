import { describe, expect, it } from "vitest";
import { azar, celdasCorazon, celdasFaja, corazon, enTramos, faja, normalizar, tejer } from "./tejido";

const hilosDe = (celdas: ReturnType<typeof celdasFaja>) =>
  [...new Set(celdas.flat().flatMap((celda) => (celda ? [celda.hilo] : [])))].sort();

describe("azar", () => {
  it("repite la secuencia con la misma semilla y se queda entre 0 y 1", () => {
    const [a, b] = [azar("killa"), azar("killa")];
    for (let i = 0; i < 200; i++) {
      const numero = a();
      expect(numero).toBe(b());
      expect(numero).toBeGreaterThanOrEqual(0);
      expect(numero).toBeLessThan(1);
    }
  });
});

describe("faja", () => {
  it("ignora tildes, mayúsculas y espacios de más", () => {
    expect(normalizar("  killa  láb ")).toBe("killa lab");
    expect(faja("Killa Lab", 4)).toEqual(faja("killa  láb", 4));
  });

  it("es distinta para cada nombre", () => {
    const fajas = Array.from({ length: 300 }, (_, i) => JSON.stringify(faja(`Equipo ${i}`, 5)));
    expect(new Set(fajas).size).toBe(300);
  });

  it.each([1, 2, 3, 4, 5])("usa exactamente %i hilos, uno por integrante", (integrantes) => {
    const esperados = Array.from({ length: integrantes }, (_, i) => i);
    for (const nombre of ["Killa Lab", "Sumak", "ñandú 7", "X9"]) {
      expect(hilosDe(celdasFaja(nombre, integrantes))).toEqual(esperados);
    }
  });

  it.each([0, 6, 2.5, NaN])("rechaza %s integrantes", (integrantes) => {
    expect(() => faja("Killa Lab", integrantes)).toThrow(RangeError);
  });

  it("es simétrica de izquierda a derecha", () => {
    for (const fila of celdasFaja("Killa Lab", 5)) expect([...fila].reverse()).toEqual(fila);
  });
});

it("los tramos juntos tienen las mismas puntadas que la faja entera", () => {
  const celdas = celdasFaja("Killa Lab", 5);
  const contar = (tejido: ReturnType<typeof tejer>) =>
    tejido.filas.flatMap(({ trazos }) => trazos.flatMap(({ d }) => d.match(/M/g) ?? [])).length;
  const tramos = enTramos(celdas, 7);
  expect(tramos).toHaveLength(7);
  expect(tramos.reduce((total, tramo) => total + contar(tramo), 0)).toBe(contar(tejer(celdas)));
});

describe("corazón", () => {
  it("ordena las filas de arriba hacia abajo y todas tienen hilo", () => {
    const { filas } = corazon();
    expect(filas.map(({ indice }) => indice)).toEqual(filas.map((_, i) => i));
    expect(filas.every(({ trazos }) => trazos.length > 0)).toBe(true);
  });

  it.each([1, 3, 5])("reparte %i hilos en columnas seguidas", (hilos) => {
    const celdas = celdasCorazon(hilos);
    expect(hilosDe(celdas)).toHaveLength(hilos);
    for (const fila of celdas) {
      const orden = fila.flatMap((celda) => (celda ? [celda.hilo] : []));
      expect(orden).toEqual([...orden].sort());
    }
  });
});
