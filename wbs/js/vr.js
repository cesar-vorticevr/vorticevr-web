// Modo VR inmersivo (12 dic 2026, César: "hazlo inmersivo como si fuera yo el personaje").
// Eres tu personaje en primera persona: no ves tu cuerpo, solo tus manos (o los controles), y la cámara va a la altura de su cara
// (se calibra al entrar: da igual si juegas de pie o sentado; «Ajustar altura» en el menú lo repite).
//
// Con las manos (Quest, sin controles):
// - Caminar: mano izquierda con índice y medio estirados (anular y meñique doblados), apuntando a donde quieres ir. Avanzas
//   hacia donde apuntan los dedos. Para parar, cambia la forma de la mano.
// - Girar: con la mano derecha junta pulgar y medio (no el índice) y arrastra a un lado: giras sobre ti como si jalaras el mundo
//   (12 dic 2026, César; antes se giraba con la muñeca izquierda y se disparaba solo al caminar). El pellizco con el índice
//   sigue siendo para elegir o saltar.
// - Menú: voltea la palma izquierda hacia tu cara y junta pulgar e índice (pellizco).
// - Elegir: la mano derecha lanza un rayo; pellizca para tocar un botón del menú, una pantalla o un producto, o para saltar al
//   punto del suelo que señalas.
// Con controles: stick izquierdo camina, stick derecho gira de a 30°, gatillo elige o salta, botón X o Y abre el menú.
//
// El menú es un panel flotante (canvas) con Ir a, Marcas, la página de la marca en 2D (catálogo, producto, contacto y su agenda),
// la agenda del Summit, la pantalla que tocaste en grande, cómo moverte, ajustar altura y salir del VR.
import * as THREE from "three";
import { XRControllerModelFactory } from "three/addons/webxr/XRControllerModelFactory.js";
import { XRHandModelFactory } from "three/addons/webxr/XRHandModelFactory.js";
import { dibujarProducto } from "./mundo.js";

const GIRO = Math.PI / 6, ALCANCE = 30, OJOS = 1.62, ESCALA_VR = 0.75;
const PW = 1280, PH = 800, PANEL_W = 0.96, PANEL_H = PANEL_W * PH / PW;
const ORO = "#c9a25a", TINTA = "#2f2721", CREMA = "#fffaf1";

export function crearVR({ renderer, scene, camera, yo, mundo, choca, marcas, acciones, alEntrar, alSalir }) {
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local-floor");
  // la cámara va dentro de un soporte que se pone en tus pies; fuera de VR el soporte queda en el origen y no cambia nada
  const rig = new THREE.Group(); rig.name = "vr-rig"; scene.add(rig); rig.add(camera);
  const vr = { activo: false, soportado: false, rig };

  // ---------- manos y controles ----------
  const fabControl = new XRControllerModelFactory(), fabMano = new XRHandModelFactory();
  const matRayo = new THREE.LineBasicMaterial({ color: "#ffe2a0", transparent: true, opacity: 0.8 });
  const matAro = new THREE.MeshBasicMaterial({ color: "#e8c477", transparent: true, opacity: 0.9, depthWrite: false });
  const manos = [0, 1].map((i) => {
    const c = renderer.xr.getController(i), agarre = renderer.xr.getControllerGrip(i), mano = renderer.xr.getHand(i);
    agarre.add(fabControl.createControllerModel(agarre)); mano.add(fabMano.createHandModel(mano, "mesh"));
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    const rayo = new THREE.Line(geo, matRayo); rayo.scale.z = 4; rayo.visible = false; c.add(rayo);
    const aro = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 32), matAro); aro.rotation.x = -Math.PI / 2; aro.visible = false; scene.add(aro);
    const m = { c, agarre, mano, rayo, aro, fuente: null, punto: null, blanco: null, botones: [] };
    c.addEventListener("connected", (e) => { m.fuente = e.data; });
    c.addEventListener("disconnected", () => { m.fuente = null; rayo.visible = false; aro.visible = false; });
    c.addEventListener("select", () => elegir(m));
    rig.add(c, agarre, mano);
    return m;
  });
  const esMano = (m) => !!m.fuente?.hand;
  const lado = (m) => m.fuente?.handedness;
  // con las manos solo apunta la derecha (la izquierda camina y abre el menú); con controles, los dos
  const apunta = (m) => m.fuente && m.fuente.targetRayMode === "tracked-pointer" && (!esMano(m) || lado(m) === "right");

  // ---------- entrar y salir ----------
  let sesion = null;
  vr.revisar = async () => {
    try { vr.soportado = !!(navigator.xr && await navigator.xr.isSessionSupported("immersive-vr")); } catch { vr.soportado = false; }
    return vr.soportado;
  };
  vr.entrar = async () => {
    if (sesion || !navigator.xr) return;
    sesion = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor", "bounded-floor", "hand-tracking"] }).catch((e) => { sesion = null; throw e; });
    sesion.addEventListener("end", salio);
    try { renderer.xr.setFoveation(1); } catch {}
    // un poco menos de resolución que la nativa del visor: dibuja dos veces (un ojo cada una) y si no llega a 72 cuadros parpadea
    renderer.xr.setFramebufferScaleFactor(ESCALA_VR);
    await renderer.xr.setSession(sesion);
    try { sesion.updateTargetFrameRate?.(72).catch(() => {}); } catch {}   // 72 por segundo: el mínimo del Quest, el que más aguanta
    vr.activo = true; giro = yo.g.rotation.y + Math.PI; alto = null; tCalibra = 0.6; cabezaAntes = false; menu.cerrar();
    yo.g.visible = false;
    alEntrar?.();
  };
  vr.salir = () => sesion?.end();
  function salio() {
    sesion = null; vr.activo = false; menu.cerrar();
    rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.updateMatrixWorld(true);
    manos.forEach((m) => { m.aro.visible = false; m.punto = null; });
    yo.g.visible = true;
    alSalir?.();
  }

  // ---------- altura de la cara ----------
  // alto = cuánto se sube o baja el soporte para que tus ojos queden donde van los de tu personaje
  let alto = null, tCalibra = 0, tFuera = 0;
  const ojos = () => OJOS;
  vr.calibrar = () => { alto = ojos() - camera.position.y; tFuera = 0; };
  function revisarAltura(dt) {
    if (tCalibra > 0) { tCalibra -= dt; if (tCalibra <= 0 || alto === null) vr.calibrar(); return; }
    // si te paras o te sientas (más de 30 cm por 2 s), se vuelve a ajustar solo
    const d = camera.position.y + alto - ojos();
    tFuera = Math.abs(d) > 0.3 ? tFuera + dt : 0;
    if (tFuera > 2) vr.calibrar();
  }

  // ---------- giro y frente ----------
  let giro = 0, giroListo = true, cabezaAntes = false;
  const cab = new THREE.Vector3(), fr = new THREE.Vector3(), q = new THREE.Quaternion();
  function frente() {
    camera.getWorldQuaternion(q); fr.set(0, 0, -1).applyQuaternion(q); fr.y = 0;
    if (fr.lengthSq() < 1e-6) fr.set(-Math.sin(giro), 0, -Math.cos(giro));
    return fr.normalize();
  }
  // mirar hacia un rumbo (el del cuerpo del personaje: frente = (sin r, cos r)), p. ej. al llegar con «Ir a»
  vr.mirarHacia = (r) => {
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), hy = Math.atan2(-f.x, -f.z);
    giro = r + Math.PI - hy;
  };
  const girar = (signo) => { giro -= signo * GIRO; };

  // ---------- gestos de la mano ----------
  const pJ = (m, n) => { const j = m.mano.joints?.[n]; return j && j.visible ? j.getWorldPosition(new THREE.Vector3()) : null; };
  function leerMano(m) {
    if (!esMano(m) || !m.mano.joints?.wrist?.visible) return null;
    const w = pJ(m, "wrist"); if (!w) return null;
    const dedo = (f) => {
      const tip = pJ(m, `${f}-finger-tip`), prox = pJ(m, `${f}-finger-phalanx-proximal`);
      if (!tip || !prox) return { ext: false, dob: false };
      const r = tip.distanceTo(w) / Math.max(0.01, prox.distanceTo(w));
      return { ext: r > 1.55, dob: r < 1.3, tip, prox };
    };
    const ind = dedo("index"), med = dedo("middle"), anu = dedo("ring"), men = dedo("pinky");
    const pulgar = pJ(m, "thumb-tip");
    const pellizco = !!(pulgar && ind.tip && pulgar.distanceTo(ind.tip) < 0.022);
    // normal de la palma (sale de la palma): en la derecha cruz(índice, meñique), en la izquierda al revés
    let palma = null;
    if (ind.prox && men.prox) {
      const a = ind.prox.clone().sub(w), b = men.prox.clone().sub(w);
      palma = (lado(m) === "left" ? b.cross(a) : a.cross(b)).normalize();
    }
    const camina = ind.ext && med.ext && anu.dob && men.dob;
    let eje = null;
    // hacia dónde apunta la mano: de la muñeca a los nudillos (estable) mezclado con la dirección de los dedos
    if (ind.tip && med.tip) {
      const nudillos = ind.prox.clone().add(med.prox).multiplyScalar(0.5).sub(w).normalize();
      const dedos = ind.tip.clone().add(med.tip).sub(ind.prox).sub(med.prox).normalize();
      eje = nudillos.add(dedos).normalize();
    }
    return { w, pellizco, palma, camina, eje };
  }
  // estado del gesto de caminar (con un poco de retraso para que no parpadee)
  const paso = { t: 0, activo: false, dx: 0, dz: 0, va: false };
  // arrastre para girar: pellizco pulgar-medio de la mano derecha; el ángulo de la mano alrededor de tu cabeza (en el espacio
  // del soporte, que no cambia al girar) mueve el giro como si agarraras el mundo
  const arrastre = { activo: false, a0: 0, giro0: 0, tFin: 0 };
  const hl = new THREE.Vector3();
  function arrastrarGiro(dt) {
    arrastre.tFin = Math.max(0, arrastre.tFin - dt);
    const m = manos.find((x) => esMano(x) && lado(x) === "right");
    const pul = m && !menu.abierto && m.mano.joints?.wrist?.visible ? pJ(m, "thumb-tip") : null;
    const med = pul && pJ(m, "middle-finger-tip"), ind = pul && pJ(m, "index-finger-tip");
    const dMed = med ? pul.distanceTo(med) : 1, dInd = ind ? pul.distanceTo(ind) : 1;
    const junto = arrastre.activo ? dMed < 0.04 : dMed < 0.022 && dInd > 0.035;
    if (!junto) { if (arrastre.activo) { arrastre.activo = false; arrastre.tFin = 0.35; } return; }
    rig.worldToLocal(hl.copy(med).add(pul).multiplyScalar(0.5));
    const a = Math.atan2(hl.x - camera.position.x, hl.z - camera.position.z);
    if (!arrastre.activo) { arrastre.activo = true; arrastre.a0 = a; arrastre.giro0 = giro; return; }
    let da = a - arrastre.a0; da = Math.atan2(Math.sin(da), Math.cos(da));
    giro = arrastre.giro0 - da;   // la mano se queda "pegada" al mundo: si la llevas a la derecha, el mundo va con ella
  }
  vr.arrastrando = () => arrastre.activo;
  let pellizcoAntes = false;
  function gestos(dt) {
    let dir = null;
    for (const m of manos) {
      if (!esMano(m) || lado(m) !== "left") continue;
      const h = leerMano(m);
      if (!h) { paso.activo = false; paso.t = 0; continue; }
      // menú: palma izquierda hacia tu cara + pellizco
      camera.getWorldPosition(cab);
      const haciaCara = h.palma && h.palma.dot(cab.clone().sub(h.w).normalize()) > 0.6;
      if (h.pellizco && !pellizcoAntes && haciaCara) menu.alternar();
      pellizcoAntes = h.pellizco;
      if (menu.abierto) { paso.activo = false; continue; }
      // caminar: índice y medio estirados
      paso.t = h.camina ? Math.min(0.2, paso.t + dt) : Math.max(0, paso.t - dt);
      if (!paso.activo && paso.t >= 0.15) { paso.activo = true; paso.va = false; }
      if (paso.activo && paso.t <= 0.05) paso.activo = false;
      if (!paso.activo || !h.eje) continue;
      // (12 dic 2026, César: avanzaba raro) ya no se gira con la muñeca (se disparaba sola al caminar): para girar,
      // pulgar y medio de la mano derecha. La dirección se suaviza para que no tiemble con la mano.
      const fx = h.eje.x, fz = h.eje.z, l = Math.hypot(fx, fz);
      if (l < (paso.va ? 0.25 : 0.4)) { paso.va = false; continue; }   // apuntando muy arriba o abajo: no avanza
      const k = paso.va ? 1 - Math.exp(-dt / 0.18) : 1;
      paso.dx += (fx / l - paso.dx) * k; paso.dz += (fz / l - paso.dz) * k; paso.va = true;
      const n = Math.hypot(paso.dx, paso.dz) || 1;
      dir = { x: paso.dx / n, z: paso.dz / n, correr: false };
    }
    return dir;
  }

  // ---------- controles ----------
  let botonMenuAntes = false;
  function controles() {
    let dir = null, menuBtn = false;
    for (const m of manos) {
      const gp = m.fuente?.gamepad; if (!gp || esMano(m)) continue;
      const ax = gp.axes, e = ax.length >= 4 ? { x: ax[2], y: ax[3] } : { x: ax[0] || 0, y: ax[1] || 0 };
      if (lado(m) === "left" && (gp.buttons[4]?.pressed || gp.buttons[5]?.pressed)) menuBtn = true;
      if (menu.abierto) continue;
      if (lado(m) === "right") {
        if (Math.abs(e.x) > 0.7 && giroListo) { giroListo = false; girar(Math.sign(e.x)); }
        if (Math.abs(e.x) < 0.3) giroListo = true;
      } else {
        const fuerza = Math.hypot(e.x, e.y); if (fuerza < 0.18) continue;
        const f = frente(), dx = -f.z, dz = f.x, k = Math.min(1, fuerza) / fuerza;
        dir = { x: (f.x * -e.y + dx * e.x) * k, z: (f.z * -e.y + dz * e.x) * k, correr: fuerza > 0.92 };
      }
    }
    if (menuBtn && !botonMenuAntes) menu.alternar();
    botonMenuAntes = menuBtn;
    return dir;
  }

  // ---------- cada cuadro ----------
  // 1) lo que caminas en tu cuarto lo camina tu personaje; 2) gestos o sticks. Devuelve la dirección para yo.update
  vr.direccion = (dt = 1 / 60) => {
    if (!vr.activo) return null;
    const p = yo.g.position;
    camera.getWorldPosition(cab);
    if (cabezaAntes && !yo.llevado && !yo.vuelo && !yo.camino.length) {
      const mx = cab.x - p.x, mz = cab.z - p.z, d = Math.hypot(mx, mz);
      if (d > 0.01 && d < 1.2 && !choca(p.x + mx, p.z + mz, mundo.solidos, p.y)) { p.x += mx; p.z += mz; p.y = mundo.altura(p.x, p.z, p.y); }
    }
    cabezaAntes = true;
    arrastrarGiro(dt);
    const g = gestos(dt), c = controles();
    return menu.abierto ? null : c || g;
  };

  vr.colocar = (dt) => {
    if (!vr.activo) return;
    revisarAltura(dt);
    const p = yo.g.position;
    // tu personaje mira hacia donde ves (así, al salir del VR, la cámara queda detrás de ti)
    const f = frente(); if (!yo.andando) yo.g.rotation.y = Math.atan2(f.x, f.z);
    rig.rotation.set(0, giro, 0);
    const lx = camera.position.x, lz = camera.position.z, s = Math.sin(giro), c = Math.cos(giro);
    rig.position.set(p.x - (lx * c + lz * s), p.y + (alto ?? 0), p.z - (-lx * s + lz * c));
    rig.updateMatrixWorld(true);
    yo.g.visible = false;
    apuntar();
    menu.update(dt);
  };

  // ---------- el rayo: menú, cosas del mundo o el suelo ----------
  const rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt = new THREE.Vector3();
  function apuntar() {
    for (const m of manos) {
      m.punto = null; m.blanco = null; m.aro.visible = false;
      m.rayo.visible = apunta(m);
      if (!m.rayo.visible) continue;
      m.c.getWorldPosition(o); m.c.getWorldQuaternion(q); d.set(0, 0, -1).applyQuaternion(q);
      rc.set(o, d); rc.far = 200;
      // 1) el menú
      if (menu.abierto) {
        const h = rc.intersectObject(menu.malla, false)[0];
        if (h) { m.rayo.scale.z = h.distance; m.blanco = { menu: h.uv }; menu.cursor(h.point); continue; }
        m.rayo.scale.z = 2; continue;
      }
      // 2) algo que se toca (pantallas, productos, agenda)
      const hit = rc.intersectObjects(mundo.clic, false)[0], muro = rc.intersectObjects(mundo.muros, false)[0];
      if (hit && hit.distance < 25 && (!muro || hit.distance <= muro.distance + 0.05)) { m.rayo.scale.z = hit.distance; m.blanco = { hit }; continue; }
      // 3) el suelo
      if (d.y > -0.03) { m.rayo.scale.z = 4; continue; }
      plano.constant = -yo.g.position.y;
      if (!rc.ray.intersectPlane(plano, pt)) continue;
      plano.constant = -mundo.altura(pt.x, pt.z); rc.ray.intersectPlane(plano, pt);
      const lejos = pt.distanceTo(o);
      if (lejos > ALCANCE || (muro && muro.distance < lejos) || choca(pt.x, pt.z, mundo.solidos)) { m.rayo.scale.z = Math.min(lejos, muro?.distance ?? 4, ALCANCE); continue; }
      m.rayo.scale.z = lejos;
      const y = mundo.altura(pt.x, pt.z);
      m.aro.position.set(pt.x, y + 0.05, pt.z); m.aro.visible = true;
      m.punto = { x: pt.x, z: pt.z, y };
    }
  }
  function elegir(m) {
    if (!vr.activo || !apunta(m)) return;
    if (esMano(m) && (arrastre.activo || arrastre.tFin > 0)) return;   // al soltar el arrastre el índice a veces roza el pulgar
    if (m.blanco?.menu) return menu.clic(m.blanco.menu);
    if (m.blanco?.hit) return tocarCosa(m.blanco.hit);
    if (m.punto && !yo.llevado && !yo.vuelo) { yo.parar(); yo.expresion = null; yo.g.position.set(m.punto.x, m.punto.y, m.punto.z); cabezaAntes = false; }
  }
  function tocarCosa(hit) {
    const u = hit.object.userData, L = u.L, mk = L?.m || L?.gran?.m;
    if (u.tipo === "producto") { const p = L.m.productos[u.cual[Math.floor(hit.faceIndex / 2)]]; acciones.clic?.("producto", L.m.id); return menu.abrir("producto", { m: L.m, p }); }
    if (u.tipo === "galeria") return menu.abrir("marca", { m: L.m });
    if (u.tipo === "pantalla") { acciones.pantalla?.(u.pt); return menu.abrir("pantalla", { cv: u.pt.cv, m: marcas.includes(mk) ? mk : null }); }
    if (u.tipo === "agenda") return menu.abrir("agenda", { pag: 0 });
    if (u.tipo === "evento") return menu.abrir("pantalla", { cv: u.cv, m: null });
  }

  // ---------- el menú: panel flotante dibujado en canvas ----------
  const menu = crearMenu();
  function crearMenu() {
    const cv = document.createElement("canvas"); cv.width = PW; cv.height = PH;
    const g = cv.getContext("2d"), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const malla = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_W, PANEL_H), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true }));
    malla.visible = false; malla.renderOrder = 10; rig.add(malla);
    const punto = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), new THREE.MeshBasicMaterial({ color: "#c9a25a", toneMapped: false }));
    punto.visible = false; scene.add(punto);
    const M = { malla, abierto: false, vista: "inicio", datos: {}, historia: [], botones: [], sobre: null, tVivo: 0 };

    const fuente = (px, fam = "Jost", peso = 500, est = "") => `${est} ${peso} ${px}px ${fam}`;
    const corto = (t, w) => { if (g.measureText(t).width <= w) return t; while (t.length > 1 && g.measureText(t + "…").width > w) t = t.slice(0, -1); return t + "…"; };
    function parrafo(t, x, y, w, alto) { const pal = String(t).split(" "); let l = ""; for (const p of pal) { const n = l ? l + " " + p : p; if (g.measureText(n).width > w && l) { g.fillText(l, x, y); y += alto; l = p; } else l = n; } if (l) g.fillText(l, x, y); return y + alto; }
    function boton(x, y, w, h, texto, accion, { oro = false, sub = "", color = null, chico = false, apagado = false } = {}) {
      const sobre = M.sobre && M.sobre.x === x && M.sobre.y === y;
      g.save(); if (apagado) g.globalAlpha = 0.45;
      g.fillStyle = color || (oro ? "#d9b86a" : sobre ? "#f6ead2" : "#fbf5ea");
      g.strokeStyle = ORO; g.lineWidth = sobre ? 4 : 2;
      g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill(); g.stroke();
      g.fillStyle = color ? "#fff" : TINTA; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = fuente(chico ? 26 : 32, "Cinzel", 600);
      g.fillText(corto(texto, w - 30), x + w / 2, y + h / 2 - (sub ? 13 : 0));
      if (sub) { g.font = fuente(22, "Cormorant Garamond", 500, "italic"); g.fillStyle = color ? "#fff" : "#6b5a48"; g.fillText(corto(sub, w - 30), x + w / 2, y + h / 2 + 20); }
      g.restore();
      M.botones.push({ x, y, w, h, accion });
    }
    function marco(titulo, sub) {
      const f = g.createLinearGradient(0, 0, 0, PH); f.addColorStop(0, CREMA); f.addColorStop(1, "#f1e3c8");
      g.clearRect(0, 0, PW, PH); g.fillStyle = f; g.beginPath(); g.roundRect(0, 0, PW, PH, 36); g.fill();
      g.strokeStyle = ORO; g.lineWidth = 5; g.beginPath(); g.roundRect(10, 10, PW - 20, PH - 20, 30); g.stroke();
      g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = TINTA;
      g.font = fuente(46, "Cinzel", 600); g.fillText(corto(titulo, PW - 320), 50, 84);
      if (sub) { g.font = fuente(28, "Cormorant Garamond", 500, "italic"); g.fillStyle = "#6b5a48"; g.fillText(corto(sub, PW - 320), 52, 122); }
      g.fillStyle = ORO; g.fillRect(50, 140, PW - 100, 2);
      boton(PW - 110, 36, 70, 70, "×", () => M.cerrar());
      if (M.historia.length) boton(PW - 290, 36, 160, 70, "Volver", () => { const v = M.historia.pop(); M.vista = v.vista; M.datos = v.datos; pintar(); }, { chico: true });
    }
    const ir = (vista, datos = {}) => { M.historia.push({ vista: M.vista, datos: M.datos }); M.vista = vista; M.datos = datos; pintar(); };
    const paginas = (n, por) => Math.max(1, Math.ceil(n / por));
    function paginador(pag, total, cambiar) {
      if (total <= 1) return;
      g.fillStyle = TINTA; g.textAlign = "center"; g.textBaseline = "middle"; g.font = fuente(28, "Jost", 500);
      g.fillText(`${pag + 1} de ${total}`, PW / 2, PH - 62);
      if (pag > 0) boton(PW / 2 - 260, PH - 100, 150, 76, "‹", () => cambiar(pag - 1));
      if (pag < total - 1) boton(PW / 2 + 110, PH - 100, 150, 76, "›", () => cambiar(pag + 1));
    }

    const VISTAS = {
      inicio() {
        marco("Wellness Business Summit", "Menú · Powered by Vórtice VR");
        const m = acciones.marcaAqui?.();
        const lista = [
          ["Ir a un lugar", "Llegada, galerías, árbol, auditorio…", () => ir("lugares", { pag: 0 })],
          ["Marcas", "Ve a la puerta de cualquier local", () => ir("marcas", { pag: 0 })],
          m ? [`Página de ${m.nombre}`, "Catálogo, contacto y agenda en 2D", () => ir("marca", { m, pag: 0 })] : ["Página de la marca", "Entra a un local para verla", null],
          ["Agenda del Summit", "Lo que está en vivo y lo que sigue", () => ir("agenda", { pag: 0 })],
          ["Cómo moverte", "Gestos de las manos y controles", () => ir("ayuda")],
          ["Ajustar altura", "Tus ojos a la altura de tu personaje", () => { vr.calibrar(); M.aviso = "Altura ajustada"; pintar(); }],
          ["Cerrar menú", "", () => M.cerrar()],
          ["Salir del VR", "Regresa a la pantalla", () => vr.salir()],
        ];
        lista.forEach(([t, s, a], i) => boton(70 + (i % 2) * 580, 178 + Math.floor(i / 2) * 140, 560, 118, t, a || (() => {}), { sub: s, apagado: !a }));
        if (M.aviso) { g.fillStyle = "#6f9a5c"; g.font = fuente(28, "Jost", 600); g.textAlign = "center"; g.fillText(M.aviso, PW / 2, PH - 30); M.aviso = ""; }
      },
      lugares() {
        marco("¿A dónde quieres ir?", "Te llevamos en un instante");
        const D = mundo.destinos, por = 10, pag = M.datos.pag || 0;
        D.slice(pag * por, pag * por + por).forEach((dd, i) => {
          const [t, s] = dd.nombre.split(" · ");
          boton(70 + (i % 2) * 580, 168 + Math.floor(i / 2) * 104, 560, 92, t, () => { M.cerrar(); acciones.irA(dd); }, { sub: s || "", chico: true });
        });
        paginador(pag, paginas(D.length, por), (p) => { M.datos.pag = p; pintar(); });
      },
      marcas() {
        marco("Marcas", "Te dejamos en la puerta de su local");
        const lista = marcas.filter((m) => acciones.puertaDe?.(m) && !m.libre), por = 10, pag = M.datos.pag || 0;
        lista.slice(pag * por, pag * por + por).forEach((m, i) => {
          boton(70 + (i % 2) * 580, 168 + Math.floor(i / 2) * 104, 560, 92, m.nombre, () => { M.cerrar(); acciones.irA(acciones.puertaDe(m)); }, { sub: m.giro, chico: true });
        });
        paginador(pag, paginas(lista.length, por), (p) => { M.datos.pag = p; pintar(); });
      },
      marca() {
        const m = M.datos.m; marco(m.nombre, `${m.giro} · ${m.lema}`);
        const pes = [["Catálogo", "catalogo"], ["Contacto", "contacto"], ["Su agenda", "agendaMarca"], ["Ir a su local", null]];
        pes.forEach(([t, v], i) => boton(70 + i * 290, 158, 270, 66, t, v ? () => { M.datos.sec = v; M.datos.pag = 0; pintar(); } : () => { const d = acciones.puertaDe?.(m); if (d) { M.cerrar(); acciones.irA(d); } }, { chico: true, color: (M.datos.sec || "catalogo") === v ? m.color : null }));
        const sec = M.datos.sec || "catalogo";
        if (sec === "catalogo") {
          const P = m.productos, por = 10, pag = M.datos.pag || 0, s = 196;
          P.slice(pag * por, pag * por + por).forEach((p, i) => {
            const x = 80 + (i % 5) * 228, y = 246 + Math.floor(i / 5) * 222;
            dibujarProducto(g, p, m, x, y, s);
            M.botones.push({ x, y, w: s, h: s, accion: () => { acciones.clic?.("producto", m.id); ir("producto", { m, p }); } });
          });
          paginador(pag, paginas(P.length, por), (p) => { M.datos.pag = p; pintar(); });
        } else if (sec === "contacto") {
          const c = m.contacto || {}; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = TINTA;
          [["Correo", c.correo], ["WhatsApp", c.whatsapp], ["Sitio", c.web], ["Instagram", c.instagram]].forEach(([k, v], i) => {
            g.font = fuente(30, "Cinzel", 600); g.fillText(k, 90, 310 + i * 90); g.font = fuente(34, "Jost", 500); g.fillText(v || "—", 360, 310 + i * 90);
          });
          g.font = fuente(26, "Cormorant Garamond", 500, "italic"); g.fillStyle = "#6b5a48"; g.fillText("Datos de ejemplo. Para escribirle, sal del VR y usa «Escribir a la marca».", 90, 680);
        } else if (sec === "agendaMarca") {
          g.textAlign = "left"; g.textBaseline = "alphabetic";
          (m.agenda || []).forEach((e, i) => {
            const y = 300 + i * 120; g.fillStyle = m.color; g.beginPath(); g.roundRect(80, y - 50, PW - 160, 100, 16); g.globalAlpha = 0.14; g.fill(); g.globalAlpha = 1;
            g.fillStyle = TINTA; g.font = fuente(32, "Cinzel", 600); g.fillText(corto(e.titulo, PW - 260), 110, y - 6);
            g.font = fuente(26, "Jost", 500); g.fillStyle = "#6b5a48"; g.fillText(`Día ${e.dia} · ${String(Math.floor(e.h)).padStart(2, "0")}:${e.h % 1 ? "30" : "00"} h (México) · ${e.lugar}`, 110, y + 32);
          });
        }
      },
      producto() {
        const { m, p } = M.datos; marco(p.nombre, m.nombre);
        dibujarProducto(g, p, m, 80, 180, 420);
        g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = TINTA;
        g.font = fuente(44, "Cinzel", 600); g.fillText(p.precio || "", 560, 240);
        g.font = fuente(30, "Jost", 400); parrafo(p.desc || "", 560, 300, 640, 42);
        boton(560, 580, 600, 96, "Solicitar información", () => { M.aviso = acciones.solicitar?.(m, p) ? "Listo: la marca recibirá tu tarjeta" : "Primero llena tu tarjeta (fuera del VR, en tu personaje → Mis datos)"; pintar(); }, { color: m.color });
        if (M.aviso) { g.fillStyle = "#6f9a5c"; g.font = fuente(26, "Jost", 600); g.textAlign = "left"; g.fillText(M.aviso, 560, 712); M.aviso = ""; }
      },
      agenda() {
        marco("Agenda del Summit", "Hora de México");
        const tmp = M.tmp ||= Object.assign(document.createElement("canvas"), { width: 1024, height: 576 });
        const total = acciones.pintarAgenda?.(tmp.getContext("2d"), 1024, 576, M.datos.pag || 0) || 1;
        g.drawImage(tmp, 128, 160, 1024, 520);
        paginador(M.datos.pag || 0, total, (p) => { M.datos.pag = p; pintar(); });
      },
      pantalla() {
        const { m } = M.datos; marco(m ? m.nombre : "En vivo", m ? "Pantalla" : "Evento del Summit");
        g.fillStyle = "#000"; g.fillRect(100, 160, 1080, 608 - 10);
        if (m) boton(PW - 470, 36, 170, 70, "Su página", () => ir("marca", { m, pag: 0 }), { chico: true });
      },
      ayuda() {
        marco("Cómo moverte", "Con las manos o con los controles");
        g.textAlign = "left"; g.textBaseline = "alphabetic";
        const L = [
          ["Caminar", "Mano izquierda: estira índice y medio (dobla los otros) y apunta a donde quieres ir. Cambia la forma de la mano para parar."],
          ["Girar", "Mano derecha: junta pulgar y medio y arrastra a un lado, como si jalaras el mundo."],
          ["Menú", "Voltea la palma izquierda hacia tu cara y junta pulgar e índice."],
          ["Elegir y saltar", "Apunta con la mano derecha y pellizca: botones, pantallas, productos o un punto del suelo."],
          ["Con controles", "Stick izquierdo camina, derecho gira, gatillo elige o salta, X o Y abre el menú."],
        ];
        let y = 200;
        for (const [t, s] of L) { g.fillStyle = TINTA; g.font = fuente(32, "Cinzel", 600); g.fillText(t, 80, y); g.font = fuente(28, "Jost", 400); g.fillStyle = "#4b3f35"; y = parrafo(s, 380, y, 820, 38) + 22; }
      },
    };
    function pintar() { M.botones = []; (VISTAS[M.vista] || VISTAS.inicio)(); tex.needsUpdate = true; }
    M.pintar = pintar;
    M.abrir = (vista = "inicio", datos = {}) => {
      M.historia = M.abierto && vista !== "inicio" ? [{ vista: "inicio", datos: {} }] : (vista === "inicio" ? [] : [{ vista: "inicio", datos: {} }]);
      M.vista = vista; M.datos = datos; M.abierto = true; M.sobre = null;
      // delante de ti, un poco abajo de los ojos, mirándote (en el soporte: se mueve contigo)
      const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); f.y = 0; if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize();
      malla.position.copy(camera.position).addScaledVector(f, 0.75); malla.position.y -= 0.12;
      malla.rotation.set(0, Math.atan2(-f.x, -f.z), 0);
      malla.visible = true; pintar();
    };
    M.cerrar = () => { M.abierto = false; malla.visible = false; punto.visible = false; M.datos = {}; };
    M.alternar = () => (M.abierto ? M.cerrar() : M.abrir("inicio"));
    const aPx = (uv) => ({ x: uv.x * PW, y: (1 - uv.y) * PH });
    const dentro = (b, p) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
    M.cursor = (punto3) => { punto.position.copy(punto3); punto.visible = true; };
    M.clic = (uv) => { const p = aPx(uv), b = M.botones.find((b) => dentro(b, p)); if (b) b.accion(); };
    M.update = (dt) => {
      if (!M.abierto) return;
      // resaltar el botón señalado
      let sobre = null, alguno = false;
      for (const m of manos) if (m.blanco?.menu) { alguno = true; const p = aPx(m.blanco.menu); sobre = M.botones.find((b) => dentro(b, p)) || sobre; }
      if (!alguno) punto.visible = false;
      if ((sobre?.x ?? -1) !== (M.sobre?.x ?? -1) || (sobre?.y ?? -1) !== (M.sobre?.y ?? -1)) { M.sobre = sobre; pintar(); }
      // la pantalla en vivo
      if (M.vista === "pantalla" && M.datos.cv && (M.tVivo -= dt) <= 0) {
        M.tVivo = 1 / 15; g.drawImage(M.datos.cv, 100, 160, 1080, 598); tex.needsUpdate = true;
      }
    };
    return M;
  }
  vr.menu = menu;

  vr.revisar();
  return vr;
}
