import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { leerEvento } from "@/lib/api/servidor";
import "./globals.css";

// Archivos propios: compilar no depende de que Google Fonts responda
const anton = localFont({ src: "./fuentes/Anton.woff2", variable: "--fuente-titulo", weight: "400" });
const poppins = localFont({
  src: [
    { path: "./fuentes/Poppins-400.woff2", weight: "400" },
    { path: "./fuentes/Poppins-500.woff2", weight: "500" },
    { path: "./fuentes/Poppins-600.woff2", weight: "600" },
    { path: "./fuentes/Poppins-700.woff2", weight: "700" },
  ],
  variable: "--fuente-texto",
});
const mano = localFont({ src: "./fuentes/NothingYouCouldDo.woff2", variable: "--fuente-mano", weight: "400" });

/** La imagen para compartir es opengraph-image.png: Next la agrega a todas las páginas. */
export async function generateMetadata(): Promise<Metadata> {
  const nombre = (await leerEvento())?.textos.nombre ?? "Hatary Shunko Innovation";
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
    title: { default: nombre, template: `%s · ${nombre}` },
    description: "Hackatón de la Célula Académica de la FISEI, Universidad Técnica de Ambato.",
    openGraph: { siteName: nombre, locale: "es_EC", type: "website" },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = { themeColor: "#070b23" };

export default function Raiz({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${anton.variable} ${poppins.variable} ${mano.variable}`}>
      <body>{children}</body>
    </html>
  );
}
