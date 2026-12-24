import { notFound } from "next/navigation";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { EditarRol } from "../EditarRol";

export default async function UnRol({ params }: { params: Promise<{ id: string }> }) {
  await exigirOrganizador("cuentas");
  const { id } = await params;
  const { data } = await (await apiServidor()).GET("/api/admin/roles");
  if (!data) return <Mensaje error>No pudimos cargar el rol. Intenta de nuevo en un momento.</Mensaje>;
  const rol = data.roles.find((r) => r.id === id);
  if (!rol) notFound();
  return <EditarRol rol={rol} {...data} />;
}
