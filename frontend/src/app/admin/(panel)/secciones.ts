/** Secciones del panel y el permiso que pide cada una. El backend vuelve a comprobarlo. */
export type Seccion = { ruta: string; nombre: string; permiso?: string };

const GRUPOS: { titulo?: string; secciones: Seccion[] }[] = [
  { secciones: [{ ruta: "/admin", nombre: "Resumen" }] },
  {
    titulo: "Participantes",
    secciones: [
      { ruta: "/admin/equipos", nombre: "Equipos", permiso: "ver_equipos" },
      { ruta: "/admin/pagos", nombre: "Pagos por revisar", permiso: "revisar_pagos" },
    ],
  },
  {
    titulo: "Evento",
    secciones: [
      { ruta: "/admin/avisos", nombre: "Avisos", permiso: "avisos" },
      { ruta: "/admin/reto", nombre: "Reto", permiso: "reto" },
      { ruta: "/admin/entregas", nombre: "Entregas", permiso: "entregas" },
    ],
  },
  {
    titulo: "Sitio web",
    secciones: [
      { ruta: "/admin/contenido", nombre: "Contenido", permiso: "contenido" },
      { ruta: "/admin/universidades", nombre: "Universidades", permiso: "contenido" },
    ],
  },
  {
    titulo: "Configuración",
    secciones: [
      { ruta: "/admin/fechas", nombre: "Fechas y costo", permiso: "evento" },
      { ruta: "/admin/seguridad", nombre: "Seguridad", permiso: "seguridad" },
      { ruta: "/admin/cuentas", nombre: "Cuentas", permiso: "cuentas" },
      { ruta: "/admin/roles", nombre: "Roles", permiso: "cuentas" },
      { ruta: "/admin/auditoria", nombre: "Auditoría", permiso: "auditoria" },
    ],
  },
];

export const gruposPara = (permisos: string[]) =>
  GRUPOS.map(({ titulo, secciones }) => ({
    titulo,
    secciones: secciones.filter(({ permiso }) => !permiso || permisos.includes(permiso)),
  })).filter(({ secciones }) => secciones.length > 0);

const NECESARIOS: Record<string, string> = {
  formas_pago: "los datos para pagar",
  reglas: "las reglas",
  datos_responsable: "el responsable de los datos",
  datos_base_legal: "la base legal",
  datos_plazo: "cuánto tiempo se guardan los datos",
  contacto: "el contacto",
};

/** Sin estos textos publicados no conviene recibir inscripciones. */
export const textosQueFaltan = (publicados: Record<string, string>) =>
  Object.entries(NECESARIOS).flatMap(([clave, nombre]) => (publicados[clave] ? [] : [nombre]));
