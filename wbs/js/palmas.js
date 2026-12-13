// Wellness Business Summit: palmas cocoteras de código, ligeras pero con volumen (no planos).
// Tronco curvo y afilado con anillos; corona de pencas arqueadas, dobladas en V, con foliolos calados (textura con transparencia);
// cocos. Tres variantes (alto e inclinación); cada una son dos InstancedMesh (tronco y corona): 6 dibujos para todas las palmas.
// Las pencas se mecen con el viento en el sombreador (cada palma con su fase).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

function lienzo(w, h, dibujar, repetir = false) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; dibujar(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const rnd = ((s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296))(11);

// penca: el raquis al centro (u 0.5) y los foliolos hacia las orillas, inclinados hacia la punta (v 1 = punta, arriba del lienzo)
const texPenca = () => lienzo(256, 512, (g, w, h) => {
  g.lineCap = "round";
  for (let y = h - 6; y > 4; y -= 6.5) {
    const t = 1 - y / h;
    [-1, 1].forEach((s) => {
      const verde = ["#4f7f34", "#5b8c3b", "#467330", "#679845"][Math.floor(rnd() * 4)];
      g.strokeStyle = verde; g.lineWidth = 4.2 - t * 1.6;
      const largo = w * 0.49, x1 = w / 2 + s * largo, y1 = y - 34 - rnd() * 10;
      g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * largo * 0.5, y - 8, x1, y1 + rnd() * 10); g.stroke();
    });
  }
  g.strokeStyle = "#8a8a46"; g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
});
// tronco: gris café con anillos (cicatrices de las pencas)
const texTronco = () => lienzo(64, 64, (g, w, h) => {
  g.fillStyle = "#9a8670"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? "70,58,46" : "190,176,156"},${0.12 + rnd() * 0.15})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1); }
  g.fillStyle = "rgba(60,48,38,.55)"; g.fillRect(0, h - 9, w, 5);
  g.fillStyle = "rgba(210,196,176,.35)"; g.fillRect(0, h - 4, w, 3);
}, true);

// una penca a lo largo de +x desde el origen: sube (arco), cae hacia la punta (caida) y se dobla en V (pliegue)
function penca(largo, ancho, arco, caida, pliegue, n = 9) {
  const pos = [], uv = [], brazo = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = largo * t, y = arco * 4 * t * (1 - t) * 0.5 + arco * t * 0.3 - caida * t * t;
    const w = ancho * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.95)), 0.7) * (1 - t * 0.35), d = Math.hypot(x, y);
    pos.push(x, y - pliegue * w, -w / 2, x, y, 0, x, y - pliegue * w, w / 2);
    uv.push(0, t, 0.5, t, 1, t);
    brazo.push(d, d, d);
  }
  for (let i = 0; i < n; i++) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aBrazo", new THREE.Float32BufferAttribute(brazo, 1)); geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
const pintar = (geo, color) => { const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); geo.setAttribute("color", new THREE.BufferAttribute(a, 3)); return geo; };

// una variante: tronco de alto `alto` que se inclina `incl` metros hacia +x, y su corona
function variante(alto, incl, nPencas) {
  const curva = new THREE.CatmullRomCurve3([0, 0.33, 0.66, 1].map((t) => new THREE.Vector3(incl * t * t, alto * t, 0)));
  const SEG = 12, RAD = 7, tronco = new THREE.TubeGeometry(curva, SEG, 0.17, RAD, false);
  const p = tronco.attributes.position, uv = tronco.attributes.uv, c = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG, k = (1.2 - t * 0.45) * (t < 0.08 ? 1 + (0.08 - t) * 5 : 1); curva.getPoint(t, c);
    for (let j = 0; j <= RAD; j++) { const v = i * (RAD + 1) + j; q.fromBufferAttribute(p, v).sub(c).multiplyScalar(k).add(c); p.setXYZ(v, q.x, q.y, q.z); uv.setXY(v, j / RAD, (t * alto) / 0.32); }
  }
  tronco.computeVertexNormals();
  const cima = curva.getPoint(1), partes = [];
  for (let k = 0; k < nPencas; k++) {
    const capa = k % 3, az = (k / nPencas) * Math.PI * 2 + rnd() * 0.4;
    // capa 0: pencas jóvenes, más paradas; 1: abiertas; 2: viejas, colgando
    const [largo, arco, caida, alza, color] = [[3.0, 1.1, 0.5, 0.55, "#ffffff"], [3.6, 0.9, 1.5, 0.15, "#f1f5e4"], [3.3, 0.5, 2.3, -0.2, "#e2dcb0"]][capa];
    const g = penca(largo * (0.9 + rnd() * 0.2), 1.05, arco, caida, 0.22);
    g.rotateZ(alza + (rnd() - 0.5) * 0.15); g.rotateY(az); g.translate(cima.x, cima.y, cima.z);
    partes.push(pintar(g, color));
  }
  // cocos bajo la corona (la uv apunta al raquis, que es opaco)
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2, g = new THREE.IcosahedronGeometry(0.14, 0).toNonIndexed();
    g.translate(cima.x + Math.cos(a) * 0.22, cima.y - 0.28 - (k % 2) * 0.1, cima.z + Math.sin(a) * 0.22);
    const n = g.attributes.position.count; g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(n * 2).fill(0.5), 2));
    g.setAttribute("aBrazo", new THREE.Float32BufferAttribute(new Float32Array(n), 1)); g.deleteAttribute("normal"); g.computeVertexNormals();
    partes.push(pintar(g, "#8a7a3a"));
  }
  const corona = mergeGeometries(partes.map((g) => (g.index ? g.toNonIndexed() : g)));
  return { tronco, corona };
}

export function crearPalmas({ scene, sombras, ligero, tiempo }) {
  const VARIANTES = [[6.4, 0.5], [7.8, 1.3], [9.2, 2.3]].map(([a, i]) => variante(a, i, ligero ? 11 : 14));
  const matTronco = new THREE.MeshStandardMaterial({ map: texTronco(), roughness: 0.95 });
  const matCorona = new THREE.MeshStandardMaterial({ map: texPenca(), alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85 });
  matCorona.onBeforeCompile = (sh) => {
    sh.uniforms.uT = tiempo;
    sh.vertexShader = "attribute float aBrazo;\nuniform float uT;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float fase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
      #else
        float fase = 0.0;
      #endif
      float mece = sin(uT * 1.2 + fase) * 0.6 + sin(uT * 2.9 + fase * 1.7) * 0.25;
      transformed.y += mece * 0.05 * aBrazo;
      transformed.z += mece * 0.035 * aBrazo;`);
  };
  const lista = VARIANTES.map(() => []), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  // ry: hacia dónde se inclina (el +x de la palma); e: escala
  function poner(x, y, z, { ry = rnd() * Math.PI * 2, e: esc = 0.85 + rnd() * 0.3, variante: k = Math.floor(rnd() * 3) } = {}) {
    lista[k].push(m4.compose(v.set(x, y - 0.05, z), q.setFromEuler(e.set(0, ry, 0)), s.set(esc, esc, esc)).clone());
  }
  function armar() {
    VARIANTES.forEach(({ tronco, corona }, k) => {
      if (!lista[k].length) return;
      [[tronco, matTronco], [corona, matCorona]].forEach(([geo, mt]) => {
        const im = new THREE.InstancedMesh(geo, mt, lista[k].length);
        lista[k].forEach((mm, i) => im.setMatrixAt(i, mm));
        im.castShadow = sombras; im.receiveShadow = sombras; im.computeBoundingSphere(); scene.add(im);
      });
    });
  }
  return { poner, armar };
}
