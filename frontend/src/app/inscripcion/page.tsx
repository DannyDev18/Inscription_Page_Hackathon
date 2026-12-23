import type { Metadata } from "next";
import Link from "next/link";
import { Marco } from "@/components/Marco";
import { leerEvento } from "@/lib/api/servidor";
import { fechaHora, lineas } from "@/lib/formato";
import { Formulario } from "./Formulario";

export const metadata: Metadata = { title: "Inscribir a mi equipo" };

export default async function Inscripcion() {
  const evento = await leerEvento();
  const abierta = evento?.fase === "inscripcion" && evento.fechas;

  return (
    <Marco>
      <h1 className="mb-6 text-3xl font-bold">Inscribe a tu equipo</h1>
      {abierta ? (
        <Formulario
          costo={abierta.costo_centavos}
          maximo={abierta.max_integrantes ?? 5}
          minimo={abierta.min_integrantes ?? 1}
          cierra={abierta.inscripcion_cierra}
          formasPago={lineas(evento.textos.formas_pago)}
          universidades={lineas(evento.textos.universidades)}
        />
      ) : (
        <p>
          {!evento
            ? "No pudimos cargar la página. Intenta de nuevo en un momento."
            : evento.fase === "proximamente" && evento.fechas
              ? `Las inscripciones abren el ${fechaHora(evento.fechas.inscripcion_abre)}.`
              : evento.fase === "preparacion"
                ? "Las inscripciones todavía no abren."
                : "Las inscripciones ya cerraron."}{" "}
          <Link href="/ingresar" className="underline underline-offset-4">
            Si ya tienes un equipo, ingresa aquí.
          </Link>
        </p>
      )}
    </Marco>
  );
}
