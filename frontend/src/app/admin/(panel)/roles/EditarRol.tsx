"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BarraGuardar } from "@/components/BarraGuardar";
import { Elegir } from "@/components/Elegir";
import { Interruptor } from "@/components/Interruptor";
import { Cabecera, Tarjeta } from "@/components/panel";
import { Boton, Campo } from "@/components/ui";
import { Confirmar } from "@/components/Ventanas";
import { api, comoError, enviar, type ErrorApi, type Esquemas } from "@/lib/api/navegador";
import { enfocar } from "@/lib/errores";
import { cuantos } from "@/lib/formato";

type Permiso = Esquemas["Permiso"];

/** Marcar un permiso marca los que necesita; quitarlo quita los que dependen de él. */
export function alternar(elegidos: Set<string>, permisos: Permiso[], id: string, marcar: boolean) {
  const nuevos = new Set(elegidos);
  const requiere = (p: string) => permisos.find((permiso) => permiso.id === p)?.requiere;
  if (marcar) for (let p: string | null | undefined = id; p; p = requiere(p)) nuevos.add(p);
  else {
    nuevos.delete(id);
    for (const p of permisos) if (p.requiere === id && nuevos.has(p.id)) return alternar(nuevos, permisos, p.id, false);
  }
  return nuevos;
}

export function EditarRol({ rol, roles, permisos }: { rol: Esquemas["Rol"] | null; roles: Esquemas["Rol"][]; permisos: Permiso[] }) {
  const router = useRouter();
  const inicial = { nombre: rol?.nombre ?? "", codigo: rol?.segundo_factor ?? false, elegidos: new Set(rol?.permisos) };
  const [nombre, setNombre] = useState(inicial.nombre);
  const [codigo, setCodigo] = useState(inicial.codigo);
  const [elegidos, setElegidos] = useState(inicial.elegidos);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [pasarA, setPasarA] = useState("");

  const conCambios =
    nombre !== inicial.nombre ||
    codigo !== inicial.codigo ||
    elegidos.size !== inicial.elegidos.size ||
    [...elegidos].some((p) => !inicial.elegidos.has(p));
  const alCambiar = () => {
    setError(null);
    setNota(null);
  };

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    if (nombre.trim().length < 2) {
      setError({ codigo: "dato_invalido", campo: "nombre", mensaje: "Escribe el nombre del rol, de 2 a 60 caracteres." });
      return enfocar("nombre");
    }
    setOcupado(true);
    const body = { nombre, segundo_factor: codigo, permisos: [...elegidos] };
    let fallo: ErrorApi | null = null;
    let nuevo: string | undefined;
    if (rol) fallo = await enviar(api.PUT("/api/admin/roles/{rol_id}", { params: { path: { rol_id: rol.id } }, body }));
    else {
      try {
        const respuesta = await api.POST("/api/admin/roles", { body });
        nuevo = respuesta.data?.id;
        if (!nuevo) fallo = comoError(respuesta.error);
      } catch {
        fallo = comoError(null);
      }
    }
    setOcupado(false);
    setError(fallo);
    if (fallo) return fallo.campo && enfocar(fallo.campo);
    if (nuevo) return router.replace(`/admin/roles/${nuevo}`);
    setNota("Rol guardado.");
    router.refresh();
  }

  const grupos = [...new Set(permisos.map(({ grupo }) => grupo))];
  return (
    <>
      <Link href="/admin/roles" className="mb-2 inline-flex min-h-11 items-center underline underline-offset-4">
        ← Roles
      </Link>
      <Cabecera
        titulo={rol ? rol.nombre : "Nuevo rol"}
        descripcion={
          rol?.protegido
            ? "Es el rol principal: conserva siempre todos sus permisos y no se puede eliminar."
            : rol && `Lo ${rol.cuentas === 1 ? "usa" : "usan"} ${cuantos(rol.cuentas, "cuenta", "cuentas")}.`
        }
      >
        {rol && !rol.protegido && (
          <Boton tono="peligro" onClick={() => setBorrando(true)}>
            Eliminar rol
          </Boton>
        )}
      </Cabecera>

      <form onSubmit={guardar} noValidate className="space-y-6">
        <div className="max-w-xl">
          <Campo id="nombre" etiqueta="Nombre del rol" cuenta={[nombre.length, 60]} error={error?.campo === "nombre" ? error.mensaje : null}>
            {(p) => (
              <input
                {...p}
                maxLength={60}
                value={nombre}
                onChange={(e) => {
                  setNombre(e.target.value);
                  alCambiar();
                }}
              />
            )}
          </Campo>
        </div>

        <Tarjeta titulo="Seguridad del acceso">
          <Interruptor
            activo={codigo}
            cambiar={(valor) => {
              setCodigo(valor);
              alCambiar();
            }}
            ayuda="Además de la contraseña. Recomendado para quien administra cuentas o revisa pagos."
          >
            Pedir un código por correo al entrar
          </Interruptor>
        </Tarjeta>

        <Tarjeta titulo="Permisos" descripcion="Al marcar uno se marcan también los que necesita.">
          <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
            {grupos.map((grupo) => {
              const suyos = permisos.filter((p) => p.grupo === grupo);
              const completo = suyos.every(({ id }) => elegidos.has(id));
              return (
                <fieldset key={grupo}>
                  <legend className="sr-only">{grupo}</legend>
                  <div className="flex items-center justify-between gap-4 border-b border-brillo/40">
                    <span aria-hidden="true" className="font-semibold">
                      {grupo}
                    </span>
                    {!rol?.protegido && (
                      <button
                        type="button"
                        aria-label={`${completo ? "Quitar" : "Seleccionar"} grupo ${grupo}`}
                        className="min-h-11 cursor-pointer text-sm underline underline-offset-4"
                        onClick={() => {
                          setElegidos(suyos.reduce((acumulado, { id }) => alternar(acumulado, permisos, id, !completo), elegidos));
                          alCambiar();
                        }}
                      >
                        {completo ? "Quitar grupo" : "Seleccionar grupo"}
                      </button>
                    )}
                  </div>
                  {suyos.map(({ id, descripcion }) => (
                    <label key={id} className="flex min-h-11 cursor-pointer items-center gap-3 has-disabled:cursor-default">
                      <input
                        type="checkbox"
                        className="size-5 shrink-0 accent-ambar"
                        checked={elegidos.has(id)}
                        disabled={rol?.protegido}
                        onChange={(e) => {
                          setElegidos(alternar(elegidos, permisos, id, e.target.checked));
                          alCambiar();
                        }}
                      />
                      {descripcion}
                    </label>
                  ))}
                </fieldset>
              );
            })}
          </div>
        </Tarjeta>

        <BarraGuardar
          hay={conCambios}
          ocupado={ocupado}
          nota={error && error.campo !== "nombre" ? { texto: error.mensaje, error: true } : nota ? { texto: nota } : null}
          descartar={() => {
            setNombre(inicial.nombre);
            setCodigo(inicial.codigo);
            setElegidos(inicial.elegidos);
            alCambiar();
          }}
        />
      </form>

      {rol && (
        <Confirmar
          titulo={`Eliminar el rol ${rol.nombre}`}
          abierto={borrando}
          cerrar={() => setBorrando(false)}
          accion="Eliminar rol"
          tono="peligro"
          bloqueado={rol.cuentas > 0 && !pasarA}
          hacer={async () => {
            const fallo = await enviar(
              api.DELETE("/api/admin/roles/{rol_id}", {
                params: { path: { rol_id: rol.id }, query: { pasar_a: pasarA || undefined } },
              }),
            );
            if (!fallo) {
              router.replace("/admin/roles");
              router.refresh();
            }
            return fallo;
          }}
        >
          {rol.cuentas > 0 ? (
            <>
              <p>
                {rol.cuentas === 1 ? "Una cuenta usa" : `${rol.cuentas} cuentas usan`} este rol. Elige cuál tendrán desde ahora.
              </p>
              <Elegir
                id="pasar_a"
                etiqueta="Pasar sus cuentas a"
                vacio="Elige un rol"
                opciones={roles.filter(({ id }) => id !== rol.id).map(({ id, nombre: otro }) => ({ id, nombre: otro }))}
                valor={pasarA}
                cambiar={setPasarA}
              />
            </>
          ) : (
            <p>Ninguna cuenta lo usa. Esta acción no se puede deshacer.</p>
          )}
        </Confirmar>
      )}
    </>
  );
}
