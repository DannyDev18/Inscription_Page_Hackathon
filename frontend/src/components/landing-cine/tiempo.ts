/** Días, horas, minutos y segundos que quedan, listos para mostrar. */
export function restante(milisegundos: number): [string, string][] {
  const total = Math.max(0, Math.floor(milisegundos / 1000));
  const dos = (n: number) => String(n).padStart(2, "0");
  const dias = Math.floor(total / 86_400);
  return [
    [String(dias), dias === 1 ? "día" : "días"],
    [dos(Math.floor(total / 3600) % 24), "horas"],
    [dos(Math.floor(total / 60) % 60), "min"],
    [dos(total % 60), "seg"],
  ];
}

/** Separa la hora del resto de un título escrito a mano: "4 de febrero, 08:00" → hora y fecha. */
export function hito(titulo: string): { hora: string; fecha: string } {
  const hora = /\b\d{1,2}[:h]\d{2}\b/.exec(titulo)?.[0] ?? "";
  const fecha = titulo
    .replace(hora, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,:–-]+|[\s,:–-]+$/g, "");
  return { hora, fecha };
}
