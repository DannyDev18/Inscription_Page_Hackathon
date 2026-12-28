import Link from "next/link";
import type { ReactNode } from "react";
import { leerEvento } from "@/lib/api/servidor";
import { Idioma } from "./Idioma";
import { Nombre } from "./Nombre";

/** Encabezado y cuerpo de las páginas interiores. */
export async function Marco({ children, ancho = "max-w-2xl" }: { children: ReactNode; ancho?: string }) {
  const nombre = (await leerEvento())?.textos.nombre ?? "Hatari Shunku Innovation 2";
  return (
    <Idioma>
      <header className="border-b border-brillo/40">
        <div className={`mx-auto flex ${ancho} items-center justify-between gap-4 px-5 py-4`}>
          <Link href="/" className="inline-flex min-h-11 items-center">
            <Nombre texto={nombre} className="text-lg" />
          </Link>
          <Link href="/equipo" className="inline-flex min-h-11 shrink-0 items-center underline underline-offset-4">
            Mi equipo
          </Link>
        </div>
      </header>
      <main className={`mx-auto ${ancho} px-5 py-10`}>{children}</main>
    </Idioma>
  );
}
