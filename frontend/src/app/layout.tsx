import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Archivos propios: compilar no depende de que Google Fonts responda
const anybody = localFont({
  src: "./fuentes/Anybody.woff2",
  variable: "--fuente-titulo",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "50% 150%" }],
});
const albert = localFont({
  src: "./fuentes/AlbertSans.woff2",
  variable: "--fuente-texto",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Hatary Shunko Innovation",
  description: "Hackatón de la Célula Académica de la FISEI, Universidad Técnica de Ambato.",
  // Se quita al abrir la página al público
  robots: { index: false, follow: false },
};

export default function Raiz({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${anybody.variable} ${albert.variable}`}>
      <body>{children}</body>
    </html>
  );
}
