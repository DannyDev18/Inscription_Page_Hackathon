import type { Metadata } from "next";
import Link from "next/link";
import { Marco } from "@/components/Marco";
import { claseBoton } from "@/components/ui";
import { apiServidor, exigirLider, leerEvento } from "@/lib/api/servidor";
import { fechaCorta, fechaHora } from "@/lib/formato";
import { Entregar } from "./Entregar";
import { EntregarFuera } from "./EntregarFuera";

export const metadata: Metadata = { title: "Entrega del proyecto" };

export default async function Entrega() {
  await exigirLider();
  const evento = await leerEvento();
  if (evento?.textos.entrega_url) return <EntregarFuera evento={evento} enlace={evento.textos.entrega_url} />;

  const { data: entregas, error } = await (await apiServidor()).GET("/api/equipo/entregas");
  const limite = evento?.fechas?.entrega_cierra;

  return (
    <Marco>
      <h1 className="mb-6 text-3xl font-bold">Entrega del proyecto</h1>
      {!entregas || !limite ? (
        <div className="space-y-6">
          <p>{(error as { mensaje?: string } | undefined)?.mensaje ?? "No pudimos cargar tus entregas."}</p>
          <Link href="/equipo" className={claseBoton("claro")}>
            Volver a mi equipo
          </Link>
        </div>
      ) : (
        <div className="space-y-10">
          <p>
            Hora límite: <strong>{fechaHora(limite)}</strong>. Cuenta la hora del servidor.
          </p>
          <section aria-labelledby="enviadas" className="space-y-3">
            <h2 id="enviadas" className="text-xl font-bold">
              Tus entregas
            </h2>
            {entregas.length === 0 ? (
              <p>Todavía no has entregado.</p>
            ) : (
              <ol className="divide-y divide-brillo/30">
                {entregas.map((entrega, i) => (
                  <li key={entrega.id} className="py-3">
                    <p>
                      <strong>Versión {entrega.version}</strong>
                      {i === 0 && " (es la que vale)"}, recibida el {fechaCorta(entrega.entregado_en)}
                    </p>
                    <p className="text-sm break-all">
                      {entrega.repositorio_url}
                      {entrega.proyecto_url && `, ${entrega.proyecto_url}`}
                      {entrega.tiene_pdf ? ", presentación en PDF" : `, ${entrega.presentacion_url}`}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
          {evento.fase === "evento" ? (
            <Entregar limite={limite} ahora={evento.ahora} ultima={entregas[0] ?? null} />
          ) : (
            <p>La hora límite de entrega ya pasó.</p>
          )}
        </div>
      )}
    </Marco>
  );
}
