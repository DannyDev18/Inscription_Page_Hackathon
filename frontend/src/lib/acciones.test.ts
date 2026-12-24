import { expect, it } from "vitest";
import { detalleAccion } from "./acciones";

it("cuenta los cambios del evento en hora de Ecuador", () => {
  const cambios = {
    inicia: ["2026-12-24 03:24:00+00:00", "2027-01-02 22:35:00-05:00"],
    max_integrantes: ["None", "5"],
  };
  expect(detalleAccion("cambiar_evento", cambios)).toBe(
    "inicio del evento: 2026-12-23 22:24 → 2027-01-02 22:35 · máximo de personas: vacío → 5",
  );
  expect(detalleAccion("cambiar_evento", { costo_centavos: ["2500", "3000"] })).toMatch(/^costo: \D*25.00 → \D*30.00$/);
});

it("cuenta los demás detalles", () => {
  expect(detalleAccion("guardar_rol", { permisos: ["ver_equipos", "avisos"], segundo_factor: true })).toBe(
    "permisos: ver_equipos, avisos · pide código al entrar: sí",
  );
  expect(detalleAccion("ingresar", null)).toBe("");
});
