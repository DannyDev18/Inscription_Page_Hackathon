import { redirect } from "next/navigation";
import { Mensaje } from "@/components/ui";
import { leerSesion } from "@/lib/api/servidor";
import { CambiarClave } from "./CambiarClave";

export default async function Clave() {
  const sesion = await leerSesion();
  if (sesion?.tipo !== "organizador") redirect("/admin/ingresar");
  return (
    <main className="mx-auto max-w-md space-y-6 px-5 py-16">
      <h1 className="text-3xl font-bold">Cambiar contraseña</h1>
      {sesion.debe_cambiar_clave && <Mensaje>Antes de continuar, cambia la contraseña que te dieron.</Mensaje>}
      <CambiarClave correo={sesion.correo} />
    </main>
  );
}
