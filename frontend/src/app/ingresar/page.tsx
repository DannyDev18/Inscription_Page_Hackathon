import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Marco } from "@/components/Marco";
import { leerSesion } from "@/lib/api/servidor";
import { Ingreso } from "./Ingreso";

export const metadata: Metadata = { title: "Ingresar" };

export default async function Ingresar() {
  if ((await leerSesion())?.tipo === "lider") redirect("/equipo");
  return (
    <Marco>
      <h1 className="mb-6 text-3xl font-bold">Ingresa a tu equipo</h1>
      <Ingreso />
    </Marco>
  );
}
