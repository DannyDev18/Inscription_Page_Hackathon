"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { Button, Dialog, Heading, Menu, MenuItem, MenuTrigger, Modal, ModalOverlay, Popover } from "react-aria-components";
import type { ErrorApi } from "@/lib/api/navegador";
import { claseLista, claseOpcion } from "./Elegir";
import { Boton, claseBoton, Mensaje } from "./ui";

const FONDO = "fixed inset-0 z-50 bg-noche/75";

/**
 * Panel que se abre a la derecha (en celular, a pantalla completa) para crear o editar.
 * Con `conCambios`, cerrarlo pide confirmación. `pie` lleva el botón principal.
 */
export function Lateral({
  titulo,
  abierto,
  cerrar,
  conCambios = false,
  ancho = "sm:max-w-xl",
  pie,
  children,
}: {
  titulo: string;
  abierto: boolean;
  cerrar: () => void;
  conCambios?: boolean;
  ancho?: string;
  /** Sin él, solo se lee y se cierra. */
  pie?: ReactNode;
  children: ReactNode;
}) {
  const [pregunta, setPregunta] = useState(false);
  const salir = () => (conCambios ? setPregunta(true) : cerrar());
  const descartar = () => {
    setPregunta(false);
    cerrar();
  };
  return (
    <ModalOverlay isOpen={abierto} onOpenChange={(sigue) => !sigue && salir()} isDismissable className={`${FONDO} flex justify-end`}>
      <Modal className={`h-dvh w-full ${ancho}`}>
        <Dialog className="flex h-full flex-col bg-noche outline-none sm:border-l-2 sm:border-brillo/40">
          <header className="flex items-center justify-between gap-4 border-b border-brillo/40 px-5 py-3">
            <Heading slot="title" className="text-xl font-bold text-claro">
              {titulo}
            </Heading>
            <Boton tono="claro" className="px-4" onClick={salir}>
              Cerrar
            </Boton>
          </header>
          <div className="grow space-y-5 overflow-y-auto px-5 py-6">{children}</div>
          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-brillo/40 px-5 py-4 empty:hidden">
            {pregunta ? (
              <>
                <p role="alert" className="mr-auto font-semibold">
                  Tienes cambios sin guardar.
                </p>
                <Boton tono="claro" onClick={() => setPregunta(false)}>
                  Seguir editando
                </Boton>
                <Boton tono="peligro" onClick={descartar}>
                  Descartar
                </Boton>
              </>
            ) : (
              pie && (
                <>
                  <Boton tono="claro" onClick={salir}>
                    Cancelar
                  </Boton>
                  {pie}
                </>
              )
            )}
          </footer>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/** Pregunta antes de una acción importante. `hacer` devuelve el error, o null si salió bien. */
export function Confirmar({
  titulo,
  abierto,
  cerrar,
  accion,
  hacer,
  tono = "principal",
  bloqueado,
  children,
}: {
  titulo: string;
  abierto: boolean;
  cerrar: () => void;
  accion: string;
  hacer: () => Promise<ErrorApi | null> | null;
  tono?: "principal" | "peligro";
  bloqueado?: boolean;
  children: ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const salir = () => {
    setError(null);
    cerrar();
  };
  async function confirmar() {
    setOcupado(true);
    const fallo = await hacer();
    setOcupado(false);
    if (fallo) setError(fallo.mensaje);
    else salir();
  }
  return (
    <ModalOverlay
      isOpen={abierto}
      onOpenChange={(sigue) => !sigue && !ocupado && salir()}
      isDismissable
      className={`${FONDO} grid place-items-center p-5`}
    >
      <Modal className="w-full max-w-md">
        <Dialog role="alertdialog" className="space-y-5 rounded-2xl border-2 border-brillo/60 bg-marino p-6 outline-none">
          <Heading slot="title" className="text-xl font-bold text-claro">
            {titulo}
          </Heading>
          <div className="space-y-3">{children}</div>
          {error && <Mensaje error>{error}</Mensaje>}
          <div className="flex flex-wrap justify-end gap-3">
            <Boton tono="claro" disabled={ocupado} onClick={salir}>
              Cancelar
            </Boton>
            <Boton tono={tono} disabled={ocupado || bloqueado} onClick={confirmar}>
              {ocupado ? "Un momento…" : accion}
            </Boton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

export type Accion = { nombre: string; hacer: () => void; peligro?: boolean };

/** Menú «⋯» con las acciones de una fila. `de` completa el nombre para lectores de pantalla. */
export function Acciones({ de, acciones }: { de: string; acciones: Accion[] }) {
  return (
    <MenuTrigger>
      <Button
        aria-label={`Acciones de ${de}`}
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-2xl leading-none hover:bg-indigo"
      >
        ⋯
      </Button>
      <Popover placement="bottom end">
        <Menu className={`${claseLista} min-w-52`} onAction={(i) => acciones[Number(i)].hacer()}>
          {acciones.map(({ nombre, peligro }, i) => (
            <MenuItem key={nombre} id={String(i)} className={`${claseOpcion} ${peligro ? "text-alerta" : ""}`}>
              {nombre}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/** Con cambios sin guardar, avisa antes de cerrar la pestaña o de seguir un enlace. */
export function SinGuardar({ hay }: { hay: boolean }) {
  const router = useRouter();
  const [destino, setDestino] = useState<string | null>(null);
  useEffect(() => {
    if (!hay) return;
    const alCerrar = (evento: BeforeUnloadEvent) => evento.preventDefault();
    const alPulsar = (evento: MouseEvent) => {
      const enlace = (evento.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      const nuevaPestana = evento.ctrlKey || evento.metaKey || evento.shiftKey || enlace?.target === "_blank";
      if (!enlace || nuevaPestana || enlace.origin !== location.origin || enlace.hasAttribute("download")) return;
      evento.preventDefault();
      evento.stopImmediatePropagation();
      setDestino(enlace.pathname + enlace.search + enlace.hash);
    };
    window.addEventListener("beforeunload", alCerrar);
    document.addEventListener("click", alPulsar, true);
    return () => {
      window.removeEventListener("beforeunload", alCerrar);
      document.removeEventListener("click", alPulsar, true);
    };
  }, [hay]);
  return (
    <Confirmar
      titulo="¿Salir sin guardar?"
      abierto={destino !== null}
      cerrar={() => setDestino(null)}
      accion="Salir sin guardar"
      tono="peligro"
      hacer={() => {
        router.push(destino!);
        return null;
      }}
    >
      <p>Se perderán los cambios que no guardaste.</p>
    </Confirmar>
  );
}

/** Botón que parece enlace principal; para usar dentro de textos vacíos. */
export function IrA({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={claseBoton("claro")}>
      {children}
    </Link>
  );
}
