"use client";

import { useState } from "react";
import { Button, ComboBox, Input, Label, ListBox, Popover } from "react-aria-components";
import { normalizar } from "@/lib/validar";
import { claseLista, Fila, Flecha } from "./Elegir";
import { Campo, claseEntrada, descrito, Notas } from "./ui";

export type Catalogo = { titulo: string; detalle: string }[];

const OTRA = "Otra universidad";
const AYUDA = "Busca por nombre o por siglas, como UTA.";

/** Se busca por nombre o siglas y sin tildes. La última opción deja escribir una que no esté en la lista. */
export function Universidad({
  catalogo,
  valor,
  cambiar,
  alSalir,
  error,
}: {
  catalogo: Catalogo;
  valor: string;
  cambiar: (valor: string) => void;
  alSalir: () => void;
  error?: string | null;
}) {
  const enLista = catalogo.some(({ titulo }) => titulo === valor);
  const [otra, setOtra] = useState(Boolean(valor) && !enLista);
  const [texto, setTexto] = useState(otra ? OTRA : valor);

  const elegida = otra ? OTRA : enLista ? valor : null;
  // Con algo ya elegido se ofrece la lista entera; al escribir, solo lo que coincide
  const buscado = texto === elegida ? "" : normalizar(texto);
  const opciones = [
    ...catalogo.filter(({ titulo, detalle }) => normalizar(`${titulo} ${detalle}`).includes(buscado)),
    { titulo: OTRA, detalle: "" },
  ];

  function elegir(titulo: string) {
    setOtra(titulo === OTRA);
    setTexto(titulo);
    cambiar(titulo === OTRA ? "" : titulo);
    if (titulo === OTRA) requestAnimationFrame(() => document.getElementById("universidad")?.focus());
  }

  /** Quien escribe el nombre o las siglas completas no tiene por qué pulsar la opción. */
  function salir() {
    const exacta = catalogo.find(({ titulo, detalle }) => buscado && [titulo, detalle].some((t) => normalizar(t) === buscado));
    if (exacta) elegir(exacta.titulo);
    alSalir();
  }

  const errorLista = otra ? null : error;
  return (
    <div className="space-y-5">
      <div>
        <ComboBox
          data-campo="universidad"
          items={opciones.map((opcion) => ({ ...opcion, id: opcion.titulo }))}
          value={elegida}
          onChange={(nueva) => nueva !== null && elegir(String(nueva))}
          inputValue={texto}
          onInputChange={(nuevo) => {
            setTexto(nuevo);
            if (nuevo !== elegida && elegida) {
              setOtra(false);
              cambiar("");
            }
          }}
          onBlur={salir}
          allowsCustomValue
          menuTrigger="focus"
          isInvalid={Boolean(errorLista)}
          aria-describedby={descrito("universidad", AYUDA, errorLista)}
        >
          <Label className="mb-1 block font-semibold">Universidad</Label>
          <div className="relative">
            <Input className={`${claseEntrada} pr-12`} maxLength={120} placeholder="Escribe o elige de la lista" />
            <Button aria-label="Ver la lista" className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center">
              <Flecha />
            </Button>
          </div>
          <Popover className="w-(--trigger-width)">
            <ListBox<{ id: string; titulo: string; detalle: string }> className={claseLista}>
              {({ id, titulo, detalle }) => <Fila id={id} nombre={titulo} detalle={detalle} />}
            </ListBox>
          </Popover>
        </ComboBox>
        <Notas id="universidad" ayuda={AYUDA} error={errorLista} />
      </div>
      {otra && (
        <Campo id="universidad" etiqueta="Nombre de tu universidad" error={error}>
          {(p) => (
            <input {...p} value={valor} maxLength={120} autoComplete="organization" onChange={(e) => cambiar(e.target.value)} onBlur={alSalir} />
          )}
        </Campo>
      )}
    </div>
  );
}
