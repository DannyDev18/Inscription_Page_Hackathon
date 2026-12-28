import { aCampoFecha, dinero } from "./formato";

/** Cómo se cuenta cada movimiento de la bitácora: "Ana aprobó el pago". */
const ACCIONES: Record<string, string> = {
  inscribir_equipo: "inscribió el equipo",
  corregir_equipo: "corrigió los datos del equipo",
  retirar_equipo: "retiró el equipo",
  subir_comprobante: "subió un comprobante",
  ver_comprobante: "vio el comprobante",
  aprobar_pago: "aprobó el pago",
  rechazar_pago: "rechazó el pago",
  reabrir_inscripcion: "volvió la inscripción a revisión",
  cambiar_correo_lider: "cambió el correo del líder",
  descargar_excel: "descargó la lista de equipos",
  entregar_proyecto: "entregó el proyecto",
  revisar_entrega: "revisó una entrega",
  recordar_entregas: "envió un recordatorio de entrega",
  evaluacion_iniciar: "envió las entregas a SkillProof",
  evaluacion_reintentar: "reintentó los envíos a SkillProof",
  evaluacion_continuar: "siguió sin las entregas que fallaron",
  evaluacion_consultar: "volvió a pedir los resultados a SkillProof",
  guardar_aviso: "guardó un aviso",
  programar_aviso: "programó un aviso",
  publicar_aviso: "publicó un aviso",
  borrar_aviso: "eliminó un aviso",
  guardar_reto: "guardó el reto",
  liberar_reto: "publicó el reto",
  subir_archivo_reto: "adjuntó un archivo al reto",
  borrar_archivo_reto: "quitó un archivo del reto",
  guardar_contenido: "cambió un texto",
  subir_imagen: "subió una foto",
  cambiar_evento: "cambió fechas o costo",
  guardar_parametro: "cambió un límite de seguridad",
  guardar_integracion: "cambió la conexión con un servicio externo",
  crear_cuenta: "creó una cuenta",
  editar_cuenta: "cambió una cuenta",
  restablecer_acceso: "restableció el acceso de una cuenta",
  cambiar_nombre: "cambió su nombre",
  cambiar_clave: "cambió su contraseña",
  crear_clave: "creó su contraseña",
  guardar_rol: "guardó un rol",
  borrar_rol: "eliminó un rol",
  ingresar: "entró al panel",
};

export const nombreAccion = (accion: string) => ACCIONES[accion] ?? accion.replaceAll("_", " ");

const CAMPOS: Record<string, string> = {
  inscripcion_abre: "apertura de inscripciones",
  inscripcion_cierra: "cierre de inscripciones",
  inicia: "inicio del evento",
  entrega_cierra: "cierre de entregas",
  termina: "fin del evento",
  costo_centavos: "costo",
  min_integrantes: "mínimo de personas",
  max_integrantes: "máximo de personas",
  segundo_factor: "pide código al entrar",
  confirmado: "visible en la web",
  automatico: "se publica solo",
  activo: "activa",
  cuentas_a: "sus cuentas pasaron a",
};

function comoTexto(campo: string, valor: unknown): string {
  if (typeof valor === "boolean") return valor ? "sí" : "no";
  if (valor === null || valor === undefined || valor === "None" || valor === "") return "vacío";
  const texto = String(valor);
  if (campo === "costo_centavos") return dinero(Number(texto));
  if (/^\d{4}-\d\d-\d\d[ T]\d\d:/.test(texto)) return aCampoFecha(texto.replace(" ", "T")).replace("T", " ");
  return texto;
}

/** El detalle de un movimiento en una línea. Los cambios del evento llegan como [antes, después]. */
export const detalleAccion = (accion: string, detalle: Record<string, unknown> | null | undefined) =>
  Object.entries(detalle ?? {})
    .map(([campo, valor]) => {
      const partes = Array.isArray(valor) ? valor.map((v) => comoTexto(campo, v)) : [comoTexto(campo, valor)];
      return `${CAMPOS[campo] ?? campo.replaceAll("_", " ")}: ${partes.join(accion === "cambiar_evento" ? " → " : ", ")}`;
    })
    .join(" · ");
