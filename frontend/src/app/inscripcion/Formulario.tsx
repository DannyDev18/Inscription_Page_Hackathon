"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CamposDelEquipo, CamposPersonas } from "@/components/CamposEquipo";
import { CamposPago, formularioDePago, Progreso } from "@/components/CamposPago";
import { Codigo } from "@/components/Codigo";
import { DatosDePago } from "@/components/Copiar";
import { Placa } from "@/components/Teclado";
import { Boton, Campo, claseBoton, Mensaje } from "@/components/ui";
import type { Catalogo } from "@/components/Universidad";
import { api, comoError, type ErrorApi, enviar, type Esquemas, subir } from "@/lib/api/navegador";
import { enfocar, useErrores } from "@/lib/errores";
import { celular, dinero, fechaHora, hoyEnEcuador, nombreSemestre, peso, soloFecha } from "@/lib/formato";
import {
  type DatosEquipo,
  type DatosPago,
  EQUIPO_VACIO,
  type Errores,
  ERROR_CORREO,
  esCorreo,
  paraEnviar,
  sugerirCorreo,
  validarEquipo,
  validarPago,
  validarPersonas,
} from "@/lib/validar";

type Props = {
  costo: number;
  maximo: number;
  minimo: number;
  cierra: string;
  formasPago: { titulo: string; detalle: string }[];
  universidades: Catalogo;
};
type Datos = DatosEquipo & DatosPago & { lider_correo: string };
type Borrador = { datos: Datos; paso: number; guardado: number };

const CLAVE_BORRADOR = "hatary-borrador";
const CADUCA = 24 * 3600_000;
const PASOS = ["El equipo", "Las personas", "El pago", "Revisa y envía"];
const VACIO: Datos = { ...EQUIPO_VACIO, lider_correo: "", numero: "", fecha_pago: "" };

/** Lo que quedó a medias en este navegador, si no pasó un día. */
function leerBorrador(): Borrador | null {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_BORRADOR) ?? "null") as Borrador | null;
    if (guardado?.datos && Date.now() - guardado.guardado < CADUCA) {
      return { ...guardado, datos: { ...VACIO, ...guardado.datos } };
    }
    localStorage.removeItem(CLAVE_BORRADOR);
  } catch {
    // Sin acceso al almacenamiento o con datos dañados: se empieza de cero
  }
  return null;
}

/** En qué paso está cada campo, para volver a él si el servidor lo rechaza. */
const pasoDe = (campo: string) =>
  ["nombre", "universidad", "semestre"].includes(campo)
    ? 0
    : ["archivo", "numero", "fecha_pago"].includes(campo)
      ? 2
      : campo === "acepta"
        ? 3
        : 1;

function guardar(nuevos: Datos, enPaso: number) {
  try {
    localStorage.setItem(CLAVE_BORRADOR, JSON.stringify({ datos: nuevos, paso: enPaso, guardado: Date.now() }));
  } catch {
    // Sin espacio o en modo privado: el formulario sigue, solo que sin borrador
  }
}

const sinCambios = () => () => {};

export function Formulario(props: Props) {
  // El borrador vive en el navegador: hasta hidratar no se puede leer
  const listo = useSyncExternalStore(sinCambios, () => true, () => false);
  const [vuelta, setVuelta] = useState(0);
  return listo ? (
    <Pasos key={vuelta} {...props} reiniciar={() => setVuelta(vuelta + 1)} />
  ) : (
    <>
      <p>Cargando el formulario…</p>
      <noscript>Para inscribirte necesitas activar JavaScript en tu navegador.</noscript>
    </>
  );
}

function Pasos({ costo, maximo, minimo, cierra, formasPago, universidades, reiniciar }: Props & { reiniciar: () => void }) {
  const [borrador] = useState(leerBorrador);
  const [datos, setDatos] = useState(borrador?.datos ?? VACIO);
  // El archivo no se puede guardar: quien ya había pasado del pago vuelve a él
  const [paso, setPaso] = useState(Math.min(borrador?.paso ?? 0, 2));
  const [archivo, setArchivo] = useState<File | null>(null);
  const [acepta, setAcepta] = useState(false);
  const [pideCodigo, setPideCodigo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [avance, setAvance] = useState<number | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [inscrito, setInscrito] = useState<{ equipo: Esquemas["MiEquipo"]; pendiente: string | null } | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const primero = useRef(true);
  const enviando = useRef(false);
  const { errores, tocar, limpiar, delServidor, comprobar } = useErrores(erroresDe(paso));
  const sugerido = sugerirCorreo(datos.lider_correo);

  useEffect(() => {
    if (primero.current) primero.current = false;
    else titulo.current?.focus();
  }, [paso, pideCodigo, inscrito]);

  function borrar() {
    localStorage.removeItem(CLAVE_BORRADOR);
    reiniciar();
  }

  function cambiar(cambios: Partial<Datos>) {
    const nuevos = { ...datos, ...cambios };
    setDatos(nuevos);
    Object.keys(cambios).forEach((campo) => limpiar(campo));
    guardar(nuevos, paso);
  }

  function irA(nuevo: number) {
    setPaso(nuevo);
    guardar(datos, nuevo);
  }

  function erroresDe(numero: number): Errores {
    if (numero === 0) return validarEquipo(datos);
    if (numero === 1) {
      const personas = validarPersonas(datos, minimo);
      return esCorreo(datos.lider_correo) ? personas : { lider_correo: ERROR_CORREO, ...personas };
    }
    if (numero === 2) return validarPago(datos, archivo, hoyEnEcuador());
    return acepta ? {} : { acepta: "Debes aceptar para inscribir al equipo." };
  }

  function continuar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!comprobar()) return;
    setFallo(null);
    if (paso < 3) irA(paso + 1);
    else void empezarEnvio();
  }

  function mostrarFallo(error: ErrorApi) {
    setPideCodigo(false);
    setFallo(error.mensaje);
    delServidor(error);
    if (error.campo) {
      setPaso(pasoDe(error.campo));
      enfocar(error.campo);
    }
  }

  async function empezarEnvio() {
    if (enviando.current) return; // un doble clic llega antes de que el botón se desactive
    enviando.current = true;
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
    enviando.current = false;
  }

  async function inscribir() {
    if (!archivo) return;
    const respuesta = await api
      .POST("/api/equipo", { body: { ...paraEnviar(datos), acepta } })
      .catch((error: unknown) => ({ data: undefined, error }));
    if (!respuesta.data) return mostrarFallo(comoError(respuesta.error));
    setAvance(0);
    const error = await subir("/api/equipo/comprobante", formularioDePago(datos, archivo), setAvance);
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
        <Placa nombre={equipo.nombre} />
        {pendiente ? (
          <Mensaje error>{pendiente} Puedes subirlo desde Mi equipo sin llenar todo otra vez.</Mensaje>
        ) : (
          <p>Finanzas revisará tu pago. Te avisaremos por correo cuando esté confirmado.</p>
        )}
        <Link href="/equipo" className={claseBoton()}>
          Ir a mi equipo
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
            <span className={`block h-2 ${i <= paso ? "bg-ambar" : "bg-brillo/15"}`} />
            {i < paso ? (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => irA(i)}
                className="min-h-11 cursor-pointer text-left text-sm underline underline-offset-4"
              >
                {i + 1}
                <span className="sr-only sm:not-sr-only">. {nombre}</span>
              </button>
            ) : (
              <span className="sr-only sm:not-sr-only sm:inline-flex sm:min-h-11 sm:items-center sm:text-sm">
                {i + 1}. {nombre}
              </span>
            )}
          </li>
        ))}
      </ol>
      {encabezado(`${paso + 1}. ${PASOS[paso]}`)}
      {borrador && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-brillo/15 px-4 py-3">
          <p className="min-w-0 basis-72 grow">
            Recuperamos lo que escribiste en este navegador.
            {borrador.paso >= 2 && !archivo && " El comprobante hay que elegirlo otra vez."} Si el equipo es compartido,
            bórralo al terminar.
          </p>
          <Boton tono="claro" onClick={borrar}>
            Borrar datos
          </Boton>
        </div>
      )}
      {fallo && <Mensaje error>{fallo}</Mensaje>}

      {paso === 0 && (
        <CamposDelEquipo datos={datos} errores={errores} cambiar={cambiar} tocar={tocar} universidades={universidades} />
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
                maxLength={254}
                onChange={(e) => cambiar({ lider_correo: e.target.value })}
                onBlur={() => tocar("lider_correo")}
              />
            )}
          </Campo>
          {sugerido && (
            <p role="status" className="-mt-4">
              ¿Quisiste escribir{" "}
              <button
                type="button"
                onClick={() => cambiar({ lider_correo: sugerido })}
                className="min-h-11 cursor-pointer font-semibold break-all text-ambar underline underline-offset-4"
              >
                {sugerido}
              </button>
              ?
            </p>
          )}
          <CamposPersonas
            datos={datos}
            errores={errores}
            cambiar={cambiar}
            tocar={tocar}
            olvidarIntegrantes={() => limpiar("integrantes", true)}
            minimo={minimo}
            maximo={maximo}
          />
        </>
      )}

      {paso === 2 && (
        <>
          <p>
            Costo por equipo: <strong>{dinero(costo)}</strong>. Paga hasta el {fechaHora(cierra)}.
          </p>
          {formasPago.length > 0 ? (
            <DatosDePago datos={formasPago} />
          ) : (
            <p>La organización todavía no publica los datos de pago. Tu avance queda guardado en este navegador.</p>
          )}
          <CamposPago
            pago={datos}
            archivo={archivo}
            errores={errores}
            cambiar={cambiar}
            elegir={(nuevo) => {
              setArchivo(nuevo);
              limpiar("archivo");
            }}
            tocar={tocar}
          />
        </>
      )}

      {paso === 3 && (
        <>
          <Resumen titulo="El equipo" corregir={() => irA(0)}>
            <p>{datos.nombre}</p>
            <p>{datos.universidad}</p>
            <p>{nombreSemestre(Number(datos.semestre))}</p>
          </Resumen>
          <Resumen titulo="Las personas" corregir={() => irA(1)}>
            <p>{datos.lider_nombre} (líder)</p>
            <p className="break-all">{datos.lider_correo}</p>
            <p>{celular(datos.lider_celular.replace(/[\s().-]/g, "").replace(/^\+593/, "0"))}</p>
            {datos.integrantes.map((nombre, i) => (
              <p key={i}>{nombre}</p>
            ))}
          </Resumen>
          <Resumen titulo="El pago" corregir={() => irA(2)}>
            <p>
              Comprobante {datos.numero}, del {soloFecha(datos.fecha_pago)}
            </p>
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
                onChange={(e) => setAcepta(e.target.checked)}
                className="mt-1 size-6 shrink-0 accent-ambar"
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
              <p id="acepta-error" className="mt-1 text-sm font-semibold text-alerta">
                {errores.acepta}
              </p>
            )}
          </div>
        </>
      )}

      {avance !== null && <Progreso avance={avance} />}
      <div className="flex flex-wrap gap-3">
        {paso > 0 && (
          <Boton tono="claro" disabled={ocupado} onClick={() => irA(paso - 1)}>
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
    <section className="flex items-start justify-between gap-4 border-b-2 border-brillo/30 pb-4">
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
