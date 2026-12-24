import { Cabecera } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador, leerEvento } from "@/lib/api/servidor";
import { EditorReto } from "./EditorReto";

export default async function PaginaReto() {
  const sesion = await exigirOrganizador("reto");
  const [{ data }, evento] = await Promise.all([(await apiServidor()).GET("/api/admin/reto"), leerEvento()]);
  if (!data || !evento) {
    return (
      <>
        <Cabecera titulo="Reto" />
        <Mensaje error>No pudimos cargar el reto. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }
  return (
    <EditorReto
      datos={data}
      ahora={evento.ahora}
      puedeLiberar={Boolean(sesion.permisos?.includes("liberar_reto"))}
    />
  );
}
