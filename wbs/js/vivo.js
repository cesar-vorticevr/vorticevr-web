// Transmisiones en vivo de las marcas (13 dic 2026, César: "¿qué pasa si todos quisieran transmitir al mismo tiempo cada uno en su
// local?... sí, constrúyela"). Cada local tiene su transmisión (Cloudflare Stream, se crea en el panel: pestaña «En vivo»). Aquí se
// pregunta al servidor cada 30 s quién está al aire y se marca la marca (m.vivo = { hls, titulo, desde }); las pantallas de su local
// la muestran (mundo.js: videoVivo). Cada visitante solo reproduce las que tiene cerca: las demás se pausan y dejan de bajar video.
const SERVIDOR = new URL("../../api/wellness/vivo", import.meta.url).href;
const CADA = 30e3;

export function crearVivo(MARCAS, { alEmpezar } = {}) {
  let ultima = 0;
  async function revisar() {
    if (document.hidden && ultima) return;
    ultima = Date.now();
    let vivo = {};
    try { const r = await fetch(SERVIDOR, { cache: "no-store" }); if (!r.ok) return; vivo = (await r.json()).vivo || {}; } catch { return; }
    for (const m of MARCAS) {
      const v = vivo[m.id], antes = m.vivo;
      if (v) { m.vivo = v; if (!antes && alEmpezar) alEmpezar(m); }
      else if (antes) delete m.vivo;
    }
  }
  revisar();
  setInterval(revisar, CADA);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - ultima > CADA) revisar(); });
  return { revisar, enVivo: () => MARCAS.filter((m) => m.vivo) };
}

// HLS: Safari lo reproduce solo; en los demás, hls.js (se baja la primera vez que hace falta)
let hlsJs = null;
const HLS_URL = "https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.mjs";
export function conectarHls(vd, url) {
  if (vd.canPlayType("application/vnd.apple.mpegurl")) { vd.src = url; return; }
  (hlsJs ||= import(HLS_URL).then((x) => x.default)).then((Hls) => {
    if (!Hls.isSupported() || vd.cerrado) return;
    const h = new Hls({ lowLatencyMode: true, maxBufferLength: 12, backBufferLength: 10 });
    h.loadSource(url); h.attachMedia(vd); vd.hls = h;
    // pausado (nadie lo ve) deja de bajar; al volver se va al momento en vivo
    vd.addEventListener("pause", () => h.stopLoad());
    vd.addEventListener("play", () => h.startLoad(-1));
    h.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) { if (d.type === Hls.ErrorTypes.MEDIA_ERROR) h.recoverMediaError(); else setTimeout(() => !vd.cerrado && h.startLoad(-1), 4000); } });
  }).catch(() => {});
}
export function cerrarHls(vd) { vd.cerrado = true; try { vd.hls?.destroy(); } catch {} vd.removeAttribute("src"); vd.load(); }

// La cámara de una marca por Cloudflare Realtime (panel → En vivo → Transmitir con mi cámara; js/rtc.js). Todas las cámaras que
// ves comparten una sola conexión; cada una se recibe mientras alguna pantalla de su local se ve (mundo.js la suelta al minuto).
let verConn = null;
const conexionVer = () => (verConn ||= import("./rtc.js").then((x) => x.conexion()).catch((e) => { verConn = null; throw e; }));
export function conectarRtc(vd, rtc) {
  conexionVer().then(async (c) => {
    if (vd.cerrado) return;
    const rec = await c.recibir(rtc.pistas.map((pista) => ({ sid: rtc.sid, pista })));
    if (vd.cerrado) { c.soltar(rec); return; }
    vd.rtc = { c, rec }; vd.srcObject = new MediaStream(rec.map((x) => x.track)); vd.play().catch(() => {});
  }).catch(() => { vd.fallo = true; });
}
export function cerrarVivo(vd) {
  if (vd.rtc) { vd.cerrado = true; vd.rtc.c.soltar(vd.rtc.rec); vd.srcObject = null; vd.rtc = null; return; }
  cerrarHls(vd);
}
