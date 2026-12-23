import Link from "next/link";
import type { ReactNode } from "react";

/** Encabezado y cuerpo de las páginas interiores. */
export function Marco({ children, ancho = "max-w-2xl" }: { children: ReactNode; ancho?: string }) {
  return (
    <>
      <header className="bg-coch text-papel">
        <div className={`mx-auto flex ${ancho} items-center justify-between gap-4 px-5 py-4`}>
          <Link href="/" className="font-titulo text-xl font-extrabold">
            Hatary Shunko
          </Link>
          <Link href="/equipo" className="underline underline-offset-4">
            Mi equipo
          </Link>
        </div>
      </header>
      <main className={`mx-auto ${ancho} px-5 py-10`}>{children}</main>
    </>
  );
}
