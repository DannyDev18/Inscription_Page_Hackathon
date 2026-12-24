import Link from "next/link";
import { Cabecera, conParametros, Paginas, Tabla, Vacio } from "@/components/panel";
import { Boton, Campo, claseBoton, Mensaje } from "@/components/ui";
import { detalleAccion, nombreAccion } from "@/lib/acciones";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { cuantos, fechaCorta } from "@/lib/formato";

export default async function Auditoria({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await exigirOrganizador("auditoria");
  const { buscar = "", pagina: pedida } = await searchParams;
  const pagina = Math.max(1, Number.parseInt(pedida ?? "1", 10) || 1);
  const { data } = await (await apiServidor()).GET("/api/admin/auditoria", {
    params: { query: { buscar: buscar.slice(0, 100), pagina } },
  });
  return (
    <>
      <Cabecera titulo="Auditoría" descripcion="Quién hizo cada cambio y cuándo. No se puede editar ni borrar." />
      <form className="mb-6 flex max-w-xl flex-wrap items-end gap-3">
        <div className="grow">
          <Campo id="buscar" etiqueta="Buscar">
            {(p) => <input {...p} type="search" name="buscar" maxLength={100} placeholder="Persona, equipo o acción" defaultValue={buscar} />}
          </Campo>
        </div>
        <Boton type="submit" tono="claro">
          Buscar
        </Boton>
      </form>
      {!data ? (
        <Mensaje error>No pudimos cargar los movimientos. Intenta de nuevo en un momento.</Mensaje>
      ) : data.movimientos.length === 0 ? (
        <Vacio titulo={buscar ? "Ningún movimiento coincide" : "Todavía no hay movimientos"}>
          {buscar && (
            <Link href="/admin/auditoria" className={claseBoton("claro")}>
              Ver todos
            </Link>
          )}
        </Vacio>
      ) : (
        <>
          <p className="mb-3 text-sm text-claro/75">{cuantos(data.encontrados, "movimiento", "movimientos")}</p>
          <Tabla
            nombre="Movimientos"
            columnas={["Fecha", "Quién", "Qué hizo", "Detalle"]}
            filas={data.movimientos.map(({ id, creado_en, quien, accion, sobre, detalle }) => ({
              id: String(id),
              celdas: [
                <time key="f" dateTime={creado_en} className="whitespace-nowrap">
                  {fechaCorta(creado_en)}
                </time>,
                quien ?? "Líder del equipo",
                <span key="q">
                  {nombreAccion(accion)}
                  {sobre && <strong className="block">{sobre}</strong>}
                </span>,
                <span key="d" className="text-sm">
                  {detalleAccion(accion, detalle) || "—"}
                </span>,
              ],
            }))}
          />
          <Paginas
            pagina={pagina}
            encontrados={data.encontrados}
            porPagina={data.por_pagina}
            enlace={(n) => conParametros("/admin/auditoria", { buscar, pagina: n })}
          />
        </>
      )}
    </>
  );
}
