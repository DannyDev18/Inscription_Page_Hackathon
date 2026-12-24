import Link from "next/link";
import { Cabecera, conParametros, Paginas, Tabla, Vacio } from "@/components/panel";
import { claseBoton, Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { cuantos, fechaCorta } from "@/lib/formato";

const uno = (valor: string | string[] | undefined) => (typeof valor === "string" ? valor : "");

export default async function PagosPorRevisar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirOrganizador("revisar_pagos");

  const parametros = await searchParams;
  const pagina = Math.max(1, Number.parseInt(uno(parametros.pagina) || "1", 10) || 1);

  const { data } = await (await apiServidor()).GET("/api/admin/equipos", {
    params: {
      query: {
        estado: "en_revision",
        orden: "prioridad",
        pagina,
      },
    },
  });

  if (!data) {
    return (
      <>
        <Cabecera
          titulo="Pagos por revisar"
          descripcion="Comprobantes pendientes de aprobación, ordenados por llegada."
        />
        <Mensaje error>No pudimos cargar los pagos por revisar. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }

  const ultimaPagina = Math.max(1, Math.ceil(data.encontrados / Math.max(1, data.por_pagina)));
  const primero = data.equipos[0];

  return (
    <>
      <Cabecera
        titulo="Pagos por revisar"
        descripcion="Comprobantes pendientes de aprobación, ordenados por llegada."
      >
        {primero && (
          <Link href={`/admin/equipos/${primero.id}`} className={claseBoton()}>
            Revisar siguiente
          </Link>
        )}
      </Cabecera>

      {data.encontrados === 0 ? (
        <Vacio titulo="No hay pagos por revisar" />
      ) : pagina > ultimaPagina || data.equipos.length === 0 ? (
        <Vacio titulo="Esta página no tiene pagos">
          <p>Solo hay {cuantos(ultimaPagina, "página", "páginas")} por revisar.</p>
          <Link href="/admin/pagos" className={claseBoton("claro")}>
            Volver a la primera página
          </Link>
        </Vacio>
      ) : (
        <>
          <Tabla
            nombre="Pagos por revisar"
            columnas={["Equipo", "Líder", "Comprobante enviado"]}
            filas={data.equipos.map((equipo) => ({
              id: equipo.id,
              celdas: [
                <div key="eq">
                  <Link
                    href={`/admin/equipos/${equipo.id}`}
                    className="inline-flex min-h-11 items-center font-semibold underline decoration-brillo/40 underline-offset-4 hover:text-ambar hover:decoration-ambar"
                  >
                    {equipo.nombre}
                  </Link>
                  <div className="font-mono text-sm text-claro/75">{equipo.codigo}</div>
                </div>,
                <div key="lid">
                  <div>{equipo.lider_nombre}</div>
                  <div className="text-sm break-all text-claro/75">{equipo.lider_correo}</div>
                </div>,
                <div key="sub">
                  {equipo.subido_en ? (
                    <time dateTime={equipo.subido_en} className="whitespace-nowrap">
                      {fechaCorta(equipo.subido_en)}
                    </time>
                  ) : (
                    "Sin fecha"
                  )}
                  {equipo.repetido && (
                    <p className="mt-1 text-sm font-semibold text-alerta">Comprobante repetido</p>
                  )}
                </div>,
              ],
            }))}
          />
          <Paginas
            pagina={pagina}
            encontrados={data.encontrados}
            porPagina={data.por_pagina}
            enlace={(n) => conParametros("/admin/pagos", { pagina: n > 1 ? n : undefined })}
          />
          <p className="mt-4 text-sm text-claro/75">
            {cuantos(data.encontrados, "pago por revisar", "pagos por revisar")}
          </p>
        </>
      )}
    </>
  );
}
