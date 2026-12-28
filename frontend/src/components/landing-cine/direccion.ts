// La película: una sola línea de tiempo con cámara, teclado y luz para toda la página.
// Al ser una sola, dos escenas nunca escriben el mismo valor a la vez y al subir todo vuelve igual.
import { pulsaciones, TECLAS } from "@/components/teclas";
import { CAMARA, type Camara, type Datos, estado, formar, guion, MUNDO } from "./estado";
import { gsap, ScrollTrigger } from "./movimiento";

const ANCHO_COLUMNAS = 0.84;
const indice = (id: string) => TECLAS.findIndex((tecla) => tecla.id === id);

type Lugar = { t: number; alto: number };

/** Dónde empieza cada sección y cuánto mide, en alturas de pantalla. */
function medir(raiz: HTMLElement) {
  const alto = window.innerHeight;
  const lugares: Record<string, Lugar | undefined> = {};
  raiz.querySelectorAll<HTMLElement>("[data-escena]").forEach((zona) => {
    const caja = zona.getBoundingClientRect();
    lugares[zona.dataset.escena!] = { t: (caja.top + window.scrollY) / alto, alto: caja.height / alto };
  });
  return { lugares, total: (document.documentElement.scrollHeight - alto) / alto };
}

function rodar(raiz: HTMLElement, datos: Datos) {
  const { lugares, total } = medir(raiz);
  const vertical = window.innerWidth < 768;
  const aspecto = window.innerWidth / window.innerHeight;
  Object.assign(estado.camara, CAMARA);
  Object.assign(estado.mundo, MUNDO);
  estado.scroll.forEach((tecla) => Object.assign(tecla, { h: 0, l: 0 }));

  const orden = guion(datos);
  const encuadreColumnas = vertical ? { ancho: 13, alto: 17 } : { ancho: 17, alto: 12.5 };
  formar(orden, datos, Math.max(encuadreColumnas.ancho, encuadreColumnas.alto * aspecto) * ANCHO_COLUMNAS);
  /** Número de la formación con ese nombre; `n` elige entre las repetidas. */
  const forma = (nombre: string, n = 0) => orden.map((f, i) => (f === nombre ? i : -1)).filter((i) => i >= 0)[n];

  const cinta = gsap.timeline({ paused: true, defaults: { ease: "none" } });
  const tramo = (desde: number, hasta: number) => [Math.max(0, desde), Math.max(0.02, hasta - Math.max(0, desde))] as const;
  const camara = (desde: number, hasta: number, vista: Partial<Camara>) => {
    const [t, duration] = tramo(desde, hasta);
    cinta.to(estado.camara, { ...vista, duration }, t);
  };
  const mundo = (desde: number, hasta: number, cambios: Partial<typeof MUNDO>) => {
    const [t, duration] = tramo(desde, hasta);
    cinta.to(estado.mundo, { ...cambios, duration }, t);
  };
  const escribir = (palabra: string, desde: number, dura: number, apaga: number) => {
    const teclas = pulsaciones(palabra);
    const paso = dura / teclas.length;
    teclas.forEach((id, j) => {
      const tecla = estado.scroll[indice(id)];
      const t = desde + j * paso;
      cinta
        .to(tecla, { h: 1, duration: paso * 0.35 }, t)
        .to(tecla, { h: 0, duration: paso * 0.35 }, t + paso * 0.4)
        .to(tecla, { l: 1, duration: paso * 0.3 }, t);
    });
    [...new Set(teclas)].forEach((id) => cinta.to(estado.scroll[indice(id)], { l: 0, duration: 0.08 }, apaga));
  };

  // 1. Inicio: teclado en diagonal, abajo a la derecha, como en el banner
  cinta.set(
    estado.camara,
    vertical
      ? { az: -24, el: 38, giro: -6, ancho: 15.5, ux: 0.12, uy: -0.84, ox: 0, oy: 0, oz: 0 }
      : { az: -30, el: 37, giro: -5, ancho: 22, alto: 12, ux: 0.54, uy: -0.5, ox: 0, oy: 0, oz: 0 },
    0,
  );

  // 2. Cómo funciona: vista cenital
  const pasos = lugares["que-es"];
  if (pasos) {
    const { t, alto } = pasos;
    const largo = Math.max(0.9, alto - 1);
    const inicio = vertical ? t - 0.35 : t - 0.12;
    const paso = (vertical ? alto * 0.8 : largo + 0.12) / 3;
    camara(vertical ? t - 1 : 0.08, t - 0.15, vertical
      ? { az: 0, el: 80, giro: 0, ancho: 17, ux: 0, uy: 0.46, oy: 0 }
      : { az: 0, el: 84, giro: 0, ancho: 19.5, alto: 17, ux: 0, uy: -0.44, oy: 0 });
    mundo(0.15, t - 0.4, { nombre: 0, halo: 0.7, haloX: 0, haloY: -0.8 });
    mundo(Math.max(0.15, t - 1), t - 0.5, { naranja: 1, indigo: 1 });
    // La palabra se apaga al salir las teclas: en el grupo solo queda encendida la del líder
    escribir("equipo", inicio, paso * 0.4, inicio + paso * 0.5);
    mundo(inicio + paso * 0.42, inicio + paso * 0.7, { forma: forma("equipo") });
    mundo(inicio + paso * 0.84, inicio + paso * 1.02, { forma: forma("teclado", 1) });
    escribir("reto", inicio + paso * 1.12, paso * 0.25, inicio + paso * 1.95);
    mundo(inicio + paso * 1.4, inicio + paso * 1.95, { onda: 1 });
    escribir("entrega", inicio + paso * 2.08, paso * 0.32, inicio + paso * 2.98);
    const entrar = estado.scroll[indice("entrar")];
    cinta
      .to(entrar, { h: 1, l: 1, duration: paso * 0.08 }, inicio + paso * 2.44)
      .to(entrar, { h: 0, duration: paso * 0.1 }, inicio + paso * 2.56)
      .to(entrar, { l: 0, duration: 0.1 }, inicio + paso * 3);
    mundo(inicio + paso * 2.5, inicio + paso * 2.98, { pulso: 1 });
  }

  // 3. Costo: el teclado se aparta y el fondo pasa a índigo
  const costo = lugares.inscripcion;
  if (costo) {
    const { t } = costo;
    camara(t - 0.85, t - 0.05, vertical
      ? { az: 24, el: 30, giro: 4, ancho: 21, ux: 0, uy: 0.6 }
      : { az: 22, el: 30, giro: 3, ancho: 27, alto: 0, ux: -0.12, uy: -1.02 });
    mundo(t - 0.8, t, { naranja: 0, indigo: 1, halo: 0.5, haloX: -0.5, haloY: -0.6, nivel: vertical ? 0.35 : 0.6 });
  }

  // 4. La placa: las teclas se sueltan y forman el nombre
  const tuPlaca = lugares.placa;
  if (tuPlaca) {
    const { t } = tuPlaca;
    camara(t - 0.8, t - 0.05, vertical
      ? { az: 0, el: 4, giro: 0, ancho: 15, alto: 9, ux: 0, uy: 0.3, ox: 0, oy: 0, oz: 0 }
      : { az: -9, el: 7, giro: 0, ancho: 20, alto: 12.5, ux: 0, uy: -0.38, ox: 0, oy: 0, oz: 0 });
    mundo(t - 0.75, t - 0.1, { forma: forma("placa"), nivel: 1.3, piso: 0, indigo: 0.7, halo: 1, haloX: 0, haloY: -0.3 });
  }

  // 5. Agenda: la cámara recorre la línea de tiempo y la luz va del amanecer a la noche
  const dias = lugares.agenda;
  const ultimo = Math.max(0, Math.min(datos.horas.length, 12) - 1);
  if (dias && datos.conAgenda) {
    const { t, alto } = dias;
    const recorre = Math.max(0.1, alto - 1);
    camara(t - 0.75, t - 0.08, vertical
      ? { az: 0, el: 16, ancho: 8.5, alto: 0, ux: 0, uy: 0.5, ox: 0, oy: 0, oz: 0 }
      : { az: -14, el: 14, ancho: 15.5, alto: 8.4, ux: 0.12, uy: 0.22, ox: 0, oy: 0, oz: 0 });
    mundo(t - 0.7, t - 0.1, { forma: forma("agenda"), nivel: 1, indigo: 0.5, halo: 0.5, haloX: 0.2, haloY: -0.4, alba: 1 });
    if (!vertical) {
      camara(t, t + recorre * 0.94, { az: 12 });
      mundo(t + recorre * 0.08, t + recorre * 0.92, { hito: ultimo });
      mundo(t + recorre * 0.1, t + recorre * 0.55, { alba: 0.35, indigo: 0.9 });
      mundo(t + recorre * 0.55, t + recorre * 0.95, { alba: 0, indigo: 0.05, halo: 0.75 });
    }
  }

  // 6. Reglas: plano técnico. Luego, columnas de teclas con el peso de cada criterio
  const normas = lugares.reglas;
  const evalua = lugares.criterios;
  const lamina = normas ?? evalua;
  if (lamina) {
    const { t } = lamina;
    camara(t - 0.8, t - 0.05, vertical
      ? { az: 34, el: 34, giro: 0, ancho: 21, alto: 0, ux: 0, uy: 0.55, ox: 0, oy: 0, oz: 0 }
      : { az: 30, el: 38, giro: 0, ancho: 38, alto: 0, ux: 0.44, uy: 0.02, ox: 0, oy: 0, oz: 0 });
    mundo(t - 0.75, t - 0.15, { forma: forma("teclado", 2), hito: ultimo, alba: 0, indigo: 0.3, halo: 0.35, piso: 0, nivel: 0.9 });
    mundo(t - 0.45, t - 0.05, { plano: 1 });
  }
  if (evalua && datos.pesos.length) {
    const { t } = evalua;
    camara(t - 0.8, t - 0.1, { az: 0, el: 9, giro: 0, ...encuadreColumnas, ux: 0, uy: vertical ? 0.1 : -0.36, ox: 0, oy: vertical ? 0.5 : 0.4, oz: 0 });
    mundo(t - 0.75, t + 0.1, { forma: forma("columnas") });
    mundo(t - 0.35, t + 0.1, { plano: 0, piso: 0.6, nivel: 1, haloX: 0, haloY: -0.4, halo: 0.8 });
  }

  // 7. Premios: se apaga la luz y un foco revela el podio
  const ganan = lugares.premios;
  if (ganan && datos.premios) {
    const { t, alto } = ganan;
    camara(t - 0.8, t - 0.05, vertical
      ? { az: -8, el: 8, ancho: 13, alto: 14, ux: 0, uy: 0.05, ox: 0, oy: 1, oz: 0, giro: 0 }
      : { az: -16, el: 7, ancho: 24, alto: 11.5, ux: 0.44, uy: -0.42, ox: 0, oy: 1.4, oz: 0, giro: 0 });
    mundo(t - 0.8, t - 0.25, { plano: 0, principal: 0.12, turquesa: 1, indigo: 1, halo: 0.6, haloX: 0.4, haloY: -0.2, contra: 0.7 });
    mundo(t - 0.75, t - 0.1, { forma: forma("podio"), piso: 0.5 });
    mundo(t - 0.15, t + Math.max(0.3, alto - 1) * 0.85, { premios: 1 });
    mundo(t - 0.1, t + 0.2, { foco: 1, polvo: 1 });
    camara(t, t + Math.max(0.3, alto - 1), vertical ? { ancho: 12 } : { az: -6, ancho: 21.5, alto: 10.2 });
  }

  // 8. Sede. Con mapa real, el 3D queda tapado: no se mueve hasta entonces. Sin él, puntos de luz forman un mapa
  const sede = lugares.sede;
  if (sede && !datos.conMapa) {
    const { t, alto } = sede;
    camara(t - 0.85, t - 0.3, { az: 28, el: 62, ancho: 34, alto: 20, ux: vertical ? 0 : 0.36, uy: vertical ? 0.3 : 0, ox: 0, oy: 0, oz: 0, giro: 0 });
    camara(t - 0.3, t + Math.max(0.25, alto - 1), { az: 44, el: 27, ancho: vertical ? 14 : 25, alto: 11 });
    mundo(t - 0.8, t - 0.2, { forma: forma("mapa"), plano: 0.6, foco: 0, polvo: 0, turquesa: 0, principal: 0.7, contra: 1, indigo: 0.35, halo: 0.5, haloX: 0.4, haloY: 0, piso: 0 });
    mundo(t - 0.6, t, { mapa: 1 });
    mundo(t - 0.25, t + 0.1, { marcador: 1 });
  }

  // 9. Preguntas: el teclado vuelve, desenfocado y tenue
  const dudas = lugares.preguntas;
  const final = lugares.cierre;
  const vuelve = dudas ?? final;
  /** Detrás del mapa nadie ve el cambio: al salir de la sede el teclado ya está en su sitio. */
  const regreso = (desde: number, hasta: number): [number, number] =>
    sede && datos.conMapa ? [sede.t, sede.t + Math.max(0.1, (sede.alto - 1) * 0.4)] : [desde, hasta];
  if (vuelve) {
    const { t } = vuelve;
    mundo(t - 0.85, t - 0.4, { mapa: 0, marcador: 0 });
    mundo(...regreso(t - 0.8, t - 0.1), { forma: orden.length - 1, plano: 0, principal: 1, piso: 1, foco: 0, polvo: 0, turquesa: 0 });
  }
  if (dudas) {
    const { t } = dudas;
    camara(...regreso(t - 0.85, t - 0.05), { az: 32, el: 34, ancho: 27, alto: 13, ux: vertical ? 0 : 0.62, uy: vertical ? 0.3 : 0.42, ox: 0, oy: 0, oz: 0, giro: 5 });
    mundo(...regreso(t - 0.7, t - 0.1), { borroso: 1, nivel: 0.28, indigo: 0.2, halo: 0.4 });
  }

  // 10. Cierre: la cámara se acerca a la tecla "entrar"
  if (final) {
    // Es la última pantalla: tiene que acabar aunque el pie sea corto
    const fin = Math.min(total, final.t + 0.02);
    camara(fin - 0.75, fin, vertical
      ? { az: 20, el: 36, giro: 3, ancho: 8, alto: 0, ux: 0, uy: -0.5, ox: 6.1, oy: 0, oz: 0 }
      : { az: 54, el: 30, giro: 2, ancho: 13, alto: 7.4, ux: 0.46, uy: -0.3, ox: 6, oy: 0, oz: 0 });
    mundo(fin - 0.7, fin - 0.1, { borroso: 0, nivel: 1, indigo: 0.35, halo: 1, haloX: 0.6, haloY: -0.4 });
    cinta.to(estado.scroll[indice("entrar")], { l: 1, duration: 0.25 }, Math.max(0, fin - 0.3));
  }

  // La duración es el recorrido completo: un segundo de cinta es una pantalla de scroll
  cinta.set({}, {}, Math.max(total, 0.01));
  return cinta;
}

/** Pone la película en marcha y la vuelve a montar cuando cambia el alto de la página. */
export function dirigir(raiz: HTMLElement, datos: Datos) {
  estado.datos = datos;
  let cinta: gsap.core.Timeline | undefined;
  let guia: ScrollTrigger | undefined;
  let firma = "";
  const montar = () => {
    const nueva = `${window.innerWidth}x${window.innerHeight}x${raiz.scrollHeight}`;
    if (nueva === firma) return;
    firma = nueva;
    guia?.kill();
    cinta?.kill();
    cinta = rodar(raiz, datos);
    guia = ScrollTrigger.create({ animation: cinta, start: 0, end: "max", scrub: 1 });
    // Al reconstruir no hay que volver a recorrerla: se pone donde estaba
    cinta.progress(guia.progress);
    guia.getTween()?.progress(1);
  };
  montar();
  let espera = 0;
  const vigila = new ResizeObserver(() => {
    window.clearTimeout(espera);
    espera = window.setTimeout(() => {
      montar();
      ScrollTrigger.refresh();
    }, 180);
  });
  vigila.observe(raiz);
  return () => {
    window.clearTimeout(espera);
    vigila.disconnect();
    guia?.kill();
    cinta?.kill();
  };
}
