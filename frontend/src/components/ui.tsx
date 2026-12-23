import type { ComponentProps, ReactNode } from "react";
import { ESTADOS } from "@/lib/formato";

const TONOS = {
  principal: "bg-coch text-papel hover:bg-anil",
  claro: "border-2 border-anil text-anil hover:bg-anil hover:text-papel",
  peligro: "border-2 border-coch text-coch hover:bg-coch hover:text-papel",
};

export const claseBoton = (tono: keyof typeof TONOS = "principal") =>
  `inline-flex min-h-11 items-center justify-center rounded-sm px-5 py-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${TONOS[tono]}`;

export function Boton({ tono, className = "", ...resto }: ComponentProps<"button"> & { tono?: keyof typeof TONOS }) {
  return <button type="button" {...resto} className={`${claseBoton(tono)} ${className}`} />;
}

export const claseEntrada =
  "w-full rounded-sm border-2 border-anil/40 bg-papel px-3 py-2 text-anil focus:border-anil aria-invalid:border-coch";

/** Etiqueta, ayuda y error unidos al control por aria-describedby. El hijo recibe esas propiedades. */
export function Campo({
  id,
  etiqueta,
  ayuda,
  error,
  children,
}: {
  id: string;
  etiqueta: ReactNode;
  ayuda?: ReactNode;
  error?: string | null;
  children: (props: {
    id: string;
    className: string;
    "aria-describedby"?: string;
    "aria-invalid"?: true;
  }) => ReactNode;
}) {
  const descrito = [ayuda && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {etiqueta}
      </label>
      {children({
        id,
        className: claseEntrada,
        "aria-describedby": descrito,
        "aria-invalid": error ? true : undefined,
      })}
      {ayuda && (
        <p id={`${id}-ayuda`} className="mt-1 text-sm text-anil/75">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-coch">
          {error}
        </p>
      )}
    </div>
  );
}

/** Mensaje de resultado. Con error se anuncia de inmediato a los lectores de pantalla. */
export function Mensaje({ error, children }: { error?: boolean; children: ReactNode }) {
  if (!children) return null;
  return (
    <p
      role={error ? "alert" : "status"}
      className={`border-l-4 px-4 py-3 ${error ? "border-coch bg-coch/10" : "border-turquesa bg-turquesa/10"}`}
    >
      {children}
    </p>
  );
}

const COLOR_ESTADO = {
  pendiente: "bg-sol",
  en_revision: "bg-naranja",
  confirmada: "bg-turquesa",
  rechazada: "bg-rosa",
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
