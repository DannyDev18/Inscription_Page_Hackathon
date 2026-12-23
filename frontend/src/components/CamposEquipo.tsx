"use client";

import { useState } from "react";
import { Boton, Campo } from "@/components/ui";
import { api } from "@/lib/api/navegador";
import type { DatosEquipo, Errores } from "@/lib/validar";

type Props = {
  datos: DatosEquipo;
  errores: Errores;
  cambiar: (cambios: Partial<DatosEquipo>) => void;
};

export function CamposDelEquipo({ datos, errores, cambiar, universidades }: Props & { universidades: string[] }) {
  const [ocupado, setOcupado] = useState<string | null>(null);

  async function comprobarNombre() {
    const nombre = datos.nombre.trim();
    if (nombre.length < 2) return;
    const { data } = await api
      .GET("/api/equipos/nombre-disponible", { params: { query: { nombre } } })
      .catch(() => ({ data: undefined }));
    setOcupado(data && !data.disponible ? nombre : null);
  }

  const repetido = ocupado === datos.nombre.trim() ? "Ya hay un equipo con ese nombre. Prueba otro." : null;

  return (
    <div className="space-y-5">
      <Campo id="nombre" etiqueta="Nombre del equipo" error={errores.nombre ?? repetido}>
        {(p) => (
          <input
            {...p}
            value={datos.nombre}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => cambiar({ nombre: e.target.value })}
            onBlur={comprobarNombre}
          />
        )}
      </Campo>
      <Campo id="universidad" etiqueta="Universidad" error={errores.universidad}>
        {(p) => (
          <input
            {...p}
            value={datos.universidad}
            maxLength={120}
            list="universidades"
            autoComplete="organization"
            onChange={(e) => cambiar({ universidad: e.target.value })}
          />
        )}
      </Campo>
      <datalist id="universidades">
        {universidades.map((nombre) => (
          <option key={nombre} value={nombre} />
        ))}
      </datalist>
      <Campo
        id="semestre"
        etiqueta="Semestre"
        ayuda="Si son de semestres distintos, elige el del líder."
        error={errores.semestre}
      >
        {(p) => (
          <select {...p} value={datos.semestre} onChange={(e) => cambiar({ semestre: e.target.value })}>
            <option value="">Elige uno</option>
            {Array.from({ length: 10 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        )}
      </Campo>
    </div>
  );
}

export function CamposPersonas({ datos, errores, cambiar, maximo }: Props & { maximo: number }) {
  const { integrantes } = datos;
  const completo = integrantes.length + 1 >= maximo;

  return (
    <div className="space-y-5">
      <Campo id="lider_nombre" etiqueta="Líder: nombres y apellidos completos" error={errores.lider_nombre}>
        {(p) => (
          <input
            {...p}
            value={datos.lider_nombre}
            maxLength={120}
            autoComplete="name"
            onChange={(e) => cambiar({ lider_nombre: e.target.value })}
          />
        )}
      </Campo>
      <Campo id="lider_celular" etiqueta="Líder: número de celular" error={errores.lider_celular}>
        {(p) => (
          <input
            {...p}
            value={datos.lider_celular}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0991234567"
            onChange={(e) => cambiar({ lider_celular: e.target.value })}
          />
        )}
      </Campo>
      {integrantes.map((nombre, i) => (
        <div key={i} className="flex items-start gap-3">
          <div className="grow">
            <Campo
              id={`integrantes.${i}`}
              etiqueta={`Integrante ${i + 2}: nombres y apellidos completos`}
              error={errores[`integrantes.${i}`]}
            >
              {(p) => (
                <input
                  {...p}
                  value={nombre}
                  maxLength={120}
                  autoComplete="off"
                  onChange={(e) => cambiar({ integrantes: integrantes.map((n, j) => (j === i ? e.target.value : n)) })}
                />
              )}
            </Campo>
          </div>
          <Boton
            tono="claro"
            className="mt-7 px-3"
            aria-label={`Quitar al integrante ${i + 2}`}
            onClick={() => cambiar({ integrantes: integrantes.filter((_, j) => j !== i) })}
          >
            Quitar
          </Boton>
        </div>
      ))}
      <div>
        <Boton
          id="integrantes"
          tono="claro"
          disabled={completo}
          onClick={() => cambiar({ integrantes: [...integrantes, ""] })}
        >
          Agregar integrante
        </Boton>
        <p role="status" className="mt-2 text-sm">
          {completo ? `Llegaste al máximo de ${maximo} personas.` : `${integrantes.length + 1} de ${maximo} personas.`}
        </p>
        {errores.integrantes && <p className="mt-1 text-sm font-semibold text-alerta">{errores.integrantes}</p>}
      </div>
    </div>
  );
}
