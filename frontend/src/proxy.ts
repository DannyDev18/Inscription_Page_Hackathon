import { type NextRequest, NextResponse } from "next/server";
import { abrirPanel, GALLETA } from "@/lib/panel";

/** Solo se ejecutan los scripts con el nonce de esta visita, y los que ellos carguen. Next se lo pone a los suyos. */
function politica(nonce: string) {
  const desarrollo = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${desarrollo ? " 'unsafe-eval'" : ""}`,
    "worker-src 'self'",
    // Las animaciones y los menús colocan sus elementos con estilos en línea
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "frame-src blob:",
    // El visor de PDF del navegador vuelve a pedir el archivo blob; el mapa de la portada viene de OpenFreeMap
    "connect-src 'self' blob: https://tiles.openfreemap.org",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join("; ");
}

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
    return abrirPanel(NextResponse.redirect(destino), secreta);
  }

  const reglas = politica(Buffer.from(crypto.randomUUID()).toString("base64"));
  const cabeceras = new Headers(peticion.headers);
  cabeceras.set("Content-Security-Policy", reglas);
  const opciones = { request: { headers: cabeceras } };

  const esPanel = pathname === "/admin" || pathname.startsWith("/admin/");
  const oculto = esPanel && (!secreta || peticion.cookies.get(GALLETA)?.value !== secreta);
  if (oculto) destino.pathname = "/no-existe";
  const respuesta = oculto ? NextResponse.rewrite(destino, opciones) : NextResponse.next(opciones);
  respuesta.headers.set("Content-Security-Policy", reglas);
  return respuesta;
}

// Sin los archivos ni la API
export const config = { matcher: "/((?!_next/|api/|.*\\.).*)" };
