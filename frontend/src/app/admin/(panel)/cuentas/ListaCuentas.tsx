"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copiar } from "@/components/Copiar";
import { Elegir } from "@/components/Elegir";
import { Cabecera, Etiqueta, Tabla, Vacio } from "@/components/panel";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { Acciones, Confirmar, Lateral } from "@/components/Ventanas";
import { api, comoError, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { useErrores } from "@/lib/errores";
import { cuantos, dia, fechaCorta } from "@/lib/formato";
import { ERROR_CORREO, esCorreo, type Errores } from "@/lib/validar";

type Cuenta = Esquemas["Cuenta"];
type Props = { cuentas: Cuenta[]; roles: Esquemas["Rol"][]; permisos: Esquemas["Permiso"][]; propia: string };
type Pregunta = { que: "restablecer" | "desactivar"; cuenta: Cuenta };

const estadoDe = ({ activo, pendiente }: Cuenta) => (!activo ? "desactivada" : pendiente ? "invitada" : "activa");
const ESTADO = {
  activa: { nombre: "Activa", tono: "bien" },
  invitada: { nombre: "Invitada", tono: "atencion" },
  desactivada: { nombre: "Desactivada", tono: "neutro" },
} as const;

export function Cuentas({ cuentas, roles, permisos, propia }: Props) {
  const router = useRouter();
  const [buscar, setBuscar] = useState("");
  const [rol, setRol] = useState("todos");
  const [estado, setEstado] = useState("todos");
  const [formulario, setFormulario] = useState<Cuenta | "nueva" | null>(null);
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  const [resultado, setResultado] = useState<{ texto: string; enlace?: string | null; error?: boolean } | null>(null);

  const nombreRol = (id: string) => roles.find((r) => r.id === id)?.nombre ?? id;
  const texto = buscar.trim().toLowerCase();
  const visibles = cuentas.filter(
    (c) =>
      (rol === "todos" || c.rol === rol) &&
      (estado === "todos" || estadoDe(c) === estado) &&
      `${c.nombre} ${c.correo}`.toLowerCase().includes(texto),
  );

  function listo(mensaje: string, enlace?: string | null) {
    setResultado({ texto: mensaje, enlace });
    setFormulario(null);
    router.refresh();
  }

  const activar = async (cuenta: Cuenta, activo: boolean) => {
    const fallo = await enviar(
      api.PATCH("/api/admin/cuentas/{cuenta_id}", { params: { path: { cuenta_id: cuenta.id } }, body: { activo } }),
    );
    if (!fallo) listo(`La cuenta de ${cuenta.nombre} quedó ${activo ? "activa" : "desactivada"}.`);
    return fallo;
  };

  async function restablecer(cuenta: Cuenta): Promise<ErrorApi | null> {
    try {
      const { data, error } = await api.POST("/api/admin/cuentas/{cuenta_id}/restablecer", {
        params: { path: { cuenta_id: cuenta.id } },
      });
      if (!data) return comoError(error);
      listo(`Enviamos un enlace a ${cuenta.correo} para que cree otra contraseña.`, data.enlace);
      return null;
    } catch {
      return comoError(null);
    }
  }

  return (
    <>
      <Cabecera titulo="Cuentas" descripcion="Personas del equipo organizador que entran a este panel.">
        <Boton onClick={() => setFormulario("nueva")}>+ Nueva cuenta</Boton>
      </Cabecera>

      {resultado && (
        <div className="mb-6 space-y-3">
          <Mensaje error={resultado.error}>{resultado.texto}</Mensaje>
          {resultado.enlace && <EnlaceAMano enlace={resultado.enlace} />}
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem_12rem]">
        <Campo id="buscar" etiqueta="Buscar">
          {(p) => (
            <input {...p} type="search" maxLength={100} placeholder="Nombre o correo" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          )}
        </Campo>
        <Elegir
          id="filtro-rol"
          etiqueta="Rol"
          opciones={[{ id: "todos", nombre: "Todos" }, ...roles.map(({ id, nombre }) => ({ id, nombre }))]}
          valor={rol}
          cambiar={setRol}
        />
        <Elegir
          id="filtro-estado"
          etiqueta="Estado"
          opciones={[{ id: "todos", nombre: "Todos" }, ...Object.entries(ESTADO).map(([id, { nombre }]) => ({ id, nombre }))]}
          valor={estado}
          cambiar={setEstado}
        />
      </div>

      {visibles.length === 0 ? (
        <Vacio titulo="Ninguna cuenta coincide">
          <Boton
            tono="claro"
            onClick={() => {
              setBuscar("");
              setRol("todos");
              setEstado("todos");
            }}
          >
            Quitar filtros
          </Boton>
        </Vacio>
      ) : (
        <Tabla
          nombre="Cuentas"
          columnas={["Nombre", "Correo", "Rol", "Estado", "Último acceso", ""]}
          filas={visibles.map((c) => {
            const esPropia = c.correo === propia;
            return {
              id: c.id,
              celdas: [
                <span key="n" className="font-semibold">
                  {c.nombre}
                  {esPropia && <span className="font-normal text-claro/75"> (tú)</span>}
                </span>,
                <span key="c" className="break-all">
                  {c.correo}
                </span>,
                nombreRol(c.rol),
                <Etiqueta key="e" tono={ESTADO[estadoDe(c)].tono}>
                  {ESTADO[estadoDe(c)].nombre}
                </Etiqueta>,
                c.ultimo_acceso ? (
                  <time key="u" dateTime={c.ultimo_acceso} title={fechaCorta(c.ultimo_acceso)}>
                    {dia(c.ultimo_acceso)}
                  </time>
                ) : (
                  "Nunca"
                ),
                <Acciones
                  key="a"
                  de={c.nombre}
                  acciones={[
                    { nombre: "Editar", hacer: () => setFormulario(c) },
                    ...(esPropia
                      ? []
                      : c.activo
                        ? [
                            { nombre: c.pendiente ? "Enviar otra invitación" : "Restablecer acceso", hacer: () => setPregunta({ que: "restablecer", cuenta: c }) },
                            { nombre: "Desactivar", peligro: true, hacer: () => setPregunta({ que: "desactivar", cuenta: c }) },
                          ]
                        : [
                            {
                              nombre: "Activar",
                              hacer: () => void activar(c, true).then((fallo) => fallo && setResultado({ texto: fallo.mensaje, error: true })),
                            },
                          ]),
                  ]}
                />,
              ],
            };
          })}
        />
      )}
      <p className="mt-4 text-sm text-claro/75">{cuantos(visibles.length, "cuenta", "cuentas")}</p>

      {formulario && (
        <Formulario
          cuenta={formulario === "nueva" ? null : formulario}
          esPropia={formulario !== "nueva" && formulario.correo === propia}
          roles={roles}
          permisos={permisos}
          cerrar={() => setFormulario(null)}
          listo={listo}
        />
      )}
      <Confirmar
        titulo={pregunta?.que === "desactivar" ? "Desactivar cuenta" : "Enviar un enlace nuevo"}
        abierto={pregunta !== null}
        cerrar={() => setPregunta(null)}
        accion={pregunta?.que === "desactivar" ? "Desactivar" : "Enviar enlace"}
        tono={pregunta?.que === "desactivar" ? "peligro" : "principal"}
        hacer={() => (pregunta!.que === "desactivar" ? activar(pregunta!.cuenta, false) : restablecer(pregunta!.cuenta))}
      >
        {pregunta?.que === "desactivar" ? (
          <p>
            Se cerrarán las sesiones de {pregunta.cuenta.nombre} y no podrá entrar hasta que vuelvas a activar su cuenta.
          </p>
        ) : (
          <p>
            La contraseña actual de {pregunta?.cuenta.nombre} dejará de servir y se cerrarán sus sesiones. Le llegará un
            enlace de un solo uso a {pregunta?.cuenta.correo}.
          </p>
        )}
      </Confirmar>
    </>
  );
}

/** Mientras el servidor no haya enviado ningún correo, el enlace se entrega a mano. */
function EnlaceAMano({ enlace }: { enlace: string }) {
  const direccion = `${location.origin}/cuenta/clave#${enlace}`;
  return (
    <div className="rounded-lg border-2 border-ambar p-4">
      <p>
        Todavía no ha salido ningún correo de este servidor. Entrega este enlace a la persona por un medio privado: sirve
        una sola vez y no se volverá a mostrar.
      </p>
      <div className="mt-2 flex items-center gap-3">
        <code className="min-w-0 grow text-sm break-all">{direccion}</code>
        <Copiar texto={direccion} que="enlace de la cuenta" />
      </div>
    </div>
  );
}

function Formulario({
  cuenta,
  esPropia,
  roles,
  permisos,
  cerrar,
  listo,
}: Pick<Props, "roles" | "permisos"> & {
  cuenta: Cuenta | null;
  esPropia: boolean;
  cerrar: () => void;
  listo: (mensaje: string, enlace?: string | null) => void;
}) {
  const inicial = { nombre: cuenta?.nombre ?? "", correo: cuenta?.correo ?? "", rol: cuenta?.rol ?? "" };
  const [datos, setDatos] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const todos: Errores = {};
  const largo = datos.nombre.trim().length;
  if (largo < 2 || largo > 80) todos.nombre = "Escribe el nombre, de 2 a 80 caracteres.";
  if (!cuenta && !esCorreo(datos.correo.trim())) todos.correo = ERROR_CORREO;
  if (!datos.rol) todos.rol = "Elige un rol.";
  const { errores, tocar, limpiar, delServidor, comprobar } = useErrores(todos);

  const cambiar = (campo: keyof typeof datos, valor: string) => {
    setDatos({ ...datos, [campo]: valor });
    limpiar(campo);
    setFallo(null);
  };
  const elegido = roles.find((r) => r.id === datos.rol);
  const conCambios = JSON.stringify(datos) !== JSON.stringify(inicial);

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!comprobar()) return;
    setOcupado(true);
    let error: ErrorApi | null = null;
    let enlace: string | null = null;
    try {
      if (cuenta) {
        error = await enviar(
          api.PATCH("/api/admin/cuentas/{cuenta_id}", {
            params: { path: { cuenta_id: cuenta.id } },
            body: { nombre: datos.nombre, rol: datos.rol },
          }),
        );
      } else {
        const respuesta = await api.POST("/api/admin/cuentas", { body: datos });
        if (respuesta.data) enlace = respuesta.data.enlace;
        else error = comoError(respuesta.error);
      }
    } catch {
      error = comoError(null);
    }
    setOcupado(false);
    if (!error) return listo(cuenta ? "Cuenta guardada." : `Invitamos a ${datos.correo.trim()} por correo.`, enlace);
    delServidor(error);
    if (!error.campo) setFallo(error.mensaje);
  }

  return (
    <Lateral
      titulo={cuenta ? "Editar cuenta" : "Nueva cuenta"}
      abierto
      cerrar={cerrar}
      conCambios={conCambios}
      pie={
        <Boton type="submit" form="cuenta" disabled={ocupado || !conCambios}>
          {ocupado ? "Guardando…" : cuenta ? "Guardar cambios" : "Crear cuenta"}
        </Boton>
      }
    >
      <form id="cuenta" onSubmit={guardar} noValidate className="space-y-5">
        <Campo id="nombre" etiqueta="Nombre" cuenta={[datos.nombre.length, 80]} error={errores.nombre}>
          {(p) => (
            <input {...p} maxLength={80} value={datos.nombre} onChange={(e) => cambiar("nombre", e.target.value)} onBlur={() => tocar("nombre")} />
          )}
        </Campo>
        <Campo
          id="correo"
          etiqueta="Correo"
          ayuda={cuenta ? "El correo no se puede cambiar. Si es otro, crea una cuenta nueva." : "Le llegará una invitación para crear su contraseña."}
          error={errores.correo}
        >
          {(p) => (
            <input
              {...p}
              type="email"
              autoCapitalize="none"
              maxLength={254}
              readOnly={Boolean(cuenta)}
              value={datos.correo}
              onChange={(e) => cambiar("correo", e.target.value)}
              onBlur={() => tocar("correo")}
            />
          )}
        </Campo>
        <Elegir
          id="rol"
          etiqueta="Rol"
          vacio="Elige un rol"
          opciones={roles.map(({ id, nombre }) => ({ id, nombre }))}
          valor={datos.rol}
          cambiar={(valor) => cambiar("rol", valor)}
          error={errores.rol}
          ayuda={esPropia ? "Es tu propia cuenta: si cambias de rol, puedes perder acceso a esta pantalla." : undefined}
        />
        {elegido && (
          <section className="rounded-lg border border-brillo/40 p-4">
            <h3 className="font-semibold">Con el rol {elegido.nombre} podrá:</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {permisos
                .filter(({ id }) => elegido.permisos.includes(id))
                .map(({ id, descripcion }) => (
                  <li key={id}>{descripcion}</li>
                ))}
            </ul>
            {elegido.permisos.length === 0 && <p className="mt-2">Entrar al panel, sin ningún permiso todavía.</p>}
          </section>
        )}
        {fallo && <Mensaje error>{fallo}</Mensaje>}
      </form>
    </Lateral>
  );
}
