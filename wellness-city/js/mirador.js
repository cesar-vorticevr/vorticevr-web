// Isla Yaxché: mirador del árbol de la vida (propuesta C de docs/meshy/mundo-wc/luxury/arbol-mirador-conceptos.png, elegida por
// César el 9 dic 2026): una rampa de tzalam en espiral que da 2 vueltas alrededor del tronco y sube a una terraza a 13 m, entre
// las ramas. Estilo luxury, cultural y bohemio: costado de chukum con filete de oro, barandal de madera, columnas de chukum,
// faroles de barro calado, listones de colores colgando de las ramas, atrapasueños, macramé bajo la terraza, toldos de lino
// y cojines. Todo instanciado (pocos dibujos).
//
// Niveles: la rampa se enciman (dos vueltas), así que la altura del piso depende de dónde vas: nivelMirador(x, z, y) busca la
// superficie (piso, rampa o terraza) más cercana a tu altura, y bloqueaMirador(x, z, y) no te deja salir por el barandal ni
// meterte bajo la rampa desde el piso. mundo.altura(x, z, y) y choca(..., y) en gente.js las usan.
import * as THREE from "three";

const RAD = Math.PI / 180, DOS_PI = Math.PI * 2;
// rc: radio del centro de la rampa; ri/ro: orillas; y1: alto de la terraza; a0: ángulo atan2(z, x) donde empieza y termina
// (90° = sur, hacia el muelle); ti: orilla de adentro de la terraza (junto al tronco)
export const MIRADOR = { rc: 7.9, ri: 6.8, ro: 9.0, y1: 13, vueltas: 2, a0: 90 * RAD, ti: 3.0, paso: 0.7, entrada: 0.45 };
const M = MIRADOR, TOTAL = M.vueltas * DOS_PI, MARGEN = 0.32;
// La saliente para saltar: una lengua de la terraza, sin barandal, que sale hacia el norte (hacia el auditorio) por encima de la
// rampa. Al llegar a la punta saltas y las palomas te bajan (recorrido.saltar). th: ángulo desde a0; fin: radio de la punta.
export const SALIENTE = { th: Math.PI, ancho: 2.6, fin: 12.4, col: 11.2 };
const SD = { x: Math.cos(M.a0 + SALIENTE.th), z: Math.sin(M.a0 + SALIENTE.th) };
const LIM = SALIENTE.fin + 1.2;
// u: a lo largo (desde el centro), v: de lado
export function enSaliente(x, z, holgura = 0) {
  const u = x * SD.x + z * SD.z, v = -x * SD.z + z * SD.x, w = SALIENTE.ancho / 2 + holgura, u1 = SALIENTE.fin - SALIENTE.ancho / 2;
  if (u < M.ri - 0.3 || u > SALIENTE.fin + holgura || Math.abs(v) > w) return false;
  return u <= u1 || Math.hypot(u - u1, v) <= w;
}
export const dirSaliente = () => ({ ...SD });
// ¿qué tan cerca de la punta vas? (0 en la orilla de la terraza, 1 en la punta)
export const avanceSaliente = (x, z) => ((x * SD.x + z * SD.z) - M.ri) / (SALIENTE.fin - M.ri);
const alto = (th) => (M.y1 * th) / TOTAL;                       // altura de la rampa a th radianes del arranque
const llegada = (M.paso / M.y1) * TOTAL;                         // cuánto de la última vuelta queda al nivel de la terraza
const modAng = (a) => ((a % DOS_PI) + DOS_PI) % DOS_PI;

// superficies que hay en (x, z): alturas posibles
function superficies(x, z) {
  const r = Math.hypot(x, z), out = [];
  if (r >= M.ro) { out.push(0); if (enSaliente(x, z)) out.push(M.y1); return out; }
  const th0 = modAng(Math.atan2(z, x) - M.a0);
  if (r >= M.ri && r < M.ro) {
    for (let k = 0; k <= M.vueltas; k++) { const th = th0 + k * DOS_PI; if (th <= TOTAL) out.push(alto(th)); }
    if (th0 > DOS_PI - M.entrada) out.push(0);                    // se entra caminando de frente al arranque
  }
  if (r >= M.ti + MARGEN && r < M.ri || r >= M.ri && enSaliente(x, z)) out.push(M.y1);   // la terraza y la saliente
  return out;
}
export function nivelMirador(x, z, y) {
  if (Math.hypot(x, z) >= LIM) return null;
  let mejor = null, d = M.paso;
  for (const s of superficies(x, z)) if (Math.abs(s - y) <= d) { d = Math.abs(s - y); mejor = s; }
  return mejor;
}
export function bloqueaMirador(x, z, y = 0) {
  if (y > M.y1 + 2) return false;                                // volando por encima
  const r = Math.hypot(x, z);
  if (r >= LIM) return false;
  if (y < M.paso && Math.hypot(x - SD.x * SALIENTE.col, z - SD.z * SALIENTE.col) < 0.55) return true;   // columna de la saliente
  return nivelMirador(x, z, y) === null;                         // sin piso a tu altura: barandal, tronco, orillas de la saliente o bajo la rampa                         // sin piso a tu altura: barandal, tronco o bajo la rampa
}

// ---------- dibujo ----------
export function crearMirador(scene, { matMadera, matMuro, sombras, ligero, cojinGeo, texBrillo, muros }) {
  const g = new THREE.Group(); g.name = "mirador"; scene.add(g);
  const N = ligero ? 260 : 420, pos = (r, th, y) => new THREE.Vector3(Math.cos(M.a0 + th) * r, y, Math.sin(M.a0 + th) * r);
  // (la veta de la foto en gris, teñida con el color del material) madera fina: teca color miel con acabado satinado (refleja el cielo) en el tablero y nogal oscuro en postes y pasamanos;
  // combina con el chukum crema y los filetes de oro
  const desat = (m, k) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n{ float l = dot(sampledDiffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * l * 1.15, " + k.toFixed(2) + "); }"); }; return m; };
  const matTabla = desat(new THREE.MeshStandardMaterial({ map: matMadera.map, color: "#e0a45c", roughness: 0.42, envMapIntensity: 0.75 }), 0.9);   // teca dorada, sin lo rojizo de la foto
  const matPoste = desat(new THREE.MeshStandardMaterial({ map: matMadera.map, color: "#5a3a24", roughness: 0.38, envMapIntensity: 0.9 }), 0.75);
  const matCostado = new THREE.MeshStandardMaterial({ map: matMuro.map, color: "#f3ead9", roughness: 0.9 });
  const matOro = new THREE.MeshStandardMaterial({ color: "#d6a64c", metalness: 0.85, roughness: 0.32, emissive: "#6b4a12", emissiveIntensity: 0.25 });

  // --- la rampa: tablero de tzalam y costado de chukum con filete de oro ---
  function cinta(fn, mat, { u = 1 } = {}) {   // fn(i/N) -> [a, b] dos puntos; cinta entre ellos a lo largo de la rampa
    const v = [], uv = [], idx = [], L = M.rc * TOTAL;
    for (let i = 0; i <= N; i++) {
      const [a, b] = fn(i / N); v.push(a.x, a.y, a.z, b.x, b.y, b.z);
      uv.push((i / N) * L / u, 0, (i / N) * L / u, 1);
      if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = sombras; m.receiveShadow = sombras; g.add(m); return m;
  }
  const G = 0.4;   // grueso del tablero
  const tab = cinta((k) => [pos(M.ro, k * TOTAL, alto(k * TOTAL) + 0.02), pos(M.ri, k * TOTAL, alto(k * TOTAL) + 0.02)], matTabla, { u: 2.2 });
  cinta((k) => [pos(M.ro, k * TOTAL, alto(k * TOTAL) - G), pos(M.ro, k * TOTAL, alto(k * TOTAL) + 0.02)], matCostado, { u: 3 });
  cinta((k) => [pos(M.ri, k * TOTAL, alto(k * TOTAL) + 0.02), pos(M.ri, k * TOTAL, alto(k * TOTAL) - G)], matCostado, { u: 3 });
  cinta((k) => [pos(M.ri, k * TOTAL, alto(k * TOTAL) - G), pos(M.ro, k * TOTAL, alto(k * TOTAL) - G)], matCostado, { u: 3 });
  cinta((k) => [pos(M.ro + 0.015, k * TOTAL, alto(k * TOTAL) - 0.13), pos(M.ro + 0.015, k * TOTAL, alto(k * TOTAL) - 0.07)], matOro);
  muros.push(tab);

  // --- terraza: piso de tzalam, costado de chukum con oro ---
  const terr = new THREE.Mesh(new THREE.RingGeometry(M.ti, M.ri + 0.02, 72, 2), matTabla);
  { const uv = terr.geometry.attributes.uv, p = terr.geometry.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.2, p.getY(i) / 2.2); }
  terr.rotation.x = -Math.PI / 2; terr.position.y = M.y1 + 0.02; terr.receiveShadow = sombras; g.add(terr); muros.push(terr);
  const fascia = new THREE.Mesh(new THREE.CylinderGeometry(M.ri, M.ri, G, 72, 1, true), matCostado); fascia.position.y = M.y1 - G / 2 + 0.02; g.add(fascia);
  const bajo = new THREE.Mesh(new THREE.RingGeometry(M.ti, M.ri, 72, 1), matCostado); bajo.rotation.x = Math.PI / 2; bajo.position.y = M.y1 - G; g.add(bajo);
  const oroT = new THREE.Mesh(new THREE.CylinderGeometry(M.ri + 0.015, M.ri + 0.015, 0.06, 72, 1, true), matOro); oroT.position.y = M.y1 - 0.1; g.add(oroT);
  // ménsulas curvas de chukum que salen del tronco y cargan la terraza
  {
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(2.6, M.y1 - 4.5, 0), new THREE.Vector3(3.2, M.y1 - 0.6, 0), new THREE.Vector3(M.ri - 0.3, M.y1 - G, 0));
    const geo = new THREE.TubeGeometry(curva, 16, 0.22, 8), n = 12, im = new THREE.InstancedMesh(geo, matCostado, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { o.rotation.y = -(i / n) * DOS_PI; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    im.castShadow = sombras; g.add(im);
  }

  // --- barandales: postes de madera, pasamanos y cuerda de henequén ---
  const postes = [], cabezas = [];
  const pasamanos = (pts, radio, mat) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, radio, 6), mat); g.add(m); };
  const ALTO_B = 1.05;
  for (const [r, lado] of [[M.ro - 0.08, "fuera"], [M.ri + 0.08, "dentro"]]) {
    const fin = lado === "dentro" ? TOTAL - llegada : TOTAL, paso = 1.7 / r, arriba = [], medio = [];
    for (let th = 0; th <= fin + 1e-6; th += paso) {
      const y = alto(th), p = pos(r, th, y); postes.push([p.x, y, p.z, ALTO_B]);
      arriba.push(pos(r, th, y + ALTO_B)); medio.push(pos(r, th, y + 0.5));
    }
    pasamanos(arriba, 0.055, matPoste); pasamanos(medio, 0.022, matPoste);
  }
  { // terraza: barandal de afuera menos donde llega la rampa, y uno bajo junto al tronco
    const r = M.ri - 0.08, a1 = llegada + 0.12, pts = [], pm = [];
    const hueco = Math.asin((SALIENTE.ancho / 2 + 0.15) / r);
    for (const [ta, tb] of [[a1, SALIENTE.th - hueco], [SALIENTE.th + hueco, DOS_PI - 0.05]]) {
      const pts = [], pm = [];
      for (let k = 0, n = Math.max(1, Math.ceil(((tb - ta) * r) / 1.7)); k <= n; k++) { const th = ta + ((tb - ta) * k) / n, p = pos(r, th, M.y1); postes.push([p.x, M.y1, p.z, ALTO_B]); pts.push(pos(r, th, M.y1 + ALTO_B)); pm.push(pos(r, th, M.y1 + 0.5)); }
      pasamanos(pts, 0.055, matPoste); pasamanos(pm, 0.022, matPoste);
    }
    const ri = M.ti + 0.06, pi = [];
    for (let th = 0; th <= DOS_PI + 0.01; th += 1.6 / ri) { const p = pos(ri, th, M.y1); postes.push([p.x, M.y1, p.z, 0.7]); pi.push(pos(ri, th, M.y1 + 0.7)); }
    pasamanos(pi, 0.05, matPoste);
    // remate de la rampa (al llegar arriba) y del arranque
    for (const [th, y] of [[TOTAL, M.y1], [0, 0]]) { const a = pos(M.ri, th, y), b = pos(M.ro, th, y); if (th) pasamanos([a.clone().setY(y + ALTO_B), b.clone().setY(y + ALTO_B)], 0.055, matPoste); }
  }
  {
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.075, 1, 8).translate(0, 0.5, 0), matPoste, postes.length), o = new THREE.Object3D();
    postes.forEach(([x, y, z, h], i) => { o.position.set(x, y, z); o.scale.set(1, h, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (h > 1) cabezas.push([x, y + h, z]); });
    im.castShadow = sombras; g.add(im);
    const ic = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), matOro, cabezas.length);
    cabezas.forEach(([x, y, z], i) => { o.position.set(x, y + 0.04, z); o.scale.set(1, 1, 1); o.updateMatrix(); ic.setMatrixAt(i, o.matrix); }); g.add(ic);
  }

  // --- columnas de chukum con capitel de oro: del piso a la vuelta de arriba (pasan junto a la de abajo) ---
  const columnas = [];
  {
    const RC = M.ro + 0.45, lista = [];
    for (let i = 0; i < 10; i++) {
      const th0 = (i / 10) * DOS_PI + 0.3, th = th0 + DOS_PI;   // la vuelta de arriba
      if (th > TOTAL) continue;
      const p = pos(RC, th0, 0); lista.push([p.x, p.z, alto(th) - G]); columnas.push({ x: p.x, z: p.z });
    }
    const geo = new THREE.CylinderGeometry(0.26, 0.34, 1, 14).translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(geo, matCostado, lista.length), cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.3, 0.3, 14), matOro, lista.length * 2), o = new THREE.Object3D();
    lista.forEach(([x, z, h], i) => {
      o.position.set(x, 0, z); o.scale.set(1, h, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      o.scale.set(1, 1, 1); o.position.set(x, h - 0.15, z); o.updateMatrix(); cap.setMatrixAt(i * 2, o.matrix);
      o.position.set(x, 0.15, z); o.rotation.x = Math.PI; o.updateMatrix(); cap.setMatrixAt(i * 2 + 1, o.matrix); o.rotation.x = 0;
    });
    im.castShadow = sombras; g.add(im, cap);
    // ménsula corta de cada columna a la vuelta de abajo
    const mens = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.22, 0.3), matCostado, lista.length);
    lista.forEach(([x, z], i) => { const a = Math.atan2(z, x), th = modAng(a - M.a0); o.position.set(Math.cos(a) * (M.ro + 0.15), alto(th) - G - 0.1, Math.sin(a) * (M.ro + 0.15)); o.rotation.set(0, -a, 0); o.updateMatrix(); mens.setMatrixAt(i, o.matrix); });
    g.add(mens);
  }

  // --- faroles de barro calado colgando del pasamanos de afuera y alrededor de la terraza ---
  const faroles = [];
  for (let th = 0.4; th < TOTAL; th += 0.75) faroles.push(pos(M.ro + 0.25, th, alto(th) + 0.75));
  for (let th = llegada + 0.4; th < DOS_PI - 0.2; th += 0.62) if (Math.abs(th - SALIENTE.th) > 0.3) faroles.push(pos(M.ri + 0.2, th, M.y1 + 0.75));
  const matBarroF = new THREE.MeshStandardMaterial({ color: "#b8683f", roughness: 0.8, emissive: "#ff9a4a", emissiveIntensity: 0 });
  const perfil = [[0, -0.22], [0.12, -0.2], [0.17, -0.08], [0.17, 0.08], [0.12, 0.17], [0.05, 0.22], [0.02, 0.3]].map(([x, y]) => new THREE.Vector2(x, y));
  const imF = new THREE.InstancedMesh(new THREE.LatheGeometry(perfil, 12), matBarroF, faroles.length), o2 = new THREE.Object3D();
  faroles.forEach((p, i) => { o2.position.copy(p); o2.updateMatrix(); imF.setMatrixAt(i, o2.matrix); }); g.add(imF);
  const gB = new THREE.BufferGeometry().setFromPoints(faroles);
  const matHalo = new THREE.PointsMaterial({ map: texBrillo("#ffb45e"), size: 1.6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const halos = new THREE.Points(gB, matHalo); g.add(halos);

  // --- tiempo compartido para que telas y listones se mezan ---
  const uT = { value: 0 };
  const mecer = (mat, k) => {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = uT;
      sh.vertexShader = "uniform float uT;\nattribute float aFase;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        float cuelga = clamp(-position.y, 0.0, 6.0);
        transformed.x += sin(uT * 1.3 + aFase) * ${k.toFixed(3)} * cuelga;
        transformed.z += cos(uT * 1.1 + aFase * 1.7) * ${(k * 0.7).toFixed(3)} * cuelga;`);
    };
  };
  const fases = (im, n) => { const f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = Math.random() * 6.28; im.geometry.setAttribute("aFase", new THREE.InstancedBufferAttribute(f, 1)); };

  // --- listones de colores colgando de las ramas (bohemio) ---
  {
    const COL = ["#c2185b", "#ef6c00", "#f9a825", "#2e9e8f", "#6a3fa0", "#d84f6f", "#3f7fbf", "#8bbf3f"];
    const n = ligero ? 70 : 150, geo = new THREE.PlaneGeometry(0.09, 1, 1, 6).translate(0, -0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }); mecer(mat, 0.05);
    const im = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * DOS_PI, r = 4.5 + Math.random() * 5.5, top = 19.5 + Math.random() * 2.5, largo = 0.7 + Math.random() * 1.1;   // entre las ramas: no tapan la vista
      o.position.set(Math.cos(a) * r, top, Math.sin(a) * r); o.rotation.set(0, Math.random() * Math.PI, 0); o.scale.set(1, largo, 1); o.updateMatrix();
      im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(COL[i % COL.length]));
    }
    fases(im, n); g.add(im);
  }

  // --- atrapasueños grandes colgando alrededor (aro forrado, tejido calado, plumas) ---
  {
    const cv = document.createElement("canvas"); cv.width = cv.height = 256; const x = cv.getContext("2d");
    x.translate(128, 128); x.strokeStyle = "rgba(245,236,220,1)"; x.lineWidth = 2.2;
    for (let k = 0; k < 6; k++) { const r = 118 - k * 19; x.beginPath(); for (let i = 0; i <= 9; i++) { const a = (i / 9) * DOS_PI + k * 0.35; i ? x.lineTo(Math.cos(a) * r, Math.sin(a) * r) : x.moveTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * DOS_PI; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 120, Math.sin(a) * 120); x.stroke(); }
    x.fillStyle = "#2e9e8f"; x.beginPath(); x.arc(0, 0, 10, 0, DOS_PI); x.fill();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const puntos = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * DOS_PI + 0.2, r = 9.6 + (i % 2) * 0.8;
      if (Math.abs(Math.atan2(Math.sin(a - (M.a0 + SALIENTE.th)), Math.cos(a - (M.a0 + SALIENTE.th)))) < 0.4) continue;
      puntos.push([Math.cos(a) * r, 17.6 + (i % 3) * 0.7, Math.sin(a) * r, -a + Math.PI / 2, 0.75 + (i % 2) * 0.25]);   // arriba de la vista
    }
    const n = puntos.length, o = new THREE.Object3D();
    const aro = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.045, 8, 40), new THREE.MeshStandardMaterial({ color: "#c79a62", roughness: 0.8 }), n);
    const red = new THREE.InstancedMesh(new THREE.CircleGeometry(0.97, 32), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.1 }), n);
    // plumas: 5 por atrapasueños, colgando de abajo
    const cvP = document.createElement("canvas"); cvP.width = 64; cvP.height = 256; const xp = cvP.getContext("2d");
    const gr = xp.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#f4ede0"); gr.addColorStop(0.6, "#e9d9c0"); gr.addColorStop(1, "#7a5a3a");
    xp.fillStyle = gr; xp.beginPath(); xp.moveTo(32, 0); xp.quadraticCurveTo(64, 90, 34, 256); xp.lineTo(30, 256); xp.quadraticCurveTo(0, 90, 32, 0); xp.fill();
    const texP = new THREE.CanvasTexture(cvP); texP.colorSpace = THREE.SRGBColorSpace;
    const matP = new THREE.MeshStandardMaterial({ map: texP, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, roughness: 0.9 }); mecer(matP, 0.12);
    const plumas = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.6).translate(0, -0.3, 0), matP, n * 5);
    const hilo = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: "#d9c7a8" }), n);
    puntos.forEach(([px, py, pz, ry, s], i) => {
      o.position.set(px, py, pz); o.rotation.set(0, ry, 0); o.scale.setScalar(s); o.updateMatrix(); aro.setMatrixAt(i, o.matrix); red.setMatrixAt(i, o.matrix);
      o.scale.set(1, 2.6, 1); o.position.set(px, py + s, pz); o.updateMatrix(); hilo.setMatrixAt(i, o.matrix);
      for (let k = 0; k < 5; k++) {
        const ax = (k - 2) * 0.32 * s; o.scale.setScalar(s * (k === 2 ? 1.3 : 1));
        o.position.set(px + Math.cos(ry) * ax, py - s * (0.95 - Math.abs(k - 2) * 0.06), pz - Math.sin(ry) * ax); o.updateMatrix(); plumas.setMatrixAt(i * 5 + k, o.matrix);
      }
    });
    fases(plumas, n * 5); g.add(aro, red, plumas, hilo);
  }

  // --- macramé colgando bajo la orilla de la terraza ---
  {
    const cv = document.createElement("canvas"); cv.width = 128; cv.height = 256; const x = cv.getContext("2d");
    x.strokeStyle = "#f3e9d6"; x.lineWidth = 3;
    for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(6 + i * 10.5, 0); x.lineTo(6 + i * 10.5, 256); x.stroke(); }
    x.fillStyle = "#f3e9d6";
    for (let f = 0; f < 6; f++) for (let i = 0; i < 6 - (f % 2); i++) { const cx = 16 + i * 21 + (f % 2) * 10.5, cy = 30 + f * 30; x.beginPath(); x.moveTo(cx, cy - 10); x.lineTo(cx + 9, cy); x.lineTo(cx, cy + 10); x.lineTo(cx - 9, cy); x.closePath(); x.fill(); }
    x.globalCompositeOperation = "destination-out"; const gr = x.createLinearGradient(0, 200, 0, 256); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,1)"); x.fillStyle = gr; x.fillRect(0, 200, 128, 56);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide, roughness: 1 }); mecer(mat, 0.02);
    const n = 14, im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 2.2, 1, 4).translate(0, -1.1, 0), mat, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const a = llegada + 0.5 + (i / n) * (DOS_PI - llegada - 0.8), p = pos(M.ri + 0.04, a, M.y1 - G); if (Math.abs(a - SALIENTE.th) < 0.3) { o.scale.setScalar(0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); o.scale.setScalar(1); continue; } o.position.copy(p); o.rotation.set(0, -(M.a0 + a) + Math.PI / 2, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    fases(im, n); g.add(im);
  }

  // --- cojines de lino y tapetes en la terraza ---
  const cojines = [];
  {
    const n = ligero ? 14 : 22, lista = [];
    for (let i = 0; i < n; i++) { const th = llegada + 0.35 + (i / n) * (DOS_PI - llegada - 0.5); lista.push(th); }
    const COLS = ["#efe4d2", "#d9a38a", "#e8d6b5", "#b9c7a4", "#cf8f6e"];
    const im = new THREE.InstancedMesh(cojinGeo(0.8, 0.18, 0.7), new THREE.MeshStandardMaterial({ roughness: 0.95 }), n);
    const re = new THREE.InstancedMesh(cojinGeo(0.72, 0.2, 0.44, { respaldo: true }), new THREE.MeshStandardMaterial({ roughness: 0.95 }), n);
    const o = new THREE.Object3D(), c = new THREE.Color();
    lista.forEach((th, i) => {
      const r = M.ti + 1.3, p = pos(r, th, M.y1 + 0.1), a = M.a0 + th;
      cojines.push({ x: p.x, z: p.z, y: M.y1, mira: { x: Math.cos(a) * 60, z: Math.sin(a) * 60 } });
      o.position.copy(p); o.rotation.set(0, Math.PI / 2 - a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(COLS[i % COLS.length]));
      o.position.copy(pos(r - 0.36, th, M.y1 + 0.32)); o.updateMatrix(); re.setMatrixAt(i, o.matrix); re.setColorAt(i, c.set(COLS[(i + 2) % COLS.length]));
    });
    g.add(im, re);
    // tapete tejido redondo
    const cv = document.createElement("canvas"); cv.width = cv.height = 256; const x = cv.getContext("2d");
    ["#b5523b", "#e9d3ae", "#2e8f86", "#e9d3ae", "#c2185b", "#e9d3ae", "#d9a03f"].forEach((col, k) => { x.fillStyle = col; x.beginPath(); x.arc(128, 128, 126 - k * 17, 0, DOS_PI); x.fill(); });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const tap = new THREE.InstancedMesh(new THREE.CircleGeometry(0.9, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), 5);
    for (let i = 0; i < 5; i++) { const th = llegada + 0.9 + (i / 5) * (DOS_PI - llegada - 1.2), p = pos((M.ti + M.ri) / 2, th, M.y1 + 0.035); o.position.copy(p); o.rotation.set(0, 0, 0); o.updateMatrix(); tap.setMatrixAt(i, o.matrix); }
    g.add(tap);
  }

  // --- la saliente: lengua de teca con costado de chukum y filete de oro, sin barandal; un sol de oro en el piso marca dónde saltar ---
  {
    const u0 = M.ri - 0.3, w = SALIENTE.ancho / 2, u1 = SALIENTE.fin - w, sh = new THREE.Shape();
    sh.moveTo(u0, -w); sh.lineTo(u1, -w); sh.absarc(u1, 0, w, -Math.PI / 2, Math.PI / 2, false); sh.lineTo(u0, w); sh.lineTo(u0, -w);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: G + 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 20 });
    geo.rotateX(Math.PI / 2); geo.translate(0, M.y1 + 0.02, 0);   // la cara de arriba en y1
    const ang = -(M.a0 + SALIENTE.th);
    const lengua = new THREE.Mesh(geo, [matTabla, matCostado]); lengua.rotation.y = ang; lengua.castShadow = lengua.receiveShadow = sombras; g.add(lengua);
    // filete de oro en la orilla
    const pts = sh.getPoints(24).filter((p) => p.x > u0 + 0.6).map((p) => new THREE.Vector3(p.x, M.y1 + 0.03, p.y));
    const fil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.04, 6), matOro); fil.rotation.y = ang; g.add(fil);
    // sol de oro incrustado cerca de la punta
    const cv = document.createElement("canvas"); cv.width = cv.height = 256; const x = cv.getContext("2d"); x.translate(128, 128);
    x.strokeStyle = x.fillStyle = "#e6b85c"; x.lineWidth = 5;
    for (let i = 0; i < 16; i++) { x.save(); x.rotate((i / 16) * DOS_PI); x.beginPath(); x.moveTo(52, -9); x.quadraticCurveTo(96, 0, 52, 9); x.fill(); x.restore(); }
    x.beginPath(); x.arc(0, 0, 44, 0, DOS_PI); x.stroke(); x.beginPath(); x.arc(0, 0, 30, 0, DOS_PI); x.fill();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sol = new THREE.Mesh(new THREE.CircleGeometry(0.85, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, metalness: 0.7, roughness: 0.35, emissive: "#8a5d14", emissiveMap: tex, emissiveIntensity: 0.4, depthWrite: false }));
    sol.position.set(SD.x * u1, M.y1 + 0.035, SD.z * u1); g.add(sol);
    // columna de chukum con capitel de oro bajo la punta (afuera de la rampa)
    const hc = M.y1 - G - 0.1, col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, hc, 14).translate(0, hc / 2, 0), matCostado);
    col.position.set(SD.x * SALIENTE.col, 0, SD.z * SALIENTE.col); col.castShadow = sombras; g.add(col);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 0.3, 14), matOro); cap.position.set(col.position.x, hc - 0.15, col.position.z); g.add(cap);
  }

  return {
    grupo: g, columnas, cojines,
    cojinPara(x, z) { return cojines.reduce((a, c) => (Math.hypot(x - c.x, z - c.z) < Math.hypot(x - a.x, z - a.z) ? c : a)); },
    destino: (() => { const p = pos((M.ti + M.ri) / 2, llegada + 0.6, M.y1); return { x: p.x, z: p.z, y: M.y1 }; })(),
    update(t) { uT.value = t; },
    noche(n) { matBarroF.emissiveIntensity = 0.15 + n * 1.6; matHalo.opacity = n * 0.85; halos.visible = n > 0.02; },
  };
}
