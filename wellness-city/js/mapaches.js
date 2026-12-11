// Isla Yaxché: mapaches (11 dic 2026, César). Andan en grupos de 2 o 3: en la selva de afuera (y trepan las pachiras), en la
// terraza del mirador (y trepan el tronco de la ceiba) y en la terraza de un gran pabellón. Corren siempre en 4 patas, a ratos se
// paran en 2 a mirar, juegan entre ellos (se persiguen o se dan manotazos), olfatean. No se dejan agarrar: si llegas cerca salen
// corriendo, y al rato regresan curiosos, se paran a verte de lejos y, si te acercas otra vez, se van otra vez.
// Modelo de Meshy con esqueleto y animaciones de tools/mapache-rig.py: Quieto, Caminar, Correr, Olfatear, Pararse (de 4 a 2 patas,
// una vez), Parado (en 2 patas), Trepar y Jugar. Para trepar se gira el animal entero 90° con la panza hacia el tronco.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { clone as clonarEsqueleto } from "three/addons/utils/SkeletonUtils.js";
import { mover, choca } from "./gente.js";

const draco = new DRACOLoader().setDecoderPath("https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/");
const cargador = new GLTFLoader().setDRACOLoader(draco);
const VEL = { Caminar: 0.55, Correr: 2.7, Trepar: 0.55 };           // m/s
const RITMO = { Caminar: 1.0, Correr: 1.0, Trepar: 1.0 };            // velocidad del clip para que no resbalen las patas
const azar = (a, b) => a + Math.random() * (b - a);
const difAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const CERCA = 3.0, CERCA_CORRES = 5.0;                               // a qué distancia de ti salen corriendo

export function crearMapaches(scene, mundo, { grupos = 4, ligero, sombras, altura, prueba }) {
  const mapaches = [], bandas = [];
  const sol = mundo.solidos, chocaEn = (x, z, y) => choca(x, z, sol, y);

  // ---------- dónde andan ----------
  const ARBOL_R = 3.15;                                              // tronco de la ceiba a la altura de la terraza del mirador
  function zonaBosque(k) {
    const ts = mundo.trepables || [];
    const t = ts.length ? ts[(k * 7 + Math.floor(Math.random() * ts.length)) % ts.length] : { x: -104, z: 0, y: 0, e: 5 };
    return {
      tipo: "bosque", arbol: t,
      punto() {
        for (let i = 0; i < 20; i++) { const a = azar(0, 6.28), r = azar(2.2, 9), x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r, y = altura(x, z); if (!chocaEn(x, z, y) && y > -0.6) return { x, y, z }; }
        return { x: t.x + 2.5, y: altura(t.x + 2.5, t.z), z: t.z };
      },
      trepar() { const ts2 = (mundo.trepables || []).filter((q) => Math.hypot(q.x - t.x, q.z - t.z) < 16); return ts2.length ? ts2[Math.floor(Math.random() * ts2.length)] : t; },
    };
  }
  function zonaMirador() {
    const Y = 13;
    return {
      tipo: "mirador",
      punto() {
        for (let i = 0; i < 30; i++) { const a = azar(0, 6.28), r = azar(3.9, 6.3), x = Math.cos(a) * r, z = Math.sin(a) * r, y = altura(x, z, Y + 0.3); if (Math.abs(y - Y) < 0.5 && !chocaEn(x, z, y)) return { x, y, z }; }
        return { x: 0, y: Y, z: 5 };
      },
      // el tronco de la ceiba: suben desde la terraza hacia las ramas
      trepar(p) { const a = Math.atan2(p.z, p.x); return { tronco: true, x: 0, z: 0, y: Y, r: ARBOL_R, a, alto: azar(3, 5.5) }; },
    };
  }
  function zonaTerraza(G) {
    const Y = 11.0;
    return {
      tipo: "terraza",
      punto() {
        for (let i = 0; i < 40; i++) { const q = G.aMundo(azar(-6.5, 6.5), azar(-6.5, 2.5)), y = altura(q.x, q.z, Y + 0.3); if (Math.abs(y - Y) < 0.5 && !chocaEn(q.x, q.z, y)) return { x: q.x, y, z: q.z }; }
        const q = G.aMundo(0, -2); return { x: q.x, y: Y, z: q.z };
      },
      trepar: null,
    };
  }
  const zonas = [];
  for (let k = 0; k < grupos; k++) {
    if (k === 2) zonas.push(zonaMirador());
    else if (k === 3 && mundo.grandes?.length) zonas.push(zonaTerraza(mundo.grandes[1 % mundo.grandes.length]));
    else zonas.push(zonaBosque(k));
  }

  // ---------- carga ----------
  const archivo = new URL(`../modelos/${ligero ? "cel/" : ""}mapache.glb`, import.meta.url).href;
  const listo = cargador.loadAsync(archivo).then((gltf) => {
    gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = sombras; o.frustumCulled = false; if (o.material.map) o.material.map.anisotropy = 4; } });
    armar(() => clonarEsqueleto(gltf.scene), gltf.animations);
  }).catch((e) => {
    console.warn("Sin mapaches:", e?.message || e);
    if (prueba) armar(() => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.45, 4, 8), new THREE.MeshStandardMaterial({ color: "#6d665c" })); m.rotation.x = Math.PI / 2; m.position.y = 0.2; g.add(m); const c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ color: "#222" })); c.position.set(0, 0.26, 0.33); g.add(c); return g; }, []);
  });

  function armar(nuevo, clips) {
    zonas.forEach((zona, gi) => {
      const n = Math.random() < 0.55 ? 2 : 3, banda = { zona, miembros: [], t: azar(2, 6) };
      const c = zona.punto();
      for (let k = 0; k < n; k++) {
        const modelo = nuevo(), g = new THREE.Group();
        g.rotation.order = "YXZ"; g.add(modelo); g.scale.setScalar(azar(0.9, 1.08));
        const p = k ? zona.punto() : c;
        g.position.set(p.x, p.y, p.z); g.rotation.y = azar(0, 6.28);
        scene.add(g);
        const mezcla = new THREE.AnimationMixer(modelo), acc = {};
        for (const cl of clips) acc[cl.name] = mezcla.clipAction(cl);
        if (acc.Pararse) { acc.Pararse.setLoop(THREE.LoopOnce); acc.Pararse.clampWhenFinished = true; }
        const m = { g, banda, mezcla, acc, actual: null, estado: "quieto", espera: azar(0.5, 4), meta: null, piso: p.y, pitch: 0, cuerpo: { p: g.position, r: 0.28 } };
        poner(m, "Quieto"); mezcla.setTime(azar(0, 3));
        banda.miembros.push(m); mapaches.push(m); mundo.cuerpos?.push(m.cuerpo);
      }
      bandas.push(banda);
    });
  }

  function poner(m, nombre, { ritmo = 1, reversa = false } = {}) {
    const a = m.acc[nombre]; if (!a) { m.clip = nombre; return; }
    m.clip = nombre;
    if (m.actual === a && !reversa) { a.timeScale = ritmo; return; }
    a.reset(); a.timeScale = reversa ? -ritmo : ritmo;
    if (reversa) a.time = a.getClip().duration;
    a.play();
    if (m.actual && m.actual !== a) m.actual.crossFadeTo(a, 0.25, false);
    m.actual = a;
  }

  // ---------- qué hace cada uno ----------
  function ir(m, q, correr, estado = correr ? "correr" : "andar") { m.tAcerca = 0; m.directo = false; m.estado = estado; m.meta = q; m.corre = correr; poner(m, correr ? "Correr" : "Caminar", { ritmo: RITMO[correr ? "Correr" : "Caminar"] }); m.atorado = 0; }
  function quieto(m, t = azar(2, 5)) { m.estado = "quieto"; m.espera = t; poner(m, "Quieto"); }
  function pararse(m, t = azar(3, 7), mira = null) { m.estado = "pararse"; m.espera = 0.7; m.parado = t; m.miraA = mira; poner(m, "Pararse"); }
  function siguiente(m) {
    const z = m.banda.zona, r = Math.random();
    if (r < 0.26) ir(m, z.punto(), Math.random() < 0.35);
    else if (r < 0.42) { m.estado = "olfatear"; m.espera = azar(3, 6); poner(m, "Olfatear"); }
    else if (r < 0.6) pararse(m);
    else if (r < 0.8) jugar(m);
    else if (z.trepar) trepar(m);
    else quieto(m);
  }
  // jugar: se persiguen corriendo entre ellos o se dan manotazos frente a frente
  function jugar(m) {
    const otros = m.banda.miembros.filter((o) => o !== m && !o.arriba && (o.estado === "quieto" || o.estado === "olfatear" || o.estado === "parado"));
    if (!otros.length) return quieto(m, 1.5);
    const o = otros[Math.floor(Math.random() * otros.length)];
    if (Math.random() < 0.55) {   // persecución: m corre y o lo sigue, varias vueltas
      m.vueltas = Math.floor(azar(2, 5)); ir(m, m.banda.zona.punto(), true, "huye-juego");
      o.estado = "persigue"; o.presa = m; o.corre = true; poner(o, "Correr", { ritmo: RITMO.Correr });
    } else {                      // manotazos
      const p = m.g.position, a = azar(0, 6.28), q = { x: p.x + Math.cos(a) * 0.55, z: p.z + Math.sin(a) * 0.55, y: p.y };
      o.estado = "acercarse"; o.meta = q; o.compa = m; o.corre = false; poner(o, "Caminar", { ritmo: RITMO.Caminar });
      m.estado = "esperar-juego"; m.compa = o; m.espera = 6; poner(m, "Quieto");
    }
  }
  function manotazos(a, b, t) { [a, b].forEach((x, k) => { x.estado = "jugar"; x.espera = t; x.compa = k ? a : b; poner(x, "Jugar", { ritmo: azar(0.9, 1.15) }); }); }
  // trepar: camina al pie del árbol, se pone vertical con la panza al tronco, sube, se queda un rato y baja
  function trepar(m) {
    const z = m.banda.zona, t = z.trepar(m.g.position); if (!t) return quieto(m);
    let base;
    if (t.tronco) { base = { x: Math.cos(t.a) * t.r, z: Math.sin(t.a) * t.r, y: t.y }; m.arbol = { x: 0, z: 0, y0: t.y, alto: t.alto }; }
    else {
      const rT = 0.16 * (t.e / 5), a = Math.atan2(m.g.position.z - t.z, m.g.position.x - t.x);
      base = { x: t.x + Math.cos(a) * rT, z: t.z + Math.sin(a) * rT, y: t.y }; m.arbol = { x: t.x, z: t.z, y0: t.y, alto: t.e * azar(0.32, 0.46) };
    }
    m.base = base; ir(m, base, Math.random() < 0.6, "al-arbol");
  }
  const libre = (p, q) => { for (let k = 1; k <= 5; k++) { const u = k / 6, x = p.x + (q.x - p.x) * u, z = p.z + (q.z - p.z) * u; if (chocaEn(x, z, p.y)) return false; } return true; };
  function huir(m, yo) {
    const p = m.g.position, z = m.banda.zona;
    let mejor = null, dm = -1;
    for (let i = 0; i < 12; i++) { const q = z.punto(), d = Math.hypot(q.x - yo.x, q.z - yo.z) - Math.hypot(q.x - p.x, q.z - p.z) * 0.25 - (libre(p, q) ? 0 : 50); if (d > dm) { dm = d; mejor = q; } }
    // si el punto más lejos de su zona queda muy cerca de ti, se van derecho en dirección contraria
    if (Math.hypot(mejor.x - yo.x, mejor.z - yo.z) < 6) { const a = Math.atan2(p.z - yo.z, p.x - yo.x) + azar(-0.5, 0.5); mejor = { x: p.x + Math.cos(a) * 8, z: p.z + Math.sin(a) * 8, y: p.y }; }
    ir(m, mejor, true, "huir"); m.susto = azar(4, 8); m.tHuir = 0;
  }

  // ---------- cada cuadro ----------
  const tmp = new THREE.Vector3();
  function update(dt, yo, corres = false) {
    for (const b of bandas) {
      const p0 = b.miembros[0]?.g.position; if (!p0) continue;
      const dYoB = Math.hypot(yo.x - p0.x, yo.z - p0.z);
      if (dYoB > 90) continue;                                            // lejos: ni se animan
      const lejos = dYoB > 45, d0 = lejos ? dt * 2 : dt;
      if (lejos && Math.random() < 0.5) continue;
      for (const m of b.miembros) paso(m, d0, yo, corres);
    }
  }
  function paso(m, dt, yo, corres) {
    const g = m.g, p = g.position, dx = yo.x - p.x, dz = yo.z - p.z, dYo = Math.hypot(dx, dz), mismoPiso = Math.abs((yo.y ?? 0) - p.y) < 2.2;
    // ¿lo quieres agarrar? se va corriendo (los que están arriba del árbol, no: ahí están a salvo)
    if (mismoPiso && !m.arriba && m.estado !== "huir" && dYo < (corres ? CERCA_CORRES : CERCA) && !["subir", "bajar", "en-arbol", "inclinar", "enderezar"].includes(m.estado)) huir(m, yo);
    if (m.susto > 0) m.susto -= dt;

    switch (m.estado) {
      case "andar": case "correr": case "huir": case "huye-juego": case "al-arbol": case "acercarse": case "curioso": {
        const q = m.meta, ex = q.x - p.x, ez = q.z - p.z, d = Math.hypot(ex, ez);
        const llega = m.estado === "curioso" ? 4.2 : m.estado === "acercarse" ? 0.45 : 0.25;
        if (m.estado === "curioso") { q.x = yo.x; q.z = yo.z; }
        if (d < llega) {
          if (m.estado === "huir") { quieto(m, azar(2.5, 5)); m.vigila = true; }
          else if (m.estado === "huye-juego") { if (--m.vueltas > 0) ir(m, m.banda.zona.punto(), true, "huye-juego"); else { quieto(m, azar(1, 3)); m.banda.miembros.forEach((o) => { if (o.presa === m) { o.presa = null; pararse(o, azar(2, 4)); } }); } }
          else if (m.estado === "al-arbol") { m.desde = { x: p.x, z: p.z }; m.estado = "inclinar"; m.espera = 0.35; poner(m, "Trepar", { ritmo: RITMO.Trepar }); }
          else if (m.estado === "acercarse") { if (m.compa?.estado === "esperar-juego") manotazos(m, m.compa, azar(4, 7)); else quieto(m); }
          else if (m.estado === "curioso") pararse(m, azar(4, 7), yo);
          else quieto(m);
        } else {
          const vel = VEL[m.corre ? "Correr" : "Caminar"] * (m.estado === "curioso" ? 0.8 : 1);
          const pasoL = Math.min(d, vel * dt);
          // al pie del árbol el choque es más ancho que el tronco: los últimos pasos van derecho
          const directo = m.estado === "al-arbol" && (m.directo ||= d < 2.6 || ((m.atorado || 0) > 0.5 && d < 5));
          const x0 = p.x, z0 = p.z;
          let anda = directo ? ((p.x += (ex / d) * pasoL), (p.z += (ez / d) * pasoL), true) : mover(p, (ex / d) * pasoL, (ez / d) * pasoL, sol);
          g.rotation.y += difAng(Math.atan2(ex, ez) - g.rotation.y) * Math.min(1, dt * 8);
          if (anda && !directo && Math.hypot(p.x - x0, p.z - z0) < pasoL * 0.35) anda = false;   // resbalando contra algo: cuenta como atorado
          if (!anda && m.estado === "al-arbol" && d < 2.2) { m.estado = "inclinar"; m.espera = 0.35; m.desde = { x: p.x, z: p.z }; poner(m, "Trepar", { ritmo: RITMO.Trepar }); break; }
          if (m.estado === "huir" && (m.tHuir = (m.tHuir || 0) + dt) > 4) { quieto(m, azar(2.5, 5)); m.vigila = true; break; }
          if (m.estado === "acercarse" && (m.tAcerca = (m.tAcerca || 0) + dt) > 4) { m.tAcerca = 0; quieto(m); break; }
          if (!anda) { m.atorado = (m.atorado || 0) + dt; if (m.atorado > (m.estado === "al-arbol" && d < 5 ? 1.5 : 0.7)) { m.atorado = 0; if (m.estado === "al-arbol") quieto(m); else ir(m, m.banda.zona.punto(), m.corre, m.estado === "curioso" ? "andar" : m.estado); } } else m.atorado = 0;
        }
        break;
      }
      case "persigue": {
        const q = m.presa?.g.position; if (!q || m.presa.estado !== "huye-juego") { quieto(m); break; }
        const ex = q.x - p.x, ez = q.z - p.z, d = Math.hypot(ex, ez);
        if (d > 0.7) { const pasoL = Math.min(d - 0.6, VEL.Correr * 0.97 * dt); mover(p, (ex / d) * pasoL, (ez / d) * pasoL, sol); }
        g.rotation.y += difAng(Math.atan2(ex, ez) - g.rotation.y) * Math.min(1, dt * 8);
        break;
      }
      case "esperar-juego": case "jugar": {
        const o = m.compa?.g.position;
        if (o) g.rotation.y += difAng(Math.atan2(o.x - p.x, o.z - p.z) - g.rotation.y) * Math.min(1, dt * 5);
        m.espera -= dt; if (m.espera <= 0) { m.compa = null; Math.random() < 0.5 ? pararse(m, azar(2, 4)) : quieto(m); }
        break;
      }
      case "pararse": {
        m.espera -= dt; if (m.espera <= 0) { m.estado = "parado"; m.espera = m.parado; poner(m, "Parado"); }
        break;
      }
      case "parado": {
        const t = m.miraA; if (t) g.rotation.y += difAng(Math.atan2(t.x - p.x, t.z - p.z) - g.rotation.y) * Math.min(1, dt * 3);
        m.espera -= dt; if (m.espera <= 0) { m.miraA = null; m.estado = "sentarse"; m.espera = 0.7; poner(m, "Pararse", { reversa: true }); }
        break;
      }
      case "sentarse": { m.espera -= dt; if (m.espera <= 0) quieto(m, azar(1, 3)); break; }
      case "inclinar": case "enderezar": {
        const a = m.arbol, haciaTronco = Math.atan2(a.x - p.x, a.z - p.z);
        g.rotation.y += difAng(haciaTronco - g.rotation.y) * Math.min(1, dt * 10);
        m.espera -= dt; const k = 1 - Math.max(0, m.espera) / 0.35;
        m.pitch = m.estado === "inclinar" ? -Math.PI / 2 * k : -Math.PI / 2 * (1 - k);
        if (m.estado === "inclinar" && m.desde && m.base) { p.x = m.desde.x + (m.base.x - m.desde.x) * k; p.z = m.desde.z + (m.base.z - m.desde.z) * k; }
        if (m.espera <= 0) {
          if (m.estado === "inclinar") { m.estado = "subir"; m.arriba = true; poner(m, "Trepar", { ritmo: RITMO.Trepar }); }
          else { m.arriba = false; m.pitch = 0; Math.random() < 0.5 ? pararse(m, azar(2, 4)) : quieto(m); }
        }
        break;
      }
      case "subir": case "bajar": {
        const a = m.arbol, arriba = a.y0 + a.alto, v = VEL.Trepar * dt;
        if (m.estado === "subir") { p.y = Math.min(arriba, p.y + v); if (p.y >= arriba) { m.estado = "en-arbol"; m.espera = azar(6, 14); poner(m, "Trepar", { ritmo: 0.0001 }); } }
        else { p.y = Math.max(a.y0, p.y - v); if (p.y <= a.y0) { m.estado = "enderezar"; m.espera = 0.35; } }
        break;
      }
      case "en-arbol": {
        m.espera -= dt; if (m.espera <= 0) { m.estado = "bajar"; poner(m, "Trepar", { ritmo: RITMO.Trepar, reversa: true }); }
        break;
      }
      default: {   // quieto, olfatear
        m.espera -= dt;
        // ya pasó el susto: regresan curiosos a verte (sin acercarse de más)
        if (m.vigila && m.espera <= 0) {
          m.vigila = false;
          if (mismoPiso && dYo < 22 && dYo > 5.5) { m.estado = "curioso"; m.meta = { x: yo.x, z: yo.z }; m.corre = false; poner(m, "Caminar", { ritmo: RITMO.Caminar }); break; }
        }
        if (m.vigila || (mismoPiso && dYo < 9)) g.rotation.y += difAng(Math.atan2(dx, dz) - g.rotation.y) * Math.min(1, dt * 2);
        if (m.espera <= 0) siguiente(m);
      }
    }
    // pegados al piso (en el suelo, el mirador o la terraza); en el árbol manda la altura del tronco
    if (!m.arriba) p.y = altura(p.x, p.z, p.y + 0.4);
    g.rotation.x = m.pitch;
    m.cuerpo.activo = !m.arriba;
    m.mezcla.update(dt);
  }
  return { mapaches, listo, update, trepar, pararse, jugar };
}
