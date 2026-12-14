// Pistas con DJ (13 dic 2026, César: "espacios donde haya un escenario con DJ para que siempre haya música... que sepamos cuál es
// el límite para que al entrar nuestro personaje siempre esté bailando").
// - Dos pistas fijas (PISTAS en mundo.js): Beach Club en la playa y Jardín del sonido en el claro del poniente. Piso de caliza con
//   filetes de oro y un sol al centro; el límite es un aro de luz en el piso que late con el bombo. Cabina de caliza con tornamesas,
//   bocinas de teca, un sol de oro detrás del DJ y 8 postes de luz alrededor que cambian de color con la música (más vivos de noche).
// - Fiestas en las terrazas de las marcas (FIESTAS en datos.js): mientras duran sale la cabina con su DJ en la terraza.
// - La música es la misma para todos y va sincronizada con el reloj (Date.now). Con un playlist (archivos de audio con licencia para
//   uso público) suena ese; sin él, la «mezcla del Summit»: house suave que se compone aquí con WebAudio (bombo, platillos, bajo,
//   acordes y un arpegio, en secciones de 8 compases). Spotify no sirve aquí: dentro de otra página solo deja 30 s de cada canción
//   (o la canción completa si cada visitante entra con su Premium) y no se puede sincronizar ni mezclar con el mundo.
// Solo suena donde estás: adentro del aro a todo volumen y se apaga a 12 m afuera (en la terraza, solo en la terraza y bajito abajo).
import * as THREE from "three";
import { PISTAS, TERR, texBrillo, videosDj } from "./mundo.js";
import { figura } from "./gente.js";

export const BPM = 118;
const BEAT = 60 / BPM, PASO = BEAT / 4;
const ahoraS = () => Date.now() / 1000;
// el bombo de todos: 0 a 1, golpe en cada tiempo (para las luces)
export const golpe = () => Math.exp(-((ahoraS() / BEAT) % 1) * 5);

// ---------- la mezcla del Summit (WebAudio) ----------
// Am9 · Fmaj7 · Cmaj7 · G6, un acorde por compás
const ACORDES = [[57, 60, 64, 67, 71], [53, 57, 60, 64], [55, 59, 60, 64], [55, 59, 62, 64]];
const BAJOS = [33, 29, 36, 31];
const ARPEGIO = [[69, 72, 76, 79], [69, 72, 77, 81], [67, 72, 76, 79], [67, 71, 74, 79]];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
export function crearMezcla(ctx, salida) {
  const master = ctx.createGain(); master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
  comp.connect(master).connect(salida);
  // eco para el arpegio
  const eco = ctx.createDelay(1); eco.delayTime.value = PASO * 3; const fb = ctx.createGain(); fb.gain.value = 0.32; const ecoF = ctx.createBiquadFilter(); ecoF.type = "lowpass"; ecoF.frequency.value = 2400;
  eco.connect(ecoF).connect(fb).connect(eco); ecoF.connect(comp);
  const ruido = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); { const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const env = (g, t, a, v, dur) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur); };
  function bombo(t) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
    g.gain.setValueAtTime(0.95, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34); o.connect(g).connect(comp); o.start(t); o.stop(t + 0.36);
  }
  function ruidoF(t, tipo, f, v, dur, q = 0.8) {
    const s = ctx.createBufferSource(); s.buffer = ruido; const fl = ctx.createBiquadFilter(); fl.type = tipo; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); env(g, t, 0.002, v, dur); s.connect(fl).connect(g).connect(comp); s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.05);
  }
  function bajo(t, n, dur) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = "sawtooth"; o.frequency.value = hz(n);
    f.type = "lowpass"; f.frequency.setValueAtTime(520, t); f.frequency.exponentialRampToValueAtTime(160, t + dur); env(g, t, 0.01, 0.3, dur);
    o.connect(f).connect(g).connect(comp); o.start(t); o.stop(t + dur + 0.05);
  }
  function acorde(t, notas, dur) {
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1500; const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + 0.5); g.gain.setValueAtTime(0.045, t + dur - 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.3);
    f.connect(g).connect(comp);
    for (const n of notas) for (const d of [-7, 7]) { const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = hz(n); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + 0.35); }
  }
  function nota(t, n) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.value = hz(n); env(g, t, 0.005, 0.07, 0.28);
    o.connect(g); g.connect(comp); g.connect(eco); o.start(t); o.stop(t + 0.35);
  }
  // secciones de 8 compases: entrada, completa, con arpegio, puente (sin bombo ni bajo), con arpegio, completa
  function tocar(k, t) {
    const paso = k % 16, compas = Math.floor(k / 16), sec = Math.floor(compas / 8) % 6, c = compas % 4;
    const bomboSi = sec !== 3, bajoSi = sec !== 0 && sec !== 3, arpSi = sec === 2 || sec === 3 || sec === 4;
    if (paso === 0) acorde(t, ACORDES[c], PASO * 16);
    if (bomboSi && paso % 4 === 0) bombo(t);
    if (paso % 4 === 2) ruidoF(t, "highpass", 7500, sec === 0 ? 0.05 : 0.09, 0.06);                 // platillo a contratiempo
    if (sec !== 0 && sec !== 3 && paso % 2 === 1) ruidoF(t, "highpass", 9000, 0.025, 0.03);            // shaker
    if (bomboSi && sec !== 0 && (paso === 4 || paso === 12)) { ruidoF(t, "bandpass", 1700, 0.14, 0.12); ruidoF(t + 0.012, "bandpass", 1300, 0.08, 0.1); }   // palmas
    if (bajoSi && [2, 6, 10, 13].includes(paso)) bajo(t, BAJOS[c] + (paso === 13 ? 12 : 0), PASO * (paso === 13 ? 1.5 : 1.8));
    if (arpSi && paso % 2 === 0 && (paso % 6 !== 4)) nota(t, ARPEGIO[c][(paso / 2 + compas) % 4]);
  }
  let ultimo = -1;
  return {
    master,
    programar() {
      const ahora = ctx.currentTime, off = ahoraS() - ahora, hasta = ahora + 0.3;
      let k = Math.max(ultimo + 1, Math.ceil((ahora + 0.03 + off) / PASO));
      if (k - ultimo > 64) k = Math.ceil((ahora + 0.03 + off) / PASO);   // regresas después de un rato: sin ponerte al corriente
      for (; k * PASO - off < hasta; k++) { tocar(k, k * PASO - off); ultimo = k; }
    },
  };
}
// un playlist de archivos: todos oyen la misma canción en el mismo punto (posición = reloj mod duración total)
function crearPlaylist(ctx, salida, lista) {
  const el = new Audio(); el.crossOrigin = "anonymous"; el.preload = "auto";
  const master = ctx.createGain(); master.gain.value = 0; ctx.createMediaElementSource(el).connect(master).connect(salida);
  const total = lista.reduce((s, x) => s + x.dur, 0);
  let actual = -1;
  return {
    master,
    programar() {
      let pos = ahoraS() % total, i = 0; while (pos > lista[i].dur) { pos -= lista[i].dur; i++; }
      if (i !== actual) { actual = i; el.src = lista[i].url; el.currentTime = pos; el.play().catch(() => {}); }
      else if (Math.abs(el.currentTime - pos) > 1.5) el.currentTime = pos;
      if (el.paused) el.play().catch(() => {});
    },
    parar() { el.pause(); actual = -1; },
  };
}

// ---------- el set de video del DJ de una marca (14 dic 2026, César: "quiero que cada administrador pueda poner al DJ tocando en su
// terraza... no se puede subir audio de momento, pero sí se puede colocar un video en lugar de música") ----------
// La marca sube un video en el panel («DJ de la terraza», m.dj = { video, nombre }). Va sincronizado con el reloj (todos lo oyen en el
// mismo punto); se ve en la pantalla de la terraza (mundo.js toma el <video> de videosDj) y su sonido es la música de la fiesta.
// Mientras no es la música que oyes, el video sigue (callado) si estás cerca, para que la pantalla no se vea congelada.
export function videoSet(url) {
  let vd = videosDj.get(url);
  if (!vd) {
    vd = document.createElement("video"); Object.assign(vd, { src: url, loop: true, muted: true, playsInline: true, preload: "auto", crossOrigin: "anonymous" });
    vd.setAttribute("playsinline", ""); videosDj.set(url, vd);
  }
  return vd;
}
function sincronizar(vd) {
  if (!vd.duration || !isFinite(vd.duration)) { if (vd.paused) vd.play().catch(() => {}); return; }
  if (vd.seeking) return;   // todavía va al punto anterior: volver a pedirlo cada 0.1 s no lo dejaba llegar nunca
  const pos = ahoraS() % vd.duration;
  if (Math.abs(vd.currentTime - pos) > 1.5) vd.currentTime = Math.min(vd.duration - 0.1, pos + 0.4);   // + lo que tarda en llegar
  if (vd.paused) vd.play().catch(() => {});
}
function crearSetDj(ctx, salida, url) {
  const vd = videoSet(url), master = ctx.createGain(); master.gain.value = 0;
  if (!vd.fuente) vd.fuente = ctx.createMediaElementSource(vd);   // una sola vez por video; desde ahí su sonido solo sale por aquí
  vd.fuente.connect(master).connect(salida); vd.muted = false;
  return { master, programar: () => sincronizar(vd), parar() { vd.muted = true; try { vd.fuente.disconnect(master); } catch {} } };
}

// ---------- los DJ de las terrazas (14 dic 2026, César: "siempre pon a 4 DJs rotando en cada terraza") ----------
// Se turnan cada 20 minutos, igual para todos (con el reloj); cada terraza va desfasada para que no salga el mismo DJ en todas.
export const DJS = [
  { id: "hombre-brasil", nombre: "DJ Arena" },
  { id: "mujer-pelirroja", nombre: "DJ Coral" },
  { id: "hombre-polinesio", nombre: "DJ Marea" },
  { id: "mujer-india", nombre: "DJ Ámbar" },
];
const TURNO_DJ = 20 * 60;
export const djDeTurno = (k) => DJS[(Math.floor(ahoraS() / TURNO_DJ) + k) % DJS.length];

// ---------- lo que se ve ----------
const C = { caliza: "#ece2cf", oro: "#c9a25a", teca: "#7a5434", oscuro: "#24201c" };
function texPiso(n) {
  const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), h = n / 2, P = (k) => k * h;
  const gr = g.createRadialGradient(h, h, 0, h, h, h); gr.addColorStop(0, "#f4ecdc"); gr.addColorStop(1, "#e3d3b5"); g.fillStyle = gr; g.fillRect(0, 0, n, n);
  for (let i = 0; i < n * 0.7; i++) { g.fillStyle = `rgba(150,120,80,${Math.random() * 0.05})`; g.fillRect(0, Math.random() * n, n, (Math.random() * 2 * n) / 512); }
  g.strokeStyle = "rgba(120,95,60,.28)"; g.lineWidth = n / 700;
  for (const k of [0.34, 0.66]) { g.beginPath(); g.arc(h, h, P(k), 0, 7); g.stroke(); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r0 = i % 2 ? 0.66 : 0.34; g.beginPath(); g.moveTo(h + Math.cos(a) * P(r0), h + Math.sin(a) * P(r0)); g.lineTo(h + Math.cos(a) * P(0.96), h + Math.sin(a) * P(0.96)); g.stroke(); }
  g.strokeStyle = C.oro;
  for (const [k, w] of [[0.2, 0.014], [0.225, 0.004], [0.66, 0.006], [0.955, 0.016]]) { g.lineWidth = w * n; g.beginPath(); g.arc(h, h, P(k), 0, 7); g.stroke(); }
  g.fillStyle = C.oro; g.beginPath(); g.arc(h, h, P(0.1), 0, 7); g.fill();
  g.lineWidth = 0.006 * n; g.lineCap = "round";
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r2 = i % 2 ? 0.16 : 0.31; g.beginPath(); g.moveTo(h + Math.cos(a) * P(0.125), h + Math.sin(a) * P(0.125)); g.lineTo(h + Math.cos(a) * P(r2), h + Math.sin(a) * P(r2)); g.stroke(); }
  for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; g.save(); g.translate(h + Math.cos(a) * P(0.81), h + Math.sin(a) * P(0.81)); g.rotate(a + Math.PI / 4); g.fillRect(-n * 0.006, -n * 0.006, n * 0.012, n * 0.012); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function texSol(n = 256) {
  const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), h = n / 2;
  g.translate(h, h);
  for (let i = 0; i < 36; i++) { g.rotate((Math.PI * 2) / 36); const gr = g.createLinearGradient(0, 0, 0, -h); gr.addColorStop(0, "rgba(255,220,150,.9)"); gr.addColorStop(1, "rgba(255,200,120,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(-n * 0.012, 0); g.lineTo(0, -h * (i % 2 ? 0.75 : 0.98)); g.lineTo(n * 0.012, 0); g.fill(); }
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, h * 0.5); gr.addColorStop(0, "rgba(255,240,200,.9)"); gr.addColorStop(1, "rgba(255,210,140,0)"); g.fillStyle = gr; g.fillRect(-h, -h, n, n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function rectRedondo(w, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
const losa = (w, d, r, alto) => new THREE.ExtrudeGeometry(rectRedondo(w, d, r), { depth: alto, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2);
// el aro del límite: un resplandor en el piso alrededor del radio r (sombreador: no necesita textura)
function matAro(r) {
  return new THREE.ShaderMaterial({
    uniforms: { uR: { value: r }, uI: { value: 1 }, uC: { value: new THREE.Color("#ffd58a") } },
    vertexShader: "varying float vR; void main(){ vR = length(position.xz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uR, uI; uniform vec3 uC; varying float vR; void main(){ float d = vR - uR; float a = exp(-d * d / 0.012) * 1.2 + exp(-d * d / 0.45) * 0.32; gl_FragColor = vec4(uC * a * uI, 1.0); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
}

export function crearMusica({ scene, mundo, personajes, sombras, ligero, fiestas = [], marcas = [], audio, salida, forzar = false }) {
  const M = {
    caliza: new THREE.MeshStandardMaterial({ color: C.caliza, roughness: 0.85 }),
    oro: new THREE.MeshStandardMaterial({ color: C.oro, metalness: 0.85, roughness: 0.3, emissive: "#ffcf7a", emissiveIntensity: 0 }),
    teca: new THREE.MeshStandardMaterial({ color: C.teca, roughness: 0.6 }),
    oscuro: new THREE.MeshStandardMaterial({ color: C.oscuro, roughness: 0.5 }),
    tira: new THREE.MeshBasicMaterial({ color: "#ffd9a0", toneMapped: false }),
    poste: new THREE.MeshStandardMaterial({ color: C.teca, roughness: 0.6 }),
  };
  const sol = texSol(ligero ? 128 : 256);
  const escenarios = [];
  // la cabina: consola de caliza con filete de oro, tornamesas, bocinas de teca y un sol de oro detrás del DJ. Mira a su +z.
  function cabina(e, { halo = true, bocinas = true } = {}) {
    const g = new THREE.Group();
    const consola = new THREE.Mesh(losa(2.6, 0.85, 0.32, 1.0), M.caliza); consola.castShadow = consola.receiveShadow = sombras; g.add(consola);
    const filete = new THREE.Mesh(losa(2.66, 0.91, 0.34, 0.04), M.oro); filete.position.y = 1.0; g.add(filete);
    const tapa = new THREE.Mesh(losa(2.4, 0.7, 0.26, 0.03), M.oscuro); tapa.position.y = 1.04; g.add(tapa);
    const tira = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.035, 0.02), M.tira); tira.position.set(0, 0.22, 0.44); g.add(tira);
    e.platos = [-0.72, 0.72].map((x) => {
      const p = new THREE.Group(); p.position.set(x, 1.075, -0.02); g.add(p);
      p.add(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 28), M.oscuro));
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.012, 6, 28).rotateX(Math.PI / 2), M.oro); p.add(aro);
      const marca = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.024, 0.03), M.oro); marca.position.x = 0.1; p.add(marca);
      return p;
    });
    const mezcla = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.4), M.teca); mezcla.position.set(0, 1.08, -0.02); g.add(mezcla);
    e.tira = tira;
    if (bocinas) [-1, 1].forEach((s) => {
      const b = new THREE.Group(); b.position.set(s * 2.25, 0, -0.15); b.rotation.y = -s * 0.35; g.add(b);
      const caja = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.9, 0.6).translate(0, 0.95, 0), M.teca); caja.castShadow = sombras; b.add(caja);
      [[1.35, 0.17], [0.7, 0.27]].forEach(([y, r]) => {
        const cono = new THREE.Mesh(new THREE.CircleGeometry(r, 24), M.oscuro); cono.position.set(0, y, 0.305); b.add(cono);
        const aro = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 6, 24), M.oro); aro.position.set(0, y, 0.31); b.add(aro);
      });
      e.solidos.push([s * 2.25, -0.15, 0.42, 0.36]);
    });
    if (halo) {
      const R = 2.25, yH = 3.35;
      const aro = new THREE.Mesh(new THREE.TorusGeometry(R, 0.075, 10, 72), M.oro); aro.position.set(0, yH, -1.7); g.add(aro);
      const disco = new THREE.Mesh(new THREE.PlaneGeometry(R * 2.3, R * 2.3), new THREE.MeshBasicMaterial({ map: sol, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4, fog: false }));
      disco.position.set(0, yH, -1.74); g.add(disco); e.sol = disco;
      [-1, 1].forEach((s) => { const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, yH - R + 0.4, 14).translate(0, (yH - R + 0.4) / 2, 0), M.caliza); pil.position.set(s * 0.9, 0, -1.7); g.add(pil); e.solidos.push([s * 0.9, -1.7, 0.2, 0.2]); });
      const base = new THREE.Mesh(losa(2.6, 0.5, 0.2, 0.5), M.caliza); base.position.set(0, 0, -1.7); g.add(base);
    }
    e.solidos.push([0, 0, 1.35, 0.46]);
    return g;
  }
  // el DJ: uno de los personajes, detrás de la consola mirando a la pista; se balancea y baila house
  function dj(e, id, x, y, z, ry) {
    const g = figura("#c9a25a", sombras); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); e.dj = { g, anim: null, t: Math.random() * 10 };
    if (personajes) personajes.vestir(g, id).then((a) => { e.dj.anim = a; a.poner("Baile3", { fundido: 0 }); }).catch(() => {});
  }
  const aMundo = (e, lx, lz) => ({ x: e.x + lx * Math.cos(e.ry) + lz * Math.sin(e.ry), z: e.z - lx * Math.sin(e.ry) + lz * Math.cos(e.ry) });
  // ---- pistas fijas ----
  const nPostes = 8, postes = [];
  for (const P of PISTAS) {
    const y0 = mundo.altura(P.x, P.z), g = new THREE.Group(); g.position.set(P.x, y0, P.z); scene.add(g);
    const conformar = (geo, dy) => { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, mundo.altura(P.x + a.getX(i), P.z + a.getZ(i)) - y0 + dy); a.needsUpdate = true; geo.computeVertexNormals(); return geo; };
    const piso = new THREE.Mesh(conformar(new THREE.RingGeometry(0, P.r + 0.35, 64, 6).rotateX(-Math.PI / 2), 0.06), new THREE.MeshStandardMaterial({ map: texPiso(ligero ? 512 : 1024), roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 }));
    piso.receiveShadow = sombras; g.add(piso);
    const filete = new THREE.Mesh(conformar(new THREE.RingGeometry(P.r + 0.35, P.r + 0.6, 96, 1).rotateX(-Math.PI / 2), 0.08), M.caliza); g.add(filete);
    const aroM = matAro(P.r), aro = new THREE.Mesh(conformar(new THREE.RingGeometry(P.r - 1.4, P.r + 1.4, 128, 3).rotateX(-Math.PI / 2), 0.1), aroM); aro.renderOrder = 2; g.add(aro);
    // la cabina, del lado del mar, mirando al centro
    const d = Math.hypot(P.x, P.z), ux = P.x / d, uz = P.z / d, bx = P.x + ux * (P.r - 1.6), bz = P.z + uz * (P.r - 1.6);
    const e = { tipo: "pista", P, x: bx, z: bz, ry: Math.atan2(-ux, -uz), cx: P.x, cz: P.z, r: P.r, aro: aroM, solidos: [], postes: [], grupo: g, playlist: P.playlist, nombre: P.nombre };
    const cab = cabina(e); cab.position.set(bx, mundo.altura(bx, bz), bz); cab.rotation.y = e.ry; scene.add(cab); e.cabina = cab;
    { const q = aMundo(e, 0, -0.85); dj(e, P.dj, q.x, mundo.altura(q.x, q.z), q.z, e.ry); }
    for (let i = 0; i < nPostes; i++) { const a = Math.atan2(uz, ux) + Math.PI / nPostes + (i / nPostes) * Math.PI * 2, x = P.x + Math.cos(a) * (P.r + 1.1), z = P.z + Math.sin(a) * (P.r + 1.1); postes.push({ x, y: mundo.altura(x, z), z, e, i }); e.postes.push(postes[postes.length - 1]); mundo.solidos.push({ tipo: "disco", cx: x, cz: z, r: 0.12 }); }
    escenarios.push(e);
  }
  // postes de luz: teca delgada y un orbe que cambia de color con la música (instanciados; el resplandor es un solo Points)
  const imPoste = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.075, 3.1, 8).translate(0, 1.55, 0), M.poste, postes.length);
  const matOrbe = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }), imOrbe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 14, 10), matOrbe, postes.length); imOrbe.userData.dinamico = true;
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  postes.forEach((p, k) => { imPoste.setMatrixAt(k, m4.makeTranslation(p.x, p.y, p.z)); imOrbe.setMatrixAt(k, m4.makeTranslation(p.x, p.y + 3.25, p.z)); imOrbe.setColorAt(k, col.set("#ffe2a8")); });
  scene.add(imPoste, imOrbe);
  const gBrillo = new THREE.BufferGeometry(), pB = new Float32Array(postes.length * 3), cB = new Float32Array(postes.length * 3);
  postes.forEach((p, k) => pB.set([p.x, p.y + 3.25, p.z], k * 3));
  gBrillo.setAttribute("position", new THREE.BufferAttribute(pB, 3)); gBrillo.setAttribute("color", new THREE.BufferAttribute(cB, 3));
  const brillos = new THREE.Points(gBrillo, new THREE.PointsMaterial({ map: texBrillo("#ffffff"), size: 2.6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  scene.add(brillos);
  // choques de las cabinas
  for (const e of escenarios) for (const [lx, lz, hx, hzz] of e.solidos) { const q = aMundo(e, lx, lz); mundo.solidos.push({ cx: q.x, cz: q.z, hx, hz: hzz, ax: [Math.cos(e.ry), -Math.sin(e.ry)], az: [Math.sin(e.ry), Math.cos(e.ry)] }); }

  // ---- fiestas en las terrazas ----
  // (14 dic 2026, César: "siempre pon a 4 DJs rotando en cada terraza") ya no van por horario: en todas las terrazas hay fiesta siempre,
  // con el DJ de turno (DJS). Si la marca subió el video de su DJ (m.dj), ese suena y se ve en la pantalla de la terraza; si no, un
  // playlist de FIESTAS (datos.js) o la mezcla del Summit. El personaje se viste al cambiar el turno, solo si estás cerca.
  mundo.locales.filter((L) => L.terraza).forEach((L, k) => {
    const f = fiestas.find((x) => x.marca === L.m?.id);
    const w = (lx, lz) => ({ x: L.x + lx * L.cos + lz * L.sin, z: L.z - lx * L.sin + lz * L.cos });
    const a = w(0, 3.1), b = w(0, 0), ry = Math.atan2(b.x - a.x, b.z - a.z), yT = mundo.altura(b.x, b.z) + TERR.y;
    const e = { tipo: "terraza", L, k, x: a.x, z: a.z, ry, cx: b.x, cz: b.z, r: 6, solidos: [], postes: [], playlist: f?.playlist, yT,
      get nombre() { return `${L.m.nombre} · ${L.m.dj?.nombre || djDeTurno(k).nombre}`; } };
    const cab = cabina(e, { halo: false, bocinas: false }); cab.scale.setScalar(0.7); cab.position.set(a.x, yT, a.z); cab.rotation.y = ry; scene.add(cab); e.cabina = cab;
    { const q = w(0, 3.75); e.djId = djDeTurno(k).id; dj(e, e.djId, q.x, yT, q.z, ry); e.dj.g.visible = false; }
    escenarios.push(e);
  });
  const activa = (e, hMx) => true;
  // el DJ de turno: al cambiar se viste el que sigue (solo si estás cerca; si no, al acercarte)
  function turno(e) {
    const id = djDeTurno(e.k).id; if (id === e.djId || !personajes) return;
    e.djId = id; personajes.vestir(e.dj.g, id).then((a) => { if (e.djId !== id) return; e.dj.anim = a; a.poner("Baile3", { fundido: 0 }); }).catch(() => {});
  }

  // ---- sonido ----
  let motor = null, motorDe = null, vol = 0;
  function motorPara(e) {
    const ctx = audio(); if (!ctx) return null;
    const set = e?.tipo === "terraza" ? e.L.m?.dj?.video : null;
    const lista = !set && e?.playlist?.length ? e.playlist : null, clave = set ? "dj:" + set : lista ? lista.map((x) => x.url).join("|") : "mezcla";
    if (motor && motorDe === clave) return motor;
    if (motor) { const m = motor; m.master.gain.setTargetAtTime(0, ctx.currentTime, 0.3); setTimeout(() => { m.parar?.(); m.master.disconnect(); }, 1500); }
    motorDe = clave; motor = set ? crearSetDj(ctx, salida(), set) : lista ? crearPlaylist(ctx, salida(), lista) : crearMezcla(ctx, salida()); return motor;
  }
  // dónde suena y qué tan fuerte (0 a 1) para quien está en p; también dice si estás adentro (para bailar)
  function aqui(p, zona, hMx) {
    let mejor = null, v = 0, dentro = false;
    for (const e of escenarios) {
      if (!activa(e, hMx)) continue;
      let k = 0, adentro = false;
      if (e.tipo === "pista") { const d = Math.hypot(p.x - e.cx, p.z - e.cz); adentro = d < e.r && p.y < e.grupo.position.y + 3; k = adentro ? 1 : Math.max(0, 1 - (d - e.r) / 12); }
      else { adentro = zona?.parte === "terraza" && zona.L === e.L; const d = Math.hypot(p.x - e.cx, p.z - e.cz); k = adentro ? 1 : p.y < 3 ? Math.max(0, 0.3 - d / 50) : 0; }
      if (k > v) { v = k; mejor = e; dentro = adentro; }
    }
    return { e: mejor, v, dentro };
  }
  let ahora = { e: null, v: 0, dentro: false }, tProg = 0;
  return {
    escenarios,
    get aqui() { return ahora; },
    // p: tu posición; zona: la de mundo.zonaDe; hMx: hora de México; noche: 0 a 1; silencio: algo más tiene el sonido (video en grande)
    update(dt, t, p, zona, hMx, noche, silencio = false) {
      ahora = aqui(p, zona, hMx);
      const gk = golpe(), beat = Math.floor(ahoraS() / BEAT);
      // luces
      M.oro.emissiveIntensity = 0.15 + noche * (0.5 + gk * 0.5);
      M.tira.color.setHSL(0.11, 0.9, 0.55 + gk * 0.3 * (0.3 + noche));
      for (const e of escenarios) {
        const on = activa(e, hMx), cerca = Math.hypot(p.x - e.x, p.z - e.z) < 75;
        if (e.cabina.visible !== on) e.cabina.visible = on;
        if (e.tipo === "terraza") {
          if (cerca) turno(e);
          // el set de la marca: se reproduce (callado si no es lo que oyes) mientras estás cerca, para que su pantalla se vea en movimiento
          const set = e.L.m?.dj?.video;
          if (set) { const vd = videoSet(set); if (cerca) { if ((e.tSync = (e.tSync || 0) - dt) <= 0) { e.tSync = 2; sincronizar(vd); } } else if (!vd.paused) vd.pause(); }
        }
        if (e.dj) { e.dj.g.visible = on && cerca; if (on && cerca && e.dj.anim) { e.dj.anim.update(dt); e.dj.t += dt; if (e.dj.t > 16) { e.dj.t = 0; e.dj.n = (e.dj.n || 0) + 1; e.dj.anim.poner(e.dj.n % 3 === 2 ? "Balanceo" : "Baile3", { fundido: 0.6 }); } } }
        if (!on || !cerca) continue;
        e.platos?.forEach((pl) => (pl.rotation.y -= dt * 3.5));
        if (e.aro) e.aro.uniforms.uI.value = (0.55 + noche * 0.9) * (0.75 + gk * 0.45);
        if (e.sol) e.sol.material.opacity = 0.18 + noche * 0.45 + gk * 0.18;
      }
      // postes: cada compás cambian de color (oro, rosa, lila, turquesa), con el golpe del bombo
      const paleta = ["#ffd58a", "#ff9fb8", "#c7a6ff", "#8fe3e0", "#ffb878"];
      postes.forEach((q, k) => {
        const c = col.set(paleta[(Math.floor(beat / 4) + k) % paleta.length]); imOrbe.setColorAt(k, c);
        const b = (0.25 + noche * 0.75) * (0.55 + gk * 0.6); cB[k * 3] = c.r * b; cB[k * 3 + 1] = c.g * b; cB[k * 3 + 2] = c.b * b;
      });
      imOrbe.instanceColor.needsUpdate = true; gBrillo.attributes.color.needsUpdate = true;
      // sonido: programa la música 4 veces por segundo; el volumen sigue a qué tan cerca estás
      const ctx = audio(); if (!ctx) return;
      const objetivo = silencio ? 0 : ahora.v * 0.5;
      if (objetivo > 0.001 || vol > 0.001) {
        const m = ahora.e ? motorPara(ahora.e) : motor; if (!m) return;
        vol += (objetivo - vol) * Math.min(1, dt * 2.5);
        m.master.gain.setTargetAtTime(vol, ctx.currentTime, 0.1);
        if ((tProg -= dt) <= 0) { tProg = 0.1; m.programar(); }
      }
    },
  };
}
