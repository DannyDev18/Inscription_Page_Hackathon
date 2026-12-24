"use client";

import type { ReactNode } from "react";
import { Button, Label, ListBox, ListBoxItem, Popover, Select, SelectValue } from "react-aria-components";
import { claseEntrada, descrito, Notas } from "./ui";

export type Opcion = { id: string; nombre: string; detalle?: string };

export const claseLista =
  "max-h-[inherit] overflow-y-auto overscroll-contain rounded-lg border-2 border-brillo bg-marino p-1 text-claro shadow-2xl shadow-noche outline-none";
export const claseOpcion =
  "group flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2 outline-none data-focused:bg-ambar data-focused:text-noche data-disabled:cursor-not-allowed data-disabled:opacity-50";

export function Flecha() {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 8" className="h-2 w-3 shrink-0 fill-none stroke-ambar stroke-2">
      <path d="M1 1.5 6 6.5 11 1.5" />
    </svg>
  );
}

/** Una opción de la lista: con marca si es la elegida. */
export function Fila({ id, nombre, detalle }: Opcion) {
  return (
    <ListBoxItem id={id} textValue={nombre} className={claseOpcion}>
      <span aria-hidden="true" className="invisible w-4 shrink-0 font-bold text-ambar group-data-focused:text-noche group-data-selected:visible">
        ✓
      </span>
      <span className="min-w-0">
        {nombre}
        {detalle && <span className="block text-sm opacity-80">{detalle}</span>}
      </span>
    </ListBoxItem>
  );
}

/** Lista desplegable del sitio y del panel. En celular se abre desde abajo. */
export function Elegir({
  id,
  etiqueta,
  opciones,
  valor,
  cambiar,
  alSalir,
  vacio = "Elige uno",
  ayuda,
  error,
  bloqueado,
}: {
  id: string;
  etiqueta: ReactNode;
  opciones: Opcion[];
  valor: string;
  cambiar: (valor: string) => void;
  alSalir?: () => void;
  vacio?: string;
  ayuda?: ReactNode;
  error?: string | null;
  bloqueado?: boolean;
}) {
  return (
    <div>
      <Select
        data-campo={id}
        value={valor || null}
        onChange={(nuevo) => nuevo !== null && cambiar(String(nuevo))}
        onBlur={alSalir}
        isInvalid={Boolean(error)}
        isDisabled={bloqueado}
        aria-describedby={descrito(id, ayuda, error)}
      >
        <Label className="mb-1 block font-semibold">{etiqueta}</Label>
        <Button
          className={`${claseEntrada} flex min-h-11 cursor-pointer items-center justify-between gap-3 text-left disabled:cursor-not-allowed disabled:opacity-50 ${error ? "border-alerta" : ""}`}
        >
          <SelectValue className="truncate data-placeholder:text-claro/75">
            {({ selectedText }) => selectedText || vacio}
          </SelectValue>
          <Flecha />
        </Button>
        <Popover className="w-(--trigger-width) max-sm:fixed! max-sm:inset-x-0! max-sm:top-auto! max-sm:bottom-0! max-sm:max-h-[60svh]! max-sm:w-full!">
          <ListBox className={`${claseLista} max-sm:max-h-[60svh] max-sm:rounded-b-none max-sm:pb-4`}>
            {opciones.map((opcion) => (
              <Fila key={opcion.id} {...opcion} />
            ))}
          </ListBox>
        </Popover>
      </Select>
      <Notas id={id} ayuda={ayuda} error={error} />
    </div>
  );
}
