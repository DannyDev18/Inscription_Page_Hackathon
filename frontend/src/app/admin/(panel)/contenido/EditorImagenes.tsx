"use client";

import Image from "next/image";
import { type ReactNode, useRef, useState } from "react";
import { Boton, claseEntrada, Notas } from "@/components/ui";
import { comoError, type Esquemas } from "@/lib/api/navegador";
import { lineas, pares, rutaFoto } from "@/lib/formato";
import { ajustarAltoTextarea, crearFilasEditables, type FilaEditable } from "./EditorFilas";
import { filasATexto, limpiarCelda, moverFila, validarImagen } from "./filas";

type Contenido = Esquemas["Contenido"];

async function subirImagen(archivo: File): Promise<{ ruta?: string; error?: string }> {
  const invalido = validarImagen(archivo);
  if (invalido) return { error: invalido };
  const datos = new FormData();
  datos.append("archivo", archivo);
  try {
    const respuesta = await fetch("/api/admin/imagenes", { method: "POST", body: datos });
    const cuerpo: unknown = await respuesta.json().catch(() => null);
    if (!respuesta.ok) return { error: comoError(cuerpo).mensaje };
    const ruta = (cuerpo as Partial<Esquemas["ImagenSubida"]> | null)?.ruta;
    return ruta ? { ruta } : { error: comoError(null).mensaje };
  } catch {
    return { error: comoError(null).mensaje };
  }
}

/** Editor de una sola imagen (`formato === "imagen"`). */
export function EditorImagen({
  id,
  etiqueta,
  valor,
  cambiar,
  ayuda,
  error,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  cambiar: (ruta: string) => void;
  ayuda?: ReactNode;
  error?: string | null;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [falloSubida, setFalloSubida] = useState<string | null>(null);
  const ruta = valor.trim();

  async function alElegir(archivo: File | undefined) {
    if (!archivo) return;
    setFalloSubida(null);
    setSubiendo(true);
    const resultado = await subirImagen(archivo);
    setSubiendo(false);
    if (resultado.error) setFalloSubida(resultado.error);
    else if (resultado.ruta) cambiar(resultado.ruta);
  }

  return (
    <div data-campo={id} className="space-y-3">
      <input
        ref={entrada}
        type="file"
        accept="image/jpeg,image/png"
        className="sr-only"
        onChange={(e) => {
          void alElegir(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <div className="flex flex-wrap items-center gap-4">
        {ruta && (
          <Image
            src={rutaFoto(ruta)}
            alt={etiqueta}
            width={192}
            height={128}
            unoptimized
            className="h-28 w-44 max-w-full rounded-lg border border-brillo/40 object-cover"
          />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Boton id={id} tono="claro" disabled={subiendo} onClick={() => entrada.current?.click()}>
            {subiendo ? "Subiendo…" : ruta ? "Cambiar imagen" : "Subir imagen"}
          </Boton>
          {ruta && (
            <Boton
              tono="claro"
              disabled={subiendo}
              onClick={() => {
                setFalloSubida(null);
                cambiar("");
              }}
            >
              Quitar
            </Boton>
          )}
        </div>
      </div>

      <Notas
        id={id}
        ayuda={ayuda ? `${String(ayuda)} JPG o PNG, máximo 5 MB.` : "JPG o PNG, máximo 5 MB."}
        error={falloSubida ?? error}
      />
    </div>
  );
}

/** Editor de varias fotos con descripción alternativa (`formato === "fotos"`). Se reinicia con `key`. */
export function EditorFotos({
  id,
  etiqueta,
  valor,
  columnas,
  maximo,
  cambiar,
  ayuda,
  error,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  columnas: string[];
  maximo: number;
  cambiar: (nuevo: string) => void;
  ayuda?: ReactNode;
  error?: string | null;
}) {
  const [filas, setFilas] = useState<FilaEditable[]>(() => crearFilasEditables(valor, "fotos"));
  const filasRef = useRef(filas);
  const [subiendoId, setSubiendoId] = useState<number | null>(null);
  const [erroresSubida, setErroresSubida] = useState<Record<number, string>>({});
  const siguienteId = useRef(filas.reduce((mayor, fila) => Math.max(mayor, fila.id), 0) + 1);
  const entradas = useRef<Record<number, HTMLInputElement | null>>({});

  const etiquetaDescripcion = columnas[1] || "Descripción";
  const valorSerializado = filasATexto(
    filas.map((fila) => fila.celdas),
    "fotos",
  );

  function emitir(nuevas: FilaEditable[]) {
    filasRef.current = nuevas;
    setFilas(nuevas);
    cambiar(
      filasATexto(
        nuevas.map((fila) => fila.celdas),
        "fotos",
      ),
    );
  }

  async function subirEnFila(filaId: number, archivo: File | undefined) {
    if (!archivo) return;
    setErroresSubida((prev) => {
      const copia = { ...prev };
      delete copia[filaId];
      return copia;
    });
    setSubiendoId(filaId);
    const resultado = await subirImagen(archivo);
    setSubiendoId(null);
    if (resultado.error) {
      setErroresSubida((prev) => ({ ...prev, [filaId]: resultado.error! }));
      return;
    }
    if (resultado.ruta) {
      const nuevas = filasRef.current.map((fila) =>
        fila.id === filaId ? { ...fila, celdas: [resultado.ruta!, fila.celdas[1] ?? ""] } : fila,
      );
      emitir(nuevas);
    }
  }

  function actualizarDescripcion(indice: number, texto: string) {
    const limpio = limpiarCelda(texto, true);
    emitir(
      filas.map((fila, i) => (i === indice ? { ...fila, celdas: [fila.celdas[0] ?? "", limpio] } : fila)),
    );
  }

  function quitarImagen(indice: number) {
    emitir(
      filas.map((fila, i) => (i === indice ? { ...fila, celdas: ["", fila.celdas[1] ?? ""] } : fila)),
    );
  }

  function agregar() {
    const nuevoId = siguienteId.current++;
    emitir([...filas, { id: nuevoId, celdas: ["", ""] }]);
  }

  return (
    <div data-campo={id} className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="sr-only">{etiqueta}</p>
        <span
          className={`ml-auto text-sm tabular-nums ${valorSerializado.length > maximo ? "font-semibold text-alerta" : "text-claro/75"}`}
        >
          {valorSerializado.length}/{maximo}
          <span className="sr-only"> caracteres</span>
        </span>
      </div>

      {filas.length === 0 ? (
        <p className="rounded-lg border border-dashed border-brillo/40 px-4 py-3 text-sm text-claro/75">
          Todavía no hay fotos.
        </p>
      ) : (
        <div className="space-y-4">
          {filas.map((fila, indice) => {
            const ruta = fila.celdas[0]?.trim() ?? "";
            const descripcion = fila.celdas[1] ?? "";
            const subiendo = subiendoId === fila.id;
            const corto = descripcion.trim().slice(0, 35);
            const nombreFila = corto ? `foto ${indice + 1}: ${corto}` : `foto ${indice + 1}`;
            const idDesc = indice === 0 ? id : `${id}-foto-${indice}`;
            const errorSubida = erroresSubida[fila.id];

            return (
              <div
                key={fila.id}
                className="space-y-3 rounded-xl border border-brillo/35 bg-noche/45 p-4"
              >
                <div className="flex flex-wrap items-start gap-4">
                  <div className="space-y-2">
                    <input
                      ref={(el) => {
                        entradas.current[fila.id] = el;
                      }}
                      type="file"
                      accept="image/jpeg,image/png"
                      className="sr-only"
                      onChange={(e) => {
                        void subirEnFila(fila.id, e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    {ruta && (
                      <Image
                        src={rutaFoto(ruta)}
                        alt={descripcion || `Foto ${indice + 1}`}
                        width={160}
                        height={107}
                        unoptimized
                        className="h-24 w-36 max-w-full rounded-lg border border-brillo/40 object-cover"
                      />
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <Boton
                        tono="claro"
                        disabled={subiendo}
                        onClick={() => entradas.current[fila.id]?.click()}
                      >
                        {subiendo ? "Subiendo…" : ruta ? "Cambiar" : "Subir imagen"}
                      </Boton>
                      {ruta && (
                        <Boton tono="claro" disabled={subiendo} onClick={() => quitarImagen(indice)}>
                          Quitar foto
                        </Boton>
                      )}
                    </div>
                    {errorSubida && <p className="text-sm font-semibold text-alerta">{errorSubida}</p>}
                  </div>

                  <div className="min-w-0 flex-1 basis-52">
                    <label htmlFor={idDesc} className="mb-1 block text-sm font-semibold text-claro/85">
                      {etiquetaDescripcion} (texto alternativo)
                    </label>
                    <textarea
                      id={idDesc}
                      ref={ajustarAltoTextarea}
                      rows={1}
                      value={descripcion}
                      aria-invalid={indice === 0 && Boolean(error) ? true : undefined}
                      aria-describedby={indice === 0 && error ? `${id}-error` : undefined}
                      className={`${claseEntrada} min-h-11 resize-none overflow-hidden`}
                      onInput={(e) => ajustarAltoTextarea(e.currentTarget)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.preventDefault();
                      }}
                      onChange={(e) => {
                        const elemento = e.currentTarget;
                        actualizarDescripcion(indice, elemento.value);
                        requestAnimationFrame(() => ajustarAltoTextarea(elemento));
                      }}
                    />
                    {ruta && !descripcion.trim() && (
                      <p className="mt-1 text-sm font-semibold text-ambar">
                        Agrega una descripción para quienes no pueden ver la imagen.
                      </p>
                    )}
                    {!ruta && descripcion.trim() && (
                      <p className="mt-1 text-sm font-semibold text-ambar">
                        Sube una imagen para esta fila o quítala antes de guardar.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={indice === 0}
                      aria-label={`Subir ${nombreFila}`}
                      onClick={() => emitir(moverFila(filas, indice, indice - 1))}
                      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-brillo/50 text-lg text-claro transition-colors hover:bg-indigo disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span aria-hidden="true">↑</span>
                    </button>
                    <button
                      type="button"
                      disabled={indice === filas.length - 1}
                      aria-label={`Bajar ${nombreFila}`}
                      onClick={() => emitir(moverFila(filas, indice, indice + 1))}
                      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-brillo/50 text-lg text-claro transition-colors hover:bg-indigo disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <span aria-hidden="true">↓</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Quitar ${nombreFila}`}
                      onClick={() => emitir(filas.filter((_, i) => i !== indice))}
                      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-alerta/60 text-lg text-alerta transition-colors hover:bg-alerta hover:text-noche"
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div>
        <Boton tono="claro" onClick={agregar}>
          + Agregar
        </Boton>
      </div>

      <Notas
        id={id}
        ayuda={ayuda ? `${String(ayuda)} JPG o PNG, máximo 5 MB.` : "JPG o PNG, máximo 5 MB."}
        error={error}
      />
    </div>
  );
}

/** Cómo se ve un texto o lista de fotos en la página; se reutiliza en Vista previa y en Historial. */
export function VistaPreviaValor({
  formato,
  valor,
  etiqueta,
}: {
  formato: Contenido["formato"];
  valor: string;
  etiqueta: string;
}) {
  if (!valor.trim()) return <p className="text-sm text-claro/75">Todavía está vacío.</p>;

  if (formato === "texto" || formato === "enlace") {
    return <p className="whitespace-pre-line break-words">{valor}</p>;
  }

  if (formato === "lista") {
    return (
      <ul className="list-disc space-y-1 pl-5">
        {lineas(valor).map((item, i) => (
          <li key={i} className="break-words">
            {item}
          </li>
        ))}
      </ul>
    );
  }

  if (formato === "pares") {
    return (
      <dl className="divide-y divide-brillo/30">
        {pares(valor).map(({ titulo, detalle }, i) => (
          <div key={i} className="grid gap-x-6 gap-y-1 py-2 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <dt className="font-semibold text-ambar break-words">{titulo}</dt>
            <dd className="break-words">{detalle}</dd>
          </div>
        ))}
      </dl>
    );
  }

  if (formato === "imagen") {
    return (
      <Image
        src={rutaFoto(valor.trim())}
        alt={etiqueta}
        width={480}
        height={320}
        unoptimized
        className="max-h-64 w-auto max-w-full rounded-lg border border-brillo/40 object-cover"
      />
    );
  }

  const fotos = pares(valor).filter(({ titulo }) => Boolean(titulo));
  if (fotos.length === 0) return <p className="text-sm text-claro/75">Todavía no hay fotos subidas.</p>;
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {fotos.map(({ titulo, detalle }, i) => (
        <li key={`${titulo}-${i}`} className="space-y-1">
          <Image
            src={rutaFoto(titulo)}
            alt={detalle || `Foto ${i + 1}`}
            width={320}
            height={213}
            unoptimized
            className="aspect-3/2 w-full rounded-lg border border-brillo/40 object-cover"
          />
          <p className="text-sm text-claro/85 break-words">{detalle || "Sin descripción"}</p>
        </li>
      ))}
    </ul>
  );
}
