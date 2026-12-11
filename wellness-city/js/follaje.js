// Wellness Business Summit: follaje de barro pintado estilo árbol de la vida de Metepec (como el árbol del centro), todo de bulto.
// Hojas gruesas de cerámica esmaltada (verde con el nervio pintado claro), flores de Metepec (pétalos, anillo y centro de
// otro color) y espigas de lavanda de bolitas. Los colores van en los vértices; cada mata, copa o trepadora se une en una
// sola geometría y se instancia. Se mecen tantito en el sombreador.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
// suelda los vértices (para que el cuerpo de la mata se vea redondo y no en facetas)
const mergeVert = (g) => { g.deleteAttribute("normal"); const n = mergeVertices(g, 1e-4); n.computeVertexNormals(); return n; };

function azar(semilla) { let s = (semilla * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const col = (h) => new THREE.Color(h);

// paletas de Metepec: verdes de esmalte, y flores de colores vivos
export const VERDES = [["#2f6f2e", "#9cc94e"], ["#3a7d33", "#c3d65a"], ["#2a6338", "#7fbf5a"], ["#43823a", "#d2d36a"]];
export const FLORES = {
  buganvilia: [["#d6246f", "#ffd84a", "#fff1f6"], ["#e83f8e", "#ffc53d", "#ffe3ef"], ["#c21862", "#ffe066", "#ffd0e4"], ["#ee5aa2", "#f7b733", "#ffffff"]],
  metepec: [["#e8772e", "#ffd84a", "#fff3d6"], ["#7b4ea3", "#ffd84a", "#f3d9ff"], ["#2a9d8f", "#ffd84a", "#d9fff7"], ["#f2b134", "#d6336c", "#fff3d6"], ["#d6336c", "#ffd84a", "#ffe3ef"]],
};

// una hoja de barro a lo largo de +x: gruesa al centro (nervio en relieve, más claro), orillas un poco levantadas, punta
// que cae (`curva`). Sección de 4 lados, `seg` tramos.
export function hoja({ largo = 1, ancho = 0.42, curva = 0.15, grueso = 0.08, seg = 4, verde = VERDES[0], redonda = false } = {}) {
  const pos = [], c = [], idx = [], cb = col(verde[0]), cn = col(verde[1]), cd = cb.clone().multiplyScalar(0.7);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, x = largo * t;
    const w = (ancho / 2) * (redonda ? Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)), 0.45) : Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.8));
    const y = curva * (0.35 * t - t * t), th = (grueso / 2) * (1 - t * 0.6), cup = w * 0.32;
    pos.push(x, y + cup, -w, x, y + th, 0, x, y + cup, w, x, y - th * 0.7, 0);
    [cb, cn, cb, cd].forEach((k) => c.push(k.r, k.g, k.b));
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < 4; k++) {
    const a = i * 4, b = a + 4, k2 = (k + 1) % 4;
    idx.push(a + k, a + k2, b + k2, a + k, b + k2, b + k);
  }
  return geo(pos, c, idx);
}

// flor de Metepec de bulto, mirando a +y: pétalos redondos (n), anillo de otro color y centro abombado
export function flor({ r = 0.3, n = 8, colores = FLORES.metepec[0], N = 24 } = {}) {
  const [cp, cc, ca] = colores.map(col), pos = [], c = [], idx = [], alto = r * 0.28;
  const ponV = (x, y, z, k) => { pos.push(x, y, z); c.push(k.r, k.g, k.b); return pos.length / 3 - 1; };
  const centro = ponV(0, alto * 1.25, 0, cc), atras = ponV(0, -r * 0.14, 0, cp.clone().multiplyScalar(0.75));
  const U = 2;   // último anillo: la orilla de los pétalos
  const anillos = [[0.22, alto, cc], [0.3, alto * 0.85, ca], [1, 0, cp]].map(([f, y, k], j) => {
    const ids = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, rr = j === U ? r * (0.55 + 0.45 * Math.pow(Math.abs(Math.cos((n * a) / 2)), 0.5)) : r * f;
      ids.push(ponV(Math.cos(a) * rr, j === U ? y + rr * 0.14 : y, Math.sin(a) * rr, k));
    }
    return ids;
  });
  for (let i = 0; i < N; i++) {
    const i2 = (i + 1) % N;
    idx.push(centro, anillos[0][i2], anillos[0][i]);
    for (let j = 0; j < U; j++) { const A = anillos[j], B = anillos[j + 1]; idx.push(A[i], B[i2], B[i], A[i], A[i2], B[i2]); }
    idx.push(atras, anillos[U][i], anillos[U][i2]);
  }
  return geo(pos, c, idx);
}

// espiga de lavanda: tallo y bolitas moradas de barro en la mitad de arriba. Alto 1, base en el origen.
export function espiga({ bolitas = 7, radial = 5 } = {}) {
  const tallo = pintar(new THREE.CylinderGeometry(0.012, 0.018, 0.55, 3, 1, true).translate(0, 0.275, 0), "#6f8f55");
  // un solo torneado: anillos de bolitas (cintura y panza alternadas), del morado oscuro abajo al claro arriba
  const filas = bolitas * 2, perfil = [new THREE.Vector2(0.001, 0.5)];
  for (let i = 0; i <= filas; i++) { const t = i / filas, r = 0.046 * (1 - t * 0.5) * (i % 2 ? 1 : 0.62); perfil.push(new THREE.Vector2(r, 0.5 + t * 0.48)); }
  perfil.push(new THREE.Vector2(0.001, 1.0));
  const g = new THREE.LatheGeometry(perfil, radial), p = g.attributes.position, c = new Float32Array(p.count * 3), a = col("#5e3fa3"), b = col("#b096e8"), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const t = (p.getY(i) - 0.5) / 0.5; k.copy(a).lerp(b, t); k.toArray(c, i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); g.deleteAttribute("uv"); g.computeVertexNormals();
  return unir([tallo, g]);
}

// una mata de barro: hojas que salen del centro hacia la superficie de un elipsoide y flores encima
export function mata({ rx = 0.5, ry = 0.4, rz = 0.5, hojas = 10, flores = 2, largo, ancho, tipoFlor = "metepec", rFlor, semilla = 1, abajo = -0.15, seg = 4, N = 24, cx = 0, cy = 0, cz = 0, redonda = false, relleno = true } = {}) {
  const r = azar(semilla), partes = [], d = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), m = new THREE.Matrix4();
  const R = (rx + ry + rz) / 3, L = largo || R * 0.85, W = ancho || L * (redonda ? 0.85 : 0.68);
  const dir = (yMin) => { const y = yMin + r() * (1 - yMin), a = r() * Math.PI * 2, h = Math.sqrt(1 - y * y); return d.set(Math.cos(a) * h, y, Math.sin(a) * h); };
  for (let i = 0; i < hojas; i++) {
    dir(abajo);
    X.set(d.x * rx, d.y * ry, d.z * rz).normalize();
    Y.set(0, 1, 0).addScaledVector(X, -X.y); if (Y.lengthSq() < 1e-3) Y.set(1, 0, 0); Y.normalize().applyAxisAngle(X, (r() - 0.5) * 0.9); Z.crossVectors(X, Y);
    const k = 0.8 + r() * 0.4, base = 0.3 + r() * 0.25;
    const g = hoja({ largo: L * k, ancho: W * k, curva: L * k * (0.15 + r() * 0.2), grueso: W * k * 0.18, seg, verde: VERDES[Math.floor(r() * VERDES.length)], redonda });
    g.applyMatrix4(m.makeBasis(X, Y, Z).setPosition(cx + d.x * rx * base, cy + d.y * ry * base, cz + d.z * rz * base));
    partes.push(g);
  }
  // cuerpo de barro verde por dentro: la mata se ve llena, sin huecos entre las hojas
  if (relleno) { const v = VERDES[Math.floor(r() * VERDES.length)], cu = new THREE.IcosahedronGeometry(1, 1); cu.deleteAttribute("uv"); cu.deleteAttribute("normal"); const g = geo(Array.from(cu.attributes.position.array), [], [...Array(cu.attributes.position.count).keys()]); const cc = col(v[0]).multiplyScalar(0.85), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) cc.toArray(a, i); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.applyMatrix4(m.makeScale(rx * 0.66, ry * 0.6, rz * 0.66).setPosition(cx, cy + ry * 0.05, cz)); partes.push(mergeVert(g)); }
  const P = FLORES[tipoFlor];
  for (let i = 0; i < flores; i++) {
    dir(0.15);
    Y.set(d.x * rx, d.y * ry, d.z * rz).normalize();
    X.set(1, 0, 0).addScaledVector(Y, -Y.x); if (X.lengthSq() < 1e-3) X.set(0, 0, 1); X.normalize().applyAxisAngle(Y, r() * 6.28); Z.crossVectors(X, Y);
    const g = flor({ r: (rFlor || R * 0.32) * (0.8 + r() * 0.4), n: tipoFlor === "buganvilia" ? 5 : 8, colores: P[Math.floor(r() * P.length)], N });
    g.applyMatrix4(m.makeBasis(X, Y, Z).setPosition(cx + d.x * rx * 0.92, cy + d.y * ry * 0.92, cz + d.z * rz * 0.92));
    partes.push(g);
  }
  return mecer(unir(partes));
}

// varias matas en una geometría (copas de árbol, selva del cenote): [{ x, y, z, ...opciones de mata }]
export function copa(lista) { return mecer(unir(lista.map((o, i) => mata({ semilla: i * 13 + 5, ...o, cx: o.x || 0, cy: o.y || 0, cz: o.z || 0 })))); }

// matito de lavanda: espigas en abanico
export function lavanda({ n = 4, semilla = 3, bolitas = 7, radial = 5 } = {}) {
  const r = azar(semilla), e = espiga({ bolitas, radial }), partes = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const h = 0.8 + r() * 0.3; partes.push(e.clone().applyMatrix4(m.compose(v.set((r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08), q.setFromEuler(eu.set((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.6)), s.set(1, h, 1)))); }
  return mecer(unir(partes));
}

function geo(pos, c, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c.length ? c : new Array(pos.length).fill(1), 3)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
function pintar(g, h) { const k = col(h), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g; }
function unir(partes) { return mergeGeometries(partes.map((g) => { if (g.attributes.uv) g.deleteAttribute("uv"); if (g.attributes.aMece) g.deleteAttribute("aMece"); return g.index ? g : g; })); }
// aMece: 0 abajo, 1 arriba (lo que se mueve con el viento)
function mecer(g) {
  g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, a = new Float32Array(p.count), alto = Math.max(1e-3, b.max.y - b.min.y);
  for (let i = 0; i < p.count; i++) a[i] = (p.getY(i) - b.min.y) / alto;
  g.setAttribute("aMece", new THREE.BufferAttribute(a, 1)); return g;
}

// barro esmaltado: brilla tantito, como la cerámica pintada
const mats = new Map();
export function matBarro({ tiempo, mece = 0.04 } = {}) {
  if (mats.has(mece)) return mats.get(mece);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 });
  if (mece > 0) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = tiempo || { value: 0 };
      sh.vertexShader = "attribute float aMece;\nuniform float uT;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float fase = instanceMatrix[3].x * 0.41 + instanceMatrix[3].z * 0.29;
        #else
          float fase = 0.0;
        #endif
        float onda = sin(uT * 1.4 + fase) * 0.7 + sin(uT * 3.1 + fase * 1.3) * 0.3;
        transformed.x += onda * ${mece.toFixed(3)} * aMece * aMece;
        transformed.z += onda * ${(mece * 0.6).toFixed(3)} * aMece * aMece;`);
    };
    m.customProgramCacheKey = () => "barro" + mece;
  }
  mats.set(mece, m);
  return m;
}
// malla (o InstancedMesh con `matrices`) de barro lista para la escena; `colores` tiñe cada instancia (cerca de blanco)
export function mallaBarro(geometria, { tiempo, sombras, mece, matrices, colores } = {}) {
  const mt = matBarro({ tiempo, mece });
  const m = matrices ? new THREE.InstancedMesh(geometria, mt, matrices.length) : new THREE.Mesh(geometria, mt);
  if (matrices) {
    const c = new THREE.Color();
    matrices.forEach((mm, k) => { m.setMatrixAt(k, mm); if (colores) m.setColorAt(k, c.set(colores[k])); });
    m.computeBoundingSphere();
  }
  m.castShadow = sombras; m.receiveShadow = sombras;
  return m;
}

// cojín de lino abullonado: esquinas suaves, más delgado en la orilla y el botón hundido al centro. Base en y 0.
// `respaldo`: parado y recargado hacia atrás (+z local), para ir detrás del asiento.
export function cojin(w, alto, d, { respaldo = false, inclina = 0.3 } = {}) {
  const g = new THREE.SphereGeometry(1, 22, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ux = Math.sign(x) * Math.pow(Math.abs(x), 0.4), uz = Math.sign(z) * Math.pow(Math.abs(z), 0.4);
    const orilla = Math.max(Math.abs(ux), Math.abs(uz)), panza = 0.38 + 0.62 * (1 - Math.pow(orilla, 5));
    let yy = y * panza * (alto / 2);
    if (y > 0) yy -= alto * 0.16 * Math.exp(-(ux * ux + uz * uz) * 26);   // botón
    p.setXYZ(i, ux * (w / 2) * (1 - 0.04 * Math.abs(y)), yy, uz * (d / 2) * (1 - 0.04 * Math.abs(y)));
  }
  g.deleteAttribute("uv");
  if (respaldo) { g.rotateX(-Math.PI / 2); g.translate(0, d / 2, 0); g.rotateX(inclina); }
  else g.translate(0, alto * 0.5 * 0.9, 0);
  g.computeVertexNormals();
  return g;
}

// guía de Metepec de bulto en el plano xy, mirando a +z: tallo verde que sigue `pts` ([[x, y], ...]), hojas de barro
// alternadas a los dos lados y flores de colores cada `cada` metros (una grande y una chica). Una sola geometría.
export function guia(pts, { tallo = 0.05, cada = 0.9, rFlor = 0.26, hojaL = 0.34, colores = FLORES.metepec, N = 16, semilla = 1 } = {}) {
  const r = azar(semilla), curva = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const largo = curva.getLength(), partes = [pintar(new THREE.TubeGeometry(curva, Math.max(8, Math.round(largo * 6)), tallo, 5, false), "#3d7a32")];
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), t = new THREE.Vector3();
  let k = 0;
  for (let d = cada / 2; d < largo - cada * 0.3; d += cada / 2, k++) {
    const u = d / largo; curva.getPointAt(u, p); curva.getTangentAt(u, t);
    const ang = Math.atan2(t.y, t.x);
    if (k % 2 === 0) {
      const grande = (k / 2) % 2 === 0, rf = rFlor * (grande ? 1 : 0.6) * (0.9 + r() * 0.2);
      const f = flor({ r: rf, n: 8, colores: colores[Math.floor(k / 2) % colores.length], N }).rotateX(Math.PI / 2);
      partes.push(f.applyMatrix4(m.makeRotationZ(r() * 6.28).setPosition(p.x, p.y, tallo * 0.8)));
    } else {
      [-1, 1].forEach((s) => {
        const h = hoja({ largo: hojaL * (0.85 + r() * 0.3), ancho: hojaL * 0.5, curva: hojaL * 0.12, grueso: hojaL * 0.14, seg: 3, verde: VERDES[Math.floor(r() * VERDES.length)] }).rotateX(Math.PI / 2);
        partes.push(h.applyMatrix4(m.makeRotationZ(ang + s * (Math.PI / 2 - 0.5)).setPosition(p.x, p.y, tallo * 0.5)));
      });
    }
  }
  return unir(partes);
}
