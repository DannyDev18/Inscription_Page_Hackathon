"use client";

import { useState } from "react";
import { Boton, Campo } from "@/components/ui";
import { api } from "@/lib/api/navegador";
import { nombreSemestre } from "@/lib/formato";
import { type DatosEquipo, type Errores, juntarEspacios } from "@/lib/validar";
import { Elegir } from "./Elegir";
import { type Catalogo, Universidad } from "./Universidad";

type Props = {
  datos: DatosEquipo;
  errores: Errores;
  cambiar: (cambios: Partial<DatosEquipo>) => void;
  tocar: (campo: string) => void;
};

const SEMESTRES = Array.from({ length: 10 }, (_, i) => ({ id: String(i + 1), nombre: nombreSemestre(i + 1) }));

export function CamposDelEquipo({ datos, errores, cambiar, tocar, universidades }: Props & { universidades: Catalogo }) {
  const [ocupado, setOcupado] = useState<string | null>(null);

  async function salirDelNombre() {
    const nombre = juntarEspacios(datos.nombre);
    if (nombre !== datos.nombre) cambiar({ nombre });
    tocar("nombre");
    if (nombre.length < 2) return;
    const { data } = await api
      .GET("/api/equipos/nombre-disponible", { params: { query: { nombre } } })
      .catch(() => ({ data: undefined }));
    setOcupado(data && !data.disponible ? nombre : null);
  }

  const repetido = ocupado && ocupado === juntarEspacios(datos.nombre) ? "Ya hay un equipo con ese nombre. Prueba otro." : null;

  return (
    <div className="space-y-5">
      <Campo
        id="nombre"
        etiqueta="Nombre del equipo"
        cuenta={[juntarEspacios(datos.nombre).length, 40]}
        error={errores.nombre ?? repetido}
      >
        {(p) => (
          <input
            {...p}
            value={datos.nombre}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => cambiar({ nombre: e.target.value })}
            onBlur={salirDelNombre}
          />
        )}
      </Campo>
      <Universidad
        catalogo={universidades}
        valor={datos.universidad}
        cambiar={(universidad) => cambiar({ universidad })}
        alSalir={() => tocar("universidad")}
        error={errores.universidad}
      />
      <Elegir
        id="semestre"
        etiqueta="Semestre"
        ayuda="Si son de semestres distintos, elige el del líder."
        opciones={SEMESTRES}
        valor={datos.semestre}
        cambiar={(semestre) => cambiar({ semestre })}
        alSalir={() => tocar("semestre")}
        error={errores.semestre}
      />
    </div>
  );
}

export function CamposPersonas({
  datos,
  errores,
  cambiar,
  tocar,
  olvidarIntegrantes,
  minimo,
  maximo,
}: Props & { olvidarIntegrantes: () => void; minimo: number; maximo: number }) {
  const { integrantes } = datos;
  const completo = integrantes.length + 1 >= maximo;
  const limites = minimo === maximo ? `de ${maximo} personas` : `de ${minimo} a ${maximo} personas`;

  return (
    <div className="space-y-5">
      <Campo id="lider_nombre" etiqueta="Líder: nombres y apellidos" error={errores.lider_nombre}>
        {(p) => (
          <input
            {...p}
            value={datos.lider_nombre}
            maxLength={120}
            autoComplete="name"
            onChange={(e) => cambiar({ lider_nombre: e.target.value })}
            onBlur={() => tocar("lider_nombre")}
          />
        )}
      </Campo>
      <Campo
        id="lider_celular"
        etiqueta="Líder: número de celular"
        ayuda="Por ejemplo, 099 123 4567 o +593 99 123 4567."
        error={errores.lider_celular}
      >
        {(p) => (
          <input
            {...p}
            value={datos.lider_celular}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            onChange={(e) => cambiar({ lider_celular: e.target.value })}
            onBlur={() => tocar("lider_celular")}
          />
        )}
      </Campo>
      {integrantes.map((nombre, i) => (
        <div key={i} className="flex items-start gap-3">
          <div className="min-w-0 grow">
            <Campo id={`integrantes.${i}`} etiqueta={`Integrante ${i + 2}: nombres y apellidos`} error={errores[`integrantes.${i}`]}>
              {(p) => (
                <input
                  {...p}
                  value={nombre}
                  maxLength={120}
                  autoComplete="off"
                  onChange={(e) => cambiar({ integrantes: integrantes.map((n, j) => (j === i ? e.target.value : n)) })}
                  onBlur={() => tocar(`integrantes.${i}`)}
                />
              )}
            </Campo>
          </div>
          <Boton
            tono="claro"
            className="mt-7 px-3"
            aria-label={`Quitar al integrante ${i + 2}`}
            onClick={() => {
              olvidarIntegrantes();
              cambiar({ integrantes: integrantes.filter((_, j) => j !== i) });
            }}
          >
            Quitar
          </Boton>
        </div>
      ))}
      <div>
        <Boton id="integrantes" tono="claro" disabled={completo} onClick={() => cambiar({ integrantes: [...integrantes, ""] })}>
          Agregar integrante
        </Boton>
        <p role="status" className="mt-2 text-sm">
          {completo
            ? `Llegaste al máximo de ${maximo} personas.`
            : `Van ${integrantes.length + 1}. El equipo es ${limites}, contando al líder.`}
        </p>
        {errores.integrantes && <p className="mt-1 text-sm font-semibold text-alerta">{errores.integrantes}</p>}
      </div>
    </div>
  );
}
