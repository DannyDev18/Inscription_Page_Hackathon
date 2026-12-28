"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Tarjeta } from "@/components/panel";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { SinGuardar } from "@/components/Ventanas";
import { api, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { enfocar } from "@/lib/errores";

type Ajuste = Esquemas["AjusteIntegracion"];

/** Un grupo de ajustes de un servicio externo. Nombres, ayudas y valores vienen de la base; las reglas, del backend. */
export function AjustesDeConexion({ grupo, ajustes }: { grupo: string; ajustes: Ajuste[] }) {
  const router = useRouter();
  const [cambios, setCambios] = useState<Record<string, string>>({});
  const [error, setError] = useState<ErrorApi | null>(null);
  const [listo, setListo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [refrescando, refrescar] = useTransition();
  const ocupado = enviando || refrescando;
  const distintos = ajustes.filter(({ clave, valor }) => clave in cambios && cambios[clave].trim() !== valor);

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    const valores = Object.fromEntries(distintos.map(({ clave }) => [clave, cambios[clave]]));
    const fallo = await enviar(api.PUT("/api/admin/integracion", { body: { valores } }));
    setEnviando(false);
    setError(fallo);
    if (fallo) return fallo.campo && enfocar(fallo.campo);
    // El servidor puede haberlos limpiado. Se cambian a la vez que llegan los guardados, sin volver a los de antes
    refrescar(() => {
      router.refresh();
      setCambios({});
      setListo(true);
    });
  }

  return (
    <Tarjeta titulo={grupo}>
      <SinGuardar hay={distintos.length > 0} />
      <form onSubmit={guardar} noValidate className="space-y-5">
        {ajustes.map(({ clave, valor, formato, etiqueta, ayuda, maximo }) => {
          const texto = cambios[clave] ?? valor;
          const cambiar = (nuevo: string) => {
            setCambios({ ...cambios, [clave]: nuevo });
            setError(null);
            setListo(false);
          };
          return (
            <Campo key={clave} id={clave} etiqueta={etiqueta} ayuda={ayuda} error={error?.campo === clave ? error.mensaje : null}>
              {({ className, ...props }) =>
                formato === "direccion" || formato === "ruta" ? (
                  <input
                    {...props}
                    value={texto}
                    maxLength={maximo}
                    inputMode={formato === "direccion" ? "url" : undefined}
                    autoCapitalize="none"
                    spellCheck={false}
                    className={className}
                    onChange={(e) => cambiar(e.target.value)}
                  />
                ) : (
                  <textarea
                    {...props}
                    value={texto}
                    maxLength={maximo}
                    rows={formato === "lista" ? 2 : texto.split("\n").length + 1}
                    autoCapitalize="none"
                    spellCheck={false}
                    className={className}
                    onChange={(e) => cambiar(e.target.value)}
                  />
                )
              }
            </Campo>
          );
        })}
        <div className="flex flex-wrap items-center justify-end gap-4">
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
