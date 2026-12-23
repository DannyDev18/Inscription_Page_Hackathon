import { expect, it } from "vitest";
import { aCampoFecha, deCampoFecha, dinero, fechaHora, lineas, pares, peso, rangoDias } from "./formato";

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
