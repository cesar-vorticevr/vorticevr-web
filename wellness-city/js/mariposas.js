// Wellness Business Summit: mariposas monarca de luz que salen de noche.
// A ti te acompañan dos, chicas, que vuelan a la altura de tus hombros y sueltan unas pocas esporas doradas que caen muy despacio;
// una luz cálida, del lado de la cámara, te alumbra a ti y al camino. Cada visitante trae la suya y un resplandor suave a sus pies.
// En el milagro (a cualquier hora) llegan muchas mariposas de lejos, una tras otra, te rodean y te elevan; arriba te envuelve
// un aura dorada. Al final se van volando.
// Todo va en 5 dibujos: alas izquierdas y derechas instanciadas, sus brillos, las esporas y los resplandores del piso.
import * as THREE from "three";
import { texBrillo } from "./mundo.js";

// ala de monarca en un canvas: naranja con venas negras, borde negro con puntos blancos
function texAla() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const g = cv.getContext("2d");
  const forma = new Path2D("M4 64 C 20 8, 92 0, 124 18 C 118 46, 96 60, 70 66 C 98 74, 112 96, 100 120 C 70 126, 26 104, 4 64 Z");
  g.fillStyle = "#121212"; g.fill(forma);
  g.save(); g.clip(forma);
  const gr = g.createRadialGradient(20, 64, 4, 40, 64, 110);
  gr.addColorStop(0, "#ffd27a"); gr.addColorStop(0.55, "#ff9a1f"); gr.addColorStop(1, "#e2620a");
  g.fillStyle = gr; g.fill(new Path2D("M10 64 C 24 18, 86 10, 112 24 C 106 44, 90 56, 66 64 C 90 74, 100 94, 92 112 C 66 116, 30 98, 10 64 Z"));
  g.strokeStyle = "#121212"; g.lineWidth = 3;
  for (const [x, y] of [[112, 24], [96, 50], [66, 64], [92, 112], [60, 104]]) { g.beginPath(); g.moveTo(6, 64); g.quadraticCurveTo((x + 6) / 2, (y + 64) / 2 + 6, x, y); g.stroke(); }
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 14; i++) { const k = i / 13, x = 30 + k * 88, y = 10 + Math.sin(k * 3.1) * 8; g.beginPath(); g.arc(x, y + 4, 1.8, 0, 7); g.fill(); }
  g.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function crearMariposas(scene, { yo, gente, ligero, camara }) {
  const MIAS = 2, HOMBROS = 1.45, ELEVAN = ligero ? 12 : 20;
  const bots = gente.bots, N = MIAS + ELEVAN + bots.length;
  const tex = texAla();
  // ala derecha de x 0 a +0.22 (bisagra en el cuerpo); la izquierda es su espejo
  const gD = new THREE.PlaneGeometry(0.22, 0.2); gD.rotateX(-Math.PI / 2); gD.translate(0.11, 0, 0);
  const gI = gD.clone(); gI.scale(-1, 1, 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false, opacity: 0 });
  mat.color.setRGB(1.5, 1.35, 1.2);   // un poco encendidas
  const alaD = new THREE.InstancedMesh(gD, mat, N), alaI = new THREE.InstancedMesh(gI, mat, N); alaD.userData.dinamico = alaI.userData.dinamico = true;
  alaD.frustumCulled = alaI.frustumCulled = false; scene.add(alaD, alaI);

  // brillo alrededor de cada mariposa
  const pb = new Float32Array(N * 3), gB = new THREE.BufferGeometry(); gB.setAttribute("position", new THREE.BufferAttribute(pb, 3));
  const matB = new THREE.PointsMaterial({ map: texBrillo("#ffb347"), size: ligero ? 0.55 : 0.45, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const brillos = new THREE.Points(gB, matB); brillos.frustumCulled = false; scene.add(brillos);

  // resplandor cálido en el piso bajo cada persona (tú y los visitantes)
  const nP = 1 + bots.length;
  const matP = new THREE.MeshBasicMaterial({ map: texBrillo("#ffc27a"), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const gP = new THREE.PlaneGeometry(1, 1); gP.rotateX(-Math.PI / 2);
  const pisos = new THREE.InstancedMesh(gP, matP, nP); pisos.userData.dinamico = true; pisos.frustumCulled = false; pisos.renderOrder = 1; scene.add(pisos);

  // aura dorada que te envuelve arriba, en el milagro
  const matAura = new THREE.SpriteMaterial({ map: texBrillo("#ffd27a"), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const aura = new THREE.Sprite(matAura); aura.visible = false; scene.add(aura);
  const matAura2 = matAura.clone(); matAura2.map = texBrillo("#fff6dc");
  const aura2 = new THREE.Sprite(matAura2); aura2.visible = false; scene.add(aura2);

  // la luz que te alumbra a ti y al camino: alta y del lado de la cámara, para que no quedes a contraluz (una sola, también en celular)
  const luz = new THREE.PointLight("#ffd3a0", 0, 22, 1.1); scene.add(luz);

  // esporas: tus mariposas sueltan unas pocas que caen flotando, muy lento, y se apagan
  const nD = ligero ? 7 : 10, pd = new Float32Array(nD * 3), cd = new Float32Array(nD * 3);
  const esporas = Array.from({ length: nD }, (_, i) => ({ x: 0, y: -99, z: 0, vida: 1 + i / nD, dura: 1, f: Math.random() * 9 }));
  const gD2 = new THREE.BufferGeometry(); gD2.setAttribute("position", new THREE.BufferAttribute(pd, 3)); gD2.setAttribute("color", new THREE.BufferAttribute(cd, 3));
  const matD = new THREE.PointsMaterial({ map: texBrillo("#ffffff"), size: ligero ? 0.07 : 0.055, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const destellos = new THREE.Points(gD2, matD); destellos.frustumCulled = false; scene.add(destellos);
  const oro = new THREE.Color("#ffd36b");

  // cada mariposa: a quién sigue, radio, altura, velocidad y fase
  const M = [];
  for (let i = 0; i < N; i++) {
    const mia = i < MIAS, eleva = i >= MIAS && i < MIAS + ELEVAN;
    if (eleva) {   // las del milagro: te rodean de los pies a la cabeza
      const k = i - MIAS;
      const a = Math.random() * Math.PI * 2, lejos = 22 + Math.random() * 18;
      M.push({ dueño: null, mia: true, eleva: true, r: 0.6 + (k % 4) * 0.13, y: 0.1 + ((k * 7) % ELEVAN / ELEVAN) * 1.9, v: (0.9 + Math.random() * 0.6) * (k % 2 ? 1 : -1),
        f: (k / ELEVAN) * Math.PI * 2, espera: (k / ELEVAN) * 9 + Math.random() * 1.5,   // llegan una tras otra en los primeros 12 s
        ox: Math.cos(a) * lejos, oy: 4 + Math.random() * 10, oz: Math.sin(a) * lejos, aleteo: 12 + Math.random() * 5, pos: new THREE.Vector3(), prev: new THREE.Vector3(), rumbo: 0 });
      continue;
    }
    // las tuyas giran juntas a la altura de los hombros, una de cada lado
    M.push({ dueño: mia ? null : bots[i - MIAS - ELEVAN], mia, r: mia ? 0.55 : 0.45 + Math.random() * 0.15,
      y: mia ? HOMBROS + (i ? 0.12 : 0) : 1.35 + Math.random() * 0.2, v: mia ? 0.9 : (0.5 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1),
      f: mia ? i * Math.PI : Math.random() * 100, aleteo: 9 + Math.random() * 5, pos: new THREE.Vector3(), prev: new THREE.Vector3(), rumbo: 0 });
  }
  const m4 = new THREE.Matrix4(), haciaCam = new THREE.Vector3(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), adelante = new THREE.Vector3();
  const OCULTO = new THREE.Matrix4().makeScale(0, 0, 0), qz = new THREE.Quaternion(), escPiso = new THREE.Vector3();
  let visibles = false;

  return {
    // noche: 0 a 1; milagro: 0 a 1 (durante el milagro salen aunque sea de día)
    update(dt, t, noche, mg = null) {
      const nN = Math.max(0, Math.min(1, (noche - 0.15) / 0.6));   // aparecen al anochecer
      const milagro = mg?.activo ? mg.brillo : 0, tm = mg?.activo ? mg.tiempo : -1, lev = mg?.activo ? mg.levita : 0;
      const n = Math.max(nN, milagro);
      // aura: crece mientras subes y es muy fuerte arriba
      const ka = Math.pow(lev, 1.5);
      aura.visible = aura2.visible = ka > 0.01;
      if (aura.visible) {
        const pa = yo.g.position, lat = 1 + 0.08 * Math.sin(t * 2.2);
        aura.position.set(pa.x, pa.y + 0.9, pa.z); aura.scale.setScalar(5.5 * ka * lat); matAura.opacity = ka * 0.5;
        aura2.position.copy(aura.position); aura2.scale.setScalar(2.4 * ka * lat); matAura2.opacity = ka * 0.35;
      }
      const ver = n > 0.01;
      if (ver !== visibles) { visibles = ver; alaD.visible = alaI.visible = brillos.visible = pisos.visible = destellos.visible = ver; }
      luz.intensity = Math.max(nN * (ligero ? 9 : 11), ka * 12);
      if (!ver) return;
      mat.opacity = Math.min(1, n * 1.4); matB.opacity = n * 0.6; matP.opacity = nN * 0.35; matD.opacity = n;

      const p = yo.g.position;
      adelante.set(Math.sin(yo.g.rotation.y), 0, Math.cos(yo.g.rotation.y));
      // la luz va arriba, entre la cámara y tú: alumbra lo que ves de tu personaje y el camino de enfrente
      haciaCam.set(camara.position.x - p.x, 0, camara.position.z - p.z);
      if (haciaCam.lengthSq() > 1e-4) haciaCam.normalize(); else haciaCam.copy(adelante).negate();
      luz.position.set(p.x + haciaCam.x * 1.6, p.y + 3.4, p.z + haciaCam.z * 1.6);

      for (let i = 0; i < N; i++) {
        const b = M[i];
        const c = b.mia ? p : b.dueño.g.position;
        if (b.eleva && milagro < 0.02) { alaD.setMatrixAt(i, OCULTO); alaI.setMatrixAt(i, OCULTO); pb.set([0, -99, 0], i * 3); continue; }
        if (!b.mia && (!b.dueño.g.visible || Math.hypot(c.x - p.x, c.z - p.z) > 70)) { alaD.setMatrixAt(i, OCULTO); alaI.setMatrixAt(i, OCULTO); pb.set([0, -99, 0], i * 3); continue; }
        const a = t * b.v + b.f;
        b.prev.copy(b.pos);
        b.pos.set(
          c.x + Math.cos(a) * b.r + Math.sin(t * 0.7 + b.f) * 0.12,
          c.y + b.y + Math.sin(t * 1.9 + b.f) * 0.12,
          c.z + Math.sin(a) * b.r + Math.cos(t * 0.6 + b.f) * 0.12);
        if (b.eleva) {
          // llega de lejos haciendo una curva y, al final, se va del otro lado
          const u = suave((tm - b.espera) / 6), w = suave((tm - 84 - b.espera * 0.25) / 4.5);
          if (u <= 0) { alaD.setMatrixAt(i, OCULTO); alaI.setMatrixAt(i, OCULTO); pb.set([0, -99, 0], i * 3); b.prev.set(0, 0, 0); continue; }
          const arco = Math.sin(u * Math.PI) * 3 + Math.sin(w * Math.PI) * 3;
          const llega = 1 - u, va = w;
          b.pos.x += b.ox * llega - b.ox * va + b.oz * 0.3 * Math.sin(u * Math.PI);
          b.pos.y += b.oy * llega + b.oy * va + arco;
          b.pos.z += b.oz * llega - b.oz * va - b.ox * 0.3 * Math.sin(u * Math.PI);
        }
        if (b.prev.lengthSq() === 0) b.prev.copy(b.pos);
        const dx = b.pos.x - b.prev.x, dz = b.pos.z - b.prev.z;
        if (dx * dx + dz * dz > 1e-6) { const r = Math.atan2(dx, dz), d = Math.atan2(Math.sin(r - b.rumbo), Math.cos(r - b.rumbo)); b.rumbo += d * Math.min(1, dt * 6); }
        const flap = 0.15 + Math.abs(Math.sin(t * b.aleteo + b.f)) * 1.1;   // aletea (0.15 a 1.25 rad)
        q.setFromEuler(e.set(-0.25, b.rumbo, 0, "YXZ"));
        s.setScalar(b.eleva ? 0.6 : b.mia ? 0.6 : 0.5);
        m4.compose(b.pos, qa.copy(q).multiply(qz.setFromAxisAngle(Z, flap)), s); alaD.setMatrixAt(i, m4);
        m4.compose(b.pos, qa.copy(q).multiply(qz.setFromAxisAngle(Z, -flap)), s); alaI.setMatrixAt(i, m4);
        pb.set([b.pos.x, b.pos.y, b.pos.z], i * 3);
      }
      alaD.instanceMatrix.needsUpdate = alaI.instanceMatrix.needsUpdate = true;
      gB.attributes.position.needsUpdate = true;

      // esporas: nacen en una de tus dos mariposas y caen flotando (unos 10 cm por segundo), meciéndose; se quedan donde las soltaste
      for (let i = 0; i < nD; i++) {
        const e = esporas[i];
        e.vida += dt / e.dura;
        if (e.vida >= 1) { const m = M[i % MIAS].pos; e.x = m.x; e.y = m.y - 0.05; e.z = m.z; e.vida = 0; e.dura = 7 + Math.random() * 5; e.f = Math.random() * 9; }
        e.y -= dt * 0.1; e.x += Math.sin(t * 0.5 + e.f) * dt * 0.05; e.z += Math.cos(t * 0.4 + e.f) * dt * 0.05;
        pd[i * 3] = e.x; pd[i * 3 + 1] = e.y; pd[i * 3 + 2] = e.z;
        const b = Math.sin(Math.min(1, e.vida) * Math.PI) * 0.8;
        cd[i * 3] = oro.r * b; cd[i * 3 + 1] = oro.g * b; cd[i * 3 + 2] = oro.b * b;
      }
      gD2.attributes.position.needsUpdate = true; gD2.attributes.color.needsUpdate = true;

      // resplandor bajo cada persona
      for (let k = 0; k < nP; k++) {
        const g = k === 0 ? yo.g : bots[k - 1].g;
        if (k > 0 && (!g.visible || Math.hypot(g.position.x - p.x, g.position.z - p.z) > 70)) { pisos.setMatrixAt(k, OCULTO); continue; }
        const tam = k === 0 ? 3 : 2.2;
        m4.compose(s.set(g.position.x, g.position.y + 0.09, g.position.z), qa.identity(), escPiso.set(tam, 1, tam)); pisos.setMatrixAt(k, m4);
      }
      pisos.instanceMatrix.needsUpdate = true;
    },
  };
}
const Z = new THREE.Vector3(0, 0, 1);
const suave = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
