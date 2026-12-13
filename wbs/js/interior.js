// Interior de los locales: cada uno como un pabellón de autor estilo Tulum (concepto aprobado por César el 7 dic 2026 en
// docs/meshy/mundo-wc/locales/interior/concepto-normal-1.png y concepto-pro-1.png).
//   fondo     la pantalla dentro de un nicho de chukum con luz escondida, entre dos celosías de barro calado con luz detrás;
//             en el Pro, una escalinata de travertino con luz bajo cada escalón
//   lados     nichos de medio punto excavados en un muro grueso, con repisas de tzalam y fondo de luz cálida (ahí va la vitrina);
//             en el Pro, una segunda fila de nichos con el árbol de la vida pintado y velas
//   centro    monolito de piedra con el logo de la marca, un frasco y un jarrón con buganvilias, sobre un tapete tejido con
//             flores de Metepec; encima, un tragaluz (en el Pro, una cúpula con óculo) que deja caer un haz de luz
//   techo     lámparas colgantes de palma tejida y de barro calado (en el Pro, una grande y escultural bajo la cúpula)
//   vida      macetones de barro con palmas y monstera (en el Pro, un olivo) y dos bancas curvas de chukum con cojines de lino
// Las piezas fijas se unen por material con las demás (userData.est) y las repetidas (lámparas, plantas, jarrones) son
// InstancedMesh para los 20 locales: casi no suman dibujos. El tragaluz y la cúpula cuelgan bajo la losa (el techo de palma
// de Meshy tiene panza y taparía un hueco).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const az = (a, b) => a + Math.random() * (b - a);
const ROSAS = ["#c8267a", "#e0458f", "#d63a8c", "#b81f6a"], VERDES = ["#4f7a3c", "#5f8f4a", "#46703a"];

// ---------- texturas dibujadas (una sola vez) ----------
function lienzo(w, h, dibujar, { repetir = false } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; dibujar(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function flor(g, x, y, r, color, n = 6) {
  g.fillStyle = color;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2; g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.3, a, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = "#f3d27a"; g.beginPath(); g.arc(x, y, r * 0.28, 0, Math.PI * 2); g.fill();
}
function hoja(g, x, y, l, a, color) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = color; g.beginPath();
  g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.28, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.28, 0, 0); g.fill(); g.restore();
}
// tapete tejido de lana estilo telar de Teotitlán: cada celda es una puntada (se ve el tejido), greca escalonada en la
// orilla, rombos escalonados concéntricos al centro y flecos en las puntas. Colores de tinte natural que van con la
// caliza, el oro y la teca: crema, ocre, terracota, carbón y salvia.
const texTapete = () => lienzo(1024, 704, (g, w, h) => {
  const P = 8, nx = w / P, ny = h / P, F = 5;   // F: filas de fleco en cada punta
  const COL = { c: [232, 220, 196], o: [196, 148, 74], t: [164, 84, 56], k: [58, 47, 41], s: [125, 136, 102], r: [208, 182, 140] };
  const celda = (i, j) => {
    const y = j - F, alto = ny - 2 * F, x = i;
    if (y < 0 || y >= alto) return null;
    const bx = Math.min(x, nx - 1 - x), by = Math.min(y, alto - 1 - y), b = Math.min(bx, by);
    if (b < 2) return "k";                                     // orilla oscura
    if (b === 2) return "o";
    if (b < 11) {                                              // banda con greca escalonada (zigzag de dos puntadas)
      const u = by < bx ? x : y, v = b - 3, t = ((u % 14) + 14) % 14, z = t < 7 ? t : 14 - t;
      if (v === z || v === z - 1) return "t";
      if ((v === 0 || v === 7) ) return "r";
      if (v > z + 1 && (u % 7 === 3) && v === 6) return "k";
      return "c";
    }
    if (b === 11) return "k";
    if (b === 12) return "o";
    // campo: rombos escalonados concéntricos (uno grande al centro y dos a los lados)
    const cy = alto / 2 - 0.5, rombo = (cx, ax) => Math.abs(x - cx) / ax + Math.abs(y - cy);
    const d0 = rombo(nx / 2 - 0.5, 1.15), d1 = Math.min(rombo(nx * 0.2, 1.15), rombo(nx * 0.8 - 1, 1.15));
    if (d0 < 28) { const k = Math.floor(d0 / 3); return ["t", "o", "k", "c", "t", "s", "c", "o", "k", "c"][k]; }
    if (d1 < 14) { const k = Math.floor(d1 / 3); return ["s", "c", "t", "o", "k"][k]; }
    if ((x + y) % 6 === 0 && (x - y) % 6 === 0) return "t";   // puntitos
    return "r";
  };
  g.clearRect(0, 0, w, h);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = celda(i, j);
    if (!c) {   // flecos: hilos crema que cuelgan de la urdimbre
      if (i % 2 === 0) { g.fillStyle = "rgb(226,212,184)"; g.fillRect(i * P + 2, j * P, 3, P); }
      continue;
    }
    const [r, gg, b] = COL[c], k = 0.92 + Math.random() * 0.14;
    g.fillStyle = `rgb(${Math.round(r * k)},${Math.round(gg * k)},${Math.round(b * k)})`; g.fillRect(i * P, j * P, P, P);
    g.fillStyle = "rgba(255,255,255,.10)"; g.fillRect(i * P, j * P, P, 2);          // la puntada: luz arriba, sombra abajo
    g.fillStyle = "rgba(0,0,0,.16)"; g.fillRect(i * P, j * P + P - 2, P, 2);
    g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(i * P + P - 1, j * P, 1, P);
  }
});
// celosía de barro calado: cuadrifolios y rombos (los huecos son transparentes)
const texCelosia = () => lienzo(128, 256, (g, w, h) => {
  g.fillStyle = "#b8774f"; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "destination-out";
  // una flor calada grande por celda (8 pétalos y centro abierto) y rombos chicos en las esquinas
  for (let y = 32; y < h; y += 64) for (let x = 32; x < w; x += 64) {
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * 15, y + Math.sin(a) * 15, 9, 4.5, a, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
    for (const [dx, dy] of [[-32, -32], [32, -32], [-32, 32], [32, 32]]) { g.beginPath(); g.moveTo(x + dx, y + dy - 7); g.lineTo(x + dx + 7, y + dy); g.lineTo(x + dx, y + dy + 7); g.lineTo(x + dx - 7, y + dy); g.fill(); }
  }
}, { repetir: true });
// palma tejida (lámparas): tiras en diagonal con huecos
const texTejido = () => lienzo(128, 128, (g, w, h) => {
  g.strokeStyle = "#d8b17a"; g.lineWidth = 6;
  for (let k = -w; k < w * 2; k += 14) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke();
    g.beginPath(); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke();
  }
}, { repetir: true });
// barro calado (lámparas): flores caladas
const texCalado = () => lienzo(256, 128, (g, w, h) => {
  g.fillStyle = "#c27445"; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "destination-out";
  for (let y = 22; y < h; y += 42) for (let x = (y / 42) % 2 ? 32 : 10; x < w; x += 44) {
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 5, 3, a, 0, Math.PI * 2); g.fill(); }
  }
}, { repetir: true });
// hoja de palma (alfa): raquis al centro y foliolos en diagonal
const texPalma = () => lienzo(128, 512, (g, w, h) => {
  g.strokeStyle = "#4f7a3c"; g.lineWidth = 5; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 6); g.stroke();
  for (let y = h - 30; y > 14; y -= 13) {
    const l = (w / 2 - 4) * Math.sin(((h - y) / h) * Math.PI * 0.95 + 0.15);
    for (const s of [-1, 1]) { g.strokeStyle = Math.random() < 0.5 ? "#5f8f4a" : "#4a7438"; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + s * l, y - l * 0.55); g.stroke(); }
  }
});
// hoja de monstera (alfa): corazón con cortes
const texMonstera = () => lienzo(256, 256, (g, w, h) => {
  g.fillStyle = "#3f6e36"; g.beginPath(); g.moveTo(w / 2, h - 8);
  g.bezierCurveTo(-10, h * 0.7, 10, 10, w / 2, 26); g.bezierCurveTo(w - 10, 10, w + 10, h * 0.7, w / 2, h - 8); g.fill();
  g.strokeStyle = "#5c8f48"; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h - 8); g.lineTo(w / 2, 30); g.stroke();
  g.globalCompositeOperation = "destination-out"; g.lineWidth = 7;
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const y = 70 + k * 42; g.beginPath(); g.moveTo(w / 2 + s * (w * 0.5), y - 30); g.lineTo(w / 2 + s * 34, y); g.stroke();
    g.beginPath(); g.arc(w / 2 + s * 22, y + 12, 5, 0, Math.PI * 2); g.fill();
  }
});
const degradado = (arriba, abajo) => lienzo(16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, arriba); gr.addColorStop(1, abajo); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
// haz de luz: fuerte arriba, se desvanece abajo; y suave a los lados
const texHaz = () => lienzo(64, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.75, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "destination-in";
  const gl = g.createLinearGradient(0, 0, w, 0); gl.addColorStop(0, "rgba(0,0,0,.25)"); gl.addColorStop(0.5, "rgba(0,0,0,1)"); gl.addColorStop(1, "rgba(0,0,0,.25)");
  g.fillStyle = gl; g.fillRect(0, 0, w, h);
});
const texCharco = () => lienzo(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.55, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });

// ---------- geometrías ----------
// rectángulo con esquinas redondas en un Shape o Path
export function rectRedondo(p, x0, y0, x1, y1, r) {
  p.moveTo(x0 + r, y0); p.lineTo(x1 - r, y0); p.quadraticCurveTo(x1, y0, x1, y0 + r); p.lineTo(x1, y1 - r); p.quadraticCurveTo(x1, y1, x1 - r, y1);
  p.lineTo(x0 + r, y1); p.quadraticCurveTo(x0, y1, x0, y1 - r); p.lineTo(x0, y0 + r); p.quadraticCurveTo(x0, y0, x0 + r, y0); return p;
}
// hueco de medio punto (para los nichos), en sentido contrario al contorno
function arcoPath(x0, x1, y0, yS) {
  const p = new THREE.Path(), r = (x1 - x0) / 2;
  p.moveTo(x0, y0); p.lineTo(x0, yS); p.absarc(x0 + r, yS, r, Math.PI, 0, true); p.lineTo(x1, y0); p.lineTo(x0, y0); return p;
}
const extruir = (forma, fondo, tam = 3) => {
  const geo = new THREE.ExtrudeGeometry(forma, { depth: fondo, bevelEnabled: false, curveSegments: 10 }), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tam, uv.getY(i) / tam);
  return geo;
};
// monolito de piedra caliza: caja desportillada, de base en y 0 y medidas 1 × 1 × 1 (se escala)
function geoMonolito() {
  const geo = new THREE.BoxGeometry(1, 1, 1, 8, 4, 6), p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 9.1 + v.z * 4.3) * 0.5 + Math.sin(v.y * 11.7 + v.x * 5.1) * 0.35 + Math.sin(v.z * 13.3 - v.y * 7.2) * 0.3;
    if (v.y < 0.49) { v.x *= 1 + n * 0.06; v.z *= 1 + n * 0.11; if (v.y > -0.49) v.y += n * 0.03; }
    else v.y += n * 0.006;
    if (v.y > 0.25) { const k = (v.y - 0.25) / 0.25; v.x *= 1 - k * 0.035; v.z *= 1 - k * 0.07; }
    p.setXYZ(i, v.x, v.y + 0.5, v.z);
  }
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 0.8);
  geo.computeVertexNormals(); return geo;
}
// sector de anillo extruido (bancas curvas): centro (0,0), en el plano x-z, de alto h con la base en y 0
function geoSector(r0, r1, a0, a1, h) {
  const s = new THREE.Shape();
  s.moveTo(r1 * Math.cos(a0), r1 * Math.sin(a0)); s.absarc(0, 0, r1, a0, a1, false);
  s.lineTo(r0 * Math.cos(a1), r0 * Math.sin(a1)); s.absarc(0, 0, r0, a1, a0, true);
  const geo = extruir(s, h, 1.5); geo.rotateX(Math.PI / 2); geo.translate(0, h, 0); return geo;   // (x, y) → (x, -prof, y)
}
const torno = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
// hoja plana que se dobla hacia abajo (palma) o se ahueca (monstera); base en el origen, crece en +y
function geoHoja(ancho, largo, curva, segs = 6) {
  const geo = new THREE.PlaneGeometry(ancho, largo, 2, segs); geo.translate(0, largo / 2, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / largo, x = p.getX(i) / (ancho / 2); p.setZ(i, -curva * largo * y * y + Math.abs(x) * ancho * 0.12); }
  geo.computeVertexNormals(); return geo;
}

export function crearInterior({ scene, sombras, ligero, matMuro, matPisoLocal, matMadera, mat, caja, solidoInv, logo, texMural, C }) {
  // ---------- materiales (compartidos por los 20 locales; nunca se liberan) ----------
  const tex = { celosia: texCelosia(), tejido: texTejido(), calado: texCalado(), palma: texPalma(), monstera: texMonstera() };
  const m = {
    tapete: (() => { const t = texTapete(); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.2, alphaTest: 0.5, roughness: 1 }); })(),
    piedra: new THREE.MeshStandardMaterial({ map: matPisoLocal.map, color: "#e3d3b6", roughness: 0.95 }),
    celosia: new THREE.MeshStandardMaterial({ map: tex.celosia, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, emissive: "#ff9a52", emissiveMap: tex.celosia, emissiveIntensity: 0.18 }),
    luzCelosia: new THREE.MeshBasicMaterial({ color: "#ffbf73" }),
    marcoLuz: new THREE.MeshBasicMaterial({ map: degradado("#ffd9a0", "#f6c37e") }),
    cielo: new THREE.MeshBasicMaterial({ color: "#eef8ff" }),
    haz: new THREE.MeshBasicMaterial({ map: texHaz(), color: "#fff1d0", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.3 }),
    charco: new THREE.MeshBasicMaterial({ map: texCharco(), color: "#ffe2b0", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35, polygonOffset: true, polygonOffsetFactor: -3 }),
    tejido: new THREE.MeshStandardMaterial({ map: tex.tejido, alphaTest: 0.45, side: THREE.DoubleSide, color: "#ecc890", roughness: 0.9, emissive: "#ffae58", emissiveMap: tex.tejido, emissiveIntensity: 0.45 }),
    calado: new THREE.MeshStandardMaterial({ map: tex.calado, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, emissive: "#ff9246", emissiveMap: tex.calado, emissiveIntensity: 0.4 }),
    foco: new THREE.MeshBasicMaterial({ color: "#ffe3b0" }),
    cuerda: new THREE.MeshStandardMaterial({ color: "#3d3128", roughness: 1 }),
    barro: new THREE.MeshStandardMaterial({ color: "#b8704a", roughness: 0.95 }),
    palma: new THREE.MeshStandardMaterial({ map: tex.palma, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }),
    monstera: new THREE.MeshStandardMaterial({ map: tex.monstera, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }),
    tallo: new THREE.MeshStandardMaterial({ color: "#5b7d3f", roughness: 0.9 }),
    tronco: new THREE.MeshStandardMaterial({ color: "#7d6a55", roughness: 1 }),
    ramaje: new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }),
    flores: new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
    lino: new THREE.MeshStandardMaterial({ color: "#f1e9dc", roughness: 1 }),
    ambar: new THREE.MeshStandardMaterial({ color: "#a35d1c", roughness: 0.25, metalness: 0.1 }),
    tapa: new THREE.MeshStandardMaterial({ color: "#2f2620", roughness: 0.6 }),
    // nichos de los lados (se arman al acercarte)
    fondoNicho: new THREE.MeshBasicMaterial({ map: degradado("#f8d9a6", "#efdcc0") }),
    mural: new THREE.MeshBasicMaterial({ map: texMural, color: "#efe2cf" }),
    tira: new THREE.MeshBasicMaterial({ color: "#ffd08a" }),
    tambor: new THREE.MeshStandardMaterial({ map: matMuro.map, roughness: 0.95, side: THREE.DoubleSide }),
    cupula: new THREE.MeshStandardMaterial({ map: matMuro.map, roughness: 0.95, side: THREE.BackSide }),
    vela: new THREE.MeshStandardMaterial({ color: "#f4ead8", roughness: 0.7 }),
    llama: new THREE.MeshBasicMaterial({ color: "#ffc35a" }),
  };
  const tzalam = new THREE.MeshStandardMaterial({ map: matMadera.map, color: "#d9bf9f", roughness: 0.7 });
  const fijos = new Set([...Object.values(m), tzalam, matMuro]);
  const geoMono = geoMonolito();

  const geoPedestal = (() => { const p = [[0, 0], [0.5, 0], [0.5, 0.04], [0.44, 0.1], [0.38, 0.45], [0.42, 0.88], [0.48, 0.94], [0.5, 0.97], [0.47, 1], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)); return new THREE.LatheGeometry(p, 40); })();
  const lamparas = [], macetas = [], floreros = [];   // se instancian en armar()
  const sumar = (lista, g, x, y, z, extra = {}) => lista.push({ g, x, y, z, ...extra });

  // ---------- lo fijo de cada local ----------
  function decorar(L, im) {
    const { g, T, pro } = L, { W, D, H } = T;
    const est = (geo, mt, x, y, z, { ry = 0, rx = 0, sombra = true } = {}) => {
      const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.rotation.set(rx, ry, 0);
      o.castShadow = sombras && sombra; o.receiveShadow = sombras; o.userData.est = true; g.add(o); return o;
    };
    // --- muro del fondo: nicho de chukum para la pantalla, luz escondida y celosías ---
    const hP = (T.pant * 9) / 16, ext = 0.8, zF = -D / 2 + 0.15, fondo = 0.55;
    const ox = T.pant / 2 + ext, hx = T.pant / 2 + 0.32, hy0 = T.pantY - hP / 2 - 0.3, hy1 = Math.min(H - 0.14, T.pantY + hP / 2 + 0.3);
    const marco = new THREE.Shape(); marco.moveTo(-ox, 0); marco.lineTo(ox, 0); marco.lineTo(ox, H); marco.lineTo(-ox, H); marco.lineTo(-ox, 0);
    marco.holes.push(rectRedondo(new THREE.Path(), -hx, hy0, hx, hy1, 0.38));
    est(extruir(marco, fondo), matMuro, 0, 0, zF);
    est(new THREE.PlaneGeometry(2 * hx, hy1 - hy0), m.marcoLuz, 0, (hy0 + hy1) / 2, zF + 0.02, { sombra: false });
    const cw = pro ? 0.95 : 0.46, ch = Math.min(pro ? 7.2 : 4.9, H - 1.2), cy = pro ? 0.85 + ch / 2 : 0.55 + ch / 2;
    const geoCel = new THREE.PlaneGeometry(cw, ch), uvC = geoCel.attributes.uv;
    for (let i = 0; i < uvC.count; i++) uvC.setXY(i, (uvC.getX(i) * cw) / 0.9, (uvC.getY(i) * ch) / 1.8);
    [-1, 1].forEach((s) => {
      const x = s * (ox + 0.1 + cw / 2);
      est(new THREE.PlaneGeometry(cw - 0.06, ch - 0.06), m.luzCelosia, x, cy, zF + 0.02, { sombra: false });
      est(geoCel, m.celosia, x, cy, zF + 0.12);
      caja(cw + 0.16, 0.12, 0.3, matMuro, x, cy + ch / 2 + 0.06, zF + 0.12, { padre: g, solido: false, muro: false, tam: 2 });
      caja(cw + 0.16, 0.12, 0.3, matMuro, x, cy - ch / 2 - 0.06, zF + 0.12, { padre: g, solido: false, muro: false, tam: 2 });
    });
    // Pro: escalinata de travertino al pie del nicho, con una tira de luz bajo cada escalón
    if (pro) {
      const z0 = zF + fondo, ancho = 2 * ox;
      for (let k = 0; k < 3; k++) {
        const alto = 0.45 - k * 0.15, zc = z0 + 0.21 + k * 0.42;
        caja(ancho - k * 0.5, alto, 0.42, matPisoLocal, 0, alto / 2, zc, { padre: g, solido: false, muro: false, tam: 2.4 });
        caja(ancho - k * 0.5 - 0.2, 0.025, 0.02, m.tira, 0, alto - 0.05, zc + 0.215, { padre: g, solido: false, muro: false });
      }
      solidoInv(g, ancho, 1.3, 0, z0 + 0.63);
    }
    // --- centro: tapete, monolito y lo que va encima ---
    const mz = pro ? 0.55 : 0.2, mw = pro ? 1.25 : 1.05, mh = pro ? 0.9 : 0.85, md = mw;   // pedestal redondo de piedra

    L.mono = { z: mz, w: mw, d: md };
    const tw = pro ? 7.6 : 5.4, td = (tw * 704) / 1024;
    est(new THREE.PlaneGeometry(tw, td), m.tapete, 0, 0.066, mz, { rx: -Math.PI / 2, sombra: false });
    est(geoPedestal, m.piedra, 0, 0, mz).scale.set(mw, mh, md);
    solidoInv(g, mw * 0.8, md * 0.8, 0, mz);
    // logo de la marca en un atril de tzalam, un frasco ámbar en un plato de piedra y un jarrón con buganvilias
    caja(0.5, 0.05, 0.18, tzalam, -0.12, mh + 0.025, mz + 0.08, { padre: g, solido: false, muro: false });
    // el logo (o la imagen 1:1 que suba la marca) por los dos lados del atril
    logo(g, -0.12, mh + 0.29, mz + 0.106, 0.42, im); logo(g, -0.12, mh + 0.29, mz + 0.094, 0.42, im).rotation.y = Math.PI;
    est(new THREE.CylinderGeometry(0.13, 0.15, 0.03, 20), m.piedra, 0.28, mh + 0.015, mz + 0.05);
    est(new THREE.CylinderGeometry(0.05, 0.055, 0.18, 14), m.ambar, 0.28, mh + 0.12, mz + 0.05);
    est(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8), m.tapa, 0.28, mh + 0.235, mz + 0.05);
    // --- techo: tragaluz (normal) o cúpula con óculo (Pro), colgados bajo la losa; el haz de luz cae sobre el monolito ---
    let yLuz, rLuz;
    if (!pro) {
      const a = 1.9, e = 0.12, alto = 0.6;
      for (const s of [-1, 1]) {
        caja(a, alto, e, matMuro, 0, H - alto / 2, mz + s * (a / 2 - e / 2), { padre: g, solido: false, muro: false, tam: 2 });
        caja(e, alto, a - 2 * e, matMuro, s * (a / 2 - e / 2), H - alto / 2, mz, { padre: g, solido: false, muro: false, tam: 2 });
      }
      est(new THREE.PlaneGeometry(a - 2 * e, a - 2 * e), m.cielo, 0, H - 0.02, mz, { rx: Math.PI / 2, sombra: false });
      yLuz = H - 0.03; rLuz = ((a - 2 * e) / 2) * Math.SQRT2;
      // sin el haz visible (10 dic 2026, César: estorbaba para ver la pantalla principal); la luz sigue (SpotLight)
    } else {
      const r = Math.min(3.3, D / 2 - 0.55), alto = 1.2, y0 = H - alto, th = 0.3, ky = (alto - 0.06) / ((r - 0.02) * Math.cos(th));   // la bóveda cabe bajo la losa
      const tambor = new THREE.CylinderGeometry(r, r, alto, 48, 1, true), uvT = tambor.attributes.uv;
      for (let i = 0; i < uvT.count; i++) uvT.setXY(i, (uvT.getX(i) * 2 * Math.PI * r) / 3, (uvT.getY(i) * alto) / 3);
      est(tambor, m.tambor, 0, y0 + alto / 2, mz - 0.2);
      const cup = new THREE.SphereGeometry(r - 0.02, 48, 14, 0, Math.PI * 2, th, Math.PI / 2 - th);
      const uvS = cup.attributes.uv; for (let i = 0; i < uvS.count; i++) uvS.setXY(i, uvS.getX(i) * 6, uvS.getY(i) * 1.5);
      const cupM = est(cup, m.cupula, 0, y0, mz - 0.2); cupM.scale.set(1, ky, 1);
      const anillo = new THREE.TorusGeometry(r + 0.06, 0.12, 8, 48); est(anillo, matMuro, 0, y0, mz - 0.2, { rx: Math.PI / 2 });
      rLuz = (r - 0.02) * Math.sin(th); yLuz = y0 + (r - 0.02) * Math.cos(th) * ky;
      est(new THREE.CircleGeometry(rLuz + 0.05, 32), m.cielo, 0, yLuz + 0.01, mz - 0.2, { rx: Math.PI / 2, sombra: false });
    }
    est(new THREE.PlaneGeometry(mw * 0.95, md * 0.9), m.charco, 0, mh + 0.012, mz, { rx: -Math.PI / 2, sombra: false });
    est(new THREE.PlaneGeometry(rLuz * 3.6, rLuz * 3.2), m.charco, 0, 0.075, mz + 0.2, { rx: -Math.PI / 2, sombra: false });
    // --- lámparas colgantes (cuelgan de las vigas o de la cúpula) ---
    const yViga = H - 0.32;
    if (pro) {
      sumar(lamparas, g, 0, H - 1.55, mz - 0.2, { tipo: "grande", s: 0.7, arriba: H - 0.4 });
      sumar(lamparas, g, -W * 0.36, H - 1.4, D * 0.3, { tipo: "calado", s: 0.9, arriba: yViga });
      sumar(lamparas, g, W * 0.36, H - 1.2, D * 0.3, { tipo: "tejido", s: 1.0, arriba: yViga });
    } else {
      sumar(lamparas, g, -W * 0.26, 3.75, D * 0.2, { tipo: "tejido", s: 0.95, arriba: yViga });
      sumar(lamparas, g, W * 0.27, 3.95, -D * 0.2, { tipo: "calado", s: 0.9, arriba: yViga });
      sumar(lamparas, g, W * 0.36, 4.35, D * 0.2, { tipo: "calado", s: 0.62, arriba: yViga });
    }
    // --- macetones (separados del muro: las hojas de la palma lo atravesaban y se veían por fuera): palmas al fondo, monstera (y en el Pro un olivo) junto a la entrada ---
    const maceta = (x, z, tipo, s) => { sumar(macetas, g, x, 0, z, { tipo, s }); solidoInv(g, 0.9 * s, 0.9 * s, x, z); };
    if (pro) {
      [-1, 1].forEach((s) => maceta(s * (W / 2 - 1.15), -(D / 2 - 1.15), "palma", 0.9));
      maceta(-(W / 2 - 1.15), D / 2 - 1.15, "palma", 0.9); maceta(W / 2 - 0.85, D / 2 - 0.85, "monstera", 1.05);
      // bancas curvas de chukum con cojines de lino, mirando al monolito
      for (const [a0, a1] of [[Math.PI * 0.8, Math.PI * 1.2], [-Math.PI * 0.2, Math.PI * 0.2]]) {
        const r = W / 2 - 1.7, b = new THREE.Group(); b.position.set(0, 0, mz); g.add(b);
        const pieza = (geo, mt) => { const o = new THREE.Mesh(geo, mt); o.castShadow = o.receiveShadow = sombras; o.userData.est = true; b.add(o); return o; };
        pieza(geoSector(r - 0.32, r + 0.3, a0, a1, 0.42), matMuro);
        pieza(geoSector(r + 0.14, r + 0.34, a0, a1, 0.88), matMuro);
        pieza(geoSector(r - 0.29, r + 0.12, a0 + 0.02, a1 - 0.02, 0.1), m.lino).position.y = 0.42;
        const am = (a0 + a1) / 2, cx = r * Math.cos(am), cz = r * Math.sin(am);
        solidoInv(g, 0.8, 2 * r * Math.sin((a1 - a0) / 2), cx, mz + cz, -am);
        // lugares para sentarse (mundo.asientoCerca): de pie frente a la banca, mirando al monolito
        L.bancas ||= []; for (let a = a0 + 0.1; a < a1 - 0.05; a += 0.62 / r) L.bancas.push({ x: (r - 0.45) * Math.cos(a), z: mz + (r - 0.45) * Math.sin(a), mx: 0, mz });
      }
    } else {
      [-1, 1].forEach((s) => maceta(s * (W / 2 - 1.1), -(D / 2 - 1.1), "palma", 0.9));
      [-1, 1].forEach((s) => maceta(s * (W / 2 - 0.75), D / 2 - 0.8, "monstera", 0.85));
    }
  }

  // ---------- lo repetido de todos los locales: un dibujo por pieza ----------
  function armar() {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
    const listas = new Map();   // clave → { geo, mat, items: [[matriz, color]] }
    const poner = (clave, geo, mt, base, x, y, z, rx, ry, rz, sx, sy, sz, color) => {
      if (!listas.has(clave)) listas.set(clave, { geo, mat: mt, items: [] });
      m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, "YXZ")), s3.set(sx, sy, sz));
      listas.get(clave).items.push([base.clone().multiply(m4), color]);
    };
    const baseDe = (it) => { it.g.updateMatrixWorld(); return it.g.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(it.x, it.y, it.z)); };
    // lámparas
    const geoTejido = torno([[0.02, 0.56], [0.12, 0.54], [0.3, 0.42], [0.45, 0.2], [0.55, 0.03], [0.56, 0]], 24);
    const geoCalado = torno([[0.02, 0.5], [0.17, 0.47], [0.29, 0.37], [0.33, 0.23], [0.29, 0.09], [0.16, 0.01], [0.05, 0]], 22);
    const geoGrande = torno([[0.06, 0.92], [0.42, 0.86], [0.92, 0.62], [1.3, 0.32], [1.46, 0.12], [1.5, 0], [1.42, -0.02]], 40);
    const geoFoco = new THREE.SphereGeometry(1, 10, 8), geoCuerda = new THREE.CylinderGeometry(0.012, 0.012, 1, 5).translate(0, 0.5, 0);
    for (const l of lamparas) {
      const b = baseDe(l), [geo, mt, alto] = l.tipo === "tejido" ? [geoTejido, m.tejido, 0.56] : l.tipo === "calado" ? [geoCalado, m.calado, 0.5] : [geoGrande, m.tejido, 0.92];
      poner("lampara-" + l.tipo, geo, mt, b, 0, 0, 0, 0, Math.random() * 6, 0, l.s, l.s, l.s);
      poner("foco", geoFoco, m.foco, b, 0, alto * l.s * 0.35, 0, 0, 0, 0, 0.07 * l.s * (l.tipo === "grande" ? 2.5 : 1), 0.07 * l.s, 0.07 * l.s * (l.tipo === "grande" ? 2.5 : 1));
      const y0 = alto * l.s; poner("cuerda", geoCuerda, m.cuerda, b, 0, y0, 0, 0, 0, 0, 1, Math.max(0.05, l.arriba - l.y - y0), 1);
    }
    // macetones y plantas
    const geoMaceta = torno([[0, 0], [0.26, 0], [0.36, 0.12], [0.43, 0.36], [0.41, 0.56], [0.33, 0.73], [0.29, 0.79], [0.34, 0.83], [0.33, 0.86], [0.27, 0.86]], 22);
    const geoTierra = new THREE.CircleGeometry(0.28, 14).rotateX(-Math.PI / 2);
    const geoPalma = geoHoja(0.42, 1.5, 0.32), geoMonstera = geoHoja(0.62, 0.66, 0.18, 3), geoTallo = new THREE.CylinderGeometry(0.012, 0.016, 1, 5).translate(0, 0.5, 0);
    const geoBola = new THREE.IcosahedronGeometry(1, 0), geoTronco = new THREE.CylinderGeometry(0.05, 0.09, 1, 7).translate(0, 0.5, 0);
    for (const p of macetas) {
      const b = baseDe(p), s = p.s, alto = 0.86 * s;
      poner("maceta", geoMaceta, m.barro, b, 0, 0, 0, 0, Math.random() * 6, 0, s, s, s);
      poner("tierra", geoTierra, m.tronco, b, 0, alto - 0.04 * s, 0, 0, 0, 0, s, 1, s);
      if (p.tipo === "palma") {
        const n = 11;
        for (let k = 0; k < n; k++) {
          const a = k * 2.4 + az(-0.2, 0.2), inc = k < 3 ? az(0.15, 0.4) : az(0.55, 1.05), t = s * az(0.85, 1.2);
          poner("palma", geoPalma, m.palma, b, 0, alto, 0, inc, a, 0, t, t, t);
        }
      } else if (p.tipo === "monstera") {
        for (let k = 0; k < 8; k++) {
          const a = k * 2.4 + az(-0.3, 0.3), inc = az(0.35, 0.95), largo = s * az(0.45, 0.9);
          const dx = Math.sin(a) * Math.sin(inc) * largo, dy = Math.cos(inc) * largo, dz = Math.cos(a) * Math.sin(inc) * largo;
          poner("tallo", geoTallo, m.tallo, b, 0, alto, 0, inc, a, 0, 1, largo, 1);
          poner("monstera", geoMonstera, m.monstera, b, dx, alto + dy, dz, inc + az(0.4, 0.8), a, 0, s, s, s);
        }
      } else {   // olivo: tronco torcido y copa de bolas verde plata
        const h = 2.4 * s;
        poner("tronco", geoTronco, m.tronco, b, 0, alto - 0.05, 0, 0.12, 0, 0.08, s * 1.2, h * 0.55, s * 1.2);
        poner("tronco", geoTronco, m.tronco, b, 0.08 * s, alto + h * 0.4, 0, -0.35, 0.5, -0.3, s, h * 0.45, s);
        poner("tronco", geoTronco, m.tronco, b, -0.05 * s, alto + h * 0.42, 0, 0.3, -0.6, 0.35, s * 0.8, h * 0.4, s * 0.8);
        for (let k = 0; k < 16; k++) {
          const t = s * az(0.28, 0.45), a = Math.random() * 6.28, r = s * az(0.1, 0.65);
          poner("ramaje", geoBola, m.ramaje, b, Math.cos(a) * r, alto + h * az(0.68, 1.0), Math.sin(a) * r, 0, a, 0, t, t * 0.6, t, Math.random() < 0.5 ? "#8c9b6e" : "#7c8f62");
        }
      }
    }
    // jarrón de barro con buganvilias sobre el monolito
    const geoJarron = torno([[0, 0], [0.08, 0], [0.15, 0.08], [0.17, 0.2], [0.13, 0.32], [0.08, 0.38], [0.09, 0.42], [0.07, 0.42]], 18);
    for (const f of floreros) {
      const b = baseDe(f), s = f.s;
      poner("jarron", geoJarron, m.barro, b, 0, 0, 0, 0, 0, 0, s, s, s);
      for (let k = 0; k < 40; k++) {
        const a = Math.random() * 6.28, r = s * az(0.04, 0.4), y = s * (0.42 + az(0.02, 0.36) - r * 0.3), rosa = Math.random() < 0.75, t = s * (rosa ? az(0.045, 0.075) : az(0.03, 0.05));
        poner("flores", geoBola, m.flores, b, Math.cos(a) * r, y, Math.sin(a) * r * 0.75, Math.random() * 3, Math.random() * 3, 0, t, t * 0.8, t, rosa ? ROSAS[k % 4] : VERDES[k % 3]);
      }
    }
    const c = new THREE.Color();
    for (const [clave, { geo, mat: mt, items }] of listas) {
      const im = new THREE.InstancedMesh(geo, mt, items.length);
      items.forEach(([mm, col], k) => { im.setMatrixAt(k, mm); if (col) im.setColorAt(k, c.set(col)); });
      im.castShadow = false; im.receiveShadow = sombras;   // todo va bajo el techo: el sol no les hace sombra
      im.computeBoundingSphere(); scene.add(im);
    }
  }

  // ---------- muro grueso con nichos de medio punto (lo usa la vitrina; se arma al acercarte) ----------
  // En el marco de la pared: x a lo largo, y arriba, z hacia adentro (la cara del muro está en z 0.15).
  // Devuelve las bahías (x0, x1) para acomodar los productos.
  // unico: un solo vano de esquinas redondas (galería o videos) en vez de los nichos con repisas
  function nichos(L, p, { largo, alto, y0 }, filas, { unico = false } = {}) {
    const { H } = L.T, pro = L.pro, nb = pro ? 5 : 4, pilar = 0.45, z0 = 0.15, fondo = 0.58;
    const bw = (largo - (nb - 1) * pilar) / nb, yS = y0 + alto + 0.12, ext = largo / 2 + 0.3;
    const bahias = unico ? [] : Array.from({ length: nb }, (_, i) => { const x0 = -largo / 2 + i * (bw + pilar); return { x0, x1: x0 + bw }; });
    const forma = new THREE.Shape(); forma.moveTo(-ext, 0); forma.lineTo(ext, 0); forma.lineTo(ext, H); forma.lineTo(-ext, H); forma.lineTo(-ext, 0);
    bahias.forEach(({ x0, x1 }) => forma.holes.push(arcoPath(x0, x1, y0 - 0.1, yS)));
    const fondos = [], repisas = [], tiras = [], murales = [], velas = [], llamas = [];
    if (unico) {
      const a = largo / 2 + 0.05, y1 = Math.min(H - 0.35, y0 + alto + 0.75);
      forma.holes.push(rectRedondo(new THREE.Path(), -a, y0 - 0.3, a, y1, 0.5));
      fondos.push(new THREE.PlaneGeometry(2 * a, y1 - y0 + 0.3).translate(0, (y0 - 0.3 + y1) / 2, z0 + 0.005));
      tiras.push(new THREE.BoxGeometry(2 * a - 0.6, 0.03, 0.03).translate(0, y1 - 0.06, z0 + fondo - 0.06));
    }
    // Pro: segunda fila de nichos más chicos, con el árbol de la vida pintado y velas
    const arriba = [];
    if (pro) Array.from({ length: nb }, (_, i) => -largo / 2 + i * (bw + pilar)).forEach((x0) => { const c = x0 + bw / 2, a = bw * 0.32; arriba.push({ x0: c - a, x1: c + a, y0: yS + bw / 2 + 0.55, yS: yS + bw / 2 + 1.75 }); });
    arriba.forEach((u) => forma.holes.push(arcoPath(u.x0, u.x1, u.y0, u.yS)));
    const piezas = [];
    const muro = new THREE.Mesh(extruir(forma, fondo), matMuro); muro.position.z = z0; muro.castShadow = muro.receiveShadow = sombras; p.add(muro); piezas.push(muro);
    // fondo de luz cálida, repisas de tzalam y una tira de luz escondida bajo el arranque de cada arco
    const altoFila = alto / Math.max(1, filas);
    bahias.forEach(({ x0, x1 }) => {
      const c = (x0 + x1) / 2, w = x1 - x0, hF = yS + w / 2 - (y0 - 0.1);
      fondos.push(new THREE.PlaneGeometry(w, hF).translate(c, y0 - 0.1 + hF / 2, z0 + 0.01));
      for (let f = 0; f < filas; f++) repisas.push(new THREE.BoxGeometry(w, 0.05, fondo - 0.04).translate(c, y0 + alto - (f + 1) * altoFila - 0.025, z0 + fondo / 2));
      tiras.push(new THREE.BoxGeometry(w - 0.12, 0.03, 0.03).translate(c, yS - 0.03, z0 + fondo - 0.06));
    });
    arriba.forEach((u, i) => {
      const w = u.x1 - u.x0, hF = u.yS + w / 2 - u.y0, c = (u.x0 + u.x1) / 2, pl = new THREE.PlaneGeometry(w, hF), uv = pl.attributes.uv;
      const ua = 0.12 + (i / arriba.length) * 0.76, ub = ua + 0.76 / arriba.length;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, ua + uv.getX(k) * (ub - ua), 0.08 + uv.getY(k) * 0.84);
      murales.push(pl.translate(c, u.y0 + hF / 2, z0 + 0.01));
      repisas.push(new THREE.BoxGeometry(w, 0.05, fondo - 0.04).translate(c, u.y0 - 0.025, z0 + fondo / 2));
      [-0.28, 0, 0.24].forEach((dx, k) => {
        const h = [0.16, 0.24, 0.12][k], x = c + dx * w;
        velas.push(new THREE.CylinderGeometry(0.04, 0.04, h, 10).translate(x, u.y0 + h / 2, z0 + fondo - 0.16));
        llamas.push(new THREE.ConeGeometry(0.018, 0.06, 6).translate(x, u.y0 + h + 0.035, z0 + fondo - 0.16));
      });
    });
    const unir = (geos, mt) => { if (!geos.length) return; const o = new THREE.Mesh(mergeGeometries(geos), mt); geos.forEach((x) => x.dispose()); o.receiveShadow = sombras; p.add(o); piezas.push(o); };
    unir(fondos, m.fondoNicho); unir(repisas, tzalam); unir(tiras, m.tira); unir(murales, m.mural); unir(velas, m.vela); unir(llamas, m.llama);
    return { bahias, z: z0 + 0.12 };
  }

  // galería o videos: el mismo muro grueso con un solo vano (quedan metidos medio metro, con luz cálida)
  const vano = (L, p, pared) => nichos(L, p, pared, 0, { unico: true });
  // luz del local donde estás: una cálida que llena el cuarto y otra que cae del tragaluz al monolito. Siempre existen
  // (encenderlas o apagarlas no recompila los materiales); se mueven al local donde entras y se desvanecen al salir.
  const calida = new THREE.PointLight("#ffc98c", 0, 16, 1.6), haz = new THREE.SpotLight("#fff0d6", 0, 14, 0.42, 0.6, 1.2);
  scene.add(calida, haz, haz.target);
  let enLocal = null, k = 0, nocheN = 0;
  function alumbrar(L, dt) {
    if (L && L !== enLocal) { enLocal = L; k = 0; }
    k = Math.min(1, Math.max(0, k + (L ? dt * 2 : -dt * 2)));
    if (!enLocal) return;
    const { H } = enLocal.T, z = enLocal.mono.z, a = (lx, y, lz) => { const p = enLocal.aMundo(lx, lz); return [p.x, y, p.z]; };
    calida.position.set(...a(0, H - 1.6, 1.2)); calida.intensity = k * (enLocal.pro ? 34 : 22) * (1 - nocheN * 0.45);   // de noche más tenue: que luzca el producto
    haz.position.set(...a(0, H - 0.1, z)); haz.target.position.set(...a(0, 0, z)); haz.target.updateMatrixWorld();
    haz.intensity = k * (enLocal.pro ? 70 : 45) * (1 - nocheN * 0.85);
    if (k === 0) enLocal = null;
  }
  // de noche: el haz se apaga, el cielo del tragaluz oscurece y las lámparas encienden más
  const cieloDia = new THREE.Color("#eef8ff"), cieloNoche = new THREE.Color("#2a3858"), blanco = new THREE.Color("#ffffff"), penumbra = new THREE.Color("#8a7660");
  function noche(n) {
    nocheN = n;
    m.haz.opacity = 0.3 * (1 - n) + 0.04; m.charco.opacity = 0.35 * (1 - n) + 0.12;
    m.cielo.color.copy(cieloDia).lerp(cieloNoche, n);
    m.tejido.emissiveIntensity = 0.45 + n * 0.35; m.calado.emissiveIntensity = 0.4 + n * 0.35; m.celosia.emissiveIntensity = 0.18 + n * 0.15;
    // la luz escondida de nichos y marco de la pantalla baja de noche (si no, todo se ve lavado y el producto no resalta)
    m.fondoNicho.color.copy(blanco).lerp(penumbra, n); m.marcoLuz.color.copy(blanco).lerp(penumbra, n * 0.7); m.mural.color.set("#efe2cf").lerp(penumbra, n * 0.6);
  }

  return { decorar, armar, nichos, vano, noche, alumbrar, fijos, mats: m };
}
