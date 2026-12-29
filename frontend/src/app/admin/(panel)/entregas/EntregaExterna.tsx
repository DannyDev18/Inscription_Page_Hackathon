import Link from "next/link";
import { Copiar } from "@/components/Copiar";
import { Cabecera, Tarjeta } from "@/components/panel";
import { claseBoton, Mensaje } from "@/components/ui";
import type { Esquemas } from "@/lib/api/navegador";
import { cuantos, fechaHora } from "@/lib/formato";

/** Los proyectos se entregan en otra plataforma: aquí solo queda decirle a quién invitar. */
export function EntregaExterna({
  enlace,
  plataforma = "la otra plataforma",
  resumen: { invitados, entrega_cierra: cierra },
  recibidas,
  puedeCambiar,
}: {
  enlace: string;
  plataforma?: string;
  resumen: Esquemas["ResumenEntregas"];
  recibidas: number;
  puedeCambiar: boolean;
}) {
  return (
    <>
      <Cabecera titulo="Entregas" descripcion={`Los equipos entregan en ${plataforma}. Allí se revisa el código y se califica.`}>
        <a href={enlace} target="_blank" rel="noopener noreferrer" className={claseBoton()}>
          Abrir {plataforma}
        </a>
      </Cabecera>
      <div className="max-w-3xl space-y-6">
        {invitados && (
          <Tarjeta titulo="A quién invitar">
            <div className="space-y-4">
              <p>
                {invitados.length > 0
                  ? `${cuantos(invitados.length, "líder", "líderes")} con el pago aprobado. Copia sus correos y pégalos en la lista de invitados de ${plataforma}. Hazlo otra vez cuando apruebes más pagos.`
                  : "Todavía no hay equipos con el pago aprobado."}
              </p>
              {invitados.length > 0 && (
                <div className="flex items-start justify-between gap-4 rounded-lg border-2 border-brillo/30 px-4 py-2">
                  <ul aria-label="Correos por invitar" className="max-h-60 min-w-0 grow overflow-y-auto py-2 break-all">
                    {invitados.map((correo) => (
                      <li key={correo}>{correo}</li>
                    ))}
                  </ul>
                  <Copiar texto={invitados.join("\n")} que="Correos por invitar" />
                </div>
              )}
            </div>
          </Tarjeta>
        )}
        <Tarjeta titulo="Hora límite">
          <p>
            Los equipos ven <strong>{cierra ? fechaHora(cierra) : "la hora sin definir"}</strong>. {plataforma} tiene su
            propia hora: si cambias una, revisa la otra.
          </p>
        </Tarjeta>
        {recibidas > 0 && (
          <Mensaje>
            Aquí se recibieron entregas de {cuantos(recibidas, "equipo", "equipos")}. Para verlas, oculta la dirección de
            entrega en Contenido.
          </Mensaje>
        )}
        {puedeCambiar && (
          <Link
            href={`/admin/contenido?grupo=${encodeURIComponent("Entrega del proyecto")}`}
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            Cambiar dónde se entrega
          </Link>
        )}
      </div>
    </>
  );
}
