// Wellness City: colibríes que van de flor en flor por las jardineras del borde (r 90).
// Vuelan rápido entre flores, se quedan suspendidos libando y, si pasas cerca, a veces llegan a verte a la cara.
// De día; al anochecer se van (de noche están las mariposas). Todo en 3 dibujos: cuerpos instanciados y las dos alas.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const R_FLORES = 90;
const azar = (a, b) => a + Math.random() * (b - a);
const difAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// cuerpo: verde tornasol, garganta roja, pico largo y oscuro, cola corta (mira a +z)
function geoCuerpo() {
  const pintar = (g, c) => { const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
  const quitarUV = (g) => { g.deleteAttribute("uv"); return g; };
  const cuerpo = new THREE.SphereGeometry(0.045, 10, 8); cuerpo.scale(0.9, 0.85, 1.6);
  const cabeza = new THREE.SphereGeometry(0.032, 10, 8); cabeza.translate(0, 0.025, 0.07);
  const garganta = new THREE.SphereGeometry(0.026, 8, 6); garganta.translate(0, 0.005, 0.072);
  const pico = new THREE.CylinderGeometry(0.0025, 0.006, 0.085, 6); pico.rotateX(Math.PI / 2); pico.translate(0, 0.024, 0.14);
  const cola = new THREE.ConeGeometry(0.022, 0.07, 6); cola.rotateX(-Math.PI / 2); cola.scale(1, 0.4, 1); cola.translate(0, -0.005, -0.1);
  const ojoI = new THREE.SphereGeometry(0.007, 6, 4); ojoI.translate(-0.022, 0.035, 0.085);
  const ojoD = ojoI.clone(); ojoD.translate(0.044, 0, 0);
  return mergeGeometries([
    pintar(quitarUV(cuerpo), "#2f9e6e"), pintar(quitarUV(cabeza), "#3aa877"), pintar(quitarUV(garganta), "#d6304a"),
    pintar(quitarUV(pico), "#24201c"), pintar(quitarUV(cola), "#1d5e48"), pintar(quitarUV(ojoI), "#111111"), pintar(quitarUV(ojoD), "#111111"),
  ]);
}

export function crearColibries(scene, { ligero, cantidad }) {
  const N = cantidad ?? (ligero ? 6 : 10);
  const ESC = 1.5;   // un poco más grandes que en la vida real, para que se vean
  const cuerpos = new THREE.InstancedMesh(geoCuerpo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.35 }), N);
  // alas: planos translúcidos con la bisagra en el cuerpo; aletean tan rápido que se ven como un borrón
  const gD = new THREE.PlaneGeometry(0.11, 0.035); gD.translate(0.055, 0, 0); gD.rotateX(-Math.PI / 2); gD.translate(0.02, 0.02, 0.01);
  const gI = gD.clone(); gI.scale(-1, 1, 1);
  const matAla = new THREE.MeshBasicMaterial({ color: "#d9efe6", transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  const alaD = new THREE.InstancedMesh(gD, matAla, N), alaI = new THREE.InstancedMesh(gI, matAla, N);
  for (const m of [cuerpos, alaD, alaI]) { m.frustumCulled = false; scene.add(m); }

  const flor = (a, lado) => ({ x: Math.cos(a) * (R_FLORES + lado * 0.75), y: azar(0.9, 1.25), z: Math.sin(a) * (R_FLORES + lado * 0.75), a, cx: Math.cos(a) * R_FLORES, cz: Math.sin(a) * R_FLORES });
  const C = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + azar(-0.2, 0.2), f = flor(a, Math.random() < 0.5 ? -1 : 1);
    C.push({ pos: new THREE.Vector3(f.x, f.y, f.z), desde: new THREE.Vector3(), meta: f, estado: "libar", espera: azar(1, 4), u: 0, dura: 1, rumbo: Math.atan2(f.cx - f.x, f.cz - f.z), fase: Math.random() * 9, curioso: 0 });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qz = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const OCULTO = new THREE.Matrix4().makeScale(0, 0, 0);
  let visibles = true;

  function volarA(c, meta, dura) { c.desde.copy(c.pos); c.meta = meta; c.u = 0; c.dura = dura; c.estado = "volar"; }
  function siguiente(c) {
    // la flor siguiente: cerca, a lo largo de las jardineras (a veces cruza al otro lado)
    const a = c.meta.a + azar(0.03, 0.14) * (Math.random() < 0.5 ? -1 : 1), f = flor(a, Math.random() < 0.5 ? -1 : 1);
    volarA(c, f, Math.max(0.5, c.pos.distanceTo(new THREE.Vector3(f.x, f.y, f.z)) / 5));
  }

  return {
    aves: C,
    update(dt, t, yo, noche = 0) {
      const ver = noche < 0.6;
      if (ver !== visibles) { visibles = ver; cuerpos.visible = alaD.visible = alaI.visible = ver; }
      if (!ver) return;
      const adelante = { x: Math.sin(yo.rotation.y), z: Math.cos(yo.rotation.y) }, py = yo.position;
      for (let i = 0; i < N; i++) {
        const c = C[i];
        const dYo = Math.hypot(c.pos.x - py.x, c.pos.z - py.z);
        if (dYo > 90) { if (Math.random() < 0.7) continue; }   // los lejanos, menos seguido
        if (c.estado === "volar") {
          c.u = Math.min(1, c.u + dt / c.dura);
          const k = c.u * c.u * (3 - 2 * c.u), arco = Math.sin(c.u * Math.PI) * 0.6;
          const mx = c.meta.x, my = c.meta.y, mz = c.meta.z;
          const px = c.pos.x, pz = c.pos.z;
          c.pos.set(c.desde.x + (mx - c.desde.x) * k, c.desde.y + (my - c.desde.y) * k + arco, c.desde.z + (mz - c.desde.z) * k);
          const dx = c.pos.x - px, dz = c.pos.z - pz;
          if (dx * dx + dz * dz > 1e-7) c.rumbo += difAng(Math.atan2(dx, dz) - c.rumbo) * Math.min(1, dt * 10);
          if (c.u >= 1) { c.estado = c.curioso > 0 ? "verte" : "libar"; c.espera = c.curioso > 0 ? azar(2.5, 4) : azar(1.5, 4.5); }
        } else {
          c.espera -= dt;
          // suspendido: se mece un poco y mira a la flor (hacia el borde) o a ti
          const mira = c.estado === "verte" ? Math.atan2(py.x - c.pos.x, py.z - c.pos.z) : Math.atan2(c.meta.cx - c.pos.x, c.meta.cz - c.pos.z);
          c.rumbo += difAng(mira - c.rumbo) * Math.min(1, dt * 6);
          c.pos.y = c.meta.y + Math.sin(t * 3 + c.fase) * 0.03;
          if (c.espera <= 0) {
            if (c.estado === "verte") { c.curioso = 0; siguiente(c); }
            else if (dYo < 7 && Math.random() < 0.35) {   // curioso: llega a verte a la cara
              c.curioso = 1;
              volarA(c, { x: py.x + adelante.x * 1.2, y: py.y + 1.7, z: py.z + adelante.z * 1.2, a: c.meta.a }, 0.8);
            } else siguiente(c);
          }
        }
        // si está viéndote y te mueves, te sigue un poquito
        if (c.estado === "verte") { const mx = py.x + adelante.x * 1.2, mz = py.z + adelante.z * 1.2; c.pos.x += (mx - c.pos.x) * Math.min(1, dt * 1.5); c.pos.z += (mz - c.pos.z) * Math.min(1, dt * 1.5); c.meta.y = py.y + 1.7; }
        const inclina = c.estado === "volar" ? 0.35 : -0.15;
        q.setFromEuler(e.set(inclina, c.rumbo, 0, "YXZ"));
        s.setScalar(ESC);
        m4.compose(c.pos, q, s); cuerpos.setMatrixAt(i, m4);
        const flap = Math.sin(t * 70 + c.fase) * 1.1;
        m4.compose(c.pos, qa.copy(q).multiply(qz.setFromAxisAngle(Z, flap)), s); alaD.setMatrixAt(i, m4);
        m4.compose(c.pos, qa.copy(q).multiply(qz.setFromAxisAngle(Z, -flap)), s); alaI.setMatrixAt(i, m4);
      }
      cuerpos.instanceMatrix.needsUpdate = alaD.instanceMatrix.needsUpdate = alaI.instanceMatrix.needsUpdate = true;
    },
  };
}
