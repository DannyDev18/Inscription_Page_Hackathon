import type { Metadata } from "next";
import Link from "next/link";
import { DatosDePago } from "@/components/Copiar";
import { Marco } from "@/components/Marco";
import { Salir } from "@/components/Salir";
import { Placa } from "@/components/Teclado";
import { claseBoton, Estado, Mensaje } from "@/components/ui";
import { apiServidor, exigirLider, leerEvento } from "@/lib/api/servidor";
import { celular, dinero, fechaHora, nombreSemestre, pares } from "@/lib/formato";
import { Retirar } from "./Retirar";
import { SubirComprobante } from "./SubirComprobante";

export const metadata: Metadata = { title: "Mi equipo" };

export default async function MiEquipo() {
  await exigirLider();
  const api = await apiServidor();
  const [{ data: equipo, response }, { data: avisos }, evento] = await Promise.all([
    api.GET("/api/equipo"),
    api.GET("/api/avisos"),
    leerEvento(),
  ]);

  if (!equipo) {
    return (
      <Marco>
        <h1 className="mb-6 text-3xl font-bold">Mi equipo</h1>
        {response.status === 404 ? (
          <div className="space-y-6">
            <p>Todavía no has inscrito un equipo con este correo.</p>
            {evento?.fase === "inscripcion" && (
              <Link href="/inscripcion" className={claseBoton()}>
                Inscribir a mi equipo
              </Link>
            )}
          </div>
        ) : (
          <Mensaje error>No pudimos cargar tu equipo. Intenta de nuevo en un momento.</Mensaje>
        )}
        <div className="mt-8">
          <Salir destino="/" />
        </div>
      </Marco>
    );
  }

  const explicacion = {
    pendiente: "Falta el comprobante de pago.",
    en_revision: "Finanzas está revisando tu pago.",
    confirmada: "Tu equipo está dentro.",
    rechazada: `No pudimos aprobar tu pago: ${equipo.motivo_rechazo}`,
  }[equipo.estado];
  const fechas = evento?.fechas;
  const externa = Boolean(evento?.textos.entrega_url);
  const enEvento = equipo.estado === "confirmada" && ["evento", "cierre", "terminado"].includes(evento?.fase ?? "");

  return (
    <Marco>
      <div className="space-y-10">
        <div>
          <h1 className="text-3xl font-bold break-words">{equipo.nombre}</h1>
          <p className="mb-5">Código {equipo.codigo}</p>
          <Placa nombre={equipo.nombre} />
        </div>

        <section aria-labelledby="estado" className="space-y-4">
          <h2 id="estado" className="text-xl font-bold">
            Estado de tu inscripción
          </h2>
          <Estado valor={equipo.estado} />
          <p>{explicacion}</p>
          {equipo.puede_subir && (
            <>
              <p>
                Costo: <strong>{fechas ? dinero(fechas.costo_centavos) : ""}</strong>. Puedes subir el comprobante hasta
                el {fechaHora(equipo.plazo_comprobante)}.
              </p>
              {evento?.textos.formas_pago && <DatosDePago datos={pares(evento.textos.formas_pago)} />}
              <SubirComprobante />
            </>
          )}
          {!equipo.puede_subir && ["pendiente", "rechazada"].includes(equipo.estado) && (
            <p>El plazo para subir el comprobante ya cerró.</p>
          )}
          {equipo.estado === "confirmada" && !enEvento && externa && (
            <p>
              <Link href="/equipo/entrega" className={claseBoton()}>
                Preparar la entrega
              </Link>
            </p>
          )}
          {enEvento && (
            <p className="flex flex-wrap gap-3">
              <Link href="/equipo/reto" className={claseBoton()}>
                Ver el reto
              </Link>
              <Link href="/equipo/entrega" className={claseBoton("claro")}>
                Entregar el proyecto
              </Link>
            </p>
          )}
        </section>

        <section aria-labelledby="avisos" className="space-y-4">
          <h2 id="avisos" className="text-xl font-bold">
            Avisos
          </h2>
          {avisos?.length ? (
            avisos.map((aviso) => (
              <article key={aviso.id} className="border-l-4 border-ambar pl-4">
                <h3 className="font-bold">{aviso.titulo}</h3>
                <p className="text-sm">{fechaHora(aviso.publicado_en)}</p>
                <p className="mt-1 break-words whitespace-pre-line">{aviso.cuerpo}</p>
              </article>
            ))
          ) : (
            <p>Todavía no hay avisos.</p>
          )}
        </section>

        {fechas && (
          <section aria-labelledby="cronograma" className="space-y-4">
            <h2 id="cronograma" className="text-xl font-bold">
              Cronograma
            </h2>
            <dl className="divide-y divide-brillo/30">
              {[
                ["Cierran las inscripciones", fechas.inscripcion_cierra],
                ["Empieza el evento", fechas.inicia],
                ["Hora límite de entrega", fechas.entrega_cierra],
                ["Termina el evento", fechas.termina],
              ].map(([nombre, fecha]) => (
                <div key={nombre} className="flex flex-wrap justify-between gap-x-4 py-2">
                  <dt>{nombre}</dt>
                  <dd className="font-semibold">{fechaHora(fecha)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <section aria-labelledby="datos" className="space-y-4">
          <h2 id="datos" className="text-xl font-bold">
            Datos del equipo
          </h2>
          <p>
            {equipo.universidad}, {nombreSemestre(equipo.semestre)}
          </p>
          <ol className="list-decimal pl-5">
            <li>{equipo.lider_nombre} (líder)</li>
            {equipo.integrantes.map((nombre, i) => (
              <li key={i}>{nombre}</li>
            ))}
          </ol>
          <p className="break-all">
            {equipo.lider_correo}, {celular(equipo.lider_celular)}
          </p>
          {equipo.puede_corregir && (
            <Link href="/equipo/editar" className={claseBoton("claro")}>
              Corregir datos
            </Link>
          )}
        </section>

        <div className="flex flex-wrap items-start justify-between gap-6 border-t-2 border-brillo/30 pt-6">
          <Salir destino="/" />
          <Retirar />
        </div>
      </div>
    </Marco>
  );
}
