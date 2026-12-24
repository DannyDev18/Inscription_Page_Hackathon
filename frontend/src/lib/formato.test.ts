import { expect, it } from "vitest";
import {
  aCampoFecha,
  celular,
  cuantos,
  deCampoFecha,
  dinero,
  duracion,
  fechaHora,
  lineas,
  nombreSemestre,
  pares,
  peso,
  rangoDias,
  rutaFoto,
  soloFecha,
} from "./formato";

it("muestra las fechas en hora de Ecuador", () => {
  expect(fechaHora("2027-02-04T13:00:00Z")).toMatch(/jueves,? 4 de febrero,? 08:00/);
  expect(aCampoFecha("2027-01-30T04:59:00Z")).toBe("2027-01-29T23:59");
  expect(new Date(deCampoFecha("2027-01-29T23:59")).toISOString()).toBe("2027-01-30T04:59:00.000Z");
});

it("lee listas y pares de los textos", () => {
  expect(lineas(" uno \n\n dos")).toEqual(["uno", "dos"]);
  expect(lineas(undefined)).toEqual([]);
  expect(pares("08:00 | Ingreso\nSin detalle")).toEqual([
    { titulo: "08:00", detalle: "Ingreso" },
    { titulo: "Sin detalle", detalle: "" },
  ]);
});

it("da formato a dinero y tamaños", () => {
  expect(dinero(2550)).toContain("25,50");
  expect(peso(200)).toBe("1 KB");
  expect(peso(5 * 1024 * 1024)).toBe("5.0 MB");
});

it("une los días del evento", () => {
  expect(rangoDias("2027-02-04T13:00:00Z", "2027-02-05T23:00:00Z")).toBe("4 y 5 de febrero de 2027");
  expect(rangoDias("2027-02-04T13:00:00Z", "2027-02-04T23:00:00Z")).toBe("4 de febrero de 2027");
  expect(rangoDias("2027-02-28T13:00:00Z", "2027-03-01T23:00:00Z")).toBe("28 de febrero de 2027 al 1 de marzo de 2027");
});

it("una fecha sin hora no cambia de día", () => {
  expect(soloFecha("2027-01-19")).toBe("19 de enero de 2027");
});

it("dice cuánto falta", () => {
  const minuto = 60_000;
  expect(duracion(3 * minuto)).toBe("3 min");
  expect(duracion(310 * minuto)).toBe("5 h 10 min");
  expect(duracion(24 * 60 * minuto)).toBe("1 día");
  expect(duracion((2 * 24 + 4) * 60 * minuto)).toBe("2 días y 4 h");
  expect(duracion(-minuto)).toBe("0 min");
});

it("escribe igual celulares, semestres, cantidades y fotos", () => {
  expect(celular("0991234567")).toBe("099 123 4567");
  expect([1, 2, 3].map(nombreSemestre)).toEqual(["1.er semestre", "2.º semestre", "3.er semestre"]);
  expect([cuantos(1, "equipo", "equipos"), cuantos(0, "equipo", "equipos")]).toEqual(["1 equipo", "0 equipos"]);
  expect([rutaFoto("sede.jpg"), rutaFoto("/api/imagenes/1")]).toEqual(["/fotos/sede.jpg", "/api/imagenes/1"]);
});
