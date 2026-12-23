import type { Metadata } from "next";
import { Marco } from "@/components/Marco";
import { leerEvento } from "@/lib/api/servidor";
import { lineas, pares } from "@/lib/formato";

export const metadata: Metadata = { title: "Reglas" };

export default async function Reglas() {
  const evento = await leerEvento();
  const reglas = lineas(evento?.textos.reglas);
  const criterios = pares(evento?.textos.criterios);
  return (
    <Marco>
      <h1 className="mb-6 text-3xl font-bold">Reglas</h1>
      {reglas.length ? (
        <ol className="list-decimal space-y-3 pl-6">
          {reglas.map((regla) => (
            <li key={regla}>{regla}</li>
          ))}
        </ol>
      ) : (
        <p>La organización todavía no publica las reglas.</p>
      )}
      {criterios.length > 0 && (
        <>
          <h2 className="mt-10 mb-4 text-2xl font-bold">Cómo se evalúa</h2>
          <dl className="divide-y divide-brillo/30">
            {criterios.map(({ titulo, detalle }) => (
              <div key={titulo} className="flex justify-between gap-4 py-2">
                <dt>{titulo}</dt>
                <dd className="font-semibold">{detalle}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Marco>
  );
}
