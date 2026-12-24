import { Cabecera } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador, leerEvento } from "@/lib/api/servidor";
import { textosQueFaltan } from "../secciones";
import { FormularioFechas } from "./FormularioFechas";

export default async function PaginaFechas() {
  await exigirOrganizador("evento");
  const [adminEvento, evento] = await Promise.all([
    (await apiServidor()).GET("/api/admin/evento"),
    leerEvento(),
  ]);

  if (!adminEvento.response.ok || !evento) {
    return (
      <>
        <Cabecera titulo="Fechas y costo" />
        <Mensaje error>No pudimos cargar las fechas y el costo. Intenta de nuevo en un momento.</Mensaje>
      </>
    );
  }

  return <FormularioFechas datos={adminEvento.data ?? null} fase={evento.fase} faltanTextos={textosQueFaltan(evento.textos)} />;
}
