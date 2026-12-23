import Link from "next/link";
import { Boton, Campo, claseBoton, Estado, Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { ESTADOS, fechaCorta } from "@/lib/formato";

type ClaveEstado = keyof typeof ESTADOS;

const FILTROS: { clave?: ClaveEstado; etiqueta: string }[] = [
  { etiqueta: "Todos" },
  { clave: "en_revision", etiqueta: ESTADOS.en_revision },
  { clave: "pendiente", etiqueta: ESTADOS.pendiente },
  { clave: "rechazada", etiqueta: ESTADOS.rechazada },
  { clave: "confirmada", etiqueta: ESTADOS.confirmada },
];

const esEstado = (valor: unknown): valor is ClaveEstado => typeof valor === "string" && valor in ESTADOS;

export default async function Equipos({
  searchParams,
}: {
  searchParams: Promise<{ buscar?: string | string[]; estado?: string | string[] }>;
}) {
  await exigirOrganizador("ver_equipos");

  const parametros = await searchParams;
  const buscar = typeof parametros.buscar === "string" ? parametros.buscar.trim() : "";
  const estado = esEstado(parametros.estado) ? parametros.estado : undefined;

  const { data } = await (await apiServidor()).GET("/api/admin/equipos", {
    params: {
      query: {
        ...(buscar ? { buscar } : {}),
        ...(estado ? { estado } : {}),
      },
    },
  });

  if (!data) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Equipos</h1>
        <Mensaje error>No pudimos cargar los equipos.</Mensaje>
      </div>
    );
  }

  const totalTodos =
    data.totales.todos ??
    (data.totales.en_revision ?? 0) +
      (data.totales.pendiente ?? 0) +
      (data.totales.rechazada ?? 0) +
      (data.totales.confirmada ?? 0);

  const enlaceFiltro = (clave?: ClaveEstado) => {
    const qs = new URLSearchParams();
    if (buscar) qs.set("buscar", buscar);
    if (clave) qs.set("estado", clave);
    const cadena = qs.toString();
    return cadena ? `/admin/equipos?${cadena}` : "/admin/equipos";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Equipos</h1>
        <a href="/api/admin/equipos.xlsx" download className={claseBoton("claro")}>
          Descargar Excel
        </a>
      </div>

      <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
        {FILTROS.map(({ clave, etiqueta }) => {
          const activo = clave === estado;
          const total = clave ? (data.totales[clave] ?? 0) : totalTodos;
          return (
            <Link
              key={etiqueta}
              href={enlaceFiltro(clave)}
              aria-current={activo ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-colors ${
                activo
                  ? "border-brillo bg-indigo text-claro"
                  : "border-brillo/30 bg-marino text-claro hover:border-brillo"
              }`}
            >
              <span>{etiqueta}</span>
              <span className={activo ? "text-claro/90" : "text-claro/75"}>({total})</span>
            </Link>
          );
        })}
      </nav>

      <form method="get" action="/admin/equipos" className="flex flex-wrap items-end gap-3">
        {estado && <input type="hidden" name="estado" value={estado} />}
        <div className="min-w-60 flex-1">
          <Campo id="buscar" etiqueta="Buscar">
            {(props) => (
              <input
                {...props}
                key={buscar}
                type="search"
                name="buscar"
                defaultValue={buscar}
                placeholder="Código, equipo, líder, correo o universidad"
              />
            )}
          </Campo>
        </div>
        <Boton type="submit">Buscar</Boton>
        {buscar && (
          <Link href={estado ? `/admin/equipos?estado=${estado}` : "/admin/equipos"} className={claseBoton("claro")}>
            Limpiar
          </Link>
        )}
      </form>

      {data.equipos.length === 0 ? (
        <p className="border-t-2 border-brillo/30 pt-6 text-claro/80">No hay equipos con ese filtro.</p>
      ) : (
        <div
          className="overflow-x-auto border-t-2 border-brillo"
          tabIndex={0}
          role="region"
          aria-label="Lista de equipos"
        >
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-brillo">
                <th scope="col" className="px-3 py-3 font-semibold whitespace-nowrap">
                  Código
                </th>
                <th scope="col" className="px-3 py-3 font-semibold">
                  Equipo
                </th>
                <th scope="col" className="px-3 py-3 font-semibold">
                  Líder
                </th>
                <th scope="col" className="px-3 py-3 font-semibold">
                  Universidad
                </th>
                <th scope="col" className="px-3 py-3 font-semibold whitespace-nowrap">
                  Personas
                </th>
                <th scope="col" className="px-3 py-3 font-semibold whitespace-nowrap">
                  Estado
                </th>
                <th scope="col" className="px-3 py-3 font-semibold whitespace-nowrap">
                  Comprobante
                </th>
              </tr>
            </thead>
            <tbody>
              {data.equipos.map((equipo) => (
                <tr key={equipo.id} className="border-b border-brillo/30 align-top">
                  <td className="px-3 py-3 font-mono font-semibold whitespace-nowrap">{equipo.codigo}</td>
                  <td className="px-3 py-3">
                    <Link
                      href={`/admin/equipos/${equipo.id}`}
                      className="font-semibold underline decoration-brillo/40 underline-offset-2 hover:text-ambar hover:decoration-ambar"
                    >
                      {equipo.nombre}
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <div>{equipo.lider_nombre}</div>
                    <div className="text-claro/75">{equipo.lider_correo}</div>
                  </td>
                  <td className="px-3 py-3">{equipo.universidad}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{equipo.personas}</td>
                  <td className="px-3 py-3">
                    <Estado valor={equipo.estado} />
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <div>{equipo.subido_en ? fechaCorta(equipo.subido_en) : "Sin comprobante"}</div>
                    {equipo.repetido && (
                      <div className="mt-1 font-semibold text-alerta">Comprobante repetido</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
