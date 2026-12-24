"use client";

import type { ReactNode } from "react";
import { Switch } from "react-aria-components";

export function Interruptor({
  activo,
  cambiar,
  ayuda,
  children,
}: {
  activo: boolean;
  cambiar: (activo: boolean) => void;
  ayuda?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Switch isSelected={activo} onChange={cambiar} className="group flex min-h-11 w-fit cursor-pointer items-center gap-4">
      <span
        aria-hidden="true"
        className="flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-brillo p-0.5 group-data-focus-visible:outline-3 group-data-focus-visible:outline-offset-3 group-data-focus-visible:outline-ambar group-data-selected:border-ambar group-data-selected:bg-ambar"
      >
        <span className="size-5 rounded-full bg-claro transition-transform group-data-selected:translate-x-5 group-data-selected:bg-noche" />
      </span>
      <span>
        <span className="font-semibold">{children}</span>
        {ayuda && <span className="block text-sm text-claro/80">{ayuda}</span>}
      </span>
    </Switch>
  );
}
