// Isla Yaxché: palomas blancas en grupos por el centro (la isla del árbol y el paseo), como las del árbol de la vida de Metepec.
// En el piso caminan con su cabeceo, picotean y voltean; si pasas caminando cerca (o corriendo, desde más lejos) el grupo sale
// volando, da la vuelta y se posa en otro lugar libre del centro. En el milagro de las 4:20 todas vuelan en círculo alrededor del árbol.
// Son dos modelos de la misma paloma de Meshy (tools/paloma-rig.py): "paloma" (en el piso, alas cerradas) y "paloma-vuelo"
// (alas abiertas); al despegar se cambia uno por otro. En celular, modelos/cel/.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { clone as clonarEsqueleto } from "three/addons/utils/SkeletonUtils.js";
import { R, altura } from "./mundo.js";
import { choca } from "./gente.js";

const draco = new DRACOLoader().setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/");
const cargador = new GLTFLoader().setDRACOLoader(draco);
const azar = (a, b) => a + Math.random() * (b - a);
const difAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const VE = 50, SOMBRA = 18;           // se dibujan a menos de 50 m; con sombra, a menos de 18 m

function cargar(nombre, ligero) {
  return cargador.loadAsync(new URL(`../modelos/${ligero ? "cel/" : ""}${nombre}.glb`, import.meta.url).href);
}
function animado(gltf, sombras) {
  const modelo = clonarEsqueleto(gltf.scene), mallas = [];
  modelo.traverse((o) => { if (o.isMesh) { o.castShadow = sombras; o.frustumCulled = false; mallas.push(o); } });
  const mezcla = new THREE.AnimationMixer(modelo), acc = {};
  for (const c of gltf.animations) acc[c.name] = mezcla.clipAction(c);
  return { modelo, mallas, mezcla, acc, actual: null };
}
function poner(m, nombre, ritmo = 1, fundido = 0.25) {
  const a = m.acc[nombre]; if (!a) return;
  a.timeScale = ritmo;
  if (m.actual === a) return;
  a.reset().play();
  if (m.actual) m.actual.crossFadeTo(a, fundido, false);
  m.actual = a;
}

export function crearPalomas(scene, mundo, { ligero, sombras, grupos = ligero ? 3 : 5 }) {
  const P = [], G = [];
  const libre = (x, z) => !choca(x, z, mundo.solidos) && Math.abs(altura(x, z)) < 0.6;
  // un lugar libre del centro: en la isla del árbol (fuera del tronco y del paso) o en el paseo, lejos de ti
  function lugar(lejosDe, minimo = 10) {
    for (let k = 0; k < 80; k++) {
      const isla = Math.random() < 0.35, a = azar(0, Math.PI * 2);
      const r = isla ? azar(10.5, R.isla - 3) : azar(R.agua + 4, R.paseo - 3);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (lejosDe && Math.hypot(x - lejosDe.x, z - lejosDe.z) < minimo) continue;
      if ([[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].every(([dx, dz]) => libre(x + dx, z + dz))) return { x, z };
    }
    return { x: 0, z: R.agua + 10 };
  }
  const cerca = (c) => {
    for (let k = 0; k < 12; k++) { const a = azar(0, 6.283), r = azar(0.2, 1.6), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (libre(x, z)) return { x, z }; }
    return { x: c.x, z: c.z };
  };

  let gV = null;
  const listo = Promise.all([cargar("paloma", ligero), cargar("paloma-vuelo", ligero)]).then(([gPiso, gVuelo]) => {
    gV = gVuelo;
    for (let k = 0; k < grupos; k++) {
      const grupo = { centro: lugar(), palomas: [], calma: 0, milagro: false };
      const n = Math.round(ligero ? azar(4, 6) : azar(5, 8));
      for (let j = 0; j < n; j++) {
        const piso = animado(gPiso, sombras), vuelo = animado(gVuelo, sombras), g = new THREE.Group();
        g.add(piso.modelo, vuelo.modelo); vuelo.modelo.visible = false; g.rotation.order = "YXZ";
        g.scale.setScalar(azar(1.0, 1.15));
        const p = cerca(grupo.centro);
        g.position.set(p.x, altura(p.x, p.z), p.z); g.rotation.y = azar(0, Math.PI * 2);
        scene.add(g);
        const v = { g, piso, vuelo, grupo, estado: "piso", hace: "quieto", espera: azar(0.5, 4), meta: null, vel: new THREE.Vector3(),
          retraso: 0, crucero: 0, orbita: null, sombra: sombras, visible: true };
        poner(piso, Math.random() < 0.5 ? "Picotear" : "Quieto"); piso.mezcla.setTime(azar(0, 3));
        grupo.palomas.push(v); P.push(v);
      }
      G.push(grupo);
    }
  }).catch((e) => console.warn("Sin palomas:", e));

  // en el piso: quieta, picotea o da unos pasitos cerca de su grupo
  function siguiente(v) {
    const r = Math.random();
    if (r < 0.35) { v.hace = "andar"; v.meta = cerca(v.grupo.centro); poner(v.piso, "Caminar"); }
    else if (r < 0.75) { v.hace = "picotear"; v.espera = azar(3, 6); poner(v.piso, "Picotear"); }
    else { v.hace = "quieto"; v.espera = azar(2, 5); poner(v.piso, "Quieto"); }
  }
  function cambiar(v, volando) {
    v.piso.modelo.visible = !volando; v.vuelo.modelo.visible = volando;
    v.estado = volando ? "vuela" : "piso";
  }
  // todo el grupo despega (cada una un poquito después que la otra) hacia otro lugar del centro
  function espantar(grupo, desde) {
    if (grupo.calma > 0) return;
    grupo.calma = 6;
    grupo.centro = lugar(desde, 16);
    for (const v of grupo.palomas) {
      if (v.estado !== "piso") continue;
      v.estado = "agacha"; v.retraso = azar(0, 0.45); v.meta = cerca(grupo.centro); v.crucero = azar(6.5, 9.5);
      v.huida = Math.atan2(v.g.position.x - desde.x, v.g.position.z - desde.z) + azar(-0.6, 0.6);
    }
  }
  function despegar(v) {
    cambiar(v, true);
    poner(v.vuelo, "Aletear", 1.7, 0.05);
    v.vel.set(Math.sin(v.huida) * 2.5, 3.2, Math.cos(v.huida) * 2.5);
    v.tVuelo = 0;
  }
  function aterrizar(v) {
    cambiar(v, false);
    v.g.rotation.set(0, v.g.rotation.y, 0);
    v.hace = "quieto"; v.espera = azar(1, 3); poner(v.piso, "Quieto", 1, 0.05);
  }

  let yoAntes = null, rapidez = 0;
  function update(dt, yo, levita = 0) {
    if (!P.length) return;
    dt = Math.min(dt, 0.1);
    // ¿qué tan rápido vas? (caminar ~2 m/s, correr ~5 m/s); volando o en el aire no las espantas
    if (yoAntes) { const s = Math.hypot(yo.x - yoAntes.x, yo.z - yoAntes.z) / Math.max(dt, 1e-3); rapidez += (Math.min(s, 12) - rapidez) * Math.min(1, dt * 6); }
    yoAntes = { x: yo.x, z: yo.z };
    const enPiso = yo.y - altura(yo.x, yo.z) < 1.5;
    const alcance = rapidez > 3.5 ? 6 : rapidez > 0.6 ? 3.2 : 1.3;
    const t = performance.now() / 1000;

    for (const grupo of G) {
      grupo.calma = Math.max(0, grupo.calma - dt);
      // el milagro: todas suben a volar alrededor del árbol; cuando termina, bajan a otro lugar
      if (levita > 0.25 && !grupo.milagro) {
        grupo.milagro = true;
        for (const v of grupo.palomas) {
          v.orbita = { r: azar(9, 16), a: Math.atan2(v.g.position.z, v.g.position.x), w: azar(0.35, 0.55), y: azar(11, 21) };
          if (v.estado === "piso") { v.estado = "agacha"; v.retraso = azar(0, 1.5); v.huida = azar(0, 6.283); }
        }
      } else if (levita < 0.1 && grupo.milagro) {
        grupo.milagro = false; grupo.centro = lugar(yo, 8);
        for (const v of grupo.palomas) { v.orbita = null; v.meta = cerca(grupo.centro); v.crucero = azar(6.5, 9.5); }
      }
      if (!grupo.milagro && enPiso && alcance > 0) {
        for (const v of grupo.palomas) {
          if (v.estado === "piso" && Math.hypot(v.g.position.x - yo.x, v.g.position.z - yo.z) < alcance) { espantar(grupo, yo); break; }
        }
      }
    }

    for (const v of P) {
      const p = v.g.position, dYo = Math.hypot(p.x - yo.x, p.z - yo.z);
      const ve = dYo < VE || v.estado !== "piso";
      if (ve !== v.visible) { v.g.visible = v.visible = ve; }
      if (v.sombra !== (sombras && dYo < SOMBRA)) { v.sombra = sombras && dYo < SOMBRA; for (const m of [...v.piso.mallas, ...v.vuelo.mallas]) m.castShadow = v.sombra; }

      if (v.estado === "piso") {
        if (!v.visible) continue;
        if (v.hace === "andar") {
          const ex = v.meta.x - p.x, ez = v.meta.z - p.z, d = Math.hypot(ex, ez);
          if (d < 0.08) siguiente(v);
          else {
            const quiere = Math.atan2(ex, ez);
            v.g.rotation.y += difAng(quiere - v.g.rotation.y) * Math.min(1, dt * 6);
            if (Math.abs(difAng(quiere - v.g.rotation.y)) < 0.9) { const paso = Math.min(d, 0.32 * dt); p.x += (ex / d) * paso; p.z += (ez / d) * paso; }
            p.y = altura(p.x, p.z);
          }
        } else if ((v.espera -= dt) <= 0) siguiente(v);
        // si estás cerquita y quieto, te voltean a ver
        if (dYo < 4 && v.hace === "quieto") v.g.rotation.y += difAng(Math.atan2(yo.x - p.x, yo.z - p.z) - v.g.rotation.y) * Math.min(1, dt * 1.5);
        v.piso.mezcla.update(dYo > 30 ? dt * (Math.random() < 0.5 ? 2 : 0) : dt);
        continue;
      }
      if (v.estado === "agacha") {
        v.retraso -= dt;
        if (v.retraso <= 0) poner(v.piso, "Agacharse", 1, 0.08);   // se agacha un instante antes de saltar
        v.piso.mezcla.update(dt);
        if (v.retraso <= -0.18) despegar(v);
        continue;
      }
      // en el aire
      v.tVuelo += dt;
      const suelo = altura(p.x, p.z);
      let objetivo, quiereY;
      if (v.orbita) {
        const o = v.orbita; o.a += o.w * dt;
        objetivo = { x: Math.cos(o.a) * o.r, z: Math.sin(o.a) * o.r };
        quiereY = o.y + Math.sin(t * 0.7 + o.r) * 1.2;
      } else {
        objetivo = v.meta;
        const hd = Math.hypot(objetivo.x - p.x, objetivo.z - p.z);
        quiereY = altura(objetivo.x, objetivo.z) + Math.min(v.crucero, Math.max(0, (hd - 1.5) * 0.55));
      }
      const ex = objetivo.x - p.x, ez = objetivo.z - p.z, hd = Math.hypot(ex, ez);
      const veloz = v.orbita ? 7 : Math.min(8, 1.2 + hd * 0.9);
      const de = new THREE.Vector3((ex / (hd || 1)) * veloz, THREE.MathUtils.clamp((quiereY - p.y) * 1.6, -3, 4), (ez / (hd || 1)) * veloz);
      if (v.tVuelo < 0.7 && !v.orbita) de.set(Math.sin(v.huida) * 3, 3.5, Math.cos(v.huida) * 3);   // primero se aleja de ti, hacia arriba
      v.vel.lerp(de, Math.min(1, dt * (v.tVuelo < 0.7 ? 3 : 1.8)));
      p.addScaledVector(v.vel, dt);
      p.y = Math.max(p.y, suelo);
      // aletea al subir y al frenar para posarse; planea al bajar
      const planea = !v.orbita && v.vel.y < -0.6 && hd > 2.5 || v.orbita && Math.sin(t * 0.5 + v.orbita.r * 3) > 0.3;
      poner(v.vuelo, planea ? "Planear" : "Aletear", planea ? 1 : v.vel.y > 0.5 || hd < 2.5 ? 1.7 : 1.3, 0.2);
      // mira hacia donde va, se inclina en las curvas y cabecea al subir y bajar
      const hv = Math.hypot(v.vel.x, v.vel.z);
      if (hv > 0.3) {
        const rumbo = Math.atan2(v.vel.x, v.vel.z), giro = difAng(rumbo - v.g.rotation.y);
        v.g.rotation.y += giro * Math.min(1, dt * 5);
        v.g.rotation.x = -Math.atan2(v.vel.y, hv) * 0.6;
        v.g.rotation.z = THREE.MathUtils.clamp(-giro * 1.2, -0.6, 0.6);
      }
      v.vuelo.mezcla.update(dt);
      if (!v.orbita && hd < 0.35 && p.y - altura(objetivo.x, objetivo.z) < 0.2) { p.set(objetivo.x, altura(objetivo.x, objetivo.z), objetivo.z); aterrizar(v); }
    }
  }

  // palomas sueltas en vuelo (para el recorrido aéreo): las mueve quien las pidió
  function escolta(n) {
    if (!gV) return [];
    return Array.from({ length: n }, () => {
      const a = animado(gV, false), g = new THREE.Group();
      g.add(a.modelo); g.rotation.order = "YXZ"; g.scale.setScalar(azar(1.0, 1.15)); scene.add(g);
      poner(a, "Aletear", azar(1.1, 1.4), 0); a.mezcla.setTime(azar(0, 1));
      return { g, mezcla: a.mezcla, poner: (nombre, ritmo = 1) => poner(a, nombre, ritmo, 0.3) };
    });
  }
  const quitar = (L) => L.forEach((d) => scene.remove(d.g));

  return { palomas: P, grupos: G, listo, update, escolta, quitar };
}
