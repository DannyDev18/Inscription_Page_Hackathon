"use client";

import { Boton } from "./ui";
import { SinGuardar } from "./Ventanas";

/** Barra fija al pie con el único «Guardar cambios» de la pantalla. Va dentro del <form>. */
export function BarraGuardar({
  hay,
  ocupado,
  nota,
  descartar,
}: {
  hay: boolean;
  ocupado: boolean;
  /** Resultado del último guardado, o por qué no se pudo. */
  nota?: { texto: string; error?: boolean } | null;
  descartar: () => void;
}) {
  return (
    <div className="sticky bottom-0 z-20 -mx-5 mt-8 flex min-h-19 flex-wrap items-center justify-end gap-3 border-t border-brillo/40 bg-noche px-5 py-3">
      <SinGuardar hay={hay} />
      <p role={nota?.error ? "alert" : "status"} className={`mr-auto font-semibold ${nota?.error ? "text-alerta" : ""}`}>
        {nota?.texto ?? (hay ? "Tienes cambios sin guardar." : "")}
      </p>
      {hay && (
        <Boton tono="claro" disabled={ocupado} onClick={descartar}>
          Descartar
        </Boton>
      )}
      <Boton type="submit" disabled={!hay || ocupado}>
        {ocupado ? "Guardando…" : "Guardar cambios"}
      </Boton>
    </div>
  );
}
