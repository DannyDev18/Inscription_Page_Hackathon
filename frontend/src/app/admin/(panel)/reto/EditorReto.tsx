"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BarraGuardar } from "@/components/BarraGuardar";
import { ElegirArchivo } from "@/components/ElegirArchivo";
import { Cabecera, Etiqueta, Tarjeta } from "@/components/panel";
import { Reto as VistaReto } from "@/components/Reto";
import { Boton, Campo, claseBoton, Mensaje } from "@/components/ui";
import { Confirmar } from "@/components/Ventanas";
import { api, enviar, type Esquemas, subir } from "@/lib/api/navegador";
import { enfocar, useErrores } from "@/lib/errores";
import { fechaHora, peso } from "@/lib/formato";
import type { Errores } from "@/lib/validar";

type RetoAdmin = Esquemas["RetoAdmin"];
type ArchivoReto = Esquemas["ArchivoReto"];
type Enlace = Esquemas["Enlace"];

const MAX_ENLACES = 10;
const MAX_ARCHIVOS = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const EXTENSIONES = [".pdf", ".png", ".jpg", ".jpeg", ".zip", ".xlsx", ".docx", ".csv", ".json", ".txt"];

function esHttps(valor: string) {
  try {
    const url = new URL(valor.trim());
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function validarArchivoReto(archivo: File): string | null {
  if (!EXTENSIONES.some((extension) => archivo.name.toLowerCase().endsWith(extension))) {
    return "Sube un PDF, una imagen JPG o PNG, un ZIP, un Excel, un Word, o datos en CSV, JSON o TXT.";
  }
  if (archivo.size > MAX_BYTES) return "El archivo pesa más de 10 MB. Sube uno más liviano.";
  return null;
}

export function EditorReto({
  datos,
  ahora,
  puedeLiberar,
}: {
  datos: RetoAdmin;
  ahora: string;
  puedeLiberar: boolean;
}) {
  const router = useRouter();
  const reto = datos.reto;
  const publicado = Boolean(reto?.liberado_en);
  const inicial = {
    titulo: reto?.titulo ?? "",
    cuerpo: reto?.cuerpo ?? "",
    enlaces: reto?.enlaces ?? [],
    automatico: reto?.automatico ?? false,
  };

  const [titulo, setTitulo] = useState(inicial.titulo);
  const [cuerpo, setCuerpo] = useState(inicial.cuerpo);
  const [enlaces, setEnlaces] = useState<Enlace[]>(inicial.enlaces);
  const [automatico, setAutomatico] = useState(inicial.automatico);
  const [modo, setModo] = useState<"editar" | "vista">("editar");
  const [ocupado, setOcupado] = useState(false);
  const [nota, setNota] = useState<{ texto: string; error?: boolean } | null>(null);
  const [publicando, setPublicando] = useState(false);

  const [archivoNuevo, setArchivoNuevo] = useState<File | null>(null);
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null);
  const [avance, setAvance] = useState<number | null>(null);
  const [mensajeArchivo, setMensajeArchivo] = useState<{ texto: string; error?: boolean } | null>(null);
  const [archivoABorrar, setArchivoABorrar] = useState<ArchivoReto | null>(null);

  const todos: Errores = {};
  const largoTitulo = titulo.trim().length;
  if (largoTitulo < 3 || largoTitulo > 200) todos.titulo = "Escribe un título de 3 a 200 caracteres.";
  const largoCuerpo = cuerpo.trim().length;
  if (largoCuerpo < 3 || largoCuerpo > 50000) todos.cuerpo = "Escribe el texto del reto, de 3 a 50000 caracteres.";
  enlaces.forEach((enlace, i) => {
    const largoNombre = enlace.nombre.trim().length;
    if (largoNombre < 1 || largoNombre > 80) todos[`enlaces.${i}.nombre`] = "Escribe un nombre de hasta 80 caracteres.";
    if (!esHttps(enlace.url)) todos[`enlaces.${i}.url`] = "Escribe un enlace que empiece con https://.";
  });

  const { errores, tocar, limpiar, delServidor, comprobar } = useErrores(todos);

  const conCambios =
    titulo !== inicial.titulo ||
    cuerpo !== inicial.cuerpo ||
    automatico !== inicial.automatico ||
    JSON.stringify(enlaces) !== JSON.stringify(inicial.enlaces);

  const empezo = Boolean(datos.inicia && Date.parse(ahora) >= Date.parse(datos.inicia));
  const motivoBloqueo = !puedeLiberar
    ? "Tu rol no tiene permiso para publicar el reto."
    : !reto
      ? "Guarda el reto primero para poder publicarlo."
      : conCambios
        ? "Guarda o descarta los cambios pendientes antes de publicar."
        : !datos.inicia
          ? "Falta confirmar la fecha de inicio del evento."
          : !empezo
            ? "Podrás publicarlo cuando empiece el evento."
            : null;

  function alCambiar(campo?: string) {
    if (campo) limpiar(campo);
    setNota(null);
  }

  function actualizarEnlace(indice: number, campo: keyof Enlace, valor: string) {
    setEnlaces((actuales) => actuales.map((item, i) => (i === indice ? { ...item, [campo]: valor } : item)));
    limpiar(`enlaces.${indice}.${campo}`);
    limpiar("enlaces");
    setNota(null);
  }

  function quitarEnlace(indice: number) {
    setEnlaces((actuales) => actuales.filter((_, i) => i !== indice));
    limpiar("enlaces", true);
    setNota(null);
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    if (Object.keys(todos).length > 0 && modo === "vista") setModo("editar");
    if (!comprobar()) return;

    const tituloLimpio = titulo.trim();
    const cuerpoLimpio = cuerpo.trim();
    const enlacesLimpios = enlaces.map(({ nombre, url }) => ({ nombre: nombre.trim(), url: url.trim() }));

    setOcupado(true);
    setNota(null);
    const fallo = await enviar(
      api.PUT("/api/admin/reto", {
        body: {
          titulo: tituloLimpio,
          cuerpo: cuerpoLimpio,
          enlaces: enlacesLimpios,
          automatico,
        },
      }),
    );
    setOcupado(false);

    if (fallo) {
      const esCampoEnLinea =
        Boolean(fallo.campo) &&
        (fallo.campo === "titulo" ||
          fallo.campo === "cuerpo" ||
          fallo.campo === "enlaces" ||
          (fallo.campo === "automatico" && !publicado) ||
          /^enlaces\.\d+\.(nombre|url)$/.test(fallo.campo!));
      if (esCampoEnLinea) {
        delServidor(fallo);
        if (modo === "vista" && fallo.campo !== "automatico") setModo("editar");
        enfocar(fallo.campo!);
      } else {
        setNota({ texto: fallo.mensaje, error: true });
      }
      return;
    }

    setTitulo(tituloLimpio);
    setCuerpo(cuerpoLimpio);
    setEnlaces(enlacesLimpios);
    setNota({
      texto: publicado
        ? "Cambios guardados. Los equipos confirmados ya ven la versión actualizada."
        : "Reto guardado.",
    });
    router.refresh();
  }

  async function subirArchivo() {
    if (!archivoNuevo || errorArchivo) return;
    const datosForm = new FormData();
    datosForm.append("archivo", archivoNuevo);
    setMensajeArchivo(null);
    setAvance(0);
    const fallo = await subir("/api/admin/reto/archivos", datosForm, setAvance);
    setAvance(null);
    if (fallo) {
      setErrorArchivo(fallo.mensaje);
      return;
    }
    setArchivoNuevo(null);
    setErrorArchivo(null);
    setMensajeArchivo({ texto: "Archivo subido." });
    router.refresh();
  }

  const archivos = reto?.archivos ?? [];
  const enlacesValidos = enlaces.filter((e) => e.nombre.trim() && esHttps(e.url));

  return (
    <>
      <Cabecera
        titulo="Reto"
        descripcion="Lo que verán los equipos confirmados cuando empiece el evento."
      />

      <div className="space-y-6">
        <form onSubmit={guardar} noValidate className="space-y-6">
          <Tarjeta
            titulo="Publicación"
            accion={
              publicado ? (
                <Etiqueta tono="bien">Publicado</Etiqueta>
              ) : reto ? (
                <Etiqueta tono="atencion">Sin publicar</Etiqueta>
              ) : (
                <Etiqueta tono="neutro">Sin guardar</Etiqueta>
              )
            }
          >
            <div className="space-y-5">
              <div className="space-y-1">
                <p>
                  {datos.inicia
                    ? `${empezo ? "El evento empezó" : "El evento empieza"} el ${fechaHora(datos.inicia)}.`
                    : "Todavía no están confirmadas las fechas del evento."}
                </p>
                <p className="text-sm text-claro/80">
                  {reto?.liberado_en
                    ? `Publicado el ${fechaHora(reto.liberado_en)}.`
                    : reto
                      ? "Todavía no se ha publicado. Solo lo ve el equipo organizador."
                      : "Todavía no hay un reto guardado."}
                </p>
              </div>

              {publicado ? (
                <Mensaje>
                  El reto ya está publicado. Cualquier cambio que guardes se verá de inmediato en la página de los
                  equipos.
                </Mensaje>
              ) : (
                <>
                  <fieldset className="space-y-1">
                    <legend className="mb-1 font-semibold">Cómo publicarlo</legend>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 has-disabled:cursor-not-allowed has-disabled:opacity-60">
                      <input
                        id="automatico"
                        type="radio"
                        name="automatico"
                        className="size-5 shrink-0 accent-ambar"
                        checked={automatico}
                        disabled={!puedeLiberar}
                        onChange={() => {
                          setAutomatico(true);
                          alCambiar("automatico");
                        }}
                      />
                      <span>Publicar solo, a la hora de inicio</span>
                    </label>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 has-disabled:cursor-not-allowed has-disabled:opacity-60">
                      <input
                        type="radio"
                        name="automatico"
                        className="size-5 shrink-0 accent-ambar"
                        checked={!automatico}
                        disabled={!puedeLiberar}
                        onChange={() => {
                          setAutomatico(false);
                          alCambiar("automatico");
                        }}
                      />
                      <span>Lo publico yo</span>
                    </label>
                    {!puedeLiberar && (
                      <p className="text-sm text-claro/75">
                        Tu rol no tiene permiso para publicar el reto ni cambiar esta opción.
                      </p>
                    )}
                    {errores.automatico && <Mensaje error>{errores.automatico}</Mensaje>}
                  </fieldset>

                  <div className="space-y-2 border-t border-brillo/30 pt-4">
                    <Boton disabled={motivoBloqueo !== null || ocupado} onClick={() => setPublicando(true)}>
                      Publicar reto para los equipos
                    </Boton>
                    {motivoBloqueo && <p className="text-sm text-claro/80">{motivoBloqueo}</p>}
                  </div>
                </>
              )}
            </div>
          </Tarjeta>

          <Tarjeta
            titulo="Contenido del reto"
            accion={
              <div role="group" aria-label="Modo de visualización" className="flex flex-wrap gap-2">
                <Boton
                  tono={modo === "editar" ? "principal" : "claro"}
                  aria-pressed={modo === "editar"}
                  onClick={() => setModo("editar")}
                >
                  Editar
                </Boton>
                <Boton
                  tono={modo === "vista" ? "principal" : "claro"}
                  aria-pressed={modo === "vista"}
                  onClick={() => setModo("vista")}
                >
                  Vista previa
                </Boton>
              </div>
            }
          >
            {modo === "editar" ? (
              <div className="space-y-6">
                <Campo id="titulo" etiqueta="Título" cuenta={[titulo.length, 200]} error={errores.titulo}>
                  {(p) => (
                    <input
                      {...p}
                      maxLength={200}
                      value={titulo}
                      onChange={(e) => {
                        setTitulo(e.target.value);
                        alCambiar("titulo");
                      }}
                      onBlur={() => tocar("titulo")}
                    />
                  )}
                </Campo>

                <Campo
                  id="cuerpo"
                  etiqueta="Texto del reto"
                  cuenta={[cuerpo.length, 50000]}
                  ayuda="Formato disponible: # Título, - elemento, **negrita** y enlaces https://."
                  error={errores.cuerpo}
                >
                  {(p) => (
                    <textarea
                      {...p}
                      rows={14}
                      maxLength={50000}
                      value={cuerpo}
                      onChange={(e) => {
                        setCuerpo(e.target.value);
                        alCambiar("cuerpo");
                      }}
                      onBlur={() => tocar("cuerpo")}
                    />
                  )}
                </Campo>

                <fieldset className="space-y-4 border-t border-brillo/30 pt-5">
                  <legend className="font-semibold">Enlaces útiles (máximo {MAX_ENLACES})</legend>

                  {enlaces.length > 0 && (
                    <div className="space-y-4">
                      {enlaces.map((enlace, i) => (
                        <div
                          key={i}
                          className="grid gap-3 rounded-lg border border-brillo/30 bg-noche/40 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] sm:items-start"
                        >
                          <Campo
                            id={`enlaces.${i}.nombre`}
                            etiqueta="Nombre"
                            cuenta={[enlace.nombre.length, 80]}
                            error={errores[`enlaces.${i}.nombre`]}
                          >
                            {(p) => (
                              <input
                                {...p}
                                maxLength={80}
                                value={enlace.nombre}
                                onChange={(e) => actualizarEnlace(i, "nombre", e.target.value)}
                                onBlur={() => tocar(`enlaces.${i}.nombre`)}
                              />
                            )}
                          </Campo>

                          <Campo
                            id={`enlaces.${i}.url`}
                            etiqueta="Enlace"
                            error={errores[`enlaces.${i}.url`]}
                          >
                            {(p) => (
                              <input
                                {...p}
                                type="url"
                                placeholder="https://"
                                value={enlace.url}
                                onChange={(e) => actualizarEnlace(i, "url", e.target.value)}
                                onBlur={() => tocar(`enlaces.${i}.url`)}
                              />
                            )}
                          </Campo>

                          <div className="sm:pt-7">
                            <Boton
                              tono="claro"
                              aria-label={`Quitar enlace ${i + 1}`}
                              onClick={() => quitarEnlace(i)}
                            >
                              Quitar
                            </Boton>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {errores.enlaces && <Mensaje error>{errores.enlaces}</Mensaje>}

                  {enlaces.length < MAX_ENLACES ? (
                    <Boton
                      tono="claro"
                      onClick={() => {
                        setEnlaces([...enlaces, { nombre: "", url: "" }]);
                        setNota(null);
                      }}
                    >
                      + Agregar enlace
                    </Boton>
                  ) : (
                    <p className="text-sm text-claro/75">Ya alcanzaste el máximo de {MAX_ENLACES} enlaces.</p>
                  )}
                </fieldset>
              </div>
            ) : (
              <article className="space-y-4">
                <h3 className="text-2xl font-bold break-words">{titulo.trim() || "Sin título"}</h3>
                {cuerpo.trim() || archivos.length > 0 || enlacesValidos.length > 0 ? (
                  <VistaReto
                    cuerpo={cuerpo}
                    archivos={archivos}
                    enlaces={enlacesValidos}
                    descargas="/api/admin/reto/archivos"
                  />
                ) : (
                  <p className="text-claro/75">Todavía no has escrito el contenido del reto.</p>
                )}
              </article>
            )}
          </Tarjeta>

          <BarraGuardar
            hay={conCambios}
            ocupado={ocupado}
            nota={nota}
            descartar={() => {
              setTitulo(inicial.titulo);
              setCuerpo(inicial.cuerpo);
              setEnlaces(inicial.enlaces);
              setAutomatico(inicial.automatico);
              limpiar("titulo", true);
              limpiar("cuerpo", true);
              limpiar("enlaces", true);
              delServidor(null);
              setNota(null);
            }}
          />
        </form>

        <Tarjeta
          titulo="Archivos"
          descripcion="Se suben y quitan al instante, aparte del botón de guardar. Máximo 10 archivos de hasta 10 MB."
        >
          {!reto ? (
            <p className="text-claro/80">Guarda el reto primero para poder subir archivos.</p>
          ) : (
            <div className="space-y-6">
              {mensajeArchivo && <Mensaje error={mensajeArchivo.error}>{mensajeArchivo.texto}</Mensaje>}

              {archivos.length > 0 ? (
                <ul className="divide-y divide-brillo/30">
                  {archivos.map((archivo) => (
                    <li
                      key={archivo.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold break-all">{archivo.nombre}</p>
                        <p className="text-sm text-claro/75">{peso(archivo.tamano_bytes)}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={`/api/admin/reto/archivos/${encodeURIComponent(archivo.id)}`}
                          download
                          className={claseBoton("claro")}
                        >
                          Descargar
                        </a>
                        <Boton tono="peligro" onClick={() => setArchivoABorrar(archivo)}>
                          Quitar
                        </Boton>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-claro/75">Todavía no hay archivos adjuntos.</p>
              )}

              {archivos.length < MAX_ARCHIVOS ? (
                <div className="space-y-4 border-t border-brillo/30 pt-5">
                  <ElegirArchivo
                    id="archivo-reto"
                    etiqueta="Archivo nuevo"
                    ayuda="PDF, JPG, PNG, ZIP, Excel (.xlsx), Word (.docx), CSV, JSON o TXT. Hasta 10 MB."
                    acepta={EXTENSIONES.join(",")}
                    archivo={archivoNuevo}
                    error={errorArchivo}
                    elegir={(nuevo) => {
                      setArchivoNuevo(nuevo);
                      setMensajeArchivo(null);
                      setErrorArchivo(nuevo ? validarArchivoReto(nuevo) : null);
                    }}
                  />

                  {avance !== null && (
                    <div className="space-y-1">
                      <div
                        role="progressbar"
                        aria-valuenow={avance}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label="Avance de la subida"
                        className="h-2 w-full overflow-hidden rounded-full bg-noche"
                      >
                        <div className="h-full bg-ambar transition-all" style={{ width: `${avance}%` }} />
                      </div>
                      <p className="text-sm text-claro/80 tabular-nums">Subiendo: {avance} %</p>
                    </div>
                  )}

                  {archivoNuevo && (
                    <Boton disabled={avance !== null || Boolean(errorArchivo)} onClick={() => void subirArchivo()}>
                      {avance === null ? "Subir archivo" : `Subiendo: ${avance} %`}
                    </Boton>
                  )}
                </div>
              ) : (
                <p className="border-t border-brillo/30 pt-4 text-sm text-claro/80">
                  Ya alcanzaste el máximo de {MAX_ARCHIVOS} archivos. Quita uno para subir otro.
                </p>
              )}
            </div>
          )}
        </Tarjeta>
      </div>

      <Confirmar
        titulo="Publicar reto para los equipos"
        abierto={publicando}
        cerrar={() => setPublicando(false)}
        accion="Publicar reto"
        hacer={async () => {
          const fallo = await enviar(api.POST("/api/admin/reto/liberar"));
          if (!fallo) {
            setNota({ texto: "Reto publicado. Se enviará un correo a los equipos confirmados." });
            router.refresh();
          }
          return fallo;
        }}
      >
        <p>
          {datos.confirmados === 1
            ? "Lo verá 1 equipo confirmado y se le enviará un correo. No se puede deshacer."
            : `Lo verán ${datos.confirmados} equipos confirmados y se les enviará un correo. No se puede deshacer.`}
        </p>
      </Confirmar>

      <Confirmar
        titulo="Quitar archivo"
        abierto={archivoABorrar !== null}
        cerrar={() => setArchivoABorrar(null)}
        accion="Quitar"
        tono="peligro"
        hacer={async () => {
          const fallo = await enviar(
            api.DELETE("/api/admin/reto/archivos/{archivo_id}", {
              params: { path: { archivo_id: archivoABorrar!.id } },
            }),
          );
          if (!fallo) {
            setMensajeArchivo({ texto: "Archivo quitado." });
            router.refresh();
          }
          return fallo;
        }}
      >
        <p>
          Se quitará <strong className="break-all">{archivoABorrar?.nombre}</strong> del reto. Esta acción no se puede
          deshacer.
        </p>
      </Confirmar>
    </>
  );
}
