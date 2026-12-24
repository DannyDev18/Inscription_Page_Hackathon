import Link from "next/link";
import { Cabecera, conParametros, Paginas, Tabla, Vacio } from "@/components/panel";
import { Boton, Campo, claseBoton, claseEntrada, Estado, Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { cuantos, dia, ESTADOS, fechaCorta } from "@/lib/formato";

type ClaveEstado = keyof typeof ESTADOS;

const FILTROS: { clave?: ClaveEstado; etiqueta: string }[] = [
  { etiqueta: "Todos" },
  { clave: "en_revision", etiqueta: ESTADOS.en_revision },
  { clave: "pendiente", etiqueta: ESTADOS.pendiente },
  { clave: "rechazada", etiqueta: ESTADOS.rechazada },
  { clave: "confirmada", etiqueta: ESTADOS.confirmada },
];

const ORDENES = [
  { valor: "prioridad", nombre: "Pagos por revisar primero" },
  { valor: "recientes", nombre: "Más recientes" },
  { valor: "antiguos", nombre: "Más antiguos" },
  { valor: "nombre", nombre: "Nombre" },
  { valor: "codigo", nombre: "Código" },
  { valor: "universidad", nombre: "Universidad" },
] as const;

type Orden = (typeof ORDENES)[number]["valor"];

const uno = (valor: string | string[] | undefined) => (typeof valor === "string" ? valor : "");
const esEstado = (valor: string): valor is ClaveEstado => Object.hasOwn(ESTADOS, valor);
const esOrden = (valor: string): valor is Orden => ORDENES.some((o) => o.valor === valor);

export default async function Equipos({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sesion = await exigirOrganizador("ver_equipos");
  const puedeExportar = sesion.permisos.includes("exportar_equipos");

  const parametros = await searchParams;
  const buscar = uno(parametros.buscar).trim().slice(0, 100);
  const estadoPedido = uno(parametros.estado).trim();
  const estado = esEstado(estadoPedido) ? estadoPedido : undefined;
  const estadoInvalido = Boolean(estadoPedido) && !estado;
  const ordenPedido = uno(parametros.orden).trim();
  const orden: Orden = esOrden(ordenPedido) ? ordenPedido : "prioridad";
  const pagina = Math.max(1, Number.parseInt(uno(parametros.pagina) || "1", 10) || 1);

  const { data } = await (await apiServidor()).GET("/api/admin/equipos", {
    params: {
      query: {
        ...(buscar ? { buscar } : {}),
        ...(estado ? { estado } : {}),
        orden,
        pagina,
      },
    },
  });

  if (!data) {
    return (
      <>
        <Cabecera titulo="Equipos" descripcion="Equipos inscritos y estado de sus pagos." />
        <Mensaje error>No pudimos cargar los equipos. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }

  const totalTodos =
    (data.totales.en_revision ?? 0) +
    (data.totales.pendiente ?? 0) +
    (data.totales.rechazada ?? 0) +
    (data.totales.confirmada ?? 0);

  const ultimaPagina = Math.max(1, Math.ceil(data.encontrados / Math.max(1, data.por_pagina)));

  const rutaCon = (cambios: { buscar?: string; estado?: ClaveEstado; orden?: Orden; pagina?: number }) =>
    conParametros("/admin/equipos", {
      buscar: cambios.buscar || undefined,
      estado: cambios.estado,
      orden: cambios.orden && cambios.orden !== "prioridad" ? cambios.orden : undefined,
      pagina: cambios.pagina && cambios.pagina > 1 ? cambios.pagina : undefined,
    });

  return (
    <>
      <Cabecera titulo="Equipos" descripcion="Equipos inscritos y estado de sus pagos.">
        {puedeExportar &&
          (totalTodos === 0 ? (
            <div className="flex flex-wrap items-center gap-3">
              <Boton disabled>Descargar Excel</Boton>
              <span className="text-sm text-claro/75">No hay equipos que exportar</span>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-1 sm:items-end">
              <a href="/api/admin/equipos.xlsx" download className={claseBoton()}>
                Descargar Excel
              </a>
              <p className="text-sm text-claro/75">Incluye todos los equipos, no solo los filtrados</p>
            </div>
          ))}
      </Cabecera>

      {estadoInvalido && (
        <div className="mb-6">
          <Mensaje>Ese estado no existe. Te mostramos todos los equipos.</Mensaje>
        </div>
      )}

      <nav aria-label="Filtrar por estado" className="mb-6 flex flex-wrap gap-2">
        {FILTROS.map(({ clave, etiqueta }) => {
          const activo = clave === estado;
          const total = clave ? (data.totales[clave] ?? 0) : totalTodos;
          return (
            <Link
              key={etiqueta}
              href={rutaCon({ buscar, estado: clave, orden })}
              aria-current={activo ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors ${
                activo
                  ? "border-brillo bg-indigo text-claro"
                  : "border-brillo/30 bg-marino text-claro hover:border-brillo"
              }`}
            >
              <span>{etiqueta}</span>
              <span className={`tabular-nums ${activo ? "text-claro/90" : "text-claro/75"}`}>({total})</span>
            </Link>
          );
        })}
      </nav>

      <form
        method="get"
        action="/admin/equipos"
        className="mb-6 grid gap-3 md:grid-cols-[minmax(0,1fr)_16rem_auto] md:items-end"
      >
        {estado && <input type="hidden" name="estado" value={estado} />}
        <Campo id="buscar" etiqueta="Buscar">
          {(p) => (
            <input
              {...p}
              key={buscar}
              type="search"
              name="buscar"
              maxLength={100}
              defaultValue={buscar}
              placeholder="Código, equipo, líder, correo o universidad"
            />
          )}
        </Campo>
        <Campo id="orden" etiqueta="Ordenar por">
          {(p) => (
            <select {...p} key={orden} name="orden" defaultValue={orden} className={`${claseEntrada} min-h-11`}>
              {ORDENES.map(({ valor, nombre }) => (
                <option key={valor} value={valor}>
                  {nombre}
                </option>
              ))}
            </select>
          )}
        </Campo>
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" tono="claro">
            Buscar
          </Boton>
          {buscar && (
            <Link href={rutaCon({ estado, orden })} className={claseBoton("claro")}>
              Limpiar
            </Link>
          )}
        </div>
      </form>

      {totalTodos === 0 ? (
        <Vacio titulo="Todavía no hay equipos inscritos" />
      ) : data.encontrados === 0 ? (
        <Vacio titulo="Ningún equipo coincide">
          <Link href={rutaCon({ orden })} className={claseBoton("claro")}>
            Limpiar
          </Link>
        </Vacio>
      ) : pagina > ultimaPagina || data.equipos.length === 0 ? (
        <Vacio titulo="Esta página no tiene equipos">
          <p>Solo hay {cuantos(ultimaPagina, "página", "páginas")} con estos filtros.</p>
          <Link href={rutaCon({ buscar, estado, orden })} className={claseBoton("claro")}>
            Volver a la primera página
          </Link>
        </Vacio>
      ) : (
        <>
          <Tabla
            nombre="Equipos"
            columnas={["Código", "Equipo", "Líder", "Universidad", "Personas", "Estado", "Inscrito"]}
            filas={data.equipos.map((equipo) => ({
              id: equipo.id,
              celdas: [
                <span key="cod" className="font-mono font-semibold whitespace-nowrap">
                  {equipo.codigo}
                </span>,
                <Link
                  key="eq"
                  href={`/admin/equipos/${equipo.id}`}
                  className="inline-flex min-h-11 items-center font-semibold underline decoration-brillo/40 underline-offset-4 hover:text-ambar hover:decoration-ambar"
                >
                  {equipo.nombre}
                </Link>,
                <div key="lid">
                  <div>{equipo.lider_nombre}</div>
                  <div className="text-sm break-all text-claro/75">{equipo.lider_correo}</div>
                </div>,
                equipo.universidad,
                <span key="per" className="tabular-nums">
                  {equipo.personas}
                </span>,
                <div key="est">
                  <Estado valor={equipo.estado} />
                  {equipo.repetido && (
                    <p className="mt-1 text-sm font-semibold text-alerta">Comprobante repetido</p>
                  )}
                </div>,
                <time key="ins" dateTime={equipo.creado_en} title={fechaCorta(equipo.creado_en)}>
                  {dia(equipo.creado_en)}
                </time>,
              ],
            }))}
          />
          <Paginas
            pagina={pagina}
            encontrados={data.encontrados}
            porPagina={data.por_pagina}
            enlace={(n) => rutaCon({ buscar, estado, orden, pagina: n })}
          />
          <p className="mt-4 text-sm text-claro/75">{cuantos(data.encontrados, "equipo", "equipos")}</p>
        </>
      )}
    </>
  );
}
