const ZONA = "America/Guayaquil";
const conHora = new Intl.DateTimeFormat("es-EC", {
  timeZone: ZONA,
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const soloDia = new Intl.DateTimeFormat("es-EC", { timeZone: ZONA, day: "numeric", month: "long", year: "numeric" });
const corta = new Intl.DateTimeFormat("es-EC", {
  timeZone: ZONA,
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export const fechaHora = (iso: string) => conHora.format(new Date(iso));
export const dia = (iso: string) => soloDia.format(new Date(iso));

/** "4 y 5 de febrero de 2027", o los dos días completos si cambian de mes. */
export function rangoDias(inicia: string, termina: string) {
  const [uno, dos] = [dia(inicia), dia(termina)];
  if (uno === dos) return uno;
  const [primero, ...mesUno] = uno.split(" ");
  const [ultimo, ...mesDos] = dos.split(" ");
  if (mesUno.join(" ") !== mesDos.join(" ")) return `${uno} al ${dos}`;
  const union = Number(ultimo) - Number(primero) === 1 ? "y" : "al";
  return `${primero} ${union} ${ultimo} ${mesUno.join(" ")}`;
}

export const fechaCorta = (iso: string) => corta.format(new Date(iso));
export const dinero = (centavos: number) =>
  new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" }).format(centavos / 100);
export const peso = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** "2027-01-19" como "19 de enero de 2027": es una fecha sin hora, así que no cambia de día por la zona. */
export const soloFecha = (fecha: string) => dia(`${fecha}T12:00:00-05:00`);

export const hoyEnEcuador = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);

/** El celular se guarda como 0991234567 y siempre se muestra igual. */
export const celular = (numero: string) => numero.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3");

/** "1.er semestre", "2.º semestre"… */
export const nombreSemestre = (n: number) => `${n}.${n === 1 || n === 3 ? "er" : "º"} semestre`;

/** "2 días", "5 h 10 min" o "3 min". */
export function duracion(milisegundos: number) {
  const minutos = Math.max(0, Math.floor(milisegundos / 60_000));
  const [d, h, m] = [Math.floor(minutos / 1440), Math.floor((minutos % 1440) / 60), minutos % 60];
  if (d > 0) return `${d} ${d === 1 ? "día" : "días"}${h ? ` y ${h} h` : ""}`;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

export const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Las fotos subidas desde el panel guardan su dirección; las anteriores, el nombre del archivo en /fotos. */
export const rutaFoto = (valor: string) => (valor.startsWith("/") ? valor : `/fotos/${valor}`);

/** Fecha ISO ↔ valor de <input type="datetime-local">, siempre en hora de Ecuador (UTC-5, sin horario de verano). */
export const aCampoFecha = (iso: string) => new Date(Date.parse(iso) - 5 * 3600_000).toISOString().slice(0, 16);
export const deCampoFecha = (valor: string) => `${valor}:00-05:00`;

/** Textos de la base: una línea por elemento, y "título | detalle" en los pares. */
export const lineas = (texto?: string) => (texto ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
export const pares = (texto?: string) =>
  lineas(texto).map((linea) => {
    const [titulo, ...resto] = linea.split("|");
    return { titulo: titulo.trim(), detalle: resto.join("|").trim() };
  });

export const ESTADOS = {
  pendiente: "Falta comprobante",
  en_revision: "Pago por revisar",
  confirmada: "Confirmada",
  rechazada: "Rechazada",
} as const;
