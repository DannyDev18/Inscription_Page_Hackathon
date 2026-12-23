"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ElegirArchivo } from "@/components/ElegirArchivo";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { type ErrorApi, type Esquemas, subir } from "@/lib/api/navegador";
import { validarArchivo } from "@/lib/validar";

/** Cuenta con la hora del servidor: el reloj del navegador solo mide cuánto ha pasado desde que cargó. */
function Restante({ limite, ahora }: { limite: string; ahora: string }) {
  const [segundos, setSegundos] = useState(() => Math.floor((Date.parse(limite) - Date.parse(ahora)) / 1000));
  useEffect(() => {
    const total = Math.floor((Date.parse(limite) - Date.parse(ahora)) / 1000);
    const inicio = performance.now();
    const reloj = setInterval(() => setSegundos(total - Math.floor((performance.now() - inicio) / 1000)), 1000);
    return () => clearInterval(reloj);
  }, [limite, ahora]);
  if (segundos <= 0) return <strong>El tiempo terminó.</strong>;
  const [h, m, s] = [Math.floor(segundos / 3600), Math.floor((segundos % 3600) / 60), segundos % 60];
  return (
    <strong className="text-2xl tabular-nums" role="timer">
      {h} h {String(m).padStart(2, "0")} min {String(s).padStart(2, "0")} s
    </strong>
  );
}

export function Entregar({
  limite,
  ahora,
  ultima,
}: {
  limite: string;
  ahora: string;
  ultima: Esquemas["Entrega"] | null;
}) {
  const router = useRouter();
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [avance, setAvance] = useState<number | null>(null);
  const [listo, setListo] = useState(false);
  const de = (campo: string) => (error?.campo === campo ? error.mensaje : null);

  async function entregar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = new FormData(evento.currentTarget);
    if (archivo) formulario.append("presentacion", archivo);
    setListo(false);
    setAvance(0);
    const fallo = await subir("/api/equipo/entregas", formulario, setAvance);
    setAvance(null);
    setError(fallo);
    if (fallo) return;
    setListo(true);
    setArchivo(null);
    router.refresh();
  }

  return (
    <form onSubmit={entregar} noValidate className="space-y-5">
      <h2 className="text-xl font-bold">{ultima ? "Enviar una versión nueva" : "Entregar"}</h2>
      <p>
        Tiempo restante: <Restante limite={limite} ahora={ahora} />
      </p>
      <p>Puedes reenviar las veces que quieras hasta la hora límite. Vale la última.</p>
      <Campo id="repositorio_url" etiqueta="Repositorio" error={de("repositorio_url")}>
        {(p) => (
          <input
            {...p}
            name="repositorio_url"
            type="url"
            placeholder="https://"
            defaultValue={ultima?.repositorio_url}
          />
        )}
      </Campo>
      <Campo id="proyecto_url" etiqueta="Enlace al proyecto (opcional)" error={de("proyecto_url")}>
        {(p) => (
          <input {...p} name="proyecto_url" type="url" placeholder="https://" defaultValue={ultima?.proyecto_url ?? ""} />
        )}
      </Campo>
      <fieldset className="space-y-5 border-2 border-brillo/30 p-4">
        <legend className="px-2 font-semibold">Presentación: un PDF o un enlace</legend>
        <ElegirArchivo
          id="presentacion"
          etiqueta="PDF"
          ayuda="Hasta 10 MB."
          acepta="application/pdf"
          archivo={archivo}
          error={de("presentacion")}
          elegir={(nuevo) => {
            setArchivo(nuevo);
            const mensaje = nuevo && validarArchivo(nuevo, 10, ["application/pdf"]);
            setError(mensaje ? { codigo: "archivo", mensaje, campo: "presentacion" } : null);
          }}
        />
        <Campo id="presentacion_url" etiqueta="Enlace" error={de("presentacion_url")}>
          {(p) => <input {...p} name="presentacion_url" type="url" placeholder="https://" />}
        </Campo>
      </fieldset>
      {error && <Mensaje error>{error.mensaje}</Mensaje>}
      {listo && <Mensaje>Recibimos tu entrega.</Mensaje>}
      <Boton type="submit" disabled={avance !== null}>
        {avance === null ? "Entregar" : `Enviando: ${avance} %`}
      </Boton>
    </form>
  );
}
