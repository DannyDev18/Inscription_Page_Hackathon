import type { Errores } from "@/lib/validar";

export type FormularioEvento = {
  inscripcion_abre: string;
  inscripcion_cierra: string;
  inicia: string;
  entrega_cierra: string;
  termina: string;
  costo: string;
  min_integrantes: string;
  max_integrantes: string;
};

export type ClaveFecha = "inscripcion_abre" | "inscripcion_cierra" | "inicia" | "entrega_cierra" | "termina";

const ORDEN_FECHAS: {
  campo: ClaveFecha;
  falta: string;
  contra: string;
}[] = [
  { campo: "inscripcion_abre", falta: "Elige cuándo abren las inscripciones.", contra: "de la apertura de inscripciones" },
  { campo: "inscripcion_cierra", falta: "Elige cuándo cierran las inscripciones.", contra: "del cierre de inscripciones" },
  { campo: "inicia", falta: "Elige cuándo empieza el evento.", contra: "del inicio del evento" },
  { campo: "entrega_cierra", falta: "Elige cuándo cierran las entregas.", contra: "del cierre de entregas" },
  { campo: "termina", falta: "Elige cuándo termina el evento.", contra: "del fin del evento" },
];

/** Convierte un monto en dólares (acepta punto o coma, hasta 2 decimales) a centavos enteros. */
export function leerCentavos(texto: string): number | null {
  const limpio = texto.trim();
  const partes = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(limpio);
  if (!partes) return null;
  const dolares = Number(partes[1]);
  const centavos = Number((partes[2] ?? "").padEnd(2, "0"));
  const total = dolares * 100 + centavos;
  return Number.isSafeInteger(total) ? total : null;
}

export function formatearDolares(centavos: number) {
  return (centavos / 100).toFixed(2);
}

function leerPersonas(texto: string): number | null {
  const limpio = texto.trim();
  if (!/^\d+$/.test(limpio)) return null;
  const valor = Number(limpio);
  return valor >= 1 && valor <= 5 ? valor : null;
}

/** Valida fechas en cadena (apertura < cierre < inicio < cierre de entregas ≤ fin), costo y tamaño de equipo. */
export function validarFechasYCosto(datos: FormularioEvento): Errores {
  const errores: Errores = {};

  for (let i = 0; i < ORDEN_FECHAS.length; i++) {
    const actual = ORDEN_FECHAS[i];
    const valor = datos[actual.campo];
    if (!valor) {
      errores[actual.campo] = actual.falta;
      continue;
    }
    for (let j = i - 1; j >= 0; j--) {
      const anterior = ORDEN_FECHAS[j];
      const valorAnterior = datos[anterior.campo];
      if (!valorAnterior) continue;
      const permiteIgual = i === 4 && j === 3;
      if (permiteIgual ? valor < valorAnterior : valor <= valorAnterior) {
        errores[actual.campo] = permiteIgual
          ? `No puede ser antes ${anterior.contra}.`
          : `Debe ser después ${anterior.contra}.`;
      }
      break;
    }
  }

  if (leerCentavos(datos.costo) === null) {
    errores.costo_centavos = "Escribe un monto en dólares de 0 o más, con hasta dos decimales.";
  }

  const minimo = leerPersonas(datos.min_integrantes);
  const maximo = leerPersonas(datos.max_integrantes);
  if (minimo === null) errores.min_integrantes = "Escribe un número del 1 al 5.";
  if (maximo === null) errores.max_integrantes = "Escribe un número del 1 al 5.";
  else if (minimo !== null && maximo < minimo) {
    errores.max_integrantes = "No puede ser menor que el mínimo de personas.";
  }

  return errores;
}
