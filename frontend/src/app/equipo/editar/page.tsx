import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Marco } from "@/components/Marco";
import { apiServidor, exigirLider, leerEvento } from "@/lib/api/servidor";
import { lineas } from "@/lib/formato";
import { Editar } from "./Editar";

export const metadata: Metadata = { title: "Corregir datos" };

export default async function EditarEquipo() {
  await exigirLider();
  const [{ data: equipo }, evento] = await Promise.all([(await apiServidor()).GET("/api/equipo"), leerEvento()]);
  if (!equipo?.puede_corregir) redirect("/equipo");
  return (
    <Marco>
      <h1 className="mb-6 text-3xl font-bold">Corregir datos</h1>
      <Editar
        inicial={{
          nombre: equipo.nombre,
          universidad: equipo.universidad,
          semestre: String(equipo.semestre),
          lider_nombre: equipo.lider_nombre,
          lider_celular: equipo.lider_celular,
          integrantes: equipo.integrantes,
        }}
        minimo={evento?.fechas?.min_integrantes ?? 1}
        maximo={evento?.fechas?.max_integrantes ?? 5}
        universidades={lineas(evento?.textos.universidades)}
      />
    </Marco>
  );
}
