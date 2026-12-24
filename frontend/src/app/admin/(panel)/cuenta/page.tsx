import { CambiarClave } from "@/components/CambiarClave";
import { Cabecera, Tarjeta } from "@/components/panel";
import { exigirOrganizador } from "@/lib/api/servidor";
import { MiNombre } from "./MiNombre";

export default async function MiCuenta() {
  const sesion = await exigirOrganizador();
  return (
    <>
      <Cabecera titulo="Mi cuenta" descripcion={`${sesion.correo} · ${sesion.rol_nombre}`} />
      <div className="max-w-2xl space-y-6">
        <Tarjeta titulo="Nombre" descripcion="Así te verá el resto del equipo organizador en los movimientos y avisos.">
          <MiNombre nombre={sesion.nombre ?? ""} />
        </Tarjeta>
        <Tarjeta titulo="Cambiar contraseña">
          <CambiarClave correo={sesion.correo} minimo={sesion.clave_minimo ?? 12} />
        </Tarjeta>
      </div>
    </>
  );
}
