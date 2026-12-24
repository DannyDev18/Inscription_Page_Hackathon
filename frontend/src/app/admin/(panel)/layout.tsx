import Link from "next/link";
import { Idioma } from "@/components/Idioma";
import { Salir } from "@/components/Salir";
import { exigirOrganizador } from "@/lib/api/servidor";
import { Menu } from "./Menu";
import { gruposPara } from "./secciones";

export default async function Panel({ children }: { children: React.ReactNode }) {
  const sesion = await exigirOrganizador();
  return (
    <Idioma>
      <div className="lg:flex">
        <Menu
          grupos={gruposPara(sesion.permisos ?? [])}
          persona={
            <>
              <p className="font-semibold break-words">{sesion.nombre}</p>
              <p className="text-sm break-words text-claro/75">{sesion.rol_nombre}</p>
              <div className="mt-1 flex flex-wrap gap-x-5">
                <Link href="/admin/cuenta" className="inline-flex min-h-11 items-center underline underline-offset-4">
                  Mi cuenta
                </Link>
                <Salir destino="/admin/ingresar" />
              </div>
            </>
          }
        />
        <main className="mx-auto w-full max-w-6xl min-w-0 px-5 py-8 lg:px-10">{children}</main>
      </div>
    </Idioma>
  );
}
