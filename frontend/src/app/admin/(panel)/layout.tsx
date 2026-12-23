import Link from "next/link";
import { Salir } from "@/components/Salir";
import { exigirOrganizador } from "@/lib/api/servidor";
import { SECCIONES } from "./secciones";

export default async function Panel({ children }: { children: React.ReactNode }) {
  const sesion = await exigirOrganizador();
  return (
    <>
      <header className="border-b border-brillo/40 bg-marino">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3">
          <Link href="/admin" className="font-titulo text-xl uppercase">
            Administración
          </Link>
          <div className="flex flex-wrap items-center gap-x-4 text-sm">
            <span className="break-all">{sesion.correo}</span>
            <Link href="/admin/clave" className="underline underline-offset-4">
              Cambiar contraseña
            </Link>
            <Salir destino="/admin/ingresar" />
          </div>
          <nav aria-label="Secciones" className="w-full">
            <ul className="flex flex-wrap gap-x-5">
              {SECCIONES.filter(({ permiso }) => sesion.permisos?.includes(permiso)).map(({ ruta, nombre }) => (
                <li key={ruta}>
                  <Link href={ruta} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
                    {nombre}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
    </>
  );
}
