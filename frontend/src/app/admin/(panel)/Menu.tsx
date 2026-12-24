"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { Boton } from "@/components/ui";
import type { Seccion } from "./secciones";

type Props = { grupos: { titulo?: string; secciones: Seccion[] }[]; persona: ReactNode };

/** A la izquierda en pantallas anchas; en las demás se abre con un botón. */
export function Menu(props: Props) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <div className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-brillo/40 bg-marino lg:block">
        <Contenido {...props} />
      </div>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-brillo/40 bg-marino px-5 py-2 lg:hidden">
        <Link href="/admin" className="font-titulo inline-flex min-h-11 items-center text-xl uppercase">
          Administración
        </Link>
        <Boton tono="claro" aria-expanded={abierto} onClick={() => setAbierto(true)}>
          Menú
        </Boton>
      </header>
      <ModalOverlay isOpen={abierto} onOpenChange={setAbierto} isDismissable className="fixed inset-0 z-50 bg-noche/75 lg:hidden">
        <Modal className="h-dvh w-72 max-w-[85vw]">
          <Dialog aria-label="Menú" className="h-full bg-marino outline-none">
            <Contenido {...props} alElegir={() => setAbierto(false)} />
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}

function Contenido({ grupos, persona, alElegir }: Props & { alElegir?: () => void }) {
  const actual = usePathname();
  const enSeccion = (ruta: string) => (ruta === "/admin" ? actual === ruta : actual === ruta || actual.startsWith(`${ruta}/`));
  return (
    <div className="flex h-full flex-col px-3 pt-4 pb-2">
      <Link href="/admin" onClick={alElegir} className="font-titulo mb-4 px-3 text-xl uppercase">
        Administración
      </Link>
      <nav aria-label="Secciones" className="min-h-0 grow space-y-5 overflow-y-auto">
        {grupos.map(({ titulo, secciones }, i) => (
          <div key={i}>
            {titulo && <h2 className="px-3 pb-1 text-sm font-semibold text-claro/75">{titulo}</h2>}
            <ul>
              {secciones.map(({ ruta, nombre }) => (
                <li key={ruta}>
                  <Link
                    href={ruta}
                    onClick={alElegir}
                    aria-current={enSeccion(ruta) ? "page" : undefined}
                    className="flex min-h-11 items-center rounded-lg border-l-4 border-transparent px-3 hover:bg-indigo/50 aria-[current=page]:border-ambar aria-[current=page]:bg-indigo aria-[current=page]:font-semibold"
                  >
                    {nombre}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-brillo/40 px-3 pt-3" onClick={alElegir}>
        {persona}
      </div>
    </div>
  );
}
