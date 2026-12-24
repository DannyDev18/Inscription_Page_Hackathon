import Link from "next/link";
import { Cabecera } from "@/components/panel";
import { claseBoton } from "@/components/ui";

export default function EquipoNoEncontrado() {
  return (
    <>
      <Cabecera
        titulo="Ese equipo no existe"
        descripcion="Puede que el enlace esté mal escrito o que el equipo ya no esté registrado."
      />
      <Link href="/admin/equipos" className={claseBoton()}>
        Volver a Equipos
      </Link>
    </>
  );
}
