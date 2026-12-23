"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { Boton, Campo, Mensaje } from "@/components/ui";
import { api, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";

type Cuenta = Esquemas["Cuenta"];
type Rol = Esquemas["Rol"];
type Permiso = Esquemas["Permiso"];

const CAMPOS_NUEVA_CUENTA = new Set(["correo", "nombre", "rol", "clave"]);
const CAMPOS_ROL = new Set(["rol_id", "nombre"]);

function alternarElemento(lista: string[], valor: string) {
  return lista.includes(valor) ? lista.filter((item) => item !== valor) : [...lista, valor];
}

function FilaCuenta({ cuenta, roles }: { cuenta: Cuenta; roles: Rol[] }) {
  const router = useRouter();
  const [rol, setRol] = useState(cuenta.rol);
  const [activo, setActivo] = useState(cuenta.activo);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const [editandoClave, setEditandoClave] = useState(false);
  const [claveTemporal, setClaveTemporal] = useState("");
  const [enviandoClave, setEnviandoClave] = useState(false);
  const [errorClave, setErrorClave] = useState<ErrorApi | null>(null);

  async function guardarCuenta() {
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(
      api.PATCH("/api/admin/cuentas/{cuenta_id}", {
        params: { path: { cuenta_id: cuenta.id } },
        body: { rol, activo },
      }),
    );
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setExito("Cuenta actualizada.");
    router.refresh();
  }

  async function guardarClave(e: React.FormEvent) {
    e.preventDefault();
    setEnviandoClave(true);
    setErrorClave(null);
    setExito(null);
    const fallo = await enviar(
      api.PATCH("/api/admin/cuentas/{cuenta_id}", {
        params: { path: { cuenta_id: cuenta.id } },
        body: { clave: claveTemporal },
      }),
    );
    setEnviandoClave(false);
    if (fallo) {
      setErrorClave(fallo);
      return;
    }
    setClaveTemporal("");
    setEditandoClave(false);
    setExito("Contraseña temporal actualizada.");
    router.refresh();
  }

  const tieneFilaExtra = editandoClave || Boolean(error && error.campo !== "rol") || Boolean(exito);

  return (
    <Fragment>
      <tr className={`${tieneFilaExtra ? "" : "border-b border-brillo/30"} align-top`}>
        <td className="py-3 pr-4 font-semibold">{cuenta.nombre}</td>
        <td className="py-3 pr-4">{cuenta.correo}</td>
        <td className="min-w-44 py-3 pr-4">
          <Campo
            id={`cuenta-${cuenta.id}-rol`}
            etiqueta={<span className="sr-only">Rol de {cuenta.nombre}</span>}
            error={error?.campo === "rol" ? error.mensaje : null}
          >
            {(props) => (
              <select {...props} value={rol} onChange={(e) => setRol(e.target.value)}>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
              </select>
            )}
          </Campo>
        </td>
        <td className="py-3 pr-4">
          <label
            htmlFor={`cuenta-${cuenta.id}-activa`}
            className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap"
          >
            <input
              id={`cuenta-${cuenta.id}-activa`}
              type="checkbox"
              className="size-5 shrink-0 accent-ambar"
              checked={activo}
              onChange={(e) => setActivo(e.target.checked)}
            />
            <span>{activo ? "Activa" : "Inactiva"}</span>
          </label>
        </td>
        <td className="py-3 pr-4 text-sm">
          {cuenta.debe_cambiar_clave ? "Debe cambiar su contraseña" : "Contraseña definitiva"}
        </td>
        <td className="py-3">
          <div className="flex flex-wrap gap-2">
            <Boton disabled={enviando} onClick={() => void guardarCuenta()}>
              Guardar
            </Boton>
            <Boton
              tono="claro"
              disabled={enviando || enviandoClave}
              onClick={() => {
                setErrorClave(null);
                setEditandoClave((previo) => !previo);
              }}
            >
              Nueva clave temporal
            </Boton>
          </div>
        </td>
      </tr>

      {tieneFilaExtra && (
        <tr className="border-b border-brillo/30">
          <td colSpan={6} className="pb-4 pt-1">
            <div className="space-y-3 border-l-4 border-brillo/30 pl-4">
              {error && error.campo !== "rol" && <Mensaje error>{error.mensaje}</Mensaje>}
              {exito && <Mensaje>{exito}</Mensaje>}

              {editandoClave && (
                <form onSubmit={(e) => void guardarClave(e)} className="max-w-md space-y-3">
                  <Campo
                    id={`cuenta-${cuenta.id}-clave`}
                    etiqueta={`Nueva contraseña temporal para ${cuenta.nombre}`}
                    ayuda="Es temporal: la persona debe cambiarla al entrar. Mínimo 12 caracteres."
                    error={errorClave?.campo === "clave" ? errorClave.mensaje : null}
                  >
                    {(props) => (
                      <input
                        {...props}
                        type="password"
                        autoComplete="new-password"
                        minLength={12}
                        required
                        value={claveTemporal}
                        onChange={(e) => setClaveTemporal(e.target.value)}
                      />
                    )}
                  </Campo>
                  {errorClave && errorClave.campo !== "clave" && (
                    <Mensaje error>{errorClave.mensaje}</Mensaje>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Boton type="submit" disabled={enviandoClave}>
                      Guardar clave
                    </Boton>
                    <Boton
                      tono="claro"
                      disabled={enviandoClave}
                      onClick={() => {
                        setEditandoClave(false);
                        setClaveTemporal("");
                        setErrorClave(null);
                      }}
                    >
                      Cancelar
                    </Boton>
                  </div>
                </form>
              )}
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

function FormularioNuevaCuenta({ roles }: { roles: Rol[] }) {
  const router = useRouter();
  const [correo, setCorreo] = useState("");
  const [nombre, setNombre] = useState("");
  const [rol, setRol] = useState(roles[0]?.id ?? "");
  const [clave, setClave] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const rolActual = roles.some((r) => r.id === rol) ? rol : (roles[0]?.id ?? "");

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(
      api.POST("/api/admin/cuentas", {
        body: { correo, nombre, rol: rolActual, clave },
      }),
    );
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setCorreo("");
    setNombre("");
    setClave("");
    setExito("Cuenta creada.");
    router.refresh();
  }

  const errorGeneral =
    error && (!error.campo || !CAMPOS_NUEVA_CUENTA.has(error.campo)) ? error.mensaje : null;

  return (
    <section className="space-y-4 border-b-2 border-brillo/30 pb-8">
      <h2 className="text-2xl font-bold">Nueva cuenta</h2>
      <form onSubmit={(e) => void crear(e)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo
            id="nueva-cuenta-correo"
            etiqueta="Correo"
            error={error?.campo === "correo" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="email"
                autoComplete="email"
                required
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
              />
            )}
          </Campo>

          <Campo
            id="nueva-cuenta-nombre"
            etiqueta="Nombre"
            error={error?.campo === "nombre" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            )}
          </Campo>

          <Campo
            id="nueva-cuenta-rol"
            etiqueta="Rol"
            error={error?.campo === "rol" ? error.mensaje : null}
          >
            {(props) => (
              <select
                {...props}
                required
                value={rolActual}
                onChange={(e) => setRol(e.target.value)}
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
              </select>
            )}
          </Campo>

          <Campo
            id="nueva-cuenta-clave"
            etiqueta="Contraseña temporal"
            ayuda="Es temporal: la persona debe cambiarla al entrar."
            error={error?.campo === "clave" ? error.mensaje : null}
          >
            {(props) => (
              <input
                {...props}
                type="password"
                autoComplete="new-password"
                minLength={12}
                required
                value={clave}
                onChange={(e) => setClave(e.target.value)}
              />
            )}
          </Campo>
        </div>

        {errorGeneral && <Mensaje error>{errorGeneral}</Mensaje>}
        {exito && <Mensaje>{exito}</Mensaje>}

        <Boton type="submit" disabled={enviando || !rolActual}>
          Crear cuenta
        </Boton>
      </form>
    </section>
  );
}

function EditorRol({ rol, permisos }: { rol: Rol; permisos: Permiso[] }) {
  const router = useRouter();
  const [nombre, setNombre] = useState(rol.nombre);
  const [seleccionados, setSeleccionados] = useState<string[]>(rol.permisos);
  const [segundoFactor, setSegundoFactor] = useState(rol.segundo_factor);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(
      api.PUT("/api/admin/roles/{rol_id}", {
        params: { path: { rol_id: rol.id } },
        body: { nombre, permisos: seleccionados, segundo_factor: segundoFactor },
      }),
    );
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setExito("Rol guardado.");
    router.refresh();
  }

  async function borrar() {
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(
      api.DELETE("/api/admin/roles/{rol_id}", {
        params: { path: { rol_id: rol.id } },
      }),
    );
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setConfirmandoBorrado(false);
    router.refresh();
  }

  const errorGeneral = error && error.campo !== "nombre" ? error.mensaje : null;

  return (
    <form onSubmit={(e) => void guardar(e)} className="space-y-4 border-b border-brillo/30 pb-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xl font-bold">{rol.nombre}</h3>
        <span className="text-sm text-claro/75">Identificador: {rol.id}</span>
      </div>

      <Campo
        id={`rol-${rol.id}-nombre`}
        etiqueta="Nombre del rol"
        error={error?.campo === "nombre" ? error.mensaje : null}
      >
        {(props) => (
          <input
            {...props}
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
        )}
      </Campo>

      <fieldset className="space-y-1">
        <legend className="mb-1 font-semibold">Permisos</legend>
        <div className="grid gap-1 sm:grid-cols-2">
          {permisos.map((permiso) => (
            <label
              key={permiso.id}
              htmlFor={`rol-${rol.id}-perm-${permiso.id}`}
              className="flex min-h-11 items-center gap-3"
            >
              <input
                id={`rol-${rol.id}-perm-${permiso.id}`}
                type="checkbox"
                className="size-5 shrink-0 accent-ambar"
                checked={seleccionados.includes(permiso.id)}
                onChange={() => setSeleccionados((previo) => alternarElemento(previo, permiso.id))}
              />
              <span>{permiso.descripcion}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label
        htmlFor={`rol-${rol.id}-segundo-factor`}
        className="inline-flex min-h-11 items-center gap-3"
      >
        <input
          id={`rol-${rol.id}-segundo-factor`}
          type="checkbox"
          className="size-5 shrink-0 accent-ambar"
          checked={segundoFactor}
          onChange={(e) => setSegundoFactor(e.target.checked)}
        />
        <span>Pedir un código por correo al entrar</span>
      </label>

      {errorGeneral && <Mensaje error>{errorGeneral}</Mensaje>}
      {exito && <Mensaje>{exito}</Mensaje>}

      {confirmandoBorrado ? (
        <div className="space-y-3 border-2 border-alerta p-4">
          <p className="font-semibold">
            ¿Eliminar el rol {rol.nombre}? No se puede deshacer.
          </p>
          <div className="flex flex-wrap gap-3">
            <Boton tono="peligro" disabled={enviando} onClick={() => void borrar()}>
              Confirmar eliminación
            </Boton>
            <Boton tono="claro" disabled={enviando} onClick={() => setConfirmandoBorrado(false)}>
              Cancelar
            </Boton>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" disabled={enviando}>
            Guardar rol
          </Boton>
          <Boton tono="peligro" disabled={enviando} onClick={() => setConfirmandoBorrado(true)}>
            Eliminar rol
          </Boton>
        </div>
      )}
    </form>
  );
}

function FormularioNuevoRol({ roles, permisos }: { roles: Rol[]; permisos: Permiso[] }) {
  const router = useRouter();
  const [rolId, setRolId] = useState("");
  const [nombre, setNombre] = useState("");
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [segundoFactor, setSegundoFactor] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    const idLimpio = rolId.trim();
    if (roles.some((r) => r.id === idLimpio)) {
      setError({
        codigo: "rol_duplicado",
        campo: "rol_id",
        mensaje: "Ya existe un rol con ese identificador.",
      });
      return;
    }
    setEnviando(true);
    setError(null);
    setExito(null);
    const fallo = await enviar(
      api.PUT("/api/admin/roles/{rol_id}", {
        params: { path: { rol_id: idLimpio } },
        body: { nombre, permisos: seleccionados, segundo_factor: segundoFactor },
      }),
    );
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setRolId("");
    setNombre("");
    setSeleccionados([]);
    setSegundoFactor(false);
    setExito("Rol creado.");
    router.refresh();
  }

  const errorGeneral = error && (!error.campo || !CAMPOS_ROL.has(error.campo)) ? error.mensaje : null;

  return (
    <form onSubmit={(e) => void crear(e)} className="space-y-4 pt-2">
      <h3 className="text-xl font-bold">Nuevo rol</h3>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          id="nuevo-rol-id"
          etiqueta="Identificador"
          ayuda="Solo letras minúsculas y guion bajo, entre 2 y 30 caracteres."
          error={error?.campo === "rol_id" ? error.mensaje : null}
        >
          {(props) => (
            <input
              {...props}
              type="text"
              required
              pattern="[a-z][a-z_]{1,29}"
              value={rolId}
              onChange={(e) => setRolId(e.target.value)}
            />
          )}
        </Campo>

        <Campo
          id="nuevo-rol-nombre"
          etiqueta="Nombre del rol"
          error={error?.campo === "nombre" ? error.mensaje : null}
        >
          {(props) => (
            <input
              {...props}
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          )}
        </Campo>
      </div>

      <fieldset className="space-y-1">
        <legend className="mb-1 font-semibold">Permisos</legend>
        <div className="grid gap-1 sm:grid-cols-2">
          {permisos.map((permiso) => (
            <label
              key={permiso.id}
              htmlFor={`nuevo-rol-perm-${permiso.id}`}
              className="flex min-h-11 items-center gap-3"
            >
              <input
                id={`nuevo-rol-perm-${permiso.id}`}
                type="checkbox"
                className="size-5 shrink-0 accent-ambar"
                checked={seleccionados.includes(permiso.id)}
                onChange={() => setSeleccionados((previo) => alternarElemento(previo, permiso.id))}
              />
              <span>{permiso.descripcion}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label
        htmlFor="nuevo-rol-segundo-factor"
        className="flex w-fit min-h-11 items-center gap-3"
      >
        <input
          id="nuevo-rol-segundo-factor"
          type="checkbox"
          className="size-5 shrink-0 accent-ambar"
          checked={segundoFactor}
          onChange={(e) => setSegundoFactor(e.target.checked)}
        />
        <span>Pedir un código por correo al entrar</span>
      </label>

      {errorGeneral && <Mensaje error>{errorGeneral}</Mensaje>}
      {exito && <Mensaje>{exito}</Mensaje>}

      <Boton type="submit" disabled={enviando}>
        Crear rol
      </Boton>
    </form>
  );
}

export function PanelCuentas({
  cuentas,
  roles,
  permisos,
}: {
  cuentas: Cuenta[];
  roles: Rol[];
  permisos: Permiso[];
}) {
  return (
    <div className="space-y-10">
      <section className="space-y-4 border-b-2 border-brillo/30 pb-8">
        <h2 className="text-2xl font-bold">Cuentas</h2>
        {cuentas.length === 0 ? (
          <p className="text-claro/75">No hay cuentas registradas.</p>
        ) : (
          <div
            className="overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Tabla de cuentas"
          >
            <table className="w-full min-w-[54rem] border-collapse text-left">
              <thead>
                <tr className="border-b-2 border-brillo/30">
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Nombre
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Correo
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Rol
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Estado
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Contraseña
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {cuentas.map((cuenta) => (
                  <FilaCuenta key={cuenta.id} cuenta={cuenta} roles={roles} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FormularioNuevaCuenta roles={roles} />

      <section className="space-y-6">
        <h2 className="text-2xl font-bold">Roles y permisos</h2>
        <div className="space-y-6">
          {roles.map((rol) => (
            <EditorRol key={rol.id} rol={rol} permisos={permisos} />
          ))}
        </div>
        <FormularioNuevoRol roles={roles} permisos={permisos} />
      </section>
    </div>
  );
}
