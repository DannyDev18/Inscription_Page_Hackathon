"use client";

import { parseDate, parseDateTime } from "@internationalized/date";
import type { ReactNode } from "react";
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DatePicker,
  DateSegment,
  Dialog,
  Group,
  Heading,
  Label,
  Popover,
} from "react-aria-components";
import { claseEntrada, descrito, Notas } from "./ui";

/**
 * Fecha, o fecha y hora, en hora de Ecuador. El valor es "2027-01-19" o "2027-01-19T08:00", y vacío si falta.
 * Para pasar de la fecha de la API a este valor están aCampoFecha y deCampoFecha.
 */
export function CampoFecha({
  id,
  etiqueta,
  valor,
  cambiar,
  alSalir,
  conHora = false,
  minimo,
  maximo,
  ayuda,
  error,
}: {
  id: string;
  etiqueta: ReactNode;
  valor: string;
  cambiar: (valor: string) => void;
  alSalir?: () => void;
  conHora?: boolean;
  minimo?: string;
  maximo?: string;
  ayuda?: ReactNode;
  error?: string | null;
}) {
  const leer = (texto?: string) => (texto ? (conHora ? parseDateTime(texto) : parseDate(texto)) : null);
  return (
    <div>
      <DatePicker
        data-campo={id}
        value={leer(valor)}
        onChange={(nuevo) => cambiar(nuevo ? nuevo.toString().slice(0, conHora ? 16 : 10) : "")}
        onBlur={alSalir}
        granularity={conHora ? "minute" : "day"}
        hourCycle={24}
        shouldForceLeadingZeros
        minValue={leer(minimo)}
        maxValue={leer(maximo)}
        isInvalid={Boolean(error)}
        aria-describedby={descrito(id, ayuda, error)}
      >
        <Label className="mb-1 block font-semibold">{etiqueta}</Label>
        <Group className={`${claseEntrada} flex min-h-11 max-w-xs items-center py-0 pr-0 ${error ? "border-alerta" : ""}`}>
          <DateInput className="flex grow items-center">
            {(parte) => (
              <DateSegment
                segment={parte}
                className="rounded px-0.5 tabular-nums outline-none data-focused:bg-ambar data-focused:text-noche data-placeholder:text-claro/75"
              />
            )}
          </DateInput>
          <Button aria-label="Abrir el calendario" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 fill-none stroke-ambar stroke-[1.6]">
              <path d="M3 5h14v12H3zM3 9h14M7 2.5V6M13 2.5V6" />
            </svg>
          </Button>
        </Group>
        <Popover>
          <Dialog className="rounded-lg border-2 border-brillo bg-marino p-4 text-claro shadow-2xl shadow-noche outline-none">
            <Calendar>
              <header className="mb-3 flex items-center justify-between gap-2">
                <Button slot="previous" className="size-11 cursor-pointer rounded-full text-2xl text-ambar">
                  ‹
                </Button>
                <Heading className="text-base font-semibold text-claro first-letter:uppercase" />
                <Button slot="next" className="size-11 cursor-pointer rounded-full text-2xl text-ambar">
                  ›
                </Button>
              </header>
              <CalendarGrid className="[&_th]:pb-1 [&_th]:text-sm [&_th]:font-semibold [&_th]:text-claro/75">
                {(fecha) => (
                  <CalendarCell
                    date={fecha}
                    className="grid size-10 cursor-pointer place-items-center rounded-full outline-none data-disabled:cursor-not-allowed data-disabled:opacity-40 data-focus-visible:outline-3 data-focus-visible:outline-ambar data-hovered:bg-indigo data-outside-month:hidden data-selected:bg-ambar data-selected:text-noche data-unavailable:opacity-40"
                  />
                )}
              </CalendarGrid>
            </Calendar>
          </Dialog>
        </Popover>
      </DatePicker>
      <Notas id={id} ayuda={ayuda} error={error} />
    </div>
  );
}
