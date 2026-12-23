import { type NextRequest, NextResponse } from "next/server";

const GALLETA = "hatary_panel";

/**
 * El panel no está a la vista: /admin responde 404 hasta que el navegador pasa por la dirección secreta (RUTA_PANEL).
 * Solo evita que se lo encuentre; quién entra y qué puede hacer lo sigue decidiendo el backend.
 */
export function proxy(peticion: NextRequest) {
  const secreta = process.env.RUTA_PANEL;
  const { pathname } = peticion.nextUrl;
  const destino = peticion.nextUrl.clone();

  if (secreta && pathname === `/${secreta}`) {
    destino.pathname = "/admin/ingresar";
    const respuesta = NextResponse.redirect(destino);
    respuesta.cookies.set(GALLETA, secreta, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.SITE_URL?.startsWith("https://"),
      maxAge: 30 * 24 * 60 * 60,
    });
    return respuesta;
  }

  const esPanel = pathname === "/admin" || pathname.startsWith("/admin/");
  if (esPanel && (!secreta || peticion.cookies.get(GALLETA)?.value !== secreta)) {
    destino.pathname = "/no-existe";
    return NextResponse.rewrite(destino);
  }
  return NextResponse.next();
}

// Sin los archivos ni la API
export const config = { matcher: "/((?!_next/|api/|.*\\.).*)" };
