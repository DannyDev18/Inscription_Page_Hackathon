"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BarraGuardar } from "@/components/BarraGuardar";
import { CampoFecha } from "@/components/CampoFecha";
import { Cabecera, Tarjeta } from "@/components/panel";
import { Campo, Mensaje } from "@/components/ui";
import { Confirmar } from "@/components/Ventanas";
import { api, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { enfocar, useErrores } from "@/lib/errores";
import { aCampoFecha, deCampoFecha, dinero, fechaHora } from "@/lib/formato";
import {
  type ClaveFecha,
  type FormularioEvento,
  formatearDolares,
  leerCentavos,
  validarFechasYCosto,
} from "./validarFechas";

type DatosEvento = Esquemas["DatosEvento"];
type Fase = Esquemas["EventoPublico"]["fase"];

const CAMPOS_FECHA: ClaveFecha[] = [
  "inscripcion_abre",
  "inscripcion_cierra",
  "inicia",
  "entrega_cierra",
  "termina",
];

function aFormulario(datos: DatosEvento | null): FormularioEvento {
  return {
    inscripcion_abre: datos ? aCampoFecha(datos.inscripcion_abre) : "",
    inscripcion_cierra: datos ? aCampoFecha(datos.inscripcion_cierra) : "",
    inicia: datos ? aCampoFecha(datos.inicia) : "",
    entrega_cierra: datos ? aCampoFecha(datos.entrega_cierra) : "",
    termina: datos ? aCampoFecha(datos.termina) : "",
    costo: datos ? formatearDolares(datos.costo_centavos) : "",
    min_integrantes: String(datos?.min_integrantes ?? 1),
    max_integrantes: String(datos?.max_integrantes ?? 5),
  };
}

export function FormularioFechas({
  datos,
  fase,
  faltanTextos,
}: {
  datos: DatosEvento | null;
  fase: Fase;
  faltanTextos: string[];
}) {
  const router = useRouter();
  const inicial = aFormulario(datos);
  const [form, setForm] = useState<FormularioEvento>(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [nota, setNota] = useState<{ texto: string; error?: boolean } | null>(null);
  const [confirmando, setConfirmando] = useState(false);

  const todos = validarFechasYCosto(form);
  const { errores, tocar, limpiar, delServidor, comprobar } = useErrores(todos);

  const conCambios = datos
    ? CAMPOS_FECHA.some((campo) => form[campo] !== inicial[campo]) ||
      leerCentavos(form.costo) !== datos.costo_centavos ||
      form.min_integrantes.trim() !== inicial.min_integrantes ||
      form.max_integrantes.trim() !== inicial.max_integrantes
    : JSON.stringify(form) !== JSON.stringify(inicial);

  const centavosActuales = leerCentavos(form.costo);
  const soloUno = form.min_integrantes.trim() === "1";
  const cambioEntregaEnEvento =
    fase === "evento" && Boolean(datos) && form.entrega_cierra !== inicial.entrega_cierra;
  const cambioInscripcionAbierta =
    fase === "inscripcion" &&
    Boolean(datos) &&
    (form.inscripcion_abre !== inicial.inscripcion_abre || form.inscripcion_cierra !== inicial.inscripcion_cierra);

  function cambiarFecha(campo: ClaveFecha, valor: string) {
    const siguiente = { ...form, [campo]: valor };
    setForm(siguiente);
    limpiar(campo);
    setNota(null);
    const conValor = CAMPOS_FECHA.filter((c) => c === campo || Boolean(siguiente[c]));
    tocar(...conValor);
  }

  function cambiarNumero(campo: "costo" | "min_integrantes" | "max_integrantes", valor: string) {
    const siguiente = { ...form, [campo]: valor };
    setForm(siguiente);
    limpiar(campo === "costo" ? "costo_centavos" : campo);
    setNota(null);
    if (campo === "min_integrantes" && siguiente.max_integrantes.trim()) tocar("max_integrantes");
    if (campo === "max_integrantes" && siguiente.min_integrantes.trim()) tocar("min_integrantes");
  }

  function descartar() {
    setForm(inicial);
    setNota(null);
    delServidor(null);
    for (const campo of [...CAMPOS_FECHA, "costo_centavos", "min_integrantes", "max_integrantes"]) {
      limpiar(campo, true);
    }
  }

  async function enviarCambios(): Promise<ErrorApi | null> {
    const centavos = leerCentavos(form.costo);
    const min = Number(form.min_integrantes.trim());
    const max = Number(form.max_integrantes.trim());
    if (centavos === null) return null;

    const body: DatosEvento = {
      inscripcion_abre: deCampoFecha(form.inscripcion_abre),
      inscripcion_cierra: deCampoFecha(form.inscripcion_cierra),
      inicia: deCampoFecha(form.inicia),
      entrega_cierra: deCampoFecha(form.entrega_cierra),
      termina: deCampoFecha(form.termina),
      costo_centavos: centavos,
      min_integrantes: min,
      max_integrantes: max,
    };

    setOcupado(true);
    setNota(null);
    const fallo = await enviar(api.PATCH("/api/admin/evento", { body }));
    setOcupado(false);

    if (fallo) {
      if (fallo.campo) {
        delServidor(fallo);
        setConfirmando(false);
        enfocar(fallo.campo);
        return null;
      }
      if (!confirmando) setNota({ texto: fallo.mensaje, error: true });
      return fallo;
    }

    setForm({
      ...form,
      costo: formatearDolares(centavos),
      min_integrantes: String(min),
      max_integrantes: String(max),
    });
    setNota({ texto: "Fechas y costo guardados." });
    router.refresh();
    return null;
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!comprobar()) return;
    if (cambioInscripcionAbierta) {
      setConfirmando(true);
      return;
    }
    await enviarCambios();
  }

  return (
    <>
      <Cabecera
        titulo="Fechas y costo"
        descripcion="Define el calendario del evento, el costo de inscripción y el tamaño de los equipos."
      />

      <form onSubmit={guardar} noValidate className="max-w-3xl space-y-6">
        <Tarjeta
          titulo="Fechas"
          descripcion="Hora de Ecuador (UTC-5). Las inscripciones y las entregas abren y cierran solas a la hora indicada."
        >
          <div className="space-y-5">
            {faltanTextos.length > 0 && (
              <Mensaje error>
                Falta publicar: {faltanTextos.join(", ")}. Las inscripciones abren solas a la hora indicada, aunque
                falten.{" "}
                <Link href="/admin/contenido?ver=pendientes" className="font-semibold underline underline-offset-4">
                  Ver pendientes
                </Link>
              </Mensaje>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              <CampoFecha
                id="inscripcion_abre"
                etiqueta="Apertura de inscripciones"
                conHora
                valor={form.inscripcion_abre}
                cambiar={(valor) => cambiarFecha("inscripcion_abre", valor)}
                alSalir={() => tocar("inscripcion_abre")}
                ayuda="Hora de Ecuador"
                error={errores.inscripcion_abre}
              />
              <CampoFecha
                id="inscripcion_cierra"
                etiqueta="Cierre de inscripciones"
                conHora
                valor={form.inscripcion_cierra}
                cambiar={(valor) => cambiarFecha("inscripcion_cierra", valor)}
                alSalir={() => tocar("inscripcion_cierra")}
                ayuda="Hora de Ecuador"
                error={errores.inscripcion_cierra}
              />
              <CampoFecha
                id="inicia"
                etiqueta="Inicio del evento"
                conHora
                valor={form.inicia}
                cambiar={(valor) => cambiarFecha("inicia", valor)}
                alSalir={() => tocar("inicia")}
                ayuda="Hora de Ecuador"
                error={errores.inicia}
              />
              <CampoFecha
                id="entrega_cierra"
                etiqueta="Cierre de entregas"
                conHora
                valor={form.entrega_cierra}
                cambiar={(valor) => cambiarFecha("entrega_cierra", valor)}
                alSalir={() => tocar("entrega_cierra")}
                ayuda="Hora de Ecuador"
                error={errores.entrega_cierra}
              />
              <CampoFecha
                id="termina"
                etiqueta="Fin del evento"
                conHora
                valor={form.termina}
                cambiar={(valor) => cambiarFecha("termina", valor)}
                alSalir={() => tocar("termina")}
                ayuda="Hora de Ecuador"
                error={errores.termina}
              />
            </div>

            {cambioEntregaEnEvento && (
              <Mensaje>
                Si cambias el cierre de entregas ahora, los equipos confirmados verán un aviso con la nueva hora.
              </Mensaje>
            )}
          </div>
        </Tarjeta>

        <Tarjeta titulo="Costo y tamaño del equipo">
          <div className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-3">
              <Campo
                id="costo_centavos"
                etiqueta="Costo en dólares"
                ayuda={
                  centavosActuales !== null
                    ? `Se mostrará como ${dinero(centavosActuales)}.`
                    : "0 o más, con hasta dos decimales."
                }
                error={errores.costo_centavos}
              >
                {(p) => (
                  <input
                    {...p}
                    type="text"
                    inputMode="decimal"
                    maxLength={12}
                    placeholder="0.00"
                    value={form.costo}
                    onChange={(e) => cambiarNumero("costo", e.target.value)}
                    onBlur={() => tocar("costo_centavos")}
                  />
                )}
              </Campo>

              <Campo
                id="min_integrantes"
                etiqueta="Mínimo de personas"
                ayuda="De 1 a 5."
                error={errores.min_integrantes}
              >
                {(p) => (
                  <input
                    {...p}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={form.min_integrantes}
                    onChange={(e) => cambiarNumero("min_integrantes", e.target.value)}
                    onBlur={() => tocar("min_integrantes")}
                  />
                )}
              </Campo>

              <Campo
                id="max_integrantes"
                etiqueta="Máximo de personas"
                ayuda="De 1 a 5."
                error={errores.max_integrantes}
              >
                {(p) => (
                  <input
                    {...p}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={form.max_integrantes}
                    onChange={(e) => cambiarNumero("max_integrantes", e.target.value)}
                    onBlur={() => tocar("max_integrantes")}
                  />
                )}
              </Campo>
            </div>

            {soloUno && <Mensaje>Una persona sola podrá inscribirse como equipo.</Mensaje>}
          </div>
        </Tarjeta>

        <BarraGuardar hay={conCambios} ocupado={ocupado} nota={nota} descartar={descartar} />
      </form>

      <Confirmar
        titulo="Cambiar fechas con inscripciones abiertas"
        abierto={confirmando}
        cerrar={() => setConfirmando(false)}
        accion="Guardar cambios"
        hacer={enviarCambios}
      >
        <p>Las inscripciones ya están abiertas. Al guardar, el nuevo horario se aplicará de inmediato.</p>
        {form.inscripcion_abre !== inicial.inscripcion_abre && form.inscripcion_abre && (
          <p className="text-sm text-claro/85">
            Nueva apertura: <strong>{fechaHora(deCampoFecha(form.inscripcion_abre))}</strong>
          </p>
        )}
        {form.inscripcion_cierra !== inicial.inscripcion_cierra && form.inscripcion_cierra && (
          <p className="text-sm text-claro/85">
            Nuevo cierre: <strong>{fechaHora(deCampoFecha(form.inscripcion_cierra))}</strong>
          </p>
        )}
      </Confirmar>
    </>
  );
}
