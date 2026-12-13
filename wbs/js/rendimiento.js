// Rendimiento (13 dic 2026, César: "que se vea muy bien y que a la vez no se trabe"). Medido en la llegada: 10.5 M triángulos y
// ~900 dibujos; 4.3 M eran plantas de Poly Haven (helechos, calatheas y pachiras), 1 M las lámparas capullo y 0.5 M cojines.
// Recorte por instancia: en cada InstancedMesh fija se dibujan solo las copias que se verían de un tamaño útil en pantalla
// (radio / distancia > K). Las que quedan cerca se pasan al principio del arreglo y se baja count; se recalcula cuando la cámara
// se mueve más de 3 m. Las chiquitas (< 1.2 m) tampoco proyectan sombra. Las que se mueven por índice se marcan con
// userData.dinamico y no se tocan (alas de mariposas, losas de los puentes, charcos de luz, orbes de las pistas).
import * as THREE from "three";

export function crearRecorte({ ligero = false } = {}) {
  const K = ligero ? 0.03 : 0.022, MIN = ligero ? 26 : 34, PASO2 = 9;
  const grupos = [], vistos = new WeakSet(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  let tris = 0, f2 = 1;   // f2: factor de distancia al cuadrado (en VR se dibuja más cerca: cada cosa cuesta dos veces)
  function registrar(im) {
    vistos.add(im);
    if (im.userData.dinamico || im.count < 6) return;
    const g = im.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    const r0 = g.boundingSphere.radius, n = im.count, mats = im.instanceMatrix.array.slice(0, n * 16), cols = im.instanceColor ? im.instanceColor.array.slice(0, n * 3) : null;
    const pos = new Float32Array(n * 3), lim2 = new Float32Array(n), m4 = new THREE.Matrix4();
    let rMax = 0;
    for (let i = 0; i < n; i++) {
      m4.fromArray(mats, i * 16).decompose(v, q, s);
      const c = g.boundingSphere.center.clone().applyMatrix4(m4), r = r0 * Math.max(s.x, s.y, s.z);
      pos.set([c.x, c.y, c.z], i * 3); const d = Math.max(MIN, r / K); lim2[i] = d * d; rMax = Math.max(rMax, r);
    }
    if (rMax > 25) return;   // cosas enormes (el piso, el mar): nunca
    if (rMax < 1.2) im.castShadow = false;
    const t = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += t * n;
    // con versión lejana (pachira): de cerca la completa, más allá la ligera (sin sombra)
    const lj = im.userData.lejos, cerca2 = (ligero ? 30 : 42) ** 2;
    const matsL = lj ? lj.instanceMatrix.array.slice(0, n * 16) : null, tL = lj ? (lj.geometry.index ? lj.geometry.index.count : lj.geometry.attributes.position.count) / 3 : 0;
    grupos.push({ im, n, mats, cols, pos, lim2, t, lj, matsL, tL, cerca2, x: 1e9, z: 1e9, y: 1e9 });
  }
  // busca InstancedMesh nuevas (las plantas y piezas llegan después)
  function buscar(scene) { scene.traverse((o) => { if (o.isInstancedMesh && !vistos.has(o)) registrar(o); }); }
  let dibujados = 0;
  function update(cam) {
    const p = cam; dibujados = 0;
    for (const G of grupos) {
      if ((p.x - G.x) ** 2 + (p.y - G.y) ** 2 + (p.z - G.z) ** 2 < PASO2) { dibujados += G.im.count * G.t; continue; }
      G.x = p.x; G.y = p.y; G.z = p.z;
      const A = G.im.instanceMatrix.array, C = G.cols && G.im.instanceColor.array;
      let j = 0, jl = 0; const AL = G.lj && G.lj.instanceMatrix.array;
      for (let i = 0; i < G.n; i++) {
        const dx = G.pos[i * 3] - p.x, dy = G.pos[i * 3 + 1] - p.y, dz = G.pos[i * 3 + 2] - p.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > G.lim2[i] * f2) continue;
        if (AL && d2 > G.cerca2) { for (let k = 0; k < 16; k++) AL[jl * 16 + k] = G.matsL[i * 16 + k]; jl++; continue; }
        if (j !== i || G.im.count !== G.n) { for (let k = 0; k < 16; k++) A[j * 16 + k] = G.mats[i * 16 + k]; if (C) { C[j * 3] = G.cols[i * 3]; C[j * 3 + 1] = G.cols[i * 3 + 1]; C[j * 3 + 2] = G.cols[i * 3 + 2]; } }
        j++;
      }
      G.im.count = j; G.im.instanceMatrix.needsUpdate = true; if (C) G.im.instanceColor.needsUpdate = true;
      if (AL) { G.lj.count = jl; G.lj.instanceMatrix.needsUpdate = true; }
      dibujados += j * G.t + jl * G.tL;
    }
  }
  // Piezas sueltas chicas (filetes, cojines, marcos, letreros; ~800 dibujos en la llegada): a más de su distancia útil se pasan a
  // la capa 5 (la 1 y 2 son de los ojos en VR), que la cámara no dibuja (ni su sombra, ni los clics). Con capas y no con visible para no pelear con el código que
  // las enciende o apaga. La posición se lee de matrixWorld cada vez (algunas se mueven).
  const piezas = [], vistas = new WeakSet(), cs = new THREE.Vector3(), KP = ligero ? 60 : 75, MINP = ligero ? 30 : 42;   // distancia = KP·√radio (1 m: 75 m; 3.3 m: 136 m)
  let px = 1e9, pz = 1e9, py = 1e9, ocultas = 0;
  function buscarPiezas(scene) {
    scene.traverse((o) => {
      if (vistas.has(o)) return; vistas.add(o);
      if (!(o.isMesh || o.isPoints || o.isSprite) || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry) return;
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingSphere) return;
      const e = o.matrixWorld.elements, esc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
      const r = g.boundingSphere.radius * esc; if (!(r < 4)) return;
      const d = Math.max(MINP, KP * Math.sqrt(r)); piezas.push({ o, lim2: d * d }); px = 1e9;   // que se revisen ya
    });
  }
  function updatePiezas(p) {
    if ((p.x - px) ** 2 + (p.y - py) ** 2 + (p.z - pz) ** 2 < 4) return; px = p.x; py = p.y; pz = p.z; ocultas = 0;
    for (let i = piezas.length - 1; i >= 0; i--) {
      const P = piezas[i]; if (!P.o.parent) { piezas[i] = piezas[piezas.length - 1]; piezas.pop(); continue; }
      cs.copy(P.o.geometry.boundingSphere.center).applyMatrix4(P.o.matrixWorld);
      const lejos = cs.distanceToSquared(p) > P.lim2 * f2;
      if (lejos) { P.o.layers.set(5); ocultas++; } else P.o.layers.set(0);
    }
  }
  const escala = (f) => { if (f * f === f2) return; f2 = f * f; px = 1e9; grupos.forEach((G) => { G.x = 1e9; }); };
  return { escala, buscar: (scene) => { buscar(scene); buscarPiezas(scene); }, update: (p) => { update(p); updatePiezas(p); }, get piezas() { return piezas.length; }, get ocultas() { return ocultas; }, get grupos() { return grupos.length; }, get total() { return tris; }, get dibujados() { return dibujados; } };
}
