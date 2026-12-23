import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import createClient from "openapi-fetch";
import { cache } from "react";
import type { paths } from "./esquema";

/** Para páginas que leen datos en el servidor: red interna, con la cookie de quien visita y sin caché. */
export async function apiServidor() {
  const cookie = (await headers()).get("cookie");
  return createClient<paths>({
    baseUrl: "http://hatary-api:8000",
    cache: "no-store",
    headers: cookie ? { cookie } : {},
  });
}

/** Datos públicos del evento; null si el backend no responde. */
export const leerEvento = cache(async () => {
  try {
    return (await (await apiServidor()).GET("/api/evento")).data ?? null;
  } catch {
    return null;
  }
});

/** Quién visita, o null. Solo decide qué se dibuja: el permiso real lo comprueba el backend. */
export const leerSesion = cache(async () => (await (await apiServidor()).GET("/api/sesion")).data ?? null);

/** Para las páginas del líder: sin sesión de líder, a ingresar. */
export async function exigirLider() {
  const sesion = await leerSesion();
  if (sesion?.tipo !== "lider") redirect("/ingresar");
  return sesion;
}

/** Para las páginas del panel: sin sesión o sin permiso, a la entrada del panel. */
export async function exigirOrganizador(permiso?: string) {
  const sesion = await leerSesion();
  if (sesion?.tipo !== "organizador") redirect("/admin/ingresar");
  if (sesion.debe_cambiar_clave) redirect("/admin/clave");
  if (permiso && !sesion.permisos?.includes(permiso)) redirect("/admin");
  return sesion;
}
