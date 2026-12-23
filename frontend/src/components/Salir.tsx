"use client";

import { useRouter } from "next/navigation";
import { api, enviar } from "@/lib/api/navegador";

export function Salir({ destino }: { destino: string }) {
  const router = useRouter();
  async function salir() {
    await enviar(api.DELETE("/api/sesion"));
    router.replace(destino);
    router.refresh();
  }
  return (
    <button type="button" onClick={salir} className="min-h-11 underline underline-offset-4">
      Salir
    </button>
  );
}
