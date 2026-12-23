import type { NextConfig } from "next";

const cabeceras = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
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
    return [{ source: "/:path*", headers: cabeceras }];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: "http://hatary-api:8000/api/:path*" }];
  },
};

export default config;
