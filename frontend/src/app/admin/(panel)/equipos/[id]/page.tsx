import Link from "next/link";
import { notFound } from "next/navigation";
import { Estado, Mensaje } from "@/components/ui";
import type { Esquemas } from "@/lib/api/navegador";
import { apiServidor, exigirOrganizador, leerEvento } from "@/lib/api/servidor";
import { fechaCorta, fechaHora, lineas, peso } from "@/lib/formato";
import { Revision } from "./Revision";

const ESTADO_COMPROBANTE: Record<Esquemas["ComprobanteAdmin"]["estado"], string> = {
  en_revision: "En revisión",
  aprobado: "Aprobado",
  rechazado: "Rechazado",
};

const ACCIONES: Record<string, string> = {
  inscribir_equipo: "Inscribió el equipo",
  corregir_equipo: "Corrigió los datos del equipo",
  subir_comprobante: "Subió un comprobante",
  ver_comprobante: "Vio el comprobante",
  aprobar_pago: "Aprobó el pago",
  rechazar_pago: "Rechazó el pago",
  reabrir_inscripcion: "Volvió la inscripción a revisión",
  cambiar_correo_lider: "Cambió el correo del líder",
  entregar_proyecto: "Entregó el proyecto",
};

const PLANTILLAS: Record<string, string> = {
  recibida: "Inscripción recibida",
  confirmada: "Inscripción confirmada",
  rechazada: "Pago rechazado",
  recordatorio: "Recordatorio de pago",
  reto: "Reto disponible",
  aviso: "Aviso",
};

const nombreAccion = (accion: string) => ACCIONES[accion] ?? accion.replaceAll("_", " ");
const nombrePlantilla = (plantilla: string) => PLANTILLAS[plantilla] ?? plantilla;

export default async function EquipoDetalle({ params }: { params: Promise<{ id: string }> }) {
  const sesion = await exigirOrganizador("ver_equipos");
  const { id } = await params;

  const cliente = await apiServidor();
  const [{ data: equipo, response }, colaRes, evento] = await Promise.all([
    cliente.GET("/api/admin/equipos/{equipo_id}", {
      params: { path: { equipo_id: id } },
    }),
    sesion.permisos.includes("revisar_pagos")
      ? cliente.GET("/api/admin/equipos", { params: { query: { estado: "en_revision" } } })
      : Promise.resolve({ data: undefined }),
    leerEvento(),
  ]);

  if (response.status === 404) notFound();

  if (!equipo) {
    return (
      <div className="space-y-6">
        <Link href="/admin/equipos" className="inline-block underline hover:text-ambar">
          Volver a equipos
        </Link>
        <h1 className="text-3xl font-bold">Equipo</h1>
        <Mensaje error>No pudimos cargar los datos del equipo.</Mensaje>
      </div>
    );
  }

  const comprobantes = [...equipo.comprobantes].sort(
    (a, b) => Date.parse(b.subido_en) - Date.parse(a.subido_en),
  );
  const siguienteId = colaRes.data?.equipos.find((item) => item.id !== equipo.id)?.id ?? null;
  const telefonoHref = `tel:${equipo.lider_celular.replace(/\s+/g, "")}`;

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Link href="/admin/equipos" className="inline-block underline hover:text-ambar">
          Volver a equipos
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-3xl font-bold">{equipo.nombre}</h1>
          <span className="font-mono text-lg font-semibold text-claro/80">{equipo.codigo}</span>
          <Estado valor={equipo.estado} />
        </div>
        <p className="text-sm text-claro/75">Inscrito el {fechaHora(equipo.creado_en)}</p>
      </div>

      <section aria-labelledby="datos-equipo" className="space-y-4 border-t-2 border-brillo pt-5">
        <h2 id="datos-equipo" className="text-xl font-bold">
          Datos del equipo
        </h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
          <div>
            <dt className="text-sm font-semibold text-claro/75">Universidad</dt>
            <dd>{equipo.universidad}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-claro/75">Semestre</dt>
            <dd>{equipo.semestre}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-claro/75">Líder</dt>
            <dd className="space-y-1">
              <div className="font-semibold">{equipo.lider_nombre}</div>
              <div>
                <a href={`mailto:${equipo.lider_correo}`} className="break-all underline hover:text-ambar">
                  {equipo.lider_correo}
                </a>
              </div>
              <div>
                <a href={telefonoHref} className="underline hover:text-ambar">
                  {equipo.lider_celular}
                </a>
              </div>
            </dd>
          </div>
          <div>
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
      </section>

      <section aria-labelledby="comprobantes-equipo" className="space-y-4 border-t-2 border-brillo pt-5">
        <h2 id="comprobantes-equipo" className="text-xl font-bold">
          Comprobantes
        </h2>
        {comprobantes.length === 0 ? (
          <p className="text-claro/80">Todavía no han subido comprobantes.</p>
        ) : (
          <ol className="space-y-4">
            {comprobantes.map((comprobante) => (
              <li key={comprobante.id} className="space-y-2 border-b border-brillo/30 pb-4 last:border-b-0">
                {comprobante.repetido_en.length > 0 && (
                  <Mensaje error>
                    Este mismo archivo lo subió también: {comprobante.repetido_en.join(", ")}.
                  </Mensaje>
                )}
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="font-semibold">{ESTADO_COMPROBANTE[comprobante.estado]}</span>
                  <span>{fechaHora(comprobante.subido_en)}</span>
                  <span className="text-sm text-claro/75">{peso(comprobante.tamano_bytes)}</span>
                </div>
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
              </li>
            ))}
          </ol>
        )}
      </section>

      <Revision
        key={equipo.id}
        equipo={equipo}
        permisos={sesion.permisos}
        siguienteId={siguienteId}
        motivos={lineas(evento?.textos.motivos_rechazo)}
      />

      <section aria-labelledby="historial-equipo" className="space-y-4 border-t-2 border-brillo pt-5">
        <h2 id="historial-equipo" className="text-xl font-bold">
          Historial
        </h2>
        {equipo.historial.length === 0 ? (
          <p className="text-claro/80">No hay movimientos registrados.</p>
        ) : (
          <ul className="divide-y divide-brillo/30">
            {equipo.historial.map((movimiento, indice) => (
              <li key={`${movimiento.creado_en}-${movimiento.accion}-${indice}`} className="py-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-mono text-sm text-claro/75 whitespace-nowrap">
                    {fechaCorta(movimiento.creado_en)}
                  </span>
                  <span className="font-semibold">{movimiento.quien ?? "El líder"}</span>
                  <span>{nombreAccion(movimiento.accion)}</span>
                </div>
                {movimiento.motivo && (
                  <p className="mt-1 text-sm text-claro/80">Motivo: {movimiento.motivo}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="correos-equipo" className="space-y-4 border-t-2 border-brillo pt-5">
        <h2 id="correos-equipo" className="text-xl font-bold">
          Correos
        </h2>
        {equipo.correos.length === 0 ? (
          <p className="text-claro/80">No hay correos registrados.</p>
        ) : (
          <ul className="divide-y divide-brillo/30">
            {equipo.correos.map((correo, indice) => (
              <li key={`${correo.plantilla}-${correo.proximo_intento}-${indice}`} className="py-3">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="font-semibold">{nombrePlantilla(correo.plantilla)}</span>
                  <span className="text-sm">
                    {correo.enviado_en
                      ? `Enviado ${fechaCorta(correo.enviado_en)}`
                      : `Sin enviar, ${correo.intentos} intentos`}
                  </span>
                </div>
                {correo.ultimo_error && (
                  <p className="mt-1 break-words text-sm text-alerta">Último error: {correo.ultimo_error}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
