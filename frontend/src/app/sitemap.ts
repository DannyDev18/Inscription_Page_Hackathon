import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic"; // SITE_URL se conoce al arrancar, no al compilar

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/inscripcion", "/reglas", "/uso-de-datos"].map((ruta) => ({ url: `${process.env.SITE_URL ?? ""}${ruta}` }));
}
