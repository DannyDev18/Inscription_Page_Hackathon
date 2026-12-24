import { expect, it } from "vitest";
import {
  diceEjemplo,
  esDetalleLargo,
  estaPendiente,
  filasATexto,
  limpiarCelda,
  moverFila,
  nombresRepetidos,
  textoAFilas,
  validarImagen,
} from "./filas";

const imagen = (tipo: string, bytes: number) => new File([new Uint8Array(bytes)], "foto.jpg", { type: tipo });

it("convierte listas entre texto y filas sin conservar líneas vacías", () => {
  const filas = textoAFilas("  Primera regla \n\n  Segunda regla  \n", "lista");
  expect(filas).toEqual([["Primera regla"], ["Segunda regla"]]);
  expect(filasATexto([...filas, ["   "], ["Tercera\nregla"]], "lista")).toBe("Primera regla\nSegunda regla\nTercera regla");
});

it("convierte pares y fotos entre texto y filas", () => {
  const texto = "Banco Pichincha | Cuenta 123\nSin detalle\n  Pregunta  |  Respuesta larga  ";
  expect(textoAFilas(texto, "pares")).toEqual([
    ["Banco Pichincha", "Cuenta 123"],
    ["Sin detalle", ""],
    ["Pregunta", "Respuesta larga"],
  ]);
  expect(
    filasATexto(
      [
        ["Banco Pichincha", "Cuenta 123"],
        ["Sin detalle", ""],
        ["", ""],
        ["A | B", "Uno\nDos"],
      ],
      "pares",
    ),
  ).toBe("Banco Pichincha | Cuenta 123\nSin detalle\nA / B | Uno Dos");

  expect(textoAFilas("/api/imagenes/1 | Equipos trabajando\n/api/imagenes/2", "fotos")).toEqual([
    ["/api/imagenes/1", "Equipos trabajando"],
    ["/api/imagenes/2", ""],
  ]);
  expect(
    filasATexto(
      [
        ["/api/imagenes/1", "Equipos | premio"],
        ["/api/imagenes/2", ""],
      ],
      "fotos",
    ),
  ).toBe("/api/imagenes/1 | Equipos / premio\n/api/imagenes/2");
});

it("junta los espacios de más, como el servidor", () => {
  expect(filasATexto([["  Banco   Uno ", " 12  34 "]], "pares")).toBe("Banco Uno | 12 34");
});

it("limpia saltos de línea y barras solo cuando corresponde", () => {
  expect(limpiarCelda("hola\r\n\r\nmundo | bien", true)).toBe("hola mundo / bien");
  expect(limpiarCelda("hola\nmundo | bien", false)).toBe("hola mundo | bien");
});

it("mueve filas sin mutar la lista original ni salirse de rango", () => {
  const original = ["a", "b", "c"];
  expect(moverFila(original, 0, 2)).toEqual(["b", "c", "a"]);
  expect(moverFila(original, 2, 1)).toEqual(["a", "c", "b"]);
  expect(moverFila(original, 0, -1)).toEqual(["a", "b", "c"]);
  expect(moverFila(original, 2, 3)).toEqual(["a", "b", "c"]);
  expect(original).toEqual(["a", "b", "c"]);
});

it("detecta «ejemplo» salvo «por ejemplo»", () => {
  expect(diceEjemplo("Texto de ejemplo")).toBe(true);
  expect(diceEjemplo("EJEMPLO: reemplaza esto")).toBe(true);
  expect(diceEjemplo("Por ejemplo, trae tu cargador")).toBe(false);
  expect(diceEjemplo("Puedes traer, por ejemplo, adaptadores.")).toBe(false);
  expect(diceEjemplo("Por ejemplo: esto todavía es un ejemplo.")).toBe(true);
  expect(diceEjemplo("Reglas de ejemplos")).toBe(true);
  expect(diceEjemplo("Un caso ejemplar")).toBe(false);
});

it("identifica columnas de detalle largo", () => {
  expect(esDetalleLargo("Respuesta")).toBe(true);
  expect(esDetalleLargo("Descripción")).toBe(true);
  expect(esDetalleLargo("Siglas")).toBe(false);
  expect(esDetalleLargo("Nombre oficial")).toBe(false);
});

it("detecta nombres repetidos sin distinguir tildes, mayúsculas ni espacios", () => {
  const filas = [
    ["Universidad Técnica de Ambato", "UTA"],
    ["", ""],
    ["universidad  tecnica de ambato", "UTA"],
    ["Escuela Politécnica Nacional", "EPN"],
    ["UNIVERSIDAD TÉCNICA DE AMBATO", ""],
  ];
  expect(nombresRepetidos(filas)).toEqual([2, 4]);
});

it("valida imágenes JPG o PNG de hasta 5 MB y textos pendientes", () => {
  expect(validarImagen(imagen("image/jpeg", 5 * 1024 * 1024))).toBeNull();
  expect(validarImagen(imagen("image/png", 1024))).toBeNull();
  expect(validarImagen(imagen("image/jpeg", 5 * 1024 * 1024 + 1))).toContain("5 MB");
  expect(validarImagen(imagen("application/pdf", 1024))).toContain("JPG o PNG");

  expect(estaPendiente({ publico: true, confirmado: false, de_ejemplo: false })).toBe(true);
  expect(estaPendiente({ publico: true, confirmado: true, de_ejemplo: true })).toBe(true);
  expect(estaPendiente({ publico: true, confirmado: true, de_ejemplo: false })).toBe(false);
  // Los que no salen en la web no tienen nada que confirmar
  expect(estaPendiente({ publico: false, confirmado: false, de_ejemplo: false })).toBe(false);
});
