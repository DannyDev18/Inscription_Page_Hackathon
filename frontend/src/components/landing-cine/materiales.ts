import * as THREE from "three";
import { COLOR_TECLA, TECLAS, type Tono } from "@/components/teclas";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const COLORES = {
  noche: new THREE.Color("#220b45"),
  marino: new THREE.Color("#2f1160"),
  indigo: new THREE.Color("#5a1e9e"),
  brillo: new THREE.Color("#b794ff"),
  ambar: new THREE.Color("#ffbe2e"),
  claro: new THREE.Color("#fff4e3"),
};

export const EXPOSICION = 1.15;

/**
 * ACES oscurece y satura. Esto da el color de entrada que, después de ACES, sale igual al de la paleta.
 * Son las mismas matrices y la misma curva de three, resueltas al revés.
 */
function antesDeAces(color: THREE.Color, fuerza = 1) {
  const entrada = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777).invert();
  const salida = new THREE.Matrix3()
    .set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602)
    .invert();
  const v = new THREE.Vector3(color.r, color.g, color.b).multiplyScalar(fuerza).applyMatrix3(salida);
  const curva = (y: number) => {
    const t = Math.min(Math.max(y, 0), 0.98);
    const [a, b, c] = [1 - 0.983729 * t, 0.0245786 - 0.432951 * t, -0.000090537 - 0.238081 * t];
    return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  };
  v.set(curva(v.x), curva(v.y), curva(v.z)).applyMatrix3(entrada).multiplyScalar(0.6 / EXPOSICION);
  return new THREE.Color(Math.max(0, v.x), Math.max(0, v.y), Math.max(0, v.z));
}

/** La paleta tal como debe entrar al shader para verse exacta en pantalla. */
const EXACTOS = {
  noche: antesDeAces(COLORES.noche),
  marino: antesDeAces(COLORES.marino),
  indigo: antesDeAces(COLORES.indigo),
  brillo: antesDeAces(COLORES.brillo),
  ambar: antesDeAces(COLORES.ambar),
};

/** Color de cada tecla encendida, listo para el shader. */
export const TONOS_3D = Object.fromEntries(
  // La clara va más apagada: a plena luz brilla y se come su letra
  Object.entries(COLOR_TECLA).map(([tono, color]) => [tono, antesDeAces(new THREE.Color(color), tono === "claro" ? 0.82 : 1)]),
) as Record<Tono, THREE.Color>;

/** La luz de la escena. Es morada, y pasa a naranja en el reto y a turquesa en los premios. */
const LUZ = { indigo: EXACTOS.indigo.clone(), brillo: EXACTOS.brillo.clone() };
const NARANJA = { indigo: antesDeAces(new THREE.Color("#c93a0c")), brillo: antesDeAces(new THREE.Color("#ffa97a")) };
const TURQUESA = { indigo: antesDeAces(new THREE.Color("#00696f")), brillo: antesDeAces(new THREE.Color("#7fd9cf")) };
export function tenir(naranja: number, turquesa: number) {
  for (const cual of ["indigo", "brillo"] as const)
    LUZ[cual].copy(EXACTOS[cual]).lerp(NARANJA[cual], naranja).lerp(TURQUESA[cual], turquesa);
}

/** Caja biselada que el shader estira hasta el tamaño de cada tecla sin deformar el bisel. */
export function cajaBiselada(lado: number, alto: number, radio: number, segmentos: number, estrecha = 0) {
  const caja = new RoundedBoxGeometry(lado, alto, lado, segmentos, radio);
  // Las teclas son un poco más angostas arriba
  const p = caja.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const quita = (p.getY(i) / alto + 0.5) * estrecha;
    p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * quita);
    p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * quita);
  }
  caja.computeVertexNormals();
  return caja;
}

/** Todas las letras en una sola textura, dibujadas con la tipografía de la página. */
export class Letras {
  readonly textura: THREE.CanvasTexture;
  private readonly lienzo = document.createElement("canvas");
  private readonly sitios = new Map<string, THREE.Vector4>();
  private x = 0;
  private y = 0;

  constructor(
    private readonly familia: string,
    /** Alto de cada letra en píxeles: 256 en pantallas grandes, 128 en celulares. */
    private readonly celda: number,
  ) {
    this.lienzo.width = celda * 16;
    this.lienzo.height = celda * 8;
    this.textura = new THREE.CanvasTexture(this.lienzo);
    this.textura.flipY = false;
    this.textura.anisotropy = 8;
    this.textura.generateMipmaps = true;
    this.textura.minFilter = THREE.LinearMipmapLinearFilter;
    TECLAS.forEach(({ texto }) => this.sitio(texto));
  }

  /** Rectángulo de la textura donde está ese rótulo. Lo dibuja la primera vez. */
  sitio(rotulo: string): THREE.Vector4 {
    const hallado = this.sitios.get(rotulo);
    if (hallado) return hallado;
    const CELDA = this.celda;
    const { width, height } = this.lienzo;
    const c = this.lienzo.getContext("2d")!;
    c.font = `800 ${CELDA * 0.69}px ${this.familia}`;
    const ancho = Math.min(width, Math.max(CELDA, Math.ceil(c.measureText(rotulo).width) + CELDA * 0.19));
    if (this.x + ancho > width) {
      this.x = 0;
      this.y += CELDA;
    }
    if (this.y + CELDA > height) {
      // Se llenó de letras raras escritas en la placa: se empieza de nuevo
      c.clearRect(0, 0, width, height);
      this.sitios.clear();
      this.x = this.y = 0;
    }
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(rotulo, this.x + ancho / 2, this.y + CELDA * 0.54);
    const sitio = new THREE.Vector4(this.x / width, this.y / height, ancho / width, CELDA / height);
    this.sitios.set(rotulo, sitio);
    this.x += ancho;
    this.textura.needsUpdate = true;
    return sitio;
  }
}

export type Uniformes = { uPlano: { value: number }; uResplandor: { value: number }; uLetras: { value: THREE.Texture | null } };

const ESTIRAR = /* glsl */ `
  attribute vec3 aTam;
  uniform vec3 uBase;
`;
const ESTIRADO = /* glsl */ `transformed += sign(position) * (aTam - uBase) * 0.5;`;

/** Plástico mate de las teclas, o satinado de la carcasa. Un solo material: estirar, letra, luz y modo plano. */
export function materialCaja(base: THREE.Vector3, uniformes: Uniformes, esTecla: boolean) {
  const material = new THREE.MeshStandardMaterial({
    color: esTecla ? "#33186a" : "#1d0a3d",
    roughness: esTecla ? 0.52 : 0.32,
    metalness: esTecla ? 0 : 0.25,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes, {
      uBase: { value: base },
      uBrillo: { value: LUZ.brillo },
      uIndigo: { value: LUZ.indigo },
      uNoche: { value: EXACTOS.noche },
      uClaro: { value: COLORES.claro },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        ${ESTIRAR}
        attribute vec4 aSitio;
        attribute vec4 aLuz; // encendida, fría, tinta de la letra, alto de la letra
        attribute vec4 aTono; // color encendido, y 1 si la letra va oscura
        varying vec3 vCaja;
        varying vec3 vTam;
        varying vec3 vCara;
        varying vec4 vSitio;
        varying vec4 vLuz;
        varying vec4 vTono;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        ${ESTIRADO}
        vCaja = transformed; vTam = aTam; vCara = normal; vSitio = aSitio; vLuz = aLuz; vTono = aTono;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uPlano, uResplandor;
        uniform sampler2D uLetras;
        uniform vec3 uBrillo, uIndigo, uNoche, uClaro;
        varying vec3 vCaja;
        varying vec3 vTam;
        varying vec3 vCara;
        varying vec4 vSitio;
        varying vec4 vLuz;
        varying vec4 vTono;
        float letra() {
          if (vCara.y < 0.6 || vLuz.z < 0.01) return 0.0;
          vec2 tam = vec2(vLuz.w * vSitio.z / vSitio.w, vLuz.w) * 1.45;
          vec2 p = vCaja.xz / tam + 0.5;
          vec2 borde = step(vec2(0.0), p) * step(p, vec2(1.0));
          return texture2D(uLetras, vSitio.xy + clamp(p, 0.0, 1.0) * vSitio.zw).a * borde.x * borde.y * vLuz.z;
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float tinta = letra();
        float encendido = clamp(vLuz.x, 0.0, 1.0);
        vec3 trazoLetra = mix(uClaro, uNoche, vTono.a);
        ${
          esTecla
            ? `diffuseColor.rgb = mix(diffuseColor.rgb, vTono.rgb * 0.3, encendido);
               diffuseColor.rgb = mix(diffuseColor.rgb, mix(uClaro, trazoLetra * 0.5, encendido), tinta);`
            : ""
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float alto = clamp(vCaja.y / vTam.y + 0.5, 0.0, 1.0);
        ${
          esTecla
            ? `// La luz sale de entre las teclas: más fuerte abajo
               totalEmissiveRadiance += uIndigo * pow(max(1.0 - alto, 0.0), 1.6) * 1.1 * uResplandor * (1.0 - encendido);
               totalEmissiveRadiance += uClaro * tinta * 0.35 * (1.0 - encendido);`
            : ""
        }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `${
          esTecla
            ? `// El color encendido sustituye al de la tecla en vez de sumarse: así la luz de la escena no lo mancha.
               // Del sombreado solo se conserva cuánto claro u oscuro hay
               float claridad = dot(outgoingLight, vec3(0.3, 0.55, 0.15));
               vec3 fria = mix(uIndigo, uBrillo, clamp(claridad * 1.6, 0.0, 0.6));
               outgoingLight = mix(outgoingLight, mix(fria, uClaro * 0.9, tinta), clamp(vLuz.y, 0.0, 1.0) * 0.8 * (1.0 - encendido));
               vec3 encendida = vTono.rgb * (0.66 + clamp(claridad * 1.1, 0.0, 0.5)) * (0.86 + 0.14 * alto);
               outgoingLight = mix(outgoingLight, mix(encendida, trazoLetra, tinta), smoothstep(0.0, 1.0, encendido));`
            : ""
        }
        // Plano técnico: solo aristas y vértices
        vec3 m = vTam * 0.5 - abs(vCaja);
        float arista = max(min(m.x, m.y), min(max(m.x, m.y), m.z));
        float vertice = max(m.x, max(m.y, m.z));
        float grueso = fwidth(arista) * 1.2;
        float linea = 1.0 - smoothstep(0.055, 0.055 + grueso, arista);
        float punto = 1.0 - smoothstep(0.1, 0.13, vertice);
        vec3 trazo = mix(uNoche, uIndigo, 0.12) + uBrillo * (linea * 0.85 + punto * 1.4 + tinta * 0.7) + vTono.rgb * encendido * 0.4;
        outgoingLight = mix(outgoingLight, trazo, uPlano);
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => (esTecla ? "tecla" : "carcasa");
  return material;
}

/** El mismo estirado, para que la sombra tenga la forma de la tecla. */
export function materialSombra(base: THREE.Vector3) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBase = { value: base };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${ESTIRAR}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${ESTIRADO}`);
  };
  return material;
}

const FINAL = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Fondo noche con el resplandor de la escena. Cambia de color sin cortes entre escenas. */
export const materialFondo = () =>
  new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uIndigo: { value: 0 },
      uHalo: { value: 0 },
      uCentro: { value: new THREE.Vector2() },
      uAlba: { value: 0 },
      uAspecto: { value: 1 },
      cNoche: { value: EXACTOS.noche },
      cMarino: { value: EXACTOS.marino },
      cIndigo: { value: LUZ.indigo },
      cBrillo: { value: LUZ.brillo },
      cAmbar: { value: EXACTOS.ambar },
    },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      uniform float uIndigo, uHalo, uAlba, uAspecto;
      uniform vec2 uCentro;
      uniform vec3 cNoche, cMarino, cIndigo, cBrillo, cAmbar;
      float ruido(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec3 c = mix(cNoche, cMarino, smoothstep(-1.0, 1.4, vP.x * 0.5 - vP.y * 0.5));
        c = mix(c, cIndigo * 0.8, uIndigo * smoothstep(1.7, -0.9, vP.y - vP.x * 0.25));
        vec2 d = (vP - uCentro) * vec2(max(1.0, uAspecto) * 0.72, 1.0);
        c = mix(c, cIndigo, uHalo * 0.8 * exp(-dot(d, d) * 1.5));
        float y = vP.y - 0.05;
        c = mix(c, mix(cIndigo, cBrillo, 0.45), uAlba * 0.6 * exp(-y * y * 7.0));
        c = mix(c, cAmbar, uAlba * 0.32 * exp(-y * y * 60.0) * (0.6 + 0.4 * cos(vP.x * 1.6)));
        c += (ruido(gl_FragCoord.xy) - 0.5) / 200.0;
        gl_FragColor = vec4(c, 1.0);
        ${FINAL}
      }`,
  });

/** Luz que escapa entre las teclas: la de la escena siempre, y la de cada tecla encendida a su lado. */
export const materialResplandor = (mapaLuz: THREE.Texture) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uMapa: { value: mapaLuz },
      uFuerza: { value: 0 },
      cIndigo: { value: LUZ.indigo },
      cBrillo: { value: LUZ.brillo },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D uMapa;
      uniform float uFuerza;
      uniform vec3 cIndigo, cBrillo;
      void main(){
        vec4 l = texture2D(uMapa, vUv); // color de la tecla encendida y, en alfa, la luz fría
        vec3 c = (cIndigo * 0.75 + cBrillo * l.a * 0.4) * (1.0 - max(l.r, max(l.g, l.b))) + l.rgb * 1.2;
        gl_FragColor = vec4(c * uFuerza, 1.0);
        ${FINAL}
      }`,
  });

/** Sombra de contacto y reflejo suave bajo el teclado. */
export const materialPiso = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uFuerza: { value: 1 },
      uTam: { value: new THREE.Vector2(8, 3) },
      cIndigo: { value: LUZ.indigo },
      cNoche: { value: EXACTOS.noche },
    },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      uniform float uFuerza;
      uniform vec2 uTam;
      uniform vec3 cIndigo, cNoche;
      void main(){
        vec2 q = abs(vP) - uTam;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
        float sombra = exp(-max(d, 0.0) * 1.1) * 0.85;
        float borde = exp(-max(d, 0.0) * 0.55) * 0.35;
        vec3 c = mix(cIndigo * 0.8, cNoche * 0.25, sombra);
        float a = max(sombra, borde) * uFuerza * smoothstep(9.0, 3.0, d);
        gl_FragColor = vec4(c, a);
        ${FINAL}
      }`,
  });

/** Puntos de luz: el mapa de la sede y el polvo del podio. `aFinal` es adonde llegan. */
export const materialPuntos = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uLlega: { value: 0 },
      uTiempo: { value: 0 },
      uFuerza: { value: 0 },
      uTam: { value: 1 },
      uSube: { value: 0 },
      cBrillo: { value: EXACTOS.brillo },
      cAmbar: { value: EXACTOS.ambar },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aFinal;
      attribute float aAzar;
      uniform float uLlega, uTiempo, uTam, uSube;
      varying float vBrillo;
      varying float vAzar;
      void main(){
        float t = smoothstep(0.0, 1.0, clamp(uLlega * 1.5 - aAzar * 0.5, 0.0, 1.0));
        vec3 p = mix(position, aFinal, t);
        p.y += uSube * mod(uTiempo * (0.12 + aAzar * 0.2) + aAzar * 9.0, 8.0);
        p.x += uSube * sin(uTiempo * 0.3 + aAzar * 40.0) * 0.3;
        float r = length(aFinal.xz);
        // Una onda sale del marcador cada pocos segundos
        float d = r - mod(uTiempo * 3.0, 22.0);
        float onda = exp(-d * d * 0.5) * (1.0 - uSube);
        vBrillo = 0.35 + 0.65 * aAzar + onda * 1.4;
        vAzar = aAzar;
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uTam * (0.6 + aAzar * 0.8 + onda * 0.6) / -v.z;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFuerza, uSube;
      uniform vec3 cBrillo, cAmbar;
      varying float vBrillo;
      varying float vAzar;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.1, d);
        vec3 c = mix(cBrillo, cAmbar * 1.5 + 0.12, uSube * step(0.35, vAzar));
        gl_FragColor = vec4(c * vBrillo * a * uFuerza, a);
        ${FINAL}
      }`,
  });

/** Haz del marcador y cono del foco: se desvanecen hacia arriba o hacia abajo. */
export const materialHaz = (color: THREE.Color, haciaArriba: boolean) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uFuerza: { value: 0 }, cColor: { value: color } },
    vertexShader: /* glsl */ `
      varying float vAlto; varying float vCanto;
      void main(){
        vAlto = uv.y;
        vec4 v = modelViewMatrix * vec4(position, 1.0);
        vCanto = abs(dot(normalMatrix * normal, normalize(-v.xyz)));
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlto; varying float vCanto;
      uniform float uFuerza; uniform vec3 cColor;
      void main(){
        float a = pow(clamp(${haciaArriba ? "1.0 - vAlto" : "vAlto"}, 0.0, 1.0), 1.5) * vCanto * vCanto;
        gl_FragColor = vec4(cColor * a * uFuerza, 1.0);
        ${FINAL}
      }`,
  });
