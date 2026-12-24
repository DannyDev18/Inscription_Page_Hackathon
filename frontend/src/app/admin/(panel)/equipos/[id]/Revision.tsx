"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Tarjeta } from "@/components/panel";
import { Boton, Campo, claseBoton, Mensaje } from "@/components/ui";
import { Confirmar } from "@/components/Ventanas";
import { api, comoError, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { enfocar, useErrores } from "@/lib/errores";
import { ERROR_CORREO, esCorreo } from "@/lib/validar";

const OTRO = "Otro";

type Props = {
  equipo: Esquemas["DetalleEquipo"];
  permisos: string[];
  siguienteId: string | null;
  detalleUltimo: ReactNode;
  anteriores: ReactNode;
};

export function Revision({ equipo, permisos, siguienteId, detalleUltimo, anteriores }: Props) {
  const router = useRouter();
  const puedeVerComprobante = permisos.includes("ver_comprobantes");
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

  const [confirmarAprobar, setConfirmarAprobar] = useState(false);
  const [mostrarRechazo, setMostrarRechazo] = useState(false);
  const [motivoRapido, setMotivoRapido] = useState("");
  const [otroMotivo, setOtroMotivo] = useState("");
  const [errorCampoRechazo, setErrorCampoRechazo] = useState<string | null>(null);
  const [enviandoRechazo, setEnviandoRechazo] = useState(false);
  const [mensajeRevision, setMensajeRevision] = useState<string | null>(null);
  const [errorRevision, setErrorRevision] = useState<string | null>(null);

  const [correo, setCorreo] = useState(equipo.lider_correo);
  const [guardandoCorreo, setGuardandoCorreo] = useState(false);
  const [mensajeCorreo, setMensajeCorreo] = useState<string | null>(null);
  const [errorCorreo, setErrorCorreo] = useState<string | null>(null);
  const {
    errores: erroresCorreo,
    tocar: tocarCorreo,
    limpiar: limpiarCorreo,
    delServidor: errorServidorCorreo,
    comprobar: comprobarCorreo,
  } = useErrores(esCorreo(correo.trim()) ? {} : { correo: ERROR_CORREO });

  const [confirmarReabrir, setConfirmarReabrir] = useState(false);
  const [motivoReabrir, setMotivoReabrir] = useState("");
  const [mensajeReabrir, setMensajeReabrir] = useState<string | null>(null);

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

  if (!puedeVerComprobante && !puedeRevisar && !puedeCorregir) return null;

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

  async function aprobarPago(): Promise<ErrorApi | null> {
    if (!ultimo) return null;
    setErrorRevision(null);
    setMensajeRevision(null);
    try {
      const { response, error } = await api.POST("/api/admin/comprobantes/{comprobante_id}/aprobar", {
        params: { path: { comprobante_id: ultimo.id } },
      });
      if (!response.ok) {
        if (response.status === 409) router.refresh();
        return comoError(error);
      }
      terminarRevision();
      return null;
    } catch {
      return comoError(null);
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
      enfocar("motivo-rechazo-0");
      return;
    }
    const motivo = motivoRapido === OTRO ? otroMotivo.trim() : motivoRapido;
    if (motivoRapido === OTRO && motivo.length < 5) {
      setErrorCampoRechazo("Escribe al menos 5 caracteres.");
      enfocar("motivo-rechazo-otro");
      return;
    }

    setEnviandoRechazo(true);
    try {
      const { response, error } = await api.POST("/api/admin/comprobantes/{comprobante_id}/rechazar", {
        params: { path: { comprobante_id: ultimo.id } },
        body: { motivo },
      });
      if (!response.ok) {
        const fallo = comoError(error);
        if (fallo.campo === "motivo" && motivoRapido === OTRO) {
          setErrorCampoRechazo(fallo.mensaje);
          enfocar("motivo-rechazo-otro");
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
      setEnviandoRechazo(false);
    }
  }

  async function cambiarCorreo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMensajeCorreo(null);
    setErrorCorreo(null);
    if (!comprobarCorreo()) return;

    const nuevo = correo.trim();
    setGuardandoCorreo(true);
    const error = await enviar(
      api.PATCH("/api/admin/equipos/{equipo_id}/correo", {
        params: { path: { equipo_id: equipo.id } },
        body: { correo: nuevo },
      }),
    );
    setGuardandoCorreo(false);

    if (error) {
      errorServidorCorreo(error);
      if (error.campo) enfocar(error.campo);
      else setErrorCorreo(error.mensaje);
      return;
    }

    setCorreo(nuevo);
    setMensajeCorreo("Correo actualizado. Se cerró la sesión actual del líder.");
    router.refresh();
  }

  async function reabrirInscripcion(): Promise<ErrorApi | null> {
    try {
      const { response, error } = await api.POST("/api/admin/equipos/{equipo_id}/reabrir", {
        params: { path: { equipo_id: equipo.id } },
        body: { motivo: motivoReabrir.trim() },
      });
      if (!response.ok) {
        const fallo = comoError(error);
        if (response.status === 409) router.refresh();
        if (fallo.campo === "motivo") enfocar("motivo-reabrir");
        return fallo;
      }
      setMotivoReabrir("");
      setMensajeRevision(null);
      setMensajeReabrir("La inscripción volvió a revisión.");
      router.refresh();
      return null;
    } catch {
      return comoError(null);
    }
  }

  return (
    <>
      {(puedeVerComprobante || puedeRevisar) && (
        <Tarjeta titulo={puedeRevisar ? "Revisión del comprobante" : "Comprobante"}>
          <div className="space-y-5">
            {mensajeRevision && <Mensaje>{mensajeRevision}</Mensaje>}
            {errorRevision && <Mensaje error>{errorRevision}</Mensaje>}

            {!ultimo || !urlArchivo ? (
              <p className="text-claro/80">
                {puedeRevisar ? "No hay comprobante para revisar." : "Todavía no han subido comprobantes."}
              </p>
            ) : (
              <>
                {detalleUltimo}

                {puedeVerComprobante &&
                  (esPdf ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <Boton tono="claro" disabled={cargandoPdf} onClick={abrirPdf}>
                          {cargandoPdf ? "Cargando PDF…" : "Ver PDF"}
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
                          className="h-[36rem] w-full rounded-lg border-2 border-brillo/30"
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
                        <span className="text-sm font-semibold tabular-nums text-claro/75">{zoom}%</span>
                      </div>
                      <div
                        className="max-h-[36rem] overflow-auto rounded-lg border-2 border-brillo/30 bg-noche p-2"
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
                  ))}

                {puedeRevisar && equipo.estado === "en_revision" && (
                  <div className="space-y-4 border-t border-brillo/30 pt-4">
                    <div className="flex flex-wrap gap-3">
                      <Boton disabled={enviandoRechazo} onClick={() => setConfirmarAprobar(true)}>
                        Aprobar pago
                      </Boton>
                      <Boton
                        tono="peligro"
                        disabled={enviandoRechazo}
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
                        noValidate
                        className="space-y-4 rounded-lg border-l-4 border-alerta bg-alerta/10 p-4"
                      >
                        <fieldset className="space-y-1">
                          <legend className="mb-2 font-semibold">Motivo del rechazo</legend>
                          {[...equipo.motivos_rechazo, OTRO].map((opcion, indice) => (
                            <label
                              key={`${indice}-${opcion}`}
                              className="flex min-h-11 cursor-pointer items-center gap-3 py-1"
                            >
                              <input
                                id={indice === 0 ? "motivo-rechazo-0" : undefined}
                                type="radio"
                                name="motivo-rechazo"
                                value={opcion}
                                checked={motivoRapido === opcion}
                                onChange={() => {
                                  setMotivoRapido(opcion);
                                  setErrorCampoRechazo(null);
                                }}
                                className="size-5 shrink-0 accent-ambar"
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
                                value={otroMotivo}
                                onChange={(e) => {
                                  setOtroMotivo(e.target.value);
                                  setErrorCampoRechazo(null);
                                }}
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
                          <Boton type="submit" tono="peligro" disabled={enviandoRechazo}>
                            {enviandoRechazo ? "Rechazando…" : "Confirmar rechazo"}
                          </Boton>
                          <Boton
                            tono="claro"
                            disabled={enviandoRechazo}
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
              </>
            )}
          </div>
        </Tarjeta>
      )}

      {anteriores}

      {puedeCorregir && (
        <Tarjeta titulo="Correcciones">
          <div className="space-y-6">
            <form onSubmit={cambiarCorreo} noValidate className="space-y-4">
              <h3 className="font-semibold">Cambiar correo del líder</h3>
              {mensajeCorreo && <Mensaje>{mensajeCorreo}</Mensaje>}
              {errorCorreo && <Mensaje error>{errorCorreo}</Mensaje>}
              <Campo
                id="correo"
                etiqueta="Nuevo correo del líder"
                ayuda="Al cambiar el correo se cierra la sesión actual del líder."
                error={erroresCorreo.correo}
              >
                {(props) => (
                  <input
                    {...props}
                    type="email"
                    autoCapitalize="none"
                    maxLength={254}
                    value={correo}
                    onChange={(e) => {
                      setCorreo(e.target.value);
                      limpiarCorreo("correo");
                      setErrorCorreo(null);
                      setMensajeCorreo(null);
                    }}
                    onBlur={() => tocarCorreo("correo")}
                  />
                )}
              </Campo>
              <Boton type="submit" tono="claro" disabled={guardandoCorreo || correo.trim() === equipo.lider_correo}>
                {guardandoCorreo ? "Guardando…" : "Cambiar correo"}
              </Boton>
            </form>

            {mensajeReabrir && <Mensaje>{mensajeReabrir}</Mensaje>}

            {equipo.estado === "confirmada" && (
              <div className="space-y-3 border-t border-brillo/30 pt-6">
                <h3 className="font-semibold">Volver a revisión</h3>
                <p className="text-sm text-claro/80">
                  Si aprobaste este pago por error, puedes devolver la inscripción a revisión.
                </p>
                <Boton tono="peligro" onClick={() => setConfirmarReabrir(true)}>
                  Volver a revisión
                </Boton>
              </div>
            )}
          </div>
        </Tarjeta>
      )}

      <Confirmar
        titulo="Aprobar pago"
        abierto={confirmarAprobar}
        cerrar={() => setConfirmarAprobar(false)}
        accion="Aprobar pago"
        hacer={aprobarPago}
      >
        <p>Se confirmará el equipo {equipo.nombre} y le llegará un correo.</p>
      </Confirmar>

      <Confirmar
        titulo="Volver a revisión"
        abierto={confirmarReabrir}
        cerrar={() => {
          setConfirmarReabrir(false);
          setMotivoReabrir("");
        }}
        accion="Volver a revisión"
        tono="peligro"
        bloqueado={!motivoReabrir.trim()}
        hacer={reabrirInscripcion}
      >
        <p>El equipo {equipo.nombre} dejará de estar confirmado y su pago volverá a revisión.</p>
        <Campo
          id="motivo-reabrir"
          etiqueta="Motivo"
          ayuda="Explica por qué la inscripción vuelve a revisión."
        >
          {(props) => (
            <textarea
              {...props}
              rows={3}
              value={motivoReabrir}
              onChange={(e) => setMotivoReabrir(e.target.value)}
            />
          )}
        </Campo>
      </Confirmar>
    </>
  );
}
