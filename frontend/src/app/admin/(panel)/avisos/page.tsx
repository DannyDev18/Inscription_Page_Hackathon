import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { PanelAvisos } from "./avisos";

export default async function PaginaAvisos() {
  await exigirOrganizador("avisos");
  const { data } = await (await apiServidor()).GET("/api/admin/avisos");

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Avisos</h1>
      {data ? (
        <PanelAvisos avisos={data} />
      ) : (
        <Mensaje error>No pudimos cargar los avisos.</Mensaje>
      )}
    </div>
  );
}
