import { describe, expect, it } from "vitest";
import { hito, restante } from "./tiempo";

describe("restante", () => {
  it("reparte el tiempo en días, horas, minutos y segundos", () => {
    expect(restante(((37 * 24 + 7) * 3600 + 5 * 60 + 9) * 1000).map(([v]) => v)).toEqual(["37", "07", "05", "09"]);
    expect(restante(86_400_000)[0]).toEqual(["1", "día"]);
  });
  it("no baja de cero", () => {
    expect(restante(-5000).map(([v]) => v)).toEqual(["0", "00", "00", "00"]);
  });
});

describe("hito", () => {
  it("separa la hora de la fecha", () => {
    expect(hito("jueves, 4 de febrero, 08:00")).toEqual({ hora: "08:00", fecha: "jueves, 4 de febrero" });
    expect(hito("08:00 - Registro")).toEqual({ hora: "08:00", fecha: "Registro" });
  });
  it("acepta títulos sin hora o solo con hora", () => {
    expect(hito("Mañana")).toEqual({ hora: "", fecha: "Mañana" });
    expect(hito("15:00")).toEqual({ hora: "15:00", fecha: "" });
  });
});
