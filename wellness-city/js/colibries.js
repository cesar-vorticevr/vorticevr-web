// Wellness Business Summit: colibríes que van de flor en flor por las jardineras del borde (r 90).
// Vuelan rápido entre flores, se quedan suspendidos libando y, si pasas cerca, a veces llegan a verte a la cara.
// De día; al anochecer se van (de noche están las mariposas). Modelo de Meshy (colibrí garganta rubí, hoja de 4 vistas en
// docs/meshy/animales/colibri/) con esqueleto y aleteo de tools/colibri-rig.py; el clip Aletear se acelera (~17 aleteos por segundo).
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { clone as clonarEsqueleto } from "three/addons/utils/SkeletonUtils.js";

const R_FLORES = 90, VE = 60;   // se dibujan a menos de 60 m
const azar = (a, b) => a + Math.random() * (b - a);
const difAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const cargador = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/"));

export function crearColibries(scene, { ligero, cantidad, jardines = [] }) {
  const N = cantidad ?? (ligero ? 6 : 10);
  const ESC = 1.6;   // un poco más grandes que en la vida real (24 cm de alas), para que se vean

  const flor = (a, lado) => ({ x: Math.cos(a) * (R_FLORES + lado * 0.75), y: azar(0.9, 1.25), z: Math.sin(a) * (R_FLORES + lado * 0.75), a, cx: Math.cos(a) * R_FLORES, cz: Math.sin(a) * R_FLORES });
  const C = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + azar(-0.2, 0.2), f = flor(a, Math.random() < 0.5 ? -1 : 1);
    C.push({ pos: new THREE.Vector3(f.x, f.y, f.z), desde: new THREE.Vector3(), meta: f, estado: "libar", espera: azar(1, 4), u: 0, dura: 1, rumbo: Math.atan2(f.cx - f.x, f.cz - f.z), fase: Math.random() * 9, curioso: 0 });
  }
  // los de las casas de 3 pisos: siempre andan entre sus macetas (2 por casa, 1 en celular)
  const enMaceta = (lista) => { const f = lista[Math.floor(Math.random() * lista.length)], a = azar(0, 6.283), r = azar(0.45, 0.7);
    return { x: f.x + Math.cos(a) * r, y: f.y + azar(0.45, 0.8), z: f.z + Math.sin(a) * r, a: 0, cx: f.x, cz: f.z, lista }; };
  for (const lista of jardines) if (lista?.length) for (let k = 0; k < (ligero ? 1 : 2); k++) { const f = enMaceta(lista);
    C.push({ pos: new THREE.Vector3(f.x, f.y, f.z), desde: new THREE.Vector3(), meta: f, estado: "libar", espera: azar(1, 4), u: 0, dura: 1, rumbo: 0, fase: Math.random() * 9, curioso: 0, lista }); }
  const NT = C.length;
  let visibles = true;
  // el modelo: un clon con su esqueleto por colibrí
  cargador.loadAsync(new URL(`../modelos/${ligero ? "cel/" : ""}colibri.glb`, import.meta.url).href).then((gltf) => {
    const clip = gltf.animations.find((a) => a.name === "Aletear");
    for (const c of C) {
      const g = clonarEsqueleto(gltf.scene); g.scale.setScalar(ESC); g.rotation.order = "YXZ";
      g.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
      const mezcla = new THREE.AnimationMixer(g), a = mezcla.clipAction(clip); a.play(); a.time = Math.random() * clip.duration;
      c.g = g; c.mezcla = mezcla; c.aleteo = a; scene.add(g);
    }
  }).catch(() => {});

  function volarA(c, meta, dura) { c.desde.copy(c.pos); c.meta = meta; c.u = 0; c.dura = dura; c.estado = "volar"; }
  function siguiente(c) {
    // la flor siguiente: cerca, a lo largo de las jardineras (a veces cruza al otro lado)
    if (c.lista) { const f = enMaceta(c.lista); return volarA(c, f, Math.max(0.5, c.pos.distanceTo(new THREE.Vector3(f.x, f.y, f.z)) / 4)); }
    const a = c.meta.a + azar(0.03, 0.14) * (Math.random() < 0.5 ? -1 : 1), f = flor(a, Math.random() < 0.5 ? -1 : 1);
    volarA(c, f, Math.max(0.5, c.pos.distanceTo(new THREE.Vector3(f.x, f.y, f.z)) / 5));
  }

  return {
    aves: C,
    // uno llega a verte (sentado en el mirador): vuela desde sus flores y se queda suspendido frente a ti
    visitar(p, frente) {
      const c = C.filter((c) => c.estado !== "verte").sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p))[0];
      if (!c) return;
      c.curioso = 1;
      const meta = { x: p.x + frente.x * 1.1, y: p.y + 1.1, z: p.z + frente.z * 1.1, a: c.meta.a, cx: c.meta.cx, cz: c.meta.cz };
      volarA(c, meta, Math.min(9, Math.max(2, c.pos.distanceTo(new THREE.Vector3(meta.x, meta.y, meta.z)) / 9)));
    },
    update(dt, t, yo, noche = 0) {
      const ver = noche < 0.6;
      if (ver !== visibles) { visibles = ver; for (const c of C) if (c.g) c.g.visible = ver; }
      if (!ver) return;
      const adelante = { x: Math.sin(yo.rotation.y), z: Math.cos(yo.rotation.y) }, py = yo.position;
      for (let i = 0; i < NT; i++) {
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
              volarA(c, { x: py.x + adelante.x * 1.2, y: py.y + 1.7, z: py.z + adelante.z * 1.2, a: c.meta.a, cx: c.meta.cx, cz: c.meta.cz }, 0.8);
            } else siguiente(c);
          }
        }
        // si está viéndote y te mueves, te sigue un poquito
        if (c.estado === "verte") { const mx = py.x + adelante.x * 1.2, mz = py.z + adelante.z * 1.2; c.pos.x += (mx - c.pos.x) * Math.min(1, dt * 1.5); c.pos.z += (mz - c.pos.z) * Math.min(1, dt * 1.5); c.meta.y = py.y + (yo.userData.alturaCara ?? 1.7); }
        if (!c.g) continue;
        const cerca = dYo < VE; c.g.visible = cerca;
        if (!cerca) continue;
        // el modelo ya viene inclinado como suspendido; al volar de flor en flor se echa hacia adelante
        const inclina = c.estado === "volar" ? 0.55 * Math.sin(Math.min(1, c.u) * Math.PI) : 0;
        c.g.position.copy(c.pos); c.g.rotation.set(inclina, c.rumbo, Math.sin(t * 2.3 + c.fase) * 0.05);
        c.aleteo.timeScale = c.estado === "volar" ? 3.6 : 4.4;
        c.mezcla.update(dt);
      }
    },
  };
}
