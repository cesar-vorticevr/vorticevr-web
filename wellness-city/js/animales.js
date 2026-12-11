// Wellness Business Summit: venados cola blanca que rondan por el paseo de las ramas y el bosque del oeste de la isla.
// Modelo de Meshy con esqueleto y animaciones hechas en Blender (tools/venado-rig.py): Quieto, Caminar, Trotar, Pastar, Echarse, Echado.
// En celular se usa modelos/cel/venado.glb (7k triángulos, texturas de 512 px). Si no carga, simplemente no hay venados.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { clone as clonarEsqueleto } from "three/addons/utils/SkeletonUtils.js";
import { mover } from "./gente.js";

const draco = new DRACOLoader().setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/");
const cargador = new GLTFLoader().setDRACOLoader(draco);
const VEL = { Caminar: 0.75, Trotar: 2.3 };          // m/s
const RITMO = { Caminar: 1.3, Trotar: 1.5 };         // velocidad del clip para que no resbalen las patas
const azar = (a, b) => a + Math.random() * (b - a);
const difAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Dónde andan: un tramo del paseo (entre el estanque y los locales) o el bosque del oeste (entre el seto y la orilla)
function zonas() {
  return [
    { tipo: "paseo", centro: azar(0, Math.PI * 2) },
    { tipo: "paseo", centro: azar(0, Math.PI * 2) },
    { tipo: "bosque" },
    { tipo: "paseo", centro: azar(0, Math.PI * 2) },
    { tipo: "bosque" },
    { tipo: "paseo", centro: azar(0, Math.PI * 2) },
  ];
}
function puntoEn(z, desde) {
  if (z.tipo === "bosque") return { x: azar(-110, -97), z: azar(-24, 24) };
  // en el paseo: pasos cortos alrededor del árbol (cuerdas que no cruzan el agua), sin alejarse de su tramo
  const a0 = desde ? Math.atan2(desde.z, desde.x) : z.centro;
  let a = a0 + azar(-0.45, 0.45);
  if (Math.abs(difAng(a - z.centro)) > 0.9) a = z.centro + azar(-0.3, 0.3);
  const r = azar(37, 57);
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}

export function crearVenados(scene, mundo, { cantidad, ligero, sombras }) {
  const venados = [];
  const listo = cargador.loadAsync(new URL(`../modelos/${ligero ? "cel/" : ""}venado.glb`, import.meta.url).href).then((gltf) => {
    gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = sombras; o.frustumCulled = false; if (o.material.map) o.material.map.anisotropy = 4; } });
    const zs = zonas();
    for (let k = 0; k < cantidad; k++) {
      const modelo = clonarEsqueleto(gltf.scene), g = new THREE.Group();
      g.add(modelo); g.scale.setScalar(azar(0.92, 1.05));
      const zona = zs[k % zs.length], p = puntoEn(zona);
      g.position.set(p.x, 0, p.z); g.rotation.y = azar(0, Math.PI * 2);
      scene.add(g);
      const mezcla = new THREE.AnimationMixer(modelo), acc = {};
      for (const c of gltf.animations) acc[c.name] = mezcla.clipAction(c);
      acc.Echarse.setLoop(THREE.LoopOnce); acc.Echarse.clampWhenFinished = true;
      let cuello = null; modelo.traverse((o) => { if (o.isBone && o.name === "cuello2") cuello = o; });
      const v = { g, zona, mezcla, acc, cuello, cuelloBase: cuello ? cuello.quaternion.clone() : null, actual: null, estado: "quieto", meta: null, espera: azar(1, 5), atorado: 0, mira: 0 };
      poner(v, "Quieto"); mezcla.setTime(azar(0, 4));
      venados.push(v);
    }
  }).catch((e) => console.warn("Sin venados:", e));

  function poner(v, nombre, { ritmo = 1, reversa = false } = {}) {
    const a = v.acc[nombre]; if (!a) return;
    if (v.actual === a && !reversa) { a.timeScale = ritmo; return; }
    a.reset(); a.timeScale = reversa ? -ritmo : ritmo;
    if (reversa) a.time = a.getClip().duration;
    a.play();
    if (v.actual && v.actual !== a) v.actual.crossFadeTo(a, 0.35, false);
    v.actual = a;
  }

  // Decide qué hace cuando termina lo anterior
  function siguiente(v) {
    const r = Math.random();
    if (r < 0.45) { v.estado = "andar"; v.meta = puntoEn(v.zona, v.g.position); v.trote = Math.random() < 0.12; poner(v, v.trote ? "Trotar" : "Caminar", { ritmo: RITMO[v.trote ? "Trotar" : "Caminar"] }); }
    else if (r < 0.72) { v.estado = "pastar"; v.espera = azar(5, 11); poner(v, "Pastar"); }
    else if (r < 0.88) { v.estado = "quieto"; v.espera = azar(3, 8); poner(v, "Quieto"); }
    else { v.estado = "echarse"; v.espera = 1.6; poner(v, "Echarse"); }
  }

  const tmpQ = new THREE.Quaternion(), ejeY = new THREE.Vector3(0, 1, 0);
  // levita (0 a 1): en el milagro flotan; si van llegando al árbol, planean derecho por el aire (sin choques)
  function update(dt, yo, levita = 0) {
    for (const v of venados) {
      const p = v.g.position, dx = yo.x - p.x, dz = yo.z - p.z, dYo = Math.hypot(dx, dz);
      if (levita > 0.001 || p.y > 0) { v.altoFlota ??= 2.5 + Math.random() * 3; p.y = levita * (v.altoFlota + Math.sin(performance.now() / 900 + v.altoFlota) * 0.25); }
      if (levita > 0.05 && v.estado === "reunion" && v.metaFinal) {
        if (v.camino || v.meta !== v.metaFinal) { v.camino = null; v.meta = v.metaFinal; poner(v, "Caminar", { ritmo: RITMO.Caminar * 1.3 }); v.aire = true; }
      }
      const lejos = dYo > 70;
      if (lejos && Math.random() < 0.5) continue;           // los lejanos se animan cada otro cuadro
      const d0 = lejos ? dt * 2 : dt;
      // si te acercas mucho, trota a un lado; si estás cerca, se queda viéndote
      if (dYo < 3.2 && v.estado !== "huir" && v.estado !== "reunion" && v.estado !== "venerar" && v.estado !== "echado" && v.estado !== "echarse" && v.estado !== "levantarse") {
        const a = Math.atan2(-dz, -dx) + azar(-0.6, 0.6);
        let m = { x: p.x + Math.cos(a) * 7, z: p.z + Math.sin(a) * 7 };
        if (v.zona.tipo === "paseo") { const r = Math.hypot(m.x, m.z), k = Math.min(57, Math.max(37, r)) / r; m = { x: m.x * k, z: m.z * k }; }
        v.estado = "huir"; v.meta = m; v.trote = true; poner(v, "Trotar", { ritmo: RITMO.Trotar });
      }
      if (v.estado === "andar" || v.estado === "huir" || v.estado === "reunion") {
        const q = v.meta, ex = q.x - p.x, ez = q.z - p.z, d = Math.hypot(ex, ez);
        if (d < 0.4 && v.camino?.length) v.meta = v.camino.shift();
        else if (d < 0.4 && v.estado === "reunion") venerar(v);
        else if (d < 0.4) { v.estado = "quieto"; v.espera = azar(2, 6); poner(v, "Quieto"); v.camino = null; }
        else {
          const paso = Math.min(d, v.aire ? 3.2 * d0 : VEL[v.trote ? "Trotar" : "Caminar"] * (v.estado === "reunion" ? 2.2 : 1) * d0);   // al milagro llegan corriendo (o planeando)
          let anda;
          if (v.aire) { p.x += (ex / d) * paso; p.z += (ez / d) * paso; anda = true; } else anda = mover(p, (ex / d) * paso, (ez / d) * paso, mundo.solidos);
          const giro = difAng(Math.atan2(ex, ez) - v.g.rotation.y); v.g.rotation.y += giro * Math.min(1, d0 * 3);
          if (!anda) { v.atorado += d0; if (v.atorado > 0.8) { v.atorado = 0; v.camino = null; if (v.estado === "reunion") venerar(v); else { v.estado = "quieto"; v.espera = 1; poner(v, "Quieto"); } } } else v.atorado = 0;
        }
      } else if (v.estado === "venerar") {
        const giro = difAng(Math.atan2(-p.x, -p.z) - v.g.rotation.y); v.g.rotation.y += giro * Math.min(1, d0 * 2);
      } else {
        v.espera -= d0;
        const mirando = dYo < 9 && (v.estado === "quieto" || v.estado === "pastar");
        if (mirando && v.estado === "pastar") { v.estado = "quieto"; v.espera = azar(3, 6); poner(v, "Quieto"); }
        if (mirando) { const giro = difAng(Math.atan2(dx, dz) - v.g.rotation.y); if (Math.abs(giro) > 0.9) v.g.rotation.y += giro * Math.min(1, d0 * 1.2); }
        if (v.estado === "echarse" && v.espera <= 0) { v.estado = "echado"; v.espera = azar(18, 40); poner(v, "Echado"); }
        else if (v.estado === "echado" && v.espera <= 0) { v.estado = "levantarse"; v.espera = 1.6; poner(v, "Echarse", { reversa: true }); }
        else if (v.espera <= 0 && !(mirando && dYo < 6)) siguiente(v);
      }
      // algunos clips (Echado) no mueven el cuello: se regresa a su pose antes de animar, si no el giro de abajo se acumula y la cabeza da vueltas
      if (v.cuello) v.cuello.quaternion.copy(v.cuelloBase);
      v.mezcla.update(d0);
      // voltea el cuello hacia ti cuando estás cerca (encima de la animación)
      const meta = dYo < 9 && v.estado !== "andar" && v.estado !== "huir" ? Math.max(-0.7, Math.min(0.7, difAng(Math.atan2(dx, dz) - v.g.rotation.y))) : 0;
      v.mira += (meta - v.mira) * Math.min(1, d0 * 3);
      if (v.cuello && Math.abs(v.mira) > 0.01) v.cuello.quaternion.multiply(tmpQ.setFromAxisAngle(ejeY, v.mira));
    }
  }
  // El milagro de las 4:20: los venados guardianes llegan al árbol (a la orilla del estanque) y bajan la cabeza; luego regresan.
  function venerar(v) { v.estado = "venerar"; v.camino = null; poner(v, "Pastar"); }
  function reunir(si) {
    venados.forEach((v, k) => {
      if (si) {
        const a = (k / Math.max(1, venados.length)) * Math.PI * 2 + 0.4, meta = { x: Math.cos(a) * 34.5, z: Math.sin(a) * 34.5 };
        v.camino = [...mundo.pasos(v.g.position, meta), meta]; v.meta = v.camino.shift(); v.metaFinal = meta; v.aire = false;
        v.estado = "reunion"; v.trote = true; poner(v, "Trotar", { ritmo: RITMO.Trotar * 2.2 });
      } else if (v.estado === "reunion" || v.estado === "venerar") {
        v.aire = false; v.metaFinal = null;
        const m = puntoEn(v.zona);
        v.camino = [...mundo.pasos(v.g.position, m), m]; v.meta = v.camino.shift();
        v.estado = "andar"; v.trote = false; poner(v, "Caminar", { ritmo: RITMO.Caminar });
      }
    });
  }
  return { venados, listo, update, reunir };
}
