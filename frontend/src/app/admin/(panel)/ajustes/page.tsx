import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { PanelAjustes } from "./ajustes";

export default async function PaginaAjustes() {
  await exigirOrganizador("evento");
  const cliente = await apiServidor();
  const [eventoRes, parametrosRes] = await Promise.all([
    cliente.GET("/api/admin/evento"),
    cliente.GET("/api/admin/parametros"),
  ]);

  const listo = eventoRes.response.ok && Boolean(parametrosRes.data);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Ajustes</h1>
      {listo && parametrosRes.data ? (
        <PanelAjustes evento={eventoRes.data ?? null} parametros={parametrosRes.data} />
      ) : (
        <Mensaje error>No pudimos cargar los ajustes.</Mensaje>
      )}
    </div>
  );
}
