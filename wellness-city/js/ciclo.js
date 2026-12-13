// Wellness Business Summit: el día y la noche siguen la hora de México (America/Mexico_City), igual para todos los visitantes.
// Para probar: ?hora=21:30 arranca a esa hora y ?ritmo=60 acelera (60 = una hora por minuto).
// Amanecer 6–8, día 8–16, atardecer rosa y lila 16–19:30, noche 20–5 con estrellas, luna, faroles,
// luciérnagas, el árbol que brilla y el agua bioluminiscente.
import * as THREE from "three";
import { texBrillo } from "./mundo.js";

const ZONA = "America/Mexico_City";
const formatos = new Map();
export function horaEn(zona, fecha = new Date()) {
  if (!formatos.has(zona)) formatos.set(zona, new Intl.DateTimeFormat("en-US", { timeZone: zona, hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }));
  const p = Object.fromEntries(formatos.get(zona).formatToParts(fecha).map((x) => [x.type, x.value]));
  return (+p.hour % 24) + +p.minute / 60 + +p.second / 3600;
}
export const horaMexico = (fecha = new Date()) => horaEn(ZONA, fecha);
// Elegir país (13 dic 2026, César): al tocar la hora de arriba eliges otro país y el cielo, el sol y el milagro de las 4:20 siguen
// su hora. La agenda y las fiestas siguen en hora de México (mexico()). Se recuerda en wcb-pais-hora.
export const PAISES = [
  ["México", "America/Mexico_City"], ["Cancún", "America/Cancun"], ["Tijuana", "America/Tijuana"], ["Guatemala", "America/Guatemala"],
  ["Costa Rica", "America/Costa_Rica"], ["Panamá", "America/Panama"], ["Colombia", "America/Bogota"], ["Perú", "America/Lima"],
  ["República Dominicana", "America/Santo_Domingo"], ["Chile", "America/Santiago"], ["Argentina", "America/Argentina/Buenos_Aires"], ["Brasil", "America/Sao_Paulo"],
  ["Estados Unidos · Nueva York", "America/New_York"], ["Estados Unidos · Los Ángeles", "America/Los_Angeles"], ["Canadá · Toronto", "America/Toronto"],
  ["España", "Europe/Madrid"], ["Portugal", "Europe/Lisbon"], ["Reino Unido", "Europe/London"], ["Francia", "Europe/Paris"], ["Italia", "Europe/Rome"], ["Alemania", "Europe/Berlin"],
  ["Emiratos Árabes", "Asia/Dubai"], ["India", "Asia/Kolkata"], ["Tailandia", "Asia/Bangkok"], ["China", "Asia/Shanghai"], ["Corea del Sur", "Asia/Seoul"], ["Japón", "Asia/Tokyo"],
  ["Australia · Sídney", "Australia/Sydney"], ["Nigeria", "Africa/Lagos"], ["Sudáfrica", "Africa/Johannesburg"],
];
export function crearReloj(params) {
  const q = params.get("hora"), ritmo = Math.max(0.01, +(params.get("ritmo") || 1) || 1);
  let pais = PAISES[0];
  try { const g = JSON.parse(localStorage.getItem("wcb-pais-hora")); const e = PAISES.find(([n]) => n === g); if (e) pais = e; } catch {}
  const t0 = performance.now(), ms0 = Date.now(), propio = !!q || ritmo !== 1;
  let desfase = 0;   // ?hora=HH:MM es la hora de México al empezar
  if (q) { const [hh, mm = 0] = q.split(":").map(Number); if (Number.isFinite(hh)) { let d = hh + mm / 60 - horaMexico(new Date(ms0)); d = ((d % 24) + 36) % 24 - 12; desfase = d * 3.6e6; } }
  const instante = () => new Date(propio ? ms0 + desfase + (performance.now() - t0) * ritmo : Date.now());
  return {
    propio,
    get pais() { return pais[0]; },
    set pais(n) { const e = PAISES.find(([x]) => x === n); if (e) { pais = e; localStorage.setItem("wcb-pais-hora", JSON.stringify(n)); } },
    ahora: () => horaEn(pais[1], instante()),
    mexico: () => horaMexico(instante()),
  };
}
// 4:20 p. m. · hora de México
export function textoHora(h) {
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60), h12 = ((hh + 11) % 12) + 1;
  return `${h12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a. m." : "p. m."}`;
}

// Momentos del día: colores del cielo (arriba, medio, horizonte), luces y cuánto es de noche (0 a 1)
// noche de luna llena: azul pero legible (se ven el suelo, los caminos y la gente)
const NOCHE = { alto: "#0b1233", medio: "#1d2860", hor: "#34407a", sol: "#b4c4ff", solI: 0.85, hemiC: "#a3b2ee", hemiS: "#3a3d5e", hemiI: 0.95, noche: 1, mar: "#22547a", nubes: "#6370a8" };
const MOMENTOS = [
  [0, NOCHE],
  [5, NOCHE],
  [6.3, { alto: "#4f5fa8", medio: "#d895ad", hor: "#f5bf9f", sol: "#ffb27a", solI: 0.9, hemiC: "#f0d0c8", hemiS: "#8f7f74", hemiI: 0.85, noche: 0.25, mar: "#5aa3be", nubes: "#ffd9cf" }],
  [8, { alto: "#6fa6e6", medio: "#b8d6f2", hor: "#eef1ee", sol: "#fff3df", solI: 1.8, hemiC: "#fff6ee", hemiS: "#b3a389", hemiI: 1.25, noche: 0, mar: "#6cc0cf", nubes: "#ffffff" }],
  [16, { alto: "#6fa6e6", medio: "#b8d6f2", hor: "#eef1ee", sol: "#fff3df", solI: 1.8, hemiC: "#fff6ee", hemiS: "#b3a389", hemiI: 1.25, noche: 0, mar: "#6cc0cf", nubes: "#ffffff" }],
  [18, { alto: "#a9addf", medio: "#ecc7d6", hor: "#f2e4dc", sol: "#ffe2c4", solI: 1.7, hemiC: "#fff4ea", hemiS: "#b3a389", hemiI: 1.25, noche: 0, mar: "#6cc0cf", nubes: "#fbeaf0" }],
  [19.4, { alto: "#2d2f6d", medio: "#8b5a98", hor: "#e0957f", sol: "#ff9466", solI: 0.75, hemiC: "#d6a8b8", hemiS: "#5a4a52", hemiI: 0.8, noche: 0.55, mar: "#3f6f8f", nubes: "#d89aa8" }],
  [20.5, NOCHE],
  [24, NOCHE],
];
const COLORES = ["alto", "medio", "hor", "sol", "hemiC", "hemiS", "mar", "nubes"], NUMEROS = ["solI", "hemiI", "noche"];
const prep = MOMENTOS.map(([h, m]) => [h, Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === "string" ? new THREE.Color(v) : v]))]);

export function crearCiclo({ scene, mundo, hemi, sol, ligero, reloj }) {
  const E = Object.fromEntries([...COLORES.map((k) => [k, new THREE.Color()]), ...NUMEROS.map((k) => [k, 0])]);
  function estado(h) {
    let i = 0; while (i < prep.length - 2 && prep[i + 1][0] <= h) i++;
    const [ha, a] = prep[i], [hb, b] = prep[i + 1], k = Math.min(1, Math.max(0, (h - ha) / (hb - ha || 1)));
    for (const c of COLORES) E[c].copy(a[c]).lerp(b[c], k);
    for (const n of NUMEROS) E[n] = a[n] + (b[n] - a[n]) * k;
    return E;
  }
  // de dónde viene la luz: el sol de este (+x) a oeste; de noche, la luna
  const dirSol = new THREE.Vector3(), dirLuna = new THREE.Vector3();
  function direcciones(h) {
    const ts = ((h - 6) / 13.5) * Math.PI;
    dirSol.set(Math.cos(ts) * 0.9, Math.max(0.22, Math.sin(ts)), 0.35).normalize();
    const hn = h < 12 ? h + 24 : h, tl = ((hn - 19.5) / 10.5) * Math.PI;
    dirLuna.set(Math.cos(tl) * 0.8, Math.max(0.3, Math.sin(Math.min(Math.PI, Math.max(0, tl)))), -0.35).normalize();
  }

  // estrellas y luna van dentro del cielo (que sigue a la cámara)
  const nE = ligero ? 600 : 1400, pe = new Float32Array(nE * 3);
  for (let i = 0; i < nE; i++) {
    const u = Math.random() * Math.PI * 2, v = 0.06 + Math.random() * 0.94, r = 330, cy = Math.sqrt(v);   // más estrellas arriba
    pe.set([Math.cos(u) * Math.sqrt(1 - cy * cy) * r, cy * r, Math.sin(u) * Math.sqrt(1 - cy * cy) * r], i * 3);
  }
  const gE = new THREE.BufferGeometry(); gE.setAttribute("position", new THREE.BufferAttribute(pe, 3));
  const matE = new THREE.PointsMaterial({ color: "#ffffff", size: ligero ? 2.2 : 1.8, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const estrellas = new THREE.Points(gE, matE); estrellas.frustumCulled = false; mundo.cielo.add(estrellas);
  const matLuna = new THREE.MeshBasicMaterial({ color: "#fff4dc", transparent: true, opacity: 0, fog: false, depthWrite: false });
  const luna = new THREE.Mesh(new THREE.CircleGeometry(9, 32), matLuna); mundo.cielo.add(luna);
  const matHaloLuna = new THREE.SpriteMaterial({ map: texBrillo("#cfd8ff"), transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const haloLuna = new THREE.Sprite(matHaloLuna); haloLuna.scale.setScalar(60); mundo.cielo.add(haloLuna);

  // luciérnagas: en el bosque de los venados, los jardines y la isla del árbol
  const nL = ligero ? 110 : 240, base = new Float32Array(nL * 4), pl = new Float32Array(nL * 3);
  for (let i = 0; i < nL; i++) {
    const k = Math.random();
    let x, z;
    if (k < 0.4) { x = -112 + Math.random() * 20; z = -40 + Math.random() * 80; }
    else if (k < 0.8) { const a = Math.random() * Math.PI * 2, r = 94 + Math.random() * 14; x = Math.cos(a) * r; z = Math.sin(a) * r; }
    else { const a = Math.random() * Math.PI * 2, r = 7 + Math.random() * 11; x = Math.cos(a) * r; z = Math.sin(a) * r; }
    base.set([x, 0.6 + Math.random() * 2.4, z, Math.random() * 100], i * 4);
  }
  const gL = new THREE.BufferGeometry(); gL.setAttribute("position", new THREE.BufferAttribute(pl, 3));
  const matL = new THREE.PointsMaterial({ map: texBrillo("#ffe7b8"), size: 0.55, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const luciernagas = new THREE.Points(gL, matL); luciernagas.frustumCulled = false; scene.add(luciernagas);

  // luz cálida en el árbol (solo en compu: en celular cuesta)
  const luzArbol = ligero ? null : new THREE.PointLight("#ffbf7a", 0, 70, 1.2);
  if (luzArbol) { luzArbol.position.set(0, 9, 0); scene.add(luzArbol); }
  let matsArbol = null;
  const turquesa = new THREE.Color("#1fd6c6"), tibio = new THREE.Color("#ffb66b");

  let cuenta = 0, ultimo = -1;
  return {
    get hora() { return reloj.ahora(); },
    dirSol, dirLuna, E,
    // brillo: lo que pide el milagro (0 a 1) encima de la noche
    update(dt, t, brillo = 0) {
      const h = reloj.ahora(), e = estado(h); direcciones(h);
      cuenta += dt;
      // el cielo se repinta 5 veces por segundo (o al instante si cambió mucho la hora)
      if (cuenta > 0.2 || Math.abs(h - ultimo) > 0.05) { cuenta = 0; ultimo = h; mundo.pintarCielo(e.hor, e.medio, e.alto); }
      scene.background.copy(e.hor); scene.fog.color.copy(e.hor);
      hemi.color.copy(e.hemiC); hemi.groundColor.copy(e.hemiS); hemi.intensity = e.hemiI;
      sol.color.copy(e.sol); sol.intensity = e.solI;
      mundo.nubes.material.color.copy(e.nubes);
      if (mundo.nubes.uCielo) { const u = mundo.nubes.uCielo; u.uSol.value.copy(dirSol); u.uSolC.value.copy(e.sol); u.uNoche.value = e.noche; }
      const n = e.noche;
      // agua: más oscura de noche, con un brillo turquesa (bioluminiscente) que sube con el milagro
      mundo.mar.material.color.copy(e.mar);
      mundo.mar.material.emissive.copy(turquesa).multiplyScalar(n * 0.16 + brillo * 0.45);
      mundo.fondoMar.material.color.setRGB(0.25, 0.56, 0.64).multiplyScalar(1 - n * 0.7);
      mundo.matAgua.emissive.copy(turquesa).multiplyScalar(n * 0.2 + brillo * 0.8);
      // estrellas, luna y luciérnagas
      matE.opacity = Math.pow(n, 1.5) * 0.95;
      const vl = n > 0.02; luna.visible = haloLuna.visible = vl;
      if (vl) { luna.position.copy(dirLuna).multiplyScalar(320); luna.lookAt(0, 0, 0); haloLuna.position.copy(luna.position); matLuna.opacity = n; matHaloLuna.opacity = n * 0.35; }
      matL.opacity = n * 0.95; luciernagas.visible = n > 0.02;
      if (luciernagas.visible) {
        for (let i = 0; i < nL; i++) {
          const s = base[i * 4 + 3], tt = t * 0.6 + s;
          pl[i * 3] = base[i * 4] + Math.sin(tt) * 1.4 + Math.sin(tt * 2.3) * 0.4;
          pl[i * 3 + 1] = base[i * 4 + 1] + Math.sin(tt * 1.7) * 0.5;
          pl[i * 3 + 2] = base[i * 4 + 2] + Math.cos(tt * 0.9) * 1.4;
        }
        gL.attributes.position.needsUpdate = true;
      }
      // faroles
      mundo.interior?.noche(n); mundo.mirador?.noche(n);   // haz del tragaluz y lámparas de los locales
      const f = mundo.faroles; f.uLuz.value = n; f.haloMat.opacity = n * 0.35; f.halos.visible = n > 0.02; f.charco.material.opacity = n * 0.55; f.charco.visible = n > 0.02;
      // el árbol brilla desde adentro de noche (y mucho con el milagro)
      if (!matsArbol && mundo.arbol.modelo) {
        matsArbol = [];
        mundo.arbol.modelo.traverse((o) => { if (o.isMesh && o.material.emissive) { o.material.emissive.copy(tibio); o.material.emissiveMap = o.material.map; o.material.needsUpdate = true; matsArbol.push(o.material); } });
      }
      if (matsArbol) for (const m of matsArbol) m.emissiveIntensity = n * 0.5 + brillo * (0.35 + 0.65 * n);   // solo las vetas de oro (máscara en mundo.js); de día menos
      if (luzArbol) luzArbol.intensity = n * 14 + brillo * 30;
    },
  };
}
