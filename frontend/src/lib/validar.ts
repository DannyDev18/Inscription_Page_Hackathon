// Ayuda a quien llena el formulario. El backend vuelve a comprobar todo.

export type DatosEquipo = {
  nombre: string;
  universidad: string;
  semestre: string;
  lider_nombre: string;
  lider_celular: string;
  integrantes: string[];
};
export type Errores = Record<string, string>;

export const EQUIPO_VACIO: DatosEquipo = {
  nombre: "",
  universidad: "",
  semestre: "",
  lider_nombre: "",
  lider_celular: "",
  integrantes: [],
};

const largo = (texto: string) => texto.trim().replace(/\s+/g, " ").length;
const PERSONA = "Escribe nombres y apellidos completos.";
const esPersona = (nombre: string) => nombre.trim().split(/\s+/).length >= 2 && largo(nombre) <= 120;

export const esCorreo = (correo: string) => /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>".]{2,}$/.test(correo.trim());

export function validarEquipo(datos: DatosEquipo): Errores {
  const errores: Errores = {};
  if (largo(datos.nombre) < 2 || largo(datos.nombre) > 40) errores.nombre = "El nombre va de 2 a 40 caracteres.";
  if (largo(datos.universidad) < 2 || largo(datos.universidad) > 120) errores.universidad = "Escribe tu universidad.";
  if (!datos.semestre) errores.semestre = "Elige el semestre.";
  return errores;
}

export function validarPersonas(datos: DatosEquipo, minimo: number): Errores {
  const errores: Errores = {};
  if (!esPersona(datos.lider_nombre)) errores.lider_nombre = PERSONA;
  if (!/^(09\d{8}|\+5939\d{8})$/.test(datos.lider_celular.replace(/[\s().-]/g, ""))) {
    errores.lider_celular = "Escribe un celular de 10 dígitos.";
  }
  datos.integrantes.forEach((nombre, i) => {
    if (!esPersona(nombre)) errores[`integrantes.${i}`] = PERSONA;
  });
  if (datos.integrantes.length + 1 < minimo) {
    errores.integrantes = `El equipo necesita al menos ${minimo} personas.`;
  }
  return errores;
}

const TIPOS = ["image/jpeg", "image/png", "application/pdf"];

export function validarArchivo(archivo: File, maximoMb: number, tipos = TIPOS): string | null {
  if (!tipos.includes(archivo.type)) {
    return tipos.length === 1 ? "El archivo debe ser un PDF." : "Sube una imagen JPG o PNG, o un PDF.";
  }
  if (archivo.size > maximoMb * 1024 * 1024) {
    return `El archivo pesa más de ${maximoMb} MB. Sube uno más liviano.`;
  }
  return null;
}

/** Solo los campos que acepta la API, con el semestre como número. */
export const paraEnviar = (datos: DatosEquipo) => ({
  nombre: datos.nombre,
  universidad: datos.universidad,
  semestre: Number(datos.semestre),
  lider_nombre: datos.lider_nombre,
  lider_celular: datos.lider_celular,
  integrantes: datos.integrantes,
});
