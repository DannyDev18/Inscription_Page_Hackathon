import { Cabecera } from "@/components/panel";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador } from "@/lib/api/servidor";
import { GrupoDeLimites } from "./GrupoDeLimites";

export default async function PaginaSeguridad() {
  await exigirOrganizador("seguridad");
  const { data } = await (await apiServidor()).GET("/api/admin/parametros");
  return (
    <>
      <Cabecera
        titulo="Seguridad y límites"
        descripcion="Protegen los accesos y los envíos. Los valores actuales sirven para la mayoría de los casos."
      />
      {data ? (
        <div className="max-w-3xl space-y-6">
          {[...new Set(data.map(({ grupo }) => grupo))].map((grupo) => (
            <GrupoDeLimites key={grupo} grupo={grupo} parametros={data.filter((p) => p.grupo === grupo)} />
          ))}
        </div>
      ) : (
        <Mensaje error>No pudimos cargar los límites. Intenta de nuevo en un momento.</Mensaje>
      )}
    </>
  );
}
