import type { Metadata } from "next";
import Link from "next/link";
import { Marco } from "@/components/Marco";
import { Reto as VistaReto } from "@/components/Reto";
import { claseBoton } from "@/components/ui";
import { apiServidor, exigirLider } from "@/lib/api/servidor";
import { fechaHora } from "@/lib/formato";

export const metadata: Metadata = { title: "El reto" };

export default async function Reto() {
  await exigirLider();
  const { data: reto, error } = await (await apiServidor()).GET("/api/reto");
  return (
    <Marco>
      {reto ? (
        <article className="space-y-6">
          <h1 className="text-3xl font-bold break-words">{reto.titulo}</h1>
          <p className="text-sm">Disponible desde el {fechaHora(reto.liberado_en)}</p>
          <VistaReto {...reto} descargas="/api/reto/archivos" />
          <Link href="/equipo/entrega" className={claseBoton()}>
            Entregar el proyecto
          </Link>
        </article>
      ) : (
        <div className="space-y-6">
          <h1 className="text-3xl font-bold">El reto</h1>
          <p>{(error as { mensaje?: string } | undefined)?.mensaje ?? "No pudimos cargar el reto."}</p>
          <Link href="/equipo" className={claseBoton("claro")}>
            Volver a mi equipo
          </Link>
        </div>
      )}
    </Marco>
  );
}
