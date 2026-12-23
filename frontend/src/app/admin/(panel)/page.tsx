import Link from "next/link";
import { Mensaje } from "@/components/ui";
import { apiServidor, exigirOrganizador, leerEvento } from "@/lib/api/servidor";
import { ESTADOS } from "@/lib/formato";

const NECESARIOS: Record<string, string> = {
  formas_pago: "formas de pago",
  reglas: "reglas",
  datos_responsable: "responsable de los datos",
  datos_base_legal: "base legal",
  datos_plazo: "plazo de los datos",
  contacto: "contacto",
};

export default async function InicioPanel() {
  const sesion = await exigirOrganizador();
  const evento = await leerEvento();
  const verEquipos = sesion.permisos?.includes("ver_equipos");
  const lista = verEquipos ? (await (await apiServidor()).GET("/api/admin/equipos")).data : null;
  const faltan = Object.entries(NECESARIOS).filter(([clave]) => !evento?.textos[clave]);

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Hola, {sesion.nombre}</h1>
      {evento && !evento.fechas && (
        <Mensaje error>
          Las inscripciones no pueden abrir: faltan las fechas y el costo.{" "}
          {sesion.permisos?.includes("evento") && (
            <Link href="/admin/ajustes" className="underline underline-offset-4">
              Ir a Ajustes
            </Link>
          )}
        </Mensaje>
      )}
      {faltan.length > 0 && (
        <Mensaje>
          Antes de abrir inscripciones falta confirmar: {faltan.map(([, nombre]) => nombre).join(", ")}.{" "}
          {sesion.permisos?.includes("contenido") && (
            <Link href="/admin/contenido" className="underline underline-offset-4">
              Ir a Textos
            </Link>
          )}
        </Mensaje>
      )}
      {lista && (
        <section aria-labelledby="equipos">
          <h2 id="equipos" className="mb-3 text-xl font-bold">
            Equipos inscritos
          </h2>
          <ul className="grid gap-px bg-anil/15 sm:grid-cols-4">
            {(["en_revision", "pendiente", "rechazada", "confirmada"] as const).map((estado) => (
              <li key={estado} className="bg-papel">
                <Link href={`/admin/equipos?estado=${estado}`} className="block p-4 underline-offset-4 hover:underline">
                  <span className="block font-titulo text-4xl font-bold">{lista.totales[estado] ?? 0}</span>
                  {ESTADOS[estado]}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
