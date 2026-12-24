import { NextResponse } from "next/server";
import { leerSesion } from "@/lib/api/servidor";
import { abrirPanel } from "@/lib/panel";

/** Quien llega por una invitación nunca pasó por la dirección secreta: con su sesión ya abierta, se le muestra el panel. */
export async function GET() {
  const secreta = process.env.RUTA_PANEL;
  const esDelPanel = (await leerSesion())?.tipo === "organizador";
  // Dirección relativa: detrás del túnel, Next no sabe con qué dominio lo visitan
  const respuesta = new NextResponse(null, { status: 303, headers: { Location: esDelPanel && secreta ? "/admin" : "/" } });
  return esDelPanel && secreta ? abrirPanel(respuesta, secreta) : respuesta;
}
