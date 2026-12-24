import { Cabecera } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { ListaAvisos } from "./ListaAvisos";

export default async function PaginaAvisos() {
  await exigirOrganizador("avisos");
  const api = await apiServidor();
  const [avisos, alcance] = await Promise.all([api.GET("/api/admin/avisos"), api.GET("/api/admin/avisos/alcance")]);
  if (!avisos.data || !alcance.data) {
    return (
      <>
        <Cabecera titulo="Avisos" />
        <Mensaje error>No pudimos cargar los avisos. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }
  return <ListaAvisos avisos={avisos.data} alcance={alcance.data} />;
}
