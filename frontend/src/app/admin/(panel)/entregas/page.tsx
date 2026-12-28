import { Cabecera } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { type FiltroEntregas, ListaEntregas } from "./ListaEntregas";

const esFiltro = (valor: string | undefined): valor is FiltroEntregas =>
  valor === "entrego" || valor === "falta" || valor === "fuera";

export default async function PaginaEntregas({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await exigirOrganizador("entregas");
  const { ver } = await searchParams;
  const filtro = esFiltro(ver) ? ver : undefined;

  const api = await apiServidor();
  const [entregas, resumen, evaluacion] = await Promise.all([
    api.GET("/api/admin/entregas"),
    api.GET("/api/admin/entregas/resumen"),
    api.GET("/api/admin/evaluacion"),
  ]);

  if (!entregas.data || !resumen.data) {
    return (
      <>
        <Cabecera titulo="Entregas" />
        <Mensaje error>No pudimos cargar las entregas. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }

  return <ListaEntregas entregas={entregas.data} resumen={resumen.data} evaluacion={evaluacion.data} ver={filtro} />;
}
