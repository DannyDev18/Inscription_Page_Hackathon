import Link from "next/link";
import { notFound } from "next/navigation";
import { Cabecera, Etiqueta, Tarjeta } from "@/components/panel";
import { Estado, Mensaje } from "@/components/ui";
import { nombreAccion } from "@/lib/acciones";
import type { Esquemas } from "@/lib/api/navegador";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { celular, cuantos, fechaCorta, fechaHora, nombreSemestre, peso, soloFecha } from "@/lib/formato";
import { Revision } from "./Revision";

const ESTADO_COMPROBANTE = {
  en_revision: { nombre: "En revisión", tono: "atencion" },
  aprobado: { nombre: "Aprobado", tono: "bien" },
  rechazado: { nombre: "Rechazado", tono: "mal" },
} as const;

const PLANTILLAS: Record<string, string> = {
  recibida: "Inscripción recibida",
  confirmada: "Inscripción confirmada",
  rechazada: "Pago rechazado",
  recordatorio: "Recordatorio de pago",
  recordatorio_entrega: "Recordatorio de entrega",
  reto: "Reto disponible",
  aviso: "Aviso",
  codigo: "Código de ingreso",
};

const nombrePlantilla = (plantilla: string) => PLANTILLAS[plantilla] ?? plantilla;

function DatosComprobante({ comprobante }: { comprobante: Esquemas["ComprobanteAdmin"] }) {
  const estado = ESTADO_COMPROBANTE[comprobante.estado];
  return (
    <div className="space-y-3">
      {comprobante.repetido_en.length > 0 && (
        <Mensaje error>Este mismo archivo lo subió también: {comprobante.repetido_en.join(", ")}.</Mensaje>
      )}
      {comprobante.numero_repetido_en.length > 0 && (
        <Mensaje error>
          Otro equipo declaró este mismo número: {comprobante.numero_repetido_en.join(", ")}.
        </Mensaje>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Etiqueta tono={estado.tono}>{estado.nombre}</Etiqueta>
        <span className="text-sm text-claro/80">
          Subido el {fechaHora(comprobante.subido_en)} · {peso(comprobante.tamano_bytes)}
        </span>
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-claro/75">Número</dt>
          <dd className="font-mono font-semibold break-all">{comprobante.numero ?? "Sin número"}</dd>
        </div>
        <div>
          <dt className="text-claro/75">Fecha de pago</dt>
          <dd className="font-semibold">
            {comprobante.fecha_pago ? soloFecha(comprobante.fecha_pago) : "Sin fecha"}
          </dd>
        </div>
      </dl>
      {comprobante.motivo_rechazo && (
        <p className="text-sm">
          <span className="font-semibold">Motivo:</span> {comprobante.motivo_rechazo}
        </p>
      )}
      {(comprobante.revisado_por || comprobante.revisado_en) && (
        <p className="text-sm text-claro/75">
          Revisado
          {comprobante.revisado_por ? ` por ${comprobante.revisado_por}` : ""}
          {comprobante.revisado_en ? ` el ${fechaCorta(comprobante.revisado_en)}` : ""}
        </p>
      )}
    </div>
  );
}

export default async function EquipoDetalle({ params }: { params: Promise<{ id: string }> }) {
  const sesion = await exigirOrganizador("ver_equipos");
  const { id } = await params;

  const cliente = await apiServidor();
  const [{ data: equipo, response }, colaRes] = await Promise.all([
    cliente.GET("/api/admin/equipos/{equipo_id}", {
      params: { path: { equipo_id: id } },
    }),
    sesion.permisos.includes("revisar_pagos")
      ? cliente.GET("/api/admin/equipos", {
          params: { query: { estado: "en_revision", orden: "prioridad" } },
        })
      : Promise.resolve({ data: undefined }),
  ]);

  // 422: lo que viene en la dirección ni siquiera es un identificador
  if (response.status === 404 || response.status === 422) notFound();

  if (!equipo) {
    return (
      <>
        <Link href="/admin/equipos" className="mb-2 inline-flex min-h-11 items-center underline underline-offset-4">
          ← Equipos
        </Link>
        <Cabecera titulo="Equipo" />
        <Mensaje error>No pudimos cargar los datos del equipo. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }

  const comprobantes = [...equipo.comprobantes].sort(
    (a, b) => Date.parse(b.subido_en) - Date.parse(a.subido_en),
  );
  const [ultimo, ...anteriores] = comprobantes;
  const siguienteId = colaRes.data?.equipos.find((item) => item.id !== equipo.id)?.id ?? null;
  const telefonoHref = `tel:${equipo.lider_celular.replace(/\s+/g, "")}`;
  const usaTarjetaRevision =
    sesion.permisos.includes("ver_comprobantes") || sesion.permisos.includes("revisar_pagos");

  const tarjetaAnteriores =
    anteriores.length > 0 ? (
      <Tarjeta titulo="Comprobantes anteriores">
        <ol className="divide-y divide-brillo/30">
          {anteriores.map((comprobante) => (
            <li key={comprobante.id} className="py-4 first:pt-0 last:pb-0">
              <DatosComprobante comprobante={comprobante} />
            </li>
          ))}
        </ol>
      </Tarjeta>
    ) : null;

  return (
    <>
      <Link href="/admin/equipos" className="mb-2 inline-flex min-h-11 items-center underline underline-offset-4">
        ← Equipos
      </Link>
      <Cabecera
        titulo={equipo.nombre}
        descripcion={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono font-semibold text-claro">{equipo.codigo}</span>
            <span>Inscrito el {fechaHora(equipo.creado_en)}</span>
          </span>
        }
      >
        <Estado valor={equipo.estado} />
      </Cabecera>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-6">
          {!usaTarjetaRevision && (
            <Tarjeta titulo="Comprobantes">
              {comprobantes.length === 0 ? (
                <p className="text-claro/80">Todavía no han subido comprobantes.</p>
              ) : (
                <ol className="divide-y divide-brillo/30">
                  {comprobantes.map((comprobante) => (
                    <li key={comprobante.id} className="py-4 first:pt-0 last:pb-0">
                      <DatosComprobante comprobante={comprobante} />
                    </li>
                  ))}
                </ol>
              )}
            </Tarjeta>
          )}

          <Revision
            key={equipo.id}
            equipo={equipo}
            permisos={sesion.permisos}
            siguienteId={siguienteId}
            detalleUltimo={ultimo ? <DatosComprobante comprobante={ultimo} /> : null}
            anteriores={usaTarjetaRevision ? tarjetaAnteriores : null}
          />
        </div>

        <div className="min-w-0 space-y-6">
          <Tarjeta titulo="Datos del equipo">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-semibold text-claro/75">Código</dt>
                <dd className="font-mono font-semibold">{equipo.codigo}</dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-claro/75">Estado</dt>
                <dd>
                  <Estado valor={equipo.estado} />
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-semibold text-claro/75">Universidad</dt>
                <dd className="break-words">{equipo.universidad}</dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-claro/75">Semestre</dt>
                <dd>{nombreSemestre(equipo.semestre)}</dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-claro/75">Aceptó los textos</dt>
                <dd>
                  {equipo.aceptacion ? (
                    <>
                      <span className="block font-semibold">Versión {equipo.aceptacion.version}</span>
                      <time dateTime={equipo.aceptacion.aceptado_en} className="text-sm text-claro/75">
                        {fechaHora(equipo.aceptacion.aceptado_en)}
                      </time>
                    </>
                  ) : (
                    "Sin registro"
                  )}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-semibold text-claro/75">Líder</dt>
                <dd>
                  <div className="font-semibold">{equipo.lider_nombre}</div>
                  <div>
                    <a
                      href={`mailto:${equipo.lider_correo}`}
                      className="inline-flex min-h-11 items-center break-all underline underline-offset-4 hover:text-ambar"
                    >
                      {equipo.lider_correo}
                    </a>
                  </div>
                  <div>
                    <a
                      href={telefonoHref}
                      className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ambar"
                    >
                      {celular(equipo.lider_celular)}
                    </a>
                  </div>
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-semibold text-claro/75">Integrantes</dt>
                <dd>
                  <ol className="list-decimal space-y-1 pl-5">
                    <li>{equipo.lider_nombre} (líder)</li>
                    {equipo.integrantes.map((integrante, indice) => (
                      <li key={`${indice}-${integrante}`}>{integrante}</li>
                    ))}
                  </ol>
                </dd>
              </div>
            </dl>
          </Tarjeta>

          <Tarjeta titulo="Historial">
            {equipo.historial.length === 0 ? (
              <p className="text-claro/80">No hay movimientos registrados.</p>
            ) : (
              <ul className="divide-y divide-brillo/30">
                {equipo.historial.map((movimiento, indice) => (
                  <li
                    key={`${movimiento.creado_en}-${movimiento.accion}-${indice}`}
                    className="py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <p className="min-w-0 break-words">
                        <strong>{movimiento.quien ?? "El líder"}</strong> {nombreAccion(movimiento.accion)}
                      </p>
                      <time
                        dateTime={movimiento.creado_en}
                        className="font-mono text-sm whitespace-nowrap text-claro/75"
                      >
                        {fechaCorta(movimiento.creado_en)}
                      </time>
                    </div>
                    {movimiento.motivo && (
                      <p className="mt-1 text-sm text-claro/80">Motivo: {movimiento.motivo}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>

          <Tarjeta titulo="Correos">
            {equipo.correos.length === 0 ? (
              <p className="text-claro/80">No hay correos registrados.</p>
            ) : (
              <ul className="divide-y divide-brillo/30">
                {equipo.correos.map((correo, indice) => (
                  <li
                    key={`${correo.plantilla}-${correo.proximo_intento}-${indice}`}
                    className="py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <span className="font-semibold">{nombrePlantilla(correo.plantilla)}</span>
                      <span className="text-sm text-claro/80">
                        {correo.enviado_en
                          ? `Enviado ${fechaCorta(correo.enviado_en)}`
                          : `Sin enviar, ${cuantos(correo.intentos, "intento", "intentos")}`}
                      </span>
                    </div>
                    {correo.ultimo_error && (
                      <p className="mt-1 text-sm break-words text-alerta">Último error: {correo.ultimo_error}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </div>
      </div>
    </>
  );
}
