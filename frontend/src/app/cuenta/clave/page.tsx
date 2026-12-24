import type { Metadata } from "next";
import { Marco } from "@/components/Marco";
import { CrearClave } from "./CrearClave";

export const metadata: Metadata = { title: "Crear contraseña", robots: { index: false, follow: false } };

export default function ClaveNuevaPorEnlace() {
  return (
    <Marco ancho="max-w-md">
      <h1 className="mb-6 text-3xl font-bold">Crea tu contraseña</h1>
      <CrearClave />
    </Marco>
  );
}
