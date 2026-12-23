// Textos públicos. Lo pendiente lleva confirmado: false y no se muestra.

export type Dato<T> = { confirmado: true; valor: T } | { confirmado: false; nota: string };

const si = <T>(valor: T): Dato<T> => ({ confirmado: true, valor });
const pendiente = <T = string>(nota: string): Dato<T> => ({ confirmado: false, nota });

export function visible<T>(dato: Dato<T>): T | null {
  return dato.confirmado ? dato.valor : null;
}

export const evento = {
  nombre: si("Hatary Shunko Innovation"),
  lugar: si("FISEI, Universidad Técnica de Ambato: Auditorio y Audiovisuales"),
  organiza: si("Célula Académica FISEI"),
  maximoIntegrantes: si(5),
  fechas: pendiente("Falta confirmar el año"),
  horario: pendiente("Sin confirmar"),
  minimoIntegrantes: pendiente<number>("Mientras no se defina, el líder puede inscribirse solo"),
  participantes: pendiente("Falta definir quién puede participar"),
  costo: pendiente("Sin definir"),
  categorias: pendiente<string[]>("Se asume una sola"),
  formasDePago: pendiente<string[]>("Faltan cuenta, titular y formas de pago"),
  cierreInscripciones: pendiente("Hay una propuesta sin aprobar"),
  contacto: pendiente<string[]>("Confirmar que los del afiche anterior siguen vigentes"),
  reglas: pendiente<string[]>("Sin definir"),
  criterios: pendiente<{ nombre: string; peso: number }[]>("Sin definir"),
  premios: pendiente<string[]>("Sin definir"),
  jurado: pendiente<string[]>("Sin definir"),
  auspiciantes: pendiente<string[]>("Sin definir"),
  fotosAnteriores: pendiente<{ archivo: string; descripcion: string }[]>("Faltan archivos y autorizaciones"),
  responsableDatos: pendiente("Sin definir"),
};
