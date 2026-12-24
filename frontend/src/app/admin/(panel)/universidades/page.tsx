import { Cabecera } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { EditorUniversidades } from "../contenido/EditorUniversidades";

export default async function PaginaUniversidades() {
  await exigirOrganizador("contenido");
  const { data } = await (await apiServidor()).GET("/api/admin/contenido");
  const universidades = data?.find((t) => t.clave === "universidades");

  if (!data || !universidades) {
    return (
      <>
        <Cabecera titulo="Universidades" descripcion="Lista que ven los equipos al inscribirse." />
        <Mensaje error>No pudimos cargar las universidades. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }

  return <EditorUniversidades contenido={universidades} />;
}
