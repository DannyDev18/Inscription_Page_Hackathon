"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Tarjeta } from "@/components/panel";
import { Boton, claseEntrada, descrito, Mensaje, Notas } from "@/components/ui";
import { SinGuardar } from "@/components/Ventanas";
import { api, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { enfocar } from "@/lib/errores";

/** Un grupo de límites con un solo botón, activo cuando hay algo que guardar. */
export function GrupoDeLimites({ grupo, parametros }: { grupo: string; parametros: Esquemas["Parametro"][] }) {
  const router = useRouter();
  const [cambios, setCambios] = useState<Record<string, string>>({});
  const [error, setError] = useState<ErrorApi | null>(null);
  const [listo, setListo] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const distintos = parametros.filter(({ clave, valor }) => clave in cambios && cambios[clave] !== String(valor));
  const invalido = ({ clave, minimo, maximo }: Esquemas["Parametro"]) => {
    const texto = cambios[clave];
    if (texto === undefined || (/^\d+$/.test(texto) && Number(texto) >= minimo && Number(texto) <= maximo)) return null;
    return `Escribe un número entre ${minimo} y ${maximo}.`;
  };

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    const malo = distintos.find(invalido);
    if (malo) return enfocar(malo.clave);
    setOcupado(true);
    const valores = Object.fromEntries(distintos.map(({ clave }) => [clave, Number(cambios[clave])]));
    const fallo = await enviar(api.PUT("/api/admin/parametros", { body: { valores } }));
    setOcupado(false);
    setError(fallo);
    setListo(!fallo);
    if (!fallo) router.refresh();
  }

  return (
    <Tarjeta titulo={grupo}>
      <SinGuardar hay={distintos.length > 0} />
      <form onSubmit={guardar} noValidate>
        <div className="divide-y divide-brillo/30">
          {parametros.map((p) => {
            const { clave, valor, minimo, maximo, descripcion, unidad } = p;
            const ayuda = `Entre ${minimo} y ${maximo}`;
            const malo = invalido(p) ?? (error?.campo === clave ? error.mensaje : null);
            return (
              <div key={clave} className="grid items-center gap-x-6 gap-y-2 py-4 first:pt-0 sm:grid-cols-[minmax(0,1fr)_14rem]">
                <div>
                  <label htmlFor={clave} className="font-semibold">
                    {descripcion}
                  </label>
                  <Notas id={clave} ayuda={ayuda} error={malo} />
                </div>
                <div className="flex items-center gap-3">
                  <input
                    id={clave}
                    inputMode="numeric"
                    maxLength={7}
                    value={cambios[clave] ?? valor}
                    aria-invalid={malo ? true : undefined}
                    aria-describedby={`${descrito(clave, ayuda, malo)} ${clave}-unidad`}
                    className={`${claseEntrada} w-24! tabular-nums`}
                    onChange={(e) => {
                      setCambios({ ...cambios, [clave]: e.target.value.trim() });
                      setError(null);
                      setListo(false);
                    }}
                  />
                  <span id={`${clave}-unidad`}>{unidad}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-4">
          {error && !(error.campo && error.campo in cambios) && <Mensaje error>{error.mensaje}</Mensaje>}
          {listo && distintos.length === 0 && (
            <p role="status" className="font-semibold">
              Cambios guardados.
            </p>
          )}
          <Boton type="submit" disabled={distintos.length === 0 || ocupado}>
            {ocupado ? "Guardando…" : "Guardar cambios"}
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}
