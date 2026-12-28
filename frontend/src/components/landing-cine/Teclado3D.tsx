"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { conLetraOscura, TECLAS, type Tono, tonoDe } from "@/components/teclas";
import { azar, type Base, type Pieza, teclado } from "./distribuciones";
import { estado, type Nombre } from "./estado";
import {
  cajaBiselada,
  COLORES,
  Letras,
  materialCaja,
  materialHaz,
  materialPiso,
  materialPuntos,
  materialResplandor,
  materialSombra,
  tenir,
  TONOS_3D,
  type Uniformes,
} from "./materiales";

const { damp, clamp, lerp, smoothstep } = THREE.MathUtils;
const N = TECLAS.length;
const TECLA = new THREE.Vector3(0.88, 0.5, 0.88);
const CARCASA = new THREE.Vector3(1.4, 0.45, 1.4);
/** Cuánto se reparte la salida de las teclas entre una formación y la siguiente. */
const REPARTO = 0.7;
const REJILLA = [30, 10] as const;

// Auxiliares de cada fotograma: se reutilizan para no crear basura
const m4 = new THREE.Matrix4();
const pos = new THREE.Vector3();
const giro = new THREE.Quaternion();
const euler = new THREE.Euler();
const tam = new THREE.Vector3();
const arriba = new THREE.Vector3();
const punto = new THREE.Vector3();
const color = new THREE.Color();
const NUMEROS = ["x", "y", "z", "rx", "ry", "rz", "w", "h", "d", "esc"] as const;
const DE_BASE = ["x", "y", "z", "rx", "w", "h", "d", "esc"] as const;

/** El mapa abstracto: una rejilla de puntos con lomas y avenidas. */
function puntosMapa(cuantos: number) {
  const inicio = new Float32Array(cuantos * 3);
  const final = new Float32Array(cuantos * 3);
  const suerte = new Float32Array(cuantos);
  const columnas = Math.round(Math.sqrt(cuantos * 1.7));
  const filas = Math.floor(cuantos / columnas);
  for (let i = 0; i < cuantos; i++) {
    const x = ((i % columnas) / columnas - 0.5) * 46;
    const z = (Math.floor(i / columnas) / filas - 0.5) * 30;
    const lejos = Math.max(0, Math.hypot(x / 1.4, z) - 8);
    const loma = lejos * (0.16 + 0.12 * Math.sin(x * 0.35) * Math.cos(z * 0.3 + 1));
    final.set([x, Math.max(0.05, loma), z], i * 3);
    inicio.set([(azar(i, 21) - 0.5) * 60, 6 + azar(i, 22) * 22, (azar(i, 23) - 0.5) * 40], i * 3);
    suerte[i] = azar(i, 24);
  }
  return { inicio, final, suerte };
}

function Puntos({ cuantos, material }: { cuantos: number; material: THREE.ShaderMaterial }) {
  const geometria = useMemo(() => {
    const { inicio, final, suerte } = puntosMapa(cuantos);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(inicio, 3));
    g.setAttribute("aFinal", new THREE.BufferAttribute(final, 3));
    g.setAttribute("aAzar", new THREE.BufferAttribute(suerte, 1));
    return g;
  }, [cuantos]);
  useEffect(() => () => geometria.dispose(), [geometria]);
  return <points geometry={geometria} material={material} frustumCulled={false} />;
}

/** Todo lo que se crea a mano en three, para poder soltarlo junto. */
function crear(familia: string, sencillo: boolean) {
  const letras = new Letras(familia, sencillo ? 128 : 256);
  const uniformes: Uniformes = { uPlano: { value: 0 }, uResplandor: { value: 1 }, uLetras: { value: letras.textura } };

  const rejilla = new Uint8Array(REJILLA[0] * REJILLA[1] * 4);
  const mapaLuz = new THREE.DataTexture(rejilla, REJILLA[0], REJILLA[1]);
  mapaLuz.magFilter = mapaLuz.minFilter = THREE.LinearFilter;

  const instancias = (cuantas: number, base: THREE.Vector3, radio: number, estrecha: number, esTecla: boolean) => {
    const geometria = cajaBiselada(base.x, base.y, radio, sencillo ? 2 : 4, estrecha);
    const malla = new THREE.InstancedMesh(geometria, materialCaja(base, uniformes, esTecla), cuantas);
    for (const [nombre, largo] of [["aTam", 3], ["aSitio", 4], ["aLuz", 4], ["aTono", 4]] as const) {
      const atributo = new THREE.InstancedBufferAttribute(new Float32Array(cuantas * largo), largo);
      atributo.setUsage(THREE.DynamicDrawUsage);
      geometria.setAttribute(nombre, atributo);
    }
    malla.customDepthMaterial = materialSombra(base);
    malla.castShadow = malla.receiveShadow = !sencillo;
    malla.frustumCulled = false;
    return malla;
  };

  return {
    letras,
    uniformes,
    rejilla,
    mapaLuz,
    teclas: instancias(N, TECLA, 0.1, 0.05, true),
    carcasa: instancias(1, CARCASA, 0.2, 0, false),
    resplandor: materialResplandor(mapaLuz),
    piso: materialPiso(),
    mapa: materialPuntos(),
    polvo: materialPuntos(),
    haz: materialHaz(COLORES.ambar, true),
    cono: materialHaz(COLORES.claro, false),
    // Valores amortiguados
    vivas: teclado().piezas.map((p) => ({ ...p, hundida: 0, ambar: 0, fria: 0 })),
    base: { ...teclado().base } as Base,
    reloj: 0,
    proximaTecla: 0,
  };
}

function soltar(cosas: ReturnType<typeof crear>) {
  for (const malla of [cosas.teclas, cosas.carcasa]) {
    malla.geometry.dispose();
    (malla.material as THREE.Material).dispose();
    malla.customDepthMaterial?.dispose();
    malla.dispose();
  }
  for (const cosa of [cosas.letras.textura, cosas.mapaLuz, cosas.resplandor, cosas.piso, cosas.mapa, cosas.polvo, cosas.haz, cosas.cono])
    cosa.dispose();
}

/** Luz y tamaño que dependen del scroll dentro de una formación. */
function matiz(p: Pieza, forma: Nombre) {
  const { mundo } = estado;
  if (forma === "agenda" && p.grupo !== undefined) {
    const activo = 1 - Math.min(1, Math.abs(mundo.hito - p.grupo));
    return { luz: smoothstep(activo, 0.35, 0.9), esc: p.esc * (0.6 + 0.4 * activo), frio: 0.05 };
  }
  if (forma === "podio" && p.grupo !== undefined) {
    // Primero se ilumina el último puesto; el primer lugar, al final
    const total = Math.max(1, Math.min(6, estado.datos.premios));
    const turno = (total - 1 - p.grupo) / total;
    const visto = clamp((mundo.premios - turno) * total, 0, 1);
    return { luz: visto * 0.95, esc: p.esc, frio: 0 };
  }
  return { luz: p.luz, esc: p.esc, frio: p.frio };
}

const PUESTOS: Tono[] = ["ambar", "claro", "fucsia", "naranja"];
/** Acostado es el teclado de colores de los afiches; en el podio, un color por puesto; en el resto, ámbar. */
function tonoEn(p: Pieza, forma: Nombre, i: number): Tono {
  if (forma === "podio" && p.grupo !== undefined) return PUESTOS[p.grupo % PUESTOS.length];
  return forma === "teclado" || forma === "equipo" ? tonoDe(TECLAS[i].id) : "ambar";
}

/** Un fotograma: lee el estado y coloca, enciende y hunde cada tecla. */
function dibujar(
  cosas: ReturnType<typeof crear>,
  grupo: THREE.Group,
  camara: THREE.Camera,
  size: { width: number; height: number },
  delta: number,
) {
  const dt = Math.min(delta, 0.05);
  const { mundo, intro, formas, raton } = estado;
  cosas.reloj += dt;
  const t = cosas.reloj;
  tenir(mundo.naranja, mundo.turquesa);

  const desde = clamp(Math.floor(mundo.forma), 0, formas.length - 1);
  const hasta = Math.min(desde + 1, formas.length - 1);
  const avance = clamp(mundo.forma - desde, 0, 1);
  const [A, B] = [formas[desde], formas[hasta]];
  // Qué tanto se parece esto a un teclado acostado: decide el resplandor entre teclas y el reposo
  const acostado = ({ nombre }: typeof A) => (nombre === "teclado" || nombre === "equipo" ? 1 : 0);
  const suelto = lerp(acostado(A), acostado(B), smoothstep(avance, 0.1, 0.9));

  // Reposo: flota, se inclina con el mouse y una luz recorre las teclas
  const flota = mundo.flota;
  grupo.position.y = Math.sin(t * 0.8) * 0.12 * flota;
  grupo.rotation.x = damp(grupo.rotation.x, raton.y * 0.087 + Math.sin(t * 0.55) * 0.012 * flota, 4, dt);
  grupo.rotation.y = damp(grupo.rotation.y, raton.x * 0.087 + Math.cos(t * 0.45) * 0.014 * flota, 4, dt);
  const barrido = ((t * 2.6) % 26) - 13;

  if (suelto > 0.9 && t > cosas.proximaTecla && intro.cerca < 0.05) {
    cosas.proximaTecla = t + 0.5 + Math.random() * 0.9;
    const elegida = estado.libre[Math.floor(Math.random() * N)];
    elegida.h = Math.max(elegida.h, 0.85);
  }

  const { teclas, carcasa, rejilla } = cosas;
  const aTam = teclas.geometry.getAttribute("aTam") as THREE.InstancedBufferAttribute;
  const aSitio = teclas.geometry.getAttribute("aSitio") as THREE.InstancedBufferAttribute;
  const aLuz = teclas.geometry.getAttribute("aLuz") as THREE.InstancedBufferAttribute;
  const aTono = teclas.geometry.getAttribute("aTono") as THREE.InstancedBufferAttribute;
  rejilla.fill(0);

  for (let i = 0; i < N; i++) {
    const [a, b, v] = [A.piezas[i], B.piezas[i], cosas.vivas[i]];
    const k = smoothstep(avance * (1 + REPARTO) - lerp(a.aire, b.aire, 0.5) * REPARTO, 0, 1);
    const [ma, mb] = [matiz(a, A.nombre), matiz(b, B.nombre)];
    const vuelo = Math.sin(Math.PI * k);
    for (const eje of NUMEROS) {
      let meta = eje === "esc" ? lerp(ma.esc, mb.esc, k) : lerp(a[eje], b[eje], k);
      if (vuelo > 0.001) {
        if (eje === "y") meta += vuelo * (1 + azar(i, 31) * 1.6);
        else if (eje === "rx" || eje === "rz") meta += vuelo * (azar(i, eje === "rx" ? 32 : 33) - 0.5) * 1.1;
      }
      v[eje] = damp(v[eje], meta, 15, dt);
    }

    const [e, s, l] = [estado.entrada[i], estado.scroll[i], estado.libre[i]];
    // Lo que pulsa la persona o el azar vuelve solo
    l.h = damp(l.h, 0, 7, dt);
    l.l = damp(l.l, 0, 3.2, dt);

    // Ondas: la del reto parte del centro; la de la entrega, de "entrar"
    const onda = mundo.onda > 0 && mundo.onda < 1 ? Math.exp(-(((Math.hypot(v.x, v.z * 1.3) - mundo.onda * 11) / 1.1) ** 2)) : 0;
    const pulso =
      mundo.pulso > 0 && mundo.pulso < 1
        ? Math.exp(-(((Math.hypot(v.x - 6.4, v.z) - mundo.pulso * 17) / 1.3) ** 2)) * (1 - mundo.pulso * 0.5)
        : 0;
    const paso = Math.exp(-(((v.x + v.z * 0.6 - barrido) / 1.3) ** 2)) * 0.32 * suelto * flota;
    const rasante = intro.rasante < 1.15 ? Math.exp(-(((v.x / 7.5 - intro.rasante) / 0.16) ** 2)) * 0.75 : 0;

    v.hundida = damp(v.hundida, Math.max(e.h, s.h, l.h, onda * 0.5, pulso * 0.6), 28, dt);
    v.ambar = damp(v.ambar, Math.max(e.l * mundo.nombre, s.l, l.l, pulso * 0.9, lerp(ma.luz, mb.luz, k)), 18, dt);
    v.fria = damp(v.fria, Math.max(onda, paso, rasante, l.h * 0.4, lerp(ma.frio, mb.frio, k)), 18, dt);

    euler.set(v.rx, v.ry, v.rz);
    giro.setFromEuler(euler);
    arriba.set(0, 1, 0).applyQuaternion(giro);
    pos.set(v.x, v.y, v.z).addScaledVector(arriba, estado.caida[i].y - v.hundida * 0.24 * v.esc);
    m4.compose(pos, giro, tam.setScalar(Math.max(0.0001, v.esc)));
    teclas.setMatrixAt(i, m4);
    aTam.setXYZ(i, v.w, v.h, v.d);

    const cambia = a.letra !== b.letra;
    const actual = cambia && k > 0.5 ? b : a;
    const sitio = cosas.letras.sitio(actual.letra);
    aSitio.setXYZW(i, sitio.x, sitio.y, sitio.z, sitio.w);
    const tinta = actual.letra ? (cambia ? Math.abs(2 * k - 1) : 1) : 0;
    aLuz.setXYZW(i, v.ambar, v.fria, tinta * 0.92, actual.cuerpo);
    const [ta, tb] = [tonoEn(a, A.nombre, i), tonoEn(b, B.nombre, i)];
    color.lerpColors(TONOS_3D[ta], TONOS_3D[tb], k);
    aTono.setXYZW(i, color.r, color.g, color.b, conLetraOscura(k > 0.5 ? tb : ta) ? 1 : 0);

    if (suelto > 0.01) {
      const { x, y, ancho } = TECLAS[i];
      for (let c = Math.floor(x * 2); c < Math.ceil((x + ancho) * 2) && c < REJILLA[0]; c++)
        for (let f = 0; f < 2; f++) {
          const q = ((REJILLA[1] - 1 - (y * 2 + f)) * REJILLA[0] + c) * 4;
          rejilla[q] = Math.min(255, color.r * v.ambar * 255);
          rejilla[q + 1] = Math.min(255, color.g * v.ambar * 255);
          rejilla[q + 2] = Math.min(255, color.b * v.ambar * 255);
          rejilla[q + 3] = v.fria * 255;
        }
    }
  }
  teclas.instanceMatrix.needsUpdate = aTam.needsUpdate = aSitio.needsUpdate = aLuz.needsUpdate = aTono.needsUpdate = true;
  cosas.mapaLuz.needsUpdate = true;

  // Carcasa: la misma pieza se vuelve placa, riel, tarima o suelo
  const { base } = cosas;
  const kb = smoothstep(avance, 0.1, 0.9);
  for (const eje of DE_BASE) base[eje] = damp(base[eje], lerp(A.base[eje], B.base[eje], kb), 15, dt);
  euler.set(base.rx, 0, 0);
  m4.compose(pos.set(base.x, base.y, base.z), giro.setFromEuler(euler), tam.setScalar(Math.max(0.0001, base.esc)));
  carcasa.setMatrixAt(0, m4);
  carcasa.instanceMatrix.needsUpdate = true;
  const cTam = carcasa.geometry.getAttribute("aTam") as THREE.InstancedBufferAttribute;
  cTam.setXYZ(0, base.w, base.h, base.d);
  cTam.needsUpdate = true;

  cosas.uniformes.uPlano.value = damp(cosas.uniformes.uPlano.value, mundo.plano, 10, dt);
  const visible = mundo.nivel * intro.nivel;
  cosas.uniformes.uResplandor.value = suelto * (0.35 + 0.65 * visible) * (1 - mundo.plano);
  cosas.resplandor.uniforms.uFuerza.value = smoothstep(suelto, 0.8, 1) * visible * (1 - mundo.plano);
  cosas.piso.uniforms.uFuerza.value = mundo.piso * (0.4 + 0.6 * visible);
  cosas.piso.uniforms.uTam.value.set(base.w / 2, base.rx > 0.5 ? base.h : base.d / 2);

  for (const [material, llega, fuerza, talla, sube] of [
    [cosas.mapa, mundo.mapa, mundo.mapa * mundo.nivel * 1.5, 62, 0],
    [cosas.polvo, 1, mundo.polvo, 46, 1],
  ] as const) {
    const u = material.uniforms;
    u.uLlega.value = llega;
    u.uFuerza.value = fuerza;
    u.uTiempo.value = t;
    u.uTam.value = talla * (size.height / 800) * Math.min(window.devicePixelRatio, 1.75);
    u.uSube.value = sube;
  }
  // Lo que está apagado no se dibuja
  for (const material of [cosas.mapa, cosas.polvo]) material.visible = material.uniforms.uFuerza.value > 0.004;
  cosas.haz.visible = mundo.marcador > 0.004;
  cosas.cono.visible = mundo.foco > 0.004;
  cosas.resplandor.visible = suelto > 0.8;
  cosas.haz.uniforms.uFuerza.value = mundo.marcador * (0.75 + Math.sin(t * 2.2) * 0.15);
  cosas.cono.uniforms.uFuerza.value = mundo.foco * 0.16;

  // Las cotas del plano son SVG: aquí solo se dice dónde quedaron las esquinas
  if (estado.cotas) {
    const [w, d] = [base.w / 2, base.d / 2];
    const esquinas = [-w, d + 0.9, w, d + 0.9, w + 0.9, d, w + 0.9, -d];
    const salida: number[] = [];
    for (let j = 0; j < 8; j += 2) {
      punto.set(esquinas[j], base.y - base.h / 2, esquinas[j + 1]).applyMatrix4(grupo.matrixWorld).project(camara);
      salida.push(((punto.x + 1) / 2) * size.width, ((1 - punto.y) / 2) * size.height);
    }
    estado.cotas(salida);
  }
}

export function Teclado3D({ sencillo, familia }: { sencillo: boolean; familia: string }) {
  const cosas = useMemo(() => crear(familia, sencillo), [familia, sencillo]);
  useEffect(() => () => soltar(cosas), [cosas]);
  const grupo = useMemo(() => new THREE.Group(), []);
  const camara = useThree((s) => s.camera);

  useFrame(({ size }, delta) => dibujar(cosas, grupo, camara, size, delta));

  return (
    <>
      <primitive object={grupo}>
        <primitive object={cosas.teclas} />
        <primitive object={cosas.carcasa} />
        <mesh rotation-x={-Math.PI / 2} position-y={-0.02} material={cosas.resplandor}>
          <planeGeometry args={[15.05, 5.05]} />
        </mesh>
      </primitive>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.62} material={cosas.piso}>
        <planeGeometry args={[60, 34]} />
      </mesh>
      <Puntos cuantos={sencillo ? 1200 : 3200} material={cosas.mapa} />
      <Puntos cuantos={sencillo ? 90 : 220} material={cosas.polvo} />
      <mesh position={[0, 4.4, 0]} material={cosas.haz}>
        <cylinderGeometry args={[0.5, 0.5, 8, 32, 1, true]} />
      </mesh>
      <mesh position={[0, 7, 0]} material={cosas.cono}>
        <coneGeometry args={[4.6, 15, 48, 1, true]} />
      </mesh>
    </>
  );
}
