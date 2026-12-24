"use client";

import { useState } from "react";
import type { ErrorApi } from "./api/navegador";
import type { Errores } from "./validar";

/**
 * Qué errores se muestran: los de los campos por los que ya se pasó y los que devolvió el servidor.
 * `todos` se calcula en cada dibujo, así que un error desaparece en cuanto el dato queda bien.
 */
export function useErrores(todos: Errores) {
  const [tocados, setTocados] = useState<string[]>([]);
  const [servidor, setServidor] = useState<Errores>({});
  const visibles = Object.fromEntries(Object.entries(todos).filter(([campo]) => tocados.includes(campo)));

  return {
    errores: { ...servidor, ...visibles } as Errores,
    /** Al salir de un campo. */
    tocar: (...campos: string[]) => setTocados((antes) => [...new Set([...antes, ...campos])]),
    /** Al cambiar un campo: el error del servidor ya no corresponde. Con `olvidar` también deja de contar como visitado. */
    limpiar: (prefijo: string, olvidar = false) => {
      const otro = (campo: string) => campo !== prefijo && !campo.startsWith(`${prefijo}.`);
      setServidor((antes) => Object.fromEntries(Object.entries(antes).filter(([campo]) => otro(campo))));
      if (olvidar) setTocados((antes) => antes.filter(otro));
    },
    delServidor: (error: ErrorApi | null) => setServidor(error?.campo ? { [error.campo]: error.mensaje } : {}),
    /** Muestra todos los errores y lleva al primero. Devuelve si no hay ninguno. */
    comprobar: () => {
      const campos = Object.keys(todos);
      setServidor({});
      setTocados((antes) => [...new Set([...antes, ...campos])]);
      if (campos.length) enfocar(campos[0]);
      return campos.length === 0;
    },
  };
}

/** Las listas y las fechas no tienen un input con ese id: se busca su primer control. */
export function enfocar(campo: string) {
  requestAnimationFrame(() => {
    const control =
      document.getElementById(campo) ??
      document.querySelector<HTMLElement>(`[data-campo="${campo}"] :is(input:not([type=hidden]), [role=spinbutton], button)`);
    control?.focus();
  });
}
