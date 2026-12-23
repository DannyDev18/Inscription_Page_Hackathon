"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { api, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { aCampoFecha, deCampoFecha } from "@/lib/formato";

type DatosEvento = Esquemas["DatosEvento"];
type Parametro = Esquemas["Parametro"];

const CAMPOS_EVENTO = new Set([
  "inscripcion_abre",
  "inscripcion_cierra",
  "inicia",
  "entrega_cierra",
  "termina",
  "costo_centavos",
  "min_integrantes",
  "max_integrantes",
]);

function FormularioEvento({ evento }: { evento: DatosEvento | null }) {
  const router = useRouter();
  const [inscripcionAbre, setInscripcionAbre] = useState(
    evento ? aCampoFecha(evento.inscripcion_abre) : "",
  );
  const [inscripcionCierra, setInscripcionCierra] = useState(
    evento ? aCampoFecha(evento.inscripcion_cierra) : "",
  );
  const [inicia, setInicia] = useState(evento ? aCampoFecha(evento.inicia) : "");
  const [entregaCierra, setEntregaCierra] = useState(
    evento ? aCampoFecha(evento.entrega_cierra) : "",
  );
  const [termina, setTermina] = useState(evento ? aCampoFecha(evento.termina) : "");
  const [costo, setCosto] = useState(evento ? (evento.costo_centavos / 100).toFixed(2) : "");
  const [minIntegrantes, setMinIntegrantes] = useState(
    evento ? String(evento.min_integrantes) : "",
  );
  const [maxIntegrantes, setMaxIntegrantes] = useState(
    evento ? String(evento.max_integrantes) : "",
  );
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const costoNumero = Number(costo);
    if (costo.trim() === "" || Number.isNaN(costoNumero) || costoNumero < 0) {
      setError({
        codigo: "valor_invalido",
        campo: "costo_centavos",
        mensaje: "Ingresa un costo válido en dólares.",
      });
      return;
    }

    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(
      api.PATCH("/api/admin/evento", {
        body: {
          inscripcion_abre: deCampoFecha(inscripcionAbre),
          inscripcion_cierra: deCampoFecha(inscripcionCierra),
          inicia: deCampoFecha(inicia),
          entrega_cierra: deCampoFecha(entregaCierra),
          termina: deCampoFecha(termina),
          costo_centavos: Math.round(costoNumero * 100),
          min_integrantes: Number(minIntegrantes),
          max_integrantes: Number(maxIntegrantes),
        },
      }),
    );
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setExito("Fechas y costo guardados.");
    router.refresh();
  }

  const errorGeneral = error && (!error.campo || !CAMPOS_EVENTO.has(error.campo)) ? error.mensaje : null;

  return (
    <section className="space-y-4 border-b-2 border-brillo/30 pb-8">
      <h2 className="text-2xl font-bold">Fechas y costo</h2>

      {!evento && (
        <Mensaje>Todavía no hay fechas. Al guardarlas se publican en la página.</Mensaje>
      )}

      <form onSubmit={(e) => void guardar(e)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            id="evento-abre"
            etiqueta="Apertura de inscripciones (hora de Ecuador)"
            error={error?.campo === "inscripcion_abre" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="datetime-local"
                required
                value={inscripcionAbre}
                onChange={(e) => setInscripcionAbre(e.target.value)}
              />
            )}
          </Campo>

          <Campo
            id="evento-cierra"
            etiqueta="Cierre de inscripciones (hora de Ecuador)"
            error={error?.campo === "inscripcion_cierra" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="datetime-local"
                required
                value={inscripcionCierra}
                onChange={(e) => setInscripcionCierra(e.target.value)}
              />
            )}
          </Campo>

          <Campo
            id="evento-inicia"
            etiqueta="Inicio del evento (hora de Ecuador)"
            error={error?.campo === "inicia" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="datetime-local"
                required
                value={inicia}
                onChange={(e) => setInicia(e.target.value)}
              />
            )}
          </Campo>

          <Campo
            id="evento-entrega-cierra"
            etiqueta="Cierre de entregas (hora de Ecuador)"
            error={error?.campo === "entrega_cierra" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="datetime-local"
                required
                value={entregaCierra}
                onChange={(e) => setEntregaCierra(e.target.value)}
              />
            )}
          </Campo>

          <Campo
            id="evento-termina"
            etiqueta="Fin del evento (hora de Ecuador)"
            error={error?.campo === "termina" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="datetime-local"
                required
                value={termina}
                onChange={(e) => setTermina(e.target.value)}
              />
            )}
          </Campo>

          <Campo
            id="evento-costo"
            etiqueta="Costo de inscripción (USD)"
            ayuda="En dólares, con hasta dos decimales."
            error={error?.campo === "costo_centavos" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="number"
                step="0.01"
                min="0"
                required
                value={costo}
                onChange={(e) => setCosto(e.target.value)}
              />
            )}
          </Campo>

          <Campo
            id="evento-min"
            etiqueta="Mínimo de integrantes por equipo"
            error={error?.campo === "min_integrantes" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="number"
                min={1}
                max={5}
                step={1}
                required
                value={minIntegrantes}
                onChange={(e) => setMinIntegrantes(e.target.value)}
              />
            )}
          </Campo>

          <Campo
            id="evento-max"
            etiqueta="Máximo de integrantes por equipo"
            error={error?.campo === "max_integrantes" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="number"
                min={1}
                max={5}
                step={1}
                required
                value={maxIntegrantes}
                onChange={(e) => setMaxIntegrantes(e.target.value)}
              />
            )}
          </Campo>
        </div>

        {errorGeneral && <Mensaje error>{errorGeneral}</Mensaje>}
        {exito && <Mensaje>{exito}</Mensaje>}

        <Boton type="submit" disabled={enviando}>
          Guardar fechas y costo
        </Boton>
      </form>
    </section>
  );
}

function FilaParametro({ parametro }: { parametro: Parametro }) {
  const router = useRouter();
  const [valor, setValor] = useState(String(parametro.valor));
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  async function guardar() {
    const numero = Number(valor);
    if (valor.trim() === "" || Number.isNaN(numero)) {
      setError({ codigo: "valor_invalido", campo: "valor", mensaje: "Ingresa un número válido." });
      return;
    }
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(
      api.PUT("/api/admin/parametros/{clave}", {
        params: { path: { clave: parametro.clave } },
        body: { valor: numero },
      }),
    );
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setExito("Guardado.");
    router.refresh();
  }

  return (
    <tr className="border-b border-brillo/30 align-top">
      <td className="py-3 pr-4">
        <p className="font-semibold">{parametro.descripcion}</p>
        <p className="text-sm text-claro/75">
          Entre {parametro.minimo} y {parametro.maximo}
        </p>
      </td>
      <td className="w-40 py-3 pr-4">
        <Campo
          id={`param-${parametro.clave}`}
          etiqueta={<span className="sr-only">{parametro.descripcion}</span>}
          error={error?.mensaje ?? null}
        >
          {(props) => (
            <input
              {...props}
              type="number"
              min={parametro.minimo}
              max={parametro.maximo}
              step={1}
              required
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
          )}
        </Campo>
      </td>
      <td className="py-3">
        <div className="flex flex-col items-start gap-2">
          <Boton disabled={enviando} onClick={() => void guardar()}>
            Guardar
          </Boton>
          {exito && (
            <span role="status" className="text-sm font-semibold text-claro">
              {exito}
            </span>
          )}
        </div>
      </td>
    </tr>
  );
}

export function PanelAjustes({
  evento,
  parametros,
}: {
  evento: DatosEvento | null;
  parametros: Parametro[];
}) {
  return (
    <div className="space-y-10">
      <FormularioEvento evento={evento} />

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">Parámetros</h2>
        {parametros.length === 0 ? (
          <p className="text-claro/75">No hay parámetros configurables.</p>
        ) : (
          <div
            className="overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Tabla de parámetros"
          >
            <table className="w-full min-w-[34rem] border-collapse text-left">
              <thead>
                <tr className="border-b-2 border-brillo/30">
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Descripción
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Valor
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    Acción
                  </th>
                </tr>
              </thead>
              <tbody>
                {parametros.map((parametro) => (
                  <FilaParametro key={parametro.clave} parametro={parametro} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
