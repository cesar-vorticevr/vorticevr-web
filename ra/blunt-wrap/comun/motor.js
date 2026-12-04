// Motor compartido de las experiencias a la medida de Blunt Wrap: realidad aumentada sobre el empaque
// (MindAR), modelos de Meshy normalizados, partículas con forma (pétalos, hojas, destellos, hierba, humo,
// chispas alargadas: nada de "bolitas") y un reloj de animación en loop.
//
// Cada sabor pasa { target, build(ctx) } y build devuelve update(t, dt) con t = segundos dentro del loop.
// ?prueba=1 → sin cámara: el empaque como plano y una cámara que gira (para revisar y para capturas).
// ?t=6.5    → congela el loop en ese segundo (capturas).
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Sonido } from "./audio.js";
import { carga } from "./carga.js";

export { THREE };
const Q = new URLSearchParams(location.search);
export const PRUEBA = Q.has("prueba");
const FIXED_T = Q.has("t") ? parseFloat(Q.get("t")) : null;

// ---------- utilidades de tiempo ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));                  // 0→1 entre a y b
export const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
export const out = x => 1 - Math.pow(1 - x, 3);
export const back = x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const elastic = x => x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -9 * x) * Math.sin((x * 10 - .75) * 2.1) + 1;
export const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- texturas dibujadas ----------
function canvasTex(size, draw) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"); draw(g, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const TEX = {
  // destello de 4 puntas con halo
  star: () => canvasTex(128, (g, s) => {
    const c = s / 2, h = g.createRadialGradient(c, c, 0, c, c, c);
    h.addColorStop(0, "rgba(255,255,255,.9)"); h.addColorStop(.12, "rgba(255,255,255,.35)"); h.addColorStop(.4, "rgba(255,255,255,.06)"); h.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = h; g.fillRect(0, 0, s, s);
    g.fillStyle = "#fff"; g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, r = i % 2 ? s * .07 : (i % 4 ? s * .3 : s * .48);
      g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    g.closePath(); g.shadowColor = "#fff"; g.shadowBlur = 8; g.fill();
  }),
  // chispa alargada (estela de luz)
  streak: () => canvasTex(128, (g, s) => {
    const l = g.createLinearGradient(0, 0, 0, s);
    l.addColorStop(0, "rgba(255,255,255,0)"); l.addColorStop(.55, "rgba(255,255,255,.9)"); l.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = l; g.beginPath(); g.ellipse(s / 2, s / 2, s * .06, s * .5, 0, 0, Math.PI * 2); g.fill();
  }),
  // hojuela de hierba: pedazo irregular con nervadura
  flake: seed => canvasTex(128, (g, s) => {
    let x = seed * 9301 + 49297; const r = () => (x = (x * 9301 + 49297) % 233280) / 233280;
    const c = s / 2, n = 7 + Math.floor(r() * 4);
    g.beginPath();
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = s * (.22 + r() * .25) * (i % 2 ? .75 : 1); g.lineTo(c + Math.cos(a) * rr * 1.3, c + Math.sin(a) * rr * .8); }
    g.closePath();
    const gr = g.createLinearGradient(0, 0, s, s); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "#bbb");
    g.fillStyle = gr; g.fill();
    g.strokeStyle = "rgba(90,90,90,.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(s * .2, c); g.quadraticCurveTo(c, c - s * .08, s * .8, c + 4); g.stroke();
    for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(255,255,255,${.3 + r() * .4})`; g.beginPath(); g.arc(s * (.3 + r() * .4), s * (.35 + r() * .3), 2 + r() * 3, 0, 7); g.fill(); }
  }),
  // voluta de humo suave
  smoke: () => canvasTex(256, (g, s) => {
    g.filter = "blur(10px)";
    for (let i = 0; i < 9; i++) {
      const x = s * (.3 + Math.random() * .4), y = s * (.3 + Math.random() * .4), r = s * (.12 + Math.random() * .16);
      const h = g.createRadialGradient(x, y, 0, x, y, r); h.addColorStop(0, "rgba(255,255,255,.35)"); h.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = h; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.filter = "blur(3px)"; g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 6;
    g.beginPath(); g.moveTo(s * .25, s * .7); g.bezierCurveTo(s * .2, s * .3, s * .7, s * .6, s * .72, s * .25); g.stroke();
  }),
  // aro de onda expansiva
  ring: () => canvasTex(256, (g, s) => {
    const c = s / 2, h = g.createRadialGradient(c, c, s * .36, c, c, s * .5);
    h.addColorStop(0, "rgba(255,255,255,0)"); h.addColorStop(.55, "rgba(255,255,255,.95)"); h.addColorStop(.7, "rgba(255,255,255,.4)"); h.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = h; g.fillRect(0, 0, s, s);
  }),
  // rayo de luz (para los haces detrás)
  ray: () => canvasTex(128, (g, s) => {
    const l = g.createLinearGradient(0, s, 0, 0); l.addColorStop(0, "rgba(255,255,255,.8)"); l.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = l; g.beginPath(); g.moveTo(s * .5, s); g.lineTo(s * .38, 0); g.lineTo(s * .62, 0); g.closePath(); g.filter = "blur(4px)"; g.fill();
  }),
  // hoja de 7 puntas (la referencia de la marca), blanca para teñirla de verdes
  leaf7: () => canvasTex(256, (g, s) => {
    const c = s / 2, base = s * .9;
    const finger = (ang, len, w) => {
      g.save(); g.translate(c, base); g.rotate(ang);
      g.beginPath(); g.moveTo(0, 0);
      for (let i = 0; i <= 10; i++) { const y = -len * i / 10, ww = w * Math.sin(Math.PI * i / 10) * (1 + .12 * (i % 2)); g.lineTo(ww, y); }
      for (let i = 10; i >= 0; i--) { const y = -len * i / 10, ww = w * Math.sin(Math.PI * i / 10) * (1 + .12 * (i % 2)); g.lineTo(-ww, y); }
      g.closePath(); g.fill();
      g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * .95); g.stroke();
      g.restore();
    };
    const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "#cfcfcf"); g.fillStyle = gr;
    [[0, .78, .075], [-.42, .66, .07], [.42, .66, .07], [-.85, .5, .06], [.85, .5, .06], [-1.25, .3, .045], [1.25, .3, .045]].forEach(([a, l, w]) => finger(a, s * l, s * w));
    g.fillRect(c - 3, base - 2, 6, s * .1);
  }),
  // círculo mágico: aros, pétalos y marcas que giran
  sigil: () => canvasTex(512, (g, s) => {
    const c = s / 2; g.strokeStyle = "#fff"; g.fillStyle = "#fff"; g.shadowColor = "#fff"; g.shadowBlur = 10;
    for (const [r, w] of [[.47, 5], [.43, 2], [.3, 3], [.27, 1.5], [.12, 3]]) { g.lineWidth = w; g.beginPath(); g.arc(c, c, s * r, 0, 7); g.stroke(); }
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; g.lineWidth = i % 4 ? 1.5 : 4; g.beginPath(); g.moveTo(c + Math.cos(a) * s * .43, c + Math.sin(a) * s * .43); g.lineTo(c + Math.cos(a) * s * (i % 4 ? .45 : .47), c + Math.sin(a) * s * (i % 4 ? .45 : .47)); g.stroke(); }
    for (let i = 0; i < 8; i++) {   // pétalos entre los aros
      const a = i / 8 * Math.PI * 2; g.save(); g.translate(c, c); g.rotate(a);
      g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -s * .13); g.quadraticCurveTo(s * .07, -s * .21, 0, -s * .29); g.quadraticCurveTo(-s * .07, -s * .21, 0, -s * .13); g.stroke();
      g.beginPath(); g.arc(0, -s * .365, s * .018, 0, 7); g.fill(); g.restore();
    }
    g.lineWidth = 2; g.beginPath();
    for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * 2 * 2 - Math.PI / 2; g.lineTo(c + Math.cos(a) * s * .3, c + Math.sin(a) * s * .3); }
    g.stroke();
  }),
  // resplandor redondo suave (solo para luces, nunca como partícula suelta)
  glow: () => canvasTex(128, (g, s) => {
    const c = s / 2, h = g.createRadialGradient(c, c, 0, c, c, c);
    h.addColorStop(0, "rgba(255,255,255,1)"); h.addColorStop(.25, "rgba(255,255,255,.45)"); h.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = h; g.fillRect(0, 0, s, s);
  }),
};

// ---------- sistema de partículas (planos instanciados) ----------
// face: "camara" (siempre de frente), "libre" (giran en 3D, como pétalos), "vel" (alargadas en su dirección)
export class Swarm {
  constructor(parent, { map, count = 100, additive = false, face = "camara", alphaTest = 0, aspect = 1 }) {
    const geo = new THREE.PlaneGeometry(1, aspect);
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaTest,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 20 : 10;
    parent.add(this.mesh);
    this.face = face; this.additive = additive; this.max = count; this.list = [];
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
    this._e = new THREE.Euler(); this._v = new THREE.Vector3(); this._z = new THREE.Vector3();
  }
  // p: {pos, vel, size, life, color, spin, rot, axis, fn(p, dt)} — fn decide su movimiento si existe
  emit(p) {
    if (this.list.length >= this.max) this.list.shift();
    p.age = 0; p.vel ||= new THREE.Vector3(); p.rot ||= new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6));
    p.spin ||= new THREE.Vector3(rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)); p.color = new THREE.Color(p.color ?? 0xffffff);
    p.grow ??= 0; p.drag ??= 0; p.grav ??= 0; p.fade ??= .3; p.fadeIn ??= .12;
    this.list.push(p); return p;
  }
  clear() { this.list.length = 0; }
  update(dt, camQ) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt;
      if (p.age >= p.life) { L.splice(i, 1); continue; }
      if (p.fn) p.fn(p, dt);
      else {
        p.vel.y -= p.grav * dt; p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
        p.pos.addScaledVector(p.vel, dt);
      }
      p.rot.x += p.spin.x * dt; p.rot.y += p.spin.y * dt; p.rot.z += p.spin.z * dt;
    }
    const n = Math.min(L.length, this.max);
    for (let i = 0; i < n; i++) {
      const p = L[i], k = p.age / p.life;
      const fade = Math.min(1, k / p.fadeIn, (1 - k) / p.fade);
      const sz = p.size * (1 + p.grow * k) * (this.additive ? 1 : Math.sqrt(Math.max(0, fade)));
      if (this.face === "libre") this._q.setFromEuler(p.rot);
      else if (this.face === "vel") {
        this._v.copy(p.vel).normalize();
        this._q.setFromUnitVectors(this._z.set(0, 1, 0), this._v);
      } else { this._q.copy(camQ); this._e.set(0, 0, p.rot.z); this._q.multiply(new THREE.Quaternion().setFromEuler(this._e)); }
      const st = this.face === "vel" ? Math.min(4, 1 + p.vel.length() * 2) : 1;
      this._s.set(sz, sz * st, sz);
      this._m.compose(p.pos, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
      this._c.copy(p.color).multiplyScalar(this.additive ? Math.max(0, fade) : 1);
      this.mesh.setColorAt(i, this._c);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------- modelos ----------
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
// Carga un GLB y lo devuelve dentro de un grupo: centrado en x/z, base en y = 0 (o centro si center),
// con su lado más largo = size. g.userData.box = medidas finales.
export async function model(url, size, { center = false, emissive = 0, upright = false } = {}) {
  const gltf = PRE.has(url) ? await loader.parseAsync(PRE.get(url), new URL(url, location.href).href) : await loader.loadAsync(url), obj = gltf.scene;
  if (upright) {   // que su lado más largo quede vertical
    const s0 = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
    if (s0.x > s0.y && s0.x >= s0.z) obj.rotation.z = Math.PI / 2;
    else if (s0.z > s0.y && s0.z > s0.x) obj.rotation.x = Math.PI / 2;
    obj.updateMatrixWorld(true);
  }
  obj.traverse(o => {
    if (o.isMesh) {
      o.material.metalness = 0; o.material.roughness = .55;
      if (emissive) { o.material.emissive = new THREE.Color(0xffffff); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = emissive; }
    }
  });
  const box = new THREE.Box3().setFromObject(obj), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = size / Math.max(sz.x, sz.y, sz.z);
  obj.scale.setScalar(k); obj.position.set(-c.x * k, center ? -c.y * k : -box.min.y * k, -c.z * k);
  const g = new THREE.Group(); g.add(obj);
  g.userData.box = sz.multiplyScalar(k); g.userData.inner = obj;
  return g;
}
// Mira cuál extremo (en y) es más ancho: devuelve 1 si es el de arriba, -1 si el de abajo
export function wideEnd(group) {
  const inner = group.userData.inner, v = new THREE.Vector3();
  let top = 0, bot = 0, ymin = Infinity, ymax = -Infinity; const pts = [];
  inner.updateMatrixWorld(true);
  inner.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 7) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); pts.push(v.clone()); ymin = Math.min(ymin, v.y); ymax = Math.max(ymax, v.y); }
  });
  const h = ymax - ymin;
  for (const p of pts) { const r = Math.hypot(p.x, p.z); if (p.y > ymax - h * .1) top = Math.max(top, r); if (p.y < ymin + h * .1) bot = Math.max(bot, r); }
  return { dir: top >= bot ? 1 : -1, top, bot, h };
}
export const loadTex = url => new Promise(r => new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; r(t); }));

// ---------- precarga (empieza al abrir la página; la pantalla de carga muestra su avance) ----------
const PRE = new Map();
export function precargar(urls) {
  const total = urls.length; let done = 0; const parts = new Map();
  const prog = () => { let s = 0; for (const v of parts.values()) s += v; return (done + s) / Math.max(1, total); };
  const jobs = urls.map(async url => {
    try {
      const r = await fetch(url); const len = +r.headers.get("content-length") || 0;
      if (!r.body || !len) { PRE.set(url, await r.arrayBuffer()); }
      else {
        const rd = r.body.getReader(), chunks = []; let got = 0;
        for (;;) { const { done: d, value } = await rd.read(); if (d) break; chunks.push(value); got += value.length; parts.set(url, Math.min(.99, got / len)); }
        const buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
        PRE.set(url, buf.buffer);
      }
    } catch {}
    parts.delete(url); done++;
  });
  const libs = PRUEBA ? Promise.resolve() : import("mindar-image-three").catch(() => {});
  return { listo: Promise.all([...jobs, libs]), avance: prog };
}

// ---------- arranque ----------
// cfg: { target, imagen, aspecto (alto/ancho), loop, build, nombre, color, acordes, precarga, imgsCarga, frases }
// Llamar dentro del toque del botón (el sonido se desbloquea ahí).
export async function iniciar(cfg) {
  const ui = document.getElementById("ui"), status = document.getElementById("estado");
  let renderer, scene, camera, anchorGroup, mind = null;
  const visible = { v: PRUEBA };

  // sonido: se crea dentro del toque
  let sonido = null;
  if (!PRUEBA || Q.has("sonido")) {
    try { sonido = new Sonido(); sonido.resume(); if (cfg.acordes) sonido.musicaInicio(cfg.loop, cfg.acordes); } catch {}
  }
  let pantalla = null;
  if (!PRUEBA) {
    pantalla = carga(cfg.color, cfg.imgsCarga || [], cfg.frases || []);
    const tk = setInterval(() => pantalla.avance(cfg.precarga ? cfg.precarga.avance() * .8 : .5), 120);
    await cfg.precarga?.listo; clearInterval(tk); pantalla.avance(.85);
  }

  try {
    if (PRUEBA) {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(innerWidth, innerHeight);
      document.getElementById("ar").appendChild(renderer.domElement);
      scene = new THREE.Scene(); scene.background = new THREE.Color(0x16121c);
      camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, .01, 100);
      anchorGroup = new THREE.Group(); scene.add(anchorGroup);
      const img = await loadTex(cfg.imagen);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, cfg.aspecto), new THREE.MeshBasicMaterial({ map: img }));
      anchorGroup.add(plane);
      addEventListener("resize", () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
    } else {
      const { MindARThree } = await import("mindar-image-three");
      mind = new MindARThree({ container: document.getElementById("ar"), imageTargetSrc: cfg.target, uiLoading: "no", uiScanning: "no", uiError: "no", filterMinCF: .0001, filterBeta: .001 });
      ({ renderer, scene, camera } = mind);
      const anchor = mind.addAnchor(0);
      anchorGroup = anchor.group;
      anchor.onTargetFound = () => { visible.v = true; status.hidden = true; };
      anchor.onTargetLost = () => { visible.v = false; status.hidden = false; };
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;

    // contenido: parado frente al empaque (y = arriba del empaque, z = hacia la cámara)
    var root = new THREE.Group(); anchorGroup.add(root);
    scene.add(new THREE.HemisphereLight(0xfff4fb, 0x402040, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(1, 3, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xff9fd0, 1.6); rim.position.set(-2, 1, -2); scene.add(rim);

    var camQ = new THREE.Quaternion();
    var ctx = { THREE, root, scene, camera, renderer, camQ, swarms: [], sonido, flash: () => {} };
    ctx.swarm = o => { const s = new Swarm(root, o); ctx.swarms.push(s); return s; };
    var update = await cfg.build(ctx);

    if (mind) { pantalla?.avance(.92); await mind.start(); }
  } catch (e) { pantalla?.listo(); throw e; }
  ui.hidden = true; if (!PRUEBA) status.hidden = false;
  pantalla?.listo();

  // destello de pantalla para los golpes fuertes
  const fl = document.createElement("div"); fl.id = "golpe"; document.body.appendChild(fl);
  ctx.flash = (color = "#fff", fuerza = .55) => { fl.style.background = `radial-gradient(circle at 50% 45%, ${color}, transparent 75%)`; fl.style.transition = "none"; fl.style.opacity = fuerza; requestAnimationFrame(() => { fl.style.transition = "opacity .7s ease-out"; fl.style.opacity = 0; }); };

  // foto y video, y botón de sonido
  let cap = null;
  if (!PRUEBA) {
    const { captura } = await import("./captura.js");
    const logoVVR = document.querySelector(".vvr"), logoMarca = new Image(); logoMarca.src = new URL("logo.png", import.meta.url).href;
    cap = captura({ container: document.getElementById("ar"), renderer, sonido, nombre: cfg.nombre || "blunt-wrap", logoVVR, logoMarca });
    if (sonido) {
      const b = document.createElement("button"); b.id = "bocina"; b.type = "button"; b.setAttribute("aria-label", "Silenciar");
      const ico = m => b.innerHTML = m ? `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6" stroke="currentColor" stroke-width="2"/></svg>`
        : `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" stroke="currentColor" stroke-width="2" fill="none"/></svg>`;
      ico(false); b.onclick = () => { sonido.setMuted(!sonido.muted); ico(sonido.muted); };
      document.body.appendChild(b);
    }
  }

  const clock = new THREE.Clock(); let t = 0, lostAt = 0, wasVisible = false;
  const LOOP = cfg.loop;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const testCam = now => {
    const a = FIXED_T != null ? (Q.has("ang") ? parseFloat(Q.get("ang")) : .35) : now * .25;
    camera.position.set(Math.sin(a) * 3.2, .3 + (FIXED_T != null ? 0 : Math.sin(now * .3) * .3), Math.cos(a) * 6.6);
    camera.lookAt(0, .15, .3);
  };
  const orient = () => { root.updateMatrixWorld(); root.getWorldQuaternion(qa); camera.getWorldQuaternion(qb); camQ.copy(qa).invert().multiply(qb); };
  if (FIXED_T != null) {   // para capturas: simula el loop hasta t para que las partículas existan
    testCam(0); orient();
    const steps = Math.round(FIXED_T * 30); let tt = 0;
    for (let i = 0; i < steps; i++) { tt += 1 / 30; update(tt, 1 / 30, tt); ctx.swarms.forEach(s => s.update(1 / 30, camQ)); }
  }
  renderer.setAnimationLoop(() => {
    const dt = Math.min(.05, clock.getDelta()), now = clock.elapsedTime;
    if (FIXED_T != null) { renderer.render(scene, camera); return; }
    if (PRUEBA) testCam(now);
    if (visible.v && !wasVisible && now - lostAt > 2) { t = 0; ctx.swarms.forEach(s => s.clear()); }   // al volver a encontrarlo, empieza la historia
    if (!visible.v && wasVisible) lostAt = now;
    wasVisible = visible.v;
    if (visible.v || PRUEBA) {
      t = (t + dt) % LOOP;
      orient();   // orientación de la cámara en el espacio del empaque (para los planos de frente)
      update(t, dt, now);
      ctx.swarms.forEach(s => s.update(dt, camQ));
      sonido?.musicaTick(t);
    }
    renderer.render(scene, camera);
    cap?.afterRender();
  });
  window.__blunt = { ctx, renderer, scene, camera };
}
