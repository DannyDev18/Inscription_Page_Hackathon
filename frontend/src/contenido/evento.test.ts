import { expect, it } from "vitest";
import { evento, visible } from "./evento";

it("visible devuelve el valor solo si está confirmado", () => {
  expect(visible({ confirmado: true, valor: "Sí" })).toBe("Sí");
  expect(visible({ confirmado: false, nota: "Falta" })).toBeNull();
});

it("solo están confirmados los datos que la organización confirmó", () => {
  const confirmados = Object.entries(evento).flatMap(([clave, dato]) => (dato.confirmado ? [clave] : []));
  expect(confirmados).toEqual(["nombre", "lugar", "organiza", "maximoIntegrantes"]);
});

it("ningún dato pendiente lleva un valor escondido", () => {
  for (const dato of Object.values(evento)) if (!dato.confirmado) expect(dato).not.toHaveProperty("valor");
});
