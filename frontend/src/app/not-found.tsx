import type { Metadata } from "next";
import Link from "next/link";
import { Marco } from "@/components/Marco";
import { claseBoton } from "@/components/ui";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NoEncontrada() {
  return (
    <Marco>
      <h1 className="mb-4 text-3xl font-bold">Esta página no existe</h1>
      <p className="mb-8">Puede que el enlace esté mal escrito o que la página haya cambiado de lugar.</p>
      <Link href="/" className={claseBoton()}>
        Volver al inicio
      </Link>
    </Marco>
  );
}
