import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic"; // SITE_URL se conoce al arrancar, no al compilar

/** El panel no se menciona: ya responde 404 y no se indexa. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: ["/api/", "/equipo", "/cuenta"] },
    sitemap: `${process.env.SITE_URL ?? ""}/sitemap.xml`,
  };
}
