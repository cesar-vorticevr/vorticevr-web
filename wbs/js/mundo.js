// Wellness Business Summit (bloqueo): arquitectura con formas sencillas. Primero que funcione; el arte va después.
// Plano: una isla en el mar. Al centro, el árbol de la vida (inspirado en los de barro de Metepec) dentro de un círculo. El norte es -z.
//   centro   isla (r < 20) con el árbol gigante (modelo de Meshy)
//   agua     estanque en anillo (r 20…30) con 6 puentes: 3 ramas al norte y 3 raíces al sur
//   anillo   paseo (r 30…66) con caminos en forma de ramas y raíces que llevan a la puerta de cada local
//   locales  20 en círculo (r 66…82), con la puerta hacia el árbol. Los 8 Pro flanquean los ejes: 2 junto a la entrada,
//            2 junto al paso norte, 2 al este y 2 al oeste
//   afuera   seto en r 90 con dos puertas. Al norte, el auditorio hundido con la pantalla gigante; al sur, la playa con el
//            muelle de llegada y las pantallas de patrocinadores; al este, el escenario chico con cojines. Jardines hasta la orilla (COSTA).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { nuevoCargador } from "./cargador.js";
import { ARREGLOS, imagenDe } from "./datos.js";
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { crearInterior, rectRedondo } from "./interior.js";
import { crearPalmas } from "./palmas.js";
import { crearCapullos } from "./capullo.js";
import { crearMirador, nivelMirador, bloqueaMirador, MIRADOR } from "./mirador.js";
import { mata, lavanda, copa, mallaBarro, matBarro, guia, flor, cojin as cojinGeo } from "./follaje.js";
import { texBanderola, alfaBanderola, texViga, texMedallon } from "./marca-evento.js";
import { clone as clonarEsqueleto } from "three/addons/utils/SkeletonUtils.js";
import { conectarHls, conectarRtc, cerrarVivo } from "./vivo.js";
import { programaAhora, tocaLocal, rolPantalla, esPropio, sincronizar } from "./programa.js";

// La tienda: la caja de adentro (muros, nichos, pantalla del fondo; interior.js). P y hP: la puerta.
export const TIPOS = {
  normal: { W: 9.6, D: 7.6, H: 4.9, P: 3.6, hP: 3.0, pant: 5.8, pantY: 2.65, pared: { largo: 6, alto: 3, y0: 0.6 }, videos: 2, cartel: [3, 2], celda: 128 },
  pro: { W: 11, D: 6.4, H: 5.6, P: 4.6, hP: 3.0, pant: 7.0, pantY: 2.9, pared: { largo: 4.8, alto: 3, y0: 0.6 }, videos: 3, cartel: [3, 2], celda: 128 },
};
// El modelo de Meshy por fuera (raíces de ceiba, concepto B en docs/meshy/mundo-wc/locales-v2/), medido con rayos en Blender.
// En fracción de su ancho: altura desde la base, x desde el centro, y de Blender (el frente es -y). S: ancho en metros;
// dz: el modelo va dz más al frente que la caja. pant [y, ancho, alto], vert [x, y, ancho, alto], med [y, radio, yb],
// atras [y, ancho, alto, yb], lados [y, ancho, alto, x], medAtras [y, radio, yb]; puerta, panel y fondo: yb del frente.
const LOCAL3D = {
  normal: { S: 15.5, dz: 0.25, puerta: 0.292, panel: 0.35, fondo: 0.4034, pant: [0.296, 0.324, 0.148], vert: [0.24, 0.172, 0.068, 0.18],
    med: [0.465, 0.062, -0.363], atras: [0.178, 0.236, 0.192, 0.35], lados: [0.18, 0.092, 0.204, 0.46], medAtras: [0.37, 0.055, 0.352] },
  pro: { S: 18.5, dz: 0.5, puerta: 0.174, panel: 0.233, fondo: 0.3198, pant: [0.266, 0.312, 0.152], vert: [0.248, 0.138, 0.068, 0.152],
    med: [0.452, 0.058, -0.228], atras: [0.276, 0.204, 0.1, 0.239], lados: null, medAtras: [0.452, 0.058, -0.219] },
};
// De noche: brillan las vetas de oro de las raíces y el vidrio se ve encendido por dentro (color de la textura medido en sRGB)
// det (opcional): foto de piedra que se repite cada ~1.4 m en metros del mundo (triplanar) y le da grano de cerca a un modelo
// grande: Meshy da una sola textura de 2048 px y en un edificio de 20 m se ve borrosa. Se desvanece de lejos.
function luzLocal(mt, det = null) {
  mt.emissive = new THREE.Color("#ffffff");
  mt.customProgramCacheKey = () => (det ? "local3d-det" : "local3d");
  mt.onBeforeCompile = (sh) => {
    sh.uniforms.uLuz = uLuz;
    if (det) {
      sh.uniforms.uDet = { value: det };
      sh.vertexShader = "varying vec3 vMundo; varying vec3 vNm;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vMundo = (modelMatrix * vec4(transformed, 1.0)).xyz; vNm = normalize(mat3(modelMatrix) * objectNormal);`);
      sh.fragmentShader = "uniform sampler2D uDet; varying vec3 vMundo; varying vec3 vNm;\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
        { vec3 w = pow(abs(normalize(vNm)), vec3(4.0)); w /= (w.x + w.y + w.z);
          vec3 q = vMundo / 1.4;
          float l = dot(texture2D(uDet, q.zy).rgb, vec3(0.333)) * w.x + dot(texture2D(uDet, q.xz).rgb, vec3(0.333)) * w.y + dot(texture2D(uDet, q.xy).rgb, vec3(0.333)) * w.z;
          float lejos = smoothstep(14.0, 40.0, distance(vMundo, cameraPosition));
          diffuseColor.rgb *= mix(clamp(1.0 + (l - 0.62) * 1.1, 0.72, 1.22), 1.0, lejos); }`);
    }
    sh.fragmentShader = "uniform float uLuz;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      { vec3 cL = diffuseColor.rgb, cS = pow(max(cL, vec3(0.0)), vec3(1.0 / 2.2)); float mx = max(cS.r, max(cS.g, cS.b)), mn = min(cS.r, min(cS.g, cS.b));
        float sat = (mx - mn) / max(mx, 1e-3), am = cS.g / max(cS.r, 1e-3);
        float oro = smoothstep(0.42, 0.55, sat) * smoothstep(0.64, 0.72, am) * smoothstep(0.45, 0.7, mx);
        float vidrio = smoothstep(0.0, 0.05, cS.b - cS.r) * smoothstep(0.25, 0.4, mx);
        totalEmissiveRadiance = (cL * oro * 2.2 + vec3(1.0, 0.72, 0.42) * vidrio * 0.9) * uLuz; }`);
  };
  mt.needsUpdate = true;
}

// El hueco del arco de barro pintado (modelo de Meshy), medido del modelo: medio ancho por la orilla de adentro (fracción del
// medio ancho de afuera) a cada altura (fracción del alto). Arriba cierra en 0.76.
const HUECO_ARCO = [[0, 0.721], [0.08, 0.726], [0.21, 0.721], [0.29, 0.716], [0.33, 0.709], [0.38, 0.695], [0.42, 0.679], [0.46, 0.659],
  [0.5, 0.633], [0.54, 0.598], [0.58, 0.562], [0.63, 0.51], [0.67, 0.453], [0.71, 0.392], [0.75, 0.283], [0.76, 0]];
const cargador = nuevoCargador();   // Draco y texturas KTX2 (cargador.js)
export const R = { isla: 20, agua: 30, paseo: 58, frente: 66, seto: 90 };
const RAD = Math.PI / 180;
// Lámparas de Meshy (9 dic 2026, las 4 del concepto aprobado por César, docs/meshy/mundo-wc/lamparas/): a vaina, b nido, c raíces,
// d espiral; cada zona lleva la suya. luz: [adelante, alto] del centro de la luz, en fracción de la altura (en el nido se mide al
// cargar el modelo); banda: en el nido brilla todo lo que está a esa altura (su fibra es clara, no se distingue de la piedra por color).
// 10 dic 2026 (César): solo se queda el nido (b); las demás son capullos de código (capullo.js): k baja, f flotante
const LAMPARAS = ["b"];
const LAMP = { b: { luz: [0, 0.62], banda: [0.4, 0.92] }, k: { luz: [0, 0.86] }, f: { luz: [0, 0.3] } };
// de noche brillan el tejido de fibra y el oro (lo saturado y amarillo de la textura), no la caliza (poco saturada) ni la teca (más roja)
const uLuz = { value: 0 };
function luzLampara(mt, banda, alto) {
  mt.roughness = 0.6; mt.emissive = new THREE.Color("#ffffff");
  const f = (v) => v.toFixed(3);
  const B = banda ? `float bA = smoothstep(${f(banda[0])}, ${f(banda[0] + 0.05)}, vAlto) * (1.0 - smoothstep(${f(banda[1] - 0.05)}, ${f(banda[1])}, vAlto));
        m = max(m, bA * smoothstep(0.62, 0.72, am) * 0.55);` : "";
  mt.customProgramCacheKey = () => "lampara" + (banda || "") + alto;
  mt.onBeforeCompile = (sh) => {
    sh.uniforms.uLuz = uLuz;
    sh.vertexShader = "varying float vAlto;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vAlto = transformed.y / ${alto.toFixed(4)};`);
    sh.fragmentShader = "uniform float uLuz;\nvarying float vAlto;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
      { vec3 cL = diffuseColor.rgb, cS = pow(max(cL, vec3(0.0)), vec3(1.0 / 2.2)); float mx = max(cS.r, max(cS.g, cS.b)), mn = min(cS.r, min(cS.g, cS.b));
        float sat = (mx - mn) / max(mx, 1e-3), am = cS.g / max(cS.r, 1e-3);   // en sRGB, como se ve la foto
        float m = smoothstep(0.4, 0.52, sat) * smoothstep(0.6, 0.7, am) * smoothstep(0.3, 0.6, mx);
        ${B}
        totalEmissiveRadiance = (mix(cL, cL * vec3(1.2, 0.78, 0.4), 0.55) * m * 3.4 + vec3(1.0, 0.62, 0.3) * 0.035) * uLuz; }`);
  };
  mt.needsUpdate = true;
}
// ---------- la isla (metros; el norte es -z) ----------
// Costa: un óvalo con el norte y el sur más largos (auditorio y playa). Pasada la orilla, el agua; solo se entra unos pasos.
export const COSTA = (a) => 120 + 34 * Math.sin(a) ** 2 + 3 * Math.sin(3 * a + 0.7) + 2 * Math.cos(5 * a);
const alSur = (a) => Math.max(0, Math.cos(a - Math.PI / 2));
const PLAYA = (a) => 6 + 40 * alSur(a) ** 4;      // ancho de la arena: al sur, la playa
const VADO = (a) => 2 + 4 * alSur(a) ** 2;        // cuánto se entra al agua: en la playa hasta las rodillas
export const MAR = -1.2;
// Auditorio hundido al norte: gradas en media luna que bajan hacia el escenario y la pantalla gigante (mira al sur)
export const AUD = { x: 0, z: -138, r0: 10, r1: 36, huella: 2.6, alto: 0.4, piso: -4, foso: 12, fondo: -150 };
// Muelle de llegada al sur: sale de la playa al mar
// pasarela (z0 → pabellón), pabellón circular de llegada (centro pz, radio rp) y escalinata que baja al mar
export const MUELLE = { y: -0.45, ancho: 2.4, z0: 128, pz: 178, rp: 7.5, z1: 185.5, esc: { ang: 25 * RAD, n: 5, paso: 0.55, baja: 0.2, ancho: 3.2 } };
MUELLE.inicio = { x: 0, z: MUELLE.z0 + 9 };   // donde llegas: donde el muelle toca la playa, mirando a la isla (antes, en el pabellón)
MUELLE.pabellon = { x: 0, z: MUELLE.pz - 4.4 };
// escalón de la escalinata en (x, z): su altura, o null si no estás en ella
function escalon(x, z) {
  const E = MUELLE.esc, c = Math.cos(E.ang), s = Math.sin(E.ang), dz = z - MUELLE.pz;
  const lx = x * c + dz * s - (MUELLE.rp - 0.4), lz = -x * s + dz * c;
  if (lx < 0 || lx >= E.n * E.paso || Math.abs(lz) > E.ancho / 2) return null;
  return MUELLE.y - E.baja * (Math.floor(lx / E.paso) + 1);
}
export const SPOT = { r: 107, ang: 20 * RAD };     // escenario chico al este, junto al seto
const SPOT_RY = Math.atan2(-Math.cos(SPOT.ang), -Math.sin(SPOT.ang)), SPOT_X = SPOT.r * Math.cos(SPOT.ang), SPOT_Z = SPOT.r * Math.sin(SPOT.ang);
// medidas del escenario chico (en su grupo; -z hacia la pantalla): concha (a, ys, b, zf, fondo), pantalla (pw, py), tarima en media luna (tx, tz)
// y gradas de chukum en arco alrededor de (0, gz): radios, medio ángulo, medio fondo y alto
const ESC = { a: 5.7, ys: 5.3, b: 2.6, zf: -6.75, fondo: 1.0, pw: 6.8, py: 3.2, tx: 6.3, tz: 3.65, gz: -4, filas: [5.4, 7.4, 9.4], t: 0.85, medio: 0.45, alto: 0.4 };
// fachada de escenario de Meshy: pórtico ondulado de caliza con celosías orgánicas tipo Azulik (concepto B aprobado,
// docs/meshy/mundo-wc/luxury/escenario-conceptos.png y fachada-portico/). Medidas en unidades del modelo: ancho, alto,
// base (y de abajo), fondo (medio grosor) y la pantalla (ancho 16:9 que cabe en el hueco negro, centro y plano).
const FACHADA = { archivo: "portico-escenario", ancho: 1.902, alto: 1.031, base: -0.516, fondo: 0.208, pant: { w: 0.87, y: -0.136, z: 0.03 } };
const altoPantFachada = (pw) => ((FACHADA.pant.y - FACHADA.base) * pw) / FACHADA.pant.w;   // del pie de la fachada al centro de la pantalla
ESC.py = altoPantFachada(ESC.pw);
// si (x, z) cae sobre una grada del escenario chico, su altura; si no, null
function enGrada(x, z) {
  const dx = x - SPOT_X, dz = z - SPOT_Z; if (dx * dx + dz * dz > 144) return null;
  const c = Math.cos(SPOT_RY), s = Math.sin(SPOT_RY), lx = dx * c - dz * s, lz = dx * s + dz * c - ESC.gz;
  if (Math.abs(Math.atan2(lx, lz)) > ESC.t) return null;
  const d = Math.hypot(lx, lz); return ESC.filas.some((r) => Math.abs(d - r) < ESC.medio) ? ESC.alto : null;
}
// Los 4 lugares de afuera, uno por cuadrante entre el seto y la orilla. Antes eran jardines (temazcal, laberinto, cenote y
// mirador al mar); desde el 9 dic 2026 ahí van los grandes pabellones de 3 pisos (GRAN).
// a: ángulo (atan2(z, x); el norte es -z), r: radio del centro, rj: radio libre (sin árboles adentro)
export const JARDINES = [
  { id: "temazcal", a: -45 * RAD, r: 111.5, rj: 15.5 },
  { id: "laberinto", a: -135 * RAD, r: 111.5, rj: 15.5 },
  { id: "cenote", a: 135 * RAD, r: 111.5, rj: 15.5 },
  { id: "mirador", a: 45 * RAD, r: 111.5, rj: 15.5 },
];
const enMuelle = (x, z) => (Math.abs(x) < MUELLE.ancho && z > MUELLE.z0 && z < MUELLE.pz) || Math.hypot(x, z - MUELLE.pz) < MUELLE.rp || escalon(x, z) !== null;
const enHueco = (x, z) => (z > AUD.z && Math.hypot(x - AUD.x, z - AUD.z) < AUD.r1) || (Math.abs(x) < AUD.foso && z > AUD.fondo && z < AUD.z);
export function orilla(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), c = COSTA(a), w = PLAYA(a);
  if (r < c - w) return 0;
  if (r < c) return MAR * ((r - (c - w)) / w);
  return Math.max(-4, MAR - (r - c) * 0.1);
}
// Pisos de los modelos de los locales (escaleras y terraza del Pro), medidos con rayos en Blender (tools/local-pisos.py):
// por celda, las alturas en cm de lo que se puede pisar. La tienda de adentro y su puerta se dejan a los choques de código.
const PISOS_LOCALES = [], PASO_LOCAL = 0.75;
function celdaLocal(x, z, y = 0) {
  for (const P of PISOS_LOCALES) {
    const { L, d } = P, dx = x - L.x, dz = z - L.z;
    if (dx * dx + dz * dz > 200) continue;
    const p = L.aLocal(x, z);
    if (y < 3 && Math.abs(p.x) < P.tw && p.z > P.tz0 && p.z < P.tz1) return { tienda: true };   // abajo: la tienda (arriba está la terraza)
    const i = Math.round((p.x - d.x0) / d.celda), j = Math.round((p.z - P.dz - d.z0) / d.celda);
    if (i < 0 || j < 0 || i >= d.nx || j >= d.nz) continue;
    // la celda y sus 4 vecinas: tapa los huecos de una celda (postes del barandal, orillas de los escalones)
    const c = [];
    for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = d.c[j + v]; const h = f && f[i + u]; if (h) c.push(...h); }
    return { c, lx: p.x, lz: p.z - P.dz };
  }
  return null;
}
// Las escaleras curvas del Pro (una por lado, en espejo): la línea del centro medida del mapa de pisos, [x, z del modelo, altura].
// Se caminan como rampa (los escalones miden 20 cm). Arriba llegan a la terraza (TERRAZA_PRO, la altura más común del mapa).
const ESCALERA_PRO = [[-6.9, 5.2, 0], [-6.9, 4.9, 0.3], [-7.0, 4.1, 0.73], [-7.2, 3.3, 1.19], [-7.5, 2.5, 1.83], [-7.9, 1.7, 2.45], [-8.1, 0.9, 2.88],
  [-8.1, 0.1, 3.34], [-8.0, -0.7, 3.85], [-7.8, -1.5, 4.38], [-7.4, -2.1, 4.75], [-6.9, -2.6, 5.1], [-6.45, -2.8, 5.4], [-6.2, -2.65, 5.85], [-5.9, -2.6, 6.26], [-5.3, -2.7, 6.26]];
const TERRAZA_PRO = 6.26, ANCHO_ESC = 0.8;
function escaleraPro(lx, lz) {
  const x = -Math.abs(lx); let mejor = null, dm = ANCHO_ESC;
  for (let k = 1; k < ESCALERA_PRO.length; k++) {
    const [ax, az, ay] = ESCALERA_PRO[k - 1], [bx, bz, by] = ESCALERA_PRO[k], ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz;
    const t = Math.max(0, Math.min(1, ((x - ax) * ux + (lz - az) * uz) / l2)), d = Math.hypot(x - ax - ux * t, lz - az - uz * t);
    if (d < dm) { dm = d; mejor = ay + (by - ay) * t; }
  }
  return mejor;
}
function nivelLocal(x, z, y) {
  const k = celdaLocal(x, z, y); if (!k || k.tienda) return k ? undefined : null;
  const cand = [];
  for (const h of k.c) if (h < 45) cand.push(h / 100);                       // el suelo (y lo bajito)
  if (k.c.some((h) => h >= 600 && h <= 655)) cand.push(TERRAZA_PRO);          // la terraza (no los barandales ni el techo)
  const ye = escaleraPro(k.lx, k.lz); if (ye !== null && Math.abs(ye - y) <= PASO_LOCAL) return ye;   // en la escalera manda la rampa (llega a la terraza)
  let mejor = null, dd = PASO_LOCAL;
  for (const yy of cand) if (Math.abs(yy - y) <= dd) { dd = Math.abs(yy - y); mejor = yy; }
  return mejor;   // null: no hay piso a tu altura (raíces, barandal, orilla de la terraza)
}
// Pabellones Pro con terraza (pabellonTerraza): la terraza, el descanso y la escalinata se caminan; abajo, lo de siempre.
const TERRAZAS = [];
function nivelTerraza(x, z, y) {
  for (const L of TERRAZAS) {
    const dx = x - L.x, dz = z - L.z; if (dx * dx + dz * dz > 125) continue;
    const p = L.aLocal(x, z), dk = TERR.deck, e = TERR.esc, lx = p.x * L.lado, lz = p.z;   // lx > 0: del lado de la escalinata
    const enEsc = lx > e.x0 - 0.05 && lx < e.x1 - 0.1 && lz < e.z0 + 0.3 && lz > e.z1;
    if (enEsc) { const ye = TERR.y * Math.min(1, Math.max(0, (e.z0 - lz) / (e.z0 - e.z1))); return Math.abs(ye - y) <= PASO_LOCAL ? ye : null; }
    const enDes = lx > dk.x - 0.4 && lx < e.x1 - 0.15 && lz <= e.z1 + 0.05 && lz > dk.z0 + 0.15;
    const enDeck = Math.abs(p.x) < dk.x - 0.2 && lz > dk.z0 + 0.2 && lz < dk.z1 - 0.2 && !(lx < -2.7 && lx > -6.2 && lz < dk.z0 + 1.0);   // la jardinera del ala sin escalinata choca
    if (y > 3) return (enDeck || enDes) && Math.abs(TERR.y - y) <= PASO_LOCAL ? TERR.y : null;
    if (enDes) return null;   // abajo del descanso: la torre de piedra
    return undefined;
  }
  return undefined;
}
function bloqueaTerraza(x, z, y = 0) { return y <= 12 && nivelTerraza(x, z, y) === null; }
function bloqueaLocal(x, z, y = 0) {
  const k = celdaLocal(x, z, y); if (!k || k.tienda) return false;
  if (y > 12) return false;   // volando
  return nivelLocal(x, z, y) === null;
}
// ---------- grandes pabellones de 3 pisos, en código (10 dic 2026, concepto aprobado por César; antes el modelo v4 de Meshy) ----------
// En metros del pabellón: x centrado, z centrado (el frente, +z, mira al árbol), base en 0. Planta baja de 18 × 14 m con portal de
// columnas al frente; encima, el balcón corrido de teca (5.5 m) y el piso 2 remetido (15 × 10.5 m, con dos puertas); arriba la azotea
// verde (11 m) con pérgola, jardineras, cojines, su pantalla y la saliente para lanzarte (costado izquierdo). Se sube por la escalinata
// imperial del frente (dos tramos a los lados, al balcón) y por la escalera del costado derecho (del balcón a la azotea), o por el
// elevador de vidrio y oro de la esquina del frente izquierda (pozos: el mismo punto en los 3 pisos).
export const GRAN = {
  r: 111.5, nombres: ["Planta baja", "Piso 2", "Terraza"], pisos: [0, 5.5, 11.0], losa: 5.5,
  pozos: [[-8.0, 3.2], [-8.0, 3.2], [-8.0, 3.2]], entrada: [-8.0, 3.2],
  sal: { z: -1.0, ancho: 2.4, x0: -7.2, x1: -7.3, fin: -12.6, y0: 11.0, y1: 11.0 },
  dentro: { x: 9.1, z0: -9.2, z1: 5.1 },
  pb: { x: 9.0, z0: -9.0, z1: 5.0 }, p2: { x: 7.5, z0: -9.0, z1: 1.5 },
  esc: { x0: 9.3, x1: 11.1, z0: 13.0, z1: 5.0, des: 2.0 },          // escalinata imperial (en espejo) y su descanso (z de des a z1)
  escA: { x0: 7.7, x1: 9.0, z0: 1.3, z1: -7.0 },                    // escalera a la azotea (costado derecho, sobre la planta baja)
  plat: { x0: -9.0, x1: -6.4, z0: 1.2, z1: 4.4 },                   // la plataforma de la azotea donde llega el elevador
  puertas: [3.65, 5.55],                                             // las dos puertas del piso 2 (|x| de-a)
};
const GRANDES_M = [], PASO_GRAN = 0.75;
function salGran(lx, lz) {   // altura de la saliente (null: no estás en ella)
  const s = GRAN.sal; if (Math.abs(lz - s.z) > s.ancho / 2 || lx > s.x0 || lx < s.fin) return null;
  return s.y1;
}
export function granEn(x, z) {
  for (const G of GRANDES_M) { const dx = x - G.x, dz = z - G.z; if (dx * dx + dz * dz < 420) return G; }
  return null;
}
const entre = (v, a, b) => v > a && v < b, sat = (t) => Math.max(0, Math.min(1, t));
// undefined: no es asunto del pabellón (el suelo de siempre con sus choques); null: ahí no hay piso a tu altura; si no, la altura
function nivelGran(x, z, y) {
  const G = granEn(x, z); if (!G) return undefined;
  const p = G.aLocal(x, z), lx = p.x, lz = p.z, ax = Math.abs(lx), cerca = (h) => (Math.abs(h - y) <= PASO_GRAN ? h : null);
  const ys = salGran(lx, lz); if (ys !== null && Math.abs(ys - y) <= PASO_GRAN) return ys;
  for (const b of G.bloques) if (y > b.y0 - 0.5 && y < b.y1 && lx > b.x0 && lx < b.x1 && lz > b.z0 && lz < b.z1) return null;
  const E = GRAN.esc, A = GRAN.escA, y1 = GRAN.pisos[1], y2 = GRAN.pisos[2];
  // escalinata imperial: rampa del pasto al balcón
  if (entre(ax, E.x0 - 0.05, E.x1 - 0.1) && entre(lz, E.z1, E.z0 + 0.3)) return cerca(y1 * sat((E.z0 - lz) / (E.z0 - E.z1)));
  // barandal y muro de la escalinata: si vas arriba del pasto no te sales de lado (antes bajabas atravesando el barandal)
  if (y > 0.35 && entre(lz, E.z1 + 0.1, E.z0 + 0.3) && (entre(ax, E.x0 - 0.9, E.x0 - 0.05) || entre(ax, E.x1 - 0.1, E.x1 + 0.9))) return null;
  // escalera a la azotea (costado derecho)
  if (y > 4 && entre(lx, A.x0 - 0.05, A.x1 - 0.1) && entre(lz, A.z1, A.z0 + 0.2)) return cerca(y1 + (y2 - y1) * sat((A.z0 - lz) / (A.z0 - A.z1)));
  const desc = entre(ax, GRAN.pb.x - 0.1, E.x1 - 0.1) && entre(lz, E.des + 0.1, E.z1 + 0.05);   // descanso de la escalinata
  if (y < 3) return desc ? null : undefined;   // abajo: las torres de los descansos chocan; lo demás, como siempre
  if (y < 8.5) {   // piso 2: balcón, pasillo izquierdo, el salón y los descansos
    const P = GRAN.p2, enLosa = ax < GRAN.pb.x - 0.12 && entre(lz, GRAN.pb.z0 + 0.15, GRAN.pb.z1 - 0.15);
    const muroFrente = ax < P.x + 0.2 && entre(lz, P.z1 - 0.25, P.z1 + 0.25) && !entre(ax, GRAN.puertas[0], GRAN.puertas[1]);
    const muroLado = entre(ax, P.x - 0.25, P.x + 0.25) && lz < P.z1 + 0.25;
    const derecho = lx > P.x && lz < A.z0;   // el pasillo derecho es la escalera
    if (desc) return cerca(y1);
    if (!enLosa || muroFrente || muroLado || derecho) return null;
    const Gd = G.gradas; if (Gd) { const dx = lx, dz = lz - Gd.cz, r = Math.hypot(dx, dz), t = Math.atan2(dx, dz);   // gradas del salón
      if (Math.abs(t) < Gd.t) for (let k = Gd.rs.length - 1; k >= 0; k--) if (Math.abs(r - Gd.rs[k]) < Gd.ancho / 2) { const h = y1 + (k + 1) * Gd.alto, q = cerca(h); return q !== null ? q : cerca(h - Gd.alto) !== null ? h : null; } }
    return cerca(y1);
  }
  // azotea: la losa, la plataforma del elevador y el descanso de la escalera
  const P = GRAN.p2, T = GRAN.plat;
  const enAz = (ax < P.x - 0.3 && entre(lz, P.z0 + 0.3, P.z1 - 0.3)) || (entre(lx, T.x0 + 0.15, T.x1 + 0.6) && entre(lz, lx > -P.x + 0.3 ? T.z0 - 0.6 : T.z0 + 0.15, T.z1 - 0.15)) || (entre(lx, P.x - 0.4, A.x1 - 0.15) && entre(lz, P.z0 + 0.2, A.z1 + 0.05));
  return enAz ? cerca(y2) : null;
}
function bloqueaGran(x, z, y = 0) { return y < 25 && nivelGran(x, z, y) === null; }
export const enSalienteGran = (x, z, y) => { const G = granEn(x, z); if (!G) return null; const p = G.aLocal(x, z), ys = salGran(p.x, p.z); return ys !== null && Math.abs(ys - y) < 0.5 ? { G, k: (GRAN.sal.x0 - p.x) / (GRAN.sal.x0 - GRAN.sal.fin) } : null; };
// y (opcional): tu altura actual; en el mirador del árbol la rampa se encima y el piso depende de en qué vuelta vas
export function altura(x, z, y) {
  if (y !== undefined) { const ym = nivelMirador(x, z, y); if (ym !== null) return ym; const yl = nivelLocal(x, z, y); if (yl != null) return yl; const yt = nivelTerraza(x, z, y); if (yt != null) return yt; }
  { const yg = nivelGran(x, z, y ?? GRAN.pisos[0]); if (yg != null) return yg; }
  if (enMuelle(x, z)) return escalon(x, z) ?? MUELLE.y;
  const yp = enPuente(x, z); if (yp !== null) return yp;
  const d = Math.hypot(x - AUD.x, z - AUD.z);
  if (z >= AUD.z && d < AUD.r1) return d < AUD.r0 ? AUD.piso : AUD.piso + (Math.floor((d - AUD.r0) / AUD.huella) + 1) * AUD.alto;
  if (Math.abs(x) < AUD.foso && z > AUD.fondo && z < AUD.z) return AUD.piso;
  const yg = enGrada(x, z); if (yg !== null) return yg;
  return orilla(x, z);
}
const dentroIsla = (x, z) => enMuelle(x, z) || Math.hypot(x, z) < COSTA(Math.atan2(z, x)) + VADO(Math.atan2(z, x));

// pantallas de la agenda en el pasto del paseo: ángulos (atan2(z, x), -90 = norte) entre los puentes y radio
const AGENDA_PASEO = [0, 180, 65, 115, -65, -115], AGENDA_R = 38;
const PUENTES = [-90, -40, -140, 90, 40, 140].map((g) => g * RAD);      // ángulo atan2(z, x): -90 = norte, 90 = sur
// puentes en arco suave sobre el estanque: largo (radial), ancho del tablero y cuánto sube al centro
const PUENTE = { L: 14, A: 4.2, sube: 0.55, base: 0.1, r: 25 };
const tablero = (lx) => PUENTE.base + PUENTE.sube * (1 - (lx / (PUENTE.L / 2)) ** 2);   // altura del piso del puente
// si (x, z) cae sobre un puente, la altura de su tablero (la gente y la cámara caminan encima); si no, null
function enPuente(x, z) {
  for (const b of PUENTES) {
    const c = Math.cos(b), s = Math.sin(b), lx = x * c + z * s - PUENTE.r, lz = -x * s + z * c;
    if (Math.abs(lx) < PUENTE.L / 2 && Math.abs(lz) < PUENTE.A / 2 + 0.3) return tablero(lx);
  }
  return null;
}
// techo de palapa de los locales: alto sobre la losa, radio del remate y su centro en z (en el Pro, el tambor de la cúpula)
const PALAPA = { normal: { alto: 3.4, rTop: 0.3, cz: 0 }, pro: { alto: 2.5, rTop: 3.1, cz: -0.5 } };
// pendones altos del Wellness Business Summit en la playa y el camino (nunca entre el muelle y las letras «WBS»)
const PENDONES = [];   // 10 dic 2026: se quitaron los pendones de la llegada (estorbaban la vista al árbol)
// espejos de agua a los lados del camino a la playa, con capullos flotando (lotos: x, z, y del agua)
export const ESPEJO_ENTRADA = { x: 4.3, ancho: 1.5, z0: 93, z1: 110, y: 0.12, lotos: [] };
for (let z = 95.5; z < 109; z += 4.3) [-1, 1].forEach((s) => ESPEJO_ENTRADA.lotos.push({ x: s * 4.3, z: z + (s > 0 ? 2.1 : 0), y: 0.12 }));
export const SLOTS = 50, FILAS_MAX = 5;
const C = { muro: "#ece5d8", pisoLocal: "#efe8dc", piedra: "#e3d7c2", isla: "#e9dfcd", pasto: "#a9bd92", pastoDentro: "#b7c99c", agua: "#5cbccb", juegos: "#a8d5cd", convivir: "#bccb9f", oscuro: "#2b2622", madera: "#9a7a58", hoja: "#6f9a5c", seto: "#7f9c68", tronco: "#9a5634", barro: "#c8693e" };

// Punto de luz suave (para halos, luciérnagas y chispas)
const brillos = {};
export function texBrillo(color = "#ffffff") {
  if (brillos[color]) return brillos[color];
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32), k = new THREE.Color(color);
  const rgb = `${Math.round(k.r * 255)},${Math.round(k.g * 255)},${Math.round(k.b * 255)}`;
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, `rgba(${rgb},.85)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (brillos[color] = t);
}
export function hexMix(a, b, k) { return "#" + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString(); }

export function texTexto(txt, { w = 1024, h = 160, fondo = null, color = "#3b2f25", peso = 600, tam = 84 } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, w, h); }
  g.fillStyle = color; g.font = `${peso} ${tam}px Jost, system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(txt, w / 2, h / 2 + tam * 0.05, w * 0.92);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Letrero de lujo: vidrio esmerilado translúcido con filete de oro, brillo suave alrededor, rombos en las puntas y unos
// destellos; sin emojis. Nombres cortos en Cinzel; frases en Cormorant Garamond. tono: "crema" (lugares) o "morado"
// (lo que dicen las anfitrionas). Se redibuja al llegar las letras.
const SIN_EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu;
export const sinEmoji = (s) => String(s).replace(SIN_EMOJI, "").replace(/\s{2,}/g, " ").trim();
export function texCartel(txt, { tono = "crema", w = 1024, h = 220 } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const texto = sinEmoji(txt), corto = texto.length <= 30;
  const T = tono === "morado"
    ? { a: "rgba(84,40,116,.70)", b: "rgba(46,20,70,.58)", tinta: "#fbf1de", oro: "#e6c27a", brillo: "rgba(214,170,255,.55)" }
    : { a: "rgba(255,251,243,.74)", b: "rgba(246,232,208,.52)", tinta: "#3a2a1c", oro: "#c9a24e", brillo: "rgba(255,214,150,.6)" };
  const dibujar = () => {
    g.clearRect(0, 0, w, h);
    let tam = corto ? 70 : 66, fuente;
    const medir = () => { fuente = corto ? `600 ${tam}px Cinzel, Georgia, serif` : `italic 600 ${tam}px "Cormorant Garamond", Georgia, serif`; g.font = fuente; if ("letterSpacing" in g) g.letterSpacing = corto ? `${Math.round(tam * 0.08)}px` : "0px"; return g.measureText(corto ? texto.toUpperCase() : texto).width; };
    let tw = medir(); while (tw > w - 230 && tam > 30) { tam -= 3; tw = medir(); }
    const pw = Math.min(w - 40, tw + 190), x0 = (w - pw) / 2, y0 = 42, ph = h - 84, r = ph / 2;
    // vidrio con brillo alrededor
    g.save(); g.shadowColor = T.brillo; g.shadowBlur = 34;
    const gr = g.createLinearGradient(0, y0, 0, y0 + ph); gr.addColorStop(0, T.a); gr.addColorStop(1, T.b);
    g.fillStyle = gr; g.beginPath(); g.roundRect(x0, y0, pw, ph, r); g.fill(); g.restore();
    // reflejo arriba
    const rf = g.createLinearGradient(0, y0, 0, y0 + ph * 0.5); rf.addColorStop(0, "rgba(255,255,255,.35)"); rf.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = rf; g.beginPath(); g.roundRect(x0 + 6, y0 + 4, pw - 12, ph * 0.5, [r - 6, r - 6, 8, 8]); g.fill();
    // filetes de oro
    g.strokeStyle = T.oro; g.lineWidth = 3; g.beginPath(); g.roundRect(x0, y0, pw, ph, r); g.stroke();
    g.globalAlpha = 0.45; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x0 + 9, y0 + 9, pw - 18, ph - 18, r - 9); g.stroke(); g.globalAlpha = 1;
    // rombos en las puntas
    g.fillStyle = T.oro;
    for (const s of [-1, 1]) { const cx = w / 2 + s * (pw / 2 - r * 0.55), cy = y0 + ph / 2, k = 9; g.beginPath(); g.moveTo(cx, cy - k); g.lineTo(cx + k * 0.7, cy); g.lineTo(cx, cy + k); g.lineTo(cx - k * 0.7, cy); g.fill(); }
    // destellos de cuatro puntas sobre el filete
    const estrella = (x, y, k) => { g.save(); g.translate(x, y); g.fillStyle = "#fffaf0"; g.shadowColor = T.oro; g.shadowBlur = 12; g.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? k * 0.22 : k; g.lineTo(Math.sin(a) * rr, -Math.cos(a) * rr); } g.fill(); g.restore(); };
    estrella(x0 + pw * 0.16, y0 + 2, 15); estrella(x0 + pw * 0.86, y0 + ph - 2, 12); estrella(x0 + pw * 0.62, y0 - 1, 8);
    // el texto
    g.fillStyle = T.tinta; g.font = fuente; g.textAlign = "center"; g.textBaseline = "middle";
    if ("letterSpacing" in g) g.letterSpacing = corto ? `${Math.round(tam * 0.08)}px` : "0px";
    g.fillText(corto ? texto.toUpperCase() : texto, w / 2, y0 + ph / 2 + tam * 0.04);
    t.needsUpdate = true;
  };
  dibujar();
  if (document.fonts) Promise.all([document.fonts.load("600 70px Cinzel"), document.fonts.load('italic 600 66px "Cormorant Garamond"')]).then(dibujar).catch(() => {});
  return t;
}

// Tarjeta de producto (vitrina, ficha y catálogo)
export function dibujarProducto(g, p, marca, x, y, s) {
  const r = s * 0.08;
  g.save(); g.translate(x, y);
  g.fillStyle = "#fbf8f3"; g.beginPath(); g.roundRect(s * 0.04, s * 0.04, s * 0.92, s * 0.92, r); g.fill();
  g.fillStyle = hexMix(marca.color, "#ffffff", 0.75); g.beginPath(); g.roundRect(s * 0.04, s * 0.04, s * 0.92, s * 0.62, [r, r, 0, 0]); g.fill();
  g.textAlign = "center"; g.textBaseline = "middle";
  const im = imagenDe(p.img);   // la foto que subió la marca (panel), recortada al cuadro de arriba
  if (im) { g.save(); g.beginPath(); g.roundRect(s * 0.04, s * 0.04, s * 0.92, s * 0.62, [r, r, 0, 0]); g.clip(); cubrir(g, im, s * 0.04, s * 0.04, s * 0.92, s * 0.62); g.restore(); }
  else { g.font = `${Math.round(s * 0.38)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; g.fillText(p.icono, s / 2, s * 0.36); }
  g.fillStyle = "#3b2f25"; g.font = `600 ${Math.round(s * 0.1)}px Jost, system-ui, sans-serif`;
  const [a, b = ""] = p.nombre.split(" · ");
  g.fillText(a, s / 2, s * 0.75, s * 0.86);
  g.fillStyle = "#7a6a5a"; g.font = `500 ${Math.round(s * 0.085)}px Jost, system-ui, sans-serif`; g.fillText(b, s / 2, s * 0.87, s * 0.86);
  g.restore();
}
// dibuja una imagen llenando el cuadro sin deformarla (recorta lo que sobra)
function cubrir(g, im, x, y, w, h) {
  const k = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / k, sh = h / k;
  g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}
// Cartel de la galería: la imagen que sube la marca (panel) o, de ejemplo, el color con su icono
export function dibujarCartel(g, it, marca, x, y, w, h) {
  const im = imagenDe(it.img);
  if (im) { g.save(); g.translate(x, y); g.fillStyle = "#fbf8f3"; g.fillRect(w * 0.03, h * 0.04, w * 0.94, h * 0.92); cubrir(g, im, w * 0.06, h * 0.09, w * 0.88, h * 0.82); g.restore(); return; }
  g.save(); g.translate(x, y);
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, hexMix(marca.color, "#ffffff", 0.25)); gr.addColorStop(1, hexMix(marca.color, "#1b1612", 0.35));
  g.fillStyle = "#fbf8f3"; g.fillRect(w * 0.03, h * 0.04, w * 0.94, h * 0.92);
  g.fillStyle = gr; g.fillRect(w * 0.06, h * 0.09, w * 0.88, h * 0.82);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `${Math.round(h * 0.36)}px system-ui, "Segoe UI Emoji", sans-serif`; g.fillText(it.icono, w / 2, h * 0.4);
  g.fillStyle = "#ffffff"; g.font = `600 ${Math.round(h * 0.11)}px Jost, system-ui, sans-serif`; g.fillText(it.titulo, w / 2, h * 0.76, w * 0.8);
  g.restore();
}

// Cómo acomodar n productos en una vitrina
export function acomodo(n, modo, largo, alto) {
  const colsMax = Math.round(SLOTS / FILAS_MAX);
  if (modo === "repetir" || n >= SLOTS) return { filas: FILAS_MAX, cols: colsMax, total: SLOTS, s: Math.min(largo / colsMax, alto / FILAS_MAX) * 0.88 };
  let mejor = null;
  for (let filas = 1; filas <= FILAS_MAX; filas++) {
    const cols = Math.ceil(n / filas), s = Math.min(1.25, Math.min(largo / cols, alto / filas) * 0.88);
    if (!mejor || s > mejor.s + 1e-6) mejor = { filas, cols, total: n, s };
  }
  return mejor;
}

// Los 20 lugares en círculo: 22 posiciones, sin la del sur (paso a la playa) ni la del norte (paso al auditorio)
// Galería en cinta (10 dic 2026, plano de 34 marcas, docs/plan-isla-34-marcas.md): un edificio curvo de un piso con 6 locales,
// 3 a cada lado de un paso abierto. La de prueba va al norte (el paso es el camino al auditorio); quita 8 lugares del anillo.
// 10 dic 2026 (César: "me gustaron, déjalos así ya en todos"): las tres galerías, norte, oriente y poniente. Del anillo solo
// quedan los 2 Pro junto a la entrada sur (k 1 y 21), hasta que lleguen las casas del árbol.
export const GAL = { paso: 6 * RAD, ancho: 9 * RAD, rIn: 61.0, rOut: 74.4, alto: 7.6, fuera: [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  centros: [[-90 * RAD, "Galería del norte"], [0, "Galería del oriente"], [180 * RAD, "Galería del poniente"]] };
// los pabellones Pro con terraza (pabellonTerraza): 3 a cada lado de la entrada sur y uno en cada hueco del norte, entre galerías.
// deck: la terraza en metros del local (x a cada lado, z de atrás al frente); esc: la escalinata (x del costado, z de abajo a arriba).
// Pistas con DJ (13 dic 2026, César: "espacios con un DJ para que siempre haya música"; js/musica.js): el Beach Club en la playa,
// a la izquierda del muelle, y el Jardín del sonido en el claro del poniente, junto al mar. r: el aro de luz que marca el límite.
// llegar: dónde te deja «Ir a» (desde el centro de la pista). playlist: archivos de audio; sin ella suena la mezcla del Summit.
// los videos de los sets de DJ de las terrazas (url → <video>): los crea y los toca js/musica.js; la pantalla de la terraza los muestra
export const videosDj = new Map();
export const PISTAS = [
  { id: "beach", nombre: "Beach Club", x: -30, z: 127, r: 9, llegar: [9, -5.5], dj: "hombre-corea", playlist: null },
  { id: "sonido", nombre: "Jardín del sonido", x: -101, z: 0, r: 8, llegar: [0, 10.5], dj: "mujer-nigeria", playlist: null },
];
const enPista = (x, z, m = 0) => PISTAS.some((P) => Math.hypot(x - P.x, z - P.z) < P.r + m);
export const TERR = { angulos: [42.5, 58.5, 74.5, 105.5, 121.5, 137.5, -45, -135].map((g) => g * RAD), y: 6.0, deck: { x: 6.5, z0: -3.9, z1: 4.4 }, esc: { x0: 6.7, x1: 8.5, z0: 6.4, z1: -1.5 } };   // y 6.0: arriba de lo que asoma del local (se veían rayas)
GAL.angulos = GAL.centros.flatMap(([c]) => [-1, 1].flatMap((s) => [0, 1, 2].map((i) => c + s * (GAL.paso + (i + 0.5) * GAL.ancho))));
function lugares() {
  const s = [], ry = (ang) => Math.atan2(-Math.cos(ang), -Math.sin(ang));
  for (const ang of TERR.angulos) { const rc = 71; s.push({ tipo: "pro", terr: true, lado: ang > 90 * RAD ? 1 : -1, ang, x: rc * Math.cos(ang), z: rc * Math.sin(ang), ry: ry(ang) }); }
  // la galería primero: se queda con las primeras marcas normales
  const rc = R.frente + TIPOS.normal.D / 2;
  return [...GAL.angulos.map((ang) => ({ tipo: "normal", gal: true, ang, x: rc * Math.cos(ang), z: rc * Math.sin(ang), ry: ry(ang) })), ...s];
}
const enAng = (r, a) => ({ x: r * Math.cos(a), z: r * Math.sin(a) });
const difAng = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function crearMundo(scene, marcas, { sombras = false, arreglos = {}, ligero = false } = {}) {
  const pendientes = [], solidos = [], muros = [], clic = [], locales = [], pantallas = [], sprites = [];
  const cuerpos = [], trepables = [];   // trepables: pachiras de la selva que trepan los mapaches   // { p: posición (se mueve), r, activo? }: gente y animales; solo tú chocas con ellos (gente.js)
  let portadaMedallon = null;   // el medallón de la portada se mece tantito con el viento (animar)
  const cacheMat = new Map();
  const mat = (color, extra) => {
    const k = color + (extra ? JSON.stringify(extra) : "");
    if (!cacheMat.has(k)) cacheMat.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...extra }));
    return cacheMat.get(k);
  };
  // est: se une con las demás piezas fijas del mismo material (menos llamadas de dibujo); muro: tapa la cámara
  // tam: la textura se repite cada `tam` metros (las uv de cada cara se escalan a su medida real)
  function caja(w, h, d, color, x, y, z, { padre = scene, solido = true, muro = true, ry = 0, est = true, tam = 0 } = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (tam) {
      const uv = geo.attributes.uv, caras = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let i = 0; i < uv.count; i++) { const [a, b] = caras[Math.floor(i / 4)]; uv.setXY(i, (uv.getX(i) * a) / tam, (uv.getY(i) * b) / tam); }
    }
    const m = new THREE.Mesh(geo, typeof color === "string" ? mat(color) : color);
    m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = sombras;
    m.userData.est = est; m.userData.muro = muro;
    padre.add(m);
    if (solido) pendientes.push(m);
    if (muro && !est) muros.push(m);
    return m;
  }
  function piso(geo, color, x, z, y = 0.01, padre = scene) {
    const m = new THREE.Mesh(geo, typeof color === "string" ? mat(color) : color);
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = sombras; m.userData.est = true; padre.add(m); return m;
  }
  const plano = (w, d) => new THREE.PlaneGeometry(w, d);
  function letrero(txt, x, y, z, ancho = 8, opc = {}) {
    const t = texCartel(txt, opc), k = 1.25;   // el vidrio trae margen para el brillo
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
    sp.scale.set(ancho * k, ancho * k * (t.image.height / t.image.width), 1); sp.position.set(x, y, z); sp.userData.y0 = y;
    scene.add(sp); sprites.push(sp); return sp;
  }
  // el sello del Wellness Business Summit (11 dic 2026, César eligió el WBS con hojas de ceiba): oro con un poco de brillo propio
  const texSello = new THREE.TextureLoader().load(new URL("../modelos/locales/texturas/wbs-sello.png", import.meta.url).href);
  texSello.colorSpace = THREE.SRGBColorSpace; texSello.anisotropy = 8;
  const matSello = new THREE.MeshStandardMaterial({ map: texSello, transparent: true, alphaTest: 0.05, metalness: 0.55, roughness: 0.35, emissive: "#b8862e", emissiveMap: texSello, emissiveIntensity: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  function sello(padre, x, y, z, d) { const m = new THREE.Mesh(new THREE.PlaneGeometry(d, d), matSello); m.position.set(x, y, z); padre.add(m); return m; }
  // el sello con el nombre debajo (en los muros de atrás de pantallas y monolitos)
  function firma(padre, y, z, d, ancho) {
    const G = new THREE.Group(); G.position.set(0, y, z); G.rotation.y = Math.PI; padre.add(G);
    sello(G, 0, d * 0.22, 0, d);
    placa("WELLNESS BUSINESS SUMMIT", G, 0, -d * 0.44, 0, ancho, { color: "#9a7426", peso: 600, tam: 80 });
    return G;
  }
  function placa(txt, padre, x, y, z, ancho, opc = {}) {
    const t = texTexto(txt, opc), m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, ancho * (t.image.height / t.image.width)), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: !opc.fondo }));   // sin fondo: solo las letras
    m.position.set(x, y, z); padre.add(m); return m;
  }
  function pantalla(padre, ancho, x, y, z, datos) {
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 288;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    // (13 dic 2026) sin mipmaps: se suben hasta 12 veces por segundo y cada vez se rehacían (25 % más memoria y tiempo)
    tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, (ancho * 9) / 16), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    m.position.set(x, y, z); padre.add(m);
    const pt = { mesh: m, cv, g: cv.getContext("2d"), tex, ...datos };
    m.userData = { tipo: "pantalla", pt, L: datos.L };
    clic.push(m); pantallas.push(pt);
    return pt;
  }
  // camino plano que sigue una curva f(t) → {x, z}; todos van en una sola malla
  const cintas = [];
  function cinta(f, ancho, n = 20) {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = f(t), a = f(Math.max(0, t - 0.01)), b = f(Math.min(1, t + 0.01));
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * ancho / 2, nz = (dx / l) * ancho / 2;
      const izq = [p.x + nx, p.z + nz], der = [p.x - nx, p.z - nz];
      if (prev) cintas.push(...prev.izq, ...der, ...prev.der, ...prev.izq, ...izq, ...der);   // de cara hacia arriba
      prev = { izq, der };
    }
  }

  // ---------- fotos sin costura (muros, pisos, madera) ----------
  const cargaTex = new THREE.TextureLoader();
  function foto(nombre) {
    const t = cargaTex.load(new URL(`../modelos/locales/texturas/${ligero ? "cel/" : ""}${nombre}.jpg`, import.meta.url).href);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ligero ? 4 : 8; return t;
  }
  // UV de una caja a escala real (cada cara según sus medidas)
  function uvCajaMundo(geo, w, h, d, tam) {
    const uv = geo.attributes.uv, caras = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < uv.count; i++) { const [a, bb] = caras[Math.floor(i / 4)]; uv.setXY(i, (uv.getX(i) * a) / tam, (uv.getY(i) * bb) / tam); }
    return geo;
  }
  // UV a escala del mundo: la foto se repite cada "tam" metros (para geometrías planas en XY antes de acostarlas)
  function uvMundo(geo, tam) {
    const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / tam; uv[i * 2 + 1] = p.getY(i) / tam; }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return geo;
  }
  // pisos donde caminas: paseo de laja de caliza, caminos de sascab, pasto y arena
  const matLaja = new THREE.MeshStandardMaterial({ map: foto("laja"), roughness: 0.85 });
  const matSascab = new THREE.MeshStandardMaterial({ map: foto("sascab"), roughness: 0.95 });
  const TAM = { laja: 4.5, sascab: 3, pasto: 1.6, arena: 4 };   // metros que cubre cada foto
  // el pasto se mezcla consigo mismo a otra escala para que no se note la repetición. (13 dic 2026, César: que se vea mejor; de
  // lejos la foto se promediaba en un verde limón parejo, como pasto sintético) Se baja la saturación a un verde de jardín y se le
  // ponen manchas grandes de tono con ruido en coordenadas del mundo (la uv del pasto es metros / TAM.pasto): zonas más oscuras y
  // frescas, otras un poco secas, y matas de 2–4 m. Refleja menos el cielo (de lejos lo blanqueaba).
  const PASTO_FN = `
float pzH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pzN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pzH(i), pzH(i + vec2(1.0, 0.0)), f.x), mix(pzH(i + vec2(0.0, 1.0)), pzH(i + vec2(1.0, 1.0)), f.x), f.y); }
vec4 pasto(sampler2D m, vec2 uv) {
  vec4 a = texture2D(m, uv);
  vec3 c = mix(a.rgb, texture2D(m, uv * 0.23 + 0.37).rgb, 0.45);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 0.62);                                         // menos saturado
  float n = pzN(uv * 0.11) * 0.6 + pzN(uv * 0.33 + 7.1) * 0.4;      // manchas de ~15 m y ~5 m
  float m2 = pzN(uv * 0.9 + 3.3);                                    // matas de 2 m
  vec3 t = mix(vec3(0.56, 0.70, 0.42), vec3(0.70, 0.72, 0.44), smoothstep(0.58, 0.9, n));   // fresco → un poco seco
  t *= mix(0.80, 1.04, smoothstep(0.15, 0.7, n)) * mix(0.9, 1.05, m2);
  return vec4(c * t, a.a);
}
`;
  const PASTO_GLSL = "pasto(map, vMapUv)";
  const matPasto = new THREE.MeshStandardMaterial({ map: foto("pasto"), roughness: 1, envMapIntensity: 0.45 });
  matPasto.onBeforeCompile = (sh) => { sh.fragmentShader = PASTO_FN + sh.fragmentShader.replace("#include <map_fragment>", "diffuseColor *= " + PASTO_GLSL + ";"); };

  // agua con ondas que se mueven y destellos de luz (sin textura: se calcula en el sombreador con la posición en el mundo)
  const tiempoAgua = { value: 0 };
  function aguaViva(m, escala, fuerza = 1) {
    m.roughness = 0.18; m.metalness = 0.05;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = tiempoAgua; sh.uniforms.uEsc = { value: escala }; sh.uniforms.uF = { value: fuerza };
      sh.vertexShader = "varying vec3 vMundo;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = "uniform float uT;\nuniform float uEsc;\nuniform float uF;\nvarying vec3 vMundo;\n" + sh.fragmentShader
        .replace("#include <color_fragment>", `#include <color_fragment>
          vec2 pa = vMundo.xz * uEsc;
          float w1 = sin(pa.x * 1.7 + uT * 0.9 + sin(pa.y * 1.3 + uT * 0.6) * 1.6);
          float w2 = sin(pa.y * 1.9 - uT * 0.7 + sin(pa.x * 1.1 - uT * 0.5) * 1.6);
          float ola = w1 * w2;
          float luz = pow(1.0 - abs(ola), 7.0) + pow(1.0 - abs(sin(pa.x * 0.9 - pa.y * 1.2 + uT * 0.8)), 18.0) * 0.6;
          diffuseColor.rgb *= 0.9 + 0.1 * ola;
          diffuseColor.rgb += vec3(0.82, 0.96, 1.0) * luz * 0.22 * uF;`)
        .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
          vec2 pn = vMundo.xz * uEsc;
          normal = normalize(normal + (viewMatrix * vec4(cos(pn.x * 2.1 + uT * 1.1) * 0.12 * uF, 0.0, sin(pn.y * 2.4 - uT * 0.9) * 0.12 * uF, 0.0)).xyz);`);
    };
    return m;
  }
  aguaViva(mat(C.agua), 0.9);

  // ---------- suelo y límites ----------
  piso(uvMundo(new THREE.CircleGeometry(R.seto, 96), TAM.pasto), matPasto, 0, 0, 0.008);
  piso(uvMundo(new THREE.RingGeometry(R.paseo, R.frente + 0.5, 128, 4), TAM.laja), matLaja, 0, 0, 0.02);
  piso(uvMundo(new THREE.RingGeometry(R.agua, R.agua + 1.2, 96), TAM.laja), matLaja, 0, 0, 0.025);
  piso(new THREE.RingGeometry(R.isla, R.agua, 96), C.agua, 0, 0, 0.03);
  piso(uvMundo(new THREE.CircleGeometry(R.isla, 96), TAM.laja), matLaja, 0, 0, 0.035);
  piso(uvMundo(new THREE.RingGeometry(R.isla - 0.6, R.isla, 96), TAM.laja), matLaja, 0, 0, 0.04);
  // el estanque y el seto no se cruzan salvo por los puentes y las puertas
  solidos.push({ tipo: "anillo", r0: R.isla + 0.2, r1: R.agua - 0.2, huecos: PUENTES.map((a) => [a, 2.3 / 25]) });

  // ---------- árbol de la vida ----------
  // Modelo de Meshy (modelos/arbol-de-la-vida.glb): ceiba de caliza tallada con vetas de oro viejo, copa de hojas talladas y
  // una esfera de luz en la cima (propuesta A, docs/meshy/mundo-wc/luxury/escultura-conceptos.png y escultura-caliza/).
  // Mientras llega se ve el de bloques; luego se quita.
  // 26 m de alto y redonda (Meshy con 4 vistas); a lo ancho al 90% para que las raíces (r ~6.6) no se metan en la rampa del mirador.
  const ALTO_ARBOL = 26, K_X = 0.9, K_Z = 0.9, R_RAIZ = MIRADOR.ro + 0.4;   // R_RAIZ: hasta dónde llega el mirador
  const arbolBloques = new THREE.Group(); scene.add(arbolBloques);
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 16, 18), mat(C.tronco));
  tronco.position.set(0, 8, 0); tronco.castShadow = sombras; arbolBloques.add(tronco);
  solidos.push({ tipo: "disco", cx: 0, cz: 0, r: 3.2 });   // el tronco (también volando)
  solidos.push({ tipo: "nivel", bloquea: bloqueaMirador }, { tipo: "nivel", bloquea: bloqueaLocal }, { tipo: "nivel", bloquea: bloqueaGran }, { tipo: "nivel", bloquea: bloqueaTerraza });   // el mirador: rampa, terraza y barandales (gente.js choca con y)
  // para que la cámara no atraviese el árbol: base y tronco invisibles
  [[5.4, 5.8, 3, 1.5], [2.6, 3.6, 20, 13]].forEach(([r0, r1, h, y]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 16), mat(C.tronco)); c.position.y = y; c.visible = false;
    scene.add(c); c.updateMatrixWorld(); muros.push(c);
  });
  const flores = [], PALETA = ["#e2557a", "#f2b632", "#3fb8af", "#ef7d3c", "#8f6bd1", "#f5e6c8"];
  const arco = (r, y, dist, ang, tubo) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, tubo, 8, 28, Math.PI), mat(C.barro));
    const c = enAng(dist, ang); t.position.set(c.x, y, c.z); t.rotation.y = -ang; t.castShadow = sombras; arbolBloques.add(t);
    for (let k = 1; k < 7; k++) { const a = (k / 7) * Math.PI, p = enAng(dist + r * Math.cos(a), ang); flores.push([p.x, y + r * Math.sin(a), p.z]); }
  };
  for (let i = 0; i < 8; i++) arco(5.2, 14, 5.2, i * 45 * RAD, 0.42);
  for (let i = 0; i < 8; i++) arco(3.4, 18.3, 3.4, (i * 45 + 22.5) * RAD, 0.32);
  for (let i = 0; i < 8; i++) { const p = enAng(10.4, i * 45 * RAD); flores.push([p.x, 13.2, p.z], [p.x, 12.2, p.z]); }
  const astro = new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 14), mat("#e8b04a")); astro.position.set(0, 22.6, 0); arbolBloques.add(astro);
  const florI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.62, 10, 8), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 }), flores.length);
  const mtx = new THREE.Matrix4(), col = new THREE.Color();
  flores.forEach((p, k) => { mtx.makeTranslation(p[0], p[1], p[2]); florI.setMatrixAt(k, mtx); florI.setColorAt(k, col.set(PALETA[k % PALETA.length])); });
  florI.castShadow = sombras; arbolBloques.add(florI);
  const arbol = { listo: null };
  arbol.listo = cargador.loadAsync(new URL("../modelos/" + (ligero ? "cel/" : "") + "arbol-de-la-vida.glb", import.meta.url).href).then((g) => {
    const m = g.scene, caja3 = new THREE.Box3().setFromObject(m), k = ALTO_ARBOL / (caja3.max.y - caja3.min.y);
    m.scale.set(k * K_X, k, k * K_Z);
    m.position.set(-(caja3.min.x + caja3.max.x) / 2 * k * K_X, -caja3.min.y * k, -(caja3.min.z + caja3.max.z) / 2 * k * K_Z);
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = sombras; o.receiveShadow = sombras; o.material.metalness = 0;
      if (o.material.map) o.material.map.anisotropy = 4;
      // la piedra (saturación 0.6–0.7 en la textura) se aclara hacia crema; el oro (más de 0.85) se queda igual.
      // De noche (ciclo.js pone emissiveMap = map) solo brillan las vetas de oro: la piedra apenas.
      o.material.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
          { vec3 cc = diffuseColor.rgb; float s2 = 1.0 - cc.b / max(max(cc.r, cc.g), 1e-3);
            float l = dot(cc, vec3(0.299, 0.587, 0.114));
            diffuseColor.rgb = mix(cc, l * vec3(1.07, 1.0, 0.86), 0.4 * (1.0 - smoothstep(0.8, 0.9, s2))); }`).replace("#include <emissivemap_fragment>", `#ifdef USE_EMISSIVEMAP
          vec3 ec = texture2D(emissiveMap, vEmissiveMapUv).rgb;
          float sat = 1.0 - ec.b / max(max(ec.r, ec.g), 1e-3);
          totalEmissiveRadiance *= ec * (0.06 + 3.0 * smoothstep(0.84, 0.93, sat) * step(ec.g, ec.r * 1.02));   // oro: rojo >= verde (las hojas verdes no)
        #endif`);
      };
      o.material.customProgramCacheKey = () => "ceiba-oro-3";
    });
    // la esfera de la cima: se mide en el modelo (lo de arriba del todo) y se le pone encima una luz que siempre brilla
    const pos = [], v = new THREE.Vector3(); m.updateMatrixWorld(true);
    m.traverse((o) => { if (o.isMesh) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) pos.push(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).clone()); } });
    const cima = pos.reduce((a, p) => Math.max(a, p.y), -1e9), arriba = pos.filter((p) => p.y > cima - 1.3);   // sin ...spread: Safari truena con arreglos grandes
    const r = Math.max(0.6, (arriba.reduce((a, p) => Math.max(a, p.x), -1e9) - arriba.reduce((a, p) => Math.min(a, p.x), 1e9)) / 2);
    const cx = arriba.reduce((a, p) => a + p.x, 0) / arriba.length, cz = arriba.reduce((a, p) => a + p.z, 0) / arriba.length;
    const esfera = new THREE.Mesh(new THREE.SphereGeometry(r * 1.06, 32, 20), new THREE.MeshBasicMaterial({ color: "#ffe9b8" }));
    esfera.position.set(cx, cima - r, cz); esfera.scale.z = K_Z / K_X; scene.add(esfera);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo("#ffd58a"), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(r * 7); halo.position.copy(esfera.position); scene.add(halo);
    arbol.sol = esfera;
    scene.add(m); scene.remove(arbolBloques); arbol.modelo = m;
  }).catch((e) => console.warn("Árbol de la vida: se queda el de bloques", e));

  // la agenda del Summit (11 dic 2026, César): un canvas para todas sus pantallas; app.js lo pinta (js/agenda.js)
  const agenda = { canvas: document.createElement("canvas"), mallas: [] };
  agenda.canvas.width = ligero ? 768 : 1024; agenda.canvas.height = ligero ? 432 : 576;
  agenda.tex = new THREE.CanvasTexture(agenda.canvas); agenda.tex.colorSpace = THREE.SRGBColorSpace; agenda.tex.anisotropy = 4;
  const matAgenda = new THREE.MeshBasicMaterial({ map: agenda.tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  function pantallaAgenda(padre, w, x, y, z) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 9) / 16), matAgenda);
    m.position.set(x, y, z); padre.add(m); m.userData = { tipo: "agenda" }; clic.push(m); agenda.mallas.push(m); return m;
  }
  // el marco de caliza con filetes de oro (el mismo de los monolitos de patrocinadores), de cara a +z del padre
  function marcoAgenda(P, W, yc, z, conZocalo) {
    const H = (W * 9) / 16;
    caja(W + 0.7, H + 0.7, 0.4, matMuro, 0, yc, z, { padre: P, solido: false, tam: 1.6 });
    caja(W + 1.1, 0.14, 0.6, matMuro, 0, yc + H / 2 + 0.42, z + 0.05, { padre: P, solido: false, muro: false, tam: 1.6 });   // cornisa
    [1, -1].forEach((v) => caja(W + 0.26, 0.06, 0.08, matOro, 0, yc + v * (H / 2 + 0.13), z + 0.22, { padre: P, solido: false, muro: false }));
    [1, -1].forEach((v) => caja(0.06, H + 0.32, 0.08, matOro, v * (W / 2 + 0.13), yc, z + 0.22, { padre: P, solido: false, muro: false }));
    if (conZocalo) placa("AGENDA DEL SUMMIT", P, 0, (yc - H / 2) * 0.5, z + 0.46, 3.2, { color: "#9a7426", peso: 600, tam: 80 });
    return pantallaAgenda(P, W, 0, yc, z + 0.21);
  }

  // la señal de eventos en vivo: se ve en la pantalla gigante del auditorio y en la del escenario chico
  const evento = { anuncio: null, pantallas: {}, programa: {}, vids: {} };   // vids: el <video> programado que se ve ahora en cada sala (para verlo en grande)   // programa: lo programado en cada sala ahora (app.js, js/programa.js)   // si hay anuncio (p. ej. el milagro de las 4:20), sale en vez del evento de prueba
  const ev = { canvas: document.createElement("canvas") }; ev.canvas.width = 640; ev.canvas.height = 360;
  ev.tex = new THREE.CanvasTexture(ev.canvas); ev.tex.colorSpace = THREE.SRGBColorSpace;
  const matEv = new THREE.MeshBasicMaterial({ map: ev.tex, toneMapped: false, fog: false });
  function pantallaEvento(padre, w, x, y, z) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 9) / 16), matEv.clone());   // uno por sala: cada una puede tener su video programado
    m.position.set(x, y, z); padre.add(m); m.userData = { tipo: "evento", cv: ev.canvas }; clic.push(m); m.visible = false; return m;
  }

  // (la fachada de Meshy de los escenarios se quitó el 11 dic 2026: ahora es el proscenio en código; FACHADA solo da la altura de la pantalla)
  const cargasFachada = [];

  // plantas tropicales de Poly Haven (CC0, hojas modeladas; docs/meshy/polyhaven/): helecho, calathea y pachira.
  // Cada archivo trae varias versiones (mallas que terminan en _a, _b…): cada versión se centra y se reparte entre las
  // plantas de la lista. Instanciadas: un dibujo por malla de cada versión. lista: [{ tipo, x, z, ry, e (escala), v (versión) }]
  const PLANTAS = { helecho: "helecho", calathea: "calathea", pachira: "pachira" };
  function plantas(padre, lista, { sombra = true } = {}) {
    const porTipo = {}; lista.forEach((p) => (porTipo[p.tipo] ||= []).push(p));
    Object.entries(porTipo).forEach(([tipo, items]) => {
      const url = (s) => new URL(`../modelos/${ligero ? "cel/" : ""}plantas/${PLANTAS[tipo]}${s}.glb`, import.meta.url).href;
      // (13 dic 2026) la pachira trae versión lejana (~2 mil triángulos contra 24 mil): rendimiento.js cambia de una a otra por distancia
      const lejos = tipo === "pachira" ? cargador.loadAsync(url("-lejos")).catch(() => null) : Promise.resolve(null);
      cargasFachada.push(Promise.all([cargador.loadAsync(url("")), lejos]).then(([gltf, gLejos]) => {
        gltf.scene.updateMatrixWorld(true);
        const deLejos = {}; if (gLejos) { gLejos.scene.updateMatrixWorld(true); gLejos.scene.traverse((o) => { if (o.isMesh) deLejos[o.name] = o; }); }
        const vers = {};
        gltf.scene.traverse((o) => { if (o.isMesh) { const l = (o.name.match(/_([a-z])(?:[._]d+)?$/) || [, "a"])[1]; (vers[l] ||= []).push(o); } });
        const letras = Object.keys(vers).sort(), porVer = {};
        items.forEach((p, i) => (porVer[p.v || letras[i % letras.length]] ||= []).push(p));
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), ajuste = new THREE.Matrix4();
        Object.entries(porVer).forEach(([l, ps]) => {
          if (!vers[l]) return;
          const bb = new THREE.Box3(); vers[l].forEach((o) => bb.expandByObject(o));
          const c = bb.getCenter(new THREE.Vector3()); ajuste.makeTranslation(-c.x, -bb.min.y, -c.z);
          vers[l].forEach((o) => {
            const im = new THREE.InstancedMesh(o.geometry, o.material, ps.length);
            if (o.material.metalnessMap) o.material.metalness = 0;
            ps.forEach((p, k) => {
              m4.compose(v.set(p.x, p.y || 0, p.z), q.setFromEuler(e.set(0, p.ry ?? k * 2.4, 0)), sc.setScalar(p.e || 1)).multiply(ajuste).multiply(o.matrixWorld);
              im.setMatrixAt(k, m4);
            });
            im.castShadow = sombras && sombra; im.receiveShadow = sombras; im.computeBoundingSphere(); padre.add(im);
            const ol = deLejos[o.name];
            if (ol) {
              const lj = new THREE.InstancedMesh(ol.geometry, ol.material, ps.length); lj.count = 0; lj.userData.dinamico = true;
              if (ol.material.metalnessMap) ol.material.metalness = 0;
              ps.forEach((p, k) => { m4.compose(v.set(p.x, p.y || 0, p.z), q.setFromEuler(e.set(0, p.ry ?? k * 2.4, 0)), sc.setScalar(p.e || 1)).multiply(ajuste).multiply(ol.matrixWorld); lj.setMatrixAt(k, m4); });
              lj.castShadow = false; lj.receiveShadow = sombras; lj.count = ps.length; lj.computeBoundingSphere(); lj.count = 0; padre.add(lj);   // la esfera con todas (con count 0 saldría vacía)
              im.userData.lejos = lj;
            }
          });
        });
      }).catch(() => {}));
    });
  }

  // ---------- materiales con foto (chukum, travertino y madera; sin costura) ----------
  const matMuro = new THREE.MeshStandardMaterial({ map: foto("chukum"), roughness: 0.95 });
  const capullos = crearCapullos(scene, { matMuro, uLuz, sombras, ligero });   // lámparas capullo (se arman con los faroles)
  const matPisoLocal = new THREE.MeshStandardMaterial({ map: foto("piso"), roughness: 0.6 });
  const matMadera = new THREE.MeshStandardMaterial({ map: foto("madera"), color: "#ead6bf", roughness: 0.7 });
  const planoTex = (w, d, tam) => { const geo = plano(w, d), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tam, (uv.getY(i) * d) / tam); return geo; };

  // ---------- puentes: tablas de caliza que flotan sobre el agua y se encienden al pisarlas ----------
  // (11 dic 2026, César: el puente de madera con barandal no checaba) 12 losas de caliza con orilla redondeada y filete de oro,
  // separadas por una ranura donde se ve el agua, siguiendo el arco suave (altura() no cambia). Arriba de cada losa, una lámina de
  // luz cálida (aditiva, color por instancia) que se enciende cuando tú, un visitante o un animal la pisa, y se apaga despacio;
  // de noche todas quedan con un brillo tenue. Sin barandal: los costados siguen teniendo choque invisible.
  const luzPuente = { n: 0, val: null, im: null, cerca: [] };
  {
    const { L, A } = PUENTE, NT = 12, paso = L / NT, m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), e = new THREE.Vector3(1, 1, 1);
    const pend = (lx) => Math.atan((-2 * PUENTE.sube * lx) / (L / 2) ** 2);
    const rotZ = new THREE.Euler();
    const enPuenteM = (b, lx, y, lz, ang = 0) => {
      const c = Math.cos(b), s = Math.sin(b);
      m4.compose(v.set(c * PUENTE.r, 0, s * PUENTE.r), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -b), e);
      m5.compose(v.set(lx, y, lz), new THREE.Quaternion().setFromEuler(rotZ.set(0, 0, ang)), e);
      return m4.clone().multiply(m5);
    };
    const losas = [], luces = [], filetes = [], espinas = [];
    PUENTES.forEach((b) => {
      for (let i = 0; i < NT; i++) { const lx = -L / 2 + paso * (i + 0.5), y = tablero(lx), a = pend(lx);
        losas.push(enPuenteM(b, lx, y - 0.17, 0, a)); luces.push(enPuenteM(b, lx, y + 0.012, 0, a));
        [-1, 1].forEach((sd) => filetes.push(enPuenteM(b, lx, y - 0.02, sd * (A / 2 - 0.2), a))); }
      for (let i = 0; i < 24; i++) { const lx = -L / 2 + 0.6 + ((L - 1.2) * (i + 0.5)) / 24; espinas.push(enPuenteM(b, lx, tablero(lx) - 0.42, 0, pend(lx))); }   // viga bajo las losas, casi no se ve
      const c = Math.cos(b), s = Math.sin(b);
      [-1, 1].forEach((sd) => solidoInv(scene, L, 0.3, c * PUENTE.r - s * sd * (A / 2), s * PUENTE.r + c * sd * (A / 2), -b));
    });
    const instanciar = (geo, mat, lista, sombra = sombras) => {
      const im = new THREE.InstancedMesh(geo, mat, lista.length);
      lista.forEach((mm, k) => im.setMatrixAt(k, mm)); im.castShadow = im.receiveShadow = sombra; im.computeBoundingSphere(); scene.add(im); return im;
    };
    const wL = paso - 0.16, dL = A - 0.3;
    const forma = rectRedondo(new THREE.Shape(), -wL / 2, -dL / 2, wL / 2, dL / 2, 0.14);
    const geoLosa = new THREE.ExtrudeGeometry(forma, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 6 });
    uvMundo(geoLosa, 1.6); geoLosa.rotateX(-Math.PI / 2); geoLosa.translate(0, -0.13, 0);
    instanciar(geoLosa, matMuro, losas);
    instanciar(new THREE.BoxGeometry(wL - 0.1, 0.03, 0.05), new THREE.MeshStandardMaterial({ color: "#d6ad4c", metalness: 0.85, roughness: 0.32 }), filetes, false);
    instanciar(new THREE.BoxGeometry(paso * 0.95, 0.3, 0.6), matMuro, espinas);
    // la luz: una lámina con orilla suave (canvas) que se suma al color de la losa
    const cv = document.createElement("canvas"); cv.width = 64; cv.height = 128; const x = cv.getContext("2d");
    // (11 dic 2026, César: el ámbar que llenaba la losa no checaba; "si no es dorado mejor quítalo") solo un filete de luz dorada
    // alrededor de la orilla de la losa, como si se encendiera el oro
    x.fillStyle = "#000"; x.fillRect(0, 0, 64, 128);
    x.shadowColor = "#fff"; x.shadowBlur = 5; x.strokeStyle = "#fff"; x.lineWidth = 3; x.beginPath(); x.roundRect(5, 5, 54, 118, 10); x.stroke();
    x.shadowBlur = 0; x.strokeStyle = "rgba(255,255,255,.55)"; x.lineWidth = 1; x.beginPath(); x.roundRect(10, 10, 44, 108, 7); x.stroke();
    // la intensidad va en el rojo del color de la instancia y se usa como transparencia: tiñe la losa de oro ámbar (también de día)
    const matLuzP = new THREE.MeshBasicMaterial({ color: "#ecc263", alphaMap: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
    matLuzP.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", "#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n diffuseColor.a *= vColor.r;\n#endif"); };
    const geoLuz = new THREE.PlaneGeometry(wL - 0.06, dL - 0.06).rotateX(-Math.PI / 2);
    const im = instanciar(geoLuz, matLuzP, luces, false);
    im.renderOrder = 2; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(luces.length * 3), 3);
    im.userData.dinamico = true;   // rendimiento.js: no recortar (color por índice)
    Object.assign(luzPuente, { n: luces.length, NT, paso, val: new Float32Array(luces.length), im, base: -1 });
  }
  // enciende la losa que pisa cada quien (tú y los cuerpos que andan cerca de los puentes)
  function luzPuentes(dt, yo, noche) {
    const P = luzPuente; if (!P.im) return;
    const base = 0.3 * noche, pisar = (x, z, y) => {
      const r = Math.hypot(x, z); if (Math.abs(r - PUENTE.r) > PUENTE.L / 2 + 0.2) return;
      for (let k = 0; k < PUENTES.length; k++) { const b = PUENTES[k], c = Math.cos(b), s = Math.sin(b), lx = x * c + z * s - PUENTE.r, lz = -x * s + z * c;
        if (Math.abs(lx) < PUENTE.L / 2 && Math.abs(lz) < PUENTE.A / 2 && Math.abs(y - tablero(lx)) < 0.6) { const i = Math.min(P.NT - 1, Math.floor((lx + PUENTE.L / 2) / P.paso)); P.val[k * P.NT + i] = 1; } }
    };
    pisar(yo.x, yo.z, yo.y);
    for (const cu of cuerpos) pisar(cu.p.x, cu.p.z, cu.p.y);
    let cambio = base !== P.base; P.base = base;
    const col = P.im.instanceColor.array;
    for (let i = 0; i < P.n; i++) {
      if (P.val[i] > 0) { P.val[i] = Math.max(0, P.val[i] - dt * 0.5); cambio = true; }
      const k = Math.max(base, Math.pow(P.val[i], 0.5) * 0.92);
      col[i * 3] = k; col[i * 3 + 1] = k; col[i * 3 + 2] = k;
    }
    if (cambio) P.im.instanceColor.needsUpdate = true;
  }

  // muro del frente de la tienda con la puerta (el modelo de raíces va por fuera)
  function fachada(g, T) {
    const { W, H, D, P, hP } = T, f = new THREE.Shape();
    f.moveTo(-W / 2, 0); f.lineTo(-P / 2, 0); f.lineTo(-P / 2, hP); f.lineTo(P / 2, hP); f.lineTo(P / 2, 0);
    f.lineTo(W / 2, 0); f.lineTo(W / 2, H); f.lineTo(-W / 2, H); f.lineTo(-W / 2, 0);
    const geo = new THREE.ExtrudeGeometry(f, { depth: 0.3, bevelEnabled: false, curveSegments: 1 });
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    geo.translate(0, 0, D / 2 - 0.15);
    const m = new THREE.Mesh(geo, matMuro); m.castShadow = m.receiveShadow = sombras; m.userData.est = true; m.userData.muro = true; g.add(m);
    const seg = (W - P) / 2;
    [-1, 1].forEach((s) => solidoInv(g, seg, 0.3, s * (P / 2 + seg / 2), D / 2));
  }
  // esquinas suaves: un medio pilar redondo en cada esquina
  function esquina(g, x, z, h, r) {
    const geo = new THREE.CylinderGeometry(r, r, h, 16, 1, true), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 2 * Math.PI * r) / 3, (uv.getY(i) * h) / 3);
    const m = new THREE.Mesh(geo, matMuro); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = sombras;
    m.userData.est = true; m.userData.muro = true; g.add(m);
  }
  // choque sin dibujo (jardineras, bancas, macetas, tramos de la fachada)
  function solidoInv(g, w, d, x, z, ry = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d)); m.visible = false; m.position.set(x, 1, z); m.rotation.y = ry; g.add(m); pendientes.push(m);
  }
  // piezas de Meshy (arco, techo, jardinera, banca, limonero, farol): un solo dibujo por pieza para los 20 locales.
  // Medidas en metros: a (ancho, x), h (alto), f (fondo, z); la que falte va en proporción. y es la base.
  // jardinera de piedra (caja con textura) con buganvilias atrás y lavanda al frente (instanciadas en armarJardineras)
  const matPiedra = new THREE.MeshStandardMaterial({ map: matMuro.map, color: "#f2e8d6", roughness: 0.85 }), jardineras = [];
  // jardinera de autor (10 dic 2026, César: las cajas se veían pobres): cápsula de caliza crema con el borde redondeado y los
  // costados que se abren un poco hacia arriba, filete de oro en la orilla y tierra oscura. Una geometría por largo; todas se
  // unen por material con las piezas fijas (un dibujo por material).
  const geoJard = new Map(), matTierra = new THREE.MeshStandardMaterial({ map: foto("sascab"), color: "#6b4a33", roughness: 1 });   // tierra: el grano del sascab teñido de café
  // maceta de caliza hueca, como las jardineras del borde: muros con filete de oro en la orilla y la tierra hundida 8 cm adentro.
  // Devuelve la altura de la tierra (ahí van las plantas).
  function maceta(padre, w, h, d, x, y, z) {
    const t = 0.1, o = { padre, solido: false, muro: false }, yt = y + h - 0.08;
    [-1, 1].forEach((k) => { caja(w, h, t, matMuro, x, y + h / 2, z + k * (d / 2 - t / 2), { ...o, tam: 1.6 }); caja(t, h, d - 2 * t, matMuro, x + k * (w / 2 - t / 2), y + h / 2, z, { ...o, tam: 1.6 }); });
    [-1, 1].forEach((k) => { caja(w + 0.03, 0.03, t + 0.03, matOro, x, y + h + 0.015, z + k * (d / 2 - t / 2), o); caja(t + 0.03, 0.03, d - 2 * t, matOro, x + k * (w / 2 - t / 2), y + h + 0.015, z, o); });
    caja(w - 2 * t + 0.02, 0.04, d - 2 * t + 0.02, matTierra, x, yt - 0.02, z, o);
    return yt;
  }
  function formaJard(largo) {
    if (geoJard.has(largo)) return geoJard.get(largo);
    const W = 1.2, r = W / 2, cap = (l, w) => { const f = new THREE.Shape(), rr = w / 2, x = l / 2 - rr; f.moveTo(-x, -rr); f.lineTo(x, -rr); f.absarc(x, 0, rr, -Math.PI / 2, Math.PI / 2); f.lineTo(-x, rr); f.absarc(-x, 0, rr, Math.PI / 2, Math.PI * 1.5); return f; };
    const cuerpo = new THREE.ExtrudeGeometry(cap(largo - 0.16, W - 0.16), { depth: 0.42, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 4, curveSegments: 14 });
    const p = cuerpo.attributes.position; for (let k = 0; k < p.count; k++) { const t = Math.max(0, Math.min(1, (p.getZ(k) + 0.1) / 0.62)), e = 0.9 + 0.1 * t; p.setX(k, p.getX(k) * (1 + (e - 1) * (r * 2) / largo)); p.setY(k, p.getY(k) * e); }
    const uv = cuerpo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / 1.6, uv.getY(k) / 1.6);
    cuerpo.rotateX(-Math.PI / 2).translate(0, 0.1, 0); cuerpo.computeVertexNormals();
    const tierra = new THREE.ShapeGeometry(cap(largo - 0.22, W - 0.22), 14); { const u = tierra.attributes.uv, q = tierra.attributes.position; for (let k = 0; k < u.count; k++) u.setXY(k, q.getX(k) / 0.9, q.getY(k) / 0.9); }
    tierra.rotateX(-Math.PI / 2).translate(0, 0.64, 0);   // encima de la tapa del cuerpo (que llega a 0.62)
    const pts = cap(largo - 0.06, W - 0.06).getSpacedPoints(80).map((q) => new THREE.Vector3(q.x, 0.63, -q.y));
    const filete = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 72, 0.03, 4, true);   // (13 dic 2026) antes 120 × 6: 1,440 triángulos por jardinera
    const r2 = { cuerpo, tierra, filete }; geoJard.set(largo, r2); return r2;
  }
  function jardinera(g, x, z, largo, ry) {
    const G3 = formaJard(largo);
    [[G3.cuerpo, matPiedra], [G3.tierra, matTierra], [G3.filete, matOro]].forEach(([geo, mt]) => { const m = new THREE.Mesh(geo, mt); m.position.set(x, 0, z); m.rotation.y = ry; m.userData.est = true; m.receiveShadow = sombras; g.add(m); });
    solidoInv(g, largo, 1.2, x, z, ry);
    jardineras.push({ g, x, z, largo, ry });
  }
  // las jardineras llevan plantas de Poly Haven (hojas modeladas): calatheas atrás y helechos al frente. Sin sombra (son
  // muchas y chicas). Antes eran matas y flores de barro de código (se veían de polígonos).
  function armarJardineras() {
    if (!jardineras.length) return;
    const lista = [], v = new THREE.Vector3(), az = (a, b) => a + Math.random() * (b - a);
    jardineras.forEach((j, n) => {
      j.g.updateMatrixWorld();
      const c = Math.cos(j.ry), sn = Math.sin(j.ry), en = (lx, lz) => { v.set(j.x + lx * c + lz * sn, 0.6, j.z - lx * sn + lz * c); return j.g.localToWorld(v.clone()); };
      const nC = Math.max(1, Math.round(j.largo / (ligero ? 1.6 : 1.1))), nH = Math.max(2, Math.round(j.largo / (ligero ? 1.1 : 0.75)));
      for (let i = 0; i < nC; i++) { const p = en(((i + 0.5) / nC - 0.5) * (j.largo - 0.8) + az(-0.1, 0.1), -0.18); lista.push({ tipo: "calathea", x: p.x, y: p.y, z: p.z, e: az(2.0, 2.5), ry: az(0, 6.28) }); }
      for (let i = 0; i < nH; i++) { const p = en(((i + 0.5) / nH - 0.5) * (j.largo - 0.5) + az(-0.08, 0.08), 0.25); lista.push({ tipo: "helecho", x: p.x, y: p.y, z: p.z, e: az(1.7, 2.1), ry: az(0, 6.28) }); }
      if (j.largo > 3 && n % 4 === 0) { const p = en(az(-0.6, 0.6), -0.1); lista.push({ tipo: "pachira", x: p.x, y: p.y, z: p.z, e: az(2.2, 2.7), ry: az(0, 6.28) }); }   // una pachira de vez en cuando, para que no se vea parejo
    });
    plantas(scene, lista, { sombra: false });
  }
  // sin limonero: su maceta se veía rota y el modelo de Meshy truena Blender al arreglarlo
  const PIEZAS = ["arco", "techo", "banca", "farol", ...LAMPARAS.map((l) => `lampara-${l}`)], colocar = Object.fromEntries(PIEZAS.map((n) => [n, []]));
  function pon(nombre, g, x, y, z, { a = 0, h = 0, f = 0, ry = 0 } = {}) { colocar[nombre].push({ g, x, y, z, a, h, f, ry }); }
  function cargarPiezas() {
    const m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
    // se decide al terminar de armar la escena (las lámparas se ponen después de llamar a esta función)
    return Promise.all(PIEZAS.map((n) => Promise.resolve().then(() => colocar[n].length ? cargador.loadAsync(new URL(`../modelos/${ligero ? "cel/" : ""}locales/${n}.glb`, import.meta.url).href).then((gltf) => {
      let malla = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (o.isMesh && !malla) malla = o; });
      const geo = malla.geometry.clone().applyMatrix4(malla.matrixWorld); geo.computeBoundingBox();
      const bb = geo.boundingBox, t = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
      geo.translate(-c.x, -bb.min.y, -c.z);
      if (malla.material.map) malla.material.map.anisotropy = 4;
      // barro, piedra, palma y madera: nada de metal (el mapa de metal de Meshy los oscurecía)
      Object.assign(malla.material, { metalnessMap: null, metalness: 0, roughness: 0.85 }); malla.material.needsUpdate = true;
      if (n.startsWith("lampara")) {
        const L = LAMP[n.slice(-1)]; luzLampara(malla.material, L.banda, t.y);
        if (L.banda) {   // el centro de la luz: el promedio de lo que está a la altura del nido
          const ps = geo.attributes.position, c = new THREE.Vector3(); let k = 0;
          for (let i = 0; i < ps.count; i++) { const y = ps.getY(i) / t.y; if (y > L.banda[0] && y < L.banda[1]) { c.x += ps.getX(i); c.y += ps.getY(i); c.z += ps.getZ(i); k++; } }
          if (k) faroles.recentrar(n.slice(-1), c.divideScalar(k * t.y));
        }
      }
      const lista = colocar[n], im = new THREE.InstancedMesh(geo, malla.material, lista.length);
      lista.forEach((p, k) => {
        const sx = p.a ? p.a / t.x : 0, sy = p.h ? p.h / t.y : 0, sz = p.f ? p.f / t.z : 0, base = sx || sy || sz;
        m4.compose(v.set(p.x, p.y, p.z), q.setFromAxisAngle(eje, p.ry), s.set(sx || base, sy || base, sz || base));
        p.g.updateMatrixWorld(); m5.multiplyMatrices(p.g.matrixWorld, m4); im.setMatrixAt(k, m5);
      });
      im.castShadow = sombras && !n.startsWith("lampara"); im.receiveShadow = sombras && n !== "techo"; im.computeBoundingSphere(); scene.add(im);
    }).catch((e) => {
      console.warn(`Locales: sin ${n}`, e);
      if (n === "techo") colocar.techo.forEach((p) => caja(p.a, 0.5, p.f, "#c9a46a", 0, p.y + 1, 0, { padre: p.g, solido: false, muro: false, est: false }));
    }) : null)));
  }

  // ---------- publicidad: medidas estándar de diseño (concepto aprobado en docs/meshy/mundo-wc/publicidad/) ----------
  // Logo 1:1 (1080 × 1080) en el medallón sobre el arco. Vertical 9:16 (1080 × 1920) en pendones, tótems y mantas del muelle.
  // Todo va en dos atlas (un dibujo por tipo). En el demo el arte se dibuja con el color, icono y lema de la marca; si la marca
  // trae imagen (m.logo, m.vertical: URL de 1080 × 1080 y 1080 × 1920), se pinta encima al cargar.
  // (14 dic 2026, César: se veían borrosos) el atlas de los verticales va al doble: celdas de 512 × 910 en compu y 256 × 455 en celular
  const AT = ligero ? 1024 : 2048;
  const LOGO = { c: 6, cw: 341, ch: 341 }, VERT = { c: 8, cw: 256, ch: 455 };   // 36 y 32 lugares (30 marcas)
  const atlas = (D, tam) => { const cv = document.createElement("canvas"); cv.width = cv.height = tam; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { cv, g: cv.getContext("2d"), t, D, tam, k: tam / 2048 }; };
  const atLogo = atlas(LOGO, AT), atVert = atlas(VERT, AT * 2);
  const celda = (A, i) => ({ x: (i % A.D.c) * A.D.cw * A.k, y: Math.floor(i / A.D.c) * A.D.ch * A.k, w: A.D.cw * A.k, h: A.D.ch * A.k });
  const texto = (g, t, x, y, tam, color, peso = 600, max = 1e4) => { g.fillStyle = color; g.font = `${peso} ${Math.round(tam)}px Jost, system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y, max); };
  const pintarImagen = (A, i, url) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => {
    const c = celda(A, i);
    if (A === atLogo) {
      const t = document.createElement("canvas"); t.width = t.height = 64; const tg = t.getContext("2d"); tg.drawImage(im, 0, 0, 64, 64);
      const d = tg.getImageData(0, 0, 64, 64).data, transparente = [0, 63 * 4, 63 * 64 * 4, (64 * 64 - 1) * 4].some((k) => d[k + 3] < 200);
      if (transparente) {   // completo dentro del círculo (el cuadrado inscrito mide 0.71), sobre crema
        A.g.fillStyle = "#f6efe2"; A.g.fillRect(c.x, c.y, c.w, c.h);
        const k = 0.68, w = c.w * k; A.g.drawImage(im, c.x + (c.w - w) / 2, c.y + (c.h - w) / 2, w, w); A.t.needsUpdate = true; return;
      }
    }
    A.g.drawImage(im, c.x, c.y, c.w, c.h); A.t.needsUpdate = true; }; im.src = url; };
  marcas.forEach((m, i) => {
    // logo: solo la imagen, sin el nombre (10 dic 2026, César). En el demo, el icono en un círculo del color de la marca
    let c = celda(atLogo, i), g = atLogo.g, s = c.w;
    g.fillStyle = hexMix(m.color, "#fbf6ee", 0.85); g.fillRect(c.x, c.y, s, s);
    g.beginPath(); g.arc(c.x + s / 2, c.y + s / 2, s * 0.33, 0, Math.PI * 2); g.fillStyle = m.color; g.fill();
    texto(g, m.icono, c.x + s / 2, c.y + s * 0.51, s * 0.36, "#fff");
    if (m.logo) pintarImagen(atLogo, i, m.logo);
    // vertical 9:16: fondo del color de la marca, icono, nombre, lema y una frase
    c = celda(atVert, i); g = atVert.g; const w = c.w, h = c.h;
    const gr = g.createLinearGradient(0, c.y, 0, c.y + h); gr.addColorStop(0, hexMix(m.color, "#ffffff", 0.15)); gr.addColorStop(1, hexMix(m.color, "#1d140e", 0.35));
    g.fillStyle = gr; g.fillRect(c.x, c.y, w, h);
    g.strokeStyle = "rgba(255,248,236,.7)"; g.lineWidth = w * 0.012; g.strokeRect(c.x + w * 0.06, c.y + w * 0.06, w * 0.88, h - w * 0.12);
    g.beginPath(); g.arc(c.x + w / 2, c.y + h * 0.3, w * 0.25, 0, Math.PI * 2); g.fillStyle = "rgba(255,248,236,.92)"; g.fill();
    texto(g, m.icono, c.x + w / 2, c.y + h * 0.305, w * 0.27, "#000");
    texto(g, m.nombre, c.x + w / 2, c.y + h * 0.56, w * 0.1, "#fff8ec", 600, w * 0.84);
    texto(g, m.lema, c.x + w / 2, c.y + h * 0.65, w * 0.064, "rgba(255,248,236,.9)", 400, w * 0.84);
    texto(g, m.frases?.[0] || "", c.x + w / 2, c.y + h * 0.8, w * 0.07, "#fff8ec", 500, w * 0.84);
    texto(g, "Wellness Business Summit", c.x + w / 2, c.y + h * 0.9, w * 0.048, "rgba(255,248,236,.75)", 400, w * 0.84);
    if (m.vertical) pintarImagen(atVert, i, m.vertical);
  });
  // plano con las uv de la celda i del atlas
  const planoAtlas = (A, i, w, h) => {
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv, c = celda(A, i);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (c.x + uv.getX(k) * c.w) / A.tam, 1 - (c.y + (1 - uv.getY(k)) * c.h) / A.tam);
    return geo;
  };
  // (14 dic 2026, César: "las imágenes fijas si las presiono debería de poder verlas en grande") el vertical se une con las piezas
  // fijas y pierde quién es: encima va un plano invisible que sí se puede tocar (app.js abre la imagen en grande)
  const matToque = new THREE.MeshBasicMaterial({ visible: false });
  const tocable = (m, i) => { const t = new THREE.Mesh(m.geometry.clone(), matToque); t.position.copy(m.position); t.rotation.copy(m.rotation); t.userData = { tipo: "vertical", m: marcas[i], A: atVert, i }; m.parent.add(t); clic.push(t); };
  const matLogo = new THREE.MeshStandardMaterial({ map: atLogo.t, emissiveMap: atLogo.t, emissive: "#ffffff", emissiveIntensity: 0.22, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const matManta = new THREE.MeshStandardMaterial({ map: atVert.t, emissiveMap: atVert.t, emissive: "#ffffff", emissiveIntensity: 0.18, roughness: 0.95 });
  const matTotem = new THREE.MeshBasicMaterial({ map: atVert.t, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  // el logo (1:1) recortado en círculo, para los medallones
  const logoCirculo = (padre, i, r, x, y, z, ry) => {
    const geo = new THREE.CircleGeometry(r, 48), uv = geo.attributes.uv, c = celda(atLogo, i);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (c.x + uv.getX(k) * c.w) / atLogo.tam, 1 - (c.y + (1 - uv.getY(k)) * c.h) / atLogo.tam);
    const m = new THREE.Mesh(geo, matLogo); m.position.set(x, y, z); m.rotation.y = ry; padre.add(m); return m;
  };
  const matOro = new THREE.MeshStandardMaterial({ color: "#d6ad4c", metalness: 0.85, roughness: 0.32 });
  const anuncio = (A, i, w, h, matA, padre, x, y, z, ry = 0) => { const m = new THREE.Mesh(planoAtlas(A, i, w, h), matA); m.position.set(x, y, z); m.rotation.y = ry; m.userData.est = true; padre.add(m); if (A === atVert) tocable(m, i); return m; };
  // pendón de manta colgado de un poste de tzalam con brazo y remate de barro; el poste va del lado de afuera
  function pendon(g, i, x, z, w, yTop, lado) {
    const h = (w * 16) / 9, xp = x + lado * (w / 2 + 0.12), alto = yTop + 0.25;
    caja(0.13, alto, 0.13, C.madera, xp, alto / 2, z, { padre: g, solido: false, muro: false });
    caja(w + 0.3, 0.08, 0.08, C.madera, x + lado * 0.1, yTop + 0.04, z, { padre: g, solido: false, muro: false });
    caja(w + 0.06, 0.05, 0.05, C.madera, x, yTop - h - 0.02, z, { padre: g, solido: false, muro: false });
    const rem = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), mat(C.barro)); rem.position.set(xp, alto + 0.08, z); rem.userData.est = true; g.add(rem);
    anuncio(atVert, i, w, h, matManta, g, x, yTop - h / 2, z + 0.01);
    anuncio(atVert, i, w, h, matManta, g, x, yTop - h / 2, z - 0.01, Math.PI);   // por detrás también se ve (la manta tiene dos caras)
  }

  // mural estilo árbol de la vida de Metepec en el muro de atrás (foto de ChatGPT en docs/meshy/mundo-wc/jardines/), con las
  // orillas que se desvanecen en el chukum; y buganvilia que trepa por las esquinas de atrás (instanciada en armarTrepadoras)
  const texMural = foto("mural"); texMural.wrapS = texMural.wrapT = THREE.ClampToEdgeWrapping;
  const matMural = new THREE.MeshStandardMaterial({ map: texMural, roughness: 0.95, transparent: true, polygonOffset: true, polygonOffsetFactor: -2,
    alphaMap: (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 128; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 256, 128); g.filter = "blur(9px)"; g.fillStyle = "#fff"; g.fillRect(16, 14, 224, 100); return new THREE.CanvasTexture(c); })() });
  // el interior de cada local (nichos, monolito, tragaluz, lámparas y plantas): js/interior.js
  const interior = crearInterior({ scene, sombras, ligero, matMuro, matPisoLocal, matMadera, mat, caja, solidoInv, texMural, C,
    logo: (g, x, y, z, w, i) => anuncio(atLogo, i, w, w, matLogo, g, x, y, z) });
  // ---------- techo de palapa de los locales (reemplazó al de Meshy, que se veía como una orilla de pelo café) ----------
  // Paja (la textura dibujada del muelle) que pasa del rectángulo del local, con 1 m de alero, a un remate redondo; doble fleco
  // colgando en el alero; olla de barro en la punta del normal, y en el Pro la cúpula sale de un tambor. Instanciado por tipo.
  const techos = [];
  function armarTechos() {
    const paja = texPalmaTecho().clone(); paja.repeat.set(1, 1); paja.needsUpdate = true;
    const fleco = (() => {
      const c = document.createElement("canvas"); c.width = 256; c.height = 128; const g = c.getContext("2d");
      const az = ((s0) => () => ((s0 = (s0 * 1664525 + 1013904223) >>> 0) / 4294967296))(5);
      g.fillStyle = "#a9864f"; g.fillRect(0, 0, 256, 34);
      for (let i = 0; i < 900; i++) {
        const x = az() * 256, l = 60 + az() * 66, t = az();
        g.strokeStyle = `rgb(${Math.round(150 + t * 70)},${Math.round(118 + t * 58)},${Math.round(66 + t * 40)})`;
        g.lineWidth = 1.2 + az() * 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (az() - 0.5) * 8, l); g.stroke();
      }
      const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    })();
    const matPaja = new THREE.MeshStandardMaterial({ map: paja, color: "#f2dfbd", roughness: 1, side: THREE.DoubleSide });
    const matFleco = new THREE.MeshStandardMaterial({ map: fleco, color: "#f2dfbd", alphaTest: 0.5, roughness: 1, side: THREE.DoubleSide });
    const borde = (ax, az, f) => { const c = Math.cos(f), sn = Math.sin(f); return [ax * Math.sign(c) * Math.abs(c) ** 0.22, az * Math.sign(sn) * Math.abs(sn) ** 0.22]; };
    const altoEn = (P, k) => P.alto * (1 - (1 - k) ** 1.15);
    const punto = (P, ax, az, k, f) => { const [bx, bz] = borde(ax, az, f); return [bx + (P.rTop * Math.cos(f) - bx) * k, altoEn(P, k), bz + (P.rTop * Math.sin(f) + P.cz - bz) * k]; };
    const malla = (pos, uv, idx) => { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return geo; };
    const N = 60;
    function geoPaja(P, ax, az) {
      const F = 9, pos = [], uv = [], idx = [], v = new Array(N + 1).fill(0); let prev = null;
      for (let i = 0; i <= F; i++) {
        const ring = []; for (let j = 0; j <= N; j++) ring.push(punto(P, ax, az, i / F, (j / N) * Math.PI * 2));
        let u = 0;
        ring.forEach((p, j) => { if (j) u += Math.hypot(p[0] - ring[j - 1][0], p[2] - ring[j - 1][2]); if (prev) v[j] += Math.hypot(p[0] - prev[j][0], p[1] - prev[j][1], p[2] - prev[j][2]); pos.push(...p); uv.push(u / 2.2, v[j] / 1.3); });
        prev = ring;
      }
      for (let i = 0; i < F; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      return malla(pos, uv, idx);
    }
    // fleco: banda que cuelga del anillo k del techo, cae `caida` y se abre `sale` metros
    function geoFleco(P, ax, az, k, caida, sale) {
      const pos = [], uv = [], idx = []; let u = 0, ant = null;
      for (let j = 0; j <= N; j++) {
        const f = (j / N) * Math.PI * 2, p = punto(P, ax + 0.03, az + 0.03, k, f), r = Math.hypot(p[0], p[2] - P.cz * k) || 1;
        if (ant) u += Math.hypot(p[0] - ant[0], p[2] - ant[2]); ant = p;
        pos.push(p[0], p[1] + 0.04, p[2], p[0] + (p[0] / r) * sale, p[1] - caida, p[2] + ((p[2] - P.cz * k) / r) * sale);
        uv.push(u / 0.9, 1, u / 0.9, 0);
      }
      for (let j = 0; j < N; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      return malla(pos, uv, idx);
    }
    const m4 = new THREE.Matrix4();
    ["normal", "pro"].forEach((tipo) => {
      const lista = techos.filter((t) => t.pro === (tipo === "pro")); if (!lista.length) return;
      const P = PALAPA[tipo], { W, D } = TIPOS[tipo], ax = W / 2 + 1, az = D / 2 + 1;
      const piezas = [[geoPaja(P, ax, az), matPaja], [mergeGeometries([geoFleco(P, ax, az, 0, 0.62, 0.14), geoFleco(P, ax, az, 0.1, 0.5, 0.12)]), matFleco]];
      if (tipo === "normal") {   // olla de barro en la punta
        const perfil = [[0, 0], [0.34, 0.04], [0.46, 0.3], [0.34, 0.58], [0.13, 0.66], [0.16, 0.8], [0, 0.82]].map(([x, y]) => new THREE.Vector2(x, y));
        piezas.push([new THREE.LatheGeometry(perfil, 16).translate(0, P.alto - 0.12, P.cz), mat(C.barro)]);
      }
      piezas.forEach(([geo, mt]) => {
        const im = new THREE.InstancedMesh(geo, mt, lista.length);
        lista.forEach((t, k) => { t.g.updateMatrixWorld(); im.setMatrixAt(k, m4.copy(t.g.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, t.y, 0))); });
        im.castShadow = sombras; im.receiveShadow = sombras; im.computeBoundingSphere(); scene.add(im);
      });
    });
  }
  const trepadoras = [];
  function armarTrepadoras() {
    const verdes = [], rosas = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), az = (a, b) => a + Math.random() * (b - a);
    trepadoras.forEach(({ g, x, z, h, lado }) => {
      g.updateMatrixWorld();
      for (let y = 0.3; y < h; y += ligero ? 0.7 : 0.45) {
        const sale = y > h * 0.6 ? (y - h * 0.6) * 1.1 : 0;   // arriba se abre hacia el centro del muro
        for (let k = 0; k < 3; k++) {
          const rosa = Math.random() < (y > 1.2 ? 0.6 : 0.25), t = az(0.26, 0.4);
          m4.compose(v.set(x - lado * az(0, sale + 0.55), y + az(-0.12, 0.12), z - az(0.05, 0.22)), q.setFromEuler(e.set(az(-0.3, 0.3), az(0, 6.28), az(-0.3, 0.3))), s.set(t, t * 0.9, t * 0.6));
          (rosa ? rosas : verdes).push(g.matrixWorld.clone().multiply(m4));
        }
      }
    });
    // racimos de barro pintado: hojas y flores de buganvilia de Metepec (follaje.js)
    const seg = 3;
    [[verdes, { hojas: 4, flores: 0, N: 16 }, 6], [rosas, { hojas: 2, flores: 2, tipoFlor: "buganvilia", N: 10 }, 8]].forEach(([l, o, sem]) => {
      if (l.length) scene.add(mallaBarro(mata({ rx: 0.5, ry: 0.5, rz: 0.4, abajo: -0.7, rFlor: 0.24, seg, semilla: sem, relleno: false, ...o }), { tiempo: tiempoAgua, sombras, mece: 0.02, matrices: l }));
    });
  }

  // ---------- locales ----------
  const modelosLocal = [], plantasLocales = [], cojinesTerr = [], asientos = [];   // asientos: { x, z, y, mira: {x, z}, piso }
  const matSoloSombra = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });   // no se ve; solo proyecta sombra   // los modelos de raíces (cargarLocales) y el jardín a su pie
  // un modelo por tipo, compartido; en compu con dos niveles (cerca y lejos), en celular solo el ligero
  // el modelo de Meshy como una sola malla: centrada en x y z, base en 0 y ancho S (como lo miden las herramientas de Blender)
  const prepararModelo = (gltf, S, det = null) => {
    let malla = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (o.isMesh && !malla) malla = o; });
    const geo = malla.geometry.clone().applyMatrix4(malla.matrixWorld); geo.computeBoundingBox();
    const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()), k = S / (bb.max.x - bb.min.x);
    geo.translate(-c.x, -bb.min.y, -c.z).scale(k, k, k); geo.computeBoundingSphere();
    const mt = malla.material; if (mt.map) mt.map.anisotropy = 8;
    Object.assign(mt, { metalnessMap: null, metalness: 0, roughnessMap: null, roughness: 0.82 }); luzLocal(mt, det);
    return [geo, mt];
  };
  function cargarLocales() {
    const url = (n) => new URL(`../modelos/${ligero ? "cel/" : ""}locales/${n}.glb`, import.meta.url).href;
    const pisos = fetch(new URL("../modelos/locales/local-pro-pisos.json", import.meta.url).href).then((r) => r.json()).then((d) => {
      modelosLocal.filter((l) => l.tipo === "pro").forEach(({ L }) => {
        const T = L.T, zP = LOCAL3D.pro.puerta * LOCAL3D.pro.S + LOCAL3D.pro.dz;
        PISOS_LOCALES.push({ L, d, dz: LOCAL3D.pro.dz, tw: T.W / 2 + 0.35, tz0: -T.D / 2 - 0.35, tz1: zP + 0.6 });
      });
    }).catch((e) => console.warn("Locales: sin pisos", e));
    return Promise.all([pisos, ...["normal", "pro"].map((tipo) => {
      const lista = modelosLocal.filter((l) => l.tipo === tipo); if (!lista.length) return null;
      const M3 = LOCAL3D[tipo], cargas = [cargador.loadAsync(url(`local-${tipo}`))]; if (!ligero) cargas.push(cargador.loadAsync(url(`local-${tipo}-lejos`)));
      return Promise.all(cargas).then(([alta, lejos]) => {
        const A = prepararModelo(alta, M3.S), B = lejos ? prepararModelo(lejos, M3.S) : null;
        lista.forEach(({ L }) => {
          const malla = (P) => { const o = new THREE.Mesh(P[0], P[1]); o.castShadow = sombras; o.receiveShadow = sombras; return o; };
          let o; if (B) {
            // la sombra la hace siempre el ligero (invisible): de cerca no se vuelve a dibujar el detallado en el mapa de sombras
            o = new THREE.LOD(); const cerca = malla(A); cerca.castShadow = false; o.addLevel(cerca, 0); const lejos = malla(B); lejos.castShadow = !sombras; o.addLevel(lejos, 32);
            if (sombras) { const sombra = new THREE.Mesh(B[0], matSoloSombra); sombra.castShadow = true; sombra.receiveShadow = false; sombra.position.set(0, 0, M3.dz); sombra.renderOrder = -1; L.g.add(sombra); }
          } else o = malla(A);
          o.position.set(0, 0, M3.dz); L.g.add(o); L.modelo = o;
        });
      }).catch((e) => console.warn("Locales: sin modelo", tipo, e));
    })]);
  }
  // ---------- galería en cinta (GAL): fachada de cada local y el edificio curvo que los une ----------
  // Fachada (el frente del local, z = D/2, mira al árbol): puerta con marco de teca, dos verticales 9:16 a los lados, la pantalla
  // 16:9 encima con marco de caliza y el logo en un medallón de oro arriba. El muro sube hasta el techo de la galería.
  function fachadaGaleria(L, g, im) {
    L.huella = { x: 5.4, z0: -L.T.D / 2 - 0.9, z1: L.T.D / 2 + 0.3 };   // las rutas no cruzan el edificio (libre)
    const { D, H, P } = L.T, zF = D / 2 + 0.16, cw = 2 * R.frente * Math.sin(GAL.ancho / 2) + 0.2, o = { padre: g, solido: false, muro: false };
    caja(cw, GAL.alto - H, 0.3, matMuro, 0, H - 0.1 + (GAL.alto - H) / 2, D / 2, { padre: g, solido: false, tam: 3 });
    // el marco va 2 cm adentro del hueco (al ras, la teca y el muro se peleaban y se veían rayas)
    [-1, 1].forEach((s) => caja(0.26, 3.16, 0.46, C.madera, s * (P / 2 + 0.11), 1.58, D / 2, { padre: g, muro: false }));
    caja(P + 0.48, 0.22, 0.5, C.madera, 0, 3.07, D / 2, o);   // abajo del marco de la pantalla (3.2) y más al frente: no comparten cara
    const pw = 4.0, ph = (pw * 9) / 16, py = 3.4 + ph / 2;
    caja(pw + 0.4, ph + 0.4, 0.14, matMuro, 0, py, zF, { ...o, tam: 1.6 });
    caja(pw + 0.5, 0.05, 0.18, matOro, 0, py - ph / 2 - 0.22, zF + 0.01, o); caja(pw + 0.5, 0.05, 0.18, matOro, 0, py + ph / 2 + 0.22, zF + 0.01, o);
    caja(pw + 0.08, ph + 0.08, 0.04, C.oscuro, 0, py, zF + 0.08, o);
    L.pantallas.push(pantalla(g, pw, 0, py, zF + 0.11, { L, variante: 3, nombre: "Pantalla de la fachada", nota: L.i * 3 + 1, exterior: true }));
    const vw = 1.15, vh = (vw * 16) / 9, vy = 0.45 + vh / 2;
    [-1, 1].forEach((s) => {
      caja(vw + 0.26, vh + 0.26, 0.12, matMuro, s * 3.3, vy, zF, { ...o, tam: 1.6 });
      caja(vw + 0.32, 0.05, 0.16, matOro, s * 3.3, vy + vh / 2 + 0.15, zF + 0.01, o);
      anuncio(atVert, im, vw, vh, matTotem, g, s * 3.3, vy, zF + 0.075);
    });
    const r = 0.5, my = py + ph / 2 + 0.2 + r;
    const aro = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 10, 40), matOro); aro.position.set(0, my, zF + 0.06); g.add(aro);
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.08, 40), mat("#efe4cf")); disco.rotation.x = Math.PI / 2; disco.position.set(0, my, zF + 0.02); g.add(disco);
    logoCirculo(g, im, r - 0.07, 0, my, zF + 0.075, 0);
  }
  // Pabellón Pro con terraza (10 dic 2026, concepto aprobado por César): abajo el local Pro de siempre con portal de columnas de
  // caliza; arriba una terraza de teca con barandal abierto (desde el paseo se ve su pantalla), pérgola ondulada en dos alas,
  // jardineras y cojines; por el costado que da lejos de la entrada, una escalinata ancha con descanso. ls: lado de la escalinata.
  let geoColT = null;
  function pabellonTerraza(L, g, im, ls) {
    const { D, P } = L.T, yT = TERR.y, dk = TERR.deck, e = TERR.esc, zF = D / 2 + 0.16, o = { padre: g, solido: false, muro: false };
    const w = (lx, lz) => ({ x: L.x + lx * L.cos + lz * L.sin, z: L.z - lx * L.sin + lz * L.cos });
    L.terraza = true; L.lado = ls; TERRAZAS.push(L);
    L.huella = { x: e.x1 + 0.4, z0: dk.z0 - 0.4, z1: e.z0 + 0.4 };
    L.enTerraza = (x, z) => { const p = L.aLocal(x, z); return Math.abs(p.x) < e.x1 && p.z > dk.z0 - 0.2 && p.z < dk.z1 + 0.2; };
    // --- la fachada: marco de teca, pantalla 16:9 bajo el volado, dos verticales 9:16 ---
    [-1, 1].forEach((s) => caja(0.26, 3.16, 0.46, C.madera, s * (P / 2 + 0.11), 1.58, D / 2, { padre: g, muro: false }));
    caja(P + 0.48, 0.22, 0.5, C.madera, 0, 3.07, D / 2, o);
    const pw = 3.3, ph = (pw * 9) / 16, py = 3.36 + ph / 2;
    caja(pw + 0.36, ph + 0.3, 0.14, matMuro, 0, py, zF, { ...o, tam: 1.6 });
    caja(pw + 0.46, 0.05, 0.18, matOro, 0, py - ph / 2 - 0.17, zF + 0.01, o); caja(pw + 0.46, 0.05, 0.18, matOro, 0, py + ph / 2 + 0.17, zF + 0.01, o);
    caja(pw + 0.08, ph + 0.08, 0.04, C.oscuro, 0, py, zF + 0.08, o);
    L.pantallas.push(pantalla(g, pw, 0, py, zF + 0.11, { L, variante: 3, nombre: "Pantalla de la fachada", nota: L.i * 3 + 1, exterior: true }));
    const vw = 1.1, vh = (vw * 16) / 9, vy = 0.45 + vh / 2;
    [-1, 1].forEach((s) => {
      caja(vw + 0.26, vh + 0.26, 0.12, matMuro, s * 3.85, vy, zF, { ...o, tam: 1.6 });
      caja(vw + 0.32, 0.05, 0.16, matOro, s * 3.85, vy + vh / 2 + 0.15, zF + 0.01, o);
      anuncio(atVert, im, vw, vh, matTotem, g, s * 3.85, vy, zF + 0.075);
    });
    // --- atrás: la agenda del Summit en la pared que da al jardín (11 dic 2026, César: "atrás de las casas de 2 pisos") ---
    { const B = new THREE.Group(); B.position.set(0, 0, -D / 2 - 0.02); B.rotation.y = Math.PI; g.add(B);
      marcoAgenda(B, 5.2, 3.3, 0, false); placa("AGENDA DEL SUMMIT", B, 0, 1.25, 0.24, 3.4, { color: "#9a7426", peso: 600, tam: 80 }); }
    // --- la losa de la terraza (encima de la losa del local, que sigue siendo el cielo de adentro), cantos y plafón del volado ---
    const lz = dk.z1 - dk.z0, cz = (dk.z1 + dk.z0) / 2;
    caja(2 * dk.x, 0.3, lz, matMuro, 0, yT - 0.15, cz, { ...o, tam: 3 });
    caja(2 * dk.x - 0.3, 0.03, lz - 0.3, matMadera, 0, yT + 0.005, cz, { ...o, tam: 2.2 });
    // jardinera colgada al frente, por fuera del barandal: helechos que se asoman al paseo (César: lo verde arriba aporta valor)
    const yTf = maceta(g, 2 * dk.x - 0.4, 0.6, 0.5, 0, yT - 0.32, dk.z1 + 0.33);   // tierra hundida, como las jardineras del borde
    for (let x = -dk.x + 0.75; x < dk.x - 0.5; x += 1.15) { const p = w(x, dk.z1 + 0.33); plantasLocales.push({ tipo: "helecho", x: p.x, z: p.z, y: yTf, e: 1.05, ry: Math.random() * 6.28 }); }
    caja(2 * dk.x + 0.08, 0.5, 0.12, matMuro, 0, yT - 0.25, dk.z1 + 0.04, { ...o, tam: 3 }); caja(2 * dk.x + 0.08, 0.5, 0.12, matMuro, 0, yT - 0.25, dk.z0 - 0.04, { ...o, tam: 3 });
    [-1, 1].forEach((s) => caja(0.12, 0.5, lz, matMuro, s * (dk.x + 0.04), yT - 0.25, cz, { ...o, tam: 3 }));
    caja(2 * dk.x + 0.1, 0.04, 0.14, matOro, 0, yT - 0.5, dk.z1 + 0.05, o);
    const zv0 = D / 2 + 0.16, zvc = (dk.z1 + zv0) / 2;
    caja(2 * dk.x - 0.2, 0.04, dk.z1 - zv0, C.madera, 0, yT - 0.32, zvc, o);
    piso(planoTex(2 * dk.x, dk.z1 - D / 2 + 0.6, 2.4), matPisoLocal, 0, (dk.z1 + D / 2 + 0.6) / 2, 0.06, g);
    caja(2 * dk.x, 0.03, 0.08, matOro, 0, 0.075, dk.z1 + 0.6, o);
    { const luz = new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), geo = new THREE.CircleGeometry(0.12, 16).rotateX(Math.PI / 2);
      [-4.2, -1.4, 1.4, 4.2].forEach((x) => { const m = new THREE.Mesh(geo, luz); m.position.set(x, yT - 0.345, zvc); g.add(m); }); }
    // --- columnas de caliza con anillos de oro (las 4 esquinas del portal) ---
    geoColT ||= new THREE.LatheGeometry([[0.42, 0], [0.42, 0.22], [0.3, 0.34], [0.27, 1.2], [0.25, yT - 1.0], [0.3, yT - 0.62], [0.4, yT - 0.5], [0.4, yT - 0.3]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
    const anillo = new THREE.TorusGeometry(0.29, 0.035, 8, 24).rotateX(Math.PI / 2);
    [[-1, dk.z1 - 0.45], [1, dk.z1 - 0.45], [-1, dk.z0 + 0.45], [1, dk.z0 + 0.45]].forEach(([s, z]) => {
      const x = s * 6.0, c = new THREE.Mesh(geoColT, matMuro); c.position.set(x, 0, z); c.castShadow = c.receiveShadow = sombras; c.userData.est = true; c.userData.muro = true; g.add(c);
      [0.36, yT - 0.72].forEach((y) => { const a = new THREE.Mesh(anillo, matOro); a.position.set(x, y, z); a.userData.est = true; g.add(a); });
      solidoInv(g, 0.75, 0.75, x, z);
    });
    // --- barandal abierto: zócalo de caliza, postes de teca y pasamanos de oro ---
    const baranda = (x0, z0, x1, z1) => {
      const ax = Math.abs(x1 - x0), az = Math.abs(z1 - z0), cx = (x0 + x1) / 2, czb = (z0 + z1) / 2;
      caja(Math.max(ax, 0.24), 0.3, Math.max(az, 0.24), matMuro, cx, yT + 0.15, czb, { ...o, tam: 1.6 });
      caja(Math.max(ax, 0.07), 0.07, Math.max(az, 0.07), matOro, cx, yT + 0.98, czb, o);
      const n = Math.max(1, Math.round(Math.max(ax, az) / 1.1));
      for (let k = 0; k <= n; k++) { const t = k / n; caja(0.07, 0.66, 0.07, C.madera, x0 + (x1 - x0) * t, yT + 0.63, z0 + (z1 - z0) * t, o); }
    };
    const xi = dk.x - 0.12;
    baranda(-xi, dk.z1 - 0.12, xi, dk.z1 - 0.12);                     // al frente
    baranda(-ls * xi, dk.z0 + 0.12, -ls * xi, dk.z1 - 0.12);         // el costado sin escalinata
    baranda(ls * xi, e.z1, ls * xi, dk.z1 - 0.12);                   // el costado de la escalinata, hasta el descanso
    baranda(-ls * xi, dk.z0 + 0.12, ls * (e.x1 - 0.12), dk.z0 + 0.12);    // atrás, de orilla a orilla (con el descanso)
    baranda(ls * (e.x1 - 0.12), dk.z0 + 0.12, ls * (e.x1 - 0.12), e.z1);   // el descanso, por fuera
    // --- escalinata: escalones de caliza con huella de teca, muro inclinado con pasamanos de oro y descanso en torre ---
    const n = 32, sube = yT / n, huella = (e.z0 - e.z1) / n, xs = (ls * (e.x0 + e.x1)) / 2, we = e.x1 - e.x0;
    for (let k = 0; k < n; k++) {
      const h = (k + 1) * sube, zc = e.z0 - (k + 0.5) * huella;
      caja(we, h, huella + 0.01, matMuro, xs, h / 2, zc, { ...o, tam: 3 });
      caja(we, 0.03, huella, matMadera, xs, h + 0.015, zc, { ...o, tam: 2.2 });
    }
    caja(e.x1 - dk.x, yT, e.z1 - dk.z0, matMuro, (ls * (dk.x + e.x1)) / 2, yT / 2, (dk.z0 + e.z1) / 2, { ...o, tam: 3 });
    caja(e.x1 - dk.x - 0.1, 0.03, e.z1 - dk.z0 - 0.1, matMadera, (ls * (dk.x + e.x1)) / 2, yT + 0.015, (dk.z0 + e.z1) / 2, o);
    { const sh = new THREE.Shape(); sh.moveTo(-e.z0, 0); sh.lineTo(-e.z0, 0.95); sh.lineTo(-e.z1, yT + 0.95); sh.lineTo(-e.z1, 0); sh.closePath();
      const gw = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false }); gw.rotateY(Math.PI / 2); gw.translate(ls > 0 ? e.x1 : -e.x1 - 0.22, 0, 0);
      const uv = gw.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
      const mw = new THREE.Mesh(gw, matMuro); mw.castShadow = mw.receiveShadow = sombras; mw.userData.est = true; g.add(mw); }
    const barra = (a, b, r, m) => { const v = new THREE.Vector3().subVectors(b, a), c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, v.length(), 8), m);
      c.position.copy(a).addScaledVector(v, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); c.userData.est = true; g.add(c); };
    const xo = ls * (e.x1 + 0.11), xn = ls * (e.x0 + 0.06);
    barra(new THREE.Vector3(xo, 0.98, e.z0), new THREE.Vector3(xo, yT + 0.98, e.z1), 0.05, matOro);
    barra(new THREE.Vector3(xn, 0.95, e.z0), new THREE.Vector3(xn, yT + 0.95, e.z1), 0.035, matOro);
    for (let k = 0; k <= 6; k++) { const t = k / 6, zp = e.z0 + (e.z1 - e.z0) * t, yp = yT * t; caja(0.06, 0.92, 0.06, C.madera, xn, yp + 0.46, zp, o); }
    // --- pantalla de la terraza en un muro de caliza con el logo de cresta, entre las dos alas de la pérgola ---
    const tw = 3.8, th = (tw * 9) / 16, ty = yT + 1.25 + th / 2, zp = dk.z0 + 0.45, top = ty + th / 2 + 0.6;
    caja(tw + 0.6, top - yT, 0.3, matMuro, 0, (yT + top) / 2, zp, { ...o, tam: 1.6 });
    caja(tw + 0.7, 0.05, 0.4, matOro, 0, top + 0.02, zp, o);
    caja(tw + 0.5, 0.05, 0.08, matOro, 0, ty - th / 2 - 0.2, zp + 0.17, o); caja(tw + 0.5, 0.05, 0.08, matOro, 0, ty + th / 2 + 0.2, zp + 0.17, o);
    caja(tw + 0.08, th + 0.08, 0.04, C.oscuro, 0, ty, zp + 0.17, o);
    { const pt = pantalla(g, tw, 0, ty, zp + 0.2, { L, variante: 2, nombre: "Pantalla de la terraza", nota: L.i * 3 + 2, exterior: true }); pt.terraza = true; L.pantallas.push(pt); }
    // (14 dic 2026, César: el logo se veía tapado a la mitad) el medallón completo, apoyado sobre el filete de oro del muro
    { const r = 0.55, yc = top + r + 0.1, aro = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 10, 40), matOro); aro.position.set(0, yc, zp + 0.06); g.add(aro);
      const disco = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 40), mat("#efe4cf")); disco.rotation.x = Math.PI / 2; disco.position.set(0, yc, zp + 0.02); g.add(disco);
      logoCirculo(g, im, r - 0.07, 0, yc, zp + 0.09, 0); }
    // --- pérgola en dos alas: postes y vigas de teca, listones ondulados ---
    const zA = dk.z0 + 0.35, zB2 = 1.0, yP = yT + 4.2, matTeca = typeof C.madera === "string" ? mat(C.madera) : C.madera;   // (antes los postes recibían el color y no se dibujaban: la pérgola flotaba)
    [-1, 1].forEach((s) => {
      [2.75, 6.1].forEach((x) => [zA, zB2].forEach((z) => {
        barra(new THREE.Vector3(s * x, yT + 0.4, z), new THREE.Vector3(s * x, yP + 0.2, z), 0.13, matTeca);
        caja(0.42, 0.4, 0.42, matMuro, s * x, yT + 0.2, z, { ...o, tam: 1.6 });                 // base de caliza
        caja(0.46, 0.04, 0.46, matOro, s * x, yT + 0.42, z, o);
        // ménsulas en diagonal de teca hacia la viga
        barra(new THREE.Vector3(s * x, yP - 0.75, z), new THREE.Vector3(s * (x + (x < 4 ? 0.7 : -0.7)), yP + 0.05, z), 0.06, matTeca);
      }));
      // macetas colgantes de caliza con helechos, de la viga del frente
      [3.5, 4.45, 5.4].forEach((x, k) => {
        const yM = yP - 1.15 - (k % 2) * 0.3, pz = zB2;
        barra(new THREE.Vector3(s * x, yM + 0.3, pz), new THREE.Vector3(s * x, yP, pz), 0.012, matOro);
        const mac = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.17, 0.32, 18), matMuro); mac.position.set(s * x, yM + 0.16, pz); mac.userData.est = true; g.add(mac);
        { const ti = new THREE.Mesh(new THREE.CircleGeometry(0.23, 20).rotateX(-Math.PI / 2), matTierra); ti.position.set(s * x, yM + 0.25, pz); g.add(ti); }
        const p = w(s * x, pz); plantasLocales.push({ tipo: "helecho", x: p.x, z: p.z, y: yM + 0.25, e: 0.75, ry: Math.random() * 6.28 });
      });
      [zA, zB2].forEach((z) => caja(3.65, 0.22, 0.16, C.madera, s * 4.42, yP + 0.11, z, o));
      for (let x = 2.85; x < 6.2; x += 0.3) caja(0.07, 0.12, zB2 - zA + 1.1, C.madera, s * x, yP + 0.3 + 0.16 * Math.sin(x * 2.1), (zA + zB2) / 2, o);
      // jardinera corrida atrás, solo en el ala sin escalinata (en la otra estorbaba la llegada)
      if (s === ls) return;
      const yTa = maceta(g, 3.2, 0.5, 0.6, s * 4.45, yT, dk.z0 + 0.55);
      for (let k = 0; k < 4; k++) { const p = w(s * (3.15 + k * 0.85), dk.z0 + 0.55); plantasLocales.push({ tipo: "calathea", x: p.x, z: p.z, y: yTa, e: 0.85 + (k % 2) * 0.1, ry: Math.random() * 6.28 }); }   // solo calatheas: las frondas del helecho atravesaban el muro de atrás
    });
    // cojines de lino frente a la pantalla
    const lino = ["#efe6d4", "#dccbaa", "#c9a27a", "#e9dcc3"];
    const miraT = w(0, dk.z0 + 0.45);
    [-1.7, 0, 1.7].forEach((x, i) => [0.4, 2.0].forEach((z, j) => { const p = w(x, z); cojinesTerr.push([p.x, yT + 0.1, p.z, L.ry + (i - 1) * 0.15, lino[(i + j * 2) % 4]]); asientos.push({ x: p.x, z: p.z, y: yT, mira: miraT, piso: true }); }));
    // jardín al pie: calatheas y helechos junto a la puerta, pachiras atrás
    [-1, 1].forEach((s) => {
      const xc = s * 4.1, zc = dk.z1 + 0.75;
      maceta(g, 2.6, 0.45, 0.95, xc, 0, zc);
      solidoInv(g, 2.6, 0.95, xc, zc);
      [[s * 3.3, "calathea", 1.2], [s * 4.2, "helecho", 1.25], [s * 5.0, "calathea", 1.1]].forEach(([lx, tipo, ee]) => { const p = w(lx, zc); plantasLocales.push({ tipo, x: p.x, z: p.z, y: 0.37, e: ee, ry: Math.random() * 6.28 }); });
      if (s !== ls) { solidoInv(g, 0.9, 0.9, s * 7.2, dk.z0 - 1.2); const p = w(s * 7.2, dk.z0 - 1.2); plantasLocales.push({ tipo: "pachira", x: p.x, z: p.z, e: 2.6, ry: Math.random() * 6.28 }); }
    });
  }
  // El edificio: dos tramos curvos (3 locales cada uno) a los lados del paso. Muro de atrás y de las puntas de caliza, techo con
  // azotea verde (pasto, matas y pachiras que salen por óculos), plafón de teca ondulado sobre el portal con luces empotradas,
  // columnas orgánicas de caliza entre local y local (al frente y en la orilla del portal), piso de travertino en el portal con
  // filete de oro en el umbral (ahí empieza el local) y jardineras curvas al pie de las columnas.
  function armarGaleria() {
    const { rIn, rOut, alto, paso, ancho } = GAL, rF = R.frente, yS = alto - 0.55;
    const tramos = GAL.centros.flatMap(([centro]) => [[centro - paso - 3 * ancho, centro - paso], [centro + paso, centro + paso + 3 * ancho]]);
    const sector = (r0, r1, a0, a1, n = 40) => {
      const sh = new THREE.Shape();
      for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; i ? sh.lineTo(r1 * Math.cos(a), -r1 * Math.sin(a)) : sh.moveTo(r1 * Math.cos(a), -r1 * Math.sin(a)); }
      for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; sh.lineTo(r0 * Math.cos(a), -r0 * Math.sin(a)); }
      return sh;
    };
    const fija = (geo, m, { muro = false, sombra = true } = {}) => { const o = new THREE.Mesh(geo, m); o.castShadow = sombras && sombra; o.receiveShadow = sombras; o.userData.est = true; o.userData.muro = muro; scene.add(o); return o; };
    // banda curva (muro o canto): cilindro abierto con la textura a escala real
    const banda = (r, y0, h, a0, a1, m, tam = 3) => {
      const geo = new THREE.CylinderGeometry(r, r, h, Math.max(8, Math.round((a1 - a0) * r / 1.2)), 1, true, Math.PI / 2 - a1, a1 - a0), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (a1 - a0) * r) / tam, (uv.getY(i) * h) / tam);
      geo.translate(0, y0 + h / 2, 0); return geo;
    };
    const muroDoble = matMuro.clone(); muroDoble.side = THREE.DoubleSide;
    const teca = matMadera.clone(); teca.side = THREE.DoubleSide; teca.color.set("#e2c6a2");
    const luces = [], columnas = [], verdes = [];
    const perfil = [[0.62, 0], [0.5, 0.35], [0.4, 1.4], [0.36, 3.2], [0.4, 5.2], [0.52, 6.6], [0.7, alto]].map(([r, y]) => new THREE.Vector2(r, y));
    const geoCol = new THREE.LatheGeometry(perfil, 20); { const uv = geoCol.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.9, (uv.getY(i) * alto) / 3); }
    const anilloOro = new THREE.TorusGeometry(0.47, 0.045, 8, 28).rotateX(Math.PI / 2);
    tramos.forEach(([a0, a1]) => {
      const n = Math.round(((a1 - a0) * rF) / 0.45);
      // techo: losa de caliza y canto con filete de oro
      const losa = new THREE.ExtrudeGeometry(sector(rIn, rOut, a0, a1), { depth: 0.55, bevelEnabled: false, curveSegments: 1 });
      uvMundo(losa, 3); losa.rotateX(-Math.PI / 2); losa.translate(0, yS, 0); fija(losa, matMuro);
      // azotea verde (César: el techo verde aporta valor) sin árboles (los que salían del techo no tenían sentido): pasto con matas
      // bajas y una jardinera corrida al frente (murete de caliza, tierra y helechos que se asoman); las pachiras van en el suelo, detrás
      const azotea = new THREE.ShapeGeometry(sector(rIn + 0.4, rOut - 0.4, a0 + 0.004, a1 - 0.004)); uvMundo(azotea, TAM.pasto); azotea.rotateX(-Math.PI / 2); azotea.translate(0, alto + 0.02, 0); fija(azotea, matPasto, { sombra: false });
      fija(banda(rIn + 1.6, alto, 0.42, a0 + 0.004, a1 - 0.004, muroDoble), muroDoble);
      const tierra = new THREE.ShapeGeometry(sector(rIn + 0.05, rIn + 1.6, a0 + 0.004, a1 - 0.004)); uvMundo(tierra, 0.9); tierra.rotateX(-Math.PI / 2); tierra.translate(0, alto + 0.36, 0); fija(tierra, matTierra, { sombra: false });
      fija(banda(rIn - 0.02, yS - 0.05, 1.02, a0, a1, muroDoble), muroDoble);   // el canto sube y es el frente de la jardinera
      [yS + 0.02, alto + 0.38].forEach((y) => fija(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 24; return new THREE.Vector3((rIn - 0.06) * Math.cos(a), y, (rIn - 0.06) * Math.sin(a)); })), 48, 0.045, 6, false), matOro, { sombra: false }));
      // pretil bajo de caliza alrededor de la azotea
      fija(banda(rOut + 0.02, yS, 0.55 + 0.45, a0, a1, muroDoble), muroDoble);
      // muro de atrás (cierra los huecos entre local y local) y las puntas
      fija(banda(rOut, 0, alto, a0, a1, muroDoble), muroDoble, { muro: true });
      [a0, a1].forEach((a) => {
        const l = rOut - rF + 0.3, rc = (rOut + rF - 0.3) / 2, c = caja(0.5, alto, l, matMuro, rc * Math.cos(a), alto / 2, rc * Math.sin(a), { ry: Math.atan2(-Math.cos(a), -Math.sin(a)), tam: 3 });
        c.rotation.y = -a + Math.PI / 2;
      });
      // plafón de teca ondulado sobre el portal (rIn → frente), las ondas corren a lo largo de la curva
      { const nr = 6, pos = [], uvs = [], idx = [];
        for (let i = 0; i <= n; i++) for (let j = 0; j <= nr; j++) {
          const a = a0 + ((a1 - a0) * i) / n, r = rIn + ((rF + 0.1 - rIn) * j) / nr, s = (a - a0) * rF;
          const y = yS - 0.05 - 0.5 * (0.5 + 0.5 * Math.sin((s / 5.2) * Math.PI * 2)) * (1 - j / nr);   // ondas hondas afuera, al ras junto a la fachada
          pos.push(r * Math.cos(a), y, r * Math.sin(a)); uvs.push(s / 2.4, (r - rIn) / 2.4);
          if (i % 3 === 1 && j === 3) luces.push([r * Math.cos(a), y - 0.02, r * Math.sin(a)]);
        }
        for (let i = 0; i < n; i++) for (let j = 0; j < nr; j++) { const k = i * (nr + 1) + j; idx.push(k, k + nr + 1, k + 1, k + 1, k + nr + 1, k + nr + 2); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(idx); geo.computeVertexNormals();
        fija(geo, teca, { sombra: false });
      }
      // piso del portal: travertino, con el filete de oro del umbral en la orilla
      const pp = new THREE.ShapeGeometry(sector(rIn - 0.3, rF + 0.3, a0, a1)); uvMundo(pp, 2.4); pp.rotateX(-Math.PI / 2); pp.translate(0, 0.045, 0); fija(pp, matPisoLocal, { sombra: false });
      fija(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 24; return new THREE.Vector3((rIn - 0.3) * Math.cos(a), 0.05, (rIn - 0.3) * Math.sin(a)); })), 48, 0.04, 6, false), matOro, { sombra: false });
      // columnas: entre local y local, al frente y en la orilla del portal (con jardinera curva al pie, del lado del paseo)
      for (let k = 0; k <= 3; k++) {
        const a = a0 + k * ancho;
        [rF + 0.3, rIn + 0.55].forEach((r) => columnas.push([r * Math.cos(a), r * Math.sin(a)]));
        const rj = rIn - 1.9; jardinera(scene, rj * Math.cos(a), rj * Math.sin(a), 2.6, -a - Math.PI / 2);
      }
      // helechos en la jardinera del frente, matas bajas en el pasto de la azotea y pachiras en el suelo, atrás (se asoman por encima)
      for (let k = 0; k < 6; k++) { const a = a0 + ((k + 0.5) * (a1 - a0)) / 6, r = rIn + 4 + (k % 3) * 2.8; verdes.push({ tipo: k % 2 ? "calathea" : "helecho", x: r * Math.cos(a), y: alto, z: r * Math.sin(a), e: 1.4 + Math.random() * 0.5 }); }
      for (let s = 1.2; s < (a1 - a0) * rIn - 0.8; s += 2.3) { const a = a0 + s / rIn; verdes.push({ tipo: "helecho", x: (rIn + 0.8) * Math.cos(a), y: alto + 0.34, z: (rIn + 0.8) * Math.sin(a), e: 1.5 + Math.random() * 0.4 }); }
      for (let k = 0; k < 4; k++) { const a = a0 + ((k + 0.5) * (a1 - a0)) / 4, r = rOut + 3.2 + (k % 2) * 1.6; verdes.push({ tipo: "pachira", x: r * Math.cos(a), z: r * Math.sin(a), e: 7.4 + Math.random() * 1.4 }); }
    });
    columnas.forEach(([x, z]) => {
      const c = new THREE.Mesh(geoCol, matMuro); c.position.set(x, 0, z); c.castShadow = c.receiveShadow = sombras; c.userData.est = true; c.userData.muro = true; scene.add(c);
      [0.32, alto - 1.3].forEach((y) => { const o = new THREE.Mesh(anilloOro, matOro); o.position.set(x, y, z); o.scale.setScalar(y < 1 ? 1.05 : 1.12); o.userData.est = true; scene.add(o); });
      solidoInv(scene, 0.95, 0.95, x, z);
    });
    // luces empotradas del plafón: discos cálidos (de noche brillan más, con las lámparas)
    const geoLuz = new THREE.CircleGeometry(0.13, 16).rotateX(Math.PI / 2), matLuzP = new THREE.MeshBasicMaterial({ color: "#ffe2a8" });
    const li = new THREE.InstancedMesh(geoLuz, matLuzP, luces.length), m4 = new THREE.Matrix4();
    luces.forEach(([x, y, z], k) => li.setMatrixAt(k, m4.makeTranslation(x, y, z))); scene.add(li);
    plantas(scene, verdes, { sombra: !ligero });
  }
  const pros = marcas.filter((m) => m.pro), normales = marcas.filter((m) => !m.pro && !m.gran);
  lugares().forEach((sl) => {
    const m = sl.gal ? normales.shift() || pros.pop() : sl.tipo === "pro" ? pros.shift() : normales.shift();   // la galería: primero las normales, luego Pro if (!m) return;
    const T = TIPOS[sl.tipo], { W, D, H, P } = T;
    const g = new THREE.Group(); g.position.set(sl.x, 0, sl.z); g.rotation.y = sl.ry; scene.add(g);
    const L = { i: locales.length, m, g, T, pro: sl.tipo === "pro", x: sl.x, z: sl.z, ry: sl.ry, ang: sl.ang, cos: Math.cos(sl.ry), sin: Math.sin(sl.ry), pantallas: [], silencio: false };
    L.arreglo = arreglos[m.id]?.arreglo || m.arreglo; L.modo = arreglos[m.id]?.vitrina || m.vitrina;
    // Raíces de ceiba (modelo de Meshy, concepto B): la caja de la tienda (muros de chukum, piso de travertino, losa y vigas)
    // va adentro del hueco del modelo; el modelo se carga en cargarLocales. Lo de la marca va encima de sus paneles negros.
    const M3 = LOCAL3D[sl.tipo], S = M3.S, zB = (yb) => -yb * S + M3.dz;   // y de Blender (fracción; el frente es -y) → z del local
    piso(planoTex(W, D, 2.4), matPisoLocal, 0, 0, 0.05, g);
    caja(W, H, 0.3, matMuro, 0, H / 2, -D / 2, { padre: g, tam: 3 });
    caja(0.3, H, D, matMuro, -W / 2, H / 2, 0, { padre: g, tam: 3 }); caja(0.3, H, D, matMuro, W / 2, H / 2, 0, { padre: g, tam: 3 });
    fachada(g, T);
    [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => esquina(g, sx * W / 2, sz * D / 2, H, 0.4)));
    caja(W + 0.4, 0.3, D + 0.4, matMuro, 0, H + 0.15, 0, { padre: g, solido: false, muro: false, tam: 3 });   // losa (el cielo de adentro)
    // vigas: no cruzan el tragaluz (normal) ni la cúpula (Pro) que cuelgan al centro
    const nVigas = 4, hueco = L.pro ? [-2.9, 2.9] : [-1.05 + 0.2, 1.05 + 0.2];
    for (let k = 0; k < nVigas; k++) {
      const zv = -D / 2 + ((k + 0.5) * D) / nVigas;
      if (zv + 0.15 > hueco[0] && zv - 0.15 < hueco[1]) continue;
      caja(W - 0.3, 0.32, 0.3, C.madera, 0, H - 0.16, zv, { padre: g, solido: false, muro: false });
    }
    if (!sl.gal && !sl.terr) modelosLocal.push({ L, tipo: sl.tipo });
    // la puerta: pasillo de la caja a la abertura del modelo, con marco de teca y umbral de travertino
    const zP = zB(-M3.puerta), largoP = zP + 0.35 - D / 2, zcP = (zP + 0.35 + D / 2) / 2;
    if (!sl.gal && !sl.terr) {
    // el marco va 2 cm adentro del hueco del muro y del modelo (al ras, las dos caras se peleaban y se veían rayas)
    [-1, 1].forEach((s) => caja(0.3, T.hP + 0.3, largoP + 0.04, C.madera, s * (P / 2 + 0.13), (T.hP + 0.3) / 2, zcP, { padre: g, muro: false }));
    caja(P + 0.9, 0.3, largoP + 0.04, C.madera, 0, T.hP + 0.13, zcP, { padre: g, solido: false, muro: false });
    piso(planoTex(P + 0.6, largoP, 2.4), matPisoLocal, 0, zcP, 0.06, g);
    }
    // bisel delgado: alrededor se ve la luz escondida del nicho (interior.js)
    caja(T.pant + 0.14, (T.pant * 9) / 16 + 0.14, 0.2, C.oscuro, 0, T.pantY, -D / 2 + 0.26, { padre: g, solido: false, muro: false });
    L.pantallas.push(pantalla(g, T.pant, 0, T.pantY, -D / 2 + 0.37, { L, variante: 0, nombre: "Pantalla principal", nota: L.i * 3 }));
    // --- la marca por fuera, sobre los paneles negros del modelo, en medidas estándar ---
    const im = marcas.indexOf(m), zPan = zB(-M3.panel) + 0.05;
    if (sl.gal) fachadaGaleria(L, g, im); else if (sl.terr) pabellonTerraza(L, g, im, sl.lado); else {
    // frente: pantalla 16:9 lo más grande que cabe en el panel, dos verticales 9:16 y el logo en el medallón
    { const [y, w, h] = M3.pant, alto = h * S - 0.1, ancho = Math.min(w * S - 0.1, (alto * 16) / 9);
      L.pantallas.push(pantalla(g, ancho, 0, y * S, zPan, { L, variante: 3, nombre: "Pantalla de la fachada", nota: L.i * 3 + 1, exterior: true })); }
    { const [u, y, w] = M3.vert, a = w * S - 0.06; [-1, 1].forEach((s) => anuncio(atVert, im, a, (a * 16) / 9, matTotem, g, s * u * S, y * S, zPan)); }
    logoCirculo(g, im, M3.med[1] * S, 0, M3.med[0] * S, zB(M3.med[2]) + 0.04, 0);
    // atrás: pantalla 16:9 (en el normal, sobre un tablero de teca que tapa el panel del modelo, con la placa del nombre abajo)
    { const [y, w, h, yb] = M3.atras, zA = zB(yb) - 0.05;
      if (L.pro) {
        const alto = h * S - 0.1, ancho = Math.min(w * S - 0.1, (alto * 16) / 9);
        const pt = pantalla(g, ancho, 0, y * S, zA, { L, variante: 1, nombre: "Pantalla de atrás", nota: L.i * 3 + 2, exterior: true }); pt.mesh.rotation.y = Math.PI; L.pantallas.push(pt);
      } else {
        const tw = w * S + 0.4, th = h * S + 0.4, ancho = tw - 0.5, alto = (ancho * 9) / 16, yTop = (y + h / 2) * S - 0.05;
        caja(tw, th, 0.16, C.madera, 0, y * S, zA - 0.02, { padre: g, solido: false, muro: false });
        const pt = pantalla(g, ancho, 0, yTop - alto / 2, zA - 0.11, { L, variante: 1, nombre: "Pantalla de atrás", nota: L.i * 3 + 2, exterior: true }); pt.mesh.rotation.y = Math.PI; L.pantallas.push(pt);
        placa(`${m.icono}  ${m.nombre}`.trim(), g, 0, (yTop - alto + (y - h / 2) * S - 0.2) / 2, zA - 0.11, Math.min(ancho, 3), { fondo: m.color, color: "#ffffff", tam: 76 }).rotation.y = Math.PI;
      }
    }
    // logo de atrás: en el Pro, al revés del medallón del frente (se ve por la terraza); en el normal, medallón de oro nuevo
    { const [y, r, yb] = M3.medAtras;
      if (!L.pro) {
        const aro = new THREE.Mesh(new THREE.TorusGeometry(r * S, 0.09, 10, 48), matOro); aro.position.set(0, y * S, zB(yb) - 0.06); aro.castShadow = sombras; g.add(aro);
        const disco = new THREE.Mesh(new THREE.CylinderGeometry(r * S, r * S, 0.1, 48), mat("#efe4cf")); disco.rotation.x = Math.PI / 2; disco.position.set(0, y * S, zB(yb) - 0.02); g.add(disco);
        logoCirculo(g, im, r * S - 0.06, 0, y * S, zB(yb) - 0.08, Math.PI);
      } else logoCirculo(g, im, r * S - 0.02, 0, y * S, zB(yb) - 0.04, Math.PI);
    }
    // costados del normal: un vertical 9:16 en cada uno
    if (M3.lados) { const [y, w, , xb] = M3.lados, a = w * S - 0.1; [-1, 1].forEach((s) => anuncio(atVert, im, a, (a * 16) / 9, matTotem, g, s * (xb * S + 0.05), y * S, M3.dz, s * Math.PI / 2)); }
    // choques del modelo (las raíces): a los lados de la puerta, los costados y atrás; en el Pro, las escaleras
    { const fr = zB(-M3.fondo), at = zB(M3.fondo), ax = L.pro ? 6.7 : S * 0.43, x0 = P / 2 + 0.3;
      if (!L.pro) [-1, 1].forEach((s) => {
        solidoInv(g, ax - x0, fr - zP + 0.2 - 0.9, s * (x0 + ax) / 2, (zP - 0.2 + fr - 0.9) / 2);
        solidoInv(g, 1.2, at * -1 + fr - 1.2, s * (ax - 0.6), (fr + at) / 2 - 0.3);
      });
      if (!L.pro) solidoInv(g, 2 * ax, 1.2, 0, at + 0.8);
      L.huella = { x: L.pro ? S / 2 : ax + 0.3, z0: at, z1: fr };
    }
    // jardín al pie de las raíces: calatheas y helechos junto a la puerta, helechos por los lados y pachiras en las esquinas
    { const fr = zB(-M3.fondo), at = zB(M3.fondo), a = (lx, lz, tipo, e) => plantasLocales.push({ tipo, x: sl.x + lx * L.cos + lz * L.sin, z: sl.z - lx * L.sin + lz * L.cos, e, ry: Math.random() * 6.28 });
      [-1, 1].forEach((s) => {
        a(s * (P / 2 + 0.9), fr - 0.4, "calathea", 1.5); a(s * (P / 2 + 2.2), fr - 0.1, "helecho", 1.6);
        if (L.pro) a(s * 7.6, at - 0.4, "pachira", 2.8);
      });
    }
    }
    interior.decorar(L, im);
    L.aMundo = (lx, lz) => ({ x: sl.x + lx * L.cos + lz * L.sin, z: sl.z - lx * L.sin + lz * L.cos });
    L.aLocal = (wx, wz) => { const dx = wx - sl.x, dz = wz - sl.z; return { x: dx * L.cos - dz * L.sin, z: dx * L.sin + dz * L.cos }; };
    L.dentro = (wx, wz) => { const p = L.aLocal(wx, wz); return Math.abs(p.x) < W / 2 - 0.2 && Math.abs(p.z) < D / 2 - 0.2; };
    const zFr = sl.gal ? D / 2 : sl.terr ? TERR.deck.z1 : zB(-M3.fondo);   // el frente por fuera (en la galería, la fachada)
    L.gal = !!sl.gal;
    L.puertaFuera = L.aMundo(0, zFr + (sl.gal ? 2.6 : 1.2)); L.puertaDentro = L.aMundo(0, D / 2 - 1.6);
    L.anteInfo = L.aMundo(P / 2 + 1.2, zFr + 1.4);
    // su portal: lo de enfrente de la puerta también es el local (suena su fachada, cuenta como visita)
    L.enPortal = (wx, wz) => { const p = L.aLocal(wx, wz); return sl.gal ? Math.abs(p.x) < 5.15 && p.z > D / 2 - 0.2 && p.z < D / 2 + 6 && Math.hypot(wx, wz) > GAL.rIn - 0.3 : sl.terr ? Math.abs(p.x) < TERR.deck.x + 0.1 && p.z > D / 2 - 0.2 && p.z < zFr + 4.5 : Math.abs(p.x) < W / 2 + 1.5 && p.z > zFr - 0.6 && p.z < zFr + 4; };   // donde te paras para pedir información
    L.antePantalla = L.aMundo(0, L.pro ? -1.1 : -2.0);   // entre el monolito y la pantalla
    L.ante = (lado) => L.aMundo(lado * (W / 2 - 2.8), 0);
    // su rama (o raíz): sale del puente más cercano de su mitad, se abre y llega a su puerta
    const mitad = Math.sin(sl.ang) < 0 ? -1 : 1;
    const b = PUENTES.filter((a) => Math.sign(Math.sin(a)) === mitad).sort((p, q) => Math.abs(difAng(p, sl.ang)) - Math.abs(difAng(q, sl.ang)))[0];
    const p0 = enAng(R.agua + 1, b), c0 = enAng(46, b), p1 = enAng(sl.gal ? GAL.rIn - 0.3 : Math.hypot(sl.x, sl.z) - zFr - 0.5, sl.ang);
    cinta((t) => ({ x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * c0.x + t * t * p1.x, z: (1 - t) ** 2 * p0.z + 2 * (1 - t) * t * c0.z + t * t * p1.z }), L.pro ? 3.4 : 2.2);
    locales.push(L);
  });
  // los cojines de las terrazas (follaje.js: cojin), un solo dibujo
  if (cojinesTerr.length) {
    const im = new THREE.InstancedMesh(cojinGeo(0.84, 0.17, 0.7), new THREE.MeshStandardMaterial({ roughness: 1 }), cojinesTerr.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
    cojinesTerr.forEach(([x, y, z, ry, col], k) => { im.setMatrixAt(k, m4.compose(v.set(x, y, z), q.setFromEuler(eu.set(0, ry, 0)), uno)); im.setColorAt(k, c.set(col)); });
    im.castShadow = im.receiveShadow = sombras; im.computeBoundingSphere(); scene.add(im);
  }
  // tótems de chukum con pantalla vertical (9:16) en el paseo, entre local y local, mirando al árbol
  {
    const orden = locales.filter((L) => !L.gal).sort((a, b) => a.ang - b.ang), paso = (360 / 22) * RAD, rT = R.frente - 2.2;
    orden.forEach((A, k) => {
      const B = orden[(k + 1) % orden.length], d = difAng(A.ang, B.ang);
      if (d <= 0 || d > paso * 1.2) return;   // no en los huecos de la entrada y del paso norte
      const a = A.ang + d / 2, x = rT * Math.cos(a), z = rT * Math.sin(a), ry = Math.atan2(-Math.cos(a), -Math.sin(a));
      const t = new THREE.Group(); t.position.set(x, 0, z); t.rotation.y = ry; scene.add(t);
      caja(1.3, 0.16, 0.8, matMuro, 0, 0.08, 0, { padre: t, solido: false, muro: false, tam: 1.6 });
      caja(1.0, 3.3, 0.5, matMuro, 0, 1.73, 0, { padre: t, tam: 1.6 });
      caja(1.12, 0.12, 0.6, mat(C.barro), 0, 3.44, 0, { padre: t, solido: false, muro: false });
      caja(0.86, 1.46, 0.04, C.oscuro, 0, 2.0, 0.25, { padre: t, solido: false, muro: false });
      anuncio(atVert, marcas.indexOf((k % 2 ? A : B).m), 0.76, 1.35, matTotem, t, 0, 2.0, 0.275);
    });
  }
  armarGaleria();
  // ---------- grandes pabellones de 3 pisos (GRAN), en código: uno por cuadrante, donde estaban los jardines ----------
  // Por fuera: la pantalla 16:9 del frente del piso 2 con dos verticales 9:16, una en cada costado y otra atrás, y el logo de cresta
  // en la azotea. Adentro, por piso (se arma al acercarte): planta baja y piso 2 con muros de nichos (vitrina, galería o videos) y una
  // pantalla al fondo; en la azotea, su pantalla con cojines. Cada piso suena aparte. El elevador de vidrio sube y baja los 3 pisos.
  const grandes = [], cojinesGran = [];
  const matPozo = new THREE.MeshBasicMaterial({ color: "#ffd98a", transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const geoAro = new THREE.RingGeometry(0.62, 0.8, 48).rotateX(-Math.PI / 2);
  const matVidrio = new THREE.MeshStandardMaterial({ color: "#d6eef2", transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const matTecaG = mat(C.madera);
  const geoColG = new THREE.LatheGeometry([[0.46, 0], [0.46, 0.24], [0.34, 0.38], [0.3, 1.2], [0.28, 4.2], [0.34, 4.62], [0.46, 4.76], [0.46, 5.15]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const anilloG = new THREE.TorusGeometry(0.32, 0.04, 8, 24).rotateX(Math.PI / 2);
  marcas.filter((m) => m.gran).slice(0, JARDINES.length).forEach((m, k) => {
    const J = JARDINES[k], x = J.r * Math.cos(J.a), z = J.r * Math.sin(J.a), ry = Math.atan2(-Math.cos(J.a), -Math.sin(J.a));
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    const cos = Math.cos(ry), sin = Math.sin(ry), im = marcas.indexOf(m);
    const G = { esGran: true, pro: true, i: 20 + k, k, m, g, x, z, ry, ang: J.a, cos, sin, pantallas: [], silencio: false, bloques: [], listo: false, pozos: [] };
    G.aMundo = (lx, lz) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos });
    G.aLocal = (wx, wz) => { const dx = wx - x, dz = wz - z; return { x: dx * cos - dz * sin, z: dx * sin + dz * cos }; };
    G.dentro = (wx, wz) => { const p = G.aLocal(wx, wz), D = GRAN.dentro; return Math.abs(p.x) < D.x && p.z > D.z0 && p.z < D.z1; };
    G.pisoDe = (y) => (y < 3 ? 0 : y < 8.5 ? 1 : 2);
    G.puertaFuera = G.aMundo(0, 14); G.puertaArco = G.aMundo(0, 6.5); G.puertaDentro = G.aMundo(0, 1.5);
    G.anteInfo = G.aMundo(3.2, 13.5); G.antePantalla = G.aMundo(0, 0); G.ante = () => G.aMundo(0, 0);
    const o = { padre: g, solido: false, muro: false }, oS = { padre: g, muro: false }, y1 = GRAN.pisos[1], y2 = GRAN.pisos[2], PB = GRAN.pb, P2 = GRAN.p2;
    const tubo = (a, b, r, mt) => { const v = new THREE.Vector3().subVectors(b, a), c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, v.length(), 8), mt); c.position.copy(a).addScaledVector(v, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); c.userData.est = true; g.add(c); return c; };
    const V = (a, b, c) => new THREE.Vector3(a, b, c);
    // barandal abierto: zócalo de caliza, postes de teca y pasamanos de oro (y: el piso)
    const baranda = (yb, x0, z0, x1, z1) => {
      const ax = Math.abs(x1 - x0), az = Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      caja(Math.max(ax, 0.24), 0.3, Math.max(az, 0.24), matMuro, cx, yb + 0.15, cz, { ...o, tam: 1.6 });
      caja(Math.max(ax, 0.07), 0.07, Math.max(az, 0.07), matOro, cx, yb + 0.98, cz, o);
      const n = Math.max(1, Math.round(Math.max(ax, az) / 1.1));
      for (let q = 0; q <= n; q++) { const t = q / n; caja(0.07, 0.66, 0.07, C.madera, x0 + (x1 - x0) * t, yb + 0.63, z0 + (z1 - z0) * t, o); }
    };
    // escalera de caliza con huella de teca: de (z0, ya) a (z1, yb), centrada en xs, con muro inclinado y pasamanos de oro por fuera (xo)
    const escalera = (xs, we, z0, z1, ya, yb, xo) => {
      const n = Math.round((yb - ya) / 0.18), sube = (yb - ya) / n, hu = (z0 - z1) / n;
      for (let q = 0; q < n; q++) { const h = (q + 1) * sube, zc = z0 - (q + 0.5) * hu; caja(we, h, hu + 0.01, matMuro, xs, ya + h / 2, zc, { ...o, tam: 3 }); caja(we, 0.03, hu, matMadera, xs, ya + h + 0.015, zc, { ...o, tam: 2.2 }); }
      const sh = new THREE.Shape(); sh.moveTo(-z0, ya); sh.lineTo(-z0, ya + 0.95); sh.lineTo(-z1, yb + 0.95); sh.lineTo(-z1, ya); sh.closePath();
      const gw = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false }); gw.rotateY(Math.PI / 2); gw.translate(xo - 0.11, 0, 0);
      const uv = gw.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
      const mw = new THREE.Mesh(gw, matMuro); mw.castShadow = mw.receiveShadow = sombras; mw.userData.est = true; g.add(mw);
      tubo(V(xo, ya + 0.98, z0), V(xo, yb + 0.98, z1), 0.05, matOro);
    };
    // cada piso es una zona aparte (su sonido, su barra): planta baja y piso 2 con muros de nichos a los lados; la azotea con su pantalla
    const T = { W: 12, D: 10, H: 4.3, pared: { largo: 7, alto: 2.8, y0: 0.6 }, videos: 3, cartel: [3, 2], celda: 128 };
    // dónde te paras para ver cada lado (izquierda / derecha) y la pantalla del fondo de cada piso
    const PARADAS = [{ izq: [-3.9, -3.0], der: [6.6, -2.9], pant: [0, -5.3] }, { izq: [-5.2, -0.6], der: [4.6, -0.8], pant: [0, -1.4] }, { izq: [0, -1], der: [0, -1], pant: [0, -1] }];
    G.niveles = [[0, -4.6, "islas", "marcos"], [1, -4.6, "triptico", "islas"], [2, 0, null, null]].map(([n, zc, izq, der]) => {
      const pg = new THREE.Group(); pg.position.set(0, GRAN.pisos[n], zc); g.add(pg);
      const P = PARADAS[n], pI = G.aMundo(...P.izq), pD = G.aMundo(...P.der), pP = G.aMundo(...P.pant);
      return { gran: G, piso: n, m, g: pg, T, pro: false, i: G.i, x, z, modo: m.vitrina, lados: izq ? { izq, der } : null, pantallas: [], piezas: [], listo: false, silencio: false,
        ante: (lado) => (lado > 0 ? pD : lado < 0 ? pI : pP), anteInfo: pP, antePantalla: pP, dentro: (wx, wz) => G.dentro(wx, wz) };
    });

    // ===== planta baja: piso de travertino, muros de caliza atrás y a los lados, portal de columnas al frente =====
    piso(planoTex(2 * PB.x, PB.z1 - PB.z0 + 1.5, 2.4), matPisoLocal, 0, (PB.z0 + PB.z1 + 1.5) / 2, 0.05, g);
    caja(2 * PB.x + 0.3, y1 - 0.35, 0.3, matMuro, 0, (y1 - 0.35) / 2, PB.z0, { padre: g, tam: 3 });
    [-1, 1].forEach((s) => caja(0.3, y1 - 0.35, PB.z1 - PB.z0, matMuro, s * PB.x, (y1 - 0.35) / 2, (PB.z0 + PB.z1) / 2, { padre: g, tam: 3 }));
    [-8.55, -5.3, -1.95, 1.95, 5.3, 8.55].forEach((cx) => {
      const c = new THREE.Mesh(geoColG, matMuro); c.position.set(cx, 0, PB.z1 - 0.2); c.castShadow = c.receiveShadow = sombras; c.userData.est = true; g.add(c);
      [0.4, 4.5].forEach((yy) => { const a = new THREE.Mesh(anilloG, matOro); a.position.set(cx, yy, PB.z1 - 0.2); a.userData.est = true; g.add(a); });
      solidoInv(g, 0.8, 0.8, cx, PB.z1 - 0.2);
    });
    caja(2 * PB.x - 0.4, 0.05, 0.1, matOro, 0, 0.07, PB.z1 + 0.6, o);   // filete de oro en el umbral
    // losa de la planta baja (el balcón del piso 2): caliza con canto y filete de oro, piso de teca encima
    caja(2 * PB.x + 0.4, 0.35, PB.z1 - PB.z0 + 0.4, matMuro, 0, y1 - 0.175, (PB.z0 + PB.z1) / 2, { ...o, tam: 3 });
    caja(2 * PB.x + 0.5, 0.05, 0.12, matOro, 0, y1 - 0.38, PB.z1 + 0.22, o);
    caja(2 * PB.x + 0.2, 0.03, PB.z1 - PB.z0 + 0.2, matMadera, 0, y1 + 0.015, (PB.z0 + PB.z1) / 2, { ...o, tam: 2.2 });
    // ===== piso 2: muros de caliza, el frente con dos puertas, la pantalla grande y dos verticales =====
    const h2 = y2 - y1 - 0.35, zF2 = P2.z1;
    caja(2 * P2.x, h2, 0.3, matMuro, 0, y1 + h2 / 2, P2.z0 + 0.15, { ...o, tam: 3 });
    [-1, 1].forEach((s) => caja(0.3, h2, P2.z1 - P2.z0, matMuro, s * P2.x, y1 + h2 / 2, (P2.z0 + P2.z1) / 2, { ...o, tam: 3 }));
    { const [a, b] = GRAN.puertas, hp = 3.0, f = new THREE.Shape();
      f.moveTo(-P2.x, 0); f.lineTo(-b, 0); f.lineTo(-b, hp); f.lineTo(-a, hp); f.lineTo(-a, 0); f.lineTo(a, 0); f.lineTo(a, hp); f.lineTo(b, hp); f.lineTo(b, 0); f.lineTo(P2.x, 0); f.lineTo(P2.x, h2); f.lineTo(-P2.x, h2); f.closePath();
      const geo = new THREE.ExtrudeGeometry(f, { depth: 0.3, bevelEnabled: false, curveSegments: 1 }); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
      geo.translate(0, y1, zF2 - 0.15); const mw = new THREE.Mesh(geo, matMuro); mw.castShadow = mw.receiveShadow = sombras; mw.userData.est = true; g.add(mw);
      [-1, 1].forEach((s) => { [a, b].forEach((xx) => caja(0.22, hp + 0.1, 0.42, C.madera, s * (xx + (xx === a ? -0.09 : 0.09)), y1 + (hp + 0.1) / 2, zF2, o)); caja(b - a + 0.4, 0.2, 0.44, C.madera, s * (a + b) / 2, y1 + hp + 0.06, zF2, o); }); }
    { const pw = 6.2, ph = (pw * 9) / 16, py = y1 + 0.95 + ph / 2, zf = zF2 + 0.16;
      caja(pw + 0.4, ph + 0.36, 0.14, matMuro, 0, py, zf, { ...o, tam: 1.6 });
      caja(pw + 0.5, 0.05, 0.18, matOro, 0, py - ph / 2 - 0.2, zf + 0.01, o); caja(pw + 0.5, 0.05, 0.18, matOro, 0, py + ph / 2 + 0.2, zf + 0.01, o);
      caja(pw + 0.08, ph + 0.08, 0.04, C.oscuro, 0, py, zf + 0.08, o);
      G.pantallas.push(pantalla(g, pw, 0, py, zf + 0.11, { L: G, variante: 3, nombre: "Pantalla de la fachada", nota: G.i * 3, exterior: true }));
      const vw = 0.95, vh = (vw * 16) / 9, vy = y1 + 0.7 + vh / 2;
      [-1, 1].forEach((s) => { caja(vw + 0.24, vh + 0.24, 0.12, matMuro, s * 6.55, vy, zf, { ...o, tam: 1.6 }); caja(vw + 0.3, 0.05, 0.16, matOro, s * 6.55, vy + vh / 2 + 0.14, zf + 0.01, o); anuncio(atVert, im, vw, vh, matTotem, g, s * 6.55, vy, zf + 0.075); }); }
    caja(2 * P2.x, 0.03, P2.z1 - P2.z0 - 0.3, matPisoLocal, 0, y1 + 0.035, (P2.z0 + P2.z1) / 2, o);   // piso de travertino del salón
    // por fuera: pantalla de atrás y una en cada costado de la planta baja, y medallones con el logo en los costados
    { const pt = pantalla(g, 6.0, 0, 2.9, PB.z0 - 0.17, { L: G, variante: 1, nombre: "Pantalla de atrás", nota: G.i * 3 + 1, exterior: true }); pt.mesh.rotation.y = Math.PI; G.pantallas.push(pt);
      caja(6.5, 3.85, 0.06, matMuro, 0, 2.9, PB.z0 - 0.17, o); caja(6.1, 3.45, 0.04, C.oscuro, 0, 2.9, PB.z0 - 0.2, o); }
    [-1, 1].forEach((s) => {
      const pt = pantalla(g, 4.8, s * (PB.x + 0.2), 2.9, -3.6, { L: G, variante: 2, nombre: "Pantalla del costado", nota: G.i * 3 + 2, exterior: true }); pt.mesh.rotation.y = (s * Math.PI) / 2; G.pantallas.push(pt);
      caja(0.04, 2.85, 5.0, C.oscuro, s * (PB.x + 0.17), 2.9, -3.6, o);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.07, 10, 56), matOro); aro.position.set(s * (PB.x + 0.2), 2.6, 0.6);   // (z 2.2 quedaba medio tapado por la torre del descanso, z 2.0–5.0) aro.rotation.y = (s * Math.PI) / 2; g.add(aro);
      const fondo = new THREE.Mesh(new THREE.CircleGeometry(1.04, 48), mat("#efe4cf")); fondo.position.set(s * (PB.x + 0.17), 2.6, 0.6); fondo.rotation.y = (s * Math.PI) / 2; g.add(fondo);
      logoCirculo(g, im, 1.0, s * (PB.x + 0.19), 2.6, 0.6, (s * Math.PI) / 2);
    });
    // ===== interiores de autor (11 dic 2026, concepto aprobado por César: "es el más caro y el más simple") =====
    // Planta baja «Galería del agua»: espejo de agua redondo con un árbol de luz de alambre de oro que sube al techo, techo de teca con
    // casetones y luz indirecta, pantalla en un muro curvo de caliza con celosías a los lados, la vitrina en islas de caliza (los
    // productos flotan encima con su luz) y la galería en marcos grandes de oro. Piso 2 «Salón de experiencia»: pantalla curva grande,
    // gradas bajas con cojines, candil de capullos en racimo y un tríptico de pantallas en marcos de oro.
    const muroCurvo = (y0, alto, zc, r, ancho) => {   // muro de caliza cóncavo hacia el salón, con filete de oro arriba
      const th = ancho / r, geo = new THREE.CylinderGeometry(r, r, alto, 40, 1, true, Math.PI - th / 2, th); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * ancho) / 3, (uv.getY(i) * alto) / 3);
      const mw = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: matMuro.map, roughness: 0.95, side: THREE.DoubleSide })); mw.position.set(0, y0 + alto / 2, zc + r); mw.receiveShadow = sombras; g.add(mw);
      const pts = []; for (let i = 0; i <= 40; i++) { const a = Math.PI - th / 2 + (th * i) / 40; pts.push(new THREE.Vector3(Math.sin(a) * (r - 0.05), y0 + alto - 0.08, zc + r + Math.cos(a) * (r - 0.05))); }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.04, 6, false), matOro));
    };
    const texCelosia = (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 512; const x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, 256, 512); x.strokeStyle = "#fff"; x.lineWidth = 9;
      for (let j = -1; j < 9; j++) for (let i = -1; i < 5; i++) { const cx = i * 64 + (j % 2 ? 32 : 0), cy = j * 64; x.beginPath(); x.ellipse(cx, cy, 30, 30, 0, 0, Math.PI * 2); x.stroke(); x.beginPath(); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); } x.stroke(); }
      const t = new THREE.CanvasTexture(c); return t; })();
    const matCelosia = new THREE.MeshStandardMaterial({ color: "#efe3cc", roughness: 0.8, alphaMap: texCelosia, alphaTest: 0.5, side: THREE.DoubleSide });
    const matResplandor = new THREE.MeshBasicMaterial({ color: "#ffd9a0" });
    const matMarco = new THREE.MeshStandardMaterial({ color: "#d9b35f", metalness: 0.45, roughness: 0.35, emissive: "#7a5418", emissiveIntensity: 0.55 });   // oro de los marcos: adentro el metal se veía oscuro
    const celosia = (x, y, z, ry, w, h) => {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(w, h), matCelosia); c.position.set(x, y, z); c.rotation.y = ry; g.add(c);
      const l = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.92, h * 0.92), matResplandor); l.position.set(x - Math.sin(ry) * 0.12, y, z - Math.cos(ry) * 0.12); l.rotation.y = ry; g.add(l);
      [-1, 1].forEach((k) => caja(w + 0.16, 0.06, 0.2, matOro, x, y + k * (h / 2 + 0.03), z, { ...o, ry }));
    };
    // --- planta baja: fondo curvo con la pantalla y celosías ---
    muroCurvo(0, y1 - 0.38, -8.7, 11, 15);
    { const pw = 6.4, ph = (pw * 9) / 16, py = 0.85 + ph / 2, zp = -7.95;
      caja(pw + 0.5, ph + 0.5, 0.16, matMuro, 0, py, zp - 0.1, { ...o, tam: 1.6 }); [-1, 1].forEach((k) => caja(pw + 0.6, 0.05, 0.22, matOro, 0, py + k * (ph / 2 + 0.25), zp - 0.08, o));
      caja(pw + 0.06, ph + 0.06, 0.04, C.oscuro, 0, py, zp, o);
      G.niveles[0].pantallas.push(pantalla(g, pw, 0, py, zp + 0.03, { L: G.niveles[0], variante: 0, nombre: "Pantalla de la planta baja", nota: G.i * 3 }));
      solidoInv(g, pw + 0.6, 0.5, 0, zp - 0.1);
      [-1, 1].forEach((s) => celosia(s * 5.1, 2.4, -7.55, -s * 0.47, 2.0, 3.8)); }
    // --- planta baja: techo de teca con casetones y luz indirecta (debajo de la losa del balcón) ---
    { const yt = y1 - 0.37, x0 = -PB.x + 0.15, x1 = PB.x - 0.15, z0 = PB.z0 + 0.15, z1 = PB.z1 - 0.1;
      caja(x1 - x0, 0.03, z1 - z0, matMadera, 0, yt, (z0 + z1) / 2, { ...o, tam: 2.2 });
      for (let xx = x0 + 2.25; xx < x1 - 1; xx += 2.25) { caja(0.18, 0.26, z1 - z0, matMadera, xx, yt - 0.13, (z0 + z1) / 2, { ...o, tam: 2.2 }); [-1, 1].forEach((k) => caja(0.03, 0.03, z1 - z0, matResplandor, xx + k * 0.1, yt - 0.03, (z0 + z1) / 2, o)); }
      for (let zz = z0 + 2.3; zz < z1 - 1; zz += 2.3) { caja(x1 - x0, 0.26, 0.18, matMadera, 0, yt - 0.13, zz, { ...o, tam: 2.2 }); [-1, 1].forEach((k) => caja(x1 - x0, 0.03, 0.03, matResplandor, 0, yt - 0.03, zz + k * 0.1, o)); } }
    // --- planta baja: espejo de agua con el árbol de luz ---
    { const PX = 0, PZ = -1.7, r0 = 2.0, r1 = 2.4, hP = 0.42, yt = y1 - 0.4;
      const borde = new THREE.Mesh(new THREE.LatheGeometry([[r0, 0], [r1, 0], [r1 + 0.05, 0.05], [r1, hP], [r0, hP], [r0, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 64), matMuro); borde.position.set(PX, 0, PZ); borde.castShadow = borde.receiveShadow = sombras; g.add(borde);
      const fil = new THREE.Mesh(new THREE.TorusGeometry((r0 + r1) / 2, 0.035, 6, 64).rotateX(Math.PI / 2), matOro); fil.position.set(PX, hP + 0.01, PZ); g.add(fil);
      const agua = new THREE.Mesh(new THREE.CircleGeometry(r0, 48).rotateX(-Math.PI / 2), aguaViva(new THREE.MeshStandardMaterial({ color: "#7fd6d8", roughness: 0.08, metalness: 0.1 }), 1.4, 1.0)); agua.position.set(PX, hP - 0.08, PZ); g.add(agua);
      { const p = G.aMundo(PX, PZ); solidos.push({ tipo: "disco", cx: p.x, cz: p.z, r: r1 + 0.2, yMax: 3 }); }
      // el árbol: 7 hilos que suben torciéndose desde una peana de oro en el agua, se abren en ramas que corren por el techo y terminan en luces
      const matAlambre = new THREE.MeshStandardMaterial({ color: "#e0b85a", metalness: 0.85, roughness: 0.28, emissive: "#b9822b", emissiveIntensity: 0.25 });
      const partes = [], puntas = [], az = ((s0) => () => ((s0 = (s0 * 1664525 + 1013904223) >>> 0) / 4294967296))(11 + k);
      const peana = new THREE.CylinderGeometry(0.32, 0.42, 0.3, 24).translate(PX, hP - 0.05, PZ); partes.push(peana);
      for (let h = 0; h < 7; h++) {
        const f0 = (h / 7) * Math.PI * 2, tronco = [];
        for (let i = 0; i <= 12; i++) { const t = i / 12, r = 0.08 + 0.12 * Math.sin(t * Math.PI) + t * 0.1, f = f0 + t * 2.4; tronco.push(new THREE.Vector3(PX + Math.cos(f) * r, hP + t * 2.3, PZ + Math.sin(f) * r)); }
        partes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tronco), 36, 0.035, 5, false));
        const ini = tronco[12];
        for (let b = 0; b < 3; b++) {
          const ang = f0 + 2.4 + (b - 1) * 0.55 + (az() - 0.5) * 0.3, largo = 2.6 + az() * 2.2, rama = [ini.clone()];
          for (let i = 1; i <= 8; i++) { const t = i / 8, d = 0.25 + t * largo; rama.push(new THREE.Vector3(PX + Math.cos(ang + Math.sin(t * 3) * 0.15) * d, Math.min(yt - 0.12, hP + 2.3 + Math.sin(t * Math.PI * 0.5) * (yt - hP - 2.5)), PZ + Math.sin(ang + Math.sin(t * 3) * 0.15) * d)); }
          partes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rama), 30, 0.022, 4, false));
          rama.slice(3).forEach((p, i) => { if (i % 2 === 0) puntas.push(p); });
        }
      }
      const arbolLuz = new THREE.Mesh(mergeGeometries(partes.map((q) => { q.deleteAttribute("uv"); return q.index ? q.toNonIndexed() : q; })), matAlambre); arbolLuz.castShadow = sombras; g.add(arbolLuz);
      const gotas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffe6b0" }), puntas.length), m4 = new THREE.Matrix4();
      puntas.forEach((p, i) => gotas.setMatrixAt(i, m4.makeTranslation(p.x, p.y - 0.06, p.z))); g.add(gotas);
      const luzArbol = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ color: "#fff0cc" })); luzArbol.position.set(PX, hP + 2.3, PZ); g.add(luzArbol); }
    // --- planta baja: islas de caliza para la vitrina (los productos flotan encima; se ponen al acercarte) y marcos de oro de la galería ---
    const islaPed = (x, z, w, d, h, ry = 0) => {
      const f = rectRedondo(new THREE.Shape(), -w / 2, -d / 2, w / 2, d / 2, 0.3), geo = new THREE.ExtrudeGeometry(f, { depth: h, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 8 });
      uvMundo(geo, 1.6); geo.rotateX(-Math.PI / 2); const m = new THREE.Mesh(geo, matMuro); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = sombras; return m;
    };
    G.islas = [];
    [-6.3, -3.0, 0.3].forEach((zz) => {
      const m = islaPed(-6.0, zz, 2.9, 0.85, 0.95); g.add(m);
      [-1, 1].forEach((k) => caja(2.6, 0.035, 0.035, matOro, -6.0, 1.0, zz + k * 0.45, o)); caja(2.5, 0.03, 0.04, matResplandor, -6.0, 0.08, zz + 0.47, o);
      solidoInv(g, 3.1, 1.05, -6.0, zz); G.islas.push({ n: 0, x: -6.0, y: 1.02, z: zz, ry: 0, cols: 8, filas: 2 });
    });
    G.marcos = [];
    [-6.2, -2.9, 0.4].forEach((zz) => [1.35, 3.3].forEach((yy) => {
      const w = 2.7, h = 1.6, x = PB.x - 0.17;
      caja(0.1, h + 0.26, w + 0.26, matMarco, x, yy, zz, o); caja(0.06, h + 0.05, w + 0.05, C.oscuro, x - 0.04, yy, zz, o);
      G.marcos.push({ x: x - 0.08, y: yy, z: zz, ry: -Math.PI / 2, w, h });
    }));
    // --- piso 2: fondo curvo con la pantalla curva grande ---
    muroCurvo(y1, h2, -8.7, 11, 15);
    { const pw = 7.6, ph = (pw * 9) / 16, py = y1 + 1.05 + ph / 2, zp = -8.05, Rs = 10;
      caja(pw + 0.06, 0.05, 0.3, matOro, 0, py - ph / 2 - 0.16, zp - 0.12, o); caja(pw + 0.06, 0.05, 0.3, matOro, 0, py + ph / 2 + 0.16, zp - 0.12, o);
      const pt = pantalla(g, pw, 0, py, zp, { L: G.niveles[1], variante: 2, nombre: "Pantalla del salón", nota: G.i * 3 + 1 });
      const geo = new THREE.PlaneGeometry(pw, ph, 32, 1), ps = geo.attributes.position;   // curva: las orillas vienen hacia el salón
      for (let i = 0; i < ps.count; i++) { const th = ps.getX(i) / Rs; ps.setX(i, Rs * Math.sin(th)); ps.setZ(i, Rs * (1 - Math.cos(th))); }
      geo.computeVertexNormals(); pt.mesh.geometry.dispose(); pt.mesh.geometry = geo; G.niveles[1].pantallas.push(pt);
      const geoN = geo.clone(); { const q = geoN.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) * (ph + 0.14) / ph), q.setX(i, q.getX(i) * (pw + 0.14) / pw); }
      const bisel = new THREE.Mesh(geoN, mat(C.oscuro)); bisel.position.set(0, py, zp - 0.03); g.add(bisel);
      G.bloques.push({ x0: -pw / 2 - 0.3, x1: pw / 2 + 0.3, z0: zp - 0.6, z1: zp + 0.9, y0: y1, y1: y1 + 3 }); }
    // --- piso 2: gradas bajas en media luna con cojines, mirando a la pantalla ---
    G.gradas = { cz: -9.6, rs: [4.7, 5.8, 6.9], ancho: 1.1, alto: 0.22, t: 0.92 };
    G.gradas.rs.forEach((r, k) => {
      const t0 = G.gradas.t, ro = r + 0.55, ri = r - 0.55, hT = (k + 1) * G.gradas.alto, sec = new THREE.Shape();
      for (let i = 0; i <= 24; i++) { const t = -t0 + (i / 24) * 2 * t0, p = [ro * Math.sin(t), -(G.gradas.cz + ro * Math.cos(t))]; i ? sec.lineTo(...p) : sec.moveTo(...p); }
      for (let i = 24; i >= 0; i--) { const t = -t0 + (i / 24) * 2 * t0; sec.lineTo(ri * Math.sin(t), -(G.gradas.cz + ri * Math.cos(t))); }
      const geo = new THREE.ExtrudeGeometry(sec, { depth: hT, bevelEnabled: false, curveSegments: 4 }); uvMundo(geo, 1.6); geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, matMuro); m.position.y = y1; m.castShadow = m.receiveShadow = sombras; g.add(m);
      const n = [6, 7, 8][k], mira = G.aMundo(0, -8.05);
      for (let q = 0; q < n; q++) { const t = ((q + 0.5) / n - 0.5) * 2 * t0 * 0.92, lx = r * Math.sin(t), lz = G.gradas.cz + r * Math.cos(t), p = G.aMundo(lx, lz);
        cojinesGran.push([p.x, y1 + hT + 0.08, p.z, ry + Math.PI - t, ["#efe6d4", "#dccbaa", "#c9a27a", "#e9dcc3"][(q + k) % 4]]); asientos.push({ x: p.x, z: p.z, y: y1 + hT, mira, piso: true }); }
    });
    // --- piso 2: candil de capullos en racimo, colgado del techo sobre las gradas ---
    { const cx = 0, cz = -4.6, yt = y2 - 0.37, aroC = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 8, 48).rotateX(Math.PI / 2), matOro); aroC.position.set(cx, yt - 0.05, cz); g.add(aroC);
      for (let q = 0; q < 11; q++) { const a = q * 2.4, r = 0.3 + (q % 4) * 0.4, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h = 0.62 + (q % 3) * 0.12, yb = yt - 1.2 - (q % 5) * 0.32, p = G.aMundo(x, z);
        capullos.poner("colgante", p.x, yb, p.z, h, a); tubo(V(x, yb + h * 1.02, z), V(x, yt, z), 0.008, matOro); } }
    // --- piso 2: marcos de oro del tríptico de videos (muro izquierdo; las pantallas se ponen al acercarte) ---
    G.trip = [];
    [[-4.6, 2.6, 0], [-7.6, 1.8, 0.28], [-1.6, 1.8, -0.28]].forEach(([zz, w, giro]) => {
      const h = (w * 9) / 16, x = -P2.x + 0.3 + Math.abs(giro) * 0.8, yy = y1 + 2.5, ryT = Math.PI / 2 + giro;
      caja(0.1, h + 0.3, w + 0.3, matMarco, x, yy, zz, { ...o, ry: giro }); caja(0.06, h + 0.06, w + 0.06, C.oscuro, x + 0.04, yy, zz, { ...o, ry: giro });
      G.trip.push({ x: x + 0.08 * Math.cos(giro), y: yy, z: zz - 0.08 * Math.sin(giro), ry: ryT, w });
    });
    // --- piso 2: isla de la vitrina (productos 51–100) a la derecha ---
    { const m = islaPed(6.3, -2.0, 4.6, 0.8, 0.95, Math.PI / 2); m.position.y = y1; g.add(m);
      [-1, 1].forEach((k) => caja(0.035, 0.035, 4.3, matOro, 6.3 + k * 0.42, y1 + 1.0, -2.0, o));
      G.bloques.push({ x0: 5.65, x1: 6.95, z0: -4.55, z1: 0.55, y0: y1, y1: y1 + 3 }); G.islas.push({ n: 1, x: 6.3, y: y1 + 1.02, z: -2.0, ry: -Math.PI / 2, cols: 12, filas: 2 }); }
    // ===== barandales del piso 2: al frente del balcón, los pasillos de los costados =====
    baranda(y1, -PB.x + 0.12, PB.z1 - 0.12, PB.x - 0.12, PB.z1 - 0.12);
    baranda(y1, -PB.x + 0.12, PB.z0 + 0.12, -PB.x + 0.12, GRAN.esc.des);
    baranda(y1, -PB.x + 0.12, PB.z0 + 0.12, -P2.x - 0.2, PB.z0 + 0.12);
    // ===== escalinata imperial: dos tramos a los lados del frente, del pasto al balcón, con descanso en torre =====
    const E = GRAN.esc, xsE = (E.x0 + E.x1) / 2;
    [-1, 1].forEach((s) => {
      escalera(s * xsE, E.x1 - E.x0, E.z0, E.z1, 0, y1, s * (E.x1 + 0.11));
      tubo(V(s * (E.x0 + 0.06), 0.95, E.z0), V(s * (E.x0 + 0.06), y1 + 0.95, E.z1), 0.035, matOro);
      for (let q = 0; q <= 6; q++) { const t = q / 6; caja(0.06, 0.92, 0.06, C.madera, s * (E.x0 + 0.06), y1 * t + 0.46, E.z0 + (E.z1 - E.z0) * t, o); }
      caja(E.x1 - PB.x, y1, E.z1 - E.des, matMuro, s * (PB.x + E.x1) / 2, y1 / 2, (E.z1 + E.des) / 2, { ...o, tam: 3 });
      caja(E.x1 - PB.x - 0.1, 0.03, E.z1 - E.des - 0.1, matMadera, s * (PB.x + E.x1) / 2, y1 + 0.015, (E.z1 + E.des) / 2, { ...o, tam: 2.2 });
      baranda(y1, s * (E.x1 - 0.12), E.des + 0.12, s * (E.x1 - 0.12), E.z1);
      baranda(y1, s * (PB.x - 0.1), E.des + 0.12, s * (E.x1 - 0.12), E.des + 0.12);
      if (s > 0) baranda(y1, PB.x - 0.12, GRAN.escA.z0 + 0.1, PB.x - 0.12, E.des);
    });
    // ===== escalera a la azotea: por el pasillo derecho, del balcón a la azotea, con descanso en torre =====
    { const A = GRAN.escA; escalera((A.x0 + A.x1) / 2, A.x1 - A.x0, A.z0, A.z1, y1, y2, A.x1 + 0.11);
      caja(A.x1 - P2.x, y2 - y1, A.z1 - P2.z0, matMuro, (A.x1 + P2.x) / 2, y1 + (y2 - y1) / 2, (A.z1 + P2.z0) / 2, { ...o, tam: 3 }); }
    // ===== azotea verde: losa, pasto, plataforma del elevador, barandales, jardineras, pérgola, pantalla y cojines =====
    caja(2 * P2.x + 0.4, 0.35, P2.z1 - P2.z0 + 0.4, matMuro, 0, y2 - 0.175, (P2.z0 + P2.z1) / 2, { ...o, tam: 3 });
    caja(2 * P2.x + 0.5, 0.05, 0.12, matOro, 0, y2 - 0.38, P2.z1 + 0.22, o);
    piso(planoTex(2 * P2.x, P2.z1 - P2.z0, TAM.pasto), matPasto, 0, (P2.z0 + P2.z1) / 2, y2 + 0.012, g);
    { const T2 = GRAN.plat, cx = (T2.x0 + T2.x1) / 2, cz = (T2.z0 + T2.z1) / 2;
      caja(T2.x1 - T2.x0, 0.35, T2.z1 - T2.z0, matMuro, cx, y2 - 0.175, cz, { ...o, tam: 3 });
      caja(T2.x1 - T2.x0 - 0.1, 0.03, T2.z1 - T2.z0 - 0.1, matMadera, cx, y2 + 0.015, cz, { ...o, tam: 2.2 });
      baranda(y2, T2.x0 + 0.12, T2.z1 - 0.12, T2.x1, T2.z1 - 0.12); baranda(y2, T2.x1, T2.z0 + 0.3, T2.x1, T2.z1 - 0.12);
      baranda(y2, T2.x0 + 0.12, T2.z0 + 0.12, T2.x0 + 0.12, T2.z1 - 0.12); baranda(y2, T2.x0 + 0.12, T2.z0 + 0.12, -P2.x, T2.z0 + 0.12); }
    { const A = GRAN.escA, s0 = GRAN.sal;
      baranda(y2, GRAN.plat.x1, P2.z1 - 0.12, P2.x - 0.12, P2.z1 - 0.12);                       // al frente (de la plataforma a la orilla)
      baranda(y2, -P2.x + 0.12, P2.z0 + 0.12, -P2.x + 0.12, s0.z - s0.ancho / 2);              // costado izquierdo, hasta la saliente
      baranda(y2, -P2.x + 0.12, s0.z + s0.ancho / 2, -P2.x + 0.12, P2.z1 - 0.12);
      baranda(y2, P2.x - 0.12, A.z1 + 0.15, P2.x - 0.12, P2.z1 - 0.12);                        // costado derecho, desde la llegada
      baranda(y2, -P2.x + 0.12, P2.z0 + 0.12, A.x1 - 0.12, P2.z0 + 0.12);                       // atrás, con el descanso
      baranda(y2, A.x1 - 0.12, P2.z0 + 0.12, A.x1 - 0.12, A.z1); }
    G.flores = [];   // las macetas: ahí liban sus colibríes (colibries.js)
    const plantar = (lx, lz, yb, tipo, e) => { const p = G.aMundo(lx, lz); plantasLocales.push({ tipo, x: p.x, z: p.z, y: yb, e, ry: Math.random() * 6.28 }); if (tipo !== "pachira") G.flores.push({ x: p.x, y: yb, z: p.z }); };
    // donde se posan las palomas que llegan de repente: el pasto de la azotea, frente a los cojines
    G.posaderos = []; for (let q = 0; q < 14; q++) { const p = G.aMundo(-2.6 + (q % 7) * 0.85 + (Math.random() - 0.5) * 0.3, q < 7 ? -0.9 + Math.random() * 0.3 : 0.3 + Math.random() * 0.3); G.posaderos.push({ x: p.x, y: GRAN.pisos[2], z: p.z }); }
    const jardineraG = (cx, cz, w, d, yb, tipos) => {   // caliza con filete de oro y la tierra arriba del filete; choca
      const yt = maceta(g, w, 0.5, d, cx, yb, cz);
      const n = Math.max(2, Math.round(Math.max(w, d) / 0.9)), largo = w > d;
      for (let q = 0; q < n; q++) { const t = (q + 0.5) / n - 0.5; plantar(cx + (largo ? t * (w - 0.4) : 0), cz + (largo ? 0 : t * (d - 0.4)), yt, tipos[q % tipos.length], 0.95 + (q % 3) * 0.12); }
      G.bloques.push({ x0: cx - w / 2 - 0.25, x1: cx + w / 2 + 0.25, z0: cz - d / 2 - 0.25, z1: cz + d / 2 + 0.25, y0: yb, y1: yb + 3 });
    };
    // (11 dic 2026, César: la jardinera del costado derecho de la azotea tapaba el paso junto al barandal a la escalera: se quitó)
    jardineraG(-4.6, P2.z0 + 0.75, 3.6, 0.7, y2, ["helecho", "calathea"]); jardineraG(4.6, P2.z0 + 0.75, 3.6, 0.7, y2, ["calathea", "helecho"]);   // atrás
    [-1, 1].forEach((s) => jardineraG(s * 1.75, P2.z1 + 0.55, 2.1, 0.55, y1, ["helecho"]));               // en el balcón, bajo la pantalla (entre las dos puertas)
    // la pantalla de la azotea en un muro de caliza con el logo de cresta
    { const tw = 4.4, th = (tw * 9) / 16, ty = y2 + 1.1 + th / 2, zp = P2.z0 + 1.6, top = ty + th / 2 + 0.55;
      caja(tw + 0.6, top - y2, 0.3, matMuro, 0, (y2 + top) / 2, zp, { ...o, tam: 1.6 }); caja(tw + 0.7, 0.05, 0.4, matOro, 0, top + 0.02, zp, o);
      caja(tw + 0.5, 0.05, 0.08, matOro, 0, ty - th / 2 - 0.2, zp + 0.17, o); caja(tw + 0.5, 0.05, 0.08, matOro, 0, ty + th / 2 + 0.2, zp + 0.17, o);
      caja(tw + 0.08, th + 0.08, 0.04, C.oscuro, 0, ty, zp + 0.17, o);
      // (14 dic 2026, César: lo programado en «Pantalla de la terraza» no salía) es la pantalla de la terraza para la programación
      { const pt = pantalla(g, tw, 0, ty, zp + 0.2, { L: G.niveles[2], variante: 1, nombre: "Pantalla de la terraza", nota: G.i * 3 + 2 }); pt.terraza = true; G.niveles[2].pantallas.push(pt); }
      // (14 dic 2026, César: el logo se veía tapado a la mitad) el medallón completo, apoyado sobre el filete de oro del muro
      const r = 0.7, yc = top + r + 0.12, aro = new THREE.Mesh(new THREE.TorusGeometry(r, 0.08, 10, 40), matOro); aro.position.set(0, yc, zp + 0.06); g.add(aro);
      const disco = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14, 40), mat("#efe4cf")); disco.rotation.x = Math.PI / 2; disco.position.set(0, yc, zp + 0.02); g.add(disco);
      logoCirculo(g, im, r - 0.08, 0, yc, zp + 0.1, 0);
      G.bloques.push({ x0: -tw / 2 - 0.5, x1: tw / 2 + 0.5, z0: zp - 0.45, z1: zp + 0.45, y0: y2, y1: y2 + 3 });
      const mira = G.aMundo(0, zp);
      [-1.8, 0, 1.8].forEach((cx, i) => [-4.4, -2.6].forEach((cz, j) => { const p = G.aMundo(cx, cz); cojinesGran.push([p.x, y2 + 0.1, p.z, ry + (i - 1) * 0.15, ["#efe6d4", "#dccbaa", "#c9a27a", "#e9dcc3"][(i + j * 2) % 4]]); asientos.push({ x: p.x, z: p.z, y: y2, mira, piso: true }); })); }
    // pérgola en dos alas: postes de teca sobre base de caliza, ménsulas, vigas, listones ondulados y macetas colgantes
    { const zA = P2.z0 + 0.6, zB = -3.4, yP = y2 + 4.2;
      [-1, 1].forEach((s) => {
        [3.0, 6.2].forEach((xx) => [zA, zB].forEach((zz) => {
          tubo(V(s * xx, y2 + 0.4, zz), V(s * xx, yP + 0.2, zz), 0.13, matTecaG);
          caja(0.42, 0.4, 0.42, matMuro, s * xx, y2 + 0.2, zz, { ...o, tam: 1.6 }); caja(0.46, 0.04, 0.46, matOro, s * xx, y2 + 0.42, zz, o);
          tubo(V(s * xx, yP - 0.75, zz), V(s * (xx + (xx < 4.6 ? 0.7 : -0.7)), yP + 0.05, zz), 0.06, matTecaG);
          G.bloques.push({ x0: s * xx - 0.35, x1: s * xx + 0.35, z0: zz - 0.35, z1: zz + 0.35, y0: y2, y1: y2 + 3 });
        }));
        [zA, zB].forEach((zz) => caja(3.6, 0.22, 0.16, C.madera, s * 4.6, yP + 0.11, zz, o));
        for (let xx = 3.1; xx < 6.3; xx += 0.3) caja(0.07, 0.12, zB - zA + 1.1, C.madera, s * xx, yP + 0.3 + 0.16 * Math.sin(xx * 2.1), (zA + zB) / 2, o);
        [3.8, 4.6, 5.4].forEach((xx, q) => {
          const yM = yP - 1.15 - (q % 2) * 0.3;
          tubo(V(s * xx, yM + 0.3, zB), V(s * xx, yP, zB), 0.012, matOro);
          const mac = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.17, 0.32, 18), matMuro); mac.position.set(s * xx, yM + 0.16, zB); mac.userData.est = true; g.add(mac);
          { const ti = new THREE.Mesh(new THREE.CircleGeometry(0.23, 20).rotateX(-Math.PI / 2), matTierra); ti.position.set(s * xx, yM + 0.25, zB); g.add(ti); } plantar(s * xx, zB, yM + 0.25, "helecho", 0.75);
        });
      }); }
    // ===== elevador: tubo de vidrio delgado con aros de oro en cada piso, en la esquina del frente izquierda =====
    { const [ex, ez] = GRAN.pozos[0], alto = y2 + 2.6;
      const tuboV = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, alto, 40, 1, true), matVidrio); tuboV.position.set(ex, alto / 2, ez); tuboV.renderOrder = 2; g.add(tuboV);
      [0.05, y1 + 0.05, y2 + 0.05, alto].forEach((yy) => { const a = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.05, 8, 40).rotateX(Math.PI / 2), matOro); a.position.set(ex, yy, ez); g.add(a); });
      [0, 1, 2, 3].forEach((q) => { const a = (q * Math.PI) / 2 + Math.PI / 4; tubo(V(ex + Math.cos(a) * 0.92, 0, ez + Math.sin(a) * 0.92), V(ex + Math.cos(a) * 0.92, alto, ez + Math.sin(a) * 0.92), 0.03, matOro); });
      const tapa = new THREE.Mesh(new THREE.SphereGeometry(0.92, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), matOro); tapa.scale.y = 0.35; tapa.position.set(ex, alto, ez); g.add(tapa);
      GRAN.pozos.forEach(([px, pz], n) => { const aro = new THREE.Mesh(geoAro, matPozo); aro.position.set(px, GRAN.pisos[n] + 0.06, pz); aro.renderOrder = 3; g.add(aro); G.pozos.push({ n, x: px, z: pz, y: GRAN.pisos[n], aro }); });
      const p = G.aMundo(ex, ez); G.entrada = { x: p.x, z: p.z }; }
    // ===== la saliente de la azotea: tablero de teca sin barandal, con filete de oro, un sol de oro en la punta y un tirante =====
    { const s = GRAN.sal, L2 = s.x0 - s.fin, teca = mat("#9a6a3e", { roughness: 0.7 });
      caja(L2, 0.24, s.ancho, matMadera, (s.x0 + s.fin) / 2, s.y1 - 0.1, s.z, { ...o, tam: 2.2 });   // 2 cm arriba de la azotea: al ras se peleaba con su orilla de caliza; teca con su veta (antes un color liso)
      caja(L2, 0.1, s.ancho + 0.1, matMuro, (s.x0 + s.fin) / 2, s.y1 - 0.29, s.z, { ...o, tam: 1.6 });   // canto de caliza abajo
      [-1, 1].forEach((lado) => { const f = new THREE.Mesh(new THREE.BoxGeometry(L2 + 0.1, 0.08, 0.08), matOro); f.position.set((s.x0 + s.fin) / 2, s.y1 + 0.03, s.z + lado * (s.ancho / 2 - 0.04)); g.add(f); });
      { const x = s.fin + 1.1, y = s.y1 + 0.03;   // sol de oro incrustado: aro y 12 rayos
        const aro = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 6, 40).rotateX(Math.PI / 2), matOro); aro.position.set(x, y, s.z); g.add(aro);
        for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, r = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.025, 0.05), matOro); r.position.set(x + Math.cos(a) * 0.66, y, s.z + Math.sin(a) * 0.66); r.rotation.y = -a; g.add(r); } }
      tubo(V(-P2.x - 0.2, y2 - 2.4, s.z), V(s.fin + 0.9, s.y1 - 0.25, s.z), 0.15, teca); }
    // el nombre flotando en la entrada y plantas al pie (en el pasto, con choque)
    { const p = G.aMundo(0, 15.5); letrero(m.nombre, p.x, 4.2, p.z, 6.5); }
    [-1, 1].forEach((s) => { [[13.2, 9.5, "pachira", 3.0], [11.2, -10.4, "pachira", 3.2], [11.4, -1.0, "helecho", 1.9]].forEach(([lx, lz, tipo, e]) => { plantar(s * lx, lz, 0, tipo, e); if (tipo === "pachira") solidoInv(g, 0.9, 0.9, s * lx, lz); }); });
    grandes.push(G); GRANDES_M.push(G);
  });
  if (cojinesGran.length) {
    const imC = new THREE.InstancedMesh(cojinGeo(0.84, 0.17, 0.7), new THREE.MeshStandardMaterial({ roughness: 1 }), cojinesGran.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
    cojinesGran.forEach(([cx, cy, cz, cr, col], k) => { imC.setMatrixAt(k, m4.compose(v.set(cx, cy, cz), q.setFromEuler(eu.set(0, cr, 0)), uno)); imC.setColorAt(k, c.set(col)); });
    imC.castShadow = imC.receiveShadow = sombras; imC.computeBoundingSphere(); scene.add(imC);
  }
  function cargarGrandes() { return null; }   // ya no hay modelo de Meshy: todo es de código

  // raíz principal (entrada) y rama principal (al norte)
  cinta((t) => ({ x: 0, z: R.agua + 1 + t * (R.seto + 8 - R.agua - 1) }), 5.5, 2);
  cinta((t) => ({ x: 0, z: -(R.agua + 1 + t * (R.seto + 8 - R.agua - 1)) }), 4.5, 2);
  const gCintas = new THREE.BufferGeometry(), posC = [];
  for (let k = 0; k < cintas.length; k += 2) posC.push(cintas[k], 0.045, cintas[k + 1]);
  gCintas.setAttribute("position", new THREE.Float32BufferAttribute(posC, 3));
  gCintas.setAttribute("normal", new THREE.Float32BufferAttribute(posC.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  gCintas.setAttribute("uv", new THREE.Float32BufferAttribute(posC.flatMap((v, k) => (k % 3 === 0 ? [v / TAM.sascab, posC[k + 2] / TAM.sascab] : [])), 2));
  // el borde del círculo: jardineras de piedra con buganvilia y lavanda (las mismas de los locales) y un paso entre cada una
  for (let i = 0; i < 72; i++) {
    const a = i * 5 * RAD; if (Math.min(Math.abs(difAng(a, Math.PI / 2)), Math.abs(difAng(a, -Math.PI / 2))) < 4 * RAD) continue;
    const p = enAng(R.seto, a);
    jardinera(scene, p.x, p.z, 4.4, -(a + Math.PI / 2));
  }
  const plantasJardin = [];   // arbustos que rodean cada jardín (se instancian con la uva de mar)
  marcaEvento();
  const palmasAud = []; auditorioDeAutor();
  const { spotG, sp, pantSpot, spotCentro, spotCojines, spotMira, spotNormal } = escenarioChico();
  plantas(scene, plantasLocales);
  const piezasListas = Promise.all([cargarPiezas(), cargarLocales(), cargarGrandes()]); armarJardineras(); armarTrepadoras(); armarTechos(); interior.armar();
  const caminos = new THREE.Mesh(gCintas, matSascab); matSascab.side = THREE.DoubleSide;
  caminos.receiveShadow = sombras; scene.add(caminos);

  // ---------- contenido de cada local (se arma al acercarte y se libera al alejarte: ahorra memoria en el celular) ----------
  const mats = {
    madera: mat(C.madera), vidrio: new THREE.MeshStandardMaterial({ color: "#dff3f5", transparent: true, opacity: 0.14, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }),
    blanco: new THREE.MeshStandardMaterial({ color: "#f4f6f8", roughness: 0.35, metalness: 0.1 }), cian: new THREE.MeshBasicMaterial({ color: "#46d9e6" }),
  };
  const matsFijos = new Set([...Object.values(mats), ...interior.fijos]);

  function paredDe(L, lado) {
    const p = new THREE.Group(); p.position.set(lado * L.T.W / 2, 0, 0); p.rotation.y = -lado * Math.PI / 2;
    L.g.add(p); L.piezas.push(p); return p;
  }
  function liberarObj(o) {
    o.traverse((x) => {
      if (x.isMesh || x.isSprite) {
        const k = clic.indexOf(x); if (k >= 0) clic.splice(k, 1);
        if (x.geometry) x.geometry.dispose();
        if (x.material && !matsFijos.has(x.material) && ![...cacheMat.values()].includes(x.material)) { x.material.map?.dispose(); x.material.dispose(); }
      }
    });
    o.parent?.remove(o);
  }
  // vitrina: los productos en los nichos de medio punto del muro grueso (interior.nichos), parados en repisas de tzalam
  // (14 dic 2026, César: el texto de las fichas se veía borroso) antes cada ficha iba a 128 px: ahora según cuántas son (pocas se
  // ven grandes) y el equipo
  const celdaPara = (n) => (n <= 12 ? (ligero ? 256 : 384) : ligero ? 160 : 256);
  function vitrina(L, lado, lista) {
    const m = L.m, { largo, alto, y0 } = L.T.pared, n = lista.length, p = paredDe(L, lado);
    const a = acomodo(n, L.modo, largo, alto), altoFila = alto / a.filas;
    const { bahias, z: zq } = interior.nichos(L, p, L.T.pared, a.filas);
    const nb = bahias.length, bw = bahias[0].x1 - bahias[0].x0, usadas = Math.min(nb, a.cols), cpb = Math.ceil(a.cols / usadas), ini = Math.floor((nb - usadas) / 2);
    const s = Math.min(a.s, (bw / cpb) * 0.9, altoFila * 0.86);
    const celda = celdaPara(n), colsT = Math.min(10, n), filasT = Math.ceil(n / colsT);
    const cv = document.createElement("canvas"); cv.width = colsT * celda; cv.height = filasT * celda;
    const g = cv.getContext("2d"); lista.forEach((pr, k) => dibujarProducto(g, pr, m, (k % colsT) * celda, Math.floor(k / colsT) * celda, celda));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const pos = [], uv = [], cual = [];
    for (let k = 0; k < a.total; k++) {
      const fila = Math.floor(k / a.cols), col = k % a.cols, enFila = fila === a.filas - 1 ? a.total - fila * a.cols : a.cols;
      // las columnas de la fila se reparten entre las bahías, centradas; cada producto parado en su repisa
      const nbF = Math.ceil(enFila / cpb), bi = Math.floor(col / cpb), enBahia = Math.min(cpb, enFila - bi * cpb), b = bahias[ini + Math.floor((usadas - nbF) / 2) + bi];
      const xc = (b.x0 + b.x1) / 2 + ((col % cpb) - (enBahia - 1) / 2) * (bw / cpb), yc = y0 + alto - (fila + 1) * altoFila + s / 2 + 0.005;
      const q = k % n, u0 = (q % colsT) / colsT, u1 = u0 + 1 / colsT, v1 = 1 - Math.floor(q / colsT) / filasT, v0 = v1 - 1 / filasT, h = s / 2;
      pos.push(xc - h, yc - h, zq, xc + h, yc - h, zq, xc + h, yc + h, zq, xc - h, yc - h, zq, xc + h, yc + h, zq, xc - h, yc + h, zq);
      uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
      cual.push(m.productos.indexOf(lista[q]));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeBoundingSphere();
    const prod = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false }));
    prod.userData = { tipo: "producto", L, cual, lado }; p.add(prod); clic.push(prod);
  }
  function galeria(L, lado) {
    const m = L.m, { largo, alto, y0 } = L.T.pared, [cols, filas] = L.T.cartel, p = paredDe(L, lado);
    // en renta hay pocas fotos: se repiten para no dejar cuadros vacíos (14 dic 2026)
    const items = m.libre && m.galeria.length ? Array.from({ length: cols * filas }, (_, k) => m.galeria[k % m.galeria.length]) : m.galeria.slice(0, cols * filas);
    interior.vano(L, p, L.T.pared);
    const AN = ligero ? 1536 : 2048, cv = document.createElement("canvas"); cv.width = AN; cv.height = Math.round((AN * (alto + 0.4)) / largo);
    const g = cv.getContext("2d"), cw = cv.width / cols, ch = cv.height / filas;
    items.forEach((it, k) => dibujarCartel(g, it, m, (k % cols) * cw, Math.floor(k / cols) * ch, cw, ch));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const marco = new THREE.Mesh(new THREE.BoxGeometry(largo + 0.4, alto + 0.8, 0.12), mats.madera); marco.position.set(0, y0 + alto / 2 + 0.2, 0.12); p.add(marco);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(largo, alto + 0.4), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    pl.position.set(0, y0 + alto / 2 + 0.2, 0.2); p.add(pl);
    pl.userData = { tipo: "galeria", L, cols, filas, items, lado }; clic.push(pl);
  }
  function videos(L, lado) {
    const { largo, alto, y0 } = L.T.pared, n = L.T.videos, p = paredDe(L, lado);
    const ancho = Math.min(largo / n - 0.4, (alto * 16) / 9);
    interior.vano(L, p, L.T.pared);
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * (largo / n), y = y0 + alto / 2 + 0.3;
      const marco = new THREE.Mesh(new THREE.BoxGeometry(ancho + 0.3, (ancho * 9) / 16 + 0.3, 0.12), mats.madera); marco.position.set(x, y, 0.12); p.add(marco);
      L.pantallas.push(pantalla(p, ancho, x, y, 0.2, { L, variante: 1 + (k % 2), nombre: `Video ${k + 2}`, nota: L.i * 3 + 2 + k, enPared: true, lado }));
    }
  }
  // gran pabellón: productos flotando sobre las islas de caliza, galería en marcos de oro y tríptico de videos (G.islas, G.marcos, G.trip)
  function contenidoGran(L, tipo, lado) {
    const G = L.gran, m = L.m, grp = new THREE.Group(); G.g.add(grp); L.piezas.push(grp);
    if (tipo === "islas") {
      let ini = L.piso === 0 ? 0 : SLOTS;
      for (const I of G.islas.filter((q) => q.n === L.piso)) {
        const n = I.cols * I.filas, lista = m.productos.slice(ini, ini + n).length ? m.productos.slice(ini, ini + n) : m.productos.slice(0, n); ini += n;
        if (!lista.length) continue;
        const celda = celdaPara(n), cv = document.createElement("canvas"); cv.width = I.cols * celda; cv.height = I.filas * celda;
        const c2 = cv.getContext("2d"); lista.forEach((pr, k) => dibujarProducto(c2, pr, m, (k % I.cols) * celda, Math.floor(k / I.cols) * celda, celda));
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        const pos = [], uv = [], cual = [], s = 0.32, paso = 0.355;
        lista.forEach((pr, k) => { const c = k % I.cols, f = Math.floor(k / I.cols), xc = (c - (I.cols - 1) / 2) * paso, yc = 0.32 + (I.filas - 1 - f) * 0.42, h = s / 2;
          const u0 = c / I.cols, u1 = u0 + 1 / I.cols, v1 = 1 - f / I.filas, v0 = v1 - 1 / I.filas;
          pos.push(xc - h, yc - h, 0, xc + h, yc - h, 0, xc + h, yc + h, 0, xc - h, yc - h, 0, xc + h, yc + h, 0, xc - h, yc + h, 0); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); cual.push(m.productos.indexOf(pr)); });
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeBoundingSphere();
        const prod = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false })); prod.position.set(I.x, I.y, I.z); prod.rotation.y = I.ry;
        prod.userData = { tipo: "producto", L, cual, lado }; grp.add(prod); clic.push(prod);
        // la luz propia de cada fila: un resplandor suave detrás
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(I.cols * paso + 0.2, I.filas * 0.42 + 0.1), new THREE.MeshBasicMaterial({ map: texBrillo("#ffe2b0"), transparent: true, opacity: 0.55, depthWrite: false }));
        halo.position.set(I.x - Math.sin(I.ry) * 0.06, I.y + 0.32 + ((I.filas - 1) * 0.42) / 2, I.z - Math.cos(I.ry) * 0.06); halo.rotation.y = I.ry; grp.add(halo);
      }
    } else if (tipo === "marcos") {
      G.marcos.forEach((F, k) => { const it = m.galeria[k % Math.max(1, m.galeria.length)]; if (!it) return;
        const AN = ligero ? 768 : 1024, cv = document.createElement("canvas"); cv.width = AN; cv.height = Math.round((AN * F.h) / F.w); dibujarCartel(cv.getContext("2d"), it, m, 0, 0, cv.width, cv.height);
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(F.w, F.h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); pl.position.set(F.x, F.y, F.z); pl.rotation.y = F.ry;
        pl.userData = { tipo: "galeria", L, cols: 1, filas: 1, items: m.galeria, base: k % Math.max(1, m.galeria.length), lado }; grp.add(pl); clic.push(pl); });
    } else if (tipo === "triptico") {
      G.trip.forEach((F, k) => { const pt = pantalla(grp, F.w, F.x, F.y, F.z, { L, variante: 1 + (k % 2), nombre: `Video ${k + 2}`, nota: L.i * 3 + 2 + k, enPared: true, lado }); pt.mesh.rotation.y = F.ry; L.pantallas.push(pt); });
    }
  }
  function construir(L) {
    L.piezas = [];
    if (L.gran) { for (const [lado, tipo] of [[-1, L.lados?.izq], [1, L.lados?.der]]) if (tipo) contenidoGran(L, tipo, lado); L.listo = true; return; }
    const a = L.gran ? L.lados || {} : ARREGLOS[L.arreglo] || ARREGLOS.tienda, todos = L.m.productos;
    for (const [lado, tipo] of [[-1, a.izq], [1, a.der]]) {
      if (tipo === "vitrina") vitrina(L, lado, todos.slice(0, SLOTS));
      else if (tipo === "vitrina2") vitrina(L, lado, todos.length > SLOTS ? todos.slice(SLOTS, SLOTS * 2) : todos);
      else if (tipo === "galeria") galeria(L, lado);
      else if (tipo === "videos") videos(L, lado);
    }
    L.listo = true;
  }
  function liberar(L) {
    L.piezas.forEach(liberarObj); L.piezas = [];
    L.pantallas = L.pantallas.filter((pt) => { if (!pt.enPared) return true; pantallas.splice(pantallas.indexOf(pt), 1); return false; });
    L.listo = false;
  }
  function rearreglar(L, arreglo, modo) { if (L.listo) liberar(L); L.arreglo = arreglo; L.modo = modo; construir(L); }


  // ---------- suelo de la isla (con la orilla que baja al agua), mar, cielo y nubes ----------
  const suelo = [];
  {
    const paso = ligero ? 3 : 2, X0 = -186, N = Math.ceil(372 / paso);
    const pos = new Float32Array((N + 1) * (N + 1) * 3), col = new Float32Array(pos.length), uvs = new Float32Array((N + 1) * (N + 1) * 2), are = new Float32Array((N + 1) * (N + 1)), idx = [];
    const cSeco = new THREE.Color("#ffffff"), cMojada = new THREE.Color("#b49c76"), c = new THREE.Color();
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = X0 + i * paso, z = X0 + j * paso, k = j * (N + 1) + i, y = orilla(x, z);
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      const a = Math.atan2(z, x), r = Math.hypot(x, z), borde = COSTA(a) - PLAYA(a) - 3;
      are[k] = Math.min(1, Math.max(0, (r - borde) / 4));   // 0 pasto, 1 arena
      c.copy(cSeco); if (y < MAR + 0.1) c.lerp(cMojada, Math.min(1, (MAR + 0.1 - y) * 2));
      c.toArray(col, k * 3); uvs[k * 2] = x / TAM.pasto; uvs[k * 2 + 1] = z / TAM.pasto;
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = X0 + (i + 0.5) * paso, z = X0 + (j + 0.5) * paso;
      if (Math.hypot(x, z) > COSTA(Math.atan2(z, x)) + 26 || enHueco(x, z)) continue;
      const k = j * (N + 1) + i;
      idx.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2)); geo.setAttribute("arena", new THREE.BufferAttribute(are, 1));
    geo.setIndex(idx); geo.computeVertexNormals();
    // pasto y arena con foto, mezclados por el atributo "arena"; la arena mojada se oscurece con el color del vértice
    const matSuelo = new THREE.MeshStandardMaterial({ map: matPasto.map, vertexColors: true, roughness: 0.95, envMapIntensity: 0.55 });
    const mapArena = foto("arena");
    matSuelo.onBeforeCompile = (sh) => {
      sh.uniforms.mapArena = { value: mapArena }; sh.uniforms.escalaArena = { value: TAM.pasto / TAM.arena };
      sh.vertexShader = "attribute float arena;\nvarying float vArena;\n" + sh.vertexShader.replace("#include <color_vertex>", "#include <color_vertex>\nvArena = arena;");
      sh.fragmentShader = PASTO_FN + "uniform sampler2D mapArena;\nuniform float escalaArena;\nvarying float vArena;\n" + sh.fragmentShader.replace("#include <map_fragment>",
        "diffuseColor *= mix(" + PASTO_GLSL + ", texture2D(mapArena, vMapUv * escalaArena), smoothstep(0.0, 1.0, vArena));");
    };
    const m = new THREE.Mesh(geo, matSuelo);
    m.receiveShadow = sombras; scene.add(m); suelo.push(m);
  }
  const fondoMar = new THREE.Mesh(new THREE.CircleGeometry(420, 48), new THREE.MeshBasicMaterial({ color: "#3f8fa3" }));
  fondoMar.rotation.x = -Math.PI / 2; fondoMar.position.y = -4.6; scene.add(fondoMar);
  // el mar (11 dic 2026, César: "no hay olas"): malla en anillo de la costa hacia afuera (más densa junto a la orilla), con
  // oleaje suave que sube y baja (casi nada en la orilla, ~30 cm mar adentro) y espuma: una línea donde el agua toca la arena y
  // franjas que llegan a la playa. El atributo `orilla` es la distancia a la costa (negativo, tierra adentro, bajo la arena).
  // El hueco del agua empieza 2.5 m tierra adentro: ahí la arena siempre queda arriba del agua y no se ve el borde.
  function geoMar() {
    const NA = ligero ? 192 : 288, NR = ligero ? 34 : 48, pos = [], dist = [], idx = [];
    for (let i = 0; i <= NA; i++) {
      const t = (i / NA) * Math.PI * 2, c = COSTA(t), r0 = c - 2.5;
      for (let j = 0; j <= NR; j++) { const u = j / NR, r = r0 + (430 - r0) * u * u; pos.push(r * Math.cos(t), 0, r * Math.sin(t)); dist.push(r - c); }
    }
    for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }   // de cara hacia arriba
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("orilla", new THREE.Float32BufferAttribute(dist, 1));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function olasYEspuma(m) {
    const antes = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      antes(sh, r);
      sh.vertexShader = "attribute float orilla;\nvarying float vOr;\nuniform float uT;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vOr = orilla;
        { vec2 wp = (modelMatrix * vec4(transformed, 1.0)).xz;
          float amp = mix(0.03, 0.3, smoothstep(3.0, 40.0, orilla));
          transformed.y += amp * (sin(dot(wp, vec2(0.11, 0.06)) + uT * 0.8) * 0.55 + sin(dot(wp, vec2(-0.05, 0.15)) + uT * 1.15) * 0.3 + sin(dot(wp, vec2(0.21, -0.17)) + uT * 1.7) * 0.15);
          transformed.y += 0.035 * sin(orilla * 1.2 + uT * 1.2) * (1.0 - smoothstep(0.0, 8.0, orilla)); }`);
      sh.fragmentShader = `varying float vOr;
        float hEs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float rEs(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hEs(i), hEs(i + vec2(1, 0)), f.x), mix(hEs(i + vec2(0, 1)), hEs(i + vec2(1, 1)), f.x), f.y); }
        ` + sh.fragmentShader.replace("#include <alphamap_fragment>", `#include <alphamap_fragment>
        { float rr = rEs(vMundo.xz * 0.9) * 0.6 + rEs(vMundo.xz * 2.7 + uT * 0.2) * 0.4;
          float borde = smoothstep(-1.6, -0.6, vOr) * (1.0 - smoothstep(0.2, 1.6 + rr * 1.2, vOr));          // donde el agua toca la arena
          float llega = sin(vOr * 1.25 + uT * 1.2 + rr * 2.0) * 0.5 + 0.5;                                      // franjas que llegan a la orilla
          float franjas = smoothstep(0.72, 0.95, llega) * (1.0 - smoothstep(0.5, 7.0, vOr)) * smoothstep(-0.5, 0.5, vOr) * smoothstep(0.35, 0.7, rr);
          float espuma = clamp(borde * (0.55 + rr * 0.45) + franjas * 0.75, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.99, 1.0), espuma);
          diffuseColor.a = max(diffuseColor.a, espuma * 0.95); }`);
    };
    return m;
  }
  const mar = new THREE.Mesh(geoMar(), olasYEspuma(aguaViva(new THREE.MeshStandardMaterial({ color: "#6cc0cf", transparent: true, opacity: 0.74, depthWrite: false }), 0.45, 1.2)));
  mar.position.y = MAR; mar.renderOrder = 1; mar.frustumCulled = false; scene.add(mar);
  // cielo (11 dic 2026, César: las nubes de bloques se veían chafas): el degradado del momento del día más nubes dibujadas en el
  // sombreador (ruido fractal proyectado en un techo de nubes, más espesas hacia el horizonte, que avanzan despacio con el viento),
  // iluminadas del lado del sol, y el disco del sol con su resplandor, que cruza el cielo con la hora real (ciclo.js pone uSol).
  // La luna, las estrellas y su halo los pone ciclo.js dentro de esta esfera. Sin geometría extra: un dibujo.
  const uCielo = { uT: { value: 0 }, uSol: { value: new THREE.Vector3(0.5, 0.4, 0.3).normalize() }, uSolC: { value: new THREE.Color("#fff3df") }, uNubes: { value: new THREE.Color("#ffffff") }, uNoche: { value: 0 } };
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(350, 48, 24), new THREE.ShaderMaterial({
    uniforms: uCielo, vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; varying vec3 vCol;
      void main() { vDir = position; vCol = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT, uNoche; uniform vec3 uSol, uSolC, uNubes; varying vec3 vDir; varying vec3 vCol;
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < ${ligero ? 4 : 6}; i++) { s += a * ruido(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize(vDir), col = vCol;
        float s = max(dot(d, normalize(uSol)), 0.0), dia = 1.0 - uNoche;
        // sol: disco nítido, corona y un resplandor amplio que calienta el cielo alrededor
        col += uSolC * (smoothstep(0.9993, 0.9997, s) * 2.2 + pow(s, 260.0) * 0.6 + pow(s, 9.0) * 0.18) * dia;
        if (d.y > -0.02) {
          float y = max(d.y, 0.0);
          vec2 p = d.xz / (y + 0.1) * 0.34 + vec2(uT * 0.004, uT * 0.0014);
          float n = fbm(p), n2 = fbm(p * 2.7 + vec2(uT * 0.003, 0.0));
          float v = n * 0.8 + n2 * 0.28;
          float hor = 1.0 - smoothstep(0.0, 0.14, y);                       // mar de nubes en el horizonte
          float cob = smoothstep(0.56 - hor * 0.12, 0.66 - hor * 0.08, v);
          float altura = smoothstep(-0.02, 0.04, d.y) * (1.0 - smoothstep(0.5, 0.95, y) * 0.7);
          // luz: si la nube se adelgaza hacia el sol, ese lado está iluminado; si no, es la panza (más oscura y azulada)
          vec2 ds = normalize(uSol.xz + vec2(1e-4)) * 0.16;
          float v2 = fbm(p + ds) * 0.8 + n2 * 0.28;
          float lit = clamp(0.55 + (v - v2) * 5.0, 0.0, 1.0);
          float grueso = smoothstep(0.62, 0.9, v);
          vec3 panza = uNubes * 0.74 + vec3(0.02, 0.035, 0.07);
          vec3 nube = mix(panza, uNubes * 1.1, lit * (1.0 - grueso * 0.35));
          float hacia = pow(max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-4), normalize(vec3(uSol.x, 0.0, uSol.z) + 1e-4)), 0.0), 3.0);
          nube += uSolC * (hacia * 0.12 + pow(s, 30.0) * 0.8 * (1.0 - smoothstep(0.56, 0.72, v))) * dia;   // orilla dorada cerca del sol
          nube = mix(nube, vCol * 0.85 + uNubes * 0.2, uNoche * 0.35);
          col = mix(col, nube, cob * altura * 0.94);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  cielo.onBeforeRender = () => { uCielo.uT.value = performance.now() / 1000; };
  cielo.geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(cielo.geometry.attributes.position.count * 3), 3));
  const cColor = new THREE.Color();
  // degradado del cielo: horizonte → medio (a 1/4 de altura) → arriba; ciclo.js lo cambia con la hora
  function pintarCielo(hor, medio, alto) {
    const p = cielo.geometry.attributes.position, cc = cielo.geometry.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, p.getY(i) / 350);
      if (t < 0.25) cColor.copy(hor).lerp(medio, t / 0.25); else cColor.copy(medio).lerp(alto, Math.min(1, (t - 0.25) / 0.6));
      cc.setXYZ(i, cColor.r, cColor.g, cColor.b);
    }
    cc.needsUpdate = true;
  }
  pintarCielo(new THREE.Color("#f2e4dc"), new THREE.Color("#ecc7d6"), new THREE.Color("#a9addf"));
  cielo.renderOrder = -1; cielo.frustumCulled = false; scene.add(cielo);
  // (las nubes de bloques del horizonte se quitaron: van en el sombreador del cielo; ciclo.js les da el color)
  const nubes = { material: { color: uCielo.uNubes.value }, uCielo };
  solidos.push({ tipo: "limite", dentro: dentroIsla });
  // camino que sigue el suelo (de la puerta sur a la playa y el muelle)
  function franja(x0, z0, x1, z1, ancho, color) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 1.5), ux = (x1 - x0) / L, uz = (z1 - z0) / L, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
      for (const s of [-1, 1]) { const px = x - uz * s * ancho / 2, pz = z + ux * s * ancho / 2; pos.push(px, orilla(px, pz) + 0.04, pz); uv.push(px / TAM.sascab, pz / TAM.sascab); }
      if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, color === "sascab" ? matSascab : new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide })); m.receiveShadow = sombras; scene.add(m); return m;
  }

  // ---------- auditorio hundido (norte): gradas en media luna, escenario y pantalla gigante ----------
  piso(uvMundo(plano(6, 14), TAM.laja), matLaja, 0, -97, 0.03);
  piso(uvMundo(new THREE.CircleGeometry(AUD.r0, 32, Math.PI, Math.PI), TAM.laja), matLaja, AUD.x, AUD.z, AUD.piso);
  piso(uvMundo(plano(AUD.foso * 2, AUD.z - AUD.fondo), TAM.laja), matLaja, 0, (AUD.z + AUD.fondo) / 2, AUD.piso);
  for (let i = 0; i < (AUD.r1 - AUD.r0) / AUD.huella; i++) {
    const r = AUD.r0 + AUD.huella * i, y = AUD.piso + (i + 1) * AUD.alto;
    piso(uvMundo(new THREE.RingGeometry(r, r + AUD.huella, 48, 1, Math.PI, Math.PI), TAM.laja), matLaja, AUD.x, AUD.z, y + 0.03);   // +3 cm: la de arriba queda al nivel del pasto y se asomaba
    const cont = new THREE.Mesh(new THREE.CylinderGeometry(r, r, AUD.alto, 48, 1, true, -Math.PI / 2, Math.PI), mat("#cdbb9c", { side: THREE.DoubleSide }));
    cont.position.set(AUD.x, y - AUD.alto / 2, AUD.z); cont.userData.est = true; scene.add(cont);
  }
  piso(uvMundo(new THREE.RingGeometry(AUD.r1 - 0.4, AUD.r1 + 2.6, 48, 1, Math.PI, Math.PI), TAM.laja), matLaja, AUD.x, AUD.z, 0.05);
  [-1, 1].forEach((s) => {
    caja(AUD.r1 + 2.6 - AUD.foso, 4.3, 0.6, C.muro, s * (AUD.foso + (AUD.r1 + 2.6 - AUD.foso) / 2), -1.85, AUD.z - 0.3);   // muro de contención (a ras del suelo)
    caja(0.6, 4.3, AUD.z - AUD.fondo, C.muro, s * (AUD.foso + 0.3), -1.85, (AUD.z + AUD.fondo) / 2);
  });
  // pantalla de 32 × 18 m, a la altura que le da la fachada de Meshy parada en el fondo del foso
  const PW = 32, PH = (PW * 9) / 16, PY = AUD.piso + altoPantFachada(PW), PZ = AUD.fondo + 0.5;
  // (marco, remate, torres, tarima y gradas con cojines: auditorioDeAutor)
  const pantAud = pantallaEvento(scene, PW, 0, PY, PZ + 0.15); evento.pantallas.auditorio = pantAud;
  letrero("🎤  Auditorio · eventos en vivo", 7.5, 3.6, -95, 7);

  // ---------- escenario chico (este): la misma fachada de Meshy, tarima, gradas con cojines y palapas ----------
  // La pantalla queda libre: todo el adorno va en el marco y la tarima queda abajo de su borde. +z mira al público.
  // ---------- escenario principal (auditorio): fachada de Meshy (pórtico de caliza), tarima, gradas con
  // cojines, pasillo con luz, velarias y palmas (concepto aprobado en docs/meshy/mundo-wc/auditorio/concepto-1.png).
  // La pantalla (32 × 18 m) no cambia de tamaño y nada la tapa.
  // lámina de agua en media luna (de un ángulo a otro de una elipse; P(rx, rz, a) da el punto en el grupo): agua viva al ras del
  // piso con filete de oro en las dos orillas y capullos flotando. Se puede pisar (es una lámina, no tiene choque).
  function laminaAgua(padre, P, [rxa, rza], [rxb, rzb], a0, a1, nLotos) {
    // 11 dic 2026 (César: el agua chocaba con el piso y le faltaba borde): brocal de caliza de 18 cm alrededor, con filete de oro, y el
    // agua 12 cm arriba del piso (ya no pelea con la laja)
    const N = 48, B = 0.24, H = 0.18, yA = 0.12, a2 = (B * 2) / (rxa + rxb), y0 = P(rxa, rza, a0).y;
    const sector = (r1x, r1z, r2x, r2z, b0, b1, camino) => { for (let i = 0; i <= N; i++) { const p = P(r2x, r2z, b0 + ((b1 - b0) * i) / N); camino[i ? "lineTo" : "moveTo"](p.x, -p.z); } for (let i = N; i >= 0; i--) { const p = P(r1x, r1z, b0 + ((b1 - b0) * i) / N); camino.lineTo(p.x, -p.z); } return camino; };
    const forma = sector(rxa - B, rza - B, rxb + B, rzb + B, a0 - a2, a1 + a2, new THREE.Shape()); forma.holes.push(sector(rxa, rza, rxb, rzb, a0, a1, new THREE.Path()));
    const geoB = new THREE.ExtrudeGeometry(forma, { depth: H, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 2 }); uvMundo(geoB, 1.6); geoB.rotateX(-Math.PI / 2); geoB.translate(0, y0, 0);
    const brocal = new THREE.Mesh(geoB, matMuro); brocal.castShadow = brocal.receiveShadow = sombras; padre.add(brocal);
    const agua = new THREE.Mesh(new THREE.ShapeGeometry(sector(rxa, rza, rxb, rzb, a0, a1, new THREE.Shape())).rotateX(-Math.PI / 2).translate(0, y0 + yA, 0), aguaViva(new THREE.MeshStandardMaterial({ color: "#7fd6d8", roughness: 0.08, metalness: 0.1 }), 1.2, 1.0));
    uvMundo(agua.geometry, 2); agua.receiveShadow = sombras; padre.add(agua);
    [[rxa - B / 2, rza - B / 2], [rxb + B / 2, rzb + B / 2]].forEach(([rx, rz]) => { const pts = []; for (let i = 0; i <= N; i++) pts.push(P(rx, rz, a0 - a2 / 2 + ((a1 - a0 + a2) * i) / N).add(new THREE.Vector3(0, H + 0.035, 0))); padre.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.035, 6, false), matOro)); });
    for (let k = 0; k < nLotos; k++) { const a = a0 + ((a1 - a0) * (k + 0.5)) / nLotos, p = padre.localToWorld(P((rxa + rxb) / 2, (rza + rzb) / 2, a).add(new THREE.Vector3(0, yA, 0))); capullos.poner("flotante", p.x, p.y, p.z, 0.9, a * 3); }
  }
  // ---------- proscenio de autor (11 dic 2026, César: "cambia el diseño de los auditorios a lo que tenemos ahora... más espacios para
  // publicidad, elegante"; en código, ya no la fachada de Meshy). El mismo diseño en los dos escenarios, a escala de su pantalla:
  //  · marco de caliza alrededor de la pantalla con filetes de oro (la pantalla queda remetida) y el nombre del evento en la banda de arriba
  //  · arco de caliza encima con rayos de sol de oro y el medallón del Wellness Business Summit
  //  · dos alas que se abren hacia el público: columnas de caliza con anillos de oro y, entre ellas, verticales 9:16 de patrocinadores
  //    en marco de oro con luz al pie; cornisa y, encima de cada ala, un ático con una pantalla 16:9 de patrocinadores que rota
  // Coordenadas de padre: la pantalla en (0, py, zs) mirando a +z. Devuelve frente, atrás y ancho total.
  // patrocinadores (13 dic 2026, César: Vórtice VR "inclúyelo en las partes que llevan publicidad"): Vórtice VR, las marcas que ya
  // tienen espacio de 2 o 3 pisos y, entre ellas, el anuncio de los espacios en renta (al tocarlo se solicita). Con ?ejemplo, como antes.
  function patroLista() {
    const propias = marcas.filter((m) => m.propio), reales = marcas.filter((m) => !m.libre && !m.propio && (m.gran || m.pro));
    const renta = ["gran", "terraza"].map((t) => marcas.find((m) => m.libre?.tipo === t)).filter(Boolean);
    const l = [...propias, ...reales, ...renta.slice(0, 1), ...propias, ...renta.slice(1)];
    return l.length ? l : marcas.filter((m) => m.gran || m.pro);
  }
  function proscenio(padre, { W, py, zs, yb, ySuelo = 0, nV, vw, ataque = 0.3, k0 = 0 }) {
    const H = (W * 9) / 16, b = Math.max(0.45, 0.065 * W), d = Math.max(0.6, 0.045 * W), ft = Math.max(0.025, W / 640), mI = interior.mats;
    const est = (geo, mt, x, y, z, g = padre, sombra = true) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.castShadow = sombras && sombra; o.receiveShadow = sombras; o.userData.est = true; g.add(o); return o; };
    const uvM = (geo, tam = 1.6) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tam, uv.getY(i) / tam); return geo; };
    const rRect = (forma, x0, y0, x1, y1, r) => { forma.moveTo(x0 + r, y0); forma.lineTo(x1 - r, y0); forma.quadraticCurveTo(x1, y0, x1, y0 + r); forma.lineTo(x1, y1 - r); forma.quadraticCurveTo(x1, y1, x1 - r, y1); forma.lineTo(x0 + r, y1); forma.quadraticCurveTo(x0, y1, x0, y1 - r); forma.lineTo(x0, y0 + r); forma.quadraticCurveTo(x0, y0, x0 + r, y0); return forma; };
    const tubo = (pts, z, r = ft) => est(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, z)), true), Math.max(64, pts.length * 2), r, 6, true), matOro, 0, 0, 0, padre, false);
    const yT = py + H / 2 + b, zF = zs + 0.12;
    // marco con el hueco de la pantalla
    const marco = rRect(new THREE.Shape(), -W / 2 - b, yb, W / 2 + b, yT, b * 0.7);
    marco.holes.push(rRect(new THREE.Path(), -W / 2 - 0.06, py - H / 2 - 0.06, W / 2 + 0.06, py + H / 2 + 0.06, W * 0.012));
    est(uvM(new THREE.ExtrudeGeometry(marco, { depth: d, bevelEnabled: true, bevelThickness: d * 0.06, bevelSize: d * 0.06, bevelSegments: 3, curveSegments: 10 })), matMuro, 0, 0, zF - d);
    tubo(rRect(new THREE.Path(), -W / 2 - b * 0.28, py - H / 2 - b * 0.28, W / 2 + b * 0.28, py + H / 2 + b * 0.28, W * 0.02).getPoints(12), zF + d * 0.07);
    tubo(rRect(new THREE.Path(), -W / 2 - b * 0.82, Math.max(yb + b * 0.3, ySuelo + b * 0.3), W / 2 + b * 0.82, yT - b * 0.18, b * 0.55).getPoints(12), zF + d * 0.07, ft * 0.8);
    est(new THREE.BoxGeometry(W, Math.max(0.03, W / 500), 0.06), mI.tira, 0, py - H / 2 - 0.09, zF + 0.02, padre, false);   // luz bajo la pantalla
    placa("WELLNESS BUSINESS SUMMIT", padre, 0, yT - b * 0.55, zF + d * 0.08, Math.min(W * 0.4, b * 9), { color: "#9a7426", peso: 600, tam: 80 });
    // arco de caliza con rayos de sol de oro y el medallón
    const rx = W / 2 + b * 0.2, ry = W * 0.2, e = b * 0.75, arco = new THREE.Shape();
    arco.absellipse(0, 0, rx, ry, 0, Math.PI, false); arco.lineTo(-rx + e, 0); arco.absellipse(0, 0, rx - e, ry - e, Math.PI, 0, true); arco.lineTo(rx, 0);
    est(uvM(new THREE.ExtrudeGeometry(arco, { depth: d * 0.8, bevelEnabled: true, bevelThickness: d * 0.05, bevelSize: d * 0.05, bevelSegments: 2, curveSegments: 40 })), matMuro, 0, yT - 0.02, zF - d * 0.9);
    const elipse = (a, c) => new THREE.EllipseCurve(0, yT, a, c, 0, Math.PI).getPoints(60);
    [[rx - e * 0.25, ry - e * 0.25], [rx - e * 0.8, ry - e * 0.8]].forEach(([a, c]) => est(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(elipse(a, c).map((p) => new THREE.Vector3(p.x, p.y, zF - d * 0.05))), 80, ft, 6), matOro, 0, 0, 0, padre, false));
    const rm = W * 0.06, cy = yT + rm + b * 0.25, nR = 13, lisa = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < nR; i++) {
      const a = (Math.PI * (i + 0.5)) / nR, ex = Math.cos(a), ey = Math.sin(a), r0 = rm + b * 0.25;
      const rIn = ((rx - e) * (ry - e)) / Math.hypot((ry - e) * ex, (rx - e) * ey), r1 = rIn * 0.94 - (yT - cy) * 0 - (cy - yT) * ey;   // hasta el borde de adentro del arco
      const largo = (i % 2 ? 0.82 : 1) * (r1 - r0); if (largo < 0.1) continue;
      const o = est(lisa, matOro, ex * (r0 + largo / 2), cy + ey * (r0 + largo / 2), zF - d * 0.45, padre, false);
      o.scale.set(largo, W * (i % 2 ? 0.004 : 0.007), d * 0.15); o.rotation.z = a;
    }
    { const disco = est(new THREE.CylinderGeometry(rm, rm, 0.12, 48), new THREE.MeshStandardMaterial({ map: texMedallon(ligero), roughness: 0.7, emissive: "#ffffff", emissiveIntensity: 0.15, emissiveMap: texMedallon(ligero) }), 0, cy, zF + 0.05, padre, false); disco.rotation.x = Math.PI / 2; disco.rotation.y = Math.PI / 2;
      est(new THREE.TorusGeometry(rm, rm * 0.09, 10, 48), matOro, 0, cy, zF + 0.1, padre, false); }
    solidoInv(padre, W + 2 * b, d, 0, zF - d / 2);
    // alas con columnas, verticales de patrocinadores y ático con pantalla que rota
    const lista = patroLista(), m = Math.max(0.35, vw * 0.18), pitch = vw + 2 * m, vh = (vw * 16) / 9, hp = Math.max(0.45, vh * 0.15), yMuro = ySuelo + hp + vh + m;
    const rc = Math.max(0.2, m * 0.55), hc = yMuro - ySuelo, largoAla = nV * pitch + m, grosor = Math.max(0.3, vw * 0.08);
    const geoCol = uvM(new THREE.LatheGeometry([[1.3, 0], [1.3, 0.035], [1.0, 0.06], [0.86, 0.1], [0.8, 0.88], [0.96, 0.92], [1.3, 0.955], [1.3, 1]].map(([r, y]) => new THREE.Vector2(r * rc, y * hc)), 24));
    const anillo = new THREE.TorusGeometry(rc * 0.98, rc * 0.07, 8, 28);
    let anchoTotal = W + 2 * b;
    [-1, 1].forEach((s) => {
      const A = new THREE.Group(); A.position.set(s * (W / 2 + b + 0.05), 0, zF - d * 0.5); A.rotation.y = -s * ataque; padre.add(A);
      const u = (t) => s * t;   // a lo largo del ala, hacia afuera
      est(uvM(new THREE.BoxGeometry(largoAla, hc, grosor)), matMuro, u(largoAla / 2), ySuelo + hc / 2, -grosor / 2 - 0.05, A);   // muro
      est(uvM(new THREE.BoxGeometry(largoAla + 0.3, Math.max(0.16, vw * 0.06), grosor + rc * 2.4)), matMuro, u(largoAla / 2), yMuro + Math.max(0.08, vw * 0.03), rc * 0.4, A);   // cornisa
      est(new THREE.BoxGeometry(largoAla + 0.2, ft * 2, ft * 2), matOro, u(largoAla / 2), yMuro - ft * 2, rc * 1.55, A, false);
      est(uvM(new THREE.BoxGeometry(largoAla, hp * 0.6, rc * 2.2)), matMuro, u(largoAla / 2), ySuelo + hp * 0.3, rc * 0.4, A);   // zócalo
      solidoInv(A, largoAla, grosor + rc * 2.4, u(largoAla / 2), rc * 0.1);
      for (let j = 0; j <= nV; j++) {
        const t = m / 2 + j * pitch;
        est(geoCol, matMuro, u(t), ySuelo, rc * 0.9, A);
        [0.06, 0.92].forEach((f) => { const o = est(anillo, matOro, u(t), ySuelo + hc * f, rc * 0.9, A, false); o.rotation.x = Math.PI / 2; });
      }
      for (let j = 0; j < nV; j++) {
        const t = m / 2 + (j + 0.5) * pitch, yc = ySuelo + hp + vh / 2, im = marcas.indexOf(lista[(k0 + j + (s > 0 ? nV : 0)) % lista.length]);
        anuncio(atVert, im, vw, vh, matTotem, A, u(t), yc, 0.02);
        [[vw + ft * 6, 0, vh / 2 + ft * 2], [vw + ft * 6, 0, -vh / 2 - ft * 2]].forEach(([w, , dy]) => est(new THREE.BoxGeometry(w, ft * 3, ft * 3), matOro, u(t), yc + dy, 0.03, A, false));
        [-1, 1].forEach((v) => est(new THREE.BoxGeometry(ft * 3, vh + ft * 6, ft * 3), matOro, u(t) + v * (vw / 2 + ft * 2), yc, 0.03, A, false));
        est(new THREE.BoxGeometry(vw * 0.9, Math.max(0.02, vw * 0.012), 0.05), mI.tira, u(t), ySuelo + hp - 0.06, 0.06, A, false);
      }
      // ático: pantalla de patrocinadores que rota cada 12 s, en marco de caliza con filete de oro
      const aw = Math.min(largoAla * 0.62, W * 0.4), ah = (aw * 9) / 16, ya = yMuro + Math.max(0.16, vw * 0.06) + ah / 2 + aw * 0.08;
      est(uvM(new THREE.BoxGeometry(aw + aw * 0.12, ah + aw * 0.12, grosor)), matMuro, u(largoAla / 2), ya, -grosor / 2, A);
      const fil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rRect(new THREE.Path(), -aw / 2 - aw * 0.03, -ah / 2 - aw * 0.03, aw / 2 + aw * 0.03, ah / 2 + aw * 0.03, aw * 0.02).getPoints(8).map((p) => new THREE.Vector3(p.x + u(largoAla / 2), p.y + ya, 0.03)), true), 64, ft, 6, true), matOro); A.add(fil);
      const k = (proscenio.n = (proscenio.n || 0) + 1) - 1, patro = { i: 100 + k, silencio: false, patrocinio: true, get m() { return lista[(Math.floor(Date.now() / 12000) + k * 3) % lista.length]; } };
      pantalla(A, aw, u(largoAla / 2), ya, 0.02, { L: patro, variante: k % 2 ? 1 : 3, nombre: "Pantalla de patrocinadores", nota: 100 + k, exterior: true });
      anchoTotal = Math.max(anchoTotal, 2 * (W / 2 + b + largoAla * Math.cos(ataque)));
    });
    return { frente: zF + d * 0.1, atras: zF - d, ancho: anchoTotal, yMuro, b };
  }
  function auditorioDeAutor() {
    const mI = interior.mats, pw = 32, ph = (pw * 9) / 16, py = AUD.piso + altoPantFachada(pw), pz = AUD.fondo + 0.5;
    const est = (geo, mt, x, y, z, { sombra = true, padre = scene } = {}) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.castShadow = sombras && sombra; o.receiveShadow = sombras; o.userData.est = true; padre.add(o); return o; };
    const escalaUV = (geo, tam) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tam, uv.getY(i) / tam); return geo; };
    // fachada de Meshy: pórtico ondulado de caliza con celosías orgánicas; pisa el fondo del foso
    const fach = proscenio(scene, { W: pw, py, zs: pz + 0.15, yb: AUD.piso, ySuelo: 0, nV: 3, vw: 4.4, ataque: 0.32, k0: 0 }), FZ = fach.atras;
    // tarima de tzalam en media luna con dos escalones; tiras de luz bajo cada orilla
    const SZ = fach.frente + 1.2, srx = AUD.foso, srz = AUD.z - SZ;
    const media = (rx, rz) => { const f = new THREE.Shape(); f.moveTo(-rx, -SZ); f.lineTo(rx, -SZ); f.absellipse(0, -SZ, rx, rz, 0, Math.PI, true); return f; };
    const losa = (forma, alto, y, mt) => { const g = escalaUV(new THREE.ExtrudeGeometry(forma, { depth: alto, bevelEnabled: false, curveSegments: 40 }), 1.6); g.rotateX(-Math.PI / 2); return est(g, mt, 0, y, 0); };
    const tiraLuz = (rx, rz, y) => { const c = new THREE.EllipseCurve(0, 0, rx, rz, Math.PI, 2 * Math.PI, false), p3 = c.getPoints(60).map((p) => new THREE.Vector3(p.x, y, SZ - p.y)); est(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p3), 90, 0.05, 5), mI.tira, 0, 0, 0, { sombra: false }); };
    losa(media(srx - 0.2, srz - 0.2), 0.34, AUD.piso, matMuro);
    losa(media(srx - 0.9, srz - 1.1), 0.33, AUD.piso + 0.34, matMuro);
    losa(media(srx - 1.6, srz - 2.0), 0.36, AUD.piso + 0.64, [matMadera, matMadera]);
    tiraLuz(srx - 0.35, srz - 0.35, AUD.piso + 0.31); tiraLuz(srx - 1.05, srz - 1.25, AUD.piso + 0.64);
    [[2 * srx, 2.6, 1.3], [2 * srx - 2, 3, 4.1], [2 * srx - 7, 2.6, 6.9], [8, 1.2, srz - 0.6]].forEach(([w, d, dz]) => solidoInv(scene, w, d, 0, SZ + dz));
    // gradas: cojines de lino (asiento y respaldo) instanciados, pasillo central con luz bajo cada grada, jardineras y faroles
    const LINO = ["#ad624b", "#b86a7c", "#9a88ab", "#ece2d2", "#c99c6c", "#dccaae"], asientos = [], respaldos = [];
    const paso = ligero ? 1.6 : 1.3, nF = Math.round((AUD.r1 - AUD.r0) / AUD.huella);
    for (let i = 0; i < nF; i++) {
      const rA = AUD.r0 + AUD.huella * i, yT = AUD.piso + (i + 1) * AUD.alto, rs = rA + 1.3, rr = rA + AUD.huella - 0.22;
      const n = Math.floor((0.92 * Math.PI * rs) / paso);
      for (let k = 0; k <= n; k++) {
        const t = 0.04 * Math.PI + (k / n) * 0.92 * Math.PI, x = Math.cos(t) * rs; if (Math.abs(x) < 3.5) continue;
        const z = AUD.z + Math.sin(t) * rs, ry = Math.PI / 2 - t, c = LINO[(k * 3 + i) % LINO.length];
        asientos.push([x, yT, z, ry, c]);
        if (i < nF - 1) respaldos.push([Math.cos(t) * rr, yT + 0.06, AUD.z + Math.sin(t) * rr, ry, LINO[(k * 3 + i + 2) % LINO.length]]);
      }
      // pasillo: tira de luz al pie de cada grada y, a los lados, jardineras de lavanda y buganvilia o faroles de barro
      if (i > 0) caja(3.6, 0.05, 0.04, mI.tira, 0, yT - AUD.alto + 0.06, AUD.z + rA - 0.03, { solido: false, muro: false });
      const G = new THREE.Group(); G.position.y = yT; scene.add(G);
      if (i % 2) [-1, 1].forEach((s) => jardinera(G, s * 2.75, AUD.z + rs, 1.5, Math.PI / 2));
    }
    const cojin = (geo, lista) => {
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 1 }), lista.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
      lista.forEach(([x, y, z, ry, col], k) => { im.setMatrixAt(k, m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), uno)); im.setColorAt(k, c.set(col)); });
      im.castShadow = sombras; im.receiveShadow = sombras; im.computeBoundingSphere(); scene.add(im);
    };
    // cojines abullonados de lino, sin esquinas (follaje.js: cojin)
    cojin(cojinGeo(0.84, 0.17, 0.7), asientos);
    cojin(cojinGeo(0.76, 0.2, 0.46, { respaldo: true }), respaldos);
    // lámina de agua al frente de la tarima, con capullos flotando (10 dic 2026: en lugar de velarias y lámparas)
    laminaAgua(scene, (rx, rz, a) => new THREE.Vector3(Math.cos(a) * rx, AUD.piso + 0.03, SZ + Math.sin(a) * rz), [srx + 0.5, srz + 0.5], [srx + 2.3, srz + 2.3], 0.18 * Math.PI, 0.82 * Math.PI, 7);
    // estelas de patrocinadores en el borde de arriba (a lo largo de las gradas): caliza con filete de oro y una vertical 9:16 por cada cara
    { const lista = patroLista(), vw = 1.35, vh = (vw * 16) / 9, r = AUD.r1 + 2.1; let n = 0;
      for (let k = 0; k < 12; k++) {
        const t = 0.06 * Math.PI + (k / 11) * 0.88 * Math.PI, x = AUD.x + Math.cos(t) * r, z = AUD.z + Math.sin(t) * r;
        if (Math.abs(x) < 9) continue;
        const P = new THREE.Group(); P.position.set(x, 0, z); P.rotation.y = Math.atan2(AUD.x - x, AUD.z - z); scene.add(P);
        caja(vw + 0.5, vh + 1.25, 0.42, matMuro, 0, (vh + 1.25) / 2, 0, { padre: P, solido: false, tam: 1.6 });
        caja(vw + 0.7, 0.14, 0.56, matMuro, 0, vh + 1.32, 0, { padre: P, solido: false, muro: false, tam: 1.6 });
        caja(vw + 0.62, 0.05, 0.6, matOro, 0, vh + 1.22, 0, { padre: P, solido: false, muro: false });
        [1, -1].forEach((c) => { const im = marcas.indexOf(lista[(n * 2 + (c > 0 ? 0 : 1) + 6) % lista.length]); anuncio(atVert, im, vw, vh, matTotem, P, 0, 0.85 + vh / 2, c * 0.215, c > 0 ? 0 : Math.PI);
          [-1, 1].forEach((v) => caja(0.05, vh + 0.1, 0.03, matOro, v * (vw / 2 + 0.05), 0.85 + vh / 2, c * 0.22, { padre: P, solido: false, muro: false })); });
        solidoInv(P, vw + 0.5, 0.42, 0, 0); n++;
      } }
    // palmas alrededor (se ponen con las de la selva)
    for (let k = 0; k < 22; k++) {
      const t = -0.12 * Math.PI + (k / 21) * 1.24 * Math.PI, r = 48 + (k % 3) * 3.5, x = AUD.x + Math.cos(t) * r, z = AUD.z + Math.sin(t) * r;
      if ((Math.abs(x) < 9 && z > AUD.z) || orilla(x, z) < -0.05) continue;
      palmasAud.push({ x, z, ry: -Math.atan2(z - AUD.z, x - AUD.x) });
    }
    [-1, 1].forEach((s) => [[fach.ancho / 2 + 3, -6], [fach.ancho / 2 + 6, -1.5]].forEach(([dx, dz]) => { const x = s * dx, z = FZ + dz; if (orilla(x, z) > -0.05) palmasAud.push({ x, z, ry: s > 0 ? 0 : Math.PI }); }));
  }
  // paja de palma dibujada (palapas del muelle y del escenario chico)
  function texPalmaTecho() {
    if (texPalmaTecho.t) return texPalmaTecho.t;
      const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
      g.fillStyle = "#a9864f"; g.fillRect(0, 0, 512, 512);
      const az = ((s0) => () => ((s0 = (s0 * 1664525 + 1013904223) >>> 0) / 4294967296))(7);
      for (let i = 0; i < 2600; i++) {
        const x = az() * 512, y = az() * 512, l = 40 + az() * 110, t = az();
        g.strokeStyle = `rgba(${Math.round(150 + t * 70)},${Math.round(118 + t * 58)},${Math.round(66 + t * 40)},${0.35 + az() * 0.5})`;
        g.lineWidth = 1 + az() * 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (az() - 0.5) * 10, y + l); g.stroke();
      }
      for (let y = 0; y < 512; y += 64) { g.fillStyle = "rgba(70,50,28,.25)"; g.fillRect(0, y, 512, 3); }   // hiladas de la palma
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (texPalmaTecho.t = t);
  }
  function escenarioChico() {
    const spotG = new THREE.Group(), sp = enAng(SPOT.r, SPOT.ang);
    spotG.position.set(sp.x, 0, sp.z); spotG.rotation.y = SPOT_RY; scene.add(spotG);
    const E = ESC, mI = interior.mats;
    const est = (geo, mt, x, y, z, sombra = true) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.castShadow = sombras && sombra; o.receiveShadow = sombras; o.userData.est = true; spotG.add(o); return o; };
    const escalaUV = (geo, tam) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tam, uv.getY(i) / tam); return geo; };
    piso(uvMundo(new THREE.CircleGeometry(11, 36), TAM.laja), matLaja, 0, 0, 0.03, spotG);

    // fachada de Meshy: el pórtico de caliza (el mismo del auditorio, más chico)
    const pantSpot = pantallaEvento(spotG, E.pw, 0, E.py, -7.25); evento.pantallas.escenario = pantSpot;
    proscenio(spotG, { W: E.pw, py: E.py, zs: -7.25, yb: 0, ySuelo: 0, nV: 2, vw: 1.45, ataque: 0.38, k0: 12 });

    // tarima de tzalam en media luna, sobre un zócalo remetido con una tira de luz (parece que flota)
    const media = (rx, rz, z0) => { const f = new THREE.Shape(); f.moveTo(-rx, -z0); f.lineTo(rx, -z0); f.absellipse(0, -z0, rx, rz, 0, Math.PI, true); return f; };
    const losa = (forma, alto, y, mt) => { const g = escalaUV(new THREE.ExtrudeGeometry(forma, { depth: alto, bevelEnabled: false, curveSegments: 32 }), 1.6); g.rotateX(-Math.PI / 2); return est(g, mt, 0, y, 0); };
    losa(media(E.tx, E.tz, E.zf), 0.4, 0.25, [matMadera, matMadera]);
    losa(media(E.tx - 0.18, E.tz - 0.18, E.zf), 0.25, 0, matMuro);
    {
      const curva = new THREE.EllipseCurve(0, 0, E.tx - 0.2, E.tz - 0.2, Math.PI, 2 * Math.PI, false), p3 = curva.getPoints(40).map((p) => new THREE.Vector3(p.x, 0.22, E.zf - p.y));
      est(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p3), 60, 0.035, 5), mI.tira, 0, 0, 0, false);
    }
    [[12.0, 1.5, 0.75], [9.0, 1.3, 2.15], [5.5, 0.85, 3.2]].forEach(([w, d, dz]) => solidoInv(spotG, w, d, 0, E.zf + dz));

    // gradas bajas de chukum en media luna, con cojines de lino (asiento y respaldo) en tonos de la isla
    const LINO = ["#ad624b", "#b86a7c", "#9a88ab", "#ece2d2", "#c99c6c", "#dccaae"], cojines = [], asientosE = [], respaldosE = [];
    E.filas.forEach((r, f) => {
      const t0 = E.t, sec = new THREE.Shape(), ro = r + E.medio, ri = r - E.medio;
      for (let i = 0; i <= 24; i++) { const t = -t0 + (i / 24) * 2 * t0; const p = [ro * Math.sin(t), -(E.gz + ro * Math.cos(t))]; i ? sec.lineTo(...p) : sec.moveTo(...p); }
      for (let i = 24; i >= 0; i--) { const t = -t0 + (i / 24) * 2 * t0; sec.lineTo(ri * Math.sin(t), -(E.gz + ri * Math.cos(t))); }
      const g = escalaUV(new THREE.ExtrudeGeometry(sec, { depth: E.alto, bevelEnabled: false, curveSegments: 4 }), 1.6); g.rotateX(-Math.PI / 2); est(g, matMuro, 0, 0, 0);
      const n = [7, 9, 11][f];
      for (let k = 0; k < n; k++) {
        const t = ((k + 0.5) / n - 0.5) * 2 * t0 * 0.96, x = r * Math.sin(t), z = E.gz + r * Math.cos(t), c = LINO[(k * 2 + f) % LINO.length];
        asientosE.push([x, E.alto, z, t, c]);
        respaldosE.push([(r + 0.28) * Math.sin(t), E.alto + 0.05, E.gz + (r + 0.28) * Math.cos(t), t, LINO[(k * 2 + f + 3) % LINO.length]]);
        cojines.push({ x, z });
      }
    });
    // cojines abullonados de lino, sin esquinas (follaje.js: cojin), instanciados
    [[cojinGeo(0.82, 0.15, 0.68), asientosE], [cojinGeo(0.72, 0.19, 0.42, { respaldo: true }), respaldosE]].forEach(([geo, lista]) => {
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 1 }), lista.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
      lista.forEach(([x, y, z, ry, col], k) => { im.setMatrixAt(k, m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), uno)); im.setColorAt(k, c.set(col)); });
      im.castShadow = sombras; im.receiveShadow = sombras; im.computeBoundingSphere(); spotG.add(im);
    });
    // jardines tropicales a los lados de la tarima (prueba de plantas de Poly Haven): cama de piedra baja con calatheas
    // y helechos, y pachiras a los lados del pórtico
    const lujo = [];
    [-1, 1].forEach((s) => {
      caja(3.2, 0.35, 1.5, matPiedra, s * 8.1, 0.175, -2.9, { padre: spotG, muro: false, ry: s * 0.65, tam: 2 });
      const c = Math.cos(s * 0.65), sn = Math.sin(s * 0.65), en = (dx, dz) => [s * 8.1 + dx * c + dz * sn, -2.9 - dx * sn + dz * c];
      [[-1.0, -0.25, "calathea", 1.5], [0, -0.3, "calathea", 1.7], [1.0, -0.2, "calathea", 1.5], [-0.5, 0.35, "helecho", 1.6], [0.55, 0.35, "helecho", 1.5], [-1.25, 0.4, "helecho", 1.3], [1.25, 0.4, "helecho", 1.4]]
        .forEach(([dx, dz, tipo, e]) => { const [x, z] = en(dx, dz); lujo.push({ tipo, x, z, y: 0.35, e }); });
      lujo.push({ tipo: "pachira", x: s * 10.8, z: -8.6, e: 3.2 }, { tipo: "pachira", x: s * 11.6, z: -6.4, e: 2.6 });   // detrás de las alas del proscenio
    });
    // (11 dic 2026, César: los helechos de la tarima tapaban la publicidad de las alas: se quitaron)
    plantas(spotG, lujo);
    // lámina de agua al frente de la tarima, con capullos flotando (en lugar de palapas y lámparas)
    spotG.updateMatrixWorld(true);
    laminaAgua(spotG, (rx, rz, a) => new THREE.Vector3(Math.cos(a) * rx, 0.03, E.zf + Math.sin(a) * rz), [E.tx + 0.45, E.tz + 0.45], [E.tx + 1.6, E.tz + 1.6], 0.24 * Math.PI, 0.76 * Math.PI, 5);
    scene.updateMatrixWorld(true);
    const spotCentro = spotG.localToWorld(new THREE.Vector3(0, 0, -5));
    const spotCojines = cojines.map((c) => spotG.localToWorld(new THREE.Vector3(c.x, 0, c.z)));
    const spotMira = spotG.localToWorld(new THREE.Vector3(0, E.py, -7.25)), spotNormal = spotG.localToWorld(new THREE.Vector3(0, E.py, -6.25)).sub(spotMira).normalize();
    const ls = spotG.localToWorld(new THREE.Vector3(0, E.py + (E.pw * 9) / 32 + E.pw * 0.27 + 1.6, -7.6)); letrero("Escenario Wellness", ls.x, ls.y, ls.z, 6);
    return { spotG, sp, pantSpot, spotCentro, spotCojines, spotMira, spotNormal };
  }

  // ---------- playa (sur): camino desde la puerta, patrocinadores y el muelle de llegada (pendones y palmas en marcaEvento y la selva) ----------
  franja(0, R.seto + 0.5, 0, MUELLE.z0 + 1, 5, "sascab");
  // ---------- muelle de llegada (concepto aprobado: docs/meshy/mundo-wc/muelle/concepto-1.jpg) ----------
  // Pasarela de tablones de tzalam sobre pilotes, procesión de 7 portales de chukum (más altos hacia el mar) que enmarcan la isla,
  // bancas corridas y faroles bajos; al final, mar adentro, un pabellón redondo con palapa ligera, óculo de luz y espejo de agua,
  // y una escalinata que baja al mar.
  {
    const M = MUELLE, Y = M.y, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), esc1 = new THREE.Vector3(1, 1, 1), eje = new THREE.Vector3(0, 1, 0);
    const desat = (m, k) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l), " + k.toFixed(2) + "); }"); }; return m; };
    const matTzalam = desat(new THREE.MeshStandardMaterial({ map: matMadera.map, color: "#f2dcc2", roughness: 0.75 }), 0.6);
    const matPilote = desat(new THREE.MeshStandardMaterial({ map: matMadera.map, color: "#a8927c", roughness: 0.85 }), 0.55);
    const inst = (geo, mat, mats) => { const im = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((mm, k) => im.setMatrixAt(k, mm)); im.castShadow = im.receiveShadow = sombras; im.computeBoundingSphere(); scene.add(im); return im; };
    const mat4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(v.set(x, y, z), q.setFromAxisAngle(eje, ry), esc1.clone().set(sx, sy, sz));
    // pasarela: tablones atravesados y pilotes redondos
    const zFin = M.pz - M.rp + 0.6, NT = Math.round((zFin - M.z0) / 0.42), pasoT = (zFin - M.z0) / NT, tablas = [], pilotes = [];
    for (let i = 0; i < NT; i++) tablas.push(mat4(0, Y - 0.06, M.z0 + pasoT * (i + 0.5)));
    for (let z = M.z0 + 2; z < zFin; z += 3.2) [-1, 1].forEach((sd) => pilotes.push(mat4(sd * (M.ancho - 0.15), Y - 1.6, z)));
    const geoTabla = uvCajaMundo(new THREE.BoxGeometry(M.ancho * 2, 0.12, pasoT - 0.035), M.ancho * 2, 0.12, pasoT, 1.4);
    inst(geoTabla, matTzalam, tablas);
    inst(new THREE.BoxGeometry(0.22, 0.24, zFin - M.z0), matPilote, [-1, 1].map((sd) => mat4(sd * (M.ancho - 0.35), Y - 0.24, (M.z0 + zFin) / 2)));   // vigas
    // portales de chukum: marco con esquinas redondeadas por dentro, cada uno un poco más alto hacia el mar
    const portal = (H) => {
      const W = 2.62, wi = 2.12, ri = 0.55, sh = new THREE.Shape();
      sh.moveTo(-W, 0); sh.lineTo(-W, H - 0.2); sh.quadraticCurveTo(-W, H, -W + 0.2, H); sh.lineTo(W - 0.2, H); sh.quadraticCurveTo(W, H, W, H - 0.2); sh.lineTo(W, 0);
      sh.lineTo(wi, 0); sh.lineTo(wi, H - 0.5 - ri); sh.quadraticCurveTo(wi, H - 0.5, wi - ri, H - 0.5); sh.lineTo(-wi + ri, H - 0.5); sh.quadraticCurveTo(-wi, H - 0.5, -wi, H - 0.5 - ri); sh.lineTo(-wi, 0); sh.lineTo(-W, 0);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.55, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 8 });
      geo.translate(0, 0, -0.275); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.6, uv.getY(i) / 1.6);
      return geo;
    };
    const ZP = [], NP = 7, NP_VISIBLES = 0;   // (11 dic 2026, César: los marcos estorbaban la llegada) sin portales; quedan bancas y faroles
    for (let i = 0; i < NP; i++) {
      const z = zFin - 4.2 - i * 5.6, H = 4.9 - i * 0.2; ZP.push(z);
      if (i >= NP_VISIBLES) continue;   // los portales junto a la playa tapaban la primera vista: solo quedan los de mar adentro
      const m = new THREE.Mesh(portal(H), matMuro); m.position.set(0, Y, z); m.castShadow = m.receiveShadow = sombras; m.userData.est = true; scene.add(m);
      [-1, 1].forEach((sd) => solidoInv(scene, 0.5, 0.6, sd * 2.37, z));
      if (i === 0) {   // el portal de llegada lleva el nombre, de los dos lados
        placa("Wellness Business Summit", scene, 0, Y + H - 0.25, z + 0.31, 3.9, { color: "#7a5a3c", tam: 70 });
        placa("Powered by Vórtice VR", scene, 0, Y + H - 0.25, z - 0.31, 3.9, { color: "#7a5a3c", tam: 70 }).rotation.y = Math.PI;
      }
      // mantas de patrocinador (9:16) colgadas del dintel junto a cada pilar, por los dos lados; el centro queda libre
      [-1, 1].forEach((sd) => {
        const iM = (i * 2 + (sd > 0 ? 1 : 0)) % marcas.length, wM = 0.86, hM = (wM * 16) / 9, yM = Y + H - 0.5 - 0.1 - hM / 2;
        anuncio(atVert, iM, wM, hM, matManta, scene, sd * 1.58, yM, z + 0.03);
        anuncio(atVert, (iM + 7) % marcas.length, wM, hM, matManta, scene, sd * 1.58, yM, z - 0.03, Math.PI);
        caja(wM + 0.08, 0.05, 0.05, C.madera, sd * 1.58, yM - hM / 2 - 0.02, z, { solido: false, muro: false });
        [-1, 1].forEach((k) => caja(0.02, 0.12, 0.02, "#5b4a3c", sd * 1.58 + k * wM * 0.4, Y + H - 0.56, z, { solido: false, muro: false }));
      });
    }
    // bancas corridas (base de chukum, asiento de tzalam) y faroles bajos entre portales
    const bancasBase = [], bancasAsiento = [];
    M.luces = [];
    for (let i = 0; i < NP - 1; i++) {
      const zc = (ZP[i] + ZP[i + 1]) / 2;
      [-1, 1].forEach((sd) => {
        bancasBase.push(mat4(sd * 1.98, Y + 0.19, zc - 0.5)); bancasAsiento.push(mat4(sd * 1.98, Y + 0.42, zc - 0.5));
        solidoInv(scene, 0.55, 2.6, sd * 1.98, zc - 0.5);
        M.luces.push({ x: sd * 2.0, z: zc + 1.65, alto: 0.95 });
      });
    }
    inst(uvCajaMundo(new THREE.BoxGeometry(0.5, 0.38, 2.5), 0.5, 0.38, 2.5, 1.6), matMuro, bancasBase);
    inst(new THREE.BoxGeometry(0.58, 0.08, 2.6), matTzalam, bancasAsiento);

    // ---------- pabellón de llegada ----------
    const P = new THREE.Group(); P.position.set(0, Y, M.pz); scene.add(P);
    const tapa = new THREE.Mesh(uvMundo(new THREE.CircleGeometry(M.rp, 72), 1.4), matTzalam); tapa.rotation.x = -Math.PI / 2; tapa.position.y = 0.0; tapa.receiveShadow = sombras; P.add(tapa);
    const canto = new THREE.Mesh(new THREE.CylinderGeometry(M.rp, M.rp, 0.36, 72, 1, true), matPilote); canto.position.y = -0.18; P.add(canto);
    const pilP = []; for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; pilP.push(mat4(Math.sin(a) * (M.rp - 0.4), Y - 1.6, M.pz + Math.cos(a) * (M.rp - 0.4))); }
    pilP.push(mat4(0, Y - 1.6, M.pz)); [0, 1, 2, 3].forEach((k) => { const a = (k / 4) * Math.PI * 2 + 0.4; pilP.push(mat4(Math.sin(a) * 3.6, Y - 1.6, M.pz + Math.cos(a) * 3.6)); });
    pilotes.push(...pilP);
    inst(new THREE.CylinderGeometry(0.17, 0.2, 2.6, 10), matPilote, pilotes);
    // espejo de agua al centro, con borde de chukum
    const borde = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(2.25, 0), new THREE.Vector2(2.6, 0), new THREE.Vector2(2.6, 0.32), new THREE.Vector2(2.25, 0.32), new THREE.Vector2(2.25, 0)], 64), matMuro);
    borde.castShadow = borde.receiveShadow = sombras; P.add(borde);
    const espejo = new THREE.Mesh(new THREE.CircleGeometry(2.26, 64), aguaViva(new THREE.MeshStandardMaterial({ color: "#7fd6d8" }), 1.4, 1.1)); espejo.rotation.x = -Math.PI / 2; espejo.position.y = 0.24; P.add(espejo);
    solidos.push({ tipo: "disco", cx: 0, cz: M.pz, r: 2.6 });
    // palapa ligera: anillo de palma (textura dibujada) con óculo, vigas radiales y 8 columnas esbeltas de madera
    const palma = texPalmaTecho(); palma.repeat.set(14, 2);

    const R0 = 1.35, R1 = M.rp + 0.9, Y0 = 5.6, Y1 = 3.25, GR = 0.16;   // óculo, alero, alturas y grosor
    const perfil = []; for (let i = 0; i <= 10; i++) { const k = i / 10, r = R0 + (R1 - R0) * k; perfil.push(new THREE.Vector2(r, Y0 + (Y1 - Y0) * (k * 0.75 + k * k * 0.25))); }
    for (let i = 10; i >= 0; i--) { const k = i / 10, r = R0 + (R1 - R0) * k; perfil.push(new THREE.Vector2(r, Y0 - GR + (Y1 - Y0) * (k * 0.75 + k * k * 0.25))); }
    const techoP = new THREE.Mesh(new THREE.LatheGeometry(perfil, 72), new THREE.MeshStandardMaterial({ map: palma, color: "#f3e2c4", roughness: 1, side: THREE.DoubleSide }));
    techoP.castShadow = sombras; techoP.receiveShadow = sombras; P.add(techoP);
    const yTecho = (r) => { const k = (r - R0) / (R1 - R0); return Y0 - GR + (Y1 - Y0) * (k * 0.75 + k * k * 0.25); };
    const aro = new THREE.Mesh(new THREE.TorusGeometry(R0, 0.11, 10, 48), matPilote); aro.rotation.x = Math.PI / 2; aro.position.y = Y0 - 0.05; P.add(aro);
    const vigasP = [], colP = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, rm = (R0 + R1 - 0.6) / 2, ang = Math.atan2(yTecho(R0) - yTecho(R1 - 0.6), R1 - 0.6 - R0);
      const yc = (yTecho(R0) + yTecho(R1 - 0.6)) / 2 - 0.12;   // a la mitad de la cuerda, bajo la palma
      const mm = new THREE.Matrix4().compose(v.set(Math.sin(a) * rm, Y + yc, M.pz + Math.cos(a) * rm), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a - Math.PI / 2, -ang, "YXZ")), esc1.clone());
      vigasP.push(mm);
    }
    inst(new THREE.BoxGeometry(R1 - 0.6 - R0, 0.14, 0.12), matPilote, vigasP);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8, r = 6.2, h = yTecho(r);
      colP.push(mat4(Math.sin(a) * r, Y + h / 2, M.pz + Math.cos(a) * r, 0, 1, h, 1));
      solidos.push({ tipo: "disco", cx: Math.sin(a) * r, cz: M.pz + Math.cos(a) * r, r: 0.16 });
    }
    inst(new THREE.CylinderGeometry(0.11, 0.13, 1, 10), matPilote, colP);
    // haz de luz que entra por el óculo hasta el espejo de agua
    const cv = document.createElement("canvas"); cv.width = 4; cv.height = 128; const gc = cv.getContext("2d"), gr = gc.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, "rgba(255,236,200,0.55)"); gr.addColorStop(1, "rgba(255,236,200,0)"); gc.fillStyle = gr; gc.fillRect(0, 0, 4, 128);
    const haz = new THREE.Mesh(new THREE.CylinderGeometry(R0 * 0.95, 2.1, Y0 - 0.3, 32, 1, true), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    haz.position.y = (Y0 - 0.3) / 2 + 0.25; P.add(haz);
    // bancas curvas en la orilla del pabellón (abiertas al norte, a la pasarela, y en la escalinata)
    const abre = [[Math.PI, 0.42], [Math.atan2(Math.cos(M.esc.ang), Math.sin(M.esc.ang)), 0.33]];
    const tramos = [[abre[1][0] + abre[1][1], abre[0][0] - abre[0][1]], [abre[0][0] + abre[0][1], abre[1][0] - abre[1][1] + Math.PI * 2]];
    tramos.forEach(([a0, a1]) => {
      const base = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(6.75, 0), new THREE.Vector2(7.25, 0), new THREE.Vector2(7.25, 0.4), new THREE.Vector2(6.75, 0.4), new THREE.Vector2(6.75, 0)], 40, a0, a1 - a0), matMuro);
      const asiento = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(6.7, 0.4), new THREE.Vector2(7.3, 0.4), new THREE.Vector2(7.3, 0.47), new THREE.Vector2(6.7, 0.47), new THREE.Vector2(6.7, 0.4)], 40, a0, a1 - a0), matTzalam);
      base.castShadow = base.receiveShadow = asiento.castShadow = sombras; P.add(base, asiento);
      for (let a = a0 + 0.12; a < a1 - 0.05; a += 0.16) solidoInv(scene, 0.55, 1.2, Math.sin(a) * 7, M.pz + Math.cos(a) * 7, a);
      // faroles bajos en las puntas de cada banca
      [a0 + 0.04, a1 - 0.04].forEach((a) => M.luces.push({ x: Math.sin(a) * 6.95, z: M.pz + Math.cos(a) * 6.95, alto: 0.95 }));
    });
    // escalinata al mar, con muretes de chukum a los lados
    const E = M.esc, ce = Math.cos(E.ang), se = Math.sin(E.ang), escs = [];
    for (let k = 0; k < E.n; k++) {
      const lx = M.rp - 0.4 + E.paso * (k + 0.5), y = Y - E.baja * (k + 1);
      escs.push(new THREE.Matrix4().compose(v.set(lx * ce, y - 0.09, M.pz + lx * se), q.setFromAxisAngle(eje, -E.ang), esc1.clone()));
    }
    inst(new THREE.BoxGeometry(E.paso + 0.02, 0.18, E.ancho), matTzalam, escs);
    [-1, 1].forEach((sd) => {
      const lx = M.rp - 0.4 + (E.n * E.paso) / 2, lz = sd * (E.ancho / 2 + 0.18);
      const x = lx * ce - lz * se, z = M.pz + lx * se + lz * ce;
      const mur = new THREE.Mesh(uvCajaMundo(new THREE.BoxGeometry(E.n * E.paso, 0.9, 0.3), E.n * E.paso, 0.9, 0.3, 1.6), matMuro);
      mur.position.set(x, Y - 0.45, z); mur.rotation.y = -E.ang; mur.castShadow = mur.receiveShadow = sombras; scene.add(mur);
      solidoInv(scene, E.n * E.paso, 0.3, x, z, -E.ang);
    });
  }
  // pantallas de los patrocinadores, junto a la playa (10 dic 2026: donde iba la zona de juegos). Cuatro monolitos de caliza
  // con filete de oro, de cara al camino del muelle; cada uno rota entre las marcas que más pagan (grandes pabellones y Pro)
  piso(uvMundo(plano(44, 16), TAM.laja), matLaja, -40, 100, 0.03); piso(uvMundo(plano(44, 16), TAM.laja), matLaja, 40, 100, 0.03);
  {
    const lista = patroLista();
    const W = 6.4, H = (W * 9) / 16, Y0 = 1.5;
    [-50, -30, 30, 50].forEach((x, k) => {
      const z = 100, ry = Math.atan2(0 - x, 124 - z), P = new THREE.Group(); P.position.set(x, altura(x, z), z); P.rotation.y = ry; scene.add(P);
      caja(W + 1.0, Y0, 1.1, matMuro, 0, Y0 / 2, 0, { padre: P, tam: 1.6 });                                    // zócalo
      caja(W + 0.8, H + 0.8, 0.55, matMuro, 0, Y0 + H / 2, 0, { padre: P, solido: false, tam: 1.6 });         // marco
      caja(W + 1.3, 0.16, 1.25, matMuro, 0, Y0 + H + 0.48, 0, { padre: P, solido: false, muro: false, tam: 1.6 });   // cornisa
      [1, -1].forEach((v) => caja(W + 0.28, 0.07, 0.08, matOro, 0, Y0 + H / 2 + v * (H / 2 + 0.14), 0.3, { padre: P, solido: false, muro: false }));
      [1, -1].forEach((v) => caja(0.07, H + 0.35, 0.08, matOro, v * (W / 2 + 0.14), Y0 + H / 2, 0.3, { padre: P, solido: false, muro: false }));
      caja(W + 1.05, 0.06, 1.15, matOro, 0, Y0 + 0.02, 0, { padre: P, solido: false, muro: false });
      placa("PATROCINADOR OFICIAL", P, 0, Y0 * 0.5, 0.56, 3.6, { color: "#9a7426", peso: 600, tam: 80 });
      firma(P, Y0 + H / 2 + 0.15, -0.29, 2.5, 3.6);
      const patro = { i: 90 + k, silencio: false, patrocinio: true, get m() { return lista[(Math.floor(Date.now() / 12000) + k) % lista.length]; } };
      pantalla(P, W, 0, Y0 + H / 2, 0.29, { L: patro, variante: k % 2 ? 1 : 3, nombre: "Pantalla de patrocinadores", nota: 90 + k, exterior: true });
    });

  }

  // patrocinadores en las pistas con DJ (13 dic 2026, César: "deben de haber algunos patrocinadores ahí también"), afuera del aro y
  // de cara al centro: dos pantallas 16:9 que rotan cada 12 s a los lados de la cabina (no suenan: en la pista manda la música) y
  // cuatro estelas de caliza con una vertical 9:16 por cada cara del lado de tierra, sin tapar la entrada de «Ir a».
  {
    const lista = patroLista();
    let n = 0;
    for (const Pq of PISTAS) {
      const o = Math.atan2(Pq.z, Pq.x), cara = (P, x, z) => { P.position.set(x, altura(x, z), z); P.rotation.y = Math.atan2(Pq.x - x, Pq.z - z); scene.add(P); };
      const W = 4.2, H = (W * 9) / 16, Y0 = 1.2;
      [0.75, -0.75].forEach((da) => {
        const x = Pq.x + Math.cos(o + da) * (Pq.r + 3.2), z = Pq.z + Math.sin(o + da) * (Pq.r + 3.2), P = new THREE.Group(); cara(P, x, z);
        caja(W + 0.8, Y0, 0.9, matMuro, 0, Y0 / 2, 0, { padre: P, tam: 1.6 });
        caja(W + 0.6, H + 0.6, 0.45, matMuro, 0, Y0 + H / 2, 0, { padre: P, solido: false, tam: 1.6 });
        caja(W + 1.0, 0.14, 1.0, matMuro, 0, Y0 + H + 0.37, 0, { padre: P, solido: false, muro: false, tam: 1.6 });
        [1, -1].forEach((v) => caja(W + 0.22, 0.06, 0.07, matOro, 0, Y0 + H / 2 + v * (H / 2 + 0.11), 0.24, { padre: P, solido: false, muro: false }));
        [1, -1].forEach((v) => caja(0.06, H + 0.28, 0.07, matOro, v * (W / 2 + 0.11), Y0 + H / 2, 0.24, { padre: P, solido: false, muro: false }));
        caja(W + 0.85, 0.05, 0.95, matOro, 0, Y0 + 0.02, 0, { padre: P, solido: false, muro: false });
        placa("PATROCINADOR OFICIAL", P, 0, Y0 * 0.5, 0.46, 3, { color: "#9a7426", peso: 600, tam: 80 });
        firma(P, Y0 + H / 2 + 0.1, -0.24, 2, 3);
        const k = n++, patro = { i: 130 + k, silencio: false, patrocinio: true, get m() { return lista[(Math.floor(Date.now() / 12000) + k * 2 + 1) % lista.length]; } };
        pantalla(P, W, 0, Y0 + H / 2, 0.24, { L: patro, variante: k % 2 ? 1 : 3, nombre: "Pantalla de patrocinadores", nota: 130 + k, exterior: true });
      });
      const vw = 1.2, vh = (vw * 16) / 9;
      [Math.PI + 0.55, Math.PI - 0.55, 1.9, -1.9].forEach((da, j) => {
        const x = Pq.x + Math.cos(o + da) * (Pq.r + 2.6), z = Pq.z + Math.sin(o + da) * (Pq.r + 2.6), P = new THREE.Group(); cara(P, x, z);
        caja(vw + 0.45, vh + 1.15, 0.4, matMuro, 0, (vh + 1.15) / 2, 0, { padre: P, solido: false, tam: 1.6 });
        caja(vw + 0.65, 0.13, 0.52, matMuro, 0, vh + 1.21, 0, { padre: P, solido: false, muro: false, tam: 1.6 });
        caja(vw + 0.57, 0.05, 0.56, matOro, 0, vh + 1.12, 0, { padre: P, solido: false, muro: false });
        [1, -1].forEach((c) => { const im = marcas.indexOf(lista[(n * 2 + j * 3 + (c > 0 ? 0 : 1)) % lista.length]); anuncio(atVert, im, vw, vh, matTotem, P, 0, 0.8 + vh / 2, c * 0.205, c > 0 ? 0 : Math.PI);
          [-1, 1].forEach((v) => caja(0.05, vh + 0.1, 0.03, matOro, v * (vw / 2 + 0.05), 0.8 + vh / 2, c * 0.21, { padre: P, solido: false, muro: false })); });
        solidoInv(P, vw + 0.45, 0.4, 0, 0);
      });
    }
  }

  // la agenda en el pasto del paseo, entre los puentes (11 dic 2026, César): monolitos de caliza de cara a los locales
  AGENDA_PASEO.forEach((gr) => {
    const a = gr * RAD, x = Math.cos(a) * AGENDA_R, z = Math.sin(a) * AGENDA_R, P = new THREE.Group();
    P.position.set(x, altura(x, z), z); P.rotation.y = Math.atan2(x, z); scene.add(P);
    const W = 4.4, H = (W * 9) / 16, Y0 = 1.35;
    caja(W + 0.9, Y0, 0.9, matMuro, 0, Y0 / 2, 0, { padre: P, tam: 1.6 });                                   // zócalo (choca)
    caja(W + 0.95, 0.05, 0.95, matOro, 0, Y0 + 0.02, 0, { padre: P, solido: false, muro: false });
    caja(W + 0.7, H + 0.7, 0.4, matMuro, 0, Y0 + H / 2 + 0.3, 0, { padre: P, solido: false, tam: 1.6 });   // espalda
    marcoAgenda(P, W, Y0 + H / 2 + 0.3, 0.05, true);
    firma(P, Y0 + H / 2 + 0.42, -0.21, 1.75, 2.7);
  });

  // esculturas del sello en los jardines de afuera (11 dic 2026, César: "casi no hay identidad de marca"): 8 discos de pie, entre
  // los grandes pabellones y los ejes, justo afuera del seto (r 95, puntos medidos libres de choques), de cara al árbol.
  // Zócalo redondo de caliza con filete de oro y tira de luz; disco de caliza con canto de oro y el sello por las dos caras.
  { const RS = 2.3, Y = 0.55 + RS + 0.1;
    const geoZoc = new THREE.CylinderGeometry(RS * 0.72, RS * 0.8, 0.5, 40), geoFil = new THREE.CylinderGeometry(RS * 0.75, RS * 0.75, 0.05, 40), geoDisco = new THREE.CylinderGeometry(RS, RS, 0.42, 64);
    const matCanto = new THREE.MeshStandardMaterial({ color: "#d7b56a", metalness: 0.85, roughness: 0.3 });
    const matCara = new THREE.MeshStandardMaterial({ color: "#23392d", roughness: 0.55, metalness: 0.1 });   // verde selva, como la pantalla de carga
    [22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].forEach((g) => {
      const a = g * RAD, x = Math.cos(a) * 95, z = Math.sin(a) * 95, S = new THREE.Group();
      S.position.set(x, altura(x, z), z); S.rotation.y = Math.atan2(-x, -z); scene.add(S);
      const zoc = new THREE.Mesh(geoZoc, matMuro); zoc.position.y = 0.25; zoc.castShadow = zoc.receiveShadow = sombras; S.add(zoc);
      const fil = new THREE.Mesh(geoFil, matOro); fil.position.y = 0.52; S.add(fil);
      const d = new THREE.Mesh(geoDisco, [matCanto, matCara, matCara]); d.rotation.x = Math.PI / 2; d.position.y = Y; d.castShadow = sombras; S.add(d);
      [1, -1].forEach((k) => { const p = sello(S, 0, Y, k * 0.22, RS * 1.86); if (k < 0) p.rotation.y = Math.PI; });
      solidos.push({ tipo: "caja", cx: x, cz: z, ax: [Math.cos(S.rotation.y), -Math.sin(S.rotation.y)], az: [Math.sin(S.rotation.y), Math.cos(S.rotation.y)], hx: RS * 0.85, hz: RS * 0.85 });
    });
  }

  // ---------- jardines de afuera: temazcal, laberinto, cenote y mirador (JARDINES) ----------
  // Cada uno es un grupo con su +z hacia el mar y su -z hacia la isla (por ahí se entra, entre dos pendones de patrocinador).
  // ---------- árboles entre el seto y la orilla ----------
  const rnd = ((s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296))(7);
  // selva maya: palmas chit, ceibas y, cerca de la arena, uva de mar. Cada especie es una malla con colores por vértice,
  // instanciada (un dibujo por especie).
  {
    const pintar = (geo, color) => { const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); geo.setAttribute("color", new THREE.BufferAttribute(a, 3)); return geo.index ? geo.toNonIndexed() : geo; };
    const sinUv = (geo) => { geo.deleteAttribute("uv"); return geo; };
    // palmas cocoteras: js/palmas.js (tronco curvo, pencas en V con foliolos calados, cocos; se mecen)
    const palmas = crearPalmas({ scene, sombras, ligero, tiempo: tiempoAgua });
    // (10 dic 2026, César: las ceibas y la uva de mar de barro no checaban) árboles: pachiras grandes de Poly Haven;
    // arbustos: matas de calathea y helecho. Una InstancedMesh por versión de cada planta (plantas()).
    const selva = [], mata = (x, z, k) => { for (let i = 0; i < 3; i++) { const a = rnd() * 6.28, d = rnd() * 0.9 * k; selva.push({ tipo: i ? "helecho" : "calathea", x: x + Math.cos(a) * d, y: altura(x, z), z: z + Math.sin(a) * d, e: (i ? 2.2 : 2.6) * k * (0.85 + rnd() * 0.3), ry: rnd() * 6.28 }); } };
    const especies = { palma: [], ceiba: [], uva: [] }, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
    for (let k = 0; k < 340; k++) {
      const x = -160 + rnd() * 320, z = -160 + rnd() * 320, r = Math.hypot(x, z), a = Math.atan2(z, x), arena = COSTA(a) - PLAYA(a);
      if (r < R.seto + 5 || r > arena + 2) continue;
      if (Math.abs(x) < 10 || Math.hypot(x - AUD.x, z - AUD.z) < AUD.r1 + 9 || (Math.abs(x) < AUD.r1 + 4 && z < AUD.z)) continue;
      if (Math.hypot(x - sp.x, z - sp.z) < 15 || (z > 86 && z < 112 && Math.abs(x) < 66)) continue;
      if (JARDINES.some((j) => Math.hypot(x - j.r * Math.cos(j.a), z - j.r * Math.sin(j.a)) < j.rj + 2.5)) continue;
      if (enPista(x, z, 6)) continue;
      const cerca = r > arena - 9, tira = rnd(), tipo = cerca ? (tira < 0.55 ? "uva" : "palma") : tira < 0.22 ? "ceiba" : tira < 0.85 ? "palma" : "uva";
      const e = tipo === "ceiba" ? 0.8 + rnd() * 0.5 : 0.75 + rnd() * 0.5, y = altura(x, z);
      m4.compose(v.set(x, y - 0.05, z), q.setFromEuler(eu.set(tipo === "palma" ? (rnd() - 0.5) * 0.25 : 0, rnd() * 6.28, tipo === "palma" ? (rnd() - 0.5) * 0.25 : 0)), s.set(e, e, e));
      if (tipo === "palma") palmas.poner(x, y, z, { e, variante: rnd() < 0.6 ? 0 : 1 });
      else if (tipo === "ceiba") { const ee = 4.2 + rnd() * 1.8; selva.push({ tipo: "pachira", x, y, z, e: ee, ry: rnd() * 6.28 }); trepables.push({ x, y, z, e: ee }); }   // los mapaches las trepan
      else mata(x, z, 1);
      if (tipo !== "uva") solidos.push({ tipo: "disco", cx: x, cz: z, r: tipo === "ceiba" ? 1.1 * e : 0.35 });
    }
    plantasJardin.forEach((p) => mata(p.x, p.z, 0.8));
    // palmas en la arena, inclinadas hacia el mar; nunca entre el muelle y las letras «WBS»
    const enPlaya = [];
    for (let k = 0; k < 900 && enPlaya.length < (ligero ? 34 : 54); k++) {
      const a = rnd() * Math.PI * 2, r0 = COSTA(a) - PLAYA(a), r = r0 + 1.5 + rnd() * Math.max(0.5, PLAYA(a) - 4.5), x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 0 && Math.abs(x) < 10) continue;
      if (Math.hypot(x + 17.5, z - 106) < 14 || Math.hypot(x - 17.5, z - 106) < 14 || (x > -40 && x < 2 && z > 100)) continue;
      if (z > 88 && z < 112 && Math.abs(x) > 14 && Math.abs(x) < 66) continue;
      if (Math.hypot(x - AUD.x, z - AUD.z) < AUD.r1 + 6 || Math.hypot(x - sp.x, z - sp.z) < 15) continue;
      if (JARDINES.some((j) => Math.hypot(x - j.r * Math.cos(j.a), z - j.r * Math.sin(j.a)) < j.rj + 4)) continue;
      if (enPista(x, z, 5)) continue;
      if (PENDONES.some(([px, pz]) => Math.hypot(x - px, z - pz) < 4) || enPlaya.some((p) => Math.hypot(x - p.x, z - p.z) < 5.5)) continue;
      enPlaya.push({ x, z });
      palmas.poner(x, altura(x, z), z, { ry: -a + (rnd() - 0.5) * 0.6, variante: rnd() < 0.5 ? 1 : 2 });
      solidos.push({ tipo: "disco", cx: x, cz: z, r: 0.35 });
    }
    palmasAud.forEach((p) => { palmas.poner(p.x, altura(p.x, p.z), p.z, { ry: p.ry, variante: 1 + (Math.abs(Math.round(p.x)) % 2) }); solidos.push({ tipo: "disco", cx: p.x, cz: p.z, r: 0.35 }); });
    palmas.armar();
    plantas(scene, selva, { sombra: !ligero });
  }

  // ---------- mirador del árbol: rampa en espiral, terraza y adornos bohemios (mirador.js) ----------
  const mirador = crearMirador(scene, { matMadera, matMuro, sombras, ligero, cojinGeo, texBrillo, muros });
  mirador.colgantes.forEach((p, i) => capullos.poner("colgante", p.x, p.y - 0.5, p.z, 0.85, i * 2.3));   // capullos que cuelgan del pasamanos

  // ---------- faroles (se encienden de noche; los maneja ciclo.js) ----------
  const faroles = (() => {
    // cada zona con su lámpara (concepto en docs/meshy/mundo-wc/luxury/lamparas-conceptos.png): a vaina, b nido, c raíces, d espiral
    const pos = [], con = (t, h) => (p) => pos.push({ ...p, t, h });
    for (let i = 0; i < 18; i++) con("k", 1.35)(enAng(52, (i * 20 + 10) * RAD));   // paseo: capullos bajos
    PUENTES.forEach((b) => [R.agua + 1.2, R.isla - 1.1].forEach((r) => { const p = enAng(r, b), u = { x: -Math.sin(b), z: Math.cos(b) }; [-1, 1].forEach((s) => con("k", 1.15)({ x: p.x + u.x * 2.9 * s, z: p.z + u.z * 2.9 * s })); }));   // entradas de los puentes: raíces
    ESPEJO_ENTRADA.lotos.forEach((p) => con("f", 1.0)(p));                                         // camino a la playa: capullos flotando en los espejos de agua
    MUELLE.luces.forEach((p) => con("k", 1.0)(p));                                                  // muelle: capullos bajos
    for (let i = 0; i <= 8; i++) { if (i === 4) continue; const t = (i / 8) * Math.PI; con("k", 1.35)({ x: AUD.x + Math.cos(t) * (AUD.r1 + 1.8), z: AUD.z + Math.sin(t) * (AUD.r1 + 1.8) }); }   // auditorio: raíces
    for (let i = 0; i < 24; i++) {                                                                 // jardines, por fuera del círculo: nidos
      const p = enAng(100, i * 15 * RAD);
      if (Math.hypot(p.x - AUD.x, p.z - AUD.z) < AUD.r1 + 6 || Math.abs(p.x) < 8 || Math.hypot(p.x - sp.x, p.z - sp.z) < 12) continue;
      if (JARDINES.some((j) => Math.abs(difAng(j.a, i * 15 * RAD)) < 8 * RAD)) continue;   // no frente a un gran pabellón
      if (enPista(p.x, p.z, 3)) continue;
      con("b", 3.2)(p);
    }
    // de noche: el tejido y el oro de la lámpara brillan (luzLampara), un halo donde va la luz y un charco de luz en el piso
    const n = pos.length, halo = new Float32Array(n * 3), m4 = new THREE.Matrix4();
    const charco = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: texBrillo("#ffb866"), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }), n); charco.userData.dinamico = true;
    pos.forEach((p, k) => {
      p.y = p.y ?? altura(p.x, p.z); p.ry = Math.atan2(p.x, p.z);
      if (p.t === "b") pon(`lampara-${p.t}`, scene, p.x, p.y, p.z, { h: p.h, ry: p.ry });
      else capullos.poner(p.t === "f" ? "flotante" : "baja", p.x, p.y, p.z, p.h, p.ry);
      if (p.t !== "f") solidoInv(scene, p.t === "k" ? 0.6 : 0.75, p.t === "k" ? 0.6 : 0.75, p.x, p.z);
      ponLuz(p, k, { x: 0, y: LAMP[p.t].luz[1], z: LAMP[p.t].luz[0] });
    });
    // halo y charco de luz de cada lámpara; c: centro de la luz en el modelo (fracción de la altura, antes de girar)
    function ponLuz(p, k, c) {
      const s = p.h, cs = Math.cos(p.ry), sn = Math.sin(p.ry);
      const x = p.x + (c.x * cs + c.z * sn) * s, z = p.z + (-c.x * sn + c.z * cs) * s;
      halo.set([x, p.y + c.y * s, z], k * 3);
      const d = p.h * 2.2; m4.makeScale(d, 1, d).setPosition(x, p.y + 0.04, z); charco.setMatrixAt(k, m4);
    }
    charco.renderOrder = 2; scene.add(charco); capullos.armar();
    const gHalo = new THREE.BufferGeometry(); gHalo.setAttribute("position", new THREE.BufferAttribute(halo, 3));
    const haloMat = new THREE.PointsMaterial({ map: texBrillo("#ffc77a"), size: 1.6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const halos = new THREE.Points(gHalo, haloMat); halos.visible = false; scene.add(halos);
    const recentrar = (t, c) => {
      pos.forEach((p, k) => { if (p.t === t) ponLuz(p, k, c); });
      halos.geometry.attributes.position.needsUpdate = true; charco.instanceMatrix.needsUpdate = true;
    };
    return { haloMat, halos, pos, charco, uLuz, recentrar };
  })();

  // ---------- marca del evento en la llegada: letras monumentales «WBS» y arco de bienvenida de tzalam ----------
  // (se llama antes de armarTrepadoras para que la buganvilia suba por el arco)
  function marcaEvento() {
    // letras monumentales de autor (10 dic 2026, César: las de flores de Metepec no iban con el tema): romanas de caliza crema
    // con la cara de oro pulido, sobre un zócalo redondeado de caliza con filete de oro y una tira de luz cálida al pie.
    // A un lado del muelle «WBS» y al otro «WELLNESS BUSINESS SUMMIT», mirando a quien llega.
    const matLetraOro = new THREE.MeshStandardMaterial({ color: "#e2bd62", metalness: 0.9, roughness: 0.24, emissive: "#b8862e", emissiveIntensity: 0.12 });
    const matLetraPiedra = new THREE.MeshStandardMaterial({ map: matMuro.map, color: "#f7efe1", roughness: 0.85 });
    const matTira = new THREE.MeshBasicMaterial({ color: "#ffd9a0" });
    const fuenteLetras = new FontLoader().loadAsync("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/fonts/droid/droid_serif_bold.typeface.json");
    const monumento = (LX, LZ, ry, lineas, ancho) => {
      const L = new THREE.Group(); L.position.set(LX, altura(LX, LZ), LZ); L.rotation.y = ry; scene.add(L);
      const zocalo = (w, d, h, r) => { const f = new THREE.Shape(), x = w / 2, z = d / 2; f.moveTo(-x + r, -z); f.lineTo(x - r, -z); f.absarc(x - r, -z + r, r, -Math.PI / 2, 0); f.lineTo(x, z - r); f.absarc(x - r, z - r, r, 0, Math.PI / 2); f.lineTo(-x + r, z); f.absarc(-x + r, z - r, r, Math.PI / 2, Math.PI); f.lineTo(-x, -z + r); f.absarc(-x + r, -z + r, r, Math.PI, Math.PI * 1.5);
        const g = new THREE.ExtrudeGeometry(f, { depth: h, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 10 }); uvMundo(g, 1.6); return g.rotateX(-Math.PI / 2); };
      const base = new THREE.Mesh(zocalo(ancho, 1.7, 0.42, 0.6), matMuro); base.position.set(0, 0.06, 0.15); base.castShadow = base.receiveShadow = sombras; L.add(base);
      const tira = new THREE.Mesh(zocalo(ancho - 0.25, 1.45, 0.05, 0.5), matTira); tira.position.set(0, 0.03, 0.15); L.add(tira);
      const filete = new THREE.Mesh(zocalo(ancho + 0.1, 1.82, 0.05, 0.65), matOro); filete.position.set(0, 0.5, 0.15); L.add(filete);
      solidos.push({ tipo: "caja", cx: LX + Math.sin(ry) * 0.15, cz: LZ + Math.cos(ry) * 0.15, ax: [Math.cos(ry), -Math.sin(ry)], az: [Math.sin(ry), Math.cos(ry)], hx: ancho / 2 + 0.1, hz: 0.95 });
      fuenteLetras.then((fuente) => {
        lineas.forEach(([txt, tam, y, esp]) => {
          const geo = new TextGeometry(txt, { font: fuente, size: tam, height: 0.42, curveSegments: ligero ? 3 : 6, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 });
          geo.computeBoundingBox(); const bb = geo.boundingBox; geo.translate(-(bb.max.x + bb.min.x) / 2, 0, -0.21);
          const m = new THREE.Mesh(geo, [matLetraOro, matLetraPiedra]); m.position.y = y; m.castShadow = m.receiveShadow = sombras; L.add(m);
        });
      }).catch(() => placa(lineas.map((l) => l[0]).join(" "), L, 0, 1.4, 0.4, ancho - 1, { color: "#8a6a2a", peso: 700, tam: 120 }));
      return L;
    };
    // (11 dic 2026, César: sin «Wellness Business Summit» en la marca) a la izquierda, el sello WBS de pie: disco de caliza con canto de oro y el sello por las dos caras
    { const S = monumento(-17.5, 106, 0.5, [], 7.4), R = 3.2, Y0 = 0.55 + R;
      const disco = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.5, 64), [new THREE.MeshStandardMaterial({ color: "#d7b56a", metalness: 0.85, roughness: 0.3 }), new THREE.MeshStandardMaterial({ color: "#23392d", roughness: 0.55, metalness: 0.1 }), new THREE.MeshStandardMaterial({ color: "#23392d", roughness: 0.55, metalness: 0.1 })]);
      disco.rotation.x = Math.PI / 2; disco.position.set(0, Y0, 0.15); disco.castShadow = sombras; S.add(disco);
      const tx = new THREE.TextureLoader().load(new URL("../modelos/locales/texturas/wbs-sello.png", import.meta.url).href); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
      const mt = new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.05, metalness: 0.6, roughness: 0.35, emissive: "#b8862e", emissiveMap: tx, emissiveIntensity: 0.18, polygonOffset: true, polygonOffsetFactor: -2 });
      [1, -1].forEach((k) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(R * 1.86, R * 1.86), mt); p.position.set(0, Y0, 0.15 + k * 0.26); if (k < 0) p.rotation.y = Math.PI; S.add(p); }); }
    monumento(17.5, 106, -0.5, [["WELLNESS", 1.05, 1.85], ["BUSINESS SUMMIT", 0.58, 0.62]], 10.2);
    // «Umbral del agua» (10 dic 2026, concepto aprobado por César: la llegada estorbaba y no había asombro): donde el muelle llega a
    // la arena, un solo arco alto y delgado de caliza con filete de oro que enmarca al árbol de la vida completo; arriba, el medallón
    // del logo. Reemplaza a la portada de torres, pendones y viga. Del arco al paseo, dos espejos de agua con capullos flotando.
    const UZ = 116.5, URX = 9.2, URY = 15.5, UG = 0.85, U = new THREE.Group(); U.position.set(0, altura(0, UZ) - 0.1, UZ); scene.add(U);
    { const f = new THREE.Shape(); f.moveTo(-URX, 0); f.absellipse(0, 0, URX, URY, Math.PI, 0, true); f.lineTo(URX - UG, 0); f.absellipse(0, 0, URX - UG, URY - UG * 1.1, 0, Math.PI, false); f.lineTo(-URX, 0);
      const geo = new THREE.ExtrudeGeometry(f, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 4, curveSegments: 64 }); uvMundo(geo, 1.6); geo.translate(0, 0, -0.5);
      const arco = new THREE.Mesh(geo, matMuro); arco.castShadow = arco.receiveShadow = sombras; U.add(arco);
      [-1, 1].forEach((lado) => {   // filete de oro en la orilla de adentro, por las dos caras
        const pts = []; for (let i = 0; i <= 80; i++) { const a = Math.PI - (i / 80) * Math.PI; pts.push(new THREE.Vector3(Math.cos(a) * (URX - UG - 0.06), Math.sin(a) * (URY - UG * 1.1 - 0.06), lado * 0.64)); }
        U.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.05, 6, false), matOro)); });
      [-1, 1].forEach((s) => {   // zócalos de los pies con filete de oro y una tira de luz
        caja(UG + 0.9, 0.5, 2.0, matMuro, s * (URX - UG / 2), 0.25, 0, { padre: U, solido: false, muro: false, tam: 1.6 });
        caja(UG + 0.96, 0.05, 2.06, matOro, s * (URX - UG / 2), 0.52, 0, { padre: U, solido: false, muro: false });
        solidoInv(U, UG + 1.0, 2.1, s * (URX - UG / 2), 0);
      });
      // medallón del logo bajo la clave, por los dos lados
      const RM = 0.85, M = new THREE.Group(); M.position.set(0, URY - UG * 1.1 - RM - 0.35, 0); U.add(M);
      const disco = new THREE.Mesh(new THREE.CylinderGeometry(RM + 0.06, RM + 0.06, 0.16, 48), matMuro); disco.rotation.x = Math.PI / 2; M.add(disco);
      M.add(new THREE.Mesh(new THREE.TorusGeometry(RM + 0.08, 0.06, 10, 64), matOro));
      const tMed = texMedallon(ligero), matMed = new THREE.MeshStandardMaterial({ map: tMed, roughness: 0.7, emissive: "#ffffff", emissiveMap: tMed, emissiveIntensity: 0.18 });
      [1, -1].forEach((lado) => { const c = new THREE.Mesh(new THREE.CircleGeometry(RM, 48), matMed); c.position.z = lado * 0.085; if (lado < 0) c.rotation.y = Math.PI; M.add(c); });
      [-0.5, 0.5].forEach((x) => { const top = URY - UG * 1.1 - 0.05, y0 = M.position.y + RM * 0.85; caja(0.03, top - y0, 0.03, matOro, x, (top + y0) / 2, 0, { padre: U, solido: false, muro: false }); });
      portadaMedallon = M; }
    // espejos de agua a los lados del camino: brocal de caliza con filete de oro y agua viva; los capullos flotan (faroles)
    { const E = ESPEJO_ENTRADA, largo = E.z1 - E.z0, zc = (E.z0 + E.z1) / 2, mAgua = aguaViva(new THREE.MeshStandardMaterial({ color: "#7fd6d8", roughness: 0.08, metalness: 0.1 }), 1.2, 1.0);
      [-1, 1].forEach((s) => {
        const x = s * E.x;
        [-1, 1].forEach((k) => { caja(0.3, 0.5, largo, matMuro, x + k * (E.ancho / 2 + 0.15), E.y - 0.13, zc, { solido: false, muro: false, tam: 1.6 }); caja(0.34, 0.03, largo + 0.04, matOro, x + k * (E.ancho / 2 + 0.15), E.y + 0.13, zc, { solido: false, muro: false }); });
        [E.z0, E.z1].forEach((z) => caja(E.ancho + 0.6, 0.5, 0.3, matMuro, x, E.y - 0.13, z, { solido: false, muro: false, tam: 1.6 }));
        const agua = new THREE.Mesh(new THREE.PlaneGeometry(E.ancho, largo).rotateX(-Math.PI / 2), mAgua); agua.position.set(x, E.y, zc); agua.receiveShadow = sombras; scene.add(agua);
        solidos.push({ tipo: "caja", cx: x, cz: zc, ax: [1, 0], az: [0, 1], hx: E.ancho / 2 + 0.3, hz: largo / 2 + 0.15 });
      }); }
  }

  // ---------- choques (cajas giradas) y unión de piezas fijas ----------
  scene.updateMatrixWorld(true);
  const centro = new THREE.Vector3();
  pendientes.forEach((mm) => {
    const g = mm.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox, e = mm.matrixWorld.elements;
    bb.getCenter(centro).applyMatrix4(mm.matrixWorld);
    const sx = Math.hypot(e[0], e[1], e[2]), sz = Math.hypot(e[8], e[9], e[10]);
    const lx = Math.hypot(e[0], e[2]) || 1, lz = Math.hypot(e[8], e[10]) || 1;
    solidos.push({ tipo: "caja", cx: centro.x, cz: centro.z, ax: [e[0] / lx, e[2] / lx], az: [e[8] / lz, e[10] / lz], hx: ((bb.max.x - bb.min.x) / 2) * sx, hz: ((bb.max.z - bb.min.z) / 2) * sz });
  });
  const grupos = new Map(), fijos = [];
  scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.userData.est) fijos.push(o); });
  // una pieza por material para toda la isla (13 dic 2026: se probó partir por cuadros de 60 y 120 m; bajan los triángulos pero suben
  // los dibujos, y en tarjetas integradas pesan más los dibujos)
  fijos.forEach((o) => { const k = o.material.uuid + (o.userData.muro ? "|m" : ""); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(o); });
  for (const [k, lista] of grupos) {
    let geos = lista.map((o) => o.geometry.clone().applyMatrix4(o.matrixWorld));
    if (geos.some((x) => !x.index)) geos = geos.map((x) => { if (!x.index) return x; const y = x.toNonIndexed(); x.dispose(); return y; });
    const um = new THREE.Mesh(mergeGeometries(geos), lista[0].material); geos.forEach((x) => x.dispose());
    um.castShadow = um.receiveShadow = sombras; scene.add(um);
    if (k.endsWith("|m")) muros.push(um);
    lista.forEach((o) => { o.geometry.dispose(); o.parent.remove(o); });
  }

  // ---------- zonas, rutas y lugares ----------
  const enGaleria = (x, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); if (r < GAL.rIn - 2.5 || r > GAL.rOut) return null; return GAL.centros.find(([c]) => Math.abs(difAng(c, a)) < GAL.paso + 3 * GAL.ancho)?.[1] || null; };
  // ¿Hay dónde sentarse cerca? Bancas de los locales Pro y cojines de las terrazas (10 dic 2026, César: sentarse en cualquier sitio así)
  let bancasListas = false;
  function asientoCerca(x, z, y = 0, rMax = 2.6) {
    if (!bancasListas) { bancasListas = true; for (const L of locales) for (const b of L.bancas || []) { const p = L.aMundo(b.x, b.z); asientos.push({ x: p.x, z: p.z, y: 0, mira: L.aMundo(b.mx, b.mz), piso: false }); } }
    let mejor = null, dm = rMax;
    for (const s of asientos) { if (Math.abs(s.y - y) > 1.2) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < dm) { dm = d; mejor = s; } }
    return mejor;
  }
  function zonaDe(x, z, y = 0) {
    const G = granEn(x, z);
    if (G && G.dentro(x, z)) { const n = G.pisoDe(y); return { id: "local", parte: "dentro", nombre: `${G.m.nombre} · ${GRAN.nombres[n]}`, L: G.niveles[n] }; }
    // el portal del gran pabellón: la escalera y el frente (suenan sus pantallas de fuera)
    if (G && y < 6) { const p = G.aLocal(x, z); if (Math.abs(p.x) < 12 && p.z >= GRAN.dentro.z1 && p.z < 19) return { id: "local", parte: "portal", nombre: G.m.nombre, L: G.niveles[0] }; }
    for (const L of TERRAZAS) if (y > 3 && L.enTerraza(x, z)) return { id: "local", parte: "terraza", nombre: `${L.m.nombre} · Terraza`, L };
    for (const L of locales) if (L.dentro(x, z)) return { id: "local", parte: "dentro", nombre: L.m.nombre, L };
    for (const L of locales) if (L.enPortal(x, z)) return { id: "local", parte: "portal", nombre: L.m.nombre, L };
    { const g = enGaleria(x, z); if (g) return { id: "galeria", nombre: g }; }
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    if (r < R.isla + 0.5) return { id: "isla", nombre: "Árbol de la vida" };
    if (r < R.agua) return { id: "puente", nombre: z < 0 ? "Puente de las ramas" : "Puente de las raíces" };
    if (r < R.seto) return { id: "anillo", nombre: z < 0 ? "Paseo de las ramas" : "Paseo de las raíces" };
    if (Math.hypot(x - AUD.x, z - AUD.z) < AUD.r1 + 4 || (Math.abs(x) < AUD.r1 && z < AUD.z)) return { id: "auditorio", nombre: "Auditorio WBS" };
    if (Math.hypot(x - spotCentro.x, z - spotCentro.z) < 14) return { id: "escenario", nombre: "Escenario Wellness" };
    if (enMuelle(x, z)) return { id: "muelle", nombre: "Muelle" };
    for (const P of PISTAS) if (Math.hypot(x - P.x, z - P.z) < P.r) return { id: "pista", nombre: P.nombre, pista: P };
    if (z > 90 && z < 110 && Math.abs(x) > 16 && Math.abs(x) < 64) return { id: "patrocinios", nombre: "Patrocinadores" };
    if (z > 0 && r > COSTA(a) - PLAYA(a) - 3) return { id: "playa", nombre: r > COSTA(a) ? "En el agua" : "Playa" };
    return { id: "jardin", nombre: "Jardines" };
  }
  // ¿Dónde sentarse? En las gradas del auditorio mirando la pantalla, o en los cojines del escenario chico
  function asiento(x, z) {
    const d = Math.hypot(x - AUD.x, z - AUD.z);
    if (z > AUD.z && d > AUD.r0 + 0.5 && d < AUD.r1 - 0.5) return { x: 0, z: AUD.fondo };
    if (spotCojines.some((c) => Math.hypot(x - c.x, z - c.z) < 0.8)) return { x: spotCentro.x, z: spotCentro.z };
    return null;
  }
  // Lugar para que te sientes a ver una pantalla: la grada más cercana (o el cojín más cercano) y a dónde mirar
  function asientoPara(x, z) {
    if (Math.hypot(x - AUD.x, z - AUD.z) < AUD.r1 + 10) {
      const d = Math.hypot(x - AUD.x, z - AUD.z), i = Math.max(0, Math.min(8, Math.round((d - AUD.r0) / AUD.huella - 0.5)));
      let t = Math.max(0.12 * Math.PI, Math.min(0.88 * Math.PI, Math.atan2(Math.max(0, z - AUD.z), x - AUD.x))), r = AUD.r0 + AUD.huella * (i + 0.5);
      { const n = Math.floor((0.92 * Math.PI * r) / (ligero ? 1.6 : 1.3)), dt = (0.92 * Math.PI) / n; t = 0.04 * Math.PI + Math.round((t - 0.04 * Math.PI) / dt) * dt;   // justo en un cojín
        if (Math.abs(Math.cos(t) * r) < 3.5) t += (Math.cos(t) > 0 ? -1 : 1) * dt * Math.ceil((3.5 - Math.abs(Math.cos(t) * r)) / (dt * r) + 0.01); }
      return { x: AUD.x + Math.cos(t) * r, z: AUD.z + Math.sin(t) * r, mira: new THREE.Vector3(0, PY, PZ), normal: new THREE.Vector3(0, 0, 1), ancho: PW };
    }
    if (Math.hypot(x - spotCentro.x, z - spotCentro.z) < 16) {
      const c = spotCojines.reduce((m, c) => (Math.hypot(x - c.x, z - c.z) < Math.hypot(x - m.x, z - m.z) ? c : m));
      return { x: c.x, z: c.z, mira: spotMira.clone(), normal: spotNormal.clone(), ancho: 6.8 };
    }
    return null;
  }
  // Rutas: el estanque se cruza por los puentes y el seto por sus puertas; dentro del anillo se rodea el agua, y afuera el seto.
  const reg = (p) => { const r = Math.hypot(p.x, p.z); return r < 25 ? "isla" : r < R.seto ? "anillo" : "fuera"; };
  const puenteHacia = (a) => PUENTES.reduce((m, b) => (Math.abs(difAng(b, a)) < Math.abs(difAng(m, a)) ? b : m), PUENTES[0]);
  function porArco(u, v, r, paso = 25 * RAD) {
    const au = Math.atan2(u.z, u.x), d = difAng(au, Math.atan2(v.z, v.x)), n = Math.max(1, Math.ceil(Math.abs(d) / paso));
    const pts = []; for (let i = 0; i <= n; i++) pts.push(enAng(r, au + (d * i) / n)); return pts;
  }
  const cerca = (u, v) => { const dx = v.x - u.x, dz = v.z - u.z, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, -(u.x * dx + u.z * dz) / l2)); return Math.hypot(u.x + dx * t, u.z + dz * t); };
  const rodear = (u, v) => (cerca(u, v) >= R.agua + 3 ? [] : porArco(u, v, 46));          // dentro: por un arco en r 46, antes de los locales
  const rodearFuera = (u, v) => (cerca(u, v) >= R.seto + 6 ? [] : porArco(u, v, 97, 15 * RAD));   // afuera: por un arco en r 97 (entre el seto y los grandes pabellones)
  function esquivarTronco(u, v) {   // en la isla, rodea el tronco por el lado más corto
    const dx = v.x - u.x, dz = v.z - u.z, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, -(u.x * dx + u.z * dz) / l2));
    const cx = u.x + dx * t, cz = u.z + dz * t, d = Math.hypot(cx, cz);
    if (d >= R_RAIZ + 1.5 || t <= 0 || t >= 1) return [];
    const l = Math.sqrt(l2), nx = d > 0.3 ? cx / d : -dz / l, nz = d > 0.3 ? cz / d : dx / l;
    const rr = R_RAIZ + 3.5;
    return [{ x: nx * rr - (dx / l) * 5, z: nz * rr - (dz / l) * 5 }, { x: nx * rr + (dx / l) * 5, z: nz * rr + (dz / l) * 5 }];
  }
  // ¿se puede ir derecho? (sin cruzar locales, el estanque ni el auditorio): así se sale por detrás de los locales
  function libre(u, v) {
    if (cerca(u, v) < R.agua + 3) return false;
    const L = Math.hypot(v.x - u.x, v.z - u.z), n = Math.ceil(L / 0.8);
    for (let i = 0; i <= n; i++) {
      const x = u.x + ((v.x - u.x) * i) / n, z = u.z + ((v.z - u.z) * i) / n;
      if (locales.some((Lc) => { const p = Lc.aLocal(x, z); const h = Lc.huella; return Math.abs(p.x) < h.x + 0.9 && p.z > h.z0 - 0.9 && p.z < h.z1 + 0.9; })) return false;
      if (z < AUD.z + 2 && Math.abs(x) < AUD.r1 + 3 && z > AUD.fondo - 2) return false;
      if (grandes.some((G) => { const p = G.aLocal(x, z); return Math.abs(p.x) < 11 && Math.abs(p.z) < 12.5; })) return false;
    }
    return true;
  }
  function pasos(p, q) {
    const a = reg(p), b = reg(q), out = [];
    if ((a === "anillo" && b === "fuera") || (a === "fuera" && b === "anillo")) { if (libre(p, q)) return []; }
    if (a === "isla" && b === "isla") return esquivarTronco(p, q);
    if (a === "fuera" && b === "fuera") return rodearFuera(p, q);
    let cur = p;
    if (a === "fuera") { const s = Math.sign(p.z) || 1; out.push(...rodearFuera(p, { x: 0, z: s * 97 }), { x: 0, z: s * 97 }, { x: 0, z: s * 60 }); cur = out[out.length - 1]; }
    if (a === "isla") {
      const meta = b === "fuera" ? ((Math.sign(q.z) || 1) * Math.PI) / 2 : Math.atan2(q.z, q.x), bb = puenteHacia(meta);
      out.push(...esquivarTronco(p, enAng(15, bb)), enAng(15, bb), enAng(34, bb)); cur = out[out.length - 1];
    }
    let fin = [], meta = q;
    if (b === "isla") { const bb = puenteHacia(Math.atan2(cur.z, cur.x)); meta = enAng(34, bb); fin = [meta, enAng(15, bb), ...esquivarTronco(enAng(15, bb), q)]; }
    else if (b === "fuera") { const s = Math.sign(q.z) || 1; meta = { x: 0, z: s * 60 }; fin = [meta, { x: 0, z: s * 97 }, ...rodearFuera({ x: 0, z: s * 97 }, q)]; }
    if (a === "anillo" || a === "isla" || a === "fuera") out.push(...rodear(cur, meta));
    out.push(...fin);
    return out;
  }
  function lugarAlAzar(r = Math.random) {
    const k = r();
    if (k < 0.2) return enAng(6.5 + r() * 10, r() * Math.PI * 2);
    if (k < 0.42) return enAng(34 + r() * 26, r() * Math.PI * 2);
    // dentro de un local: a un lado del monolito
    if (k < 0.7) { const L = locales[Math.floor(r() * locales.length)]; return L.aMundo((r() < 0.5 ? -1 : 1) * (L.mono.w / 2 + 0.7 + r() * 1.1), (r() - 0.5) * (L.T.D - 6)); }
    if (k < 0.8) { const d = AUD.r0 + AUD.huella * (Math.floor(r() * 9) + 0.5), t = (0.08 + r() * 0.84) * Math.PI; return { x: AUD.x - Math.cos(t) * d, z: AUD.z + Math.sin(t) * d }; }
    if (k < 0.87) { for (let i = 0; i < 8; i++) { const x = (r() - 0.5) * 90, z = 114 + r() * 40, a = Math.atan2(z, x); if (Math.hypot(x, z) < COSTA(a) + VADO(a) - 1 && !enMuelle(x, z)) return { x, z }; } return { x: 12, z: 118 }; }
    if (k < 0.92) { const c = spotCojines[Math.floor(r() * spotCojines.length)]; return { x: c.x, z: c.z }; }
    if (k < 0.96) return { x: (r() < 0.5 ? -1 : 1) * (22 + r() * 40), z: 94 + r() * 12 };
    return { x: 0, z: MUELLE.z0 + 4 + r() * (MUELLE.pz - MUELLE.rp - MUELLE.z0 - 6) };
  }

  // ---------- animación de pantallas ----------
  // videos que suben las marcas (panel): uno por pantalla según su lugar (principal, fachada, atrás, terraza o costado), un
  // <video> por archivo compartido entre pantallas; suena solo el de la pantalla que tiene el audio (app.js) y se pausa si nadie lo ve
  const vidMarca = new Map(), SLOT = { 0: 0, 3: 1, 1: 2, 2: 3 };
  function videoDe(url) {
    let vd = vidMarca.get(url);
    if (!vd) {
      vd = document.createElement("video"); Object.assign(vd, { src: url, loop: true, muted: true, playsInline: true, preload: "auto", crossOrigin: "anonymous" });
      vd.setAttribute("playsinline", ""); vd.visto = 0; vd.suena = 0; vidMarca.set(url, vd);
    }
    return vd;
  }
  // transmisión en vivo de la marca (js/vivo.js): un <video> por transmisión, con HLS; si nadie la ve en un minuto se cierra
  // (14 dic 2026) o la cámara desde el panel por Cloudflare Realtime (v.rtc: sesión y pistas; conectarRtc en vivo.js)
  function videoVivo(v) {
    const url = v.hls || "rtc:" + v.rtc?.sid;
    let vd = vidMarca.get("vivo:" + url);
    if (!vd) {
      vd = document.createElement("video"); Object.assign(vd, { muted: true, playsInline: true, autoplay: true, crossOrigin: "anonymous" });
      vd.setAttribute("playsinline", ""); vd.visto = performance.now(); vd.suena = 0; vd.vivo = true; vidMarca.set("vivo:" + url, vd);
      if (v.rtc) conectarRtc(vd, v.rtc); else conectarHls(vd, url);
    }
    return vd;
  }
  function videosQuietos() {
    const ahora = performance.now();
    vidMarca.forEach((vd, k) => {
      vd.muted = ahora > vd.suena; if (ahora - vd.visto > 3000 && !vd.paused) vd.pause();
      if (vd.vivo && ahora - vd.visto > 60000) { cerrarVivo(vd); vidMarca.delete(k); }
    });
  }
  // el letrero rojo de «En vivo» y el título de la transmisión, encima del cuadro
  function letreroVivo(g, w, h, m, t) {
    g.font = "700 22px Jost, system-ui, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
    const tx = "EN VIVO", ancho = g.measureText(tx).width + 44;
    g.fillStyle = "#e5484d"; g.beginPath(); g.roundRect(14, 14, ancho, 36, 18); g.fill();
    g.fillStyle = "#fff"; g.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t * 2.4)); g.beginPath(); g.arc(32, 32, 6, 0, 7); g.fill(); g.globalAlpha = 1;
    g.fillText(tx, 44, 33);
    if (m.vivo.titulo) {
      g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, h - 46, w, 46);
      g.fillStyle = "#fff"; g.font = "600 22px Jost, system-ui, sans-serif"; g.fillText(m.vivo.titulo, 16, h - 23, w - 32);
    }
  }
  // la pantalla muestra su lienzo (pt.tex) o la textura de un video; si el video no es 16:9 se recorta al centro (como cubrir)
  function usarMapa(pt, tex) {
    const mt = pt.mesh.material; if (mt.map === tex) return;
    if (tex.isVideoTexture && tex.image.videoWidth && !tex.recortado) {
      const a = tex.image.videoWidth / tex.image.videoHeight / (16 / 9); tex.recortado = true;
      if (a > 1) { tex.repeat.set(1 / a, 1); tex.offset.set((1 - 1 / a) / 2, 0); } else if (a < 1) { tex.repeat.set(1, a); tex.offset.set(0, (1 - a) / 2); }
    }
    mt.map = tex; mt.needsUpdate = true;
  }
  function pintarPantalla(pt, t) {
    if (pt.yt) { pt.vd = null; return; }   // tiene encima el video de YouTube de la marca (app.js, youtube.js)
    const g = pt.g, w = 512, h = 288, m = pt.L.m, v = pt.variante;
    pt.vivo = !!m?.vivo;
    // el set del DJ de la marca (panel, «DJ de la terraza»): la pantalla de la terraza muestra el video que suena en la fiesta
    // (js/musica.js lo toca sincronizado y su sonido es la música; aquí solo se ve)
    // (14 dic 2026) lo programado en esa pantalla le gana al set del DJ
    const vdj = pt.terraza && m?.dj?.video && !(m.programa && programaAhora(m.programa, tocaLocal(rolPantalla(pt)))) ? videosDj.get(m.dj.video) : null;
    if (vdj && vdj.readyState >= 2) {
      if (!vdj.tex) { vdj.tex = new THREE.VideoTexture(vdj); vdj.tex.colorSpace = THREE.SRGBColorSpace; vdj.tex.generateMipmaps = false; vdj.tex.minFilter = THREE.LinearFilter; }
      usarMapa(pt, vdj.tex); pt.vd = vdj; pt.conVideo = true; pt.fase = 0; return;
    }
    if (m?.vivo) {
      usarMapa(pt, pt.tex); pt.vd = null;
      // la marca está transmitiendo: todas las pantallas de su local muestran la transmisión
      const vd = videoVivo(m.vivo), ahora = performance.now();
      vd.visto = ahora; if (pt.sonando) { vd.suena = ahora + 600; vd.muted = false; vd.volume = pt.exterior ? 0.6 : 1; }
      if (vd.paused) vd.play().catch(() => {});
      pt.conVideo = true; pt.fase = 0;
      g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
      if (vd.readyState >= 2 && vd.videoWidth) {
        const k = Math.min(w / vd.videoWidth, h / vd.videoHeight), vw = vd.videoWidth * k, vh = vd.videoHeight * k;
        g.drawImage(vd, (w - vw) / 2, (h - vh) / 2, vw, vh);
      } else {
        g.fillStyle = hexMix(m.color, "#000000", 0.5); g.fillRect(0, 0, w, h);
        g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "600 30px Jost, system-ui, sans-serif"; g.fillText(m.nombre, w / 2, h / 2 - 18, w * 0.9);
        g.font = "500 22px Jost, system-ui, sans-serif"; g.globalAlpha = 0.8; g.fillText("Conectando con la transmisión…", w / 2, h / 2 + 22); g.globalAlpha = 1;
      }
      letreroVivo(g, w, h, m, t);
      pt.tex.needsUpdate = true; return;
    }
    // programación de pantallas (panel): a su hora, el video subido que toca en esta pantalla, en el segundo que va
    const pg = m?.programa ? programaAhora(m.programa, tocaLocal(rolPantalla(pt))) : null, pgUrl = pg?.subido ? pg.e.fuente : null;
    if (pgUrl || m?.videos?.length) {
      const vd = videoDe(pgUrl || m.videos[(SLOT[v] ?? 0) % m.videos.length]), ahora = performance.now();
      if (pgUrl) sincronizar(vd, pg.inicio);
      vd.visto = ahora; if (pt.sonando) { vd.suena = ahora + 600; vd.muted = false; vd.volume = pt.exterior ? 0.6 : 1; }
      if (vd.paused) vd.play().catch(() => {});
      pt.conVideo = true;
      if (vd.readyState >= 2) {
        // (14 dic 2026, César: los videos se veían de baja calidad) antes se copiaban a este cuadro de 512 × 288; ahora el video
        // va directo como textura a su resolución completa (una por archivo, compartida entre pantallas)
        if (!vd.tex) { vd.tex = new THREE.VideoTexture(vd); vd.tex.colorSpace = THREE.SRGBColorSpace; vd.tex.generateMipmaps = false; vd.tex.minFilter = THREE.LinearFilter; }
        usarMapa(pt, vd.tex); pt.vd = vd;
        pt.fase = vd.duration ? vd.currentTime / vd.duration : 0;
        return;
      }
    }
    usarMapa(pt, pt.tex); pt.vd = null;
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, v === 2 ? hexMix(m.color, "#1b1612", 0.4) : m.color); gr.addColorStop(1, hexMix(m.color, "#1b1612", v === 2 ? 0.75 : 0.55));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.18; g.fillStyle = "#ffffff";
    if (v === 2) for (let k = 0; k < 8; k++) g.fillRect(((k * 80 + t * 60) % (w + 80)) - 80, 0, 30, h);
    else for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(((k * 97 + t * 40 * (k % 2 ? 1 : -1)) % (w + 80)) - 40, 60 + ((k * 53) % 180), 26 + k * 9, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffffff";
    if (v === 1) {
      const p = m.productos[Math.floor(t / 2.5) % m.productos.length];
      g.font = "110px system-ui, 'Segoe UI Emoji', sans-serif"; g.fillText(p.icono, w / 2, 112 + Math.sin(t * 2) * 6);
      g.font = "600 34px Jost, system-ui, sans-serif"; g.fillText(p.nombre, w / 2, 206, w * 0.9);
      g.font = "500 26px Jost, system-ui, sans-serif"; g.fillText(p.precio, w / 2, 244);
    } else if (v === 2) {
      g.font = "600 30px Jost, system-ui, sans-serif"; g.fillText("Así lo hacemos", w / 2, 70);
      g.font = "96px system-ui, 'Segoe UI Emoji', sans-serif"; g.fillText(m.icono, w / 2, 160);
      g.font = "500 24px Jost, system-ui, sans-serif"; g.fillText(m.lema, w / 2, 236, w * 0.9);
    } else {
      g.font = "92px system-ui, 'Segoe UI Emoji', sans-serif"; g.fillText(m.icono, w / 2, 96 + Math.sin(t * 2) * 6);
      g.font = "600 40px Jost, system-ui, sans-serif"; g.fillText(m.nombre, w / 2, 178, w * 0.9);
      g.font = "500 24px Jost, system-ui, sans-serif"; g.fillText(v === 3 ? "Entra al local ▶" : m.frases[Math.floor(t / 3) % m.frases.length], w / 2, 220, w * 0.9);
    }
    g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(0, h - 8, w, 8); pt.fase = ((t + pt.nota) % 9) / 9; g.fillStyle = "#ffffff"; g.fillRect(0, h - 8, w * pt.fase, 8);
    g.font = "26px system-ui, 'Segoe UI Emoji', sans-serif"; g.textAlign = "right"; g.fillText(pt.sonando ? "🔊" : "🔇", w - 14, 26);
    pt.tex.needsUpdate = true;
  }
  function pintarEvento(t) {
    const g = ev.canvas.getContext("2d"), w = 640, h = 360;
    const an = evento.anuncio || evento.vivo;   // vivo: la conferencia en YouTube o Facebook (app.js); anuncio: el milagro
    // (14 dic 2026, César: decía «Evento de prueba» y «EN VIVO» sin evento) sin nada al aire: el sello del Summit en verde selva
    const gr = g.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h / 2, w * 0.62); gr.addColorStop(0, "#1d4a35"); gr.addColorStop(1, "#08180f");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(201,162,90,.55)"; g.lineWidth = 2; g.strokeRect(14, 14, w - 28, h - 28);
    g.textAlign = "center"; g.textBaseline = "middle";
    if (!an) {
      const d = 190, y = 26 + Math.sin(t * 0.8) * 4;
      if (texSello.image?.complete && texSello.image.naturalWidth) g.drawImage(texSello.image, (w - d) / 2, y, d, d);
      g.fillStyle = "#e3c27a"; g.font = "600 30px Cinzel, Georgia, serif"; g.fillText("WELLNESS BUSINESS SUMMIT", w / 2, 252, w * 0.9);
      g.fillStyle = "#e9dcc8"; g.font = "italic 22px 'Cormorant Garamond', Georgia, serif"; g.fillText("Powered by Vórtice VR", w / 2, 290);
      // un destello que cruza despacio
      const x = ((t * 90) % (w + 300)) - 150, br = g.createLinearGradient(x - 80, 0, x + 80, 0);
      br.addColorStop(0, "rgba(255,240,200,0)"); br.addColorStop(0.5, "rgba(255,240,200,.10)"); br.addColorStop(1, "rgba(255,240,200,0)");
      g.fillStyle = br; g.fillRect(0, 0, w, h);
    } else {
      if (texSello.image?.complete && texSello.image.naturalWidth) g.drawImage(texSello.image, w / 2 - 45, 34, 90, 90);
      if (an.enVivo) {
        g.fillStyle = Math.floor(t * 1.5) % 2 ? "#e04848" : "#7a2a2a"; g.beginPath(); g.arc(44, 44, 10, 0, 7); g.fill();
        g.fillStyle = "#ffffff"; g.textAlign = "left"; g.font = "600 24px Jost, system-ui, sans-serif"; g.fillText("EN VIVO", 62, 45); g.textAlign = "center";
      }
      g.fillStyle = "#ffffff"; g.font = "600 40px Cinzel, Georgia, serif"; g.fillText(an.titulo, w / 2, 190, w * 0.9);
      g.fillStyle = "#e9dcc8"; g.font = "italic 26px 'Cormorant Garamond', Georgia, serif"; g.fillText(an.sub, w / 2, 240, w * 0.9);
    }
    ev.tex.needsUpdate = true;
  }
  let reloj = 0, relojCarga = 1;
  const vista = new THREE.Frustum(), mVista = new THREE.Matrix4(), esfera = new THREE.Sphere(), vPt = new THREE.Vector3();
  let turno = 0;
  function animar(t, dt, yo, camara, ritmo = 12) {
    tiempoAgua.value = t; mirador.update(t); capullos.actualizar();
    luzPuentes(dt, yo, uLuz.value);
    for (let i = 0; i < sprites.length; i++) { const sp = sprites[i]; sp.position.y = sp.userData.y0 + Math.sin(t * 0.9 + i * 1.7) * 0.07; }
    if (portadaMedallon) portadaMedallon.rotation.y = Math.sin(t * 0.6) * 0.05;
    matPozo.opacity = 0.55 + Math.sin(t * 2.2) * 0.2;
    reloj += dt; relojCarga += dt;
    if (relojCarga > 0.5) {
      relojCarga = 0;
      let n = 0;   // hasta 2 por vez para que no se trabe
      for (const L of locales) { const d = Math.hypot(yo.x - L.x, yo.z - L.z); if (!L.listo && d < 55 && n < 1) { construir(L); n++; } else if (L.listo && d > 85) liberar(L); }
      for (const G of grandes) for (const L of G.niveles) { const d = Math.hypot(yo.x - G.x, yo.z - G.z); if (!L.listo && d < 45 && n < 1) { construir(L); n++; } else if (L.listo && d > 80) liberar(L); }   // uno por vez: si corres no se traba
    }
    pantAud.visible = Math.hypot(yo.x, yo.z - PZ) < 190;
    pantSpot.visible = Math.hypot(yo.x - spotMira.x, yo.z - spotMira.z) < 50;
    videosQuietos();
    if (reloj < 1 / ritmo) return;                 // las pantallas se redibujan a 12 cuadros por segundo (en VR a 6)
    reloj = 0;
    if (Math.hypot(yo.x - AUD.x, yo.z - AUD.z) < 190 || Math.hypot(yo.x - spotCentro.x, yo.z - spotCentro.z) < 60) pintarEvento(t);
    // el video programado de cada sala (panel → Programación del Summit), como textura propia y sincronizado para todos
    for (const [id, mesh] of Object.entries(evento.pantallas)) {
      const p = evento.programa[id]; let map = ev.tex; evento.vids[id] = null;
      if (p && mesh.visible) {
        const vd = videoDe(p.url), ahora = performance.now();
        vd.visto = ahora; if (p.sonar) { vd.suena = ahora + 600; vd.muted = false; vd.volume = 1; }
        sincronizar(vd, p.inicio); if (vd.paused) vd.play().catch(() => {});
        if (vd.readyState >= 2) { if (!vd.tex) { vd.tex = new THREE.VideoTexture(vd); vd.tex.colorSpace = THREE.SRGBColorSpace; vd.tex.generateMipmaps = false; vd.tex.minFilter = THREE.LinearFilter; } map = vd.tex; evento.vids[id] = vd; }
      }
      const mt = mesh.userData.matYt || mesh.material;   // con YouTube encima la pantalla es un hueco (youtube.js): se cambia la guardada
      if (mt.map !== map) { mt.map = map; mt.needsUpdate = true; }
    }
    // cada pantalla cuesta subir su imagen: las que están en cámara, las cercanas a 12 cuadros por segundo y las de más
    // lejos a 4; de adentro de un local solo si estás en él. Las demás se quedan con su último cuadro.
    turno++;
    if (camara) { mVista.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse); vista.setFromProjectionMatrix(mVista); }
    const dentroDe = locales.find((L) => L.dentro(yo.x, yo.z));
    for (const pt of pantallas) {
      if (pt.grande || pt.micro) { pintarPantalla(pt, t); continue; }   // abierta en pantalla completa (app.js)
      const d = Math.hypot(yo.x - pt.L.x, yo.z - pt.L.z);
      if (pt.exterior ? d > 55 : pt.L !== dentroDe && d > 14) continue;
      if (d > 22 && turno % 3) continue;
      if (camara) { pt.mesh.getWorldPosition(vPt); esfera.set(vPt, pt.mesh.geometry.parameters.width * 0.6); if (!vista.intersectsSphere(esfera)) continue; }
      pintarPantalla(pt, t);
    }
  }
  pintarEvento(0); pantallas.forEach((pt) => pintarPantalla(pt, 0));

  // ---------- destinos del botón «🧭 Ir a»: dónde apareces y hacia dónde miras ----------
  const destinos = (() => {
    const d = (icono, nombre, x, z, tx, tz, extra = {}) => ({ icono, nombre, x, z, yaw: Math.atan2(-(tx - x), -(tz - z)), ...extra });
    const spotVer = spotG.localToWorld(new THREE.Vector3(0, 0, 7));
    // 13 dic 2026 (César): sin bienvenida ni muelle; las galerías son un solo lugar (te deja en una al azar, en medio); los grandes
    // pabellones van en Marcas; el auditorio es el principal y brilla
    const galerias = GAL.centros.map(([c, nombre]) => { const p = enAng(54, c), q = enAng(80, c); return d("", nombre, p.x, p.z, q.x, q.z); });
    return [
      d("", "Auditorio WBS · Escenario principal", AUD.x + 4.5, AUD.z + AUD.r1 + 2.5, AUD.x, AUD.fondo, { estrella: true }),
      d("", "Escenario Wellness", spotVer.x, spotVer.z, spotMira.x, spotMira.z),
      ...PISTAS.map((P) => d("", `${P.nombre} · Música todo el día`, P.x + P.llegar[0], P.z + P.llegar[1], P.x, P.z)),
      { ...galerias[0], nombre: "Galerías · Locales de las marcas", opciones: galerias },
      d("", "Árbol de la vida", 0, R.isla - 3, 0, 0),
      d("", "Mirador del árbol", mirador.destino.x, mirador.destino.z, mirador.destino.x * 4, mirador.destino.z * 4, { y: mirador.destino.y }),
    ];
  })();

  return { capullos, agenda, trepables, asientoCerca, grandes, GRAN, GAL, cuerpos, interior, mirador, destinos, arbol, piezasListas: Promise.all([piezasListas, ...cargasFachada]), cielo, pintarCielo, nubes, mar, fondoMar, matAgua: mat(C.agua), faroles, evento, suelo, altura, asiento, asientoPara, solidos, muros, clic, locales, pantallas, zonaDe, pasos, lugarAlAzar, animar, rearreglar, pintarPantalla, construir };
}
