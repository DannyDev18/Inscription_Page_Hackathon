import type { ComponentProps, ReactNode } from "react";
import { ESTADOS } from "@/lib/formato";

const TONOS = {
  principal: "bg-ambar text-noche hover:bg-claro",
  claro: "border-2 border-brillo text-claro hover:bg-indigo",
  peligro: "border-2 border-alerta text-alerta hover:bg-alerta hover:text-noche",
};

export const claseBoton = (tono: keyof typeof TONOS = "principal") =>
  `inline-flex min-h-11 items-center justify-center rounded-full px-6 py-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${TONOS[tono]}`;

export function Boton({ tono, className = "", ...resto }: ComponentProps<"button"> & { tono?: keyof typeof TONOS }) {
  return <button type="button" {...resto} className={`${claseBoton(tono)} ${className}`} />;
}

export const claseEntrada =
  "w-full rounded-lg border-2 border-brillo/60 bg-noche px-3 py-2 text-claro focus:border-ambar aria-invalid:border-alerta";

export const descrito = (id: string, ayuda?: ReactNode, error?: string | null) =>
  [ayuda && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

/** Etiqueta, ayuda y error unidos al control por aria-describedby. El hijo recibe esas propiedades. */
export function Campo({
  id,
  etiqueta,
  ayuda,
  error,
  cuenta,
  children,
}: {
  id: string;
  etiqueta: ReactNode;
  ayuda?: ReactNode;
  error?: string | null;
  /** Caracteres escritos y máximo: "32/40" a la derecha de la etiqueta. */
  cuenta?: [number, number];
  children: (props: {
    id: string;
    className: string;
    "aria-describedby"?: string;
    "aria-invalid"?: true;
  }) => ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="font-semibold">
          {etiqueta}
        </label>
        {cuenta && (
          <span className={`text-sm tabular-nums ${cuenta[0] > cuenta[1] ? "font-semibold text-alerta" : "text-claro/75"}`}>
            {cuenta[0]}/{cuenta[1]}
            <span className="sr-only"> caracteres</span>
          </span>
        )}
      </div>
      {children({
        id,
        className: claseEntrada,
        "aria-describedby": descrito(id, ayuda, error),
        "aria-invalid": error ? true : undefined,
      })}
      <Notas id={id} ayuda={ayuda} error={error} />
    </div>
  );
}

/** Ayuda y error de un control, con los identificadores que usa aria-describedby. */
export function Notas({ id, ayuda, error }: { id: string; ayuda?: ReactNode; error?: string | null }) {
  return (
    <>
      {ayuda && (
        <p id={`${id}-ayuda`} className="mt-1 text-sm text-claro/75">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-alerta">
          {error}
        </p>
      )}
    </>
  );
}

/** Mensaje de resultado. Con error se anuncia de inmediato a los lectores de pantalla. */
export function Mensaje({ error, children }: { error?: boolean; children: ReactNode }) {
  if (!children) return null;
  return (
    <p
      role={error ? "alert" : "status"}
      className={`border-l-4 px-4 py-3 ${error ? "border-alerta bg-alerta/10" : "border-brillo bg-brillo/15"}`}
    >
      {children}
    </p>
  );
}

const COLOR_ESTADO = {
  pendiente: "bg-ambar",
  en_revision: "bg-brillo",
  confirmada: "bg-exito",
  rechazada: "bg-alerta",
};

/** El estado siempre va con su texto; el color solo acompaña. */
export function Estado({ valor }: { valor: keyof typeof ESTADOS }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold whitespace-nowrap">
      <span aria-hidden="true" className={`size-3 rounded-full ${COLOR_ESTADO[valor]}`} />
      {ESTADOS[valor]}
    </span>
  );
}
