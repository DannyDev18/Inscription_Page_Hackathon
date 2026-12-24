import type { NextResponse } from "next/server";

export const GALLETA = "hatary_panel";

/** Marca este navegador para que /admin exista. No da permisos: eso lo decide la sesión en el backend. */
export function abrirPanel(respuesta: NextResponse, secreta: string) {
  respuesta.cookies.set(GALLETA, secreta, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.SITE_URL?.startsWith("https://"),
    maxAge: 30 * 24 * 60 * 60,
  });
  return respuesta;
}
