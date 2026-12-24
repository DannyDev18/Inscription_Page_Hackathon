import Link from "next/link";
import type { ReactNode } from "react";
import { Cabecera, Tarjeta } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { nombreAccion } from "@/lib/acciones";
import { apiServidor, exigirOrganizador, leerEvento } from "@/lib/api/servidor";
import { cuantos, duracion, ESTADOS, fechaCorta, fechaHora } from "@/lib/formato";
import { textosQueFaltan } from "./secciones";

type Tarea = { texto: ReactNode; ruta: string; enlace: string; urgente?: boolean };

export default async function Resumen() {
  const sesion = await exigirOrganizador();
  const puede = (permiso: string) => sesion.permisos?.includes(permiso);
  const [{ data }, evento] = await Promise.all([(await apiServidor()).GET("/api/admin/resumen"), leerEvento()]);
  if (!data || !evento) {
    return (
      <>
        <Cabecera titulo={`Hola, ${sesion.nombre}`} />
        <Mensaje error>No pudimos cargar el resumen. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }

  const { fechas, fase } = evento;
  const totales = data.totales;
  const porRevisar = totales?.en_revision ?? 0;
  const faltan = textosQueFaltan(evento.textos);
  const abiertas = fase === "inscripcion";

  const tareas: Tarea[] = [];
  if (!fechas && puede("evento"))
    tareas.push({ texto: "Faltan las fechas y el costo: sin ellos no abren las inscripciones.", ruta: "/admin/fechas", enlace: "Poner fechas", urgente: true });
  if (faltan.length > 0 && puede("contenido"))
    tareas.push({
      texto: `${abiertas ? "Las inscripciones ya están abiertas y falta" : "Antes de abrir inscripciones falta"} publicar: ${faltan.join(", ")}.`,
      ruta: "/admin/contenido?ver=pendientes",
      enlace: "Completar",
      urgente: abiertas,
    });
  if (data.textos_de_ejemplo.length > 0)
    tareas.push({
      texto: `Hay textos de ejemplo visibles en la web: ${data.textos_de_ejemplo.join(", ").toLowerCase()}.`,
      ruta: "/admin/contenido?ver=pendientes",
      enlace: "Reemplazar",
      urgente: true,
    });
  if (data.roles_sin_codigo.length > 0)
    tareas.push({
      texto: `No piden código al entrar: ${data.roles_sin_codigo.join(", ")}. ${data.correos_probados ? "Los correos ya salen, así que puedes activarlo." : "Actívalo cuando compruebes que llegan los correos."}`,
      ruta: "/admin/roles",
      enlace: "Ver roles",
    });
  if (data.textos_pendientes > 0)
    tareas.push({ texto: `${cuantos(data.textos_pendientes, "texto", "textos")} por revisar.`, ruta: "/admin/contenido?ver=pendientes", enlace: "Ver pendientes" });

  const cierre = !fechas
    ? null
    : fase === "proximamente"
      ? { titulo: "Para abrir inscripciones", fecha: fechas.inscripcion_abre }
      : fase === "inscripcion"
        ? { titulo: "Para cerrar inscripciones", fecha: fechas.inscripcion_cierra }
        : fase === "previa"
          ? { titulo: "Para empezar", fecha: fechas.inicia }
          : fase === "evento"
            ? { titulo: "Para cerrar entregas", fecha: fechas.entrega_cierra }
            : null;

  return (
    <>
      <Cabecera titulo={`Hola, ${sesion.nombre}`} descripcion="Lo que pasa hoy con el evento." />
      <div className="space-y-8">
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {totales && (
            <Dato numero={porRevisar} nombre={porRevisar === 1 ? "pago por revisar" : "pagos por revisar"} ruta={puede("revisar_pagos") ? "/admin/pagos" : "/admin/equipos?estado=en_revision"} destacado={porRevisar > 0} />
          )}
          {cierre && <Dato numero={duracion(Date.parse(cierre.fecha) - Date.parse(evento.ahora))} nombre={cierre.titulo} nota={fechaHora(cierre.fecha)} />}
          {data.entregas !== null && (
            <Dato
              numero={totales ? `${data.entregas} de ${totales.confirmada ?? 0}` : data.entregas}
              nombre="equipos confirmados entregaron"
              ruta="/admin/entregas"
            />
          )}
        </ul>

        {tareas.length > 0 && (
          <Tarjeta titulo="Por hacer">
            <ul className="divide-y divide-brillo/30">
              {tareas.map(({ texto, ruta, enlace, urgente }, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0">
                  <p className="min-w-0 basis-80 grow">
                    {urgente && <strong className="text-alerta">Urgente. </strong>}
                    {texto}
                  </p>
                  <Link href={ruta} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                    {enlace}
                  </Link>
                </li>
              ))}
            </ul>
          </Tarjeta>
        )}

        {totales && (
          <Tarjeta titulo="Equipos por estado">
            <ul className="grid gap-3 sm:grid-cols-4">
              {(["en_revision", "pendiente", "rechazada", "confirmada"] as const).map((estado) => (
                <li key={estado}>
                  <Link href={`/admin/equipos?estado=${estado}`} className="block rounded-lg px-3 py-2 underline-offset-4 hover:bg-indigo/50 hover:underline">
                    <span className="block text-3xl font-bold">{totales[estado] ?? 0}</span>
                    {ESTADOS[estado]}
                  </Link>
                </li>
              ))}
            </ul>
          </Tarjeta>
        )}

        {data.movimientos.length > 0 && (
          <Tarjeta
            titulo="Últimos movimientos"
            accion={
              <Link href="/admin/auditoria" className="inline-flex min-h-11 items-center underline underline-offset-4">
                Ver todos
              </Link>
            }
          >
            <ul className="divide-y divide-brillo/30">
              {data.movimientos.map(({ id, quien, accion, sobre, creado_en }) => (
                <li key={id} className="flex flex-wrap justify-between gap-x-6 py-2">
                  <span className="min-w-0 break-words">
                    <strong>{quien ?? "El líder"}</strong> {nombreAccion(accion)}
                    {sobre && `: ${sobre}`}
                  </span>
                  <time dateTime={creado_en} className="text-sm text-claro/75">
                    {fechaCorta(creado_en)}
                  </time>
                </li>
              ))}
            </ul>
          </Tarjeta>
        )}
      </div>
    </>
  );
}

function Dato({ numero, nombre, nota, ruta, destacado }: { numero: ReactNode; nombre: string; nota?: string; ruta?: string; destacado?: boolean }) {
  const contenido = (
    <>
      <span className="block text-3xl font-bold">{numero}</span>
      <span className={ruta ? "underline underline-offset-4" : ""}>{nombre}</span>
      {nota && <span className="block text-sm text-claro/75">{nota}</span>}
    </>
  );
  const clase = `block h-full rounded-2xl border p-5 ${destacado ? "border-ambar" : "border-brillo/40"} bg-marino/70`;
  return (
    <li>
      {ruta ? (
        <Link href={ruta} className={`${clase} hover:bg-indigo/50`}>
          {contenido}
        </Link>
      ) : (
        <div className={clase}>{contenido}</div>
      )}
    </li>
  );
}
