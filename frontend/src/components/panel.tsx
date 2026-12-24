import Link from "next/link";
import type { ReactNode } from "react";
import { claseBoton } from "./ui";

// Piezas de todas las pantallas del panel: cabecera, tarjetas, tablas, etiquetas y paginación.

/** Título y descripción a la izquierda; el botón principal de la pantalla, a la derecha. */
export function Cabecera({ titulo, descripcion, children }: { titulo: ReactNode; descripcion?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold break-words">{titulo}</h1>
        {descripcion && <p className="mt-1 max-w-prose text-claro/80">{descripcion}</p>}
      </div>
      {children}
    </div>
  );
}

export function Tarjeta({
  titulo,
  descripcion,
  accion,
  children,
}: {
  titulo?: ReactNode;
  descripcion?: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-brillo/40 bg-marino/70 p-5 sm:p-6">
      {(titulo || accion) && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{titulo}</h2>
            {descripcion && <p className="mt-1 max-w-prose text-sm text-claro/80">{descripcion}</p>}
          </div>
          {accion}
        </div>
      )}
      {children}
    </section>
  );
}

/** Lista vacía: qué pasa y qué se puede hacer. */
export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-brillo/40 px-5 py-10 text-center">
      <p className="text-lg font-semibold">{titulo}</p>
      {children && <div className="mt-3 space-y-4 text-claro/80">{children}</div>}
    </div>
  );
}

const TONOS = {
  bien: "border-exito text-exito",
  atencion: "border-ambar text-ambar",
  mal: "border-alerta text-alerta",
  neutro: "border-brillo text-claro",
};

export function Etiqueta({ tono = "neutro", children }: { tono?: keyof typeof TONOS; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-0.5 text-sm font-semibold whitespace-nowrap ${TONOS[tono]}`}>
      {children}
    </span>
  );
}

/**
 * Tabla que en celular y tableta se vuelve una lista de tarjetas. Una columna sin título (las acciones) no muestra rótulo.
 * Los roles van escritos porque el cambio de display les quita el significado a las etiquetas.
 */
export function Tabla({
  nombre,
  columnas,
  filas,
}: {
  nombre: string;
  columnas: string[];
  filas: { id: string; celdas: ReactNode[] }[];
}) {
  return (
    <table role="table" aria-label={nombre} className="w-full text-left max-xl:block">
      <thead role="rowgroup" className="max-xl:sr-only">
        <tr role="row" className="border-b-2 border-brillo/60">
          {columnas.map((columna, i) => (
            <th key={i} role="columnheader" scope="col" className="px-3 py-3 text-sm font-semibold text-claro/80">
              {columna || <span className="sr-only">Acciones</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="max-xl:grid max-xl:gap-3 md:max-xl:grid-cols-2">
        {filas.map(({ id, celdas }) => (
          <tr
            key={id}
            role="row"
            className="border-brillo/30 max-xl:relative max-xl:block max-xl:rounded-2xl max-xl:border max-xl:bg-marino/70 max-xl:p-4 xl:border-b"
          >
            {celdas.map((celda, i) => (
              <td
                key={i}
                role="cell"
                className={`xl:px-3 xl:py-3 ${columnas[i] ? "max-xl:grid max-xl:grid-cols-[5.5rem_minmax(0,1fr)] max-xl:gap-3 max-xl:py-1" : "max-xl:absolute max-xl:top-2 max-xl:right-2 xl:w-14"}`}
              >
                {columnas[i] && (
                  <span aria-hidden="true" className="text-sm text-claro/75 xl:hidden">
                    {columnas[i]}
                  </span>
                )}
                <div className={`min-w-0 break-words ${i === 0 ? "max-xl:pr-10" : ""}`}>{celda}</div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Anterior y siguiente, con la dirección de cada página. */
export function Paginas({
  pagina,
  encontrados,
  porPagina,
  enlace,
}: {
  pagina: number;
  encontrados: number;
  porPagina: number;
  enlace: (pagina: number) => string;
}) {
  const ultima = Math.max(1, Math.ceil(encontrados / porPagina));
  if (ultima === 1) return null;
  return (
    <nav aria-label="Páginas" className="mt-6 flex flex-wrap items-center justify-between gap-4">
      {pagina > 1 ? (
        <Link href={enlace(pagina - 1)} className={claseBoton("claro")}>
          Anterior
        </Link>
      ) : (
        <span />
      )}
      <p>
        Página {pagina} de {ultima}
      </p>
      {pagina < ultima ? (
        <Link href={enlace(pagina + 1)} className={claseBoton("claro")}>
          Siguiente
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

/** Dirección con parámetros, sin los vacíos: así los filtros se pueden compartir. */
export function conParametros(ruta: string, parametros: Record<string, string | number | undefined>) {
  const texto = new URLSearchParams(
    Object.entries(parametros).flatMap(([clave, valor]) => (valor ? [[clave, String(valor)]] : [])),
  ).toString();
  return texto ? `${ruta}?${texto}` : ruta;
}
