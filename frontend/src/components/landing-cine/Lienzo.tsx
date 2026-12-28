"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, type DepthOfFieldEffect, ToneMappingMode } from "postprocessing";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { type Camara as Vista, estado, marcarListo } from "./estado";
import { PASO_AGENDA } from "./distribuciones";
import { ScrollTrigger } from "./movimiento";
import { COLORES, EXPOSICION, materialFondo } from "./materiales";
import { Teclado3D } from "./Teclado3D";

// Lo escribe la propia react-three-fiber al arrancar y no depende de este código
THREE.setConsoleFunction((tipo: "log" | "warn" | "error", mensaje: string, ...resto: unknown[]) => {
  if (!String(mensaje).includes("THREE.Clock")) console[tipo](mensaje, ...resto);
});

const { damp, degToRad, lerp } = THREE.MathUtils;
const CAMPO = 28;

/** De más a menos: primero se quita el postprocesado y solo después baja la resolución. */
const CALIDADES = [
  { efectos: 2, dpr: 1.75 },
  { efectos: 1, dpr: 1.75 },
  { efectos: 0, dpr: 1.75 },
  { efectos: 0, dpr: 1.25 },
  { efectos: 0, dpr: 1 },
];

/** Encuadre muy cerca de las teclas con el que empieza la entrada. */
const CERCA: Vista = { ox: 1, oy: 0, oz: 0.4, az: -46, el: 17, giro: -4, ancho: 8.5, alto: 4.6, ux: 0.34, uy: -0.45 };

/** Cuánto está la agenda en pantalla: la cámara sigue el hito activo. */
function enAgenda() {
  const { formas, mundo } = estado;
  const i = formas.findIndex(({ nombre }) => nombre === "agenda");
  return i < 0 ? 0 : Math.max(0, 1 - Math.abs(mundo.forma - i));
}

const nuevaVista = () => ({ ...estado.camara, x: 0, y: 0, lista: false });

function moverCamara(
  viva: ReturnType<typeof nuevaVista>,
  lente: THREE.PerspectiveCamera,
  size: { width: number; height: number },
  desenfoque: DepthOfFieldEffect | null,
  delta: number,
) {
  const dt = Math.min(delta, 0.05);
  const { camara, intro, raton, mundo } = estado;
  const cerca = intro.cerca;
  for (const eje of Object.keys(CERCA) as (keyof Vista)[]) {
    const meta = lerp(camara[eje], CERCA[eje], cerca) + (eje === "ox" ? mundo.hito * PASO_AGENDA * enAgenda() : 0);
    viva[eje] = viva.lista ? damp(viva[eje], meta, 9, dt) : meta;
  }
  viva.lista = true;
  viva.x = damp(viva.x, raton.x * mundo.flota, 3, dt);
  viva.y = damp(viva.y, raton.y * mundo.flota, 3, dt);

  const aspecto = size.width / size.height;
  const mitad = Math.tan(degToRad(CAMPO) / 2);
  const lejos = Math.max(viva.ancho / (2 * mitad * aspecto), viva.alto / (2 * mitad));
  const [az, el] = [degToRad(viva.az + viva.x * 1.5), degToRad(Math.min(87, viva.el + viva.y * 1.2))];
  lente.position.set(
    viva.ox + lejos * Math.sin(az) * Math.cos(el),
    viva.oy + lejos * Math.sin(el),
    viva.oz + lejos * Math.cos(az) * Math.cos(el),
  );
  lente.up.set(0, 1, 0);
  lente.lookAt(viva.ox, viva.oy, viva.oz);
  lente.rotateZ(degToRad(viva.giro));
  // Mueve el punto mirado a otra parte de la pantalla sin girar la cámara
  lente.setViewOffset(size.width, size.height, (-viva.ux * size.width) / 2, (viva.uy * size.height) / 2, size.width, size.height);
  lente.updateMatrixWorld();

  if (desenfoque) {
    desenfoque.cocMaterial.focusDistance = lejos;
    desenfoque.cocMaterial.focusRange = lejos * lerp(0.75, 0.32, cerca);
    desenfoque.bokehScale = lerp(1.2, 3.2, Math.max(cerca, mundo.borroso));
  }
}

function Camara({ foco }: { foco: { current: DepthOfFieldEffect | null } }) {
  const viva = useMemo(() => nuevaVista(), []);
  useFrame(({ camera, size }, delta) => moverCamara(viva, camera as THREE.PerspectiveCamera, size, foco.current, delta));
  return null;
}

function Luces({ sencillo }: { sencillo: boolean }) {
  const principal = useRef<THREE.DirectionalLight>(null);
  const contra = useRef<THREE.DirectionalLight>(null);
  const foco = useRef<THREE.SpotLight>(null);
  const ambiente = useRef<THREE.HemisphereLight>(null);
  const rasante = useRef<THREE.PointLight>(null);
  useFrame(({ scene }, delta) => {
    const dt = Math.min(delta, 0.05);
    const { mundo, intro } = estado;
    const nivel = mundo.nivel * intro.nivel;
    const llevar = (luz: THREE.Light | null, meta: number) => {
      if (luz) luz.intensity = damp(luz.intensity, meta, 8, dt);
    };
    llevar(principal.current, mundo.principal * nivel * 1.7);
    llevar(contra.current, mundo.contra * (0.25 + 0.75 * nivel) * 3.4);
    llevar(ambiente.current, 0.12 + nivel * 0.55 * mundo.principal);
    llevar(foco.current, mundo.foco * 620);
    scene.environmentIntensity = damp(scene.environmentIntensity, nivel * mundo.principal * 0.75, 8, dt);
    if (rasante.current) {
      rasante.current.position.x = intro.rasante * 8;
      rasante.current.intensity = intro.rasante < 1.15 ? 46 : 0;
    }
  });
  return (
    <>
      <hemisphereLight ref={ambiente} args={[COLORES.brillo, COLORES.noche, 0]} />
      <directionalLight
        ref={principal}
        position={[-7, 13, 9]}
        intensity={0}
        color="#fff3e2"
        castShadow={!sencillo}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
      >
        <orthographicCamera attach="shadow-camera" args={[-13, 13, 11, -11, 1, 40]} />
      </directionalLight>
      <directionalLight ref={contra} position={[9, 5, -12]} intensity={0} color="#d9c2ff" />
      <spotLight ref={foco} position={[0, 15, 3]} angle={0.5} penumbra={0.8} intensity={0} color="#ffe2ad" />
      <pointLight ref={rasante} position={[-8, 1.5, 1]} color={COLORES.brillo} distance={9} intensity={0} />
      <Environment resolution={sencillo ? 64 : 128} frames={1}>
        <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[-5, 7, 5]} scale={[9, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={3} color={COLORES.brillo} position={[7, 3, -8]} scale={[10, 2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.8} color={COLORES.indigo} position={[0, -5, 0]} scale={[12, 12, 1]} target={[0, 0, 0]} />
      </Environment>
    </>
  );
}

function pintarFondo({ uniforms: u }: THREE.ShaderMaterial, aspecto: number, dt: number) {
  const { mundo, intro } = estado;
  u.uIndigo.value = damp(u.uIndigo.value, mundo.indigo, 6, dt);
  u.uHalo.value = damp(u.uHalo.value, mundo.halo * (0.5 + 0.5 * intro.nivel), 6, dt);
  u.uAlba.value = damp(u.uAlba.value, mundo.alba, 6, dt);
  u.uCentro.value.set(damp(u.uCentro.value.x, mundo.haloX, 6, dt), damp(u.uCentro.value.y, mundo.haloY, 6, dt));
  u.uAspecto.value = aspecto;
}

function Fondo() {
  const material = useMemo(() => materialFondo(), []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ size }, delta) => pintarFondo(material, size.width / size.height, Math.min(delta, 0.05)));
  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

/** Con prioridad 1, react-three-fiber deja de dibujar por su cuenta. Las posiciones se siguen calculando. */
function SinDibujar() {
  useFrame(() => {}, 1);
  return null;
}

/** Avisa tras los primeros dibujos y vigila los fotogramas por segundo. */
function Vigia({ tapado, alBajar }: { tapado: boolean; alBajar: () => void }) {
  const cuenta = useRef({ dibujos: 0, tiempo: 0, lentos: 0, espera: 0 });
  const gl = useThree((s) => s.gl);
  useEffect(() => () => marcarListo(false), []);
  useFrame((_, delta) => {
    const c = cuenta.current;
    c.dibujos++;
    if (c.dibujos === 3) marcarListo(true);
    // Los primeros segundos compilan materiales: no cuentan. Un salto largo es la pestaña que volvió
    if (delta > 0.4 || tapado) return;
    c.espera += delta;
    if (c.espera < 2.5) return;
    // Un tirón suelto (el mapa que carga) pesa poco; un equipo lento lo es en todos los fotogramas
    c.tiempo += Math.min(delta, 0.05);
    c.lentos++;
    if (c.tiempo < 1.5) return;
    const fps = c.lentos / c.tiempo;
    c.tiempo = c.lentos = 0;
    if (fps < 45) {
      c.espera = 0.5;
      alBajar();
    }
  });
  useEffect(() => {
    const lienzo = gl.domElement;
    const perdido = (e: Event) => {
      e.preventDefault();
      marcarListo(false);
      cuenta.current.dibujos = 0;
    };
    lienzo.addEventListener("webglcontextlost", perdido);
    return () => lienzo.removeEventListener("webglcontextlost", perdido);
  }, [gl]);
  return null;
}

/** El único lienzo de la portada, fijo detrás del texto. El teclado nunca se desmonta. */
export default function Lienzo({ sencillo }: { sencillo: boolean }) {
  const [calidad, setCalidad] = useState(sencillo ? 2 : 0);
  const [familia, setFamilia] = useState("");
  const [oculta, setOculta] = useState(false);
  const [tapado, setTapado] = useState(false);
  const foco = useRef<DepthOfFieldEffect>(null);
  const { efectos, dpr } = CALIDADES[calidad];

  useEffect(() => {
    let sigue = true;
    // Las letras de las teclas usan la fuente de la página: hay que tenerla antes de dibujarlas
    const fuente = getComputedStyle(document.body).fontFamily;
    void document.fonts.load(`800 88px ${fuente}`).finally(() => sigue && setFamilia(fuente));
    const cambio = () => setOculta(document.hidden);
    document.addEventListener("visibilitychange", cambio);
    return () => {
      sigue = false;
      document.removeEventListener("visibilitychange", cambio);
    };
  }, []);

  // El video y el mapa de la sede cubren toda la pantalla: dibujar detrás solo les quita fluidez
  useEffect(() => {
    const guias = [...document.querySelectorAll("[data-cubre]")].map((trigger) =>
      ScrollTrigger.create({ trigger, start: "top top", end: "bottom bottom", onToggle: ({ isActive }) => setTapado(isActive) }),
    );
    return () => guias.forEach((guia) => guia.kill());
  }, []);

  if (!familia) return null;
  return (
    <Canvas
      dpr={[1, sencillo ? Math.min(dpr, 1.5) : dpr]}
      frameloop={oculta ? "never" : "always"}
      shadows={sencillo ? false : "percentage"}
      gl={{ antialias: true, powerPreference: "high-performance", stencil: false, toneMappingExposure: EXPOSICION }}
      camera={{ fov: CAMPO, near: 0.5, far: 160 }}
      data-calidad={calidad}
    >
      <Fondo />
      <Luces sencillo={sencillo} />
      <Teclado3D sencillo={sencillo} familia={familia} />
      <Camara foco={foco} />
      <Vigia tapado={tapado} alBajar={() => setCalidad((n) => Math.min(n + 1, CALIDADES.length - 1))} />
      {tapado && <SinDibujar />}
      {efectos > 0 && (
        <EffectComposer key={efectos} enabled={!tapado} multisampling={4} enableNormalPass={false}>
          {efectos > 1 ? <DepthOfField ref={foco} focusDistance={30} focusRange={20} bokehScale={2} resolutionScale={0.5} /> : <></>}
          <Bloom mipmapBlur intensity={0.4} luminanceThreshold={0.62} luminanceSmoothing={0.25} radius={0.7} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.07} />
          <Vignette offset={0.25} darkness={0.55} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
