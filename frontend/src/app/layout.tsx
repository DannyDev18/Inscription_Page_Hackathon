import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { leerEvento } from "@/lib/api/servidor";
import "./globals.css";

// Archivo propio: compilar no depende de que Google Fonts responda. Una sola fuente, con peso y ancho variables
const archivo = localFont({
  src: "./fuentes/Archivo.woff2",
  variable: "--fuente",
  weight: "400 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

/** La imagen para compartir es opengraph-image.png: Next la agrega a todas las páginas. */
export async function generateMetadata(): Promise<Metadata> {
  const nombre = (await leerEvento())?.textos.nombre ?? "Hatari Shunku Innovation 2";
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
    title: { default: nombre, template: `%s · ${nombre}` },
    description: "Hackatón de la Célula Académica de la FISEI, Universidad Técnica de Ambato.",
    openGraph: { siteName: nombre, locale: "es_EC", type: "website" },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = { themeColor: "#220b45" };

export default function Raiz({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={archivo.variable}>
      <body>{children}</body>
    </html>
  );
}
