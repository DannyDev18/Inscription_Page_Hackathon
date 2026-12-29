import { Cabecera } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador, leerEvento } from "@/lib/api/servidor";
import { EntregaExterna } from "./EntregaExterna";
import { type FiltroEntregas, ListaEntregas } from "./ListaEntregas";

const esFiltro = (valor: string | undefined): valor is FiltroEntregas =>
  valor === "entrego" || valor === "falta" || valor === "fuera";

export default async function PaginaEntregas({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sesion = await exigirOrganizador("entregas");
  const { ver } = await searchParams;
  const filtro = esFiltro(ver) ? ver : undefined;

  const api = await apiServidor();
  const [entregas, resumen, evento] = await Promise.all([
    api.GET("/api/admin/entregas"),
    api.GET("/api/admin/entregas/resumen"),
    leerEvento(),
  ]);

  if (!entregas.data || !resumen.data) {
    return (
      <>
        <Cabecera titulo="Entregas" />
        <Mensaje error>No pudimos cargar las entregas. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }

  const { entrega_url: enlace, entrega_plataforma: plataforma } = evento?.textos ?? {};
  if (enlace)
    return (
      <EntregaExterna
        enlace={enlace}
        plataforma={plataforma}
        resumen={resumen.data}
        recibidas={entregas.data.length}
        puedeCambiar={Boolean(sesion.permisos?.includes("contenido"))}
      />
    );

  return <ListaEntregas entregas={entregas.data} resumen={resumen.data} ver={filtro} />;
}
