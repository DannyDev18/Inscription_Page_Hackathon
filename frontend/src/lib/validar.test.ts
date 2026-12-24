import { expect, it } from "vitest";
import {
  EQUIPO_VACIO,
  esCorreo,
  normalizar,
  sugerirCorreo,
  validarArchivo,
  validarEquipo,
  validarPago,
  validarPersonas,
} from "./validar";

const bueno = {
  nombre: "Killa Lab",
  universidad: "Universidad Técnica de Ambato",
  semestre: "5",
  lider_nombre: "Ana Pérez",
  lider_celular: "0991234567",
  integrantes: ["Beto Ruiz"],
};
const foto = (tipo: string, bytes: number) => new File([new Uint8Array(bytes)], "x", { type: tipo });

it("acepta un equipo correcto y señala cada campo vacío", () => {
  expect({ ...validarEquipo(bueno), ...validarPersonas(bueno, 1) }).toEqual({});
  expect(Object.keys(validarEquipo(EQUIPO_VACIO))).toEqual(["nombre", "universidad", "semestre"]);
  expect(Object.keys(validarPersonas(EQUIPO_VACIO, 1))).toEqual(["lider_nombre", "lider_celular"]);
});

it("una fila agregada no puede quedar vacía", () => {
  expect(validarPersonas({ ...bueno, integrantes: ["Beto Ruiz", ""] }, 1)).toHaveProperty(["integrantes.1"]);
  expect(validarPersonas(bueno, 3).integrantes).toContain("al menos 3");
});

it.each(["Los .NET", "R&D_2-0", "Ñandú 3"])("acepta el equipo «%s»", (nombre) => {
  expect(validarEquipo({ ...bueno, nombre })).toEqual({});
});

it.each(["@@@###<b>123</b>", "12345", "A", "x".repeat(41), "  "])("rechaza el equipo «%s»", (nombre) => {
  expect(validarEquipo({ ...bueno, nombre })).toHaveProperty("nombre");
});

it("la universidad necesita letras", () => {
  for (const universidad of ["12345 !!", "UT", ""]) expect(validarEquipo({ ...bueno, universidad })).toHaveProperty("universidad");
});

it.each(["María José Núñez", "Ana D'Angelo", "Luz Pérez-Mora", "José de la Cruz"])("acepta a %s", (lider_nombre) => {
  expect(validarPersonas({ ...bueno, lider_nombre }, 1)).toEqual({});
});

it.each(["123 456", "<b>x</b> y", "a b", "Ana", "Ana P3rez"])("rechaza a «%s»", (lider_nombre) => {
  expect(validarPersonas({ ...bueno, lider_nombre }, 1)).toHaveProperty("lider_nombre");
});

it("marca a la persona repetida aunque cambien tildes, mayúsculas o espacios", () => {
  const integrantes = ["Beto Ruiz", "ANA  PEREZ", "beto  ruíz"];
  expect(Object.keys(validarPersonas({ ...bueno, integrantes }, 1))).toEqual(["integrantes.1", "integrantes.2"]);
});

it.each(["0991234567", "+593 99 123 4567", "099-123-4567"])("acepta el celular %s", (lider_celular) => {
  expect(validarPersonas({ ...bueno, lider_celular }, 1)).toEqual({});
});

it.each(["099123456", "0891234567", "+593 0991234567", ""])("rechaza el celular «%s»", (lider_celular) => {
  expect(validarPersonas({ ...bueno, lider_celular }, 1)).toHaveProperty("lider_celular");
});

it("comprueba el correo y sugiere el dominio", () => {
  expect(esCorreo(" ana.paz@uta.edu.ec ")).toBe(true);
  for (const malo of ["ana@uta", "ana uta@edu.ec", "@uta.edu.ec", "a@b..com", "a..b@uta.edu.ec", ".a@uta.edu.ec"]) {
    expect(esCorreo(malo), malo).toBe(false);
  }
  expect(sugerirCorreo("Ana@gmial.com")).toBe("ana@gmail.com");
  expect(sugerirCorreo("ana@hotmal.com")).toBe("ana@hotmail.com");
  for (const bien of ["ana@gmail.com", "ana@puce.edu.ec", "ana"]) expect(sugerirCorreo(bien)).toBeNull();
});

it("comprueba archivo y pago", () => {
  expect(validarArchivo(foto("image/png", 5 * 1024 * 1024), 5)).toBeNull();
  expect(validarArchivo(foto("image/png", 5 * 1024 * 1024 + 1), 5)).toContain("más de 5 MB");
  expect(validarArchivo(foto("text/plain", 10), 5)).toContain("JPG o PNG");
  expect(validarArchivo(foto("image/png", 10), 10, ["application/pdf"])).toContain("PDF");

  const pago = { numero: "000 123-456", fecha_pago: "2027-01-19" };
  expect(validarPago(pago, foto("image/png", 10), "2027-01-19")).toEqual({});
  expect(Object.keys(validarPago({ numero: "", fecha_pago: "" }, null, "2027-01-19"))).toEqual(["numero", "fecha_pago", "archivo"]);
  expect(validarPago({ ...pago, fecha_pago: "2027-01-20" }, null, "2027-01-19").fecha_pago).toContain("futura");
  expect(validarPago({ ...pago, numero: "0001" }, null, "2027-01-19")).toHaveProperty("numero");
});

it("normaliza para comparar", () => {
  expect(normalizar("  KÍLLA   Láb ")).toBe("killa lab");
});
