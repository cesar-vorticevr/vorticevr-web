// Lámparas capullo (10 dic 2026, concepto aprobado por César: "si podemos modelar todo nosotros que tenga un estilo original";
// se queda el nido de Meshy, las demás se veían de falo). Mismo lenguaje que el nido: un capullo tejido de fibra dorada (hilos en
// espiral que se cruzan en rombos) con una luz cálida adentro. Tres versiones, todas en código e instanciadas:
//   baja: sobre un cuenco de caliza con pie torneado y aro de oro (paseo, puentes, camino a la playa, muelle)
//   colgante: de un cordón de oro con remate de caliza (barandales del mirador)
//   flotante: sobre una hoja de loto en el agua (espejos de agua de la entrada y de los escenarios)
// Medidas en fracción de la altura (h). De día la luz apenas se nota; de noche (uLuz de ciclo.js) brillan el centro y el tejido.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// el tejido: hilos en espiral hacia los dos lados más un cinturón; se cierra arriba y abajo
function tejido(rx, ry, yc, n, giro, grueso, seg = 22) {
  const partes = [];
  for (const sentido of [1, -1]) for (let k = 0; k < n; k++) {
    const f0 = (k / n) * Math.PI * 2 + (sentido < 0 ? Math.PI / n : 0), pts = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, th = 0.08 + t * (Math.PI - 0.16), f = f0 + sentido * giro * t, r = rx * Math.sin(th) * (1 + 0.06 * Math.sin(th * 3));
      pts.push(new THREE.Vector3(r * Math.cos(f), yc + ry * Math.cos(th), r * Math.sin(f)));
    }
    partes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, grueso, 3, false));   // (13 dic 2026) antes seg * 2 y 4 lados: 7 mil triángulos por lámpara
  }
  [0.35, -0.2].forEach((c) => { const th = Math.acos(c), g = new THREE.TorusGeometry(rx * Math.sin(th) * 1.02, grueso * 1.3, 3, 28).rotateX(Math.PI / 2).translate(0, yc + ry * c, 0); partes.push(g); });
  return mergeGeometries(partes.map((g) => { g.deleteAttribute("uv"); return g.index ? g.toNonIndexed() : g; }));
}
const centro = (r, ry, yc) => new THREE.SphereGeometry(r, 14, 10).scale(1, ry / r, 1).translate(0, yc, 0);

export function crearCapullos(scene, { matMuro, uLuz, sombras = false, ligero = false }) {
  const n = ligero ? 6 : 9;
  const matFibra = new THREE.MeshStandardMaterial({ color: "#d8b15c", metalness: 0.65, roughness: 0.38, emissive: "#ffb257", emissiveIntensity: 0 });
  const matLuz = new THREE.MeshStandardMaterial({ color: "#fff2d8", roughness: 0.4, emissive: "#ffc77d", emissiveIntensity: 0.3 });
  const matOroC = new THREE.MeshStandardMaterial({ color: "#d9b35f", metalness: 0.85, roughness: 0.3 });
  const matHoja = new THREE.MeshStandardMaterial({ color: "#5f8a4e", roughness: 0.7, side: THREE.DoubleSide });
  const matPetalo = new THREE.MeshStandardMaterial({ color: "#f7e3e6", roughness: 0.6, emissive: "#ffd9c0", emissiveIntensity: 0 });
  const TIPOS = {
    baja: [
      [tejido(0.2, 0.25, 0.86, n, Math.PI * 0.95, 0.011), matFibra],
      [centro(0.12, 0.16, 0.86), matLuz],
      [new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.22, 0.035], [0.17, 0.09], [0.08, 0.2], [0.058, 0.42], [0.07, 0.5], [0.14, 0.56], [0.22, 0.6], [0.245, 0.635], [0.23, 0.65], [0.16, 0.63], [0, 0.62]].map(([r, y]) => new THREE.Vector2(r, y)), 28), matMuro],
      [new THREE.TorusGeometry(0.246, 0.012, 6, 40).rotateX(Math.PI / 2).translate(0, 0.638, 0), matOroC],
      [new THREE.TorusGeometry(0.06, 0.01, 6, 24).rotateX(Math.PI / 2).translate(0, 0.46, 0), matOroC],
    ],
    colgante: [
      [tejido(0.2, 0.25, 0.42, n, Math.PI * 0.95, 0.012), matFibra],
      [centro(0.12, 0.16, 0.42), matLuz],
      [new THREE.CylinderGeometry(0.008, 0.008, 0.36, 6).translate(0, 0.84, 0), matOroC],
      [new THREE.LatheGeometry([[0, 0.66], [0.06, 0.66], [0.09, 0.7], [0.05, 0.76], [0, 0.78]].map(([r, y]) => new THREE.Vector2(r, y)), 20), matMuro],
    ],
    flotante: [
      [tejido(0.2, 0.24, 0.3, n, Math.PI * 0.95, 0.012), matFibra],
      [centro(0.12, 0.15, 0.3), matLuz],
      [(() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.absarc(0, 0, 0.42, 0.25, Math.PI * 2 - 0.05, false); s.lineTo(0, 0); return new THREE.ShapeGeometry(s, 24).rotateX(-Math.PI / 2).translate(0, 0.03, 0); })(), matHoja],
      [mergeGeometries([...Array(8)].map((_, k) => new THREE.SphereGeometry(0.1, 8, 6).scale(0.55, 0.35, 1.2).translate(0, 0.04, 0.24).rotateY((k / 8) * Math.PI * 2))), matPetalo],
    ],
  };
  const lista = { baja: [], colgante: [], flotante: [] };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), eje = new THREE.Vector3(0, 1, 0);
  // x, y, z: el pie de la lámpara (en la colgante, su parte de abajo); h: alto; ry: giro
  function poner(tipo, x, y, z, h = 1, ry = 0) { lista[tipo].push(m4.compose(v.set(x, y, z), q.setFromAxisAngle(eje, ry), s.set(h, h, h)).clone()); }
  function armar() {
    for (const [tipo, partes] of Object.entries(TIPOS)) {
      const ms = lista[tipo]; if (!ms.length) continue;
      partes.forEach(([geo, mt]) => {
        const im = new THREE.InstancedMesh(geo, mt, ms.length); ms.forEach((mm, k) => im.setMatrixAt(k, mm));
        im.castShadow = sombras && mt === matMuro; im.receiveShadow = sombras; im.computeBoundingSphere(); scene.add(im);
      });
    }
  }
  // de día casi apagadas; de noche el centro y el tejido encendidos
  function actualizar() {
    const n = uLuz.value;
    matLuz.emissiveIntensity = 0.3 + n * 2.6; matFibra.emissiveIntensity = n * 0.55; matPetalo.emissiveIntensity = n * 0.25;
  }
  // las de pie (cuenco de caliza ~1.1 m): la cámara no se mete en ellas (13 dic 2026: en las galerías se quedaba adentro del tejido)
  const obstaculos = () => lista.baja.map((m) => { const e = m.elements, h = Math.hypot(e[0], e[1], e[2]); return { x: e[12], z: e[14], y0: e[13], y1: e[13] + 1.15 * h, r: 0.3 * h }; });
  return { poner, armar, actualizar, obstaculos };
}
