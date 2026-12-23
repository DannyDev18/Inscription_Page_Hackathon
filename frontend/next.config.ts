import type { NextConfig } from "next";

const esDesarrollo = process.env.NODE_ENV === "development";
const politica = [
  "default-src 'self'",
  // Next necesita scripts en línea para hidratar; en desarrollo, además, eval
  `script-src 'self' 'unsafe-inline'${esDesarrollo ? " 'unsafe-eval'" : ""}`,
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

const cabeceras = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "Content-Security-Policy", value: politica },
];

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Next corta en 10 MB lo que reenvía; la presentación de 10 MB necesita algo más
  experimental: { proxyClientMaxBodySize: "12mb" },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async headers() {
    // El backend pone las suyas en /api
    return [{ source: "/((?!api/).*)", headers: cabeceras }];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: "http://hatary-api:8000/api/:path*" }];
  },
};

export default config;
