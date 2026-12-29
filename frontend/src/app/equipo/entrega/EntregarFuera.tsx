import Link from "next/link";
import { Copiar } from "@/components/Copiar";
import { Marco } from "@/components/Marco";
import { claseBoton, Mensaje } from "@/components/ui";
import type { Esquemas } from "@/lib/api/navegador";
import { apiServidor } from "@/lib/api/servidor";
import { fechaHora, lineas } from "@/lib/formato";

/** El código se entrega en otra plataforma: aquí solo se dice dónde, cómo y con qué datos. */
export async function EntregarFuera({ evento, enlace }: { evento: Esquemas["EventoPublico"]; enlace: string }) {
  const { data: equipo } = await (await apiServidor()).GET("/api/equipo");
  const { entrega_plataforma: plataforma, entrega_pasos: pasos } = evento.textos;
  const limite = evento.fechas?.entrega_cierra;

  return (
    <Marco>
      <h1 className="mb-6 text-3xl font-bold">Entrega del proyecto</h1>
      {equipo?.estado !== "confirmada" ? (
        <div className="space-y-6">
          {equipo ? <p>Tu equipo todavía no está confirmado.</p> : <Mensaje error>No pudimos cargar tu equipo.</Mensaje>}
          <Link href="/equipo" className={claseBoton("claro")}>
            Volver a mi equipo
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          <p>
            Tu proyecto se entrega en {plataforma ?? "otra plataforma"}, no en esta página.
            {limite && (
              <>
                {" "}
                Hora límite: <strong>{fechaHora(limite)}</strong>.
              </>
            )}
          </p>
          {pasos && (
            <section aria-labelledby="pasos" className="space-y-3">
              <h2 id="pasos" className="text-xl font-bold">
                Cómo entregar
              </h2>
              <ol className="list-decimal space-y-2 pl-5">
                {lineas(pasos).map((paso, i) => (
                  <li key={i}>{paso}</li>
                ))}
              </ol>
            </section>
          )}
          <section aria-labelledby="usar" className="space-y-3">
            <h2 id="usar" className="text-xl font-bold">
              Datos que debes usar
            </h2>
            <dl className="divide-y divide-brillo/30 rounded-lg border-2 border-brillo/30">
              {[
                ["Correo de tu cuenta", equipo.lider_correo],
                ["Nombre del equipo", `${equipo.codigo} ${equipo.nombre}`],
              ].map(([nombre, valor]) => (
                <div key={nombre} className="flex items-center justify-between gap-4 px-4 py-2">
                  <div className="min-w-0">
                    <dt className="text-sm text-claro/75">{nombre}</dt>
                    <dd className="font-semibold break-words">{valor}</dd>
                  </div>
                  <Copiar texto={valor} que={nombre} />
                </div>
              ))}
            </dl>
          </section>
          <p className="flex flex-wrap gap-3">
            <a href={enlace} target="_blank" rel="noopener noreferrer" className={claseBoton()}>
              {plataforma ? `Entregar en ${plataforma}` : "Ir a entregar"}
            </a>
            <Link href="/equipo" className={claseBoton("claro")}>
              Volver a mi equipo
            </Link>
          </p>
        </div>
      )}
    </Marco>
  );
}
