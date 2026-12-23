import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { PanelEntregas } from "./entregas";

export default async function PaginaEntregas() {
  await exigirOrganizador("entregas");
  const { data } = await (await apiServidor()).GET("/api/admin/entregas");

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Entregas</h1>
      {data ? (
        <PanelEntregas entregas={data} />
      ) : (
        <Mensaje error>No pudimos cargar las entregas.</Mensaje>
      )}
    </div>
  );
}
