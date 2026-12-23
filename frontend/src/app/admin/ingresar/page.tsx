import { redirect } from "next/navigation";
import { leerSesion } from "@/lib/api/servidor";
import { IngresoAdmin } from "./IngresoAdmin";

export default async function IngresarAdmin() {
  if ((await leerSesion())?.tipo === "organizador") redirect("/admin");
  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <h1 className="mb-6 text-3xl font-bold">Administración</h1>
      <IngresoAdmin />
    </main>
  );
}
