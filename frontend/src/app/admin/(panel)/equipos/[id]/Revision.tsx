"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Boton, Campo, claseBoton, Mensaje } from "@/components/ui";
import { api, comoError, enviar, type Esquemas } from "@/lib/api/navegador";

const OTRO = "Otro";

type Props = {
  equipo: Esquemas["DetalleEquipo"];
  permisos: string[];
  siguienteId: string | null;
  /** Motivos rápidos: se editan en Textos. */
  motivos: string[];
};

export function Revision({ equipo, permisos, siguienteId, motivos }: Props) {
  const router = useRouter();
  const puedeRevisar = permisos.includes("revisar_pagos");
  const puedeCorregir = permisos.includes("corregir_equipos");

  const ultimo =
    [...equipo.comprobantes].sort((a, b) => Date.parse(b.subido_en) - Date.parse(a.subido_en))[0] ??
    null;

  const [zoom, setZoom] = useState(100);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [cargandoPdf, setCargandoPdf] = useState(false);
  const [errorPdf, setErrorPdf] = useState<string | null>(null);
  const montadoRef = useRef(true);

  const [mostrarRechazo, setMostrarRechazo] = useState(false);
  const [motivoRapido, setMotivoRapido] = useState<string>("");
  const [otroMotivo, setOtroMotivo] = useState("");
  const [errorCampoRechazo, setErrorCampoRechazo] = useState<string | null>(null);
  const [enviandoRevision, setEnviandoRevision] = useState(false);
  const [mensajeRevision, setMensajeRevision] = useState<string | null>(null);
  const [errorRevision, setErrorRevision] = useState<string | null>(null);

  const [correo, setCorreo] = useState(equipo.lider_correo);
  const [guardandoCorreo, setGuardandoCorreo] = useState(false);
  const [mensajeCorreo, setMensajeCorreo] = useState<string | null>(null);
  const [errorCorreo, setErrorCorreo] = useState<string | null>(null);
  const [errorCampoCorreo, setErrorCampoCorreo] = useState<string | null>(null);

  const [motivoReabrir, setMotivoReabrir] = useState("");
  const [reabriendo, setReabriendo] = useState(false);
  const [mensajeReabrir, setMensajeReabrir] = useState<string | null>(null);
  const [errorReabrir, setErrorReabrir] = useState<string | null>(null);
  const [errorCampoReabrir, setErrorCampoReabrir] = useState<string | null>(null);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!pdfUrl) return;
    return () => {
      URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  if (!puedeRevisar && !puedeCorregir) return null;

  const urlArchivo = ultimo ? `/api/admin/comprobantes/${ultimo.id}/archivo` : null;
  const esPdf = ultimo?.tipo_mime === "application/pdf";

  async function abrirPdf() {
    if (!urlArchivo) return;
    setCargandoPdf(true);
    setErrorPdf(null);
    try {
      const respuesta = await fetch(urlArchivo, { credentials: "same-origin" });
      if (!respuesta.ok) {
        let cuerpo: unknown = null;
        try {
          cuerpo = await respuesta.json();
        } catch {
          cuerpo = null;
        }
        if (montadoRef.current) setErrorPdf(comoError(cuerpo).mensaje);
        return;
      }
      const archivo = await respuesta.blob();
      const url = URL.createObjectURL(archivo);
      if (!montadoRef.current) {
        URL.revokeObjectURL(url);
        return;
      }
      setPdfUrl(url);
    } catch {
      if (montadoRef.current) setErrorPdf("No pudimos cargar el comprobante en PDF.");
    } finally {
      if (montadoRef.current) setCargandoPdf(false);
    }
  }

  function terminarRevision() {
    if (siguienteId) {
      router.push(`/admin/equipos/${siguienteId}`);
      return;
    }
    setMostrarRechazo(false);
    setMensajeRevision("No quedan pagos por revisar.");
    router.refresh();
  }

  async function aprobarPago() {
    if (!ultimo) return;
    setEnviandoRevision(true);
    setErrorRevision(null);
    setMensajeRevision(null);
    try {
      const { response, error } = await api.POST("/api/admin/comprobantes/{comprobante_id}/aprobar", {
        params: { path: { comprobante_id: ultimo.id } },
      });
      if (!response.ok) {
        const fallo = comoError(error);
        setErrorRevision(fallo.mensaje);
        if (response.status === 409) router.refresh();
        return;
      }
      terminarRevision();
    } catch {
      setErrorRevision(comoError(null).mensaje);
    } finally {
      setEnviandoRevision(false);
    }
  }

  async function rechazarPago(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ultimo) return;
    setErrorCampoRechazo(null);
    setErrorRevision(null);
    setMensajeRevision(null);

    if (!motivoRapido) {
      setErrorCampoRechazo("Elige un motivo de rechazo.");
      return;
    }
    const motivo = motivoRapido === OTRO ? otroMotivo.trim() : motivoRapido;
    if (motivoRapido === OTRO && motivo.length < 5) {
      setErrorCampoRechazo("Escribe al menos 5 caracteres.");
      return;
    }

    setEnviandoRevision(true);
    try {
      const { response, error } = await api.POST("/api/admin/comprobantes/{comprobante_id}/rechazar", {
        params: { path: { comprobante_id: ultimo.id } },
        body: { motivo },
      });
      if (!response.ok) {
        const fallo = comoError(error);
        if (fallo.campo === "motivo" && motivoRapido === OTRO) {
          setErrorCampoRechazo(fallo.mensaje);
        } else {
          setErrorRevision(fallo.mensaje);
        }
        if (response.status === 409) router.refresh();
        return;
      }
      terminarRevision();
    } catch {
      setErrorRevision(comoError(null).mensaje);
    } finally {
      setEnviandoRevision(false);
    }
  }

  async function cambiarCorreo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMensajeCorreo(null);
    setErrorCorreo(null);
    setErrorCampoCorreo(null);

    const nuevo = correo.trim();
    if (!nuevo) {
      setErrorCampoCorreo("Escribe el nuevo correo.");
      return;
    }

    setGuardandoCorreo(true);
    const error = await enviar(
      api.PATCH("/api/admin/equipos/{equipo_id}/correo", {
        params: { path: { equipo_id: equipo.id } },
        body: { correo: nuevo },
      }),
    );
    setGuardandoCorreo(false);

    if (error) {
      if (error.campo === "correo") {
        setErrorCampoCorreo(error.mensaje);
      } else {
        setErrorCorreo(error.mensaje);
      }
      return;
    }

    setCorreo(nuevo);
    setMensajeCorreo("Correo actualizado. Se cerró la sesión actual del líder.");
    router.refresh();
  }

  async function reabrirInscripcion(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMensajeReabrir(null);
    setErrorReabrir(null);
    setErrorCampoReabrir(null);

    const motivo = motivoReabrir.trim();
    if (!motivo) {
      setErrorCampoReabrir("Escribe el motivo.");
      return;
    }

    setReabriendo(true);
    const error = await enviar(
      api.POST("/api/admin/equipos/{equipo_id}/reabrir", {
        params: { path: { equipo_id: equipo.id } },
        body: { motivo },
      }),
    );
    setReabriendo(false);

    if (error) {
      if (error.campo === "motivo") {
        setErrorCampoReabrir(error.mensaje);
      } else {
        setErrorReabrir(error.mensaje);
      }
      return;
    }

    setMotivoReabrir("");
    setMensajeRevision(null);
    setMensajeReabrir("La inscripción volvió a revisión.");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      {puedeRevisar && (
        <section aria-labelledby="revision-pago" className="space-y-4 border-t-2 border-brillo pt-5">
          <h2 id="revision-pago" className="text-xl font-bold">
            Revisión del comprobante
          </h2>

          {mensajeRevision && <Mensaje>{mensajeRevision}</Mensaje>}
          {errorRevision && <Mensaje error>{errorRevision}</Mensaje>}

          {!ultimo || !urlArchivo ? (
            <p className="text-claro/80">No hay comprobante para revisar.</p>
          ) : (
            <div className="space-y-4">
              {esPdf ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Boton tono="claro" disabled={cargandoPdf} onClick={abrirPdf}>
                      {cargandoPdf ? "Cargando PDF..." : "Ver PDF"}
                    </Boton>
                    {pdfUrl && (
                      <a
                        href={pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={claseBoton("claro")}
                      >
                        Abrir en otra pestaña
                      </a>
                    )}
                  </div>
                  {errorPdf && <Mensaje error>{errorPdf}</Mensaje>}
                  {pdfUrl && (
                    <iframe
                      src={pdfUrl}
                      title="Comprobante en PDF"
                      className="h-[36rem] w-full border-2 border-brillo/30"
                    />
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Boton
                      tono="claro"
                      disabled={zoom >= 300}
                      onClick={() => setZoom((valor) => Math.min(300, valor + 50))}
                    >
                      Acercar
                    </Boton>
                    <Boton
                      tono="claro"
                      disabled={zoom <= 100}
                      onClick={() => setZoom((valor) => Math.max(100, valor - 50))}
                    >
                      Alejar
                    </Boton>
                    <Boton tono="claro" disabled={zoom === 100} onClick={() => setZoom(100)}>
                      Ajustar
                    </Boton>
                    <span className="text-sm font-semibold text-claro/75">{zoom}%</span>
                  </div>
                  <div
                    className="max-h-[36rem] overflow-auto border-2 border-brillo/30 bg-marino p-2"
                    tabIndex={0}
                    role="region"
                    aria-label="Imagen del comprobante"
                  >
                    <Image
                      src={urlArchivo}
                      alt={`Comprobante de ${equipo.nombre}`}
                      width={1200}
                      height={1600}
                      unoptimized
                      style={{ width: `${zoom}%`, height: "auto", maxWidth: "none" }}
                    />
                  </div>
                </div>
              )}

              {equipo.estado === "en_revision" && (
                <div className="space-y-4 pt-2">
                  <div className="flex flex-wrap gap-3">
                    <Boton disabled={enviandoRevision} onClick={aprobarPago}>
                      {enviandoRevision ? "Guardando..." : "Aprobar pago"}
                    </Boton>
                    <Boton
                      tono="peligro"
                      disabled={enviandoRevision}
                      aria-expanded={mostrarRechazo}
                      onClick={() => {
                        setMostrarRechazo((abierto) => !abierto);
                        setErrorCampoRechazo(null);
                      }}
                    >
                      Rechazar pago
                    </Boton>
                  </div>

                  {mostrarRechazo && (
                    <form
                      onSubmit={rechazarPago}
                      className="max-w-xl space-y-4 border-l-4 border-alerta bg-alerta/5 p-4"
                    >
                      <fieldset className="space-y-2">
                        <legend className="mb-2 font-semibold">Motivo del rechazo</legend>
                        {[...motivos, OTRO].map((opcion) => (
                          <label
                            key={opcion}
                            className="flex min-h-11 cursor-pointer items-center gap-3 py-1"
                          >
                            <input
                              type="radio"
                              name="motivo-rechazo"
                              value={opcion}
                              checked={motivoRapido === opcion}
                              onChange={() => {
                                setMotivoRapido(opcion);
                                setErrorCampoRechazo(null);
                              }}
                              className="size-4 accent-ambar"
                            />
                            <span>{opcion}</span>
                          </label>
                        ))}
                      </fieldset>

                      {motivoRapido === OTRO && (
                        <Campo
                          id="motivo-rechazo-otro"
                          etiqueta="Detalle del motivo"
                          ayuda="Mínimo 5 caracteres."
                          error={errorCampoRechazo}
                        >
                          {(props) => (
                            <textarea
                              {...props}
                              rows={3}
                              required
                              minLength={5}
                              value={otroMotivo}
                              onChange={(e) => setOtroMotivo(e.target.value)}
                            />
                          )}
                        </Campo>
                      )}

                      {motivoRapido !== OTRO && errorCampoRechazo && (
                        <p role="alert" className="text-sm font-semibold text-alerta">
                          {errorCampoRechazo}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-3">
                        <Boton type="submit" tono="peligro" disabled={enviandoRevision}>
                          {enviandoRevision ? "Rechazando..." : "Confirmar rechazo"}
                        </Boton>
                        <Boton
                          tono="claro"
                          disabled={enviandoRevision}
                          onClick={() => {
                            setMostrarRechazo(false);
                            setErrorCampoRechazo(null);
                          }}
                        >
                          Cancelar
                        </Boton>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {puedeCorregir && (
        <section aria-labelledby="correcciones-equipo" className="space-y-6 border-t-2 border-brillo pt-5">
          <h2 id="correcciones-equipo" className="text-xl font-bold">
            Correcciones
          </h2>

          <form onSubmit={cambiarCorreo} className="max-w-xl space-y-4">
            <h3 className="text-lg font-bold">Cambiar correo del líder</h3>
            {mensajeCorreo && <Mensaje>{mensajeCorreo}</Mensaje>}
            {errorCorreo && <Mensaje error>{errorCorreo}</Mensaje>}
            <Campo
              id="correo-lider"
              etiqueta="Nuevo correo del líder"
              ayuda="Al cambiar el correo se cierra la sesión actual del líder."
              error={errorCampoCorreo}
            >
              {(props) => (
                <input
                  {...props}
                  type="email"
                  required
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                />
              )}
            </Campo>
            <Boton type="submit" disabled={guardandoCorreo}>
              {guardandoCorreo ? "Guardando..." : "Cambiar correo"}
            </Boton>
          </form>

          {mensajeReabrir && <Mensaje>{mensajeReabrir}</Mensaje>}

          {equipo.estado === "confirmada" && (
            <form onSubmit={reabrirInscripcion} className="max-w-xl space-y-4 border-t border-brillo/30 pt-6">
              <h3 className="text-lg font-bold">Volver a revisión</h3>
              {errorReabrir && <Mensaje error>{errorReabrir}</Mensaje>}
              <Campo
                id="motivo-reabrir"
                etiqueta="Motivo"
                ayuda="Explica por qué la inscripción vuelve a revisión."
                error={errorCampoReabrir}
              >
                {(props) => (
                  <textarea
                    {...props}
                    rows={3}
                    required
                    value={motivoReabrir}
                    onChange={(e) => setMotivoReabrir(e.target.value)}
                  />
                )}
              </Campo>
              <Boton type="submit" tono="peligro" disabled={reabriendo}>
                {reabriendo ? "Guardando..." : "Volver a revisión"}
              </Boton>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
