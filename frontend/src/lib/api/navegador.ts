import createClient from "openapi-fetch";
import type { paths } from "./esquema";

/** Para el navegador: mismo dominio, Next reenvía /api al backend. */
export const api = createClient<paths>({ baseUrl: "" });
