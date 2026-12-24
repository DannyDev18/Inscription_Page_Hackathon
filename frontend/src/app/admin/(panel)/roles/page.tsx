import Link from "next/link";
import { Cabecera, Etiqueta, Tabla } from "@/components/panel";
import { claseBoton, Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { cuantos } from "@/lib/formato";

export default async function PaginaRoles() {
  await exigirOrganizador("cuentas");
  const { data } = await (await apiServidor()).GET("/api/admin/roles");
  return (
    <>
      <Cabecera titulo="Roles" descripcion="Qué puede ver y hacer cada cuenta.">
        <Link href="/admin/roles/nuevo" className={claseBoton()}>
          + Nuevo rol
        </Link>
      </Cabecera>
      {data ? (
        <Tabla
          nombre="Roles"
          columnas={["Rol", "Cuentas", "Permisos", "Código al entrar"]}
          filas={data.roles.map(({ id, nombre, cuentas, permisos, segundo_factor, protegido }) => ({
            id,
            celdas: [
              <span key="n" className="flex flex-wrap items-center gap-x-3">
                <Link href={`/admin/roles/${id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                  {nombre}
                </Link>
                {protegido && <Etiqueta>Protegido</Etiqueta>}
              </span>,
              cuantos(cuentas, "cuenta", "cuentas"),
              `${permisos.length} de ${data.permisos.length}`,
              <Etiqueta key="c" tono={segundo_factor ? "bien" : "atencion"}>
                {segundo_factor ? "Lo pide" : "No lo pide"}
              </Etiqueta>,
            ],
          }))}
        />
      ) : (
        <Mensaje error>No pudimos cargar los roles. Intenta de nuevo en un momento.</Mensaje>
      )}
    </>
  );
}
