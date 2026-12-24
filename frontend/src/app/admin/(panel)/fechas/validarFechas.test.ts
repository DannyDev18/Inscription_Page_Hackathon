import { expect, it } from "vitest";
import { type FormularioEvento, formatearDolares, leerCentavos, validarFechasYCosto } from "./validarFechas";

const valido: FormularioEvento = {
  inscripcion_abre: "2027-01-10T08:00",
  inscripcion_cierra: "2027-01-25T23:59",
  inicia: "2027-02-04T08:00",
  entrega_cierra: "2027-02-05T16:00",
  termina: "2027-02-05T18:00",
  costo: "25,50",
  min_integrantes: "2",
  max_integrantes: "5",
};

it("acepta fechas en orden correcto y cierre de entregas igual al fin", () => {
  expect(validarFechasYCosto(valido)).toEqual({});
  expect(validarFechasYCosto({ ...valido, termina: valido.entrega_cierra })).toEqual({});
});

it("indica contra qué fecha choca cada error de orden", () => {
  expect(validarFechasYCosto({ ...valido, inscripcion_cierra: valido.inscripcion_abre }).inscripcion_cierra).toContain(
    "apertura de inscripciones",
  );
  expect(validarFechasYCosto({ ...valido, inicia: "2027-01-20T08:00" }).inicia).toContain("cierre de inscripciones");
  expect(validarFechasYCosto({ ...valido, entrega_cierra: valido.inicia }).entrega_cierra).toContain("inicio del evento");
  expect(validarFechasYCosto({ ...valido, termina: "2027-02-05T15:59" }).termina).toContain("cierre de entregas");
});

it("convierte dólares con punto o coma sin errores decimales", () => {
  expect(leerCentavos("0")).toBe(0);
  expect(leerCentavos("0,00")).toBe(0);
  expect(leerCentavos("19.99")).toBe(1999);
  expect(leerCentavos("15,5")).toBe(1550);
  expect(leerCentavos("-1")).toBeNull();
  expect(leerCentavos("10.123")).toBeNull();
  expect(leerCentavos("")).toBeNull();
  expect(formatearDolares(1999)).toBe("19.99");
});

it("valida costo y tamaño del equipo de 1 a 5", () => {
  expect(validarFechasYCosto({ ...valido, costo: "-5" })).toHaveProperty("costo_centavos");
  expect(validarFechasYCosto({ ...valido, min_integrantes: "0" })).toHaveProperty("min_integrantes");
  expect(validarFechasYCosto({ ...valido, max_integrantes: "6" })).toHaveProperty("max_integrantes");
  expect(validarFechasYCosto({ ...valido, min_integrantes: "4", max_integrantes: "3" }).max_integrantes).toContain(
    "mínimo",
  );
});
