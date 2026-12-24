"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CampoFecha } from "@/components/CampoFecha";
import { Cabecera, Etiqueta, Vacio } from "@/components/panel";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { Acciones, Confirmar, Lateral } from "@/components/Ventanas";
import { api, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { enfocar, useErrores } from "@/lib/errores";
import { aCampoFecha, cuantos, deCampoFecha, fechaCorta, fechaHora } from "@/lib/formato";
import type { Errores } from "@/lib/validar";

type Aviso = Esquemas["AvisoAdmin"];
type Alcance = Esquemas["Alcance"];
type EntradaAviso = Esquemas["EntradaAviso"];

function estadoDe(aviso: Aviso): { texto: string; tono: "bien" | "atencion" | "neutro" } {
  if (aviso.publicado_en) return { texto: "Publicado", tono: "bien" };
  if (aviso.programado_para) return { texto: `Programado para ${fechaCorta(aviso.programado_para)}`, tono: "atencion" };
  return { texto: "Borrador", tono: "neutro" };
}

export function ListaAvisos({ avisos, alcance }: { avisos: Aviso[]; alcance: Alcance }) {
  const router = useRouter();
  const [formulario, setFormulario] = useState<Aviso | "nuevo" | null>(null);
  const [borrando, setBorrando] = useState<Aviso | null>(null);
  const [resultado, setResultado] = useState<string | null>(null);

  function listo(mensaje: string) {
    setResultado(mensaje);
    setFormulario(null);
    router.refresh();
  }

  return (
    <>
      <Cabecera titulo="Avisos" descripcion="Mensajes para los equipos. Se ven en su página y pueden salir por correo.">
        <Boton onClick={() => setFormulario("nuevo")}>+ Nuevo aviso</Boton>
      </Cabecera>

      {resultado && (
        <div className="mb-6">
          <Mensaje>{resultado}</Mensaje>
        </div>
      )}

      {avisos.length === 0 ? (
        <Vacio titulo="Todavía no hay avisos">
          <p>Crea uno para compartir horarios, cambios o recordatorios con los equipos.</p>
          <Boton onClick={() => setFormulario("nuevo")}>+ Nuevo aviso</Boton>
        </Vacio>
      ) : (
        <>
          <div className="space-y-4">
            {avisos.map((aviso) => {
              const estado = estadoDe(aviso);
              return (
                <article
                  key={aviso.id}
                  className="rounded-2xl border border-brillo/40 bg-marino/70 p-5 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 pt-1 text-xl font-bold break-words text-claro">{aviso.titulo}</h2>
                    <Acciones
                      de={aviso.titulo}
                      acciones={[
                        { nombre: "Editar", hacer: () => setFormulario(aviso) },
                        { nombre: "Eliminar", peligro: true, hacer: () => setBorrando(aviso) },
                      ]}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Etiqueta tono={estado.tono}>{estado.texto}</Etiqueta>
                    <p className="text-sm text-claro/75">
                      {aviso.solo_confirmados ? "Solo confirmados" : "Todos los equipos"}
                      {" · "}
                      {aviso.autor}
                      {aviso.publicado_en && (
                        <>
                          {" · "}
                          <time dateTime={aviso.publicado_en}>{fechaHora(aviso.publicado_en)}</time>
                        </>
                      )}
                    </p>
                  </div>
                  <p className="mt-4 break-words whitespace-pre-line text-claro/90">{aviso.cuerpo}</p>
                </article>
              );
            })}
          </div>
          <p className="mt-4 text-sm text-claro/75">{cuantos(avisos.length, "aviso", "avisos")}</p>
        </>
      )}

      {formulario && (
        <FormularioAviso
          aviso={formulario === "nuevo" ? null : formulario}
          alcance={alcance}
          cerrar={() => setFormulario(null)}
          listo={listo}
        />
      )}

      <Confirmar
        titulo="Eliminar aviso"
        abierto={borrando !== null}
        cerrar={() => setBorrando(null)}
        accion="Eliminar"
        tono="peligro"
        hacer={async () => {
          const fallo = await enviar(
            api.DELETE("/api/admin/avisos/{aviso_id}", { params: { path: { aviso_id: borrando!.id } } }),
          );
          if (!fallo) {
            setResultado("Aviso eliminado.");
            router.refresh();
          }
          return fallo;
        }}
      >
        <p>Dejará de verse en la página de los equipos. Los correos ya enviados no se pueden retirar.</p>
      </Confirmar>
    </>
  );
}

function FormularioAviso({
  aviso,
  alcance,
  cerrar,
  listo,
}: {
  aviso: Aviso | null;
  alcance: Alcance;
  cerrar: () => void;
  listo: (mensaje: string) => void;
}) {
  const yaPublicado = Boolean(aviso?.publicado_en);
  const inicial = {
    titulo: aviso?.titulo ?? "",
    cuerpo: aviso?.cuerpo ?? "",
    soloConfirmados: aviso?.solo_confirmados ?? false,
    enviarCorreo: yaPublicado ? false : (aviso?.enviar_correo ?? false),
    cuando: !yaPublicado && aviso?.programado_para ? ("programar" as const) : ("ahora" as const),
    programadoPara: !yaPublicado && aviso?.programado_para ? aCampoFecha(aviso.programado_para) : "",
  };

  const [titulo, setTitulo] = useState(inicial.titulo);
  const [cuerpo, setCuerpo] = useState(inicial.cuerpo);
  const [soloConfirmados, setSoloConfirmados] = useState(inicial.soloConfirmados);
  const [enviarCorreo, setEnviarCorreo] = useState(inicial.enviarCorreo);
  const [cuando, setCuando] = useState<"ahora" | "programar">(inicial.cuando);
  const [programadoPara, setProgramadoPara] = useState(inicial.programadoPara);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const todos: Errores = {};
  const largoTitulo = titulo.trim().length;
  if (largoTitulo < 3 || largoTitulo > 80) todos.titulo = "Escribe un título de 3 a 80 caracteres.";
  const largoCuerpo = cuerpo.trim().length;
  if (largoCuerpo < 3 || largoCuerpo > 2000) todos.cuerpo = "Escribe el contenido, de 3 a 2000 caracteres.";
  if (!yaPublicado && cuando === "programar" && !programadoPara) {
    todos.programado_para = "Elige la fecha y hora para publicar.";
  }

  const { errores, tocar, limpiar, delServidor, comprobar } = useErrores(todos);

  const conCambios =
    titulo !== inicial.titulo ||
    cuerpo !== inicial.cuerpo ||
    soloConfirmados !== inicial.soloConfirmados ||
    enviarCorreo !== inicial.enviarCorreo ||
    cuando !== inicial.cuando ||
    programadoPara !== inicial.programadoPara;

  const cantidad = soloConfirmados ? alcance.confirmados : alcance.todos;

  const camposEnLinea = new Set(["titulo", "cuerpo", ...(!yaPublicado && cuando === "programar" ? ["programado_para"] : [])]);

  async function guardar(cuerpoEnvio: EntradaAviso, mensajeExito: string, desdeConfirmar = false): Promise<ErrorApi | null> {
    setOcupado(true);
    setFallo(null);
    const error = await enviar(
      aviso
        ? api.PATCH("/api/admin/avisos/{aviso_id}", {
            params: { path: { aviso_id: aviso.id } },
            body: cuerpoEnvio,
          })
        : api.POST("/api/admin/avisos", { body: cuerpoEnvio }),
    );
    setOcupado(false);
    if (!error) {
      listo(mensajeExito);
      return null;
    }
    if (error.campo && camposEnLinea.has(error.campo)) {
      delServidor(error);
      setTimeout(() => enfocar(error.campo!), 0);
    } else if (!desdeConfirmar) {
      setFallo(error.mensaje);
    }
    return error;
  }

  async function guardarBorrador() {
    const invalidos = (["titulo", "cuerpo"] as const).filter((campo) => todos[campo]);
    tocar("titulo", "cuerpo");
    if (invalidos.length > 0) return enfocar(invalidos[0]);
    await guardar(
      {
        titulo,
        cuerpo,
        solo_confirmados: soloConfirmados,
        enviar_correo: yaPublicado ? false : enviarCorreo,
        publicar: false,
        programado_para: null,
      },
      yaPublicado ? "El aviso dejó de verse en la página de los equipos." : "Borrador guardado.",
    );
  }

  async function alEnviar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!comprobar()) return;
    if (yaPublicado) {
      await guardar(
        {
          titulo,
          cuerpo,
          solo_confirmados: soloConfirmados,
          enviar_correo: enviarCorreo,
          publicar: true,
          programado_para: null,
        },
        "Cambios guardados.",
      );
      return;
    }
    setFallo(null);
    setConfirmando(true);
  }

  const esProgramado = !yaPublicado && cuando === "programar";
  const textoEquipos = cuantos(cantidad, "equipo", "equipos");
  const textoCorreos =
    enviarCorreo && cantidad > 0
      ? cantidad === 1
        ? "se enviará 1 correo"
        : `se enviarán ${cantidad} correos`
      : "no se enviará ningún correo";

  return (
    <>
      <Lateral
        titulo={aviso ? "Editar aviso" : "Nuevo aviso"}
        abierto
        cerrar={cerrar}
        conCambios={conCambios}
        pie={
          <>
            <Boton tono="claro" disabled={ocupado} onClick={() => void guardarBorrador()}>
              {yaPublicado ? "Quitar de la página" : "Guardar borrador"}
            </Boton>
            <Boton type="submit" form="aviso" disabled={ocupado || (yaPublicado && !conCambios)}>
              {ocupado ? "Guardando…" : yaPublicado ? "Guardar cambios" : esProgramado ? "Programar…" : "Publicar…"}
            </Boton>
          </>
        }
      >
        <form id="aviso" onSubmit={alEnviar} noValidate className="space-y-5">
          <Campo id="titulo" etiqueta="Título" cuenta={[titulo.length, 80]} error={errores.titulo}>
            {(p) => (
              <input
                {...p}
                maxLength={80}
                value={titulo}
                onChange={(e) => {
                  setTitulo(e.target.value);
                  limpiar("titulo");
                  setFallo(null);
                }}
                onBlur={() => tocar("titulo")}
              />
            )}
          </Campo>

          <Campo id="cuerpo" etiqueta="Contenido" cuenta={[cuerpo.length, 2000]} error={errores.cuerpo}>
            {(p) => (
              <textarea
                {...p}
                rows={6}
                maxLength={2000}
                value={cuerpo}
                onChange={(e) => {
                  setCuerpo(e.target.value);
                  limpiar("cuerpo");
                  setFallo(null);
                }}
                onBlur={() => tocar("cuerpo")}
              />
            )}
          </Campo>

          <fieldset className="space-y-1">
            <legend className="mb-1 font-semibold">Destinatarios</legend>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="destinatarios"
                className="size-5 shrink-0 accent-ambar"
                checked={!soloConfirmados}
                onChange={() => {
                  setSoloConfirmados(false);
                  setFallo(null);
                }}
              />
              <span>Todos los equipos ({alcance.todos})</span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="radio"
                name="destinatarios"
                className="size-5 shrink-0 accent-ambar"
                checked={soloConfirmados}
                onChange={() => {
                  setSoloConfirmados(true);
                  setFallo(null);
                }}
              />
              <span>Solo confirmados ({alcance.confirmados})</span>
            </label>
          </fieldset>

          <div className="space-y-1">
            <label htmlFor="enviar_correo" className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                id="enviar_correo"
                type="checkbox"
                className="size-5 shrink-0 accent-ambar"
                checked={enviarCorreo}
                onChange={(e) => {
                  setEnviarCorreo(e.target.checked);
                  setFallo(null);
                }}
              />
              <span>Enviar también por correo</span>
            </label>
            {yaPublicado && enviarCorreo && (
              <p className="text-sm text-claro/80">
                Solo se enviará a los equipos que todavía no recibieron este aviso por correo.
              </p>
            )}
          </div>

          {!yaPublicado && (
            <fieldset className="space-y-2">
              <legend className="mb-1 font-semibold">Cuándo</legend>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="cuando"
                  className="size-5 shrink-0 accent-ambar"
                  checked={cuando === "ahora"}
                  onChange={() => {
                    setCuando("ahora");
                    limpiar("programado_para", true);
                    setFallo(null);
                  }}
                />
                <span>Publicar ahora</span>
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="cuando"
                  className="size-5 shrink-0 accent-ambar"
                  checked={cuando === "programar"}
                  onChange={() => {
                    setCuando("programar");
                    setFallo(null);
                  }}
                />
                <span>Programar</span>
              </label>
              {cuando === "programar" && (
                <div className="pt-2">
                  <CampoFecha
                    id="programado_para"
                    etiqueta="Fecha y hora (Ecuador)"
                    conHora
                    valor={programadoPara}
                    cambiar={(valor) => {
                      setProgramadoPara(valor);
                      limpiar("programado_para");
                      setFallo(null);
                    }}
                    alSalir={() => tocar("programado_para")}
                    error={errores.programado_para}
                  />
                </div>
              )}
            </fieldset>
          )}

          <section className="space-y-2 rounded-lg border border-brillo/40 bg-marino/50 p-4">
            <h3 className="text-sm font-semibold text-claro/75">Vista previa para los equipos</h3>
            <article className="border-l-4 border-ambar pl-4">
              <h4 className="font-bold break-words">{titulo.trim() || "Título del aviso"}</h4>
              <p className="mt-1 break-words whitespace-pre-line text-claro/90">
                {cuerpo.trim() || "Aquí aparecerá el contenido del aviso."}
              </p>
            </article>
          </section>

          {fallo && <Mensaje error>{fallo}</Mensaje>}
        </form>
      </Lateral>

      <Confirmar
        titulo={esProgramado ? "Programar aviso" : "Publicar aviso"}
        abierto={confirmando}
        cerrar={() => setConfirmando(false)}
        accion={esProgramado ? "Programar" : "Publicar"}
        hacer={async () => {
          const error = await guardar(
            {
              titulo,
              cuerpo,
              solo_confirmados: soloConfirmados,
              enviar_correo: enviarCorreo,
              publicar: !esProgramado,
              programado_para: esProgramado ? deCampoFecha(programadoPara) : null,
            },
            esProgramado ? "Aviso programado." : "Aviso publicado.",
            true,
          );
          if (error?.campo && camposEnLinea.has(error.campo)) return null;
          return error;
        }}
      >
        <p>
          {esProgramado && programadoPara
            ? `Se publicará el ${fechaHora(deCampoFecha(programadoPara))} para ${textoEquipos} y ${textoCorreos}.`
            : `Se publicará para ${textoEquipos} y ${textoCorreos}.`}
        </p>
        {enviarCorreo && cantidad > 0 && (
          <p className="text-sm text-claro/80">Cada equipo recibe un solo correo, en el de su líder.</p>
        )}
      </Confirmar>
    </>
  );
}
