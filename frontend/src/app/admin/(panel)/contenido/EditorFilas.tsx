"use client";

import { type ReactNode, useRef, useState } from "react";
import { Boton, claseEntrada, Notas } from "@/components/ui";
import { normalizar } from "@/lib/validar";
import { esDetalleLargo, filasATexto, limpiarCelda, moverFila, textoAFilas } from "./filas";

export type FilaEditable = { id: number; celdas: string[] };

export function crearFilasEditables(texto: string, formato: "lista" | "pares" | "fotos"): FilaEditable[] {
  return textoAFilas(texto, formato).map((celdas, i) => ({ id: i + 1, celdas }));
}

export function idCeldaFila(clave: string, indice: number, columna: number) {
  return indice === 0 && columna === 0 ? clave : `${clave}-fila-${indice}-${columna}`;
}

export function ajustarAltoTextarea(elemento: HTMLTextAreaElement | null) {
  if (!elemento) return;
  elemento.style.height = "auto";
  elemento.style.height = `${elemento.scrollHeight}px`;
}

function descripcionFila(indice: number, celdas: string[]) {
  const primero = celdas[0]?.trim() ?? "";
  const corto = primero.length > 35 ? `${primero.slice(0, 35)}…` : primero;
  return corto ? `fila ${indice + 1}: ${corto}` : `fila ${indice + 1}`;
}

type PropsEditorFilas = {
  id: string;
  etiqueta: string;
  formato: "lista" | "pares";
  columnas: string[];
  maximo: number;
  filas: FilaEditable[];
  cambiarFilas: (filas: FilaEditable[]) => void;
  alEditarFila?: (filaId: number) => void;
  filtro?: string;
  fijadas?: ReadonlySet<number>;
  erroresFila?: Record<number, string>;
  error?: string | null;
  ayuda?: ReactNode;
  ocultarEtiqueta?: boolean;
  vacioFiltrado?: ReactNode;
};

/** Editor por filas compartido por Contenido (lista y pares) y Universidades. */
export function EditorFilas({
  id,
  etiqueta,
  formato,
  columnas,
  maximo,
  filas,
  cambiarFilas,
  alEditarFila,
  filtro = "",
  fijadas,
  erroresFila,
  error,
  ayuda,
  ocultarEtiqueta = false,
  vacioFiltrado,
}: PropsEditorFilas) {
  const siguienteId = useRef(filas.reduce((mayor, fila) => Math.max(mayor, fila.id), 0) + 1);
  const encabezados =
    formato === "lista"
      ? [columnas[0] || "Elemento"]
      : [columnas[0] || "Título", columnas[1] || "Detalle"];
  const sinBarra = formato === "pares";
  const buscado = normalizar(filtro);
  const valorSerializado = filasATexto(
    filas.map((fila) => fila.celdas),
    formato,
  );
  const visibles = filas
    .map((fila, indice) => ({ fila, indice }))
    .filter(({ fila }) => !buscado || fijadas?.has(fila.id) || normalizar(fila.celdas.join(" ")).includes(buscado));

  function actualizarCelda(indice: number, columna: number, valor: string) {
    const limpio = limpiarCelda(valor, sinBarra);
    const fila = filas[indice];
    alEditarFila?.(fila.id);
    cambiarFilas(
      filas.map((actual, i) =>
        i === indice
          ? { ...actual, celdas: actual.celdas.map((celda, c) => (c === columna ? limpio : celda)) }
          : actual,
      ),
    );
  }

  function agregar() {
    const nuevoId = siguienteId.current++;
    const vacia = encabezados.map(() => "");
    alEditarFila?.(nuevoId);
    const indiceNuevo = filas.length;
    cambiarFilas([...filas, { id: nuevoId, celdas: vacia }]);
    requestAnimationFrame(() => document.getElementById(idCeldaFila(id, indiceNuevo, 0))?.focus());
  }

  function mover(desde: number, hacia: number) {
    cambiarFilas(moverFila(filas, desde, hacia));
  }

  function quitar(indice: number) {
    cambiarFilas(filas.filter((_, i) => i !== indice));
  }

  const rejilla =
    formato === "lista"
      ? "sm:grid-cols-[minmax(0,1fr)_auto]"
      : encabezados[1] === "Siglas"
        ? "sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_auto]"
        : "sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]";

  return (
    <div data-campo={id} className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className={ocultarEtiqueta ? "sr-only" : "font-semibold"}>{etiqueta}</p>
        <span
          className={`ml-auto text-sm tabular-nums ${valorSerializado.length > maximo ? "font-semibold text-alerta" : "text-claro/75"}`}
        >
          {valorSerializado.length}/{maximo}
          <span className="sr-only"> caracteres</span>
        </span>
      </div>

      {visibles.length === 0 ? (
        buscado && vacioFiltrado ? (
          vacioFiltrado
        ) : (
          <p className="rounded-lg border border-dashed border-brillo/40 px-4 py-3 text-sm text-claro/75">
            {buscado ? "Ninguna fila coincide con la búsqueda." : "Todavía no hay filas."}
          </p>
        )
      ) : (
        <div className="space-y-3">
          <div aria-hidden="true" className={`hidden gap-3 px-1 text-sm font-semibold text-claro/80 sm:grid ${rejilla}`}>
            {encabezados.map((nombre) => (
              <span key={nombre}>{nombre}</span>
            ))}
            <span className="w-[8.75rem]" />
          </div>

          {visibles.map(({ fila, indice }) => {
            const nombreFila = descripcionFila(indice, fila.celdas);
            const errorFila = erroresFila?.[indice];
            return (
              <div
                key={fila.id}
                className={`grid items-start gap-3 max-sm:rounded-xl max-sm:border max-sm:border-brillo/30 max-sm:bg-noche/40 max-sm:p-3 ${rejilla}`}
              >
                {encabezados.map((encabezado, colIdx) => {
                  const idControl = idCeldaFila(id, indice, colIdx);
                  const esLargo = esDetalleLargo(encabezado);
                  const valorCelda = fila.celdas[colIdx] ?? "";
                  const invalidoFila = colIdx === 0 && Boolean(errorFila);
                  const invalidoGeneral = indice === 0 && colIdx === 0 && Boolean(error);
                  const invalido = invalidoFila || invalidoGeneral;
                  const descritoPor =
                    [invalidoFila && `${idControl}-error`, invalidoGeneral && `${id}-error`].filter(Boolean).join(" ") ||
                    undefined;
                  return (
                    <div key={encabezado} className="min-w-0">
                      <label htmlFor={idControl} className="mb-1 block text-sm font-semibold text-claro/80 sm:sr-only">
                        {encabezado} <span className="sr-only">({nombreFila})</span>
                      </label>
                      {esLargo ? (
                        <textarea
                          id={idControl}
                          ref={ajustarAltoTextarea}
                          rows={1}
                          value={valorCelda}
                          aria-invalid={invalido || undefined}
                          aria-describedby={descritoPor}
                          className={`${claseEntrada} min-h-11 resize-none overflow-hidden`}
                          onInput={(e) => ajustarAltoTextarea(e.currentTarget)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") e.preventDefault();
                          }}
                          onChange={(e) => {
                            const elemento = e.currentTarget;
                            actualizarCelda(indice, colIdx, elemento.value);
                            requestAnimationFrame(() => ajustarAltoTextarea(elemento));
                          }}
                        />
                      ) : (
                        <input
                          id={idControl}
                          type="text"
                          value={valorCelda}
                          aria-invalid={invalido || undefined}
                          aria-describedby={descritoPor}
                          className={`${claseEntrada} min-h-11`}
                          onChange={(e) => actualizarCelda(indice, colIdx, e.target.value)}
                        />
                      )}
                      {invalidoFila && (
                        <p id={`${idControl}-error`} className="mt-1 text-sm font-semibold text-alerta">
                          {errorFila}
                        </p>
                      )}
                    </div>
                  );
                })}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={Boolean(buscado) || indice === 0}
                    aria-label={`Subir ${nombreFila}`}
                    onClick={() => mover(indice, indice - 1)}
                    className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-brillo/50 text-lg text-claro transition-colors hover:bg-indigo disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span aria-hidden="true">↑</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(buscado) || indice === filas.length - 1}
                    aria-label={`Bajar ${nombreFila}`}
                    onClick={() => mover(indice, indice + 1)}
                    className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-brillo/50 text-lg text-claro transition-colors hover:bg-indigo disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span aria-hidden="true">↓</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Quitar ${nombreFila}`}
                    onClick={() => quitar(indice)}
                    className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-alerta/60 text-lg text-alerta transition-colors hover:bg-alerta hover:text-noche"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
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

      <Notas id={id} ayuda={ayuda} error={error} />
    </div>
  );
}

/** Versión con estado local de filas para los campos de Contenido (se reinicia con `key`). */
export function CampoFilas({
  valor,
  cambiar,
  formato,
  ...resto
}: Omit<PropsEditorFilas, "filas" | "cambiarFilas" | "filtro" | "fijadas" | "erroresFila" | "alEditarFila" | "vacioFiltrado"> & {
  valor: string;
  cambiar: (nuevo: string) => void;
}) {
  const [filas, setFilas] = useState<FilaEditable[]>(() => crearFilasEditables(valor, formato));

  function actualizar(nuevas: FilaEditable[]) {
    setFilas(nuevas);
    cambiar(
      filasATexto(
        nuevas.map((fila) => fila.celdas),
        formato,
      ),
    );
  }

  return <EditorFilas {...resto} formato={formato} filas={filas} cambiarFilas={actualizar} />;
}
