"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BarraGuardar } from "@/components/BarraGuardar";
import { Interruptor } from "@/components/Interruptor";
import { Cabecera, conParametros, Etiqueta, Tarjeta, Vacio } from "@/components/panel";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { IrA, Lateral } from "@/components/Ventanas";
import { api, comoError, enviar, type Esquemas } from "@/lib/api/navegador";
import { enfocar } from "@/lib/errores";
import { cuantos, fechaCorta } from "@/lib/formato";
import { CampoFilas } from "./EditorFilas";
import { EditorFotos, EditorImagen, VistaPreviaValor } from "./EditorImagenes";
import { diceEjemplo, estaPendiente, textoAFilas } from "./filas";

type Contenido = Esquemas["Contenido"];
type VersionTexto = Esquemas["VersionTexto"];
type Borrador = { valor: string; confirmado: boolean };
type EstadoHistorial = {
  texto: Contenido;
  cargando: boolean;
  versiones: VersionTexto[];
  error: string | null;
};

type Props = {
  textos: Contenido[];
  grupos: string[];
  grupoActivo: string;
  verPendientes: boolean;
};

const AVISO_EJEMPLO = "Todavía dice «ejemplo». Escribe el texto definitivo antes de mostrarlo en la web.";

export function EditorContenido({ textos, grupos, grupoActivo, verPendientes }: Props) {
  const router = useRouter();
  const [borradores, setBorradores] = useState<Record<string, Borrador>>({});
  const [revisiones, setRevisiones] = useState<Record<string, number>>({});
  const [erroresCampo, setErroresCampo] = useState<Record<string, string>>({});
  const [previews, setPreviews] = useState<Record<string, boolean>>({});
  const [historial, setHistorial] = useState<EstadoHistorial | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [nota, setNota] = useState<{ texto: string; error?: boolean } | null>(null);

  const pendientes = textos.filter(estaPendiente);
  const visibles = verPendientes ? pendientes : textos.filter((t) => t.grupo === grupoActivo);

  const actualDe = (texto: Contenido): Borrador =>
    borradores[texto.clave] ?? { valor: texto.valor, confirmado: texto.confirmado };

  const esCambiado = (texto: Contenido) => {
    const actual = actualDe(texto);
    return actual.valor !== texto.valor || (texto.publico && actual.confirmado !== texto.confirmado);
  };

  const cambiados = visibles.filter(esCambiado);

  function actualizar(texto: Contenido, cambios: Partial<Borrador>) {
    setBorradores((prev) => {
      const base = prev[texto.clave] ?? { valor: texto.valor, confirmado: texto.confirmado };
      return { ...prev, [texto.clave]: { ...base, ...cambios } };
    });
    setErroresCampo((prev) => {
      if (!(texto.clave in prev)) return prev;
      const copia = { ...prev };
      delete copia[texto.clave];
      return copia;
    });
    setNota(null);
  }

  function descartar() {
    setBorradores({});
    setErroresCampo({});
    setNota(null);
    setRevisiones((prev) => {
      const copia = { ...prev };
      for (const texto of visibles) copia[texto.clave] = (copia[texto.clave] ?? 0) + 1;
      return copia;
    });
  }

  async function abrirHistorial(texto: Contenido) {
    setHistorial({ texto, cargando: true, versiones: [], error: null });
    try {
      const { data, error } = await api.GET("/api/admin/contenido/{clave}/historial", {
        params: { path: { clave: texto.clave } },
      });
      setHistorial((actual) =>
        actual?.texto.clave === texto.clave
          ? data
            ? { texto, cargando: false, versiones: data, error: null }
            : { texto, cargando: false, versiones: [], error: comoError(error).mensaje }
          : actual,
      );
    } catch {
      setHistorial((actual) =>
        actual?.texto.clave === texto.clave
          ? { texto, cargando: false, versiones: [], error: comoError(null).mensaje }
          : actual,
      );
    }
  }

  function usarVersion(texto: Contenido, version: VersionTexto) {
    actualizar(texto, { valor: version.valor });
    setRevisiones((prev) => ({ ...prev, [texto.clave]: (prev[texto.clave] ?? 0) + 1 }));
    setHistorial(null);
    enfocar(texto.clave);
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    if (cambiados.length === 0) return;

    const erroresLocales: Record<string, string> = {};
    for (const texto of cambiados) {
      const actual = actualDe(texto);
      if (actual.valor.length > texto.maximo) {
        erroresLocales[texto.clave] = `Pasa el máximo de ${texto.maximo} caracteres.`;
      } else if (texto.publico && actual.confirmado && diceEjemplo(actual.valor)) {
        erroresLocales[texto.clave] = AVISO_EJEMPLO;
      } else if (texto.formato === "fotos") {
        const filas = textoAFilas(actual.valor, "fotos");
        if (filas.some(([ruta, desc]) => !ruta && Boolean(desc))) {
          erroresLocales[texto.clave] = "Sube una imagen en cada fila que tenga descripción, o quita la fila.";
        }
      }
    }

    const clavesError = Object.keys(erroresLocales);
    if (clavesError.length > 0) {
      setErroresCampo(erroresLocales);
      enfocar(clavesError[0]);
      return;
    }

    setOcupado(true);
    setNota(null);
    const enviados = cambiados.map((texto) => {
      const actual = actualDe(texto);
      return {
        clave: texto.clave,
        // Igual que lo guarda el servidor: así, después de guardar no queda nada pendiente
        valor: actual.valor.trim(),
        confirmado: actual.confirmado,
      };
    });

    const fallo = await enviar(api.PUT("/api/admin/contenido", { body: { textos: enviados } }));
    setOcupado(false);

    if (fallo) {
      if (fallo.campo && visibles.some((t) => t.clave === fallo.campo)) {
        setErroresCampo({ [fallo.campo]: fallo.mensaje });
        enfocar(fallo.campo);
      } else {
        setNota({ texto: fallo.mensaje, error: true });
      }
      return;
    }

    setBorradores((prev) => {
      const copia = { ...prev };
      for (const item of enviados) copia[item.clave] = { valor: item.valor, confirmado: item.confirmado };
      return copia;
    });
    setRevisiones((prev) => {
      const copia = { ...prev };
      for (const item of enviados) copia[item.clave] = (copia[item.clave] ?? 0) + 1;
      return copia;
    });
    setNota({ texto: "Cambios guardados." });
    router.refresh();
  }

  return (
    <>
      <Cabecera
        titulo="Contenido"
        descripcion="Textos y fotos que se muestran en la página del evento."
      />

      {verPendientes ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brillo/40 bg-marino/70 px-4 py-3">
          <p className="font-semibold">
            {pendientes.length > 0
              ? `Mostrando ${cuantos(pendientes.length, "texto", "textos")} por revisar de todos los grupos.`
              : "No quedan textos por revisar."}
          </p>
          <Link href="/admin/contenido" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
            ← Volver a los grupos
          </Link>
        </div>
      ) : (
        pendientes.length > 0 && (
          <div className="mb-6">
            <Mensaje>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{cuantos(pendientes.length, "texto", "textos")} por revisar.</span>
                <Link href="/admin/contenido?ver=pendientes" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                  Ver pendientes
                </Link>
              </span>
            </Mensaje>
          </div>
        )
      )}

      {grupos.length > 0 && (
        <nav aria-label="Grupos de contenido" className="relative mb-6 flex max-w-full gap-2 overflow-x-auto pb-2">
          {grupos.map((grupo) => {
            const activos = !verPendientes && grupo === grupoActivo;
            const faltan = textos.filter((t) => t.grupo === grupo && estaPendiente(t)).length;
            return (
              <Link
                key={grupo}
                href={conParametros("/admin/contenido", { grupo })}
                aria-current={activos ? "page" : undefined}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 border-brillo/30 bg-marino px-4 py-2 text-sm font-semibold whitespace-nowrap text-claro transition-colors hover:border-brillo aria-[current=page]:border-ambar aria-[current=page]:bg-indigo"
              >
                <span>{grupo}</span>
                <span
                  className={
                    faltan > 0
                      ? "rounded-full bg-ambar px-2 py-0.5 text-xs font-bold text-noche tabular-nums"
                      : "text-xs text-claro/70 tabular-nums"
                  }
                >
                  {faltan}
                  <span className="sr-only"> por revisar</span>
                </span>
              </Link>
            );
          })}
        </nav>
      )}

      {visibles.length === 0 ? (
        <div className="space-y-4">
          {nota && <Mensaje error={nota.error}>{nota.texto}</Mensaje>}
          <Vacio titulo={verPendientes ? "No quedan textos por revisar" : "No hay textos en este grupo"}>
            {verPendientes && <IrA href="/admin/contenido">Volver a los grupos</IrA>}
          </Vacio>
        </div>
      ) : (
        <form onSubmit={guardar} noValidate>
          <div className="space-y-6">
            {visibles.map((texto) => {
              const actual = actualDe(texto);
              const revision = revisiones[texto.clave] ?? 0;
              const errorCampo = erroresCampo[texto.clave] ?? null;
              const avisoEjemplo = texto.publico && actual.confirmado && diceEjemplo(actual.valor);
              const previewAbierta = Boolean(previews[texto.clave]);
              const ayudaCampo = texto.publico ? texto.ayuda || undefined : undefined;
              const errorMostrado = errorCampo ?? (avisoEjemplo ? AVISO_EJEMPLO : null);

              return (
                <Tarjeta
                  key={texto.clave}
                  titulo={
                    <span className="flex flex-wrap items-center gap-2">
                      <span>{texto.etiqueta}</span>
                      {verPendientes && <Etiqueta>{texto.grupo}</Etiqueta>}
                    </span>
                  }
                  accion={
                    <div className="flex flex-wrap items-center gap-2">
                      <Boton
                        tono="claro"
                        aria-expanded={previewAbierta}
                        onClick={() => setPreviews((prev) => ({ ...prev, [texto.clave]: !prev[texto.clave] }))}
                      >
                        Vista previa
                      </Boton>
                      <Boton tono="claro" onClick={() => void abrirHistorial(texto)}>
                        Historial
                      </Boton>
                    </div>
                  }
                >
                  <div className="space-y-4">
                    {texto.de_ejemplo && <Mensaje error>Se ve en la web y todavía es un texto de ejemplo</Mensaje>}

                    {(texto.formato === "texto" || texto.formato === "enlace") && (
                      <Campo
                        id={texto.clave}
                        etiqueta={<span className="sr-only">{texto.etiqueta}</span>}
                        ayuda={ayudaCampo}
                        cuenta={[actual.valor.length, texto.maximo]}
                        error={errorMostrado}
                      >
                        {(p) =>
                          texto.formato === "enlace" || texto.maximo <= 200 ? (
                            <input
                              {...p}
                              type={texto.formato === "enlace" ? "url" : "text"}
                              placeholder={texto.formato === "enlace" ? "https://" : undefined}
                              value={actual.valor}
                              onChange={(e) => actualizar(texto, { valor: e.target.value })}
                            />
                          ) : (
                            <textarea
                              {...p}
                              rows={texto.maximo > 1000 ? 6 : 4}
                              value={actual.valor}
                              onChange={(e) => actualizar(texto, { valor: e.target.value })}
                            />
                          )
                        }
                      </Campo>
                    )}

                    {(texto.formato === "lista" || texto.formato === "pares") && (
                      <CampoFilas
                        key={`${texto.clave}-${revision}`}
                        id={texto.clave}
                        etiqueta={texto.etiqueta}
                        ocultarEtiqueta
                        formato={texto.formato}
                        columnas={texto.columnas}
                        maximo={texto.maximo}
                        valor={actual.valor}
                        ayuda={ayudaCampo}
                        error={errorMostrado}
                        cambiar={(valor) => actualizar(texto, { valor })}
                      />
                    )}

                    {texto.formato === "imagen" && (
                      <EditorImagen
                        id={texto.clave}
                        etiqueta={texto.etiqueta}
                        valor={actual.valor}
                        ayuda={ayudaCampo}
                        error={errorMostrado}
                        cambiar={(valor) => actualizar(texto, { valor })}
                      />
                    )}

                    {texto.formato === "fotos" && (
                      <EditorFotos
                        key={`${texto.clave}-${revision}`}
                        id={texto.clave}
                        etiqueta={texto.etiqueta}
                        valor={actual.valor}
                        columnas={texto.columnas}
                        maximo={texto.maximo}
                        ayuda={ayudaCampo}
                        error={errorMostrado}
                        cambiar={(valor) => actualizar(texto, { valor })}
                      />
                    )}

                    {texto.publico ? (
                      <div className="border-t border-brillo/30 pt-3">
                        <Interruptor activo={actual.confirmado} cambiar={(confirmado) => actualizar(texto, { confirmado })}>
                          Visible en la web
                        </Interruptor>
                      </div>
                    ) : (
                      <p className="border-t border-brillo/30 pt-3 text-sm text-claro/75">
                        {texto.ayuda || "Solo se usa dentro del panel."}
                      </p>
                    )}

                    {previewAbierta && (
                      <div className="rounded-xl border border-brillo/40 bg-noche/60 p-4">
                        <p className="mb-3 text-sm font-semibold text-claro/75">Vista previa</p>
                        <VistaPreviaValor formato={texto.formato} valor={actual.valor} etiqueta={texto.etiqueta} />
                      </div>
                    )}
                  </div>
                </Tarjeta>
              );
            })}
          </div>

          <BarraGuardar hay={cambiados.length > 0} ocupado={ocupado} nota={nota} descartar={descartar} />
        </form>
      )}

      <Lateral
        titulo={historial ? `Historial: ${historial.texto.etiqueta}` : "Historial"}
        abierto={historial !== null}
        cerrar={() => setHistorial(null)}
      >
        {historial?.cargando ? (
          <p className="text-claro/80">Cargando versiones anteriores…</p>
        ) : historial?.error ? (
          <Mensaje error>{historial.error}</Mensaje>
        ) : historial && historial.versiones.length === 0 ? (
          <Vacio titulo="Todavía no hay versiones anteriores">
            <p>Cada vez que guardes un cambio, la versión anterior aparecerá aquí.</p>
          </Vacio>
        ) : (
          historial && (
            <ul className="space-y-4">
              {historial.versiones.map((version) => (
                <li key={version.id} className="space-y-3 rounded-xl border border-brillo/40 bg-marino/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-claro/80">
                    <div>
                      <time dateTime={version.creado_en} className="font-semibold text-claro">
                        {fechaCorta(version.creado_en)}
                      </time>
                      <span> · {version.quien ?? "Sistema"}</span>
                    </div>
                    {historial.texto.publico && (
                      <Etiqueta tono={version.confirmado ? "bien" : "neutro"}>
                        {version.confirmado ? "Visible" : "Oculto"}
                      </Etiqueta>
                    )}
                  </div>
                  <div className="rounded-lg bg-noche/60 p-3 text-sm">
                    <VistaPreviaValor
                      formato={historial.texto.formato}
                      valor={version.valor}
                      etiqueta={historial.texto.etiqueta}
                    />
                  </div>
                  <div>
                    <Boton tono="claro" onClick={() => usarVersion(historial.texto, version)}>
                      Usar esta versión
                    </Boton>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}
      </Lateral>
    </>
  );
}
