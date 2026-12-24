import { redirect } from "next/navigation";
import { CambiarClave } from "@/components/CambiarClave";
import { Salir } from "@/components/Salir";
import { Mensaje } from "@/components/ui";
import { leerSesion } from "@/lib/api/servidor";

/** Solo para el primer ingreso con una clave que puso otra persona. Después se cambia en Mi cuenta. */
export default async function PrimeraClave() {
  const sesion = await leerSesion();
  if (sesion?.tipo !== "organizador") redirect("/admin/ingresar");
  if (!sesion.debe_cambiar_clave) redirect("/admin/cuenta");
  return (
    <main className="mx-auto max-w-md space-y-6 px-5 py-16">
      <h1 className="text-3xl font-bold">Cambia tu contraseña</h1>
      <Mensaje>Antes de continuar, reemplaza la contraseña que te dieron por una que solo conozcas tú.</Mensaje>
      <CambiarClave correo={sesion.correo} minimo={sesion.clave_minimo ?? 12} obligatorio />
      <Salir destino="/admin/ingresar" />
    </main>
  );
}
