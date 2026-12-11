// Wellness Business Summit: fauna de la playa y el mar del sur.
// Flamencos rosados en el agua bajita a los lados del muelle (caminan, comen con la cabeza al agua, duermen en una pata, se acicalan
// y se apartan si te acercas) y tortugas marinas verdes que nadan cerca de la playa y el muelle y a veces suben a respirar.
// Modelos de Meshy con esqueleto hecho en Blender (tools/flamenco-rig.py, tools/tortuga-rig.py). En celular, modelos/cel/.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { clone as clonarEsqueleto } from "three/addons/utils/SkeletonUtils.js";
import { COSTA, MAR, altura, orilla } from "./mundo.js";

const draco = new DRACOLoader().setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/");
const cargador = new GLTFLoader().setDRACOLoader(draco);
const azar = (a, b) => a + Math.random() * (b - a);
const difAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SUR = Math.PI / 2;

// Flamencos: en una franja de agua bajita (de 15 a 40 cm), a un lado u otro del muelle
const LADOS = [[SUR + 0.1, SUR + 0.42], [SUR - 0.42, SUR - 0.1]];
function enAguaBajita(lado, cerca) {
  const [a0, a1] = LADOS[lado];
  let a = cerca ? Math.atan2(cerca.z, cerca.x) + azar(-0.05, 0.05) : azar(a0, a1);
  a = Math.min(a1, Math.max(a0, a));
  const r = COSTA(a) + azar(1.5, 4);
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}
// Tortugas: mar adentro, frente a la playa (de 1.5 a 4 m de hondo), sin cruzar el muelle por debajo de la gente
function enMar() {
  const a = SUR + azar(-0.55, 0.55), r = COSTA(a) + azar(14, 40);
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}

function cargarModelo(nombre, ligero, sombras) {
  return cargador.loadAsync(new URL(`../modelos/${ligero ? "cel/" : ""}${nombre}.glb`, import.meta.url).href).then((gltf) => {
    gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = sombras; o.frustumCulled = false; if (o.material.map) o.material.map.anisotropy = 4; } });
    return gltf;
  });
}
function animar(modelo, gltf) {
  const mezcla = new THREE.AnimationMixer(modelo), acc = {};
  for (const c of gltf.animations) acc[c.name] = mezcla.clipAction(c);
  return { mezcla, acc, actual: null };
}
function poner(v, nombre, ritmo = 1) {
  const a = v.acc[nombre]; if (!a) return;
  a.timeScale = ritmo;
  if (v.actual === a) return;
  a.reset().play();
  if (v.actual) v.actual.crossFadeTo(a, 0.5, false);
  v.actual = a;
}

export function crearFauna(scene, { ligero, sombras, flamencos = ligero ? 3 : 5, tortugas = ligero ? 2 : 4 }) {
  const F = [], T = [];
  const listoF = flamencos <= 0 ? Promise.resolve() : cargarModelo("flamenco", ligero, sombras).then((gltf) => {
    for (let k = 0; k < flamencos; k++) {
      const modelo = clonarEsqueleto(gltf.scene), g = new THREE.Group();
      g.add(modelo); g.scale.setScalar(azar(0.9, 1.05));
      const lado = k % 2, p = enAguaBajita(lado);
      g.position.set(p.x, altura(p.x, p.z), p.z); g.rotation.y = azar(0, Math.PI * 2);
      scene.add(g);
      const v = { g, lado, ...animar(modelo, gltf), estado: "quieto", espera: azar(1, 6), meta: null, huye: false };
      poner(v, ["Quieto", "Comer", "UnaPata"][k % 3]); v.mezcla.setTime(azar(0, 5));
      F.push(v);
    }
  }).catch((e) => console.warn("Sin flamencos:", e));
  const listoT = tortugas <= 0 ? Promise.resolve() : cargarModelo("tortuga", ligero, sombras).then((gltf) => {
    for (let k = 0; k < tortugas; k++) {
      const modelo = clonarEsqueleto(gltf.scene), g = new THREE.Group();
      g.add(modelo); g.scale.setScalar(azar(0.85, 1.1));
      const p = enMar();
      g.position.set(p.x, MAR - azar(0.6, 1.1), p.z);
      scene.add(g);
      const v = { g, ...animar(modelo, gltf), meta: enMar(), hondo: azar(0.6, 1.1), respira: azar(15, 40), alzada: 0, rumbo: azar(0, Math.PI * 2), giro: 0, vel: 0.6 };
      poner(v, "Nadar"); v.mezcla.setTime(azar(0, 2));
      T.push(v);
    }
  }).catch((e) => console.warn("Sin tortugas:", e));

  function siguiente(v) {
    const r = Math.random();
    if (r < 0.35) { v.estado = "andar"; v.meta = enAguaBajita(v.lado, Math.random() < 0.7 ? v.g.position : null); poner(v, "Caminar"); }
    else if (r < 0.65) { v.estado = "comer"; v.espera = azar(8, 16); poner(v, "Comer"); }
    else if (r < 0.8) { v.estado = "pata"; v.espera = azar(10, 25); poner(v, "UnaPata"); }
    else if (r < 0.92) { v.estado = "acicalar"; v.espera = 6; poner(v, "Acicalarse"); }
    else { v.estado = "quieto"; v.espera = azar(3, 7); poner(v, "Quieto"); }
  }

  function update(dt, yo, levita = 0) {
    for (const v of F) {
      const p = v.g.position, dx = yo.x - p.x, dz = yo.z - p.z, dYo = Math.hypot(dx, dz);
      if (dYo > 120 && Math.random() < 0.6) continue;
      const d0 = dYo > 120 ? dt * 2.5 : dt;
      // si te acercas, se aparta caminando por el agua (nunca corre ni vuela: es la isla sagrada)
      if (dYo < 4.5 && !v.huye) {
        const a = Math.atan2(-dz, -dx) + azar(-0.5, 0.5), m = { x: p.x + Math.cos(a) * 6, z: p.z + Math.sin(a) * 6 };
        v.huye = true; v.estado = "andar"; v.meta = enAguaBajita(v.lado, m); poner(v, "Caminar", 1.6);
      }
      if (v.estado === "andar") {
        const ex = v.meta.x - p.x, ez = v.meta.z - p.z, d = Math.hypot(ex, ez);
        if (d < 0.3) { v.huye = false; v.estado = "quieto"; v.espera = azar(2, 5); poner(v, "Quieto"); }
        else {
          const paso = Math.min(d, (v.huye ? 0.9 : 0.45) * d0);
          v.g.rotation.y += difAng(Math.atan2(ex, ez) - v.g.rotation.y) * Math.min(1, d0 * 3);
          if (Math.abs(difAng(Math.atan2(ex, ez) - v.g.rotation.y)) < 0.8) { p.x += (ex / d) * paso; p.z += (ez / d) * paso; }
        }
      } else {
        v.espera -= d0;
        if (v.espera <= 0) siguiente(v);
      }
      // en el milagro también flotan
      v.altoFlota ??= azar(1.5, 4);
      p.y = altura(p.x, p.z) + levita * (v.altoFlota + Math.sin(performance.now() / 900 + v.altoFlota) * 0.2);
      v.mezcla.update(d0);
    }
    for (const v of T) {
      const p = v.g.position;
      const lejos = Math.hypot(yo.x - p.x, yo.z - p.z) > 140;
      if (lejos && Math.random() < 0.6) continue;
      const d0 = lejos ? dt * 2.5 : dt;
      const ex = v.meta.x - p.x, ez = v.meta.z - p.z, d = Math.hypot(ex, ez);
      if (d < 2) v.meta = enMar();
      // da vueltas suaves; a ratos deja de remar y planea
      const quiere = difAng(Math.atan2(ex, ez) - v.rumbo);
      v.giro += (Math.max(-0.35, Math.min(0.35, quiere)) - v.giro) * Math.min(1, d0 * 0.8);
      v.rumbo += v.giro * d0;
      v.planea = (v.planea ?? azar(4, 10)) - d0;
      if (v.planea < 0) { const nada = v.actual === v.acc.Nadar; poner(v, nada ? "Planear" : "Nadar"); v.planea = nada ? azar(3, 6) : azar(6, 14); }
      const vel = v.actual === v.acc.Nadar ? 0.65 : 0.4;
      v.vel += (vel - v.vel) * Math.min(1, d0);
      p.x += Math.sin(v.rumbo) * v.vel * d0; p.z += Math.cos(v.rumbo) * v.vel * d0;
      // de vez en cuando sube a respirar (asoma la cabeza) y vuelve a bajar; en el milagro sube a la superficie
      v.respira -= d0;
      if (v.respira < 0) { v.alzada = Math.min(1, v.alzada + d0 * 0.25); if (v.respira < -9) { v.respira = azar(25, 50); } }
      else v.alzada = Math.max(0, v.alzada - d0 * 0.2);
      const sube = Math.max(v.alzada, levita);
      const fondo = orilla(p.x, p.z) + 0.35;   // el fondo del mar (sin el muelle: por abajo sí pasan)
      p.y = Math.max(fondo, MAR - v.hondo * (1 - sube) - 0.12 * sube + Math.sin(performance.now() / 1300 + v.hondo * 9) * 0.05);
      v.g.rotation.set(-0.25 * (v.respira < 0 && v.alzada < 1 ? 1 : 0) + Math.sin(performance.now() / 1700 + v.hondo) * 0.05, v.rumbo, -v.giro * 0.5, "YXZ");
      v.mezcla.update(d0 * (v.vel / 0.6));
    }
  }

  return { flamencos: F, tortugas: T, listo: Promise.all([listoF, listoT]), update };
}
