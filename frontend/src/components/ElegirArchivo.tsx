"use client";

import Image from "next/image";
import { useEffect, useMemo } from "react";
import { Boton, claseBoton, descrito, Notas } from "@/components/ui";
import { peso } from "@/lib/formato";

/** Elegir un archivo o soltarlo encima, ver cómo quedó, cambiarlo o quitarlo. */
export function ElegirArchivo({
  id,
  etiqueta,
  ayuda,
  acepta,
  archivo,
  error,
  elegir,
}: {
  id: string;
  etiqueta: string;
  ayuda: string;
  acepta: string;
  archivo: File | null;
  error?: string | null;
  elegir: (archivo: File | null) => void;
}) {
  const url = useMemo(() => (archivo ? URL.createObjectURL(archivo) : null), [archivo]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const sirve = archivo && url && !error;

  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {etiqueta}
      </label>
      <div
        className={`relative flex min-h-28 flex-wrap items-center gap-4 rounded-lg border-2 border-dashed p-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ambar ${error ? "border-alerta" : "border-brillo/60 hover:border-brillo"}`}
      >
        {/* El control ocupa toda la zona: el navegador ya sabe recibir un archivo que se suelta encima */}
        <input
          id={id}
          type="file"
          accept={acepta}
          aria-invalid={error ? true : undefined}
          aria-describedby={descrito(id, ayuda, error)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          onChange={(e) => {
            const nuevo = e.target.files?.[0];
            if (nuevo) elegir(nuevo);
            // Permite volver a elegir el mismo archivo después de corregirlo
            e.target.value = "";
          }}
        />
        {sirve && archivo.type.startsWith("image/") && (
          <Image src={url} alt="Vista previa del archivo" width={96} height={96} unoptimized className="size-24 rounded object-cover" />
        )}
        <p className="pointer-events-none min-w-0 grow">
          {archivo ? (
            <>
              <span className="font-semibold break-all">{archivo.name}</span>
              <br />
              <span className="text-sm">{peso(archivo.size)}</span>
            </>
          ) : (
            "Arrastra el archivo aquí o búscalo en tu equipo."
          )}
        </p>
        <span aria-hidden="true" className={`${claseBoton("claro")} pointer-events-none`}>
          {archivo ? "Cambiar" : "Elegir archivo"}
        </span>
        {archivo && (
          <span className="relative flex items-center gap-4">
            {sirve && (
              <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">
                Abrir
              </a>
            )}
            <Boton tono="claro" onClick={() => elegir(null)}>
              Quitar
            </Boton>
          </span>
        )}
      </div>
      <Notas id={id} ayuda={ayuda} error={error} />
    </div>
  );
}
