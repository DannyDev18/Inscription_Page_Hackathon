import { Cabecera } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { EditorContenido } from "./EditorContenido";

export default async function PaginaContenido({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await exigirOrganizador("contenido");
  const { grupo: grupoPedido, ver } = await searchParams;
  const { data } = await (await apiServidor()).GET("/api/admin/contenido");

  if (!data) {
    return (
      <>
        <Cabecera titulo="Contenido" descripcion="Textos y fotos que se muestran en la página del evento." />
        <Mensaje error>No pudimos cargar el contenido. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }

  const textos = data.filter((t) => t.clave !== "universidades");
  const grupos = [...new Set(textos.map((t) => t.grupo))];
  const verPendientes = ver === "pendientes";
  const grupoActivo = grupoPedido && grupos.includes(grupoPedido) ? grupoPedido : (grupos[0] ?? "");

  return (
    <EditorContenido
      key={verPendientes ? "pendientes" : grupoActivo}
      textos={textos}
      grupos={grupos}
      grupoActivo={grupoActivo}
      verPendientes={verPendientes}
    />
  );
}
