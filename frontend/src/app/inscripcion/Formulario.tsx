"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CamposDelEquipo, CamposPersonas } from "@/components/CamposEquipo";
import { Codigo } from "@/components/Codigo";
import { ElegirArchivo } from "@/components/ElegirArchivo";
import { Faja } from "@/components/tejido/Dibujos";
import { Boton, Campo, claseBoton, Mensaje } from "@/components/ui";
import { api, comoError, type ErrorApi, enviar, type Esquemas, subir } from "@/lib/api/navegador";
import { dinero, fechaHora, peso } from "@/lib/formato";
import {
  type DatosEquipo,
  EQUIPO_VACIO,
  type Errores,
  esCorreo,
  paraEnviar,
  validarArchivo,
  validarEquipo,
  validarPersonas,
} from "@/lib/validar";

type Props = {
  costo: number;
  maximo: number;
  minimo: number;
  cierra: string;
  formasPago: string[];
  universidades: string[];
};
type Borrador = DatosEquipo & { lider_correo: string };

const CLAVE_BORRADOR = "hatary-borrador";
const PASOS = ["El equipo", "Las personas", "El pago", "Revisa y envía"];

function leerBorrador(): Borrador {
  const vacio = { ...EQUIPO_VACIO, lider_correo: "" };
  try {
    return { ...vacio, ...JSON.parse(localStorage.getItem(CLAVE_BORRADOR) ?? "{}") };
  } catch {
    return vacio;
  }
}

/** En qué paso está cada campo, para volver a él si el servidor lo rechaza. */
const pasoDe = (campo: string) =>
  ["nombre", "universidad", "semestre"].includes(campo) ? 0 : campo === "archivo" ? 2 : campo === "acepta" ? 3 : 1;

const sinCambios = () => () => {};

export function Formulario(props: Props) {
  // El borrador vive en el navegador: hasta hidratar no se puede leer
  const listo = useSyncExternalStore(sinCambios, () => true, () => false);
  return listo ? (
    <Pasos {...props} />
  ) : (
    <>
      <p>Cargando el formulario…</p>
      <noscript>Para inscribirte necesitas activar JavaScript en tu navegador.</noscript>
    </>
  );
}

function Pasos({ costo, maximo, minimo, cierra, formasPago, universidades }: Props) {
  const [datos, setDatos] = useState(leerBorrador);
  const [paso, setPaso] = useState(0);
  const [errores, setErrores] = useState<Errores>({});
  const [archivo, setArchivo] = useState<File | null>(null);
  const [acepta, setAcepta] = useState(false);
  const [pideCodigo, setPideCodigo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [avance, setAvance] = useState<number | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [inscrito, setInscrito] = useState<{ equipo: Esquemas["MiEquipo"]; pendiente: string | null } | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const primero = useRef(true);

  useEffect(() => {
    if (primero.current) primero.current = false;
    else titulo.current?.focus();
  }, [paso, pideCodigo, inscrito]);

  function cambiar(cambios: Partial<Borrador>) {
    const nuevos = { ...datos, ...cambios };
    setDatos(nuevos);
    setErrores((e) => Object.fromEntries(Object.entries(e).filter(([campo]) => !(campo.split(".")[0] in cambios))));
    try {
      localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(nuevos));
    } catch {
      // Sin espacio o en modo privado: el formulario sigue, solo que sin borrador
    }
  }

  function mostrar(nuevos: Errores) {
    setErrores(nuevos);
    const campo = Object.keys(nuevos)[0];
    if (campo) requestAnimationFrame(() => document.getElementById(campo)?.focus());
    return !campo;
  }

  function erroresDe(numero: number): Errores {
    if (numero === 0) return validarEquipo(datos);
    if (numero === 1) {
      const personas = validarPersonas(datos, minimo);
      return esCorreo(datos.lider_correo)
        ? personas
        : { lider_correo: "Escribe un correo completo, como nombre@uta.edu.ec.", ...personas };
    }
    if (numero === 2) {
      const error = archivo ? validarArchivo(archivo, 5) : "Sube el comprobante de pago.";
      return error ? { archivo: error } : {};
    }
    return acepta ? {} : { acepta: "Debes aceptar para inscribir al equipo." };
  }

  function continuar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!mostrar(erroresDe(paso))) return;
    if (paso < 3) setPaso(paso + 1);
    else void empezarEnvio();
  }

  function mostrarFallo(error: ErrorApi) {
    setPideCodigo(false);
    setFallo(error.mensaje);
    if (error.campo) {
      setPaso(pasoDe(error.campo));
      setErrores({ [error.campo]: error.mensaje });
    }
  }

  async function empezarEnvio() {
    setOcupado(true);
    setFallo(null);
    const correo = datos.lider_correo.trim().toLowerCase();
    const sesion = await api.GET("/api/sesion").catch(() => null);
    if (sesion?.data?.tipo === "lider" && sesion.data.correo === correo) await inscribir();
    else {
      const error = await enviar(api.POST("/api/sesion/codigo", { body: { correo } }));
      if (error) mostrarFallo(error);
      else setPideCodigo(true);
    }
    setOcupado(false);
  }

  async function inscribir() {
    if (!archivo) return;
    const respuesta = await api
      .POST("/api/equipo", { body: { ...paraEnviar(datos), acepta } })
      .catch((error: unknown) => ({ data: undefined, error }));
    if (!respuesta.data) return mostrarFallo(comoError(respuesta.error));
    const formulario = new FormData();
    formulario.append("archivo", archivo);
    setAvance(0);
    const error = await subir("/api/equipo/comprobante", formulario, setAvance);
    localStorage.removeItem(CLAVE_BORRADOR);
    setInscrito({ equipo: respuesta.data, pendiente: error?.mensaje ?? null });
  }

  if (inscrito) {
    const { equipo, pendiente } = inscrito;
    return (
      <div className="space-y-6">
        <h2 ref={titulo} tabIndex={-1} className="text-2xl font-bold">
          {pendiente ? "Tu equipo quedó inscrito, pero falta el comprobante" : "Listo, tu equipo está inscrito"}
        </h2>
        <p>
          Tu código es <strong className="text-2xl">{equipo.codigo}</strong>
        </p>
        <Faja nombre={equipo.nombre} integrantes={equipo.integrantes.length + 1} className="h-auto w-full" />
        <p>Esta es la faja de {equipo.nombre}. No hay otra igual.</p>
        {pendiente ? (
          <Mensaje error>{pendiente} Puedes subirlo desde tu panel sin llenar todo otra vez.</Mensaje>
        ) : (
          <p>Finanzas revisará tu pago. Te avisaremos por correo cuando esté confirmado.</p>
        )}
        <Link href="/equipo" className={claseBoton()}>
          Ir a mi panel
        </Link>
      </div>
    );
  }

  const encabezado = (texto: string) => (
    <h2 ref={titulo} tabIndex={-1} className="text-2xl font-bold outline-none">
      {texto}
    </h2>
  );

  if (pideCodigo) {
    return (
      <div className="space-y-6">
        {encabezado("Confirma tu correo")}
        <Codigo
          correo={datos.lider_correo.trim().toLowerCase()}
          boton="Confirmar e inscribir"
          alEntrar={inscribir}
          cambiarCorreo={() => {
            setPideCodigo(false);
            setPaso(1);
          }}
        />
        {avance !== null && <Progreso avance={avance} />}
      </div>
    );
  }

  return (
    <form onSubmit={continuar} noValidate className="space-y-6">
      <ol className="flex gap-2" aria-label="Pasos">
        {PASOS.map((nombre, i) => (
          <li key={nombre} aria-current={i === paso ? "step" : undefined} className="grow basis-0">
            <span className={`block h-2 ${i <= paso ? "bg-coch" : "bg-anil/15"}`} />
            <span className="sr-only sm:not-sr-only sm:text-sm">
              {i + 1}. {nombre}
            </span>
          </li>
        ))}
      </ol>
      {encabezado(`${paso + 1}. ${PASOS[paso]}`)}
      {fallo && <Mensaje error>{fallo}</Mensaje>}

      {paso === 0 && (
        <CamposDelEquipo datos={datos} errores={errores} cambiar={cambiar} universidades={universidades} />
      )}

      {paso === 1 && (
        <>
          <p>El líder inscribe al equipo y es la única persona que entra al panel.</p>
          <Campo
            id="lider_correo"
            etiqueta="Líder: correo"
            ayuda="Aquí llegan el código de ingreso y los avisos."
            error={errores.lider_correo}
          >
            {(p) => (
              <input
                {...p}
                type="email"
                autoComplete="email"
                value={datos.lider_correo}
                onChange={(e) => cambiar({ lider_correo: e.target.value })}
              />
            )}
          </Campo>
          <CamposPersonas datos={datos} errores={errores} cambiar={cambiar} maximo={maximo} />
        </>
      )}

      {paso === 2 && (
        <>
          <p>
            Costo por equipo: <strong>{dinero(costo)}</strong>. Paga hasta el {fechaHora(cierra)}.
          </p>
          {formasPago.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5">
              {formasPago.map((forma) => (
                <li key={forma}>{forma}</li>
              ))}
            </ul>
          ) : (
            <p>La organización todavía no publica los datos de pago. Tu avance queda guardado en este navegador.</p>
          )}
          <ElegirArchivo
            id="archivo"
            etiqueta="Comprobante de pago"
            ayuda="JPG, PNG o PDF de hasta 5 MB. Si aparece un número de cuenta que no hace falta, puedes taparlo."
            acepta="image/jpeg,image/png,application/pdf"
            archivo={archivo}
            error={errores.archivo}
            elegir={(nuevo) => {
              setArchivo(nuevo);
              const error = nuevo && validarArchivo(nuevo, 5);
              setErrores(error ? { archivo: error } : {});
            }}
          />
        </>
      )}

      {paso === 3 && (
        <>
          <Resumen titulo="El equipo" corregir={() => setPaso(0)}>
            <p>{datos.nombre}</p>
            <p>{datos.universidad}</p>
            <p>Semestre {datos.semestre}</p>
          </Resumen>
          <Resumen titulo="Las personas" corregir={() => setPaso(1)}>
            <p>{datos.lider_nombre} (líder)</p>
            <p className="break-all">{datos.lider_correo}</p>
            <p>{datos.lider_celular}</p>
            {datos.integrantes.map((nombre, i) => (
              <p key={i}>{nombre}</p>
            ))}
          </Resumen>
          <Resumen titulo="El pago" corregir={() => setPaso(2)}>
            <p className="break-all">
              {archivo?.name} ({peso(archivo?.size ?? 0)})
            </p>
          </Resumen>
          <div>
            <label className="flex items-start gap-3">
              <input
                id="acepta"
                type="checkbox"
                checked={acepta}
                aria-invalid={errores.acepta ? true : undefined}
                aria-describedby={errores.acepta ? "acepta-error" : undefined}
                onChange={(e) => {
                  setAcepta(e.target.checked);
                  setErrores({});
                }}
                className="mt-1 size-6 shrink-0 accent-coch"
              />
              <span>
                Acepto las{" "}
                <a href="/reglas" target="_blank" className="underline underline-offset-4">
                  reglas
                </a>{" "}
                y el{" "}
                <a href="/uso-de-datos" target="_blank" className="underline underline-offset-4">
                  uso de los datos
                </a>{" "}
                de mi equipo. Confirmo que mis compañeros saben que los inscribo y están de acuerdo.
              </span>
            </label>
            {errores.acepta && (
              <p id="acepta-error" className="mt-1 text-sm font-semibold text-coch">
                {errores.acepta}
              </p>
            )}
          </div>
        </>
      )}

      {avance !== null && <Progreso avance={avance} />}
      <div className="flex flex-wrap gap-3">
        {paso > 0 && (
          <Boton tono="claro" disabled={ocupado} onClick={() => setPaso(paso - 1)}>
            Volver
          </Boton>
        )}
        <Boton type="submit" disabled={ocupado}>
          {ocupado ? "Enviando…" : paso === 3 ? "Inscribir equipo" : "Continuar"}
        </Boton>
      </div>
    </form>
  );
}

function Progreso({ avance }: { avance: number }) {
  return (
    <label className="block">
      Subiendo el comprobante: {avance} %
      <progress value={avance} max={100} className="block h-3 w-full accent-coch" />
    </label>
  );
}

function Resumen({
  titulo,
  corregir,
  children,
}: {
  titulo: string;
  corregir: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="flex items-start justify-between gap-4 border-b-2 border-anil/15 pb-4">
      <div className="min-w-0">
        <h3 className="font-bold">{titulo}</h3>
        {children}
      </div>
      <Boton tono="claro" aria-label={`Corregir: ${titulo}`} onClick={corregir}>
        Corregir
      </Boton>
    </section>
  );
}
