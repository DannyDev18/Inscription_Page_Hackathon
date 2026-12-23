import "server-only";
import { headers } from "next/headers";
import createClient from "openapi-fetch";
import type { paths } from "./esquema";

/** Para páginas que leen datos en el servidor: red interna, con la cookie de quien visita y sin caché. */
export async function apiServidor() {
  const cookie = (await headers()).get("cookie");
  return createClient<paths>({
    baseUrl: "http://hatary-api:8000",
    cache: "no-store",
    headers: cookie ? { cookie } : {},
  });
}
