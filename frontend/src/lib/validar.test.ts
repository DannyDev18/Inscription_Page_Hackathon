import { expect, it } from "vitest";
import { EQUIPO_VACIO, esCorreo, validarArchivo, validarEquipo, validarPersonas } from "./validar";

const bueno = {
  nombre: "Killa Lab",
  universidad: "Universidad Técnica de Ambato",
  semestre: "5",
  lider_nombre: "Ana Pérez",
  lider_celular: "0991234567",
  integrantes: ["Beto Ruiz"],
};

it("acepta un equipo correcto y señala cada campo vacío", () => {
  expect({ ...validarEquipo(bueno), ...validarPersonas(bueno, 1) }).toEqual({});
  expect(Object.keys(validarEquipo(EQUIPO_VACIO))).toEqual(["nombre", "universidad", "semestre"]);
  expect(Object.keys(validarPersonas(EQUIPO_VACIO, 1))).toEqual(["lider_nombre", "lider_celular"]);
});

it("una fila agregada no puede quedar vacía", () => {
  expect(validarPersonas({ ...bueno, integrantes: ["Beto Ruiz", ""] }, 1)).toHaveProperty(["integrantes.1"]);
  expect(validarPersonas(bueno, 3).integrantes).toContain("al menos 3");
});

it.each(["0991234567", "+593 99 123 4567", "099-123-4567"])("acepta el celular %s", (lider_celular) => {
  expect(validarPersonas({ ...bueno, lider_celular }, 1)).toEqual({});
});

it.each(["099123456", "0891234567", "+593 0991234567", ""])("rechaza el celular «%s»", (lider_celular) => {
  expect(validarPersonas({ ...bueno, lider_celular }, 1)).toHaveProperty("lider_celular");
});

it("comprueba correo y archivo", () => {
  expect(esCorreo(" ana@uta.edu.ec ")).toBe(true);
  for (const malo of ["ana@uta", "ana uta@edu.ec", "@uta.edu.ec"]) expect(esCorreo(malo)).toBe(false);
  const archivo = (tipo: string, bytes: number) => new File([new Uint8Array(bytes)], "x", { type: tipo });
  expect(validarArchivo(archivo("image/png", 5 * 1024 * 1024), 5)).toBeNull();
  expect(validarArchivo(archivo("image/png", 5 * 1024 * 1024 + 1), 5)).toContain("más de 5 MB");
  expect(validarArchivo(archivo("text/plain", 10), 5)).toContain("JPG o PNG");
  expect(validarArchivo(archivo("image/png", 10), 10, ["application/pdf"])).toContain("PDF");
});
