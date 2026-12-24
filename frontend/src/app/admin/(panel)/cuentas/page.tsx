import { Cabecera } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { Cuentas } from "./ListaCuentas";

export default async function PaginaCuentas() {
  const sesion = await exigirOrganizador("cuentas");
  const api = await apiServidor();
  const [cuentas, roles] = await Promise.all([api.GET("/api/admin/cuentas"), api.GET("/api/admin/roles")]);
  if (!cuentas.data || !roles.data) {
    return (
      <>
        <Cabecera titulo="Cuentas" />
        <Mensaje error>No pudimos cargar las cuentas. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }
  return <Cuentas cuentas={cuentas.data} {...roles.data} propia={sesion.correo} />;
}
