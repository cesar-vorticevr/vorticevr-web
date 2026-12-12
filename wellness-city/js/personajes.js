// Wellness Business Summit: personajes de Meshy (estilo boho-Tulum) rigueados en Mixamo y animaciones de Mixamo compartidas.
// - modelos/personajes/<id>.glb: malla con esqueleto de Mixamo en pose T, sin animaciones (20k triángulos; en celular
//   cel/<id>.glb, 8k y 512 px). Se hacen con tools/mixamo.mjs y tools/mixamo-personajes.sh (ver docs/mixamo/LEEME.md).
// - modelos/personajes/animaciones.glb: 35 clips de Mixamo, solo huesos (tools/mixamo-animaciones.py y
//   tools/personajes-animaciones.mjs ... directo). Como todos comparten el esqueleto de Mixamo en pose T, los giros
//   se copian tal cual (directo) y solo la cadera se ajusta a la estatura. reorientar() queda para esqueletos distintos.
// Como todos usan el mismo esqueleto (nombres Mixamo), más adelante se pueden sumar clips (juegos, dinámicas)
// y mover los brazos con las manos en el visor (IK sobre mixamorig*Arm / ForeArm / Hand).
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { clone as clonarEsqueleto } from "three/addons/utils/SkeletonUtils.js";

export const PERSONAJES = [
  { id: "mujer-trenzas", nombre: "Trenzas y flores", genero: "m" },
  { id: "mujer-box-braids", nombre: "Trenzas largas", genero: "m" },
  { id: "hombre-chongo", nombre: "Chongo y lino", genero: "h" },
  { id: "hombre-rastas", nombre: "Rastas y crochet", genero: "h" },
  { id: "mujer-pelirroja", nombre: "Bikini esmeralda", genero: "m" },
  { id: "mujer-china", nombre: "Jade y marfil", genero: "m" },
  { id: "hombre-brasil", nombre: "Surf terracota", genero: "h" },
  { id: "hombre-polinesio", nombre: "Tatuaje y conchas", genero: "h" },
  { id: "mujer-nigeria", nombre: "Oro y ámbar", genero: "m" },
  { id: "mujer-india", nombre: "Trenza y terracota", genero: "m" },
  { id: "hombre-mediterraneo", nombre: "Lino y barba blanca", genero: "h" },
  { id: "hombre-corea", nombre: "Lino salvia", genero: "h" },
];
export const BAILES = [
  ["Baile1", "Samba"], ["Baile2", "Salsa"], ["Baile3", "House"], ["Baile4", "Danza del vientre"], ["Baile5", "Charleston"],
  ["Baile6", "Twist"], ["Baile7", "Hip hop"], ["Baile8", "Samba de calle"], ["Baile9", "Salsa suelta"],
];
export const GESTOS = [
  ["Saludar", "👋", "Saludar"], ["Corazon", "🫶", "Corazón"], ["Festejar", "🙌", "Festejar"], ["Reverencia", "🙏", "Reverencia"],
  ["ManosJazz", "✨", "Manos de jazz"], ["Encogerse", "🤷", "¿Quién sabe?"], ["SaltoFeliz", "🤸", "Salto feliz"], ["Tijeras", "💪", "Ejercicio"],
];
// clips que se hacen una vez y regresan a quieto
const UNA_VEZ = new Set(["Saludar", "Corazon", "Festejar", "Reverencia", "Encogerse", "ManosJazz", "Victoria", "Saltar", "SaltoFeliz", "Recoger", "Lanzar", "Beber", "Sentarse"]);
const HUESO_CADERA = "mixamorigHips";
// A qué hueso apunta cada uno (para alinear direcciones entre esqueletos).
const HIJO = { Hips: "Spine", Spine: "Spine1", Spine1: "Spine2", Spine2: "Neck", Neck: "Head" };
for (const l of ["Left", "Right"]) Object.assign(HIJO, {
  [l + "Shoulder"]: l + "Arm", [l + "Arm"]: l + "ForeArm", [l + "ForeArm"]: l + "Hand", [l + "Hand"]: l + "HandMiddle1",
  [l + "UpLeg"]: l + "Leg", [l + "Leg"]: l + "Foot", [l + "Foot"]: l + "ToeBase",
});
// Solo brazos y piernas: alinear la clavícula o la espalda hacía que encogieran los hombros.
const ALINEAR = new Set(["Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot"]);

const draco = new DRACOLoader().setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/");
const cargador = new GLTFLoader().setDRACOLoader(draco);

export function crearPersonajes({ ligero, sombras, alinear = null, directo = true }) {
  const base = new URL("../modelos/personajes/", import.meta.url).href;
  let clips = null, caderaClip = 0.824, fuente = null;
  const anims = cargador.loadAsync(base + "animaciones.glb").then((g) => {
    clips = Object.fromEntries(g.animations.map((c) => [c.name, c]));
    fuente = esqueleto(g.scene);
    g.scene.traverse((o) => { if (o.name === HUESO_CADERA) caderaClip = o.position.y; });
  });
  const modelos = {};   // id -> promesa de { escena, clips ajustados }
  function cargar(id) {
    return (modelos[id] ||= Promise.all([cargador.loadAsync(base + (ligero ? "cel/" : "") + id + ".glb"), anims]).then(([g]) => {
      let cadera = caderaClip;
      g.scene.traverse((o) => {
        if (o.isMesh) { o.castShadow = sombras; o.receiveShadow = false; if (o.material.map) o.material.map.anisotropy = 4; }
        if (o.name === HUESO_CADERA) cadera = o.position.y;
      });
      // Los clips se hicieron con el esqueleto del chongo. Cada personaje trae sus huesos orientados distinto
      // (en pies y manos hasta 170°), así que se reorientan a este esqueleto; y la cadera se ajusta a su estatura.
      const destino = esqueleto(g.scene), k = cadera / caderaClip, propios = {};
      for (const [n, c] of Object.entries(clips)) propios[n] = directo ? hombros(escalarCadera(c, k), destino) : reorientar(c, fuente, destino, k, alinear);
      return { escena: g.scene, clips: propios };
    }));
  }

  // Devuelve un animador para el personaje dentro del grupo g (se puede cambiar de personaje después)
  async function vestir(g, id) {
    const m = await cargar(id);
    const modelo = clonarEsqueleto(m.escena);
    if (g.userData.modelo) g.remove(g.userData.modelo);
    g.userData.modelo = modelo; g.add(modelo);
    for (const k of ["cuerpo", "cabeza", "visor"]) if (g.userData[k]) g.userData[k].visible = false;
    return animador(modelo, m.clips);
  }
  return { cargar, vestir, listo: anims };
}

// Huesos Mixamo de una escena en reposo (padres primero): giro local y global en reposo, y de quién cuelga cada uno.
function esqueleto(escena) {
  escena.updateMatrixWorld(true);
  const e = { orden: [], padre: {}, padreReposo: {}, local: {}, mundo: {}, pos: {} };
  escena.traverse((o) => {
    if (!o.name.startsWith("mixamorig")) return;
    e.orden.push(o.name); e.local[o.name] = o.quaternion.clone(); e.mundo[o.name] = o.getWorldQuaternion(new THREE.Quaternion());
    e.pos[o.name] = o.getWorldPosition(new THREE.Vector3());
    if (o.parent && o.parent.name.startsWith("mixamorig")) e.padre[o.name] = o.parent.name;
    else e.padreReposo[o.name] = o.parent ? o.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
  });
  return e;
}

// Pasa un clip del esqueleto fuente al destino: en cada cuadro, el giro global de cada hueso respecto a su reposo
// (en la fuente) se aplica al reposo del hueso destino, y se regresa a giro local con los padres ya movidos.
// Con alinear, además, esos huesos apuntan en reposo a donde apuntan en la fuente: los esqueletos de Meshy
// vienen en pose A con brazos, hombros y piernas a ángulos distintos y, sin esto, la diferencia se arrastraba.
function reorientar(clip, F, D, k, alinear) {
  const interp = {}, posiciones = [];
  let T = null;
  for (const t of clip.tracks) {
    const [n, p] = t.name.split(".");
    if (p === "quaternion") { interp[n] = t.createInterpolant(); if (!T || t.times.length > T.length) T = t.times; }
    else if (p === "position" && n === HUESO_CADERA) posiciones.push(new THREE.VectorKeyframeTrack(t.name, t.times, t.values.map((v) => v * k)));
  }
  if (!T) return clip;
  const nombres = F.orden.filter((n) => D.local[n]);
  const salida = Object.fromEntries(nombres.filter((n) => interp[n]).map((n) => [n, new Float32Array(T.length * 4)]));
  const Ws = {}, Wt = {}, L = new THREE.Quaternion(), tmp = new THREE.Quaternion(), inv = {};
  for (const n of nombres) {
    inv[n] = F.mundo[n].clone().invert();
    const corto = n.slice(9), h = "mixamorig" + HIJO[corto];
    if (alinear && alinear.has(corto.replace(/^(Left|Right)/, "")) && F.pos[h] && D.pos[h]) {
      const df = F.pos[h].clone().sub(F.pos[n]).normalize(), dd = D.pos[h].clone().sub(D.pos[n]).normalize();
      inv[n].multiply(new THREE.Quaternion().setFromUnitVectors(dd, df));
    }
  }
  for (const n of F.orden) Ws[n] = new THREE.Quaternion();
  for (const n of nombres) Wt[n] = new THREE.Quaternion();
  for (let i = 0; i < T.length; i++) {
    for (const n of F.orden) {
      if (interp[n]) L.fromArray(interp[n].evaluate(T[i])); else L.copy(F.local[n]);
      Ws[n].copy(F.padre[n] ? Ws[F.padre[n]] : F.padreReposo[n]).multiply(L);
    }
    for (const n of nombres) {
      Wt[n].copy(Ws[n]).multiply(inv[n]).multiply(D.mundo[n]);
      const o = salida[n]; if (!o) continue;
      const pa = D.padre[n], pw = pa ? (Wt[pa] && D.local[pa] && nombres.includes(pa) ? Wt[pa] : D.mundo[pa]) : D.padreReposo[n];
      tmp.copy(pw).invert().multiply(Wt[n]);
      if (i > 0 && o[i * 4 - 4] * tmp.x + o[i * 4 - 3] * tmp.y + o[i * 4 - 2] * tmp.z + o[i * 4 - 1] * tmp.w < 0) tmp.set(-tmp.x, -tmp.y, -tmp.z, -tmp.w);
      tmp.toArray(o, i * 4);
    }
  }
  const pistas = Object.entries(salida).map(([n, v]) => new THREE.QuaternionKeyframeTrack(n + ".quaternion", T, v));
  return new THREE.AnimationClip(clip.name, clip.duration, [...pistas, ...posiciones]);
}

// Mismo esqueleto en reposo (Mixamo en pose T): los giros se copian tal cual y solo la cadera se ajusta a la estatura.
// SUBIR: lo que se sube la cadera en clips cuya pose queda abajo del piso (Sentado en el piso de Mixamo deja las nalgas
// 11 cm abajo de la raíz y se hundían en gradas y cojines).
const SUBIR = { SentadoPiso: 0.1 };
function escalarCadera(clip, k) {
  const sube = SUBIR[clip.name] || 0;
  const pistas = clip.tracks.map((t) => (t.name === HUESO_CADERA + ".position" ? new THREE.VectorKeyframeTrack(t.name, t.times, t.values.map((v, i) => v * k + (i % 3 === 1 ? sube : 0))) : t));
  return new THREE.AnimationClip(clip.name, clip.duration, pistas);
}

// Hombros (12 dic 2026, César: "los hombros están muy para abajo"): las animaciones de Mixamo bajan la clavícula
// ~15° respecto al reposo de nuestros personajes y los hombros se veían caídos y angostos. Se regresa la clavícula
// hacia su reposo (CLAVICULA = cuánto) y el brazo se compensa para que quede en el mismo lugar del mundo.
const CLAVICULA = 0.75;
function hombros(clip, destino) {
  const pistas = clip.tracks.slice();
  for (const lado of ["Left", "Right"]) {
    const nS = `mixamorig${lado}Shoulder`, nA = `mixamorig${lado}Arm`;
    const iS = pistas.findIndex((t) => t.name === nS + ".quaternion"), iA = pistas.findIndex((t) => t.name === nA + ".quaternion");
    const reposo = destino.local[nS];
    if (iS < 0 || iA < 0 || !reposo) continue;
    const tS = pistas[iS], tA = pistas[iA], vS = new Float32Array(tS.values.length), vA = new Float32Array(tA.values.length);
    const leerS = tS.createInterpolant(), qS = new THREE.Quaternion(), qN = new THREE.Quaternion(), qA = new THREE.Quaternion(), d = new THREE.Quaternion();
    for (let i = 0; i < tS.times.length; i++) {
      qS.fromArray(tS.values, i * 4); qN.copy(qS).slerp(reposo, CLAVICULA); qN.toArray(vS, i * 4);
    }
    for (let i = 0; i < tA.times.length; i++) {
      qS.fromArray(leerS.evaluate(tA.times[i])).normalize(); qN.copy(qS).slerp(reposo, CLAVICULA);
      d.copy(qN).invert().multiply(qS);   // del hombro nuevo al viejo
      qA.fromArray(tA.values, i * 4); d.multiply(qA).normalize().toArray(vA, i * 4);
    }
    pistas[iS] = new THREE.QuaternionKeyframeTrack(tS.name, tS.times, vS);
    pistas[iA] = new THREE.QuaternionKeyframeTrack(tA.name, tA.times, vA);
  }
  return new THREE.AnimationClip(clip.name, clip.duration, pistas);
}

function animador(modelo, clips) {
  const mezcla = new THREE.AnimationMixer(modelo), acciones = {};
  const a = { mezcla, nombre: null, actual: null, alTerminar: null, clips };
  const accion = (n) => {
    if (acciones[n]) return acciones[n];
    if (!clips[n]) return null;
    const x = mezcla.clipAction(clips[n]);
    if (UNA_VEZ.has(n)) { x.setLoop(THREE.LoopOnce); x.clampWhenFinished = true; }
    return (acciones[n] = x);
  };
  // pone un clip con fundido; ritmo cambia la velocidad (para que no resbalen los pies)
  a.poner = (n, { ritmo = 1, fundido = 0.3, alTerminar = null } = {}) => {
    const x = accion(n); if (!x) return false;
    if (a.actual === x) { x.timeScale = ritmo; return true; }
    x.reset(); x.timeScale = ritmo; x.setEffectiveWeight(1); x.play();
    if (a.actual) a.actual.crossFadeTo(x, fundido, false);
    a.actual = x; a.nombre = n; a.alTerminar = alTerminar;
    return true;
  };
  a.unaVez = (n) => UNA_VEZ.has(n);
  mezcla.addEventListener("finished", (e) => { if (e.action === a.actual && a.alTerminar) { const f = a.alTerminar; a.alTerminar = null; f(); } });
  a.update = (dt) => mezcla.update(dt);
  return a;
}
