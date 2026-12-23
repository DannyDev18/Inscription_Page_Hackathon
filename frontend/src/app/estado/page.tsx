import type { Metadata } from "next";
import { Faja } from "@/components/tejido/Dibujos";
import { apiServidor } from "@/lib/api/servidor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Estado del servicio" };

const NOMBRES: Record<string, string> = {
  api: "Servidor",
  base: "Base de datos",
  archivos: "Archivos",
};

async function leerPartes() {
  try {
    const api = await apiServidor();
    const { data, error } = await api.GET("/api/salud");
    return (data ?? error)?.partes ?? null;
  } catch {
    return null;
  }
}

export default async function Estado() {
  const partes = await leerPartes();

  return (
    <main className="mx-auto max-w-xl px-5 py-12">
      <h1 className="text-3xl font-bold">Estado del servicio</h1>
      {partes ? (
        <dl className="my-8 divide-y divide-anil/20">
          {Object.entries(partes).map(([parte, funciona]) => (
            <div key={parte} className="flex justify-between gap-4 py-3">
              <dt>{NOMBRES[parte] ?? parte}</dt>
              <dd className={funciona ? "font-semibold" : "font-semibold text-coch"}>
                {funciona ? "Funciona" : "No responde"}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p role="alert" className="my-8">
          El servidor no responde.
        </p>
      )}
      <Faja nombre="Killa Lab" integrantes={5} className="h-auto w-full" />
      <p className="mt-2">Faja de ejemplo: Killa Lab, 5 integrantes.</p>
    </main>
  );
}
