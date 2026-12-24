"use client";

import { useState } from "react";
import { Campo } from "./ui";

/** Contraseña con botón para verla. */
export function Clave({
  id,
  etiqueta,
  valor,
  cambiar,
  nueva = false,
  ayuda,
  error,
  soloLectura,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  cambiar: (valor: string) => void;
  nueva?: boolean;
  ayuda?: string;
  error?: string | null;
  soloLectura?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Campo id={id} etiqueta={etiqueta} ayuda={ayuda} error={error}>
      {(p) => (
        <div className="relative">
          <input
            {...p}
            type={visible ? "text" : "password"}
            autoComplete={nueva ? "new-password" : "current-password"}
            autoCapitalize="none"
            spellCheck={false}
            readOnly={soloLectura}
            maxLength={200}
            value={valor}
            onChange={(e) => cambiar(e.target.value)}
            className={`${p.className} pr-24`}
          />
          <button
            type="button"
            aria-label={`${visible ? "Ocultar" : "Mostrar"}: ${etiqueta.toLowerCase()}`}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0 cursor-pointer rounded-lg px-3 text-sm font-semibold underline underline-offset-4"
          >
            {visible ? "Ocultar" : "Mostrar"}
          </button>
        </div>
      )}
    </Campo>
  );
}

const NIVELES = ["Muy corta", "Débil", "Aceptable", "Buena", "Muy buena"];

/** Cuenta sobre todo el largo: una frase resiste más que una palabra con símbolos. */
export function nivelDeClave(clave: string, minimo: number) {
  if (clave.length < minimo) return 0;
  const distintos = new Set(clave.toLowerCase()).size;
  if (distintos < 6 || /^(.{1,4})\1+$/.test(clave)) return 1;
  const clases = [/[a-záéíóúñ]/, /[A-ZÁÉÍÓÚÑ]/, /\d/, /[^\p{L}\d]/u].filter((tipo) => tipo.test(clave)).length;
  return Math.min(4, 2 + Number(clave.length >= minimo + 4) + Number(clases >= 3 || clave.length >= minimo + 12));
}

/** Contraseña nueva, medidor y repetición, para todas las pantallas que la piden. */
export function ClaveNueva({
  minimo,
  nueva,
  repetida,
  cambiar,
  errores,
}: {
  minimo: number;
  nueva: string;
  repetida: string;
  cambiar: (cambios: { nueva?: string; repetida?: string }) => void;
  errores: { nueva?: string | null; repetida?: string | null };
}) {
  const nivel = nivelDeClave(nueva, minimo);
  return (
    <>
      <div>
        <Clave
          id="nueva"
          etiqueta="Contraseña nueva"
          nueva
          valor={nueva}
          cambiar={(valor) => cambiar({ nueva: valor })}
          ayuda={`${minimo} caracteres o más. Una frase larga funciona bien.`}
          error={errores.nueva}
        />
        {nueva && (
          <div className="mt-2 flex items-center gap-3 text-sm">
            <span aria-hidden="true" className="flex grow gap-1">
              {[1, 2, 3, 4].map((n) => (
                <span key={n} className={`h-1.5 grow rounded ${n > nivel ? "bg-brillo/25" : nivel < 2 ? "bg-alerta" : nivel < 3 ? "bg-ambar" : "bg-exito"}`} />
              ))}
            </span>
            <span role="status">
              <span className="sr-only">Seguridad: </span>
              {NIVELES[nivel]}
            </span>
          </div>
        )}
      </div>
      <Clave
        id="repetida"
        etiqueta="Repite la contraseña nueva"
        nueva
        valor={repetida}
        cambiar={(valor) => cambiar({ repetida: valor })}
        error={errores.repetida}
      />
    </>
  );
}

export function validarClaveNueva(nueva: string, repetida: string, minimo: number) {
  if (nueva.length < minimo) return { nueva: `Usa ${minimo} caracteres o más.` };
  if (nueva !== repetida) return { repetida: "Las dos contraseñas no son iguales." };
  return null;
}
