import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { PanelContenido } from "./contenido";

export default async function PaginaContenido() {
  await exigirOrganizador("contenido");
  const { data } = await (await apiServidor()).GET("/api/admin/contenido");

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Textos de la página</h1>
      {data ? (
        <PanelContenido textos={data} />
      ) : (
        <Mensaje error>No pudimos cargar los textos de la página.</Mensaje>
      )}
    </div>
  );
}
