"use client";

import Image from "next/image";
import { useEffect, useMemo } from "react";
import { Boton, Campo } from "@/components/ui";
import { peso } from "@/lib/formato";

/** Elegir un archivo, ver cómo quedó, cambiarlo o quitarlo. */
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

  return (
    <div className="space-y-3">
      <Campo id={id} etiqueta={etiqueta} ayuda={ayuda} error={error}>
        {(p) => (
          <input
            {...p}
            key={archivo ? "con" : "sin"}
            type="file"
            accept={acepta}
            className={`${p.className} file:mr-3 file:rounded-full file:border-0 file:bg-indigo file:px-4 file:py-1 file:text-claro`}
            onChange={(e) => e.target.files?.[0] && elegir(e.target.files[0])}
          />
        )}
      </Campo>
      {archivo && url && !error && (
        <div className="flex flex-wrap items-center gap-4 border-2 border-brillo/30 p-3">
          {archivo.type.startsWith("image/") && (
            <Image
              src={url}
              alt="Vista previa del archivo"
              width={96}
              height={96}
              unoptimized
              className="size-24 object-cover"
            />
          )}
          <p className="min-w-0 grow break-all">
            {archivo.name}
            <br />
            <span className="text-sm">{peso(archivo.size)}</span>
          </p>
          <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
            Abrir
          </a>
          <Boton tono="claro" onClick={() => elegir(null)}>
            Quitar
          </Boton>
        </div>
      )}
    </div>
  );
}
