"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Boton, claseBoton, Mensaje } from "@/components/ui";
import { Confirmar } from "@/components/Ventanas";
import { api, enviar, type Esquemas } from "@/lib/api/navegador";
import { cuantos } from "@/lib/formato";

export type EstadoEvaluacion = Esquemas["EvaluacionAdmin"];
type Accion = Esquemas["OrdenEvaluacion"]["accion"];
type Entrega = Esquemas["EntregaAdmin"];

const BOTONES: Record<Accion, string> = {
  iniciar: "Enviar a SkillProof",
  reintentar: "Reintentar",
  continuar: "Continuar sin ellas",
  consultar: "Volver a consultar",
};

/** Qué se cuenta y qué se puede hacer ahora. `listas` son las entregas que tienen código guardado. */
export function momento(e: EstadoEvaluacion, listas: number): { texto: string; acciones: Accion[]; trabajando: boolean } {
  const total = e.pendientes + e.enviadas + e.calificadas + e.fallidas;
  const recibidas = e.enviadas + e.calificadas;
  if (e.terminada_en) return { texto: "Análisis terminado.", acciones: ["consultar"], trabajando: false };
  if (e.cerrada_en)
    return {
      texto: `SkillProof está analizando el código. Calificadas ${e.calificadas} de ${total}.`,
      acciones: [],
      trabajando: true,
    };
  if (e.iniciada_en) {
    if (e.pendientes === 0 && e.omitir_fallidas)
      return {
        texto: `Cerrando el envío con ${cuantos(recibidas, "entrega", "entregas")}. Las que fallaron las revisa el jurado.`,
        acciones: [],
        trabajando: true,
      };
    if (e.pendientes === 0 && e.fallidas > 0)
      return {
        texto: `${cuantos(e.fallidas, "entrega no se pudo enviar", "entregas no se pudieron enviar")}.`,
        acciones: recibidas > 0 ? ["reintentar", "continuar"] : ["reintentar"],
        trabajando: false,
      };
    return { texto: `Enviadas ${recibidas} de ${total}.`, acciones: [], trabajando: true };
  }
  if (!e.plazo_cerrado)
    return { texto: "Podrás enviar las entregas a SkillProof cuando pase la hora límite.", acciones: [], trabajando: false };
  if (e.por_congelar > 0)
    return { texto: `Guardando el código de los equipos. Faltan ${e.por_congelar}.`, acciones: [], trabajando: true };
  if (listas === 0) return { texto: "Ninguna entrega tiene código para enviar.", acciones: [], trabajando: false };
  return {
    texto: `${cuantos(listas, "entrega lista", "entregas listas")}. Al enviarlas ya no podrás cambiar la hora límite.`,
    acciones: ["iniciar"],
    trabajando: false,
  };
}

/** `texto` viene de la base, según la señal: "Código parecido al de". */
export const textoAlerta = ({ codigo, texto, puntaje }: Esquemas["AlertaCodigo"]) =>
  `${texto} ${codigo} (${Math.round(puntaje * 100)} %). Revísalo antes de decidir.`;

/** Envío a SkillProof, encima de la lista. Sin la integración activa no aparece. */
export function Evaluacion({ estado, listas }: { estado: EstadoEvaluacion; listas: number }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { texto, acciones, trabajando } = momento(estado, listas);

  useEffect(() => {
    if (!estado.activa || !trabajando) return;
    const reloj = window.setInterval(() => router.refresh(), 30_000);
    return () => window.clearInterval(reloj);
  }, [estado.activa, trabajando, router]);

  if (!estado.activa) return null;

  const pedir = async (accion: Accion) => {
    const fallo = await enviar(api.POST("/api/admin/evaluacion", { body: { accion } }));
    if (!fallo) router.refresh();
    return fallo;
  };

  async function pulsar(accion: Accion) {
    if (accion === "iniciar") return setConfirmando(true);
    setOcupado(true);
    setError((await pedir(accion))?.mensaje ?? null);
    setOcupado(false);
  }

  return (
    <section aria-label="Evaluación del código" className="mb-6 space-y-3 rounded-2xl border border-brillo/40 bg-marino/70 p-5">
      <h2 className="text-lg font-bold">Evaluación del código con SkillProof</h2>
      <div role="status" className="space-y-3">
        <p>{texto}</p>
        {estado.ultimo_error && !estado.terminada_en && (
          <p className="text-sm text-alerta">
            Último aviso de SkillProof: {estado.ultimo_error}.{trabajando && " Se vuelve a intentar cada minuto."}
          </p>
        )}
      </div>
      {estado.sin_codigo.length > 0 && (
        <p className="text-sm">Sin código guardado: {estado.sin_codigo.join(", ")}. El jurado debe revisarlos a mano.</p>
      )}
      {error && <Mensaje error>{error}</Mensaje>}
      {(acciones.length > 0 || estado.enlace) && (
        <div className="flex flex-wrap gap-3">
          {acciones.map((accion, i) => (
            <Boton key={accion} tono={i === 0 ? undefined : "claro"} disabled={ocupado} onClick={() => void pulsar(accion)}>
              {BOTONES[accion]}
            </Boton>
          ))}
          {estado.enlace && (
            <a href={estado.enlace} target="_blank" rel="noopener noreferrer" className={claseBoton("claro")}>
              Ver comparación de código
            </a>
          )}
        </div>
      )}
      <Confirmar
        titulo="Enviar a SkillProof"
        abierto={confirmando}
        cerrar={() => setConfirmando(false)}
        accion={BOTONES.iniciar}
        hacer={() => pedir("iniciar")}
      >
        <p>{texto}</p>
        <p className="text-sm text-claro/80">Se envían el código HS, el repositorio y la versión entregada. No van nombres, correos ni celulares.</p>
      </Confirmar>
    </section>
  );
}

/** Lo que se sabe del código de una entrega: versión guardada, nota sugerida y parecidos. */
export function CodigoEntregado({ entrega }: { entrega: Entrega }) {
  const { commit_sha: commit, commit_error: fallo, evaluacion_total: total, criterios, alertas } = entrega;
  if (!commit && !fallo && !entrega.evaluacion_estado) return null;
  return (
    <section className="space-y-3 rounded-lg border border-brillo/40 bg-marino/50 p-4">
      <h3 className="text-sm font-semibold text-claro/75">Código entregado</h3>
      {commit && (
        <p>
          Versión guardada:{" "}
          <a
            href={`${entrega.repositorio_url.replace(/(\.git)?\/?$/, "")}/commit/${commit}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono underline underline-offset-4"
          >
            {commit.slice(0, 7)}
          </a>
        </p>
      )}
      {fallo && <p className="text-sm text-alerta">{fallo}</p>}
      {entrega.evaluacion_estado === "error" && (
        <p className="text-sm text-alerta">SkillProof no la evaluó{entrega.evaluacion_error ? `: ${entrega.evaluacion_error}` : ""}.</p>
      )}
      {typeof total === "number" && (
        <p className="font-semibold">
          Nota sugerida por IA: {total.toLocaleString("es-EC")} de 100. La decisión es del jurado.
        </p>
      )}
      {criterios.length > 0 && (
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">Ver el detalle por criterio</summary>
          <dl className="mt-2 space-y-3">
            {criterios.map(({ nombre, peso, nota, motivo }, i) => (
              <div key={i}>
                <dt className="font-semibold">
                  {nombre} ({peso.toLocaleString("es-EC")} %): {nota === null ? "sin nota" : `${nota} de 10`}
                </dt>
                <dd className="text-sm whitespace-pre-line">{motivo}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      {alertas.map((alerta, i) => (
        <p key={i} className="text-sm text-ambar">
          {textoAlerta(alerta)}
        </p>
      ))}
    </section>
  );
}
