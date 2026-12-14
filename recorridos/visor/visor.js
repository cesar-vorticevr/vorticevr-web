// Visor de recorridos 360 de Vórtice VR. Una página de recorrido solo trae su tour.json y llama iniciar():
//   <script type="module">import { iniciar } from "../visor/visor.js"; iniciar({ base: "./" });</script>
// tour.json: titulo, sub, logo, corto, whatsapp {tel, msg, reservar}, inicio {id, h, v}, menu (grupos {g, items} o lugares
// {n, id, h, v}), guia (nombres del menú, en orden), escenas {id: {n: norte, z: zona, l: [[destino, rumbo del mundo]]}}.
// Imágenes de cada escena en <base>p/<id>/<nivel>/<cara>.jpg (0 = 512, 1 = 1024, 2 = 2048) y <base>p/<id>/mini.jpg.
// Convención (la de GoThru): rumbo del mundo = ángulo en la foto + norte; h de menú, guía y links = ángulo en la foto.
import * as THREE from "three";

const RAD = Math.PI / 180;
const ICONO = new URL("../../assets/icono.png", import.meta.url).href;
const QRLIB = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ico = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const I = {
  lugares: ico('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'),
  guia: ico('<circle cx="12" cy="12" r="8.5"/><path d="M10.2 8.7l5 3.3-5 3.3z" fill="currentColor"/>'),
  wa: '<svg viewBox="0 0 448 512" fill="currentColor"><path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z"/></svg>',
  mover: ico('<rect x="7.5" y="3.5" width="9" height="17" rx="2.2"/><path d="M11 17.5h2M3.5 9.5a9 9 0 0 0 0 5M20.5 9.5a9 9 0 0 1 0 5"/>'),
  mas: ico('<circle cx="5.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor"/>'),
  giro: ico('<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/>'),
  pc: ico('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  compartir: ico('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.9l7.6-4.6M8.2 13.1l7.6 4.6"/>'),
  vr: ico('<path d="M3 8h18v9h-6l-3-3-3 3H3z"/><circle cx="8" cy="12" r="1.3"/><circle cx="16" cy="12" r="1.3"/>'),
  inicio: ico('<path d="M4 11l8-6.5 8 6.5M6.5 9.5V19h11V9.5"/>'),
  liga: ico('<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>'),
  mapa: ico('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
};

export async function iniciar({ base = "./" } = {}) {
  const Q = new URLSearchParams(location.search);
  const LIMPIO = Q.has("limpio");
  const T = await (await fetch(base + "tour.json")).json();
  const E = T.escenas, P = base + (T.fotos || "p/"); // tour.fotos = "e/": las editadas
  const LOGO = base + (T.logo || "logo.jpg");
  const movil = matchMedia("(max-width: 760px)").matches || /Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const slug = T.slug || location.pathname.match(/recorridos\/([^/]+)/)?.[1] || "recorrido";
  const VVR = `https://vorticevr.mx/recorridos/informes/?utm_source=recorrido&utm_medium=credito&utm_campaign=${encodeURIComponent(slug)}`;
  if (LIMPIO) document.body.classList.add("rv-limpio");

  // ---------- página ----------
  document.body.insertAdjacentHTML("beforeend", `
<div id="rv-3d"></div>
<canvas id="rv-chispas"></canvas>
<div id="rv-destinos"></div>
<div class="rv-sup">
  <button class="rv-marca" id="rv-marca" title="Volver al inicio del recorrido"><span class="rv-mini"><img src="${esc(LOGO)}" alt=""></span><span><b>${esc(T.titulo)}</b><em id="rv-zona">Recorrido virtual 360°</em></span></button>
</div>
<nav class="rv-dock" aria-label="Recorrido">
  <button id="rv-bLugares">${I.lugares}<span>Lugares</span></button>
  <button id="rv-bGuia">${I.guia}<span>Guiado</span></button>
  ${T.whatsapp ? `<a class="rv-reservar" id="rv-bWa" target="_blank" rel="noopener">${I.wa}<span>${esc(T.whatsapp.boton || "Reservar")}</span></a>` : ""}
  <button id="rv-bMover" hidden>${I.mover}<span>Mover</span></button>
  <button id="rv-bMas">${I.mas}<span>Más</span></button>
</nav>
<div class="rv-fondo" id="rv-fondo"></div>
<section class="rv-hoja" id="rv-hLugares" aria-label="Lugares">
  <header><h2>Lugares</h2><button class="rv-x" data-cerrar aria-label="Cerrar">×</button></header>
  <div class="rv-chips" id="rv-chips"></div>
  <div class="rv-cuerpo" id="rv-lugares"></div>
</section>
<section class="rv-hoja" id="rv-hMas" aria-label="Más opciones">
  <header><h2>Más</h2><button class="rv-x" data-cerrar aria-label="Cerrar">×</button></header>
  <div class="rv-cuerpo">
    <div class="rv-lista">
      <button class="rv-fila" id="rv-fGiro">${I.giro}<span>Girar sola<small>La vista da la vuelta despacio</small></span></button>
      <button class="rv-fila" id="rv-fInicio">${I.inicio}<span>Volver al inicio<small>${esc(T.titulo)}</small></span></button>
      ${T.mapa ? `<a class="rv-fila" id="rv-fMapa" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${T.mapa.place ? encodeURIComponent(T.titulo) + "&query_place_id=" + T.mapa.place : T.mapa.lat + "," + T.mapa.lng}">${I.mapa}<span>Ver en Google Maps<small>Ubicación y cómo llegar</small></span></a>` : ""}
      ${(T.links || []).filter(l => /^https:\/\//.test(l.u)).map(l => `<a class="rv-fila" target="_blank" rel="noopener" href="${esc(l.u)}">${I.liga}<span>${esc(l.n)}<small>${esc(l.u.replace(/^https:\/\/(www\.)?/, "").split(/[/?]/)[0])}</small></span></a>`).join("")}
      <button class="rv-fila" id="rv-fCompartir">${I.compartir}<span>Compartir esta vista<small>El link abre justo donde estás mirando</small></span></button>
      <button class="rv-fila" id="rv-fPc">${I.pc}<span>Pantalla completa</span></button>
      <button class="rv-fila" id="rv-fVr" hidden>${I.vr}<span>Ver en realidad virtual<small>Con un visor como Meta Quest</small></span></button>
    </div>
    <div class="rv-grupo"><h3>Comparte el recorrido</h3></div>
    <div class="rv-qr">
      <canvas id="rv-qrLienzo" width="1080" height="1350"></canvas>
      <div class="rv-link"><input id="rv-qrLink" readonly aria-label="Link corto"><button class="rv-b" id="rv-qrCopiar">Copiar</button></div>
      <div class="rv-acc"><button class="rv-b oro" id="rv-qrBajar">Descargar QR</button><button class="rv-b" id="rv-qrCompartir">Compartir link</button></div>
    </div>
    <a class="rv-vvr rv-pie" href="${VVR}" target="_blank" rel="noopener"><img src="${ICONO}" alt=""><span>POWERED BY <b>Vórtice VR</b></span></a>
  </div>
</section>
<div class="rv-guia" id="rv-guia">
  <div class="rv-gk" id="rv-gk">Recorrido guiado</div><b id="rv-gn"></b>
  <div class="rv-gfila"><div class="rv-pasos" id="rv-pasos"></div><button id="rv-gPausa">Pausar</button><button id="rv-gSalir">Salir</button></div>
</div>
<div class="rv-aviso" id="rv-aviso"></div>
<div class="rv-entrada" id="rv-entrada">
  <canvas></canvas>
  <div class="rv-centro">
    <div class="rv-sello"><img src="${esc(LOGO)}" alt="${esc(T.titulo)}"></div>
    <div class="rv-kick">Recorrido virtual 360°</div>
    <h1>${esc(T.titulo)}</h1>
    <p>${esc(T.sub || "Recórrelo como si estuvieras ahí")}</p>
    <button class="rv-entrar" id="rv-entrar" disabled>Preparando…</button>
    <label class="rv-op on" id="rv-op" hidden><i></i>Mover el celular para mirar</label>
  </div>
  <a class="rv-pw" href="${VVR}" target="_blank" rel="noopener"><img src="${ICONO}" alt=""><span>POWERED BY <b>Vórtice VR</b></span></a>
</div>`);
  const $ = id => document.getElementById(id);

  // ---------- sin zoom de la página ni selección de textos (César: girando con el dedo se ampliaba todo) ----------
  {
    const alto = e => { if (e.cancelable) e.preventDefault(); };
    for (const ev of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(ev, alto, { passive: false });
    document.addEventListener("touchmove", e => { if (e.touches.length > 1) alto(e); }, { passive: false });
    document.addEventListener("dblclick", alto);
    document.addEventListener("selectstart", e => { if (e.target.tagName !== "INPUT") alto(e); });
    document.addEventListener("contextmenu", e => { if (e.target.tagName !== "INPUT") alto(e); });
    let ultimo = 0;
    document.addEventListener("touchend", e => { const t = performance.now(); if (t - ultimo < 320 && e.touches.length === 0 && !e.target.closest("button, a, input, label")) alto(e); ultimo = t; }, { passive: false });
    const vp = document.querySelector('meta[name="viewport"]'), fijo = vp?.content;
    if (vp && window.visualViewport) visualViewport.addEventListener("resize", () => { if (visualViewport.scale > 1.01) { vp.content = "width=device-width, initial-scale=1"; requestAnimationFrame(() => vp.content = fijo); } });
  }

  // ---------- three ----------
  const cont = $("rv-3d");
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.xr.enabled = true;
  cont.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 100);
  camera.rotation.order = "YXZ";
  const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const NIVEL_ALTO = movil ? 1 : 2;

  const CARAS = {
    f: [[0, 0, -1], [1, 0, 0], [0, 1, 0]], r: [[1, 0, 0], [0, 0, 1], [0, 1, 0]],
    b: [[0, 0, 1], [-1, 0, 0], [0, 1, 0]], l: [[-1, 0, 0], [0, 0, -1], [0, 1, 0]],
    u: [[0, 1, 0], [1, 0, 0], [0, 0, 1]], d: [[0, -1, 0], [1, 0, 0], [0, 0, -1]],
  };
  const R = 10, plano = new THREE.PlaneGeometry(2 * R * 1.0005, 2 * R * 1.0005);
  const loader = new THREE.TextureLoader();
  const cacheTex = new Map();
  function tex(id, nivel, cara) {
    const k = `${id}/${nivel}/${cara}`;
    if (!cacheTex.has(k)) cacheTex.set(k, new Promise((ok, mal) => loader.load(P + k + ".jpg", t => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = nivel > 0;
      if (nivel === 0) t.minFilter = THREE.LinearFilter;
      ok(t);
    }, undefined, mal)));
    return cacheTex.get(k);
  }
  function soltar(id, nivel) {
    for (const c of Object.keys(CARAS)) { const k = `${id}/${nivel}/${c}`; const p = cacheTex.get(k); if (p) { p.then(t => t.dispose()); cacheTex.delete(k); } }
  }
  const cargarNivel = (id, nivel) => Promise.all(Object.keys(CARAS).map(c => tex(id, nivel, c)));
  // Realce de color de las fotos: solo color (brillo, contraste en curva suave, saturación y punto negro), nunca la forma,
  // así no se deforma nada ni se notan las uniones del cubo. tour.realce = {brillo, contraste, saturacion, negro}; ?realce=0 lo apaga.
  const RE = Q.get("realce") === "0" ? null : T.realce;
  const uRealce = RE && { uBri: { value: RE.brillo ?? 1 }, uCon: { value: RE.contraste ?? 0 }, uSat: { value: RE.saturacion ?? 1 }, uNeg: { value: RE.negro ?? 0 } };
  function realzar(m) {
    if (!uRealce) return;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uRealce);
      sh.fragmentShader = "uniform float uBri, uCon, uSat, uNeg;\n" + sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
        vec3 g = pow(max(diffuseColor.rgb, 0.), vec3(1. / 2.2));
        g = clamp((g - uNeg) / (1. - uNeg) * uBri, 0., 1.);
        g = mix(g, g * g * (3. - 2. * g), uCon);
        float l = dot(g, vec3(.299, .587, .114));
        g = clamp(mix(vec3(l), g, uSat), 0., 1.);
        diffuseColor.rgb = pow(g, vec3(2.2));`);
    };
  }
  function cubo() {
    const g = new THREE.Group(); g.userData.mats = {};
    for (const [k, [c, r, u]] of Object.entries(CARAS)) {
      const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 1, depthWrite: false }); realzar(m);
      const mesh = new THREE.Mesh(plano, m);
      const vc = new THREE.Vector3(...c), vr = new THREE.Vector3(...r), vu = new THREE.Vector3(...u);
      mesh.matrix.makeBasis(vr, vu, vc.clone().negate()); mesh.matrix.setPosition(vc.multiplyScalar(R));
      mesh.matrixAutoUpdate = false;
      g.add(mesh); g.userData.mats[k] = m;
    }
    scene.add(g);
    return g;
  }
  async function vestir(g, id, nivel) {
    const ts = await cargarNivel(id, nivel);
    Object.keys(CARAS).forEach((k, i) => { const m = g.userData.mats[k]; m.map = ts[i]; m.needsUpdate = true; });
  }

  // ---------- sello del piso: tapa el tripié (y el cuadro blanco que traen las fotos) ----------
  // Un medallón redondo de Vórtice VR justo abajo de la cámara que gira con la vista, así el texto siempre se lee derecho.
  // tour.nadir: "vortice" (por defecto), "lugar" (el logo del lugar) o "no"; tour.nadirTam = radio en unidades del cubo (R = 10).
  const nadir = (() => {
    if (T.nadir === "no") return null;
    const N = 1024, c = document.createElement("canvas"); c.width = c.height = N;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    const g = c.getContext("2d"), m = N / 2;
    const dibujar = (img, lugar) => {
      g.clearRect(0, 0, N, N);
      // orilla suave para que no se vea recortado sobre el piso
      const sombra = g.createRadialGradient(m, m, m * .86, m, m, m);
      sombra.addColorStop(0, "rgba(5,2,11,.55)"); sombra.addColorStop(1, "rgba(5,2,11,0)");
      g.fillStyle = sombra; g.beginPath(); g.arc(m, m, m, 0, 7); g.fill();
      const fondo = g.createRadialGradient(m, m * .8, 0, m, m, m * .88);
      fondo.addColorStop(0, lugar ? "#ffffff" : "#24113f"); fondo.addColorStop(1, lugar ? "#eeeaf4" : "#07030f");
      g.fillStyle = fondo; g.beginPath(); g.arc(m, m, m * .88, 0, 7); g.fill();
      // aros: dorado fino por fuera y lila tenue por dentro
      g.lineWidth = 7; g.strokeStyle = "#ffbe55"; g.beginPath(); g.arc(m, m, m * .855, 0, 7); g.stroke();
      g.lineWidth = 2.5; g.strokeStyle = "rgba(210,184,255,.45)"; g.beginPath(); g.arc(m, m, m * .8, 0, 7); g.stroke();
      // marcas pequeñas alrededor, como un dial
      g.fillStyle = lugar ? "rgba(63,30,110,.35)" : "rgba(210,184,255,.35)";
      for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; g.beginPath(); g.arc(m + Math.cos(a) * m * .765, m + Math.sin(a) * m * .765, i % 4 ? 2.5 : 4.5, 0, 7); g.fill(); }
      if (img && lugar) {
        const k = Math.min(m * 1.05 / img.width, m * .8 / img.height), w = img.width * k, h = img.height * k;
        g.save(); g.beginPath(); g.arc(m, m, m * .72, 0, 7); g.clip(); g.drawImage(img, m - w / 2, m - h / 2 - m * .06, w, h); g.restore();
        g.fillStyle = "#3f1e6e"; g.font = `600 ${m * .075}px Sora, sans-serif`; g.textAlign = "center"; g.letterSpacing = "6px";
        g.fillText("RECORRIDO VIRTUAL 360°", m, m * 1.5);
      } else {
        if (img) { // isotipo en blanco
          const s = m * .5, tmpc = document.createElement("canvas"); tmpc.width = tmpc.height = s;
          const tg = tmpc.getContext("2d"); tg.drawImage(img, 0, 0, s, s); tg.globalCompositeOperation = "source-in"; tg.fillStyle = "#fff"; tg.fillRect(0, 0, s, s);
          g.drawImage(tmpc, m - s / 2, m * .5);
        }
        g.textAlign = "center"; g.fillStyle = "#fff"; g.font = `700 ${m * .17}px Sora, sans-serif`; g.letterSpacing = "2px";
        g.fillText("Vórtice VR", m, m * 1.27);
        g.fillStyle = "#ffbe55"; g.font = `600 ${m * .06}px Sora, sans-serif`; g.letterSpacing = "9px";
        g.fillText("RECORRIDO VIRTUAL 360°", m + 4, m * 1.45);
      }
      t.needsUpdate = true;
    };
    const lugar = T.nadir === "lugar";
    dibujar(null, lugar);
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => (document.fonts?.load("700 40px Sora") || Promise.resolve()).catch(() => {}).then(() => dibujar(img, lugar));
    img.src = lugar ? LOGO : ICONO;
    const r = T.nadirTam || 2.15; // cubre el cuadro blanco (≈ 11° desde abajo) y las patas del tripié
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 96), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false }));
    mesh.rotation.order = "YXZ"; mesh.rotation.x = -Math.PI / 2; mesh.position.y = -R * 0.995; mesh.renderOrder = 3;
    scene.add(mesh);
    const f = new THREE.Vector3(), u = new THREE.Vector3();
    return { mesh, girar() { // sigue hacia dónde ves (con el "arriba" de la cámara cuando miras al piso)
      camera.getWorldDirection(f); u.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion())); f.add(u);
      if (f.x * f.x + f.z * f.z > 1e-6) mesh.rotation.y = Math.atan2(-f.x, -f.z);
    } };
  })();

  // ---------- portales de luz en el piso ----------
  // Un aro de luz lila (dorado al apuntarle) con un chevrón hacia donde lleva, que oscurece un poco el piso para leerse
  // sobre cualquier foto, y unas chispas que suben girando. Si lleva a otro lugar, encima flota su nombre.
  const matPortal = () => new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOro: { value: 0 }, uOp: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `
      uniform float uT, uOro, uOp; varying vec2 vUv;
      float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
      void main(){
        vec2 p = vUv * 2. - 1.; float r = length(p), a = atan(p.y, p.x);
        vec3 lila = vec3(.82, .72, 1.), mor = vec3(.55, .25, .84), oro = vec3(1., .75, .34);
        vec3 tinta = mix(lila, oro, uOro), halo = mix(mor, oro * .8, uOro);
        float aro = smoothstep(.055, .0, abs(r - .6));
        float giro = smoothstep(.028, .0, abs(r - .78)) * smoothstep(.2, .9, .5 + .5 * sin(a * 5. - uT * 1.6));
        float brillo = smoothstep(.98, .62, r) * smoothstep(.25, .58, r) * .8 + smoothstep(.6, .0, r) * .07;
        vec2 q = vec2(abs(p.x), p.y);
        float pulso = .65 + .35 * sin(uT * 3.);
        float chev = smoothstep(.075, .035, seg(q, vec2(0., .22), vec2(.27, -.06))) * pulso;
        float sombra = smoothstep(1., .55, r) * .28;
        vec3 luz = tinta * (aro * 1.1 + giro * .8 + chev * 1.15) + halo * brillo * .55;
        gl_FragColor = vec4(luz * uOp, sombra * uOp);
      }`,
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  // chispas que suben: un solo material para todas
  const matChispas = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: 1 }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: `
      uniform float uT, uPx; attribute vec3 semilla; varying float vA, vC;
      void main(){
        float y = fract(uT * .22 + semilla.x);
        float a = semilla.y * 6.2832 + uT * (.6 + semilla.z * .5);
        float rr = .55 * (1. - y * .35);
        vec3 pos = vec3(cos(a) * rr, y * 1.5, sin(a) * rr);
        vec4 mv = modelViewMatrix * vec4(pos, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (7. + semilla.z * 6.) * uPx * (4. / -mv.z);
        vA = smoothstep(0., .15, y) * (1. - y); vC = semilla.z;
      }`,
    fragmentShader: `
      uniform float uOp; varying float vA, vC;
      void main(){
        vec2 p = abs(gl_PointCoord * 2. - 1.);
        float s = max(0., 1. - (p.x * p.y * 9. + length(p) * .9));
        vec3 c = mix(vec3(.85, .76, 1.), vec3(1., .8, .45), step(.72, vC));
        gl_FragColor = vec4(c * s * vA * uOp * .35, 0.);
      }`,
    transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const geoChispas = (() => {
    const n = 6, g = new THREE.BufferGeometry(), s = new Float32Array(n * 3);
    for (let i = 0; i < s.length; i++) s[i] = Math.random();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("semilla", new THREE.BufferAttribute(s, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .8, 0), 2);
    return g;
  })();
  const geoPortal = new THREE.PlaneGeometry(1.5, 1.5);
  const portales = new THREE.Group(); scene.add(portales); portales.visible = !LIMPIO;
  const capa = $("rv-destinos");
  const ALTO_OJOS = 1.6, DIST = 4.3;
  let resaltado = null;
  function ponerPortales(id) {
    for (const p of [...portales.children]) { portales.remove(p); p.userData.disco.material.dispose(); p.userData.etiqueta?.remove(); }
    resaltado = null; cont.classList.remove("sobre");
    E[id].l.forEach(([dest, rumbo], i) => {
      const a = rumbo * RAD;
      const g = new THREE.Group();
      g.position.set(Math.sin(a) * DIST, -ALTO_OJOS, -Math.cos(a) * DIST);
      const disco = new THREE.Mesh(geoPortal, matPortal());
      disco.rotation.order = "YXZ"; disco.rotation.set(-Math.PI / 2, -a, 0);
      const zona = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ visible: false }));
      zona.rotation.x = -Math.PI / 2;
      const chispas = new THREE.Points(geoChispas, matChispas);
      g.add(disco, zona, chispas);
      g.traverse(o => o.renderOrder = 5);
      const z = E[dest]?.z;
      let etiqueta = null;
      if (z && z !== E[id].z) { etiqueta = document.createElement("span"); etiqueta.textContent = z; capa.appendChild(etiqueta); }
      g.userData = { dest, rumbo, disco, etiqueta, fase: i * 1.7, k: 1, oro: 0 };
      portales.add(g);
    });
  }
  const tmp = new THREE.Vector3();
  function animarPortales(t, op) {
    matChispas.uniforms.uT.value = t; matChispas.uniforms.uOp.value = op;
    for (const p of portales.children) {
      const u = p.userData, sobre = p === resaltado;
      u.k += ((sobre ? 1.16 : 1 + 0.03 * Math.sin(t * 2.2 + u.fase)) - u.k) * 0.18;
      u.oro += ((sobre ? 1 : 0) - u.oro) * 0.2;
      p.scale.setScalar(u.k);
      const un = u.disco.material.uniforms; un.uT.value = t + u.fase; un.uOro.value = u.oro; un.uOp.value = op;
      if (u.etiqueta) {
        tmp.copy(p.position).setY(p.position.y + 0.55);
        p.parent.localToWorld(tmp); tmp.project(camera);
        const ver = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1 && op > 0.5 && !renderer.xr.isPresenting;
        u.etiqueta.classList.toggle("ver", ver);
        u.etiqueta.classList.toggle("oro", sobre);
        if (ver) u.etiqueta.style.transform = `translate(${(tmp.x + 1) / 2 * innerWidth}px, ${(1 - tmp.y) / 2 * innerHeight}px) translate(-50%, -100%)`;
      }
    }
  }

  // ---------- remolino de destellos al avanzar ----------
  const lienzo = $("rv-chispas"), lx = lienzo.getContext("2d");
  let chispas = [];
  function ajustarLienzo() { const k = Math.min(devicePixelRatio, 2); lienzo.width = innerWidth * k; lienzo.height = innerHeight * k; lx.setTransform(k, 0, 0, k, 0, 0); }
  ajustarLienzo();
  const COLORES = ["#d2b8ff", "#b98cff", "#ffbe55", "#ffffff", "#8b3fd6"];
  function estrella(x, y, r, c, a) {
    lx.globalAlpha = a; lx.fillStyle = c;
    lx.beginPath(); lx.moveTo(x, y - r); lx.quadraticCurveTo(x, y, x + r, y); lx.quadraticCurveTo(x, y, x, y + r); lx.quadraticCurveTo(x, y, x - r, y); lx.quadraticCurveTo(x, y, x, y - r); lx.fill();
  }
  function remolino(x, y) {
    if (quieto) return;
    const cx = innerWidth / 2, cy = innerHeight / 2, ahora = performance.now();
    for (let i = 0; i < 70; i++) {
      const sale = i < 26; // unas salen del portal hacia el centro; las demás giran alrededor y se abren
      chispas.push({ t0: ahora + Math.random() * 220, dur: 900 + Math.random() * 600, a: Math.random() * 7, r0: sale ? Math.hypot(x - cx, y - cy) : 20 + Math.random() * 60,
        a0: sale ? Math.atan2(y - cy, x - cx) : Math.random() * 7, gira: (Math.random() < .5 ? 1 : 1.3) * (1.6 + Math.random() * 1.4), sale,
        r1: sale ? 0 : Math.max(cx, cy) * (0.6 + Math.random() * 0.7), tam: 3 + Math.random() * 7, c: COLORES[i % COLORES.length] });
    }
  }
  function dibujarChispas(ahora) {
    if (!chispas.length) return;
    lx.clearRect(0, 0, innerWidth, innerHeight);
    lx.globalCompositeOperation = "lighter";
    const cx = innerWidth / 2, cy = innerHeight / 2;
    chispas = chispas.filter(s => {
      const k = (ahora - s.t0) / s.dur;
      if (k < 0) return true;
      if (k >= 1) return false;
      const e = 1 - Math.pow(1 - k, 3);
      const r = s.r0 + (s.r1 - s.r0) * e, a = s.a0 + s.gira * e;
      estrella(cx + Math.cos(a) * r, cy + Math.sin(a) * r, s.tam * (0.6 + Math.sin(k * Math.PI)), s.c, Math.sin(k * Math.PI) * 0.9);
      return true;
    });
    lx.globalAlpha = 1; lx.globalCompositeOperation = "source-over";
    if (!chispas.length) lx.clearRect(0, 0, innerWidth, innerHeight);
  }

  // ---------- vista ----------
  let yaw = 0, pitch = 0, fov = innerWidth < innerHeight ? 95 : 75;
  let actual = null, cuboActual = null, moviendo = false, opPortales = 1;
  function aplicarVista() {
    pitch = Math.max(-88, Math.min(88, pitch));
    fov = Math.max(30, Math.min(110, fov));
    camera.rotation.set(pitch * RAD, -yaw * RAD, 0);
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
  const zonaEl = $("rv-zona");
  // lo que corre en el siguiente cuadro: va en el ciclo de three y no en requestAnimationFrame,
  // porque en realidad virtual el navegador del visor no llama requestAnimationFrame de la página (se quedaba trabado al avanzar)
  const enCuadro = [];
  async function ir(id, opts = {}) {
    if (!E[id] || moviendo || id === actual) return;
    moviendo = true;
    const desde = actual, viejo = cuboActual;
    const nuevo = cubo(); nuevo.rotation.y = -E[id].n * RAD; nuevo.visible = false;
    try { await vestir(nuevo, id, 0); } catch { scene.remove(nuevo); moviendo = false; return; }
    if (opts.h != null) yaw = opts.h + E[id].n;
    if (opts.v != null) pitch = opts.v;
    actual = id;
    ponerPortales(id);
    // sin destellos al cambiar de escena (César, 12 de diciembre de 2026: no le gustaron)
    // un paso corto: el lugar de antes se acerca un poco y se desvanece mientras el nuevo llega (sin zoom: no marea)
    const t0 = performance.now(), dur = viejo && !opts.corte ? 950 : 0;
    const dir = opts.rumbo != null && !quieto ? opts.rumbo * RAD : null;
    const dx = dir == null ? 0 : Math.sin(dir), dz = dir == null ? 0 : -Math.cos(dir);
    nuevo.visible = true;
    Object.values(nuevo.userData.mats).forEach(m => m.opacity = dur ? 0 : 1);
    nuevo.children.forEach(c => c.renderOrder = 1);
    await new Promise(fin => {
      const paso = () => {
        const k = dur ? Math.min(1, (performance.now() - t0) / dur) : 1;
        const sale = 1 - Math.pow(1 - k, 3);
        const op = Math.min(1, Math.max(0, (k - 0.08) / 0.72)), opS = op * op * (3 - 2 * op);
        Object.values(nuevo.userData.mats).forEach(m => m.opacity = opS);
        if (viejo) viejo.position.set(-dx * 1.1 * sale, 0, -dz * 1.1 * sale);
        nuevo.position.set(dx * 0.7 * (1 - sale), 0, dz * 0.7 * (1 - sale));
        opPortales = Math.max(0, (k - 0.55) / 0.45);
        if (k < 1) enCuadro.push(paso); else fin();
      };
      paso();
    });
    nuevo.position.set(0, 0, 0); opPortales = 1;
    if (viejo) { scene.remove(viejo); Object.values(viejo.userData.mats).forEach(m => m.dispose()); }
    nuevo.children.forEach(c => c.renderOrder = 0);
    cuboActual = nuevo;
    moviendo = false;
    zonaEl.textContent = E[id].z || "Recorrido virtual 360°";
    marcar();
    guardarVista();
    vestir(nuevo, id, renderer.xr.isPresenting ? 2 : NIVEL_ALTO).catch(() => {});
    if (desde && desde !== id) setTimeout(() => { if (actual !== desde) { soltar(desde, 1); soltar(desde, 2); } }, 4000);
    for (const [v] of E[id].l) cargarNivel(v, 0).catch(() => {});
  }

  // ---------- tocar, arrastrar, pellizcar ----------
  let arrastre = null, girando = false, ocioso = performance.now();
  const punteros = new Map();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function portalEn(x, y) {
    ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(portales.children, true)[0];
    let o = hit?.object; while (o && !o.userData.dest) o = o.parent;
    return o || null;
  }
  function resaltar(p) { if (resaltado !== p) { resaltado = p; cont.classList.toggle("sobre", !!p); } }
  // ---------- ?marcar=1: marcar lo que hay que borrar de las fotos (la cámara en espejos, personas que no detectó) ----------
  // Con "Marcar" encendido, arrastrar dibuja un recuadro; se guarda como {id, cara, caja en px de 1024} en localStorage
  // y "Copiar marcas" da el JSON para tools (la herramienta de borrado de personas).
  if (Q.has("marcar")) {
    const CL = "rv-marcas-" + (T.slug || location.pathname);
    let marcas = JSON.parse(localStorage.getItem(CL) || "[]"), on = true, ini = null;
    document.body.insertAdjacentHTML("beforeend", `<div id="rv-mk" style="position:fixed;z-index:30;top:76px;left:50%;transform:translateX(-50%);display:flex;gap:6px;align-items:center;padding:8px 10px;border-radius:14px;background:rgba(14,7,30,.85);border:1px solid #ffbe55;font-size:13px;white-space:nowrap">
      <button id="rv-mkOn" style="padding:6px 10px;border-radius:9px;background:#ffbe55;color:#1b0f00;font-weight:700">✎ Marcar</button>
      <span id="rv-mkN"></span><button id="rv-mkDes" style="padding:6px 10px;border-radius:9px;background:rgba(255,255,255,.12)">Deshacer</button>
      <button id="rv-mkCop" style="padding:6px 10px;border-radius:9px;background:rgba(255,255,255,.12)">Copiar marcas</button></div>
      <div id="rv-mkR" style="position:fixed;z-index:29;border:2px solid #ffbe55;background:rgba(255,190,85,.18);pointer-events:none;display:none"></div>`);
    const n = $("rv-mkN"), rect = $("rv-mkR");
    const pintar = () => { localStorage.setItem(CL, JSON.stringify(marcas)); n.textContent = `${marcas.length} marcas · ${marcas.filter(m => m.id === actual).length} aquí`; $("rv-mkOn").style.background = on ? "#ffbe55" : "rgba(255,255,255,.12)"; $("rv-mkOn").style.color = on ? "#1b0f00" : "#fff"; };
    $("rv-mkOn").onclick = () => { on = !on; pintar(); };
    $("rv-mkDes").onclick = () => { marcas.pop(); pintar(); };
    $("rv-mkCop").onclick = async () => { const t = JSON.stringify(marcas); try { await navigator.clipboard.writeText(t); avisar("Marcas copiadas: pégalas en el chat"); } catch { prompt("Copia las marcas:", t); } };
    setInterval(pintar, 1000); pintar();
    // de un punto de la pantalla a (cara, x, y) en px de 1024 de la foto
    const CENT = { f: [0, 0, -1, 1, 0, 0, 0, 1, 0], r: [1, 0, 0, 0, 0, 1, 0, 1, 0], b: [0, 0, 1, -1, 0, 0, 0, 1, 0], l: [-1, 0, 0, 0, 0, -1, 0, 1, 0], u: [0, 1, 0, 1, 0, 0, 0, 0, 1], d: [0, -1, 0, 1, 0, 0, 0, 0, -1] };
    const enFoto = (x, y, cara) => {
      ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
      const d = ray.ray.direction.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), E[actual].n * RAD);
      const dot = (a, i) => d.x * a[i] + d.y * a[i + 1] + d.z * a[i + 2];
      if (!cara) cara = Object.keys(CENT).reduce((m, k) => dot(CENT[k], 0) > dot(CENT[m], 0) ? k : m, "f");
      const a = CENT[cara], c = dot(a, 0);
      return { cara, x: (dot(a, 3) / c + 1) / 2 * 1024, y: (1 - dot(a, 6) / c) / 2 * 1024 };
    };
    cont.addEventListener("pointerdown", e => { if (!on || e.button > 0) return; e.stopImmediatePropagation(); ini = { x: e.clientX, y: e.clientY }; try { cont.setPointerCapture(e.pointerId); } catch {} }, true);
    cont.addEventListener("pointermove", e => {
      if (!ini) return; e.stopImmediatePropagation();
      Object.assign(rect.style, { display: "block", left: Math.min(ini.x, e.clientX) + "px", top: Math.min(ini.y, e.clientY) + "px", width: Math.abs(e.clientX - ini.x) + "px", height: Math.abs(e.clientY - ini.y) + "px" });
    }, true);
    cont.addEventListener("pointerup", e => {
      if (!ini) return; e.stopImmediatePropagation();
      const a = ini; ini = null; setTimeout(() => rect.style.display = "none", 500);
      if (Math.abs(e.clientX - a.x) < 6 || Math.abs(e.clientY - a.y) < 6) return;
      const c = enFoto((a.x + e.clientX) / 2, (a.y + e.clientY) / 2).cara;
      const ps = [[a.x, a.y], [e.clientX, a.y], [a.x, e.clientY], [e.clientX, e.clientY]].map(([x, y]) => enFoto(x, y, c));
      const x0 = Math.max(0, Math.min(...ps.map(p => p.x))), y0 = Math.max(0, Math.min(...ps.map(p => p.y))), x1 = Math.min(1024, Math.max(...ps.map(p => p.x))), y1 = Math.min(1024, Math.max(...ps.map(p => p.y)));
      marcas.push({ id: actual, cara: c, b: [x0, y0, x1 - x0, y1 - y0].map(Math.round) }); pintar();
      avisar(`Marcado en ${E[actual].z || actual}`, 1200);
    }, true);
  }
  cont.addEventListener("pointerdown", e => {
    try { cont.setPointerCapture(e.pointerId); } catch {}
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (punteros.size === 1) arrastre = { x: e.clientX, y: e.clientY, yaw, pitch, movido: 0 };
    if (punteros.size === 2) { const [a, b] = [...punteros.values()]; arrastre = { pinza: Math.hypot(a.x - b.x, a.y - b.y), fov }; }
    parar(); guia.pausar(true);
  });
  cont.addEventListener("pointermove", e => {
    if (!punteros.has(e.pointerId)) { if (e.pointerType === "mouse") resaltar(portalEn(e.clientX, e.clientY)); return; }
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!arrastre) return;
    if (arrastre.pinza) {
      const [a, b] = [...punteros.values()];
      fov = arrastre.fov * arrastre.pinza / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
    } else {
      const k = fov / innerHeight;
      yaw = arrastre.yaw - (e.clientX - arrastre.x) * k;
      if (!giro.on) pitch = arrastre.pitch + (e.clientY - arrastre.y) * k;
      arrastre.movido = Math.max(arrastre.movido, Math.hypot(e.clientX - arrastre.x, e.clientY - arrastre.y));
      if (arrastre.movido > 4) cont.classList.add("arrastra");
    }
  });
  function fin(e) {
    const a = arrastre;
    punteros.delete(e.pointerId);
    cont.classList.remove("arrastra");
    if (punteros.size === 0) {
      arrastre = null;
      if (a && !a.pinza && a.movido < 8 && e.type === "pointerup") tocar(e.clientX, e.clientY);
      guardarVista();
    } else if (punteros.size === 1) { const [p] = punteros.values(); arrastre = { x: p.x, y: p.y, yaw, pitch, movido: 99 }; }
  }
  cont.addEventListener("pointerup", fin);
  cont.addEventListener("pointercancel", fin);
  cont.addEventListener("wheel", e => { e.preventDefault(); fov *= Math.exp(e.deltaY * 0.0012); parar(); }, { passive: false });
  function tocar(x, y) {
    const p = portalEn(x, y);
    if (p) return ir(p.userData.dest, { rumbo: p.userData.rumbo, x, y });
    // tocar el piso hacia una dirección: el portal más cercano a ese rumbo
    ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const d = ray.ray.direction;
    if (d.y > -0.12) return;
    const r = Math.atan2(d.x, -d.z) / RAD;
    let mejor = null, dm = 28;
    for (const [dest, rumbo] of E[actual].l) { const dd = Math.abs(((r - rumbo + 540) % 360) - 180); if (dd < dm) { dm = dd; mejor = [dest, rumbo]; } }
    if (mejor) ir(mejor[0], { rumbo: mejor[1], x, y });
  }
  addEventListener("keydown", e => {
    if (e.target.closest?.("input,textarea")) return;
    const k = e.key;
    if (k === "Escape") return cerrarHojas();
    if (k === "ArrowLeft") yaw -= 10; else if (k === "ArrowRight") yaw += 10;
    else if (k === "ArrowUp") {
      let mejor = null, dm = 50;
      for (const [dest, rumbo] of E[actual].l) { const dd = Math.abs(((yaw - rumbo + 540) % 360) - 180); if (dd < dm) { dm = dd; mejor = [dest, rumbo]; } }
      if (mejor) ir(mejor[0], { rumbo: mejor[1] });
    } else if (k === "ArrowDown") pitch -= 8;
    else if (k === "+" || k === "=") fov -= 6; else if (k === "-") fov += 6;
    else return;
    parar();
  });

  // ---------- mover el celular para mirar (giroscopio) ----------
  // Cada lectura suma lo que giró el celular desde la anterior, así se combina con arrastrar el dedo y con ir a un lugar.
  const giro = { on: false, ok: false, prev: null };
  const qd = new THREE.Quaternion(), eu = new THREE.Euler(), qz = new THREE.Quaternion(), q1 = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), zee = new THREE.Vector3(0, 0, 1), fw = new THREE.Vector3();
  function orientacion(e) {
    if (e.alpha == null || !giro.on) return;
    giro.ok = true;
    eu.set(e.beta * RAD, e.alpha * RAD, -e.gamma * RAD, "YXZ");
    qd.setFromEuler(eu).multiply(q1).multiply(qz.setFromAxisAngle(zee, -(screen.orientation?.angle ?? window.orientation ?? 0) * RAD));
    fw.set(0, 0, -1).applyQuaternion(qd);
    const y = Math.atan2(fw.x, -fw.z) / RAD, p = Math.asin(Math.max(-1, Math.min(1, fw.y))) / RAD;
    if (giro.prev && !arrastre && !renderer.xr.isPresenting) { yaw += ((y - giro.prev.y + 540) % 360) - 180; pitch += p - giro.prev.p; }
    giro.prev = { y, p };
  }
  const puedeGiro = movil && "DeviceOrientationEvent" in window;
  async function encenderGiro(on) {
    if (on && typeof DeviceOrientationEvent.requestPermission === "function") {
      try { if (await DeviceOrientationEvent.requestPermission() !== "granted") on = false; } catch { on = false; }
    }
    giro.on = on; giro.prev = null;
    $("rv-bMover").classList.toggle("on", on);
    if (on) { addEventListener("deviceorientation", orientacion); parar(); } else removeEventListener("deviceorientation", orientacion);
    return on;
  }
  // el giroscopio empieza apagado (César: con el dedo es más fácil); se prende con Mover en la barra
  if (puedeGiro) $("rv-bMover").hidden = false;
  $("rv-bMover").onclick = async () => { const on = await encenderGiro(!giro.on); avisar(on ? "Mueve el celular para mirar alrededor" : "Arrastra con el dedo para mirar", 2200); };

  // giro automático: se detiene al tocar y vuelve a los 45 s sin tocar
  function parar() { ocioso = performance.now(); if (girando) { girando = false; $("rv-fGiro").classList.remove("on"); } }
  $("rv-fGiro").onclick = () => { girando = !girando; $("rv-fGiro").classList.toggle("on", girando); if (girando) { ocioso = performance.now(); cerrarHojas(); } };

  // ---------- lugares ----------
  const GRUPOS = T.menu.map(g => g.items ? { g: g.g, items: g.items } : { g: g.n, items: [g], solo: true });
  const LUGARES = GRUPOS.flatMap(g => g.items.map(it => ({ ...it, grupo: g.g })));
  const porNombre = Object.fromEntries(LUGARES.map(l => [l.n, l]));
  function abrirLugar(it, opts = {}) {
    if (it.id === actual) { yaw = it.h + E[it.id].n; pitch = it.v; return; }
    return ir(it.id, { h: it.h, v: it.v, ...opts });
  }
  const lugaresEl = $("rv-lugares"), chipsEl = $("rv-chips");
  let filtro = "";
  function pintarLugares() {
    chipsEl.innerHTML = ["", ...GRUPOS.map(g => g.g)].map(g => `<button data-g="${esc(g)}" class="${g === filtro ? "on" : ""}">${g ? esc(g) : "Todos"}</button>`).join("");
    const gs = GRUPOS.filter(g => !filtro || g.g === filtro);
    lugaresEl.innerHTML = gs.map(g => `<div class="rv-grupo">${g.solo && !filtro ? "" : `<h3>${esc(g.g)}</h3>`}<div class="rv-tarjetas">${g.items.map(it => `<button class="rv-lugar" data-n="${esc(it.n)}"><canvas width="320" height="200"></canvas><span>${esc(it.n)}</span></button>`).join("")}</div></div>`).join("");
    // los lugares sueltos (Restaurante, cafetería…) van juntos en "Más lugares" cuando se ven todos
    if (!filtro) {
      const sueltos = [...lugaresEl.querySelectorAll(".rv-grupo")].filter((_, i) => gs[i].solo);
      if (sueltos.length) {
        const caja = sueltos[0];
        caja.insertAdjacentHTML("afterbegin", "<h3>Más lugares</h3>");
        for (const s of sueltos.slice(1)) { caja.querySelector(".rv-tarjetas").append(...s.querySelector(".rv-tarjetas").children); s.remove(); }
      }
    }
    lugaresEl.querySelectorAll(".rv-lugar").forEach(b => {
      const it = porNombre[b.dataset.n];
      b.onclick = () => { cerrarHojas(); guia.salir(); abrirLugar(it); };
      miniatura(it).then(img => {
        const c = b.querySelector("canvas"), x = c.getContext("2d");
        const W = img.width, H = img.height, sw = W * 0.3, sh = sw * 200 / 320;
        let sx = ((it.h / 360 + 0.5) % 1) * W - sw / 2; const sy = Math.max(0, Math.min(H - sh, (0.5 - it.v / 180) * H - sh / 2));
        sx = ((sx % W) + W) % W;
        x.drawImage(img, sx, sy, Math.min(sw, W - sx), sh, 0, 0, Math.min(sw, W - sx) / sw * 320, 200);
        if (sx + sw > W) x.drawImage(img, 0, sy, sx + sw - W, sh, (W - sx) / sw * 320, 0, (sx + sw - W) / sw * 320, 200);
      }).catch(() => {});
    });
    chipsEl.querySelectorAll("button").forEach(b => b.onclick = () => { filtro = b.dataset.g; pintarLugares(); });
    marcar();
  }
  const minis = new Map();
  const miniatura = it => minis.get(it.id) || (minis.set(it.id, new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = `${P}${it.id}/mini.jpg`; })), minis.get(it.id));
  function marcar() {
    const z = E[actual]?.z;
    lugaresEl.querySelectorAll(".rv-lugar").forEach(b => b.classList.toggle("on", b.dataset.n === z));
  }

  // ---------- hojas ----------
  const fondo = $("rv-fondo");
  function abrirHoja(id) {
    const h = $(id), ya = h.classList.contains("ver");
    cerrarHojas();
    if (ya) return;
    h.classList.add("ver"); fondo.classList.add("ver");
    $(id === "rv-hLugares" ? "rv-bLugares" : "rv-bMas").classList.add("on");
  }
  function cerrarHojas() {
    document.querySelectorAll(".rv-hoja.ver").forEach(h => h.classList.remove("ver"));
    fondo.classList.remove("ver");
    $("rv-bLugares").classList.remove("on"); $("rv-bMas").classList.remove("on");
  }
  fondo.onclick = cerrarHojas;
  document.querySelectorAll("[data-cerrar]").forEach(b => b.onclick = cerrarHojas);
  $("rv-bLugares").onclick = () => { if (!lugaresEl.childElementCount) pintarLugares(); abrirHoja("rv-hLugares"); setTimeout(() => lugaresEl.querySelector(".rv-lugar.on")?.scrollIntoView({ block: "nearest" }), 300); };
  $("rv-bMas").onclick = () => { abrirHoja("rv-hMas"); dibujarQR().catch(() => {}); };
  const irInicio = () => { guia.salir(); cerrarHojas(); ir(T.inicio.id, { h: T.inicio.h, v: T.inicio.v }); };
  $("rv-marca").onclick = irInicio; $("rv-fInicio").onclick = irInicio;
  if (T.whatsapp) $("rv-bWa").href = `https://wa.me/${T.whatsapp.tel}?text=${encodeURIComponent(T.whatsapp.reservar || "Hola, vi el recorrido virtual y quiero información para reservar.")}`;
  $("rv-fPc").onclick = () => { cerrarHojas(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => avisar("Tu navegador no permite pantalla completa")); };

  // compartir la vista
  const vistaURL = () => `${location.origin}${location.pathname}#${actual},${(((yaw - E[actual].n) % 360 + 360) % 360).toFixed(0)},${pitch.toFixed(0)}`;
  function guardarVista() { if (actual) history.replaceState(null, "", location.search + vistaURL().slice(vistaURL().indexOf("#"))); }
  $("rv-fCompartir").onclick = async () => {
    const url = vistaURL(), titulo = `${T.titulo}${E[actual].z ? " · " + E[actual].z : ""}`;
    try { if (navigator.share) return await navigator.share({ title: titulo, url }); } catch { return; }
    try { await navigator.clipboard.writeText(url); avisar("Link copiado"); } catch { prompt("Copia el link:", url); }
  };

  // QR para imprimir (blanco, con el logo del lugar) y link corto
  const LINK = T.corto || location.origin + location.pathname;
  const qrLienzo = $("rv-qrLienzo");
  $("rv-qrLink").value = LINK.replace(/^https?:\/\//, "");
  const cargarImg = src => new Promise((ok, mal) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = mal; i.src = src; });
  let qrListo = null;
  function dibujarQR() {
    return qrListo ||= (async () => {
      if (!window.qrcode) await new Promise((ok, mal) => { const sc = document.createElement("script"); sc.src = QRLIB; sc.onload = ok; sc.onerror = mal; document.head.appendChild(sc); });
      const [logo, vvr] = await Promise.all([cargarImg(LOGO), cargarImg(ICONO).catch(() => null)]);
      const W = 1080, H = 1350, x = qrLienzo.getContext("2d"), acento = T.color || "#3f8a17";
      x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
      x.fillStyle = acento; x.fillRect(0, 0, W, 14);
      x.drawImage(logo, W / 2 - 150, 40, 300, 300);
      x.textAlign = "center"; x.fillStyle = "#26323a"; x.font = "700 50px Sora, system-ui, sans-serif";
      x.fillText("Recorrido virtual 360°", W / 2, 390);
      const qr = qrcode(0, "H"); qr.addData(LINK); qr.make();
      const n = qr.getModuleCount(), lado = 640, c = Math.floor(lado / n), q = c * n, x0 = (W - q) / 2, y0 = 430;
      x.fillStyle = "#1f2a30";
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) x.fillRect(x0 + k * c, y0 + r * c, c, c);
      const s = q * 0.24, px = (W - s) / 2, py = y0 + (q - s) / 2;
      x.fillStyle = "#fff"; x.beginPath(); x.roundRect(px - 12, py - 12, s + 24, s + 24, 18); x.fill();
      x.drawImage(logo, px, py, s, s);
      x.fillStyle = acento; x.font = "600 40px Sora, system-ui, sans-serif";
      x.fillText("Escanéame y recórrelo", W / 2, y0 + q + 80);
      x.fillStyle = "#26323a"; x.font = "700 44px Sora, system-ui, sans-serif";
      x.fillText(LINK.replace(/^https?:\/\//, ""), W / 2, y0 + q + 145);
      x.fillStyle = "#8a959b"; x.font = "600 24px Sora, system-ui, sans-serif";
      const pie = "POWERED BY VÓRTICE VR", ancho = x.measureText(pie).width;
      if (vvr) x.drawImage(vvr, W / 2 - ancho / 2 - 44, H - 70, 32, 32);
      x.fillText(pie, W / 2 + (vvr ? 20 : 0), H - 45);
    })();
  }
  $("rv-qrCopiar").onclick = async () => {
    try { await navigator.clipboard.writeText(LINK); } catch { const i = $("rv-qrLink"); i.select(); document.execCommand("copy"); }
    const b = $("rv-qrCopiar"); b.textContent = "¡Copiado!"; setTimeout(() => b.textContent = "Copiar", 1600);
  };
  $("rv-qrCompartir").onclick = async () => {
    try { if (navigator.share) return await navigator.share({ title: T.titulo, text: `Recorre en 360° ${T.titulo}`, url: LINK }); } catch { return; }
    open(`https://wa.me/?text=${encodeURIComponent(`Recorre en 360° ${T.titulo}: ${LINK}`)}`, "_blank", "noopener");
  };
  $("rv-qrBajar").onclick = async () => {
    await dibujarQR();
    qrLienzo.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `qr-recorrido-${slug}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, "image/png");
  };
  const avisoEl = $("rv-aviso");
  function avisar(t, ms = 1800) { avisoEl.innerHTML = t; avisoEl.classList.add("ver"); clearTimeout(avisar.t); avisar.t = setTimeout(() => avisoEl.classList.remove("ver"), ms); }

  // ---------- recorrido guiado ----------
  // Pasa solo por los lugares de tour.guia (o los primeros del menú), unos 8 s en cada uno, girando despacio.
  const PARADAS = (T.guia || LUGARES.slice(0, 7).map(l => l.n)).map(n => porNombre[n]).filter(Boolean);
  const SEG = T.guiaSeg || 8;
  const guia = {
    on: false, i: 0, t: 0, pausa: false,
    empezar() {
      cerrarHojas(); parar();
      this.on = true; this.i = -1; this.pausa = false;
      document.body.classList.add("rv-guiando"); document.body.classList.remove("rv-pausa");
      $("rv-pasos").innerHTML = PARADAS.map(() => "<i></i>").join("");
      $("rv-pasos").style.setProperty("--dur", SEG + "s");
      this.siguiente();
    },
    async siguiente() {
      this.i++;
      if (this.i >= PARADAS.length) { this.salir(); avisar("¡Fin del recorrido guiado!<br>Sigue explorando por tu cuenta", 2600); return; }
      const it = PARADAS[this.i];
      $("rv-gk").textContent = `Recorrido guiado · ${this.i + 1} de ${PARADAS.length}`;
      $("rv-gn").textContent = it.n;
      $("rv-pasos").querySelectorAll("i").forEach((el, k) => { el.className = k < this.i ? "hecho" : ""; });
      this.t = 0;
      await abrirLugar(it, { x: innerWidth / 2, y: innerHeight / 2 });
      if (!this.on) return;
      const el = $("rv-pasos").children[this.i]; void el.offsetWidth; el.className = "ahora";
    },
    tick(dt) {
      if (!this.on || this.pausa || moviendo) return;
      yaw += dt * 5;
      this.t += dt;
      if (this.t >= SEG) { this.t = 0; this.siguiente(); }
    },
    pausar(si) {
      if (!this.on || this.pausa === si) return;
      this.pausa = si; document.body.classList.toggle("rv-pausa", si);
      $("rv-gPausa").textContent = si ? "Seguir" : "Pausar";
    },
    salir() { if (!this.on) return; this.on = false; document.body.classList.remove("rv-guiando", "rv-pausa"); $("rv-gPausa").textContent = "Pausar"; ocioso = performance.now(); },
  };
  $("rv-bGuia").onclick = () => guia.empezar();
  $("rv-gPausa").onclick = () => guia.pausar(!guia.pausa);
  $("rv-gSalir").onclick = () => guia.salir();
  if (!PARADAS.length) $("rv-bGuia").hidden = true;

  // ---------- realidad virtual (visores) ----------
  const visor = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);
  if (navigator.xr && (visor || !movil)) navigator.xr.isSessionSupported("immersive-vr").then(s => { if (s) $("rv-fVr").hidden = false; }).catch(() => {});
  const rayos = [];
  for (let i = 0; i < 2; i++) {
    const c = renderer.xr.getController(i);
    const linea = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xd2b8ff, transparent: true, opacity: 0.6 }));
    linea.scale.z = 6; linea.visible = false; c.add(linea);
    c.addEventListener("connected", () => linea.visible = true);
    c.addEventListener("disconnected", () => linea.visible = false);
    c.addEventListener("select", () => { const p = apuntado(c); if (p) ir(p.userData.dest, { rumbo: p.userData.rumbo }); });
    rig.add(c); rayos.push(c);
  }
  const mtx = new THREE.Matrix4();
  function apuntado(c) {
    mtx.identity().extractRotation(c.matrixWorld);
    ray.ray.origin.setFromMatrixPosition(c.matrixWorld);
    ray.ray.direction.set(0, 0, -1).applyMatrix4(mtx);
    const hit = ray.intersectObjects(portales.children, true)[0];
    let o = hit?.object; while (o && !o.userData.dest) o = o.parent;
    return o || null;
  }
  $("rv-fVr").onclick = async () => {
    cerrarHojas();
    if (renderer.xr.isPresenting) return renderer.xr.getSession().end();
    try {
      const s = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor", "hand-tracking"] });
      renderer.xr.setReferenceSpaceType("local-floor");
      await renderer.xr.setSession(s);
      rig.position.y = -ALTO_OJOS; rig.rotation.y = -yaw * RAD;
      if (cuboActual) vestir(cuboActual, actual, 2).catch(() => {});
      s.addEventListener("end", () => { rig.position.y = 0; rig.rotation.y = 0; });
    } catch { avisar("No se pudo abrir la realidad virtual"); }
  };

  // ---------- ciclo ----------
  addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); ajustarLienzo(); });
  let antes = performance.now();
  renderer.setAnimationLoop(() => {
    const ahora = performance.now(), dt = Math.min(0.1, (ahora - antes) / 1000); antes = ahora;
    for (const f of enCuadro.splice(0)) f();
    if (!LIMPIO && !girando && !giro.on && !guia.on && !arrastre && !moviendo && entro && ahora - ocioso > 45000 && !renderer.xr.isPresenting) { girando = true; $("rv-fGiro").classList.add("on"); }
    if (girando) yaw += dt * 4;
    guia.tick(dt);
    if (renderer.xr.isPresenting) { let p = null; for (const c of rayos) p = p || apuntado(c); resaltar(p); }
    else aplicarVista();
    nadir?.girar();
    animarPortales(ahora / 1000, opPortales);
    renderer.render(scene, camera);
    dibujarChispas(ahora);
  });

  // ---------- entrada: el vórtice forma la marca del lugar ----------
  let entro = false;
  const entrada = $("rv-entrada"), btnEntrar = $("rv-entrar"), op = $("rv-op");
  op.onclick = e => { e.preventDefault(); op.classList.toggle("on"); };
  const yaEntro = sessionStorage.getItem("rv-entro-" + slug);
  const vortice = LIMPIO || yaEntro ? null : vorticeEntrada(entrada, LOGO);

  // primera escena: la del link compartido o la de inicio
  let ini = { ...T.inicio };
  const m = location.hash.slice(1).split(",");
  if (E[m[0]]) ini = { id: m[0], h: +m[1] || 0, v: +m[2] || 0 };
  yaw = ini.h + E[ini.id].n; pitch = ini.v; aplicarVista();
  await ir(ini.id, { h: ini.h, v: ini.v, corte: true });
  cargarNivel(ini.id, NIVEL_ALTO).catch(() => {});

  async function entrar() {
    if (entro) return;
    entro = true;
    sessionStorage.setItem("rv-entro-" + slug, "1");
    if (puedeGiro && op.classList.contains("on") && !op.hidden) await encenderGiro(true);
    entrada.classList.add("abre");
    setTimeout(() => { entrada.remove(); vortice?.parar(); }, 1400);
    ocioso = performance.now();
    setTimeout(() => avisar(giro.on ? "Mueve el celular para mirar alrededor<br>Toca los portales de luz para avanzar" : "Arrastra para mirar alrededor<br>Toca los portales de luz para avanzar", 3800), 900);
  }
  if (!vortice) { entrada.remove(); entro = true; if (!LIMPIO) setTimeout(() => avisar("Toca los portales de luz para avanzar", 2600), 400); }
  else {
    await vortice.listo;
    btnEntrar.disabled = false; btnEntrar.textContent = "Entrar";
    btnEntrar.onclick = entrar;
  }

  window.__rec = { ir, guia, giro, get actual() { return actual; }, set vista(v) { [yaw, pitch, fov] = v; }, get vista() { return [yaw, pitch, fov]; }, E, entrar };
}

// Partículas moradas, lilas y doradas que giran en un vórtice y se juntan en la forma del logo del lugar;
// luego aparece el logo y siguen girando alrededor. listo = cuando ya se formó (unos 2.6 s).
function vorticeEntrada(caja, logoSrc) {
  const cv = caja.querySelector("canvas"), x = cv.getContext("2d");
  const sello = caja.querySelector(".rv-sello");
  let W = 0, H = 0, k = 1;
  const ajustar = () => { k = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight; cv.width = W * k; cv.height = H * k; x.setTransform(k, 0, 0, k, 0, 0); };
  ajustar(); addEventListener("resize", ajustar);
  const COL = ["#8b3fd6", "#b98cff", "#d2b8ff", "#ffbe55", "#ffffff"];
  // el vórtice: tres brazos en espiral (como el de la portada de Vórtice VR) y polvo suelto alrededor
  const aire = Array.from({ length: innerWidth < 700 ? 700 : 1100 }, (_, i) => {
    const brazo = i % 4, suelto = brazo === 3, u = Math.pow(Math.random(), .8);
    const r = 30 + u * Math.max(W, H) * .78;
    return { a: suelto ? Math.random() * 7 : brazo * 2.094 + r * .011 + (Math.random() - .5) * (.35 + u * .5), r,
      v: .55 + Math.random() * .25, t: Math.random() < .08 ? 3.2 + Math.random() * 2.5 : .8 + Math.random() * 1.6,
      c: COL[Math.floor(Math.random() * (u < .25 ? 5 : 3))], f: Math.random() * 7, al: suelto ? .35 : .55 + (1 - u) * .35 };
  });
  let puntos = [];
  const t0 = performance.now();
  let vivo = true, formado = false, avisarListo;
  const listo = new Promise(ok => avisarListo = ok);
  // puntos del logo: los pixeles que no son blancos, con su color
  const img = new Image();
  img.onload = () => {
    const r = sello.getBoundingClientRect(), lado = Math.min(r.width, r.height) * .84;
    const n = 96, c = document.createElement("canvas"); c.width = c.height = n;
    const cx = c.getContext("2d"); cx.drawImage(img, 0, 0, n, n);
    const d = cx.getImageData(0, 0, n, n).data;
    for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
      const i = (yy * n + xx) * 4, lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
      if (d[i + 3] > 128 && lum < 225 && Math.random() < .75) {
        const a = Math.random() * 7, rr = 60 + Math.random() * Math.max(W, H) * .5;
        puntos.push({ tx: r.left + r.width / 2 + (xx / n - .5) * lado, ty: r.top + r.height / 2 + (yy / n - .5) * lado, a, rr, c: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`, dl: Math.random() * .5 });
      }
    }
  };
  img.src = logoSrc;
  function cuadro(ahora) {
    if (!vivo) return;
    const t = (ahora - t0) / 1000, cx = W / 2, cy = H * .46;
    x.clearRect(0, 0, W, H);
    x.globalCompositeOperation = "lighter";
    for (const p of aire) {
      const a = p.a + t * p.v * (120 / (p.r + 120)), rr = p.r * (1 + .03 * Math.sin(t + p.f));
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * .62;
      x.globalAlpha = p.al * (.7 + .3 * Math.sin(t * 2 + p.f));
      x.fillStyle = p.c;
      if (p.t > 3) { x.beginPath(); x.moveTo(px, py - p.t * 1.6); x.quadraticCurveTo(px, py, px + p.t * 1.6, py); x.quadraticCurveTo(px, py, px, py + p.t * 1.6); x.quadraticCurveTo(px, py, px - p.t * 1.6, py); x.quadraticCurveTo(px, py, px, py - p.t * 1.6); x.fill(); }
      else x.fillRect(px, py, p.t, p.t);
    }
    // el logo se forma: primero giran, luego se juntan
    const forma = Math.min(1, Math.max(0, (t - .9) / 1.5));
    const fuera = Math.min(1, Math.max(0, (t - 2.6) / .6));
    if (puntos.length && fuera < 1) {
      for (const p of puntos) {
        const kk = Math.min(1, Math.max(0, (forma - p.dl * .4) / .6)), e = kk * kk * (3 - 2 * kk);
        const a = p.a + t * 1.4 * (1 - e), rr = p.rr * (1 - e);
        const ox = cx + Math.cos(a) * rr, oy = cy + Math.sin(a) * rr * .62;
        x.globalAlpha = (.55 + .45 * e) * (1 - fuera);
        x.fillStyle = e > .6 ? p.c : "#d2b8ff";
        x.fillRect(ox + (p.tx - cx) * e, oy + (p.ty - cy) * e, 1.8, 1.8);
      }
    }
    if (!formado && (t > 2.6 || (t > 1 && !puntos.length && img.complete))) { formado = true; caja.classList.add("lista"); avisarListo(); }
    x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
  setTimeout(() => { if (!formado) { formado = true; caja.classList.add("lista"); avisarListo(); } }, 4500); // por si el logo no carga
  return { listo, parar() { vivo = false; removeEventListener("resize", ajustar); } };
}
