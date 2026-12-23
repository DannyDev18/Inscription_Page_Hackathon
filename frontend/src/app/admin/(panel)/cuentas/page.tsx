import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { PanelCuentas } from "./cuentas";

export default async function PaginaCuentas() {
  await exigirOrganizador("cuentas");
  const cliente = await apiServidor();
  const [cuentasRes, rolesRes] = await Promise.all([
    cliente.GET("/api/admin/cuentas"),
    cliente.GET("/api/admin/roles"),
  ]);

  const listo = Boolean(cuentasRes.data && rolesRes.data);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Cuentas y roles</h1>
      {listo && cuentasRes.data && rolesRes.data ? (
        <PanelCuentas
          cuentas={cuentasRes.data}
          roles={rolesRes.data.roles}
          permisos={rolesRes.data.permisos}
        />
      ) : (
        <Mensaje error>No pudimos cargar las cuentas y roles.</Mensaje>
      )}
    </div>
  );
}
