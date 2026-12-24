"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BarraGuardar } from "@/components/BarraGuardar";
import { Cabecera, Tarjeta } from "@/components/panel";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { api, enviar, type Esquemas } from "@/lib/api/navegador";
import { enfocar } from "@/lib/errores";
import { cuantos } from "@/lib/formato";
import { normalizar } from "@/lib/validar";
import { crearFilasEditables, EditorFilas, type FilaEditable, idCeldaFila } from "./EditorFilas";
import { filasATexto, nombresRepetidos } from "./filas";

type Contenido = Esquemas["Contenido"];

export function EditorUniversidades({ contenido }: { contenido: Contenido }) {
  const router = useRouter();
  const [filas, setFilas] = useState<FilaEditable[]>(() => crearFilasEditables(contenido.valor, "pares"));
  const [buscar, setBuscar] = useState("");
  const [fijadas, setFijadas] = useState<Set<number>>(() => new Set());
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [nota, setNota] = useState<{ texto: string; error?: boolean } | null>(null);

  const columnas = contenido.columnas.length >= 2 ? contenido.columnas : ["Nombre oficial", "Siglas"];
  const valorSerializado = filasATexto(
    filas.map((fila) => fila.celdas),
    "pares",
  );
  const conCambios = valorSerializado !== contenido.valor;

  const repetidos = new Set(nombresRepetidos(filas.map((fila) => fila.celdas)));
  const erroresFila: Record<number, string> = {};
  filas.forEach((fila, i) => {
    const nombre = fila.celdas[0]?.trim() ?? "";
    const siglas = fila.celdas[1]?.trim() ?? "";
    if (!nombre && siglas) erroresFila[i] = "Escribe el nombre oficial de la universidad.";
    else if (repetidos.has(i)) erroresFila[i] = "Esta universidad ya está en la lista.";
  });

  const buscado = normalizar(buscar);
  const total = filas.filter((fila) => fila.celdas.some((celda) => celda.trim())).length;
  const visibles = filas.filter(
    (fila) => !buscado || fijadas.has(fila.id) || normalizar(fila.celdas.join(" ")).includes(buscado),
  ).length;

  function cambiarFilas(nuevas: FilaEditable[]) {
    setFilas(nuevas);
    setErrorServidor(null);
    setNota(null);
  }

  function descartar() {
    setFilas(crearFilasEditables(contenido.valor, "pares"));
    setFijadas(new Set());
    setErrorServidor(null);
    setNota(null);
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!conCambios) return;

    const primerosErrores = Object.keys(erroresFila).map(Number);
    if (primerosErrores.length > 0) {
      const indice = primerosErrores[0];
      if (buscado) {
        setBuscar("");
        setFijadas(new Set());
      }
      enfocar(idCeldaFila(contenido.clave, indice, 0));
      return;
    }

    if (valorSerializado.length > contenido.maximo) {
      setErrorServidor(`Pasa el máximo de ${contenido.maximo} caracteres.`);
      enfocar(contenido.clave);
      return;
    }

    setOcupado(true);
    setNota(null);
    const fallo = await enviar(
      api.PUT("/api/admin/contenido", {
        body: {
          textos: [
            {
              clave: contenido.clave,
              valor: valorSerializado,
              confirmado: true,
            },
          ],
        },
      }),
    );
    setOcupado(false);

    if (fallo) {
      if (fallo.campo === contenido.clave) {
        setErrorServidor(fallo.mensaje);
        enfocar(contenido.clave);
      } else {
        setNota({ texto: fallo.mensaje, error: true });
      }
      return;
    }

    setFilas(crearFilasEditables(valorSerializado, "pares"));
    setFijadas(new Set());
    setNota({ texto: "Universidades guardadas." });
    router.refresh();
  }

  return (
    <>
      <Cabecera
        titulo="Universidades"
        descripcion="Lista que ven los equipos al inscribirse. Puedes buscar, agregar o reordenar."
      />

      {contenido.de_ejemplo && (
        <div className="mb-6">
          <Mensaje error>Se ve en la web y todavía es un texto de ejemplo</Mensaje>
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="w-full max-w-md">
          <Campo id="buscar-universidad" etiqueta="Buscar">
            {(p) => (
              <input
                {...p}
                type="search"
                maxLength={100}
                placeholder="Nombre o siglas"
                value={buscar}
                onChange={(e) => {
                  setBuscar(e.target.value);
                  setFijadas(new Set());
                }}
              />
            )}
          </Campo>
        </div>
        <p className="text-sm font-semibold text-claro/80">
          {buscado
            ? `Mostrando ${visibles} de ${cuantos(total, "universidad", "universidades")}`
            : cuantos(total, "universidad", "universidades")}
        </p>
      </div>

      <form onSubmit={guardar} noValidate>
        <Tarjeta>
          <EditorFilas
            id={contenido.clave}
            etiqueta={contenido.etiqueta || "Universidades"}
            formato="pares"
            columnas={columnas}
            maximo={contenido.maximo}
            filas={filas}
            cambiarFilas={cambiarFilas}
            alEditarFila={(filaId) => {
              if (!buscado) return;
              setFijadas((prev) => {
                if (prev.has(filaId)) return prev;
                const copia = new Set(prev);
                copia.add(filaId);
                return copia;
              });
            }}
            filtro={buscar}
            fijadas={fijadas}
            erroresFila={erroresFila}
            error={errorServidor}
            ayuda={contenido.ayuda || undefined}
            vacioFiltrado={
              <div className="space-y-3 rounded-xl border border-dashed border-brillo/40 px-4 py-6 text-center">
                <p className="font-semibold">Ninguna universidad coincide con «{buscar.trim()}».</p>
                <Boton
                  tono="claro"
                  onClick={() => {
                    setBuscar("");
                    setFijadas(new Set());
                  }}
                >
                  Quitar búsqueda
                </Boton>
              </div>
            }
          />
        </Tarjeta>

        <BarraGuardar hay={conCambios} ocupado={ocupado} nota={nota} descartar={descartar} />
      </form>
    </>
  );
}
