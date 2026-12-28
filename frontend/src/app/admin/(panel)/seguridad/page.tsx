import { Cabecera } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { AjustesDeConexion } from "./AjustesDeConexion";
import { GrupoDeLimites } from "./GrupoDeLimites";

const grupos = (filas: { grupo: string }[]) => [...new Set(filas.map(({ grupo }) => grupo))];

export default async function PaginaSeguridad() {
  await exigirOrganizador("seguridad");
  const api = await apiServidor();
  const [{ data: limites }, { data: ajustes }] = await Promise.all([
    api.GET("/api/admin/parametros"),
    api.GET("/api/admin/integracion"),
  ]);
  return (
    <>
      <Cabecera
        titulo="Seguridad y límites"
        descripcion="Protegen los accesos y los envíos. Los valores actuales sirven para la mayoría de los casos."
      />
      {limites && ajustes ? (
        <div className="max-w-3xl space-y-6">
          {grupos(limites).map((grupo) => (
            <GrupoDeLimites key={grupo} grupo={grupo} parametros={limites.filter((p) => p.grupo === grupo)} />
          ))}
          {grupos(ajustes).map((grupo) => (
            <AjustesDeConexion key={grupo} grupo={grupo} ajustes={ajustes.filter((a) => a.grupo === grupo)} />
          ))}
        </div>
      ) : (
        <Mensaje error>No pudimos cargar los límites. Intenta de nuevo en un momento.</Mensaje>
      )}
    </>
  );
}
