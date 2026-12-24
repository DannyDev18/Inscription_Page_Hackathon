import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { EditarRol } from "../EditarRol";

export default async function RolNuevo() {
  await exigirOrganizador("cuentas");
  const { data } = await (await apiServidor()).GET("/api/admin/roles");
  if (!data) return <Mensaje error>No pudimos cargar los permisos. Intenta de nuevo en un momento.</Mensaje>;
  return <EditarRol rol={null} {...data} />;
}
