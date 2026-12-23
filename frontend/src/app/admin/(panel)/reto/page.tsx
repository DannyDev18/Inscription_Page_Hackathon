import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { PanelReto } from "./reto";

export default async function PaginaReto() {
  await exigirOrganizador("reto");
  const { data, response } = await (await apiServidor()).GET("/api/admin/reto");

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Reto</h1>
      {response.ok ? (
        <PanelReto reto={data ?? null} />
      ) : (
        <Mensaje error>No pudimos cargar el reto.</Mensaje>
      )}
    </div>
  );
}
