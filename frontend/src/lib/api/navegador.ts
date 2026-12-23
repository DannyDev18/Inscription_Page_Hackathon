import createClient from "openapi-fetch";
import type { components, paths } from "./esquema";

export type Esquemas = components["schemas"];
export type ErrorApi = { codigo: string; mensaje: string; campo?: string | null };

/** Para el navegador: mismo dominio, Next reenvía /api al backend. */
export const api = createClient<paths>({ baseUrl: "" });

const SIN_CONEXION: ErrorApi = {
  codigo: "sin_conexion",
  mensaje: "No pudimos conectar con el servidor. Revisa tu internet e intenta de nuevo.",
};

export function comoError(error: unknown): ErrorApi {
  const posible = error as Partial<ErrorApi> | null;
  return posible?.mensaje && posible.codigo ? (posible as ErrorApi) : SIN_CONEXION;
}

/** Ejecuta una petición y devuelve su error legible, o null si salió bien. */
export async function enviar(peticion: Promise<{ response: Response; error?: unknown }>) {
  try {
    const { response, error } = await peticion;
    return response.ok ? null : comoError(error);
  } catch {
    return SIN_CONEXION;
  }
}

/** Sube un formulario con archivo e informa el avance de 0 a 100. */
export function subir(ruta: string, datos: FormData, avance: (porcentaje: number) => void) {
  return new Promise<ErrorApi | null>((resolver) => {
    const peticion = new XMLHttpRequest();
    peticion.open("POST", ruta);
    peticion.responseType = "json";
    peticion.upload.onprogress = (e) => e.lengthComputable && avance(Math.round((e.loaded / e.total) * 100));
    peticion.onload = () => resolver(peticion.status < 300 ? null : comoError(peticion.response));
    peticion.onerror = () => resolver(SIN_CONEXION);
    peticion.send(datos);
  });
}
