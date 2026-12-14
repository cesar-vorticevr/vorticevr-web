// Conferencias en vivo por YouTube o Facebook (14 dic 2026, César: "hago un meet que se conecta al canal de youtube y ese link lo
// pongo en el auditorio"). Cada evento de la agenda puede traer su enlace (panel → Contenido → Agenda) y su duración; mientras
// dura, la pantalla del Auditorio WBS y la del Escenario Wellness muestran ese video. YouTube no deja dibujar su video dentro de
// la escena 3D, así que el reproductor (un iframe) va encima de la pantalla, deformado para que calce en sus 4 esquinas, y solo
// mientras estás en la sala y la ves de frente. Al tocar la pantalla se abre en grande. No sale en el visor de VR.
import * as THREE from "three";

// el id del video o la dirección para incrustarlo; null si el enlace no sirve
export function incrustable(u) {
  let x; try { x = new URL(String(u || "").trim()); } catch { return null; }
  const h = x.hostname.replace(/^(www|m)\./, "");
  if (h === "youtu.be") return yt(x.pathname.slice(1));
  if (h === "youtube.com") {
    if (x.searchParams.get("v")) return yt(x.searchParams.get("v"));
    const m = x.pathname.match(/^\/(live|embed|shorts)\/([\w-]{6,})/);
    return m ? yt(m[2]) : null;
  }
  if (h === "facebook.com" || h === "fb.watch") return { tipo: "facebook", src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(x.href)}&show_text=false&autoplay=true&mute=true&width=1280` };
  return null;
}
function yt(id) {
  if (!/^[\w-]{6,20}$/.test(id || "")) return null;
  return { tipo: "youtube", id, src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&enablejsapi=1&rel=0&modestbranding=1&origin=${encodeURIComponent(location.origin)}` };
}

export function crearYoutube({ camara }) {
  const capa = document.createElement("div"); capa.className = "yt-capa"; capa.hidden = true;
  capa.innerHTML = '<div class="yt-marco"><iframe allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Transmisión en vivo"></iframe></div><button class="yt-cerrar" aria-label="Cerrar video">×</button>';
  document.body.appendChild(capa);
  const marco = capa.querySelector(".yt-marco"), ifr = capa.querySelector("iframe");
  const W = 1280, H = 720;
  let actual = null, grande = false, mudo = true, deseaSonido = false;

  function comando(func) {
    if (actual?.tipo !== "youtube" || !ifr.contentWindow) return;
    ifr.contentWindow.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
  }
  ifr.addEventListener("load", () => { mudo = true; setTimeout(sonido, 800); setTimeout(sonido, 2500); });
  function sonido() { const quiere = deseaSonido; if (quiere === !mudo) return; mudo = !quiere; comando(quiere ? "unMute" : "mute"); if (quiere) comando("playVideo"); }

  // de un rectángulo de W × H a 4 puntos de la pantalla (matrix3d de una homografía)
  function homografia(p) {
    const [x0, y0] = p[0], [x1, y1] = p[1], [x2, y2] = p[2], [x3, y3] = p[3];   // arriba-izq, arriba-der, abajo-izq, abajo-der
    const dx1 = x1 - x3, dx2 = x2 - x3, dy1 = y1 - y3, dy2 = y2 - y3, sx = x0 - x1 - x2 + x3, sy = y0 - y1 - y2 + y3;
    const den = dx1 * dy2 - dx2 * dy1; if (Math.abs(den) < 1e-9) return null;
    const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
    const a = x1 - x0 + g * x1, b = x2 - x0 + h * x2, d = y1 - y0 + g * y1, e = y2 - y0 + h * y2;
    // de (u, v) en [0,1] a la pantalla, escalado a W × H
    return `matrix3d(${a / W},${d / W},0,${g / W},${b / H},${e / H},0,${h / H},0,0,1,0,${x0},${y0},0,1)`;
  }
  const v = new THREE.Vector3(), esq = [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]], dir = new THREE.Vector3(), nor = new THREE.Vector3();

  function poner(info) {   // info: { src, tipo, titulo } o null
    const src = info?.src || "";
    if ((actual?.src || "") === src) return;
    actual = info || null;
    if (!actual) { ifr.removeAttribute("src"); capa.hidden = true; grande = false; capa.classList.remove("grande"); return; }
    ifr.src = actual.src;
  }

  // (14 dic 2026, César: la pantalla quedaba encima del personaje y se veía raro) el iframe va DETRÁS del mundo (z-index -1) y la
  // pantalla 3D se dibuja como un hueco transparente (alfa 0): lo que está delante de ella (tú, la gente, los cojines) la tapa
  // como en la vida real. El renderer tiene alpha y el pase de color conserva el alfa (luz.js).
  const HUECO = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending });
  let perforada = null;
  function perforar(mesh) {
    if (perforada === mesh) return;
    if (perforada) { perforada.material = perforada.userData.matYt; delete perforada.userData.matYt; }
    perforada = mesh || null;
    if (perforada) { perforada.userData.matYt = perforada.material; perforada.material = HUECO; }
  }
  // cada cuadro: mesh = la pantalla de la sala donde estás (o null), sonar = si debe oírse
  function cuadro(mesh, { sonar = false, vr = false } = {}) {
    deseaSonido = !!actual && sonar && (grande || !!mesh);
    if (!actual || vr || (!mesh && !grande)) { capa.hidden = true; perforar(null); if (actual) sonido(); return; }
    capa.hidden = false;
    if (grande) { perforar(null); marco.style.transform = ""; sonido(); return; }
    const w = mesh.geometry.parameters.width, h = mesh.geometry.parameters.height;
    mesh.getWorldDirection(nor); camara.getWorldDirection(dir);
    if (nor.dot(dir) > -0.15) { capa.hidden = true; perforar(null); return; }   // de lado o por detrás
    const r = innerWidth, a = innerHeight, pts = [];
    for (const [ex, ey] of esq) {
      v.set(ex * w, ey * h, 0); mesh.localToWorld(v); v.project(camara);
      if (v.z > 1 || v.z < -1) { capa.hidden = true; perforar(null); return; }
      pts.push([(v.x + 1) / 2 * r, (1 - v.y) / 2 * a]);
    }
    const m = homografia(pts); if (!m) { capa.hidden = true; perforar(null); return; }
    marco.style.transform = m; perforar(mesh); sonido();
  }
  function abrirGrande() { if (!actual) return false; grande = true; capa.classList.add("grande"); capa.hidden = false; marco.style.transform = ""; return true; }
  function cerrarGrande() { grande = false; capa.classList.remove("grande"); }
  capa.querySelector(".yt-cerrar").onclick = cerrarGrande;
  capa.addEventListener("click", (e) => { if (grande && e.target === capa) cerrarGrande(); });
  addEventListener("keydown", (e) => { if (grande && e.key === "Escape") cerrarGrande(); });

  return { poner, cuadro, abrirGrande, cerrarGrande, get activo() { return !!actual; }, get grande() { return grande; } };
}
