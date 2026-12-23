"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { api, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { fechaHora } from "@/lib/formato";

type Aviso = Esquemas["AvisoAdmin"];

const CAMPOS_AVISO = new Set(["titulo", "cuerpo"]);

function FormularioAviso({
  prefijo,
  inicial,
  alGuardar,
  alCancelar,
}: {
  prefijo: string;
  inicial?: Aviso;
  alGuardar: (datos: Esquemas["EntradaAviso"]) => Promise<ErrorApi | null>;
  alCancelar?: () => void;
}) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? "");
  const [cuerpo, setCuerpo] = useState(inicial?.cuerpo ?? "");
  const [soloConfirmados, setSoloConfirmados] = useState(inicial?.solo_confirmados ?? false);
  const [enviarCorreo, setEnviarCorreo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  async function mandar(publicar: boolean) {
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await alGuardar({
      titulo,
      cuerpo,
      solo_confirmados: soloConfirmados,
      enviar_correo: enviarCorreo,
      publicar,
    });
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    if (!inicial) {
      setTitulo("");
      setCuerpo("");
      setSoloConfirmados(false);
      setEnviarCorreo(false);
    }
    setExito(publicar ? "Aviso publicado." : "Borrador guardado.");
  }

  const errorGeneral = error && (!error.campo || !CAMPOS_AVISO.has(error.campo)) ? error.mensaje : null;

  return (
    <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
      <Campo
        id={`${prefijo}-titulo`}
        etiqueta="Título"
        error={error?.campo === "titulo" ? error.mensaje : null}
      >
        {(props) => (
          <input
            {...props}
            type="text"
            required
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        )}
      </Campo>

      <Campo
        id={`${prefijo}-cuerpo`}
        etiqueta="Contenido"
        error={error?.campo === "cuerpo" ? error.mensaje : null}
      >
        {(props) => (
          <textarea
            {...props}
            rows={5}
            required
            value={cuerpo}
            onChange={(e) => setCuerpo(e.target.value)}
          />
        )}
      </Campo>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-6">
        <label htmlFor={`${prefijo}-confirmados`} className="inline-flex min-h-11 items-center gap-3">
          <input
            id={`${prefijo}-confirmados`}
            type="checkbox"
            className="size-5 shrink-0 accent-ambar"
            checked={soloConfirmados}
            onChange={(e) => setSoloConfirmados(e.target.checked)}
          />
          <span>Solo equipos confirmados</span>
        </label>

        <label htmlFor={`${prefijo}-correo`} className="inline-flex min-h-11 items-center gap-3">
          <input
            id={`${prefijo}-correo`}
            type="checkbox"
            className="size-5 shrink-0 accent-ambar"
            checked={enviarCorreo}
            onChange={(e) => setEnviarCorreo(e.target.checked)}
          />
          <span>Enviar también por correo</span>
        </label>
      </div>

      {errorGeneral && <Mensaje error>{errorGeneral}</Mensaje>}
      {exito && <Mensaje>{exito}</Mensaje>}

      <div className="flex flex-wrap gap-3">
        <Boton
          tono="claro"
          disabled={enviando}
          onClick={(e) => {
            if (e.currentTarget.form?.reportValidity()) void mandar(false);
          }}
        >
          {inicial?.publicado_en ? "Quitar de la página" : "Guardar borrador"}
        </Boton>
        <Boton
          disabled={enviando}
          onClick={(e) => {
            if (e.currentTarget.form?.reportValidity()) void mandar(true);
          }}
        >
          {inicial?.publicado_en ? "Guardar cambios" : "Publicar"}
        </Boton>
        {alCancelar && (
          <Boton tono="claro" disabled={enviando} onClick={alCancelar}>
            Cancelar
          </Boton>
        )}
      </div>
    </form>
  );
}

function ItemAviso({ aviso }: { aviso: Aviso }) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  return (
    <article className="space-y-3 border-b border-brillo/30 pb-6">
      {editando ? (
        <FormularioAviso
          prefijo={`aviso-${aviso.id}`}
          inicial={aviso}
          alGuardar={async (body) => {
            const fallo = await enviar(
              api.PATCH("/api/admin/avisos/{aviso_id}", {
                params: { path: { aviso_id: aviso.id } },
                body,
              }),
            );
            if (!fallo) {
              setEditando(false);
              setMensaje(body.publicar ? "Aviso publicado." : "Borrador guardado.");
              router.refresh();
            }
            return fallo;
          }}
          alCancelar={() => setEditando(false)}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-xl font-bold">{aviso.titulo}</h3>
              <p className="text-sm text-claro/75">
                {aviso.publicado_en ? `Publicado: ${fechaHora(aviso.publicado_en)}` : "Borrador"}
                {" · "}
                {aviso.solo_confirmados ? "Solo equipos confirmados" : "Todos los equipos"}
                {" · "}
                Autor: {aviso.autor}
              </p>
            </div>
            <Boton
              tono="claro"
              onClick={() => {
                setMensaje(null);
                setEditando(true);
              }}
            >
              Editar
            </Boton>
          </div>
          <p className="whitespace-pre-line">{aviso.cuerpo}</p>
          {mensaje && <Mensaje>{mensaje}</Mensaje>}
        </>
      )}
    </article>
  );
}

export function PanelAvisos({ avisos }: { avisos: Aviso[] }) {
  const router = useRouter();

  return (
    <div className="space-y-10">
      <section className="space-y-4 border-b-2 border-brillo/30 pb-8">
        <h2 className="text-2xl font-bold">Nuevo aviso</h2>
        <FormularioAviso
          prefijo="nuevo-aviso"
          alGuardar={async (body) => {
            const fallo = await enviar(api.POST("/api/admin/avisos", { body }));
            if (!fallo) router.refresh();
            return fallo;
          }}
        />
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-bold">Lista de avisos</h2>
        {avisos.length === 0 ? (
          <p className="text-claro/75">Todavía no hay avisos.</p>
        ) : (
          <div className="space-y-6">
            {avisos.map((aviso) => (
              <ItemAviso key={aviso.id} aviso={aviso} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
