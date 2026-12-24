// Ayuda a quien llena el formulario. El backend vuelve a comprobar todo con las mismas reglas.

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

export const juntarEspacios = (texto: string) => texto.trim().replace(/\s+/g, " ");
/** Para comparar: sin tildes, mayúsculas ni espacios de más. */
export const normalizar = (texto: string) => juntarEspacios(texto.normalize("NFD").replace(/\p{M}/gu, "")).toLowerCase();

const letras = (texto: string) => (texto.match(/\p{L}/gu) ?? []).length;

function errorDeNombre(nombre: string) {
  const limpio = juntarEspacios(nombre);
  if (limpio.length < 2 || limpio.length > 40 || !letras(limpio)) return "Usa de 2 a 40 caracteres, con al menos una letra.";
  return /^[\p{L}\p{N} .\-_&]+$/u.test(limpio) ? null : "Usa solo letras, números, espacios y los signos . - _ &";
}

function errorDePersona(nombre: string) {
  const palabras = juntarEspacios(nombre.normalize("NFC")).split(" ");
  const formadas = palabras.every((palabra) => /^\p{L}+(['’-]\p{L}+)*$/u.test(palabra));
  if (!formadas || palabras.filter((palabra) => letras(palabra) >= 2).length < 2) {
    return "Escribe al menos un nombre y un apellido, sin números.";
  }
  return juntarEspacios(nombre).length > 120 ? "El nombre va hasta 120 caracteres." : null;
}

export const esCorreo = (correo: string) => {
  const limpio = correo.trim();
  return limpio.length <= 254 && /^[^@\s,;<>".]+(\.[^@\s,;<>".]+)*@([^@\s,;<>".]+\.)+[^@\s,;<>".]{2,}$/.test(limpio);
};
export const ERROR_CORREO = "Revisa el correo: debe ser como nombre@uta.edu.ec.";

const DOMINIOS = ["gmail.com", "hotmail.com", "outlook.com", "outlook.es", "yahoo.com", "icloud.com", "live.com", "uta.edu.ec"];

/** Cuántas letras hay que cambiar, poner, quitar o intercambiar para pasar de una palabra a otra. */
function distancia(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const igual = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + igual);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** "ana@gmial.com" → "ana@gmail.com". Null si el dominio está bien o no se parece a ninguno conocido. */
export function sugerirCorreo(correo: string): string | null {
  const [cuenta, dominio] = correo.trim().toLowerCase().split("@");
  if (!cuenta || !dominio || DOMINIOS.includes(dominio)) return null;
  const parecido = DOMINIOS.find((conocido) => distancia(dominio, conocido) === 1);
  return parecido ? `${cuenta}@${parecido}` : null;
}

export function validarEquipo(datos: DatosEquipo): Errores {
  const errores: Errores = {};
  const nombre = errorDeNombre(datos.nombre);
  if (nombre) errores.nombre = nombre;
  const universidad = juntarEspacios(datos.universidad);
  if (letras(universidad) < 3 || universidad.length > 120 || !/^[\p{L}\p{N} .,\-'’&()]+$/u.test(universidad)) {
    errores.universidad = "Elige tu universidad de la lista.";
  }
  if (!datos.semestre) errores.semestre = "Elige el semestre.";
  return errores;
}

export function validarPersonas(datos: DatosEquipo, minimo: number): Errores {
  const errores: Errores = {};
  const lider = errorDePersona(datos.lider_nombre);
  if (lider) errores.lider_nombre = lider;
  if (!/^(09\d{8}|\+5939\d{8})$/.test(datos.lider_celular.replace(/[\s().-]/g, ""))) {
    errores.lider_celular = "Escribe un celular que empiece con 09 y tenga 10 dígitos.";
  }
  const vistos = new Set([normalizar(datos.lider_nombre)]);
  datos.integrantes.forEach((nombre, i) => {
    const error = errorDePersona(nombre) ?? (vistos.has(normalizar(nombre)) ? "Esta persona ya está en el equipo." : null);
    if (error) errores[`integrantes.${i}`] = error;
    vistos.add(normalizar(nombre));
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

export type DatosPago = { numero: string; fecha_pago: string };

/** `hoy` es la fecha de hoy en Ecuador, como "2027-01-19". */
export function validarPago(pago: DatosPago, archivo: File | null, hoy: string): Errores {
  const errores: Errores = {};
  const numero = juntarEspacios(pago.numero);
  if (!/^[0-9A-Za-z .\-/]{3,40}$/.test(numero) || !/\d/.test(numero) || numero.replace(/[^0-9A-Za-z]/g, "").replace(/^0+/, "").length < 3) {
    errores.numero = "Escribe el número que aparece en el comprobante.";
  }
  if (!pago.fecha_pago) errores.fecha_pago = "Elige la fecha en que pagaste.";
  else if (pago.fecha_pago > hoy) errores.fecha_pago = "La fecha del pago no puede ser futura.";
  const error = archivo ? validarArchivo(archivo, 5) : "Sube el comprobante de pago.";
  if (error) errores.archivo = error;
  return errores;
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
