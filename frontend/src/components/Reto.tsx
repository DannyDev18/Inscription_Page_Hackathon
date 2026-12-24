import type { Esquemas } from "@/lib/api/navegador";
import { peso } from "@/lib/formato";
import { TextoConFormato } from "./TextoConFormato";

/** El reto como lo ve un equipo. El panel lo usa igual para la vista previa. */
export function Reto({ cuerpo, archivos, enlaces, descargas }: Pick<Esquemas["RetoPublico"], "cuerpo" | "archivos" | "enlaces"> & { descargas: string }) {
  return (
    <div className="space-y-6">
      <TextoConFormato texto={cuerpo} />
      {archivos.length + enlaces.length > 0 && (
        <section aria-label="Material del reto" className="space-y-3 border-t border-brillo/40 pt-5">
          <h2 className="text-xl font-bold">Material</h2>
          <ul className="space-y-2">
            {archivos.map(({ id, nombre, tamano_bytes }) => (
              <li key={id}>
                <a href={`${descargas}/${id}`} download className="inline-flex min-h-11 flex-wrap items-center gap-x-2 underline underline-offset-4">
                  <span className="break-all">{nombre}</span>
                  <span className="text-sm">({peso(tamano_bytes)})</span>
                </a>
              </li>
            ))}
            {enlaces.map(({ nombre, url }, i) => (
              <li key={i}>
                <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center break-words underline underline-offset-4">
                  {nombre}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
