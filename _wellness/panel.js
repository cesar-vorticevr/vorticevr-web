// Panel de administración del Wellness Business Summit (/wbs/panel/; 13 dic 2026, César: "quiero poder tener toda la administración
// de las marcas... dar acceso de administración a otros (solo no me pueden eliminar a mí), todos los cambios están registrados").
//
// Quién es quién:
// - Dueño: los correos de ADMIN_EMAILS (César). Nadie lo puede quitar.
// - Admin del Summit (wc_admins, por correo): todo lo del dueño menos quitarlo; agrega o quita otros admins, asigna espacios a
//   las marcas, edita cualquier espacio, ve todos los informes y la bitácora.
//   (15 dic 2026, César: "debo de poder dar permisos especiales a ciertos usuarios... como a la parte de la programación de los
//   videos o alguien que pueda asignar marcas y espacios") wc_admins.permisos: vacío = todo; si no, una lista de PERMISOS:
//   «programacion» (Auditorio y Escenario: videos y comerciales), «espacios» (solicitudes, asignar y liberar espacios, editar
//   cualquier local y su equipo) e «informes» (informes del Summit, usuarios registrados y bitácora). Solo los de «todo» manejan a
//   los admins.
// - Equipo de un espacio (wc_equipo, por correo): «admin» edita, agrega gente a su equipo, ve los informes y los contactos de su
//   espacio; «editor» solo edita el contenido. Se invita por correo: si aún no tiene cuenta de Vórtice VR, el acceso le llega al
//   registrarse con ese correo.
// Un espacio es un lugar de la isla con el id de su marca de ejemplo (WEED/wbs/js/datos.js); su contenido (wc_espacios.data) se
// publica al instante y reemplaza, campo por campo, lo de ejemplo. Todo cambio queda en wc_bitacora con lo de antes y lo de
// después (se puede regresar a una versión anterior).
// Métricas (wc_ev): las manda la isla (js/metricas.js) en lotes. Contactos (wc_contactos): a qué marcas les llegó la tarjeta de
// cada cuenta; la marca solo los ve mientras el visitante tenga el permiso prendido (wc_tarjetas.permiso).
// Archivos de las marcas en R2: wbs/<espacio>/<nombre>, servidos en /api/wellness/archivo/<espacio>/<nombre> (con Range).
import { rtcListo } from "./rtc.js";
import { BUZONES } from "./buzon.js";

const ESPACIOS = new Set([...BUZONES].filter((b) => b !== "summit"));
const MB = 1024 * 1024, MAX_IMG = 8 * MB, MAX_VID = 95 * MB;
const DIA = 86400e3, MX = 6 * 3600e3;
const diaMx = (t) => new Date(t - MX).toISOString().slice(0, 10);
const correo = (s) => String(s || "").trim().toLowerCase();
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PERMISOS = ["programacion", "espacios", "informes"];
// null = todo; si no, la lista de permisos especiales
const leerPermisos = (v) => { if (!v) return null; try { const l = JSON.parse(v); return Array.isArray(l) && l.length ? PERMISOS.filter((p) => l.includes(p)) : null; } catch { return null; } };

let listo = false;
async function migrar(env) {
  if (listo) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_admins (email TEXT PRIMARY KEY, por TEXT, at INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_equipo (espacio TEXT NOT NULL, email TEXT NOT NULL, rol TEXT NOT NULL, por TEXT, at INTEGER, PRIMARY KEY (espacio, email))"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_equipo_email ON wc_equipo (email)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_espacios (espacio TEXT PRIMARY KEY, data TEXT NOT NULL, activo INTEGER DEFAULT 1, at INTEGER, por TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_bitacora (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, user_id INTEGER, email TEXT, espacio TEXT, accion TEXT, detalle TEXT)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_bitacora_esp ON wc_bitacora (espacio, id)"),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS wc_ev (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, dia TEXT, v TEXT, uid TEXT, user_id INTEGER, tz TEXT, idioma TEXT,
      tipo TEXT, lugar TEXT, marca TEXT, clic TEXT, p TEXT, ms INTEGER)`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_ev_marca ON wc_ev (marca, at)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_ev_at ON wc_ev (at)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_ev_user ON wc_ev (user_id, marca)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_marcas (id TEXT PRIMARY KEY, nombre TEXT NOT NULL, giro TEXT, categoria TEXT, data TEXT, por TEXT, at INTEGER, actualizado INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_miembros (marca TEXT NOT NULL, email TEXT NOT NULL, rol TEXT NOT NULL, por TEXT, at INTEGER, PRIMARY KEY (marca, email))"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_miembros_email ON wc_miembros (email)"),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS wc_solicitudes (id INTEGER PRIMARY KEY AUTOINCREMENT, marca TEXT NOT NULL, paquete TEXT, espacio TEXT, mensaje TEXT, email TEXT, user_id INTEGER,
      at INTEGER, estado TEXT DEFAULT 'pendiente', terminos INTEGER, resuelto_por TEXT, resuelto_at INTEGER, nota TEXT)`),
    // la cámara del local por Cloudflare Realtime (_wellness/rtc.js): quién transmite y con qué pistas; vive mientras el panel avisa
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_camara (espacio TEXT PRIMARY KEY, sid TEXT NOT NULL, pistas TEXT, titulo TEXT, desde INTEGER, at INTEGER, por TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_rtc_ses (sid TEXT PRIMARY KEY, user_id INTEGER, ip TEXT, at INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_config (clave TEXT PRIMARY KEY, data TEXT, at INTEGER, por TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_vivo (espacio TEXT PRIMARY KEY, uid TEXT NOT NULL, rtmps TEXT, clave TEXT, titulo TEXT, estado TEXT, desde INTEGER, revisado INTEGER, por TEXT, at INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_contactos (espacio TEXT NOT NULL, user_id INTEGER NOT NULL, primera INTEGER, ultima INTEGER, veces INTEGER DEFAULT 1, producto TEXT, origen TEXT, PRIMARY KEY (espacio, user_id))"),
  ]);
  // el espacio guarda qué marca registrada lo ocupa (13 dic 2026: catálogo de marcas)
  try { await env.DB.prepare("ALTER TABLE wc_espacios ADD COLUMN marca TEXT").run(); } catch {}
  // de dónde vino cada evento (14 dic 2026): "3d" la isla, "web" la página web, "portada" la de las dos puertas (sin canal = isla)
  try { await env.DB.prepare("ALTER TABLE wc_ev ADD COLUMN canal TEXT").run(); } catch {}
  // permisos especiales de un admin (15 dic 2026); vacío = todo
  try { await env.DB.prepare("ALTER TABLE wc_admins ADD COLUMN permisos TEXT").run(); } catch {}
  listo = true;
}

// ---------- contenido de un espacio: se limpia todo lo que manda el panel ----------
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").replace(/[ \t]+/g, " ").trim().slice(0, n);
const largo = (v, n) => String(v ?? "").replace(/\r/g, "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, n);
const url = (v) => { const s = String(v || "").trim(); return /^\/api\/wellness\/archivo\/[\w-]+\/[\w.-]+$/.test(s) || /^https:\/\/[^\s"'<>]+$/.test(s) ? s.slice(0, 500) : ""; };
const COLOR = /^#[0-9a-f]{6}$/i;
// paquetes de espacio (WEED/wbs/js/espacios.js) y el tipo de cada espacio
const PAQ = new Set(["basico", "terraza", "gran"]);   // 13 dic 2026: locales de 1, 2 y 3 pisos (el Pro de galería es de 1 piso)
const TIPO = { sal: "basico", aroma: "basico", pulso: "basico", sueno: "basico", agua: "basico", hoja: "basico", fruta: "basico", eco: "basico", brisa: "basico", libro: "basico", fibra: "basico", semilla: "basico",
  huerto: "basico", rueda: "basico", telar: "basico", tropico: "basico", copal: "basico", hamaca: "basico",
  bosque: "terraza", yoga: "terraza", raiz: "terraza", miel: "terraza", barro: "terraza", lino: "terraza", paso: "terraza", cacao: "terraza", selva: "gran", luna: "gran", mar: "gran", maiz: "gran" };
const NOMBRE_PAQ = { basico: "Local de 1 piso", terraza: "Local de 2 pisos", gran: "Local de 3 pisos" };
const slug = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "marca";
function limpiarMarca(b = {}) {
  const c = b.data || {};
  return { nombre: txt(b.nombre, 60), giro: txt(b.giro, 80), categoria: txt(b.categoria, 40),
    data: { descripcion: largo(c.descripcion, 1500), logo: url(c.logo), web: txt(c.web, 120), instagram: txt(c.instagram, 60), correo: txt(c.correo, 120).toLowerCase(), whatsapp: txt(c.whatsapp, 30), pais: txt(c.pais, 60), ciudad: txt(c.ciudad, 60), color: COLOR.test(c.color || "") ? c.color.toLowerCase() : "" } };
}
// solo enlaces de YouTube o Facebook (los que la isla sabe poner en las pantallas, wbs/js/youtube.js)
function enlaceVivo(u) {
  try { const x = new URL(String(u || "").trim()); if (x.protocol !== "https:") return ""; const h = x.hostname.replace(/^(www|m)\./, "");
    return h === "youtu.be" || h === "youtube.com" || h === "facebook.com" || h === "fb.watch" ? x.href.slice(0, 300) : ""; } catch { return ""; }
}
const ARREGLOS = new Set(["tienda", "videos", "doble", "medios"]);
// Programación de pantallas (14 dic 2026, César: "un administrador de videos por tiempo... este video lo pasas a tal hora o este
// canal, dejarlo agendado y que solito pase"). Cada renglón: un día (fecha) o todos los días, hora de México, cuánto dura, en qué
// pantalla y qué pasa: un video subido a la plataforma o un enlace de YouTube o Facebook (video o transmisión en vivo).
export const PANTALLAS_LOCAL = ["todas", "principal", "fachada", "terraza"], PANTALLAS_SUMMIT = ["ambas", "auditorio", "escenario"];
export function limpiarPrograma(lista, pantallas = PANTALLAS_LOCAL) {
  if (!Array.isArray(lista)) return [];
  return lista.slice(0, 60).map((e) => {
    const fuente = String(e?.fuente || "").trim();
    const propia = /^\/api\/wellness\/archivo\/[\w-]+\/[\w.-]+$/.test(fuente) ? fuente : "", enlace = propia ? "" : enlaceVivo(fuente);
    return {
      fecha: /^\d{4}-\d{2}-\d{2}$/.test(e?.fecha) ? e.fecha : "", hora: /^\d{1,2}:\d{2}$/.test(e?.hora) ? e.hora.padStart(5, "0") : "",
      dur: Math.min(720, Math.max(1, Math.round(+e?.dur || 60))), pantalla: pantallas.includes(e?.pantalla) ? e.pantalla : pantallas[0],
      fuente: propia || enlace, titulo: txt(e?.titulo, 80), agenda: !!e?.agenda,
      // (14 dic 2026, César: "si es música... todos cuando lleguen a la terraza o a la pantalla bailarán en automático")
      ...(e?.musica ? { musica: true } : {}),
      // (14 dic 2026) cuánto dura el video subido, en segundos (lo mide el panel): con eso la isla turna los que se enciman y mete comerciales
      ...(propia && +e?.segs > 0 ? { segs: Math.min(43200, Math.round(+e.segs * 10) / 10) } : {}),
    };
  }).filter((e) => e.hora && e.fuente);
}
// Comerciales del Summit (14 dic 2026, César: "que siempre salgan comerciales si el video no alcanza todo el espacio"): videos subidos
// que la isla mete entre video y video de lo programado en el Auditorio y el Escenario
export function limpiarComerciales(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.slice(0, 20).map((e) => {
    const fuente = String(e?.fuente || "").trim();
    if (!/^\/api\/wellness\/archivo\/[\w-]+\/[\w.-]+$/.test(fuente)) return null;
    return { fuente, titulo: txt(e?.titulo, 80), ...(+e?.segs > 0 ? { segs: Math.min(43200, Math.round(+e.segs * 10) / 10) } : {}) };
  }).filter(Boolean);
}
export function limpiarContenido(d = {}) {
  const o = {};
  for (const [k, n] of [["nombre", 60], ["giro", 80], ["lema", 120], ["icono", 8]]) if (d[k] !== undefined) o[k] = txt(d[k], n);
  if (d.color !== undefined && COLOR.test(d.color)) o.color = d.color.toLowerCase();
  for (const k of ["logo", "vertical"]) if (d[k] !== undefined) o[k] = url(d[k]);
  if (Array.isArray(d.videos)) o.videos = d.videos.slice(0, 4).map(url);
  if (Array.isArray(d.verticales)) o.verticales = d.verticales.slice(0, 4).map(url).filter(Boolean);
  if (Array.isArray(d.frases)) o.frases = d.frases.slice(0, 6).map((f) => txt(f, 80)).filter(Boolean);
  if (d.arreglo !== undefined && ARREGLOS.has(d.arreglo)) o.arreglo = d.arreglo;
  if (d.vitrina !== undefined) o.vitrina = d.vitrina === "repetir" ? "repetir" : "solo";
  if (Array.isArray(d.productos)) o.productos = d.productos.slice(0, 100).map((p, i) => ({
    id: txt(p.id, 40).replace(/[^\w-]/g, "") || `p${i + 1}`, nombre: txt(p.nombre, 80), cat: txt(p.cat, 40), precio: txt(p.precio, 30), desc: largo(p.desc, 800), img: url(p.img),
  })).filter((p) => p.nombre);
  if (Array.isArray(d.galeria)) o.galeria = d.galeria.slice(0, 24).map((g) => ({ titulo: txt(g.titulo, 60), img: url(g.img) })).filter((g) => g.img || g.titulo);
  if (Array.isArray(d.agenda)) o.agenda = d.agenda.slice(0, 30).map((e) => ({
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(e.fecha) ? e.fecha : "", hora: /^\d{1,2}:\d{2}$/.test(e.hora) ? e.hora : "", titulo: txt(e.titulo, 80), lugar: txt(e.lugar, 40),
    // la conferencia en vivo por YouTube o Facebook (14 dic 2026): se ve en las pantallas del Auditorio y el Escenario mientras dura
    video: enlaceVivo(e.video), dur: Math.min(480, Math.max(15, Math.round(+e.dur || 60))),
  })).filter((e) => e.fecha && e.hora && e.titulo);
  if (d.contacto && typeof d.contacto === "object") {
    const c = d.contacto; o.contacto = { correo: txt(c.correo, 120), whatsapp: txt(c.whatsapp, 30), web: txt(c.web, 120), instagram: txt(c.instagram, 60) };
  }
  if (d.descripcion !== undefined) o.descripcion = largo(d.descripcion, 1500);
  // el set del DJ de la terraza (14 dic 2026, César): un video que se ve en la pantalla de la terraza y suena como la música de la fiesta
  if (d.dj && typeof d.dj === "object") o.dj = { video: url(d.dj.video), nombre: txt(d.dj.nombre, 60) };
  if (d.programa !== undefined) o.programa = limpiarPrograma(d.programa);
  return o;
}


// ---------- transmisión en vivo de cada espacio (13 dic 2026, César: "¿qué pasa si todos quisieran transmitir al mismo tiempo cada uno
// en su local?... sí, constrúyela"). Cloudflare Stream: cada espacio tiene su entrada en vivo (live input); la marca transmite con
// RTMPS desde OBS o una app del celular y la isla la ve por HLS. Secretos: STREAM_ACCOUNT_ID y STREAM_API_TOKEN (permiso Stream:Edit);
// STREAM_CUSTOMER_CODE opcional (el subdominio customer-<code>.cloudflarestream.com). Sin ellos y con DEV_CODES se simula.
const CAMARA_VIVA = 30e3;   // sin aviso del panel en 30 s, la cámara se da por apagada
const VIVO_CADA = 20e3;   // cada cuánto se pregunta a Stream si una entrada está conectada
const streamListo = (env) => !!(env.STREAM_ACCOUNT_ID && env.STREAM_API_TOKEN);
const streamSimulado = (env) => !streamListo(env) && !!env.DEV_CODES;
async function cfStream(env, ruta, init = {}) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.STREAM_ACCOUNT_ID}/stream${ruta}`,
    { ...init, headers: { Authorization: `Bearer ${env.STREAM_API_TOKEN}`, "Content-Type": "application/json" } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) throw new Error((j.errors || []).map((e) => e.message).join(" ") || `Stream ${r.status}`);
  return j.result;
}
const hlsDe = (env, uid) => env.STREAM_CUSTOMER_CODE ? `https://customer-${env.STREAM_CUSTOMER_CODE}.cloudflarestream.com/${uid}/manifest/video.m3u8` : `https://videodelivery.net/${uid}/manifest/video.m3u8`;
// prueba local: un HLS público de ejemplo
const HLS_PRUEBA = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";
async function crearEntrada(env, esp, nombre) {
  if (streamSimulado(env)) return { uid: "prueba-" + esp + "-" + Date.now().toString(36), rtmps: "rtmps://live.cloudflare.com:443/live/", clave: "clave-de-prueba-" + Math.random().toString(36).slice(2, 12) };
  const r = await cfStream(env, "/live_inputs", { method: "POST", body: JSON.stringify({ meta: { name: `WBS ${esp} · ${nombre || esp}`.slice(0, 100), espacio: esp }, recording: { mode: "off" } }) });
  return { uid: r.uid, rtmps: r.rtmps?.url || "rtmps://live.cloudflare.com:443/live/", clave: r.rtmps?.streamKey || "" };
}
async function borrarEntrada(env, uid) {
  if (!uid || uid.startsWith("prueba-") || !streamListo(env)) return;
  try { await cfStream(env, `/live_inputs/${uid}`, { method: "DELETE" }); } catch {}
}
// ¿quién está transmitiendo? Se pregunta a Stream como mucho cada VIVO_CADA por entrada; el resultado queda en wc_vivo
async function enVivo(env) {
  const { results } = await env.DB.prepare("SELECT * FROM wc_vivo").all();
  const ahora = Date.now(), viejas = results.filter((r) => ahora - (r.revisado || 0) > VIVO_CADA);
  if (viejas.length && streamListo(env)) {
    await env.DB.batch(viejas.map((r) => env.DB.prepare("UPDATE wc_vivo SET revisado = ? WHERE espacio = ?").bind(ahora, r.espacio)));
    await Promise.all(viejas.map(async (r) => {
      let estado = r.estado;
      try { const x = await cfStream(env, `/live_inputs/${r.uid}`); estado = x?.status?.current?.state === "connected" ? "vivo" : "apagado"; } catch { return; }
      if (estado !== r.estado) {
        r.estado = estado;
        await env.DB.prepare("UPDATE wc_vivo SET estado = ?, desde = ? WHERE espacio = ?").bind(estado, estado === "vivo" ? ahora : null, r.espacio).run();
        if (estado === "vivo") r.desde = ahora;
      }
    }));
  }
  return results;
}

export async function panelApi(request, env, ctx, url_, path, me, h) {
  if (!/^\/api\/wellness\/(marcas|espacios|vivo|archivo|eventos|contacto|panel)(\/|$)/.test(path)) return null;
  const { json, limit, isAdmin } = h, M = request.method;
  await migrar(env);
  let m;
  const email = me ? correo(me.email) : "";
  const dueno = !!me && isAdmin(env, me);
  const duenos = () => (env.ADMIN_EMAILS || "lad.cesargarcia@gmail.com").split(",").map(correo).filter(Boolean);

  // ---------- público: el contenido publicado de los espacios (la isla lo junta con lo de ejemplo) ----------
  if (path === "/api/wellness/marcas" && M === "GET") {
    const { results } = await env.DB.prepare("SELECT espacio, data, at FROM wc_espacios WHERE activo = 1").all();
    const espacios = {}; let v = 0;
    for (const r of results) { try { espacios[r.espacio] = JSON.parse(r.data); v = Math.max(v, r.at || 0); } catch {} }
    let summit = { programa: [] };
    const cfg = await env.DB.prepare("SELECT data, at FROM wc_config WHERE clave = 'programa-summit'").first();
    if (cfg) { try { summit.programa = JSON.parse(cfg.data); v = Math.max(v, cfg.at || 0); } catch {} }
    const com = await env.DB.prepare("SELECT data, at FROM wc_config WHERE clave = 'comerciales-summit'").first();
    if (com) { try { summit.comerciales = JSON.parse(com.data); v = Math.max(v, com.at || 0); } catch {} }
    return new Response(JSON.stringify({ espacios, summit, v }), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=20" } });
  }
  // ---------- público: qué espacios están transmitiendo en vivo (la isla pregunta cada 30 s) ----------
  if (path === "/api/wellness/vivo" && M === "GET") {
    const vivo = {};
    for (const r of await enVivo(env)) if (r.estado === "vivo") vivo[r.espacio] = { hls: r.uid.startsWith("prueba-") ? HLS_PRUEBA : hlsDe(env, r.uid), titulo: r.titulo || "", desde: r.desde || null };
    // la cámara desde el panel (Cloudflare Realtime) le gana a Stream: está al aire mientras el panel avisa (cada 10 s)
    const { results: cams } = await env.DB.prepare("SELECT * FROM wc_camara WHERE at > ?").bind(Date.now() - CAMARA_VIVA).all();
    for (const c of cams) { let p = []; try { p = JSON.parse(c.pistas || "[]"); } catch {} vivo[c.espacio] = { rtc: { sid: c.sid, pistas: p }, titulo: c.titulo || "", desde: c.desde || null }; }
    return new Response(JSON.stringify({ vivo }), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=10" } });
  }
  // ---------- público: qué espacios están ocupados (página «Expón tu marca», Aurora) ----------
  if (path === "/api/wellness/espacios" && M === "GET") {
    const { results } = await env.DB.prepare("SELECT e.espacio, e.activo, e.marca, e.data FROM wc_espacios e WHERE e.marca IS NOT NULL OR e.activo = 1").all();
    const ocupados = {};
    for (const r of results) { let d = {}; try { d = JSON.parse(r.data || "{}"); } catch {} ocupados[r.espacio] = r.activo ? d.nombre || "Ocupado" : "Ocupado"; }
    return new Response(JSON.stringify({ ocupados }), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=30" } });
  }
  // ---------- público: los archivos de las marcas (R2), con Range para los videos ----------
  if ((m = path.match(/^\/api\/wellness\/archivo\/([\w-]+)\/([\w.-]+)$/)) && (M === "GET" || M === "HEAD")) {
    if (!env.MEDIA) return new Response("No encontrado", { status: 404 });
    const key = `wbs/${m[1]}/${m[2]}`, range = request.headers.get("Range");
    const cab = (o) => { const hh = new Headers(); o.writeHttpMetadata?.(hh); hh.set("ETag", o.httpEtag); hh.set("Accept-Ranges", "bytes"); hh.set("Cache-Control", "public, max-age=31536000, immutable"); hh.set("Access-Control-Allow-Origin", "*"); return hh; };
    if (range) {
      const head = await env.MEDIA.head(key); if (!head) return new Response("No encontrado", { status: 404 });
      const size = head.size, r = /^bytes=(\d*)-(\d*)$/.exec(range.trim()); let a = 0, b = size - 1;
      if (r && r[1] === "" && r[2] !== "") a = Math.max(0, size - Number(r[2])); else if (r) { a = Number(r[1] || 0); if (r[2] !== "") b = Math.min(Number(r[2]), size - 1); }
      if (a >= size || a > b) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
      const o = await env.MEDIA.get(key, { range: { offset: a, length: b - a + 1 } }), hh = cab(o);
      hh.set("Content-Range", `bytes ${a}-${b}/${size}`); hh.set("Content-Length", String(b - a + 1));
      return new Response(M === "HEAD" ? null : o.body, { status: 206, headers: hh });
    }
    const o = await env.MEDIA.get(key); if (!o) return new Response("No encontrado", { status: 404 });
    const hh = cab(o); hh.set("Content-Length", String(o.size));
    return new Response(M === "HEAD" ? null : o.body, { headers: hh });
  }
  // ---------- métricas de la isla: lotes de eventos (con o sin cuenta) ----------
  if (path === "/api/wellness/eventos" && M === "POST") {
    const ip = request.headers.get("CF-Connecting-IP") || "local";
    if (!(await limit(env, "wcev:" + ip, 240, 3600e3))) return json({ ok: false }, 429);
    const b = await request.json().catch(() => null), lista = Array.isArray(b?.eventos) ? b.eventos.slice(0, 200) : [];
    const ahora = Date.now(), st = [];
    for (const e of lista) {
      const tipo = txt(e.tipo, 12); if (!["entrada", "tiempo", "clic", "sesion"].includes(tipo)) continue;
      const at = Math.min(ahora, Math.max(ahora - 2 * DIA, +e.t || ahora)), uid = txt(e.uid, 48).replace(/[^\w-]/g, "");
      if (!uid) continue;
      const v = me ? "u" + me.id : "a" + uid;
      st.push(env.DB.prepare("INSERT INTO wc_ev (at, dia, v, uid, user_id, tz, idioma, canal, tipo, lugar, marca, clic, p, ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(at, diaMx(at), v, uid, me ? me.id : null, txt(e.tz, 48), txt(e.idioma, 16), CANALES.has(e.canal) ? e.canal : "3d", tipo, txt(e.lugar, 60) || null, txt(e.marca, 30) || null, txt(e.clic, 30) || null, txt(e.p, 60) || null,
          tipo === "tiempo" ? Math.max(0, Math.min(4 * 3600e3, Math.round(+e.ms || 0))) : null));
    }
    if (st.length) await env.DB.batch(st);
    return json({ ok: true, n: st.length });
  }
  // ---------- la tarjeta le llega a una marca (con el permiso del visitante) ----------
  if (path === "/api/wellness/contacto" && M === "POST") {
    if (!me) return json({ error: "Entra con tu cuenta." }, 401);
    const b = await request.json().catch(() => ({})), esp = String(b.marca || "");
    if (!ESPACIOS.has(esp)) return json({ error: "Esa marca no existe." }, 400);
    const t = await env.DB.prepare("SELECT permiso FROM wc_tarjetas WHERE user_id = ?").bind(me.id).first();
    if (!t || !t.permiso) return json({ ok: false, permiso: false });
    const now = Date.now();
    await env.DB.prepare(`INSERT INTO wc_contactos (espacio, user_id, primera, ultima, veces, producto, origen) VALUES (?, ?, ?, ?, 1, ?, ?)
      ON CONFLICT (espacio, user_id) DO UPDATE SET ultima = excluded.ultima, veces = veces + 1, producto = COALESCE(excluded.producto, producto)`)
      .bind(esp, me.id, now, now, txt(b.producto, 60) || null, txt(b.origen, 20) || "local").run();
    return json({ ok: true });
  }

  // ---------- panel (con cuenta) ----------
  if (!me) return json({ error: "Entra con tu cuenta de Vórtice VR.", login: true }, 401);
  const sub = path.slice("/api/wellness/panel".length) || "/";
  const filaAdmin = dueno ? null : await env.DB.prepare("SELECT permisos FROM wc_admins WHERE email = ?").bind(email).first();
  const permisos = dueno || !filaAdmin ? null : leerPermisos(filaAdmin.permisos);
  const adminSummit = dueno || (!!filaAdmin && !permisos);            // todo
  const puede = (p) => adminSummit || !!permisos?.includes(p);        // o un permiso especial
  const rolEn = async (esp) => {
    if (puede("espacios")) return "summit";
    const r = await env.DB.prepare("SELECT rol FROM wc_equipo WHERE espacio = ? AND email = ?").bind(esp, email).first();
    if (r) return r.rol;
    const q = await env.DB.prepare("SELECT m.rol FROM wc_espacios e JOIN wc_miembros m ON m.marca = e.marca WHERE e.espacio = ? AND m.email = ?").bind(esp, email).first();
    return q ? q.rol : null;
  };
  const rolMarca = async (id) => {
    if (puede("espacios")) return "summit";
    const r = await env.DB.prepare("SELECT rol FROM wc_miembros WHERE marca = ? AND email = ?").bind(id, email).first();
    return r ? r.rol : null;
  };
  // el equipo de un espacio: el de su marca registrada (wc_miembros) o, si no tiene, el asignado a mano (wc_equipo)
  const equipoDe = async (esp) => {
    const e = await env.DB.prepare("SELECT marca FROM wc_espacios WHERE espacio = ?").bind(esp).first();
    return e?.marca ? { t: "wc_miembros", k: "marca", v: e.marca } : { t: "wc_equipo", k: "espacio", v: esp };
  };
  // a quién avisar de las solicitudes: el dueño, los admins de todo y los que asignan espacios
  const admins = async () => { const { results } = await env.DB.prepare("SELECT email, permisos FROM wc_admins").all(); return [...new Set([...duenos(), ...results.filter((r) => { const p = leerPermisos(r.permisos); return !p || p.includes("espacios"); }).map((r) => r.email)])]; };
  // un mensaje en el buzón del Summit con esa cuenta (lado "v": lo manda la cuenta; "b": lo mandan los organizadores)
  const alBuzon = async (userId, lado, body) => {
    try {
      const now = Date.now();
      await env.DB.prepare("INSERT OR IGNORE INTO wc_hilos (buzon, user_id, created) VALUES ('summit', ?, ?)").bind(userId, now).run();
      const t = await env.DB.prepare("SELECT id FROM wc_hilos WHERE buzon = 'summit' AND user_id = ?").bind(userId).first();
      await env.DB.batch([
        env.DB.prepare("INSERT INTO wc_msgs (hilo, lado, autor, body, at) VALUES (?, ?, ?, ?, ?)").bind(t.id, lado, me.id, body.slice(0, 2000), now),
        env.DB.prepare(`UPDATE wc_hilos SET last_at = ?, last_lado = ?, last_text = ?, ${lado === "v" ? "v_read" : "b_read"} = ? WHERE id = ?`).bind(now, lado, body.slice(0, 200), now, t.id),
      ]);
    } catch (x) { console.error("alBuzon", x); }
  };
  const correoA = async (para, asunto, html) => { try { if (h.sendMail) for (const p of [].concat(para)) await h.sendMail(env, p, asunto, html); } catch {} };
  const anotar = (esp, accion, detalle) => env.DB.prepare("INSERT INTO wc_bitacora (at, user_id, email, espacio, accion, detalle) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(Date.now(), me.id, email, esp || null, accion, detalle ? JSON.stringify(detalle) : null).run();
  const leerEspacio = async (esp) => {
    const r = await env.DB.prepare("SELECT data, activo, at, por FROM wc_espacios WHERE espacio = ?").bind(esp).first();
    let data = null; try { data = r ? JSON.parse(r.data) : null; } catch {}
    return r ? { data: data || {}, activo: !!r.activo, at: r.at, por: r.por } : null;
  };
  const conCuenta = async (lista) => {
    if (!lista.length) return lista;
    const { results } = await env.DB.prepare(`SELECT email, name, verified FROM users WHERE email IN (${lista.map(() => "?").join(",")})`).bind(...lista.map((x) => x.email)).all();
    const u = Object.fromEntries(results.map((r) => [correo(r.email), r]));
    return lista.map((x) => ({ ...x, name: u[x.email]?.name || "", cuenta: !!u[x.email]?.verified }));
  };

  // quién soy y qué administro
  if (sub === "/yo" && M === "GET") {
    const nombre = (d) => { try { return JSON.parse(d || "{}").nombre || ""; } catch { return ""; } };
    const { results: ma } = await env.DB.prepare(`SELECT k.id, k.nombre, k.giro, k.categoria, k.data, m.rol, (SELECT espacio FROM wc_espacios WHERE marca = k.id LIMIT 1) AS espacio
      FROM wc_miembros m JOIN wc_marcas k ON k.id = m.marca WHERE m.email = ? ORDER BY k.nombre`).bind(email).all();
    let espacios = [];
    if (!puede("espacios")) {
      const { results } = await env.DB.prepare(`SELECT q.espacio, q.rol, e.data FROM wc_equipo q LEFT JOIN wc_espacios e ON e.espacio = q.espacio WHERE q.email = ?
        UNION SELECT e.espacio, m.rol, e.data FROM wc_espacios e JOIN wc_miembros m ON m.marca = e.marca WHERE m.email = ?`).bind(email, email).all();
      const vistos = new Set(); espacios = results.filter((r) => !vistos.has(r.espacio) && vistos.add(r.espacio)).map((r) => ({ id: r.espacio, rol: r.rol, nombre: nombre(r.data) }));
    }
    const { results: so } = ma.length ? await env.DB.prepare(`SELECT id, marca, paquete, espacio, estado, at, nota FROM wc_solicitudes WHERE marca IN (${ma.map(() => "?").join(",")}) ORDER BY id DESC LIMIT 50`).bind(...ma.map((x) => x.id)).all() : { results: [] };
    const pend = puede("espacios") ? (await env.DB.prepare("SELECT COUNT(*) AS n FROM wc_solicitudes WHERE estado = 'pendiente'").first()).n : 0;
    return json({ yo: { id: me.id, email, name: me.name || me.handle || "" }, summit: dueno ? "dueno" : adminSummit ? "admin" : permisos ? "permisos" : null, permisos: adminSummit ? ["todo"] : permisos || [], espacios,
      marcas: ma.map((r) => { let d = {}; try { d = JSON.parse(r.data || "{}"); } catch {} return { id: r.id, nombre: r.nombre, giro: r.giro, categoria: r.categoria, logo: d.logo || "", rol: r.rol, espacio: r.espacio }; }),
      solicitudes: so, pendientes: pend });
  }

  // ---- admins del Summit (solo admins; al dueño no se le quita) ----
  if (sub === "/summit/programa") {
    if (!puede("programacion")) return json({ error: "Solo quien tiene el permiso de programación." }, 403);
    const cfg = await env.DB.prepare("SELECT data, at, por FROM wc_config WHERE clave = 'programa-summit'").first();
    const antes = cfg ? JSON.parse(cfg.data || "[]") : [];
    const cfgC = await env.DB.prepare("SELECT data FROM wc_config WHERE clave = 'comerciales-summit'").first(), antesC = cfgC ? JSON.parse(cfgC.data || "[]") : [];
    if (M === "GET") return json({ programa: antes, comerciales: antesC, at: cfg?.at || null, por: cfg?.por || null });
    if (M === "POST") {
      if (!(await limit(env, "wcpan:" + me.id, 120, 3600e3))) return json({ error: "Demasiados cambios seguidos. Espera un rato." }, 429);
      const b = await request.json().catch(() => ({})), programa = limpiarPrograma(b.programa, PANTALLAS_SUMMIT), at = Date.now();
      const comerciales = b.comerciales === undefined ? antesC : limpiarComerciales(b.comerciales);
      const igualP = JSON.stringify(programa) === JSON.stringify(antes), igualC = JSON.stringify(comerciales) === JSON.stringify(antesC);
      if (igualP && igualC) return json({ ok: true, programa, comerciales, sinCambios: true });
      if (!igualP) {
        await env.DB.prepare("INSERT OR REPLACE INTO wc_config (clave, data, at, por) VALUES ('programa-summit', ?, ?, ?)").bind(JSON.stringify(programa), at, email).run();
        await env.DB.prepare("INSERT INTO wc_bitacora (at, user_id, email, espacio, accion, detalle) VALUES (?, ?, ?, 'summit', 'programa', ?)").bind(at, me.id, email, JSON.stringify({ antes, despues: programa })).run();
      }
      if (!igualC) {
        await env.DB.prepare("INSERT OR REPLACE INTO wc_config (clave, data, at, por) VALUES ('comerciales-summit', ?, ?, ?)").bind(JSON.stringify(comerciales), at, email).run();
        await env.DB.prepare("INSERT INTO wc_bitacora (at, user_id, email, espacio, accion, detalle) VALUES (?, ?, ?, 'summit', 'comerciales', ?)").bind(at, me.id, email, JSON.stringify({ antes: antesC, despues: comerciales })).run();
      }
      return json({ ok: true, programa, comerciales, at });
    }
  }
  if (sub === "/summit/archivo" && M === "POST") {
    if (!puede("programacion")) return json({ error: "Solo quien tiene el permiso de programación." }, 403);
    if (!env.MEDIA) return json({ error: "El almacenamiento no está disponible." }, 500);
    if (!(await limit(env, "wcarch:" + me.id, 200, 3600e3))) return json({ error: "Demasiados archivos seguidos. Espera un rato." }, 429);
    const tipo = (request.headers.get("Content-Type") || "").split(";")[0].toLowerCase(), ext = { "video/mp4": "mp4", "video/webm": "webm" }[tipo];
    if (!ext) return json({ error: "Sube videos MP4 o WebM." }, 400);
    const n = +(request.headers.get("Content-Length") || 0);
    if (!n) return json({ error: "El archivo está vacío." }, 400);
    if (n > MAX_VID) return json({ error: "El video pesa más de 95 MB. Compártelo más ligero (1080p, H.264)." }, 413);
    const nombre = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}.${ext}`;
    await env.MEDIA.put(`wbs/summit/${nombre}`, request.body, { httpMetadata: { contentType: tipo } });
    return json({ ok: true, url: `/api/wellness/archivo/summit/${nombre}` });
  }
  if (sub === "/admins") {
    if (!adminSummit) return json({ error: "Solo administradores del Summit." }, 403);
    if (M === "GET") {
      const { results } = await env.DB.prepare("SELECT email, por, at, permisos FROM wc_admins ORDER BY at").all();
      const lista = [...duenos().map((e) => ({ email: e, dueno: true, permisos: ["todo"] })), ...results.filter((r) => !duenos().includes(r.email)).map((r) => ({ ...r, permisos: leerPermisos(r.permisos) || ["todo"] }))];
      return json({ admins: await conCuenta(lista) });
    }
    const b = await request.json().catch(() => ({})), e = correo(b.email);
    if (!CORREO.test(e)) return json({ error: "Escribe un correo válido." }, 400);
    if (M === "POST") {
      if (duenos().includes(e)) return json({ ok: true });
      // permisos: ["todo"] (lo de siempre) o una lista de PERMISOS; mandarlo otra vez con otra lista los cambia
      const l = Array.isArray(b.permisos) ? b.permisos : ["todo"], p = l.includes("todo") ? null : PERMISOS.filter((x) => l.includes(x));
      if (p && !p.length) return json({ error: "Elige al menos un permiso." }, 400);
      const antes = await env.DB.prepare("SELECT permisos FROM wc_admins WHERE email = ?").bind(e).first();
      await env.DB.prepare("INSERT INTO wc_admins (email, por, at, permisos) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO UPDATE SET permisos = excluded.permisos").bind(e, email, Date.now(), p ? JSON.stringify(p) : null).run();
      await anotar(null, antes ? "admin_permisos" : "admin_agregar", { email: e, permisos: p || ["todo"], ...(antes ? { antes: leerPermisos(antes.permisos) || ["todo"] } : {}) });
      return json({ ok: true });
    }
    if (M === "DELETE") {
      if (duenos().includes(e)) return json({ error: "Al dueño del Summit no se le puede quitar." }, 403);
      const r = await env.DB.prepare("DELETE FROM wc_admins WHERE email = ?").bind(e).run();
      if (r.meta?.changes) await anotar(null, "admin_quitar", { email: e });
      return json({ ok: true });
    }
  }

  // ---- asignar un espacio a una marca registrada: su equipo pasa a ser el de la marca ----
  async function asignarMarca(esp, marcaId) {
    const k = await env.DB.prepare("SELECT * FROM wc_marcas WHERE id = ?").bind(marcaId).first();
    if (!k) return { error: "Esa marca no está en el catálogo." };
    const ocupa = await env.DB.prepare("SELECT espacio FROM wc_espacios WHERE espacio = ? AND marca IS NOT NULL AND marca != ?").bind(esp, marcaId).first();
    if (ocupa) return { error: "Ese espacio ya lo tiene otra marca. Libéralo primero." };
    const otro = await env.DB.prepare("SELECT espacio FROM wc_espacios WHERE marca = ? AND espacio != ?").bind(marcaId, esp).first();
    if (otro) return { error: "Esa marca ya tiene otro espacio. Libéralo primero." };
    const antes = await leerEspacio(esp); let d = {}; try { d = JSON.parse(k.data || "{}"); } catch {}
    const nueva = !antes || (await env.DB.prepare("SELECT marca FROM wc_espacios WHERE espacio = ?").bind(esp).first())?.marca !== marcaId;
    // si es una marca nueva para el espacio, empieza con sus datos del catálogo (lo de ejemplo se ve hasta que suba lo suyo)
    const base = nueva ? {} : antes.data;
    const data = { ...base, nombre: base.nombre || k.nombre, ...(k.giro && !base.giro ? { giro: k.giro } : {}), ...(d.logo && !base.logo ? { logo: d.logo } : {}), ...(d.color && !base.color ? { color: d.color } : {}),
      ...(!base.contacto && (d.correo || d.whatsapp || d.web || d.instagram) ? { contacto: { correo: d.correo || "", whatsapp: d.whatsapp || "", web: d.web || "", instagram: d.instagram || "" } } : {}) };
    await env.DB.batch([
      env.DB.prepare("INSERT OR REPLACE INTO wc_espacios (espacio, data, activo, at, por, marca) VALUES (?, ?, 1, ?, ?, ?)").bind(esp, JSON.stringify(data), Date.now(), email, marcaId),
      env.DB.prepare("DELETE FROM wc_equipo WHERE espacio = ?").bind(esp),
    ]);
    await anotar(esp, "espacio_asignar", { marca: marcaId, nombre: k.nombre, antes: antes?.data || null });
    return { ok: true };
  }

  // ---- catálogo de marcas registradas (13 dic 2026, César: "una persona puede registrar su marca desde su usuario y esa se puede
  // compartir con otros usuarios y es la que se pondría en el stand") ----
  if (sub === "/marcas" && M === "GET") {
    const q = puede("espacios") ? env.DB.prepare(`SELECT k.*, (SELECT COUNT(*) FROM wc_miembros WHERE marca = k.id) AS miembros, (SELECT espacio FROM wc_espacios WHERE marca = k.id LIMIT 1) AS espacio,
        (SELECT estado || ':' || COALESCE(paquete, '') || ':' || COALESCE(espacio, '') FROM wc_solicitudes WHERE marca = k.id ORDER BY id DESC LIMIT 1) AS solicitud FROM wc_marcas k ORDER BY k.at DESC`)
      : env.DB.prepare(`SELECT k.*, m.rol, (SELECT COUNT(*) FROM wc_miembros WHERE marca = k.id) AS miembros, (SELECT espacio FROM wc_espacios WHERE marca = k.id LIMIT 1) AS espacio
        FROM wc_marcas k JOIN wc_miembros m ON m.marca = k.id AND m.email = ? ORDER BY k.nombre`).bind(email);
    const { results } = await q.all();
    return json({ marcas: results.map((r) => { let d = {}; try { d = JSON.parse(r.data || "{}"); } catch {} const [est, paq, sesp] = (r.solicitud || "").split(":");
      return { id: r.id, nombre: r.nombre, giro: r.giro, categoria: r.categoria, data: d, por: r.por, at: r.at, actualizado: r.actualizado, miembros: r.miembros, espacio: r.espacio, rol: r.rol || (puede("espacios") ? "summit" : null),
        solicitud: r.solicitud ? { estado: est, paquete: paq || null, espacio: sesp || null } : null }; }) });
  }
  if (sub === "/marcas" && M === "POST") {
    if (!(await limit(env, "wcmar:" + me.id, 10, 86400e3))) return json({ error: "Ya registraste varias marcas hoy. Intenta mañana." }, 429);
    const b = limpiarMarca(await request.json().catch(() => ({})));
    if (!b.nombre) return json({ error: "Escribe el nombre de la marca." }, 400);
    let id = slug(b.nombre), n = 1;
    while (ESPACIOS.has(id) || (await env.DB.prepare("SELECT 1 FROM wc_marcas WHERE id = ?").bind(id).first())) id = `${slug(b.nombre).slice(0, 36)}-${++n}`;
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO wc_marcas (id, nombre, giro, categoria, data, por, at, actualizado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, b.nombre, b.giro, b.categoria, JSON.stringify(b.data), email, now, now),
      env.DB.prepare("INSERT INTO wc_miembros (marca, email, rol, por, at) VALUES (?, ?, 'admin', ?, ?)").bind(id, email, email, now),
    ]);
    await anotar(null, "marca_registrar", { marca: id, nombre: b.nombre });
    return json({ ok: true, id });
  }
  if ((m = sub.match(/^\/marcas\/([\w-]+)(\/.*)?$/))) {
    const id = m[1], resto = m[2] || "", rol = await rolMarca(id);
    const k = await env.DB.prepare("SELECT * FROM wc_marcas WHERE id = ?").bind(id).first();
    if (!k) return json({ error: "Esa marca no existe." }, 404);
    if (!rol) return json({ error: "No eres parte de esta marca." }, 403);
    const puedeAdmin = rol === "summit" || rol === "admin";
    if (resto === "" && M === "GET") {
      const { results: mi } = await env.DB.prepare("SELECT email, rol, por, at FROM wc_miembros WHERE marca = ? ORDER BY at").bind(id).all();
      const { results: so } = await env.DB.prepare("SELECT * FROM wc_solicitudes WHERE marca = ? ORDER BY id DESC").bind(id).all();
      const es = await env.DB.prepare("SELECT espacio, activo FROM wc_espacios WHERE marca = ?").bind(id).first();
      let d = {}; try { d = JSON.parse(k.data || "{}"); } catch {}
      return json({ marca: { id, nombre: k.nombre, giro: k.giro, categoria: k.categoria, data: d, por: k.por, at: k.at, actualizado: k.actualizado }, rol, miembros: await conCuenta(mi), solicitudes: so, espacio: es?.espacio || null });
    }
    if (resto === "" && M === "POST") {
      const b = limpiarMarca(await request.json().catch(() => ({})));
      if (!b.nombre) return json({ error: "Escribe el nombre de la marca." }, 400);
      let antes = {}; try { antes = JSON.parse(k.data || "{}"); } catch {}
      await env.DB.prepare("UPDATE wc_marcas SET nombre = ?, giro = ?, categoria = ?, data = ?, actualizado = ? WHERE id = ?").bind(b.nombre, b.giro, b.categoria, JSON.stringify(b.data), Date.now(), id).run();
      await anotar(null, "marca_editar", { marca: id, antes: { nombre: k.nombre, giro: k.giro, categoria: k.categoria, ...antes }, despues: { nombre: b.nombre, giro: b.giro, categoria: b.categoria, ...b.data } });
      return json({ ok: true });
    }
    // el logo de la marca (catálogo): mismo almacenamiento que los espacios, en wbs/m-<marca>/
    if (resto === "/archivo" && M === "POST") {
      if (!env.MEDIA) return json({ error: "El almacenamiento no está disponible." }, 500);
      if (!(await limit(env, "wcarch:" + me.id, 200, 3600e3))) return json({ error: "Demasiados archivos seguidos. Espera un rato." }, 429);
      const tipo = (request.headers.get("Content-Type") || "").split(";")[0].toLowerCase();
      const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[tipo];
      if (!ext) return json({ error: "Sube una imagen JPG, PNG o WebP." }, 400);
      const n = +(request.headers.get("Content-Length") || 0);
      if (!n || n > MAX_IMG) return json({ error: "La imagen pesa más de 8 MB." }, 413);
      const nombre = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}.${ext}`;
      await env.MEDIA.put(`wbs/m-${id}/${nombre}`, request.body, { httpMetadata: { contentType: tipo } });
      return json({ ok: true, url: `/api/wellness/archivo/m-${id}/${nombre}` });
    }
    if (resto === "/miembros") {
      if (!puedeAdmin) return json({ error: "Solo los administradores de la marca manejan su equipo." }, 403);
      const b = await request.json().catch(() => ({})), e = correo(b.email);
      if (!CORREO.test(e)) return json({ error: "Escribe un correo válido." }, 400);
      if (M === "POST") {
        const r = b.rol === "admin" ? "admin" : "editor";
        const antes = await env.DB.prepare("SELECT rol FROM wc_miembros WHERE marca = ? AND email = ?").bind(id, e).first();
        await env.DB.prepare("INSERT OR REPLACE INTO wc_miembros (marca, email, rol, por, at) VALUES (?, ?, ?, ?, ?)").bind(id, e, r, email, Date.now()).run();
        await anotar(null, antes ? "miembro_rol" : "miembro_agregar", { marca: id, email: e, rol: r, antes: antes?.rol || null });
        return json({ ok: true });
      }
      if (M === "DELETE") {
        if (e === email && rol !== "summit") {
          const { results } = await env.DB.prepare("SELECT email FROM wc_miembros WHERE marca = ? AND rol = 'admin'").bind(id).all();
          if (results.length <= 1) return json({ error: "Eres el único administrador de la marca: agrega a otro antes de salirte." }, 400);
        }
        const r = await env.DB.prepare("DELETE FROM wc_miembros WHERE marca = ? AND email = ?").bind(id, e).run();
        if (r.meta?.changes) await anotar(null, "miembro_quitar", { marca: id, email: e });
        return json({ ok: true });
      }
    }
    return json({ error: "No existe" }, 404);
  }

  // ---- solicitudes de espacio: la marca la hace desde la plataforma, el Summit la aprueba y le asigna el stand ----
  if (sub === "/solicitudes" && M === "GET") {
    const base = `SELECT s.*, k.nombre AS marca_nombre, k.giro AS marca_giro, u.name AS user_name FROM wc_solicitudes s LEFT JOIN wc_marcas k ON k.id = s.marca LEFT JOIN users u ON u.id = s.user_id`;
    const { results } = puede("espacios") ? await env.DB.prepare(`${base} ORDER BY s.estado = 'pendiente' DESC, s.id DESC LIMIT 500`).all()
      : await env.DB.prepare(`${base} WHERE s.marca IN (SELECT marca FROM wc_miembros WHERE email = ?) ORDER BY s.id DESC LIMIT 100`).bind(email).all();
    return json({ solicitudes: results });
  }
  if (sub === "/solicitudes" && M === "POST") {
    if (!(await limit(env, "wcsol:" + me.id, 10, 86400e3))) return json({ error: "Ya enviaste varias solicitudes hoy." }, 429);
    const b = await request.json().catch(() => ({})), id = String(b.marca || ""), paquete = String(b.paquete || ""), espa = b.espacio ? String(b.espacio) : null;
    const rol = await rolMarca(id);
    if (rol !== "admin" && rol !== "summit") return json({ error: "Solo un administrador de la marca puede solicitar un espacio." }, 403);
    const k = await env.DB.prepare("SELECT nombre FROM wc_marcas WHERE id = ?").bind(id).first();
    if (!k) return json({ error: "Esa marca no existe." }, 404);
    if (!PAQ.has(paquete)) return json({ error: "Elige el tipo de espacio." }, 400);
    if (espa && (!ESPACIOS.has(espa) || TIPO[espa] !== paquete)) return json({ error: "Ese espacio no es de ese tipo." }, 400);
    if (!b.terminos) return json({ error: "Para enviar la solicitud acepta los términos." }, 400);
    if (await env.DB.prepare("SELECT 1 FROM wc_solicitudes WHERE marca = ? AND estado = 'pendiente'").bind(id).first()) return json({ error: "Esta marca ya tiene una solicitud pendiente. Espera la respuesta o cancélala." }, 400);
    const mensaje = largo(b.mensaje, 1000), now = Date.now();
    const r = await env.DB.prepare("INSERT INTO wc_solicitudes (marca, paquete, espacio, mensaje, email, user_id, at, estado, terminos) VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente', ?)").bind(id, paquete, espa, mensaje, email, me.id, now, now).run();
    const sid = r.meta?.last_row_id;
    await anotar(espa, "solicitud_nueva", { solicitud: sid, marca: id, paquete, espacio: espa });
    const texto = `Solicitud de espacio\nMarca: ${k.nombre}\nTipo: ${NOMBRE_PAQ[paquete]}${espa ? `\nEspacio que le interesa: ${espa}` : ""}${mensaje ? `\n\n${mensaje}` : ""}`;
    await alBuzon(me.id, "v", texto);
    await correoA(await admins(), `Solicitud de espacio: ${k.nombre}`, `<p><b>${k.nombre}</b> solicita un <b>${NOMBRE_PAQ[paquete]}</b>${espa ? ` (espacio ${espa})` : ""} en el Wellness Business Summit.</p>${mensaje ? `<p>${mensaje.replace(/[<>&]/g, "")}</p>` : ""}<p>Revísala en https://vorticevr.mx/wbs/panel/#t=solicitudes</p>`);
    return json({ ok: true, id: sid });
  }
  if ((m = sub.match(/^\/solicitudes\/(\d+)\/(resolver|cancelar)$/)) && M === "POST") {
    const so = await env.DB.prepare("SELECT s.*, k.nombre AS marca_nombre FROM wc_solicitudes s LEFT JOIN wc_marcas k ON k.id = s.marca WHERE s.id = ?").bind(+m[1]).first();
    if (!so) return json({ error: "Esa solicitud no existe." }, 404);
    if (so.estado !== "pendiente") return json({ error: "Esa solicitud ya se resolvió." }, 400);
    const b = await request.json().catch(() => ({})), now = Date.now();
    if (m[2] === "cancelar") {
      const rol = await rolMarca(so.marca); if (rol !== "admin" && rol !== "summit") return json({ error: "Solo un administrador de la marca." }, 403);
      await env.DB.prepare("UPDATE wc_solicitudes SET estado = 'cancelada', resuelto_por = ?, resuelto_at = ? WHERE id = ?").bind(email, now, so.id).run();
      await anotar(so.espacio, "solicitud_cancelar", { solicitud: so.id, marca: so.marca });
      return json({ ok: true });
    }
    if (!puede("espacios")) return json({ error: "Solo quien asigna los espacios." }, 403);
    const estado = b.estado === "aprobada" ? "aprobada" : "rechazada", nota = largo(b.nota, 1000);
    let espa = null;
    if (estado === "aprobada") {
      espa = String(b.espacio || so.espacio || "");
      if (!ESPACIOS.has(espa)) return json({ error: "Elige el espacio que le vas a asignar." }, 400);
      const r = await asignarMarca(espa, so.marca); if (r.error) return json(r, 400);
    }
    await env.DB.prepare("UPDATE wc_solicitudes SET estado = ?, espacio = COALESCE(?, espacio), resuelto_por = ?, resuelto_at = ?, nota = ? WHERE id = ?").bind(estado, espa, email, now, nota, so.id).run();
    await anotar(espa || so.espacio, estado === "aprobada" ? "solicitud_aprobar" : "solicitud_rechazar", { solicitud: so.id, marca: so.marca, espacio: espa, nota });
    const msj = estado === "aprobada"
      ? `¡Tu solicitud fue aprobada! ${so.marca_nombre} ya tiene su ${NOMBRE_PAQ[TIPO[espa]]} (espacio ${espa}). Entra al panel para subir tu contenido: https://vorticevr.mx/wbs/panel/${nota ? `\n\n${nota}` : ""}`
      : `Revisamos tu solicitud de espacio para ${so.marca_nombre} y por ahora no la pudimos aprobar.${nota ? `\n\n${nota}` : ""}`;
    if (so.user_id) await alBuzon(so.user_id, "b", msj);
    if (so.email) await correoA(so.email, estado === "aprobada" ? `Tu espacio en el Wellness Business Summit` : `Tu solicitud en el Wellness Business Summit`, `<p>${msj.replace(/[<>&]/g, "").replace(/\n/g, "<br>")}</p>`);
    return json({ ok: true });
  }

  // ---- catálogo de usuarios registrados al Summit (con su tarjeta) ----
  if (sub === "/usuarios" && M === "GET") {
    if (!puede("informes")) return json({ error: "Solo administradores del Summit." }, 403);
    const { results } = await env.DB.prepare(`SELECT t.user_id, t.data, t.permiso, t.rol, t.at, u.email, u.name, u.handle,
        (SELECT GROUP_CONCAT(marca) FROM wc_miembros WHERE email = u.email) AS marcas,
        (SELECT MAX(at) FROM wc_ev WHERE user_id = t.user_id) AS ultima, (SELECT COUNT(DISTINCT dia) FROM wc_ev WHERE user_id = t.user_id) AS dias
      FROM wc_tarjetas t JOIN users u ON u.id = t.user_id ORDER BY t.at DESC LIMIT 5000`).all();
    const lista = results.map((r) => { let d = {}; try { d = JSON.parse(r.data); } catch {}
      return { id: r.user_id, email: r.email, cuenta: r.name || r.handle || "", nombre: d.nombre || "", whatsapp: d.whatsapp || "", pais: d.pais || "", empresa: d.empresa || "", cargo: d.cargo || "", perfil: d.perfil || "",
        interes: d.interes || (r.rol === "marca" ? "marca" : "visitar"), permiso: !!r.permiso, registro: r.at, ultima: r.ultima || null, dias: r.dias || 0, marcas: r.marcas ? r.marcas.split(",") : [] }; });
    if (url_.searchParams.get("csv")) {
      await anotar(null, "usuarios_descargar", { n: lista.length });
      const f = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`, fecha = (t) => (t ? new Date(t - MX).toISOString().slice(0, 16).replace("T", " ") : "");
      const csv = "\ufeff" + ["nombre,correo,whatsapp,pais,empresa,cargo,perfil,interes,comparte,marcas,dias,registro,ultima_visita", ...lista.map((u) => [u.nombre || u.cuenta, u.email, u.whatsapp, u.pais, u.empresa, u.cargo, u.perfil, u.interes, u.permiso ? "sí" : "no", u.marcas.join(" | "), u.dias, fecha(u.registro), fecha(u.ultima)].map(f).join(","))].join("\r\n");
      return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="usuarios-wbs.csv"', "Cache-Control": "no-store" } });
    }
    return json({ usuarios: lista });
  }


  // ---- todos los espacios (solo admins del Summit) ----
  if (sub === "/espacios" && M === "GET") {
    if (!puede("espacios")) return json({ error: "Solo administradores del Summit." }, 403);
    const [{ results: esp }, { results: eq }] = await Promise.all([
      env.DB.prepare("SELECT e.espacio, e.data, e.activo, e.at, e.por, e.marca, k.nombre AS marca_nombre FROM wc_espacios e LEFT JOIN wc_marcas k ON k.id = e.marca").all(),
      env.DB.prepare(`SELECT espacio, email, rol, por, at FROM wc_equipo UNION ALL
        SELECT e.espacio, m.email, m.rol, m.por, m.at FROM wc_miembros m JOIN wc_espacios e ON e.marca = m.marca ORDER BY at`).all(),
    ]);
    const equipo = await conCuenta(eq);
    const out = [...ESPACIOS].map((id) => {
      const r = esp.find((x) => x.espacio === id); let d = {}; try { d = r ? JSON.parse(r.data) : {}; } catch {}
      return { id, tipo: TIPO[id], asignado: !!(r && (r.marca || equipo.some((x) => x.espacio === id))), activo: !!r?.activo, nombre: d.nombre || "", marca: r?.marca || null, marcaNombre: r?.marca_nombre || null, at: r?.at || null, por: r?.por || null, equipo: equipo.filter((x) => x.espacio === id) };
    });
    return json({ espacios: out });
  }

  // ---- un espacio ----
  if ((m = sub.match(/^\/espacios\/([\w-]+)(\/.*)?$/))) {
    const esp = m[1], resto = m[2] || "";
    if (!ESPACIOS.has(esp)) return json({ error: "Ese espacio no existe." }, 404);
    const rol = await rolEn(esp);
    if (!rol) return json({ error: "No tienes acceso a este espacio." }, 403);
    const puedeAdmin = rol === "summit" || rol === "admin";

    // asignar el espacio a una marca (admins del Summit): nombre y el correo de quien lo va a administrar
    if (resto === "/asignar" && M === "POST") {
      if (rol !== "summit") return json({ error: "Solo administradores del Summit." }, 403);
      const b = await request.json().catch(() => ({}));
      if (b.marca) { const r = await asignarMarca(esp, String(b.marca)); return json(r.error ? r : { ok: true }, r.error ? 400 : 200); }
      const e = correo(b.email), nombre = txt(b.nombre, 60);
      if (!nombre) return json({ error: "Escribe el nombre de la marca." }, 400);
      if (!CORREO.test(e)) return json({ error: "Escribe el correo de quien va a administrar el espacio." }, 400);
      const antes = await leerEspacio(esp);
      const data = { ...(antes?.data || {}), nombre };
      await env.DB.batch([
        env.DB.prepare("INSERT OR REPLACE INTO wc_espacios (espacio, data, activo, at, por) VALUES (?, ?, 1, ?, ?)").bind(esp, JSON.stringify(data), Date.now(), email),
        env.DB.prepare("INSERT OR REPLACE INTO wc_equipo (espacio, email, rol, por, at) VALUES (?, ?, 'admin', ?, ?)").bind(esp, e, email, Date.now()),
      ]);
      await anotar(esp, "espacio_asignar", { nombre, email: e, antes: antes?.data || null });
      return json({ ok: true });
    }
    // transmitir con la cámara desde el panel (Cloudflare Realtime, _wellness/rtc.js): el panel publica sus pistas en el SFU y
    // aquí las anuncia; repite el aviso cada 10 s mientras transmite. DELETE la apaga.
    if (resto === "/camara") {
      if (M === "GET") { const c = await env.DB.prepare("SELECT titulo, desde, at FROM wc_camara WHERE espacio = ?").bind(esp).first(); return json({ activo: rtcListo(env), puedeAdmin, alAire: !!c && c.at > Date.now() - CAMARA_VIVA, titulo: c?.titulo || "" }); }
      if (!puedeAdmin) return json({ error: "Solo los administradores del espacio transmiten." }, 403);
      if (M === "DELETE") { const c = await env.DB.prepare("DELETE FROM wc_camara WHERE espacio = ? RETURNING espacio").bind(esp).first(); if (c) await anotar(esp, "camara_fin", {}); return json({ ok: true }); }
      if (M === "POST") {
        if (!rtcListo(env)) return json({ error: "La cámara en vivo todavía no está activada en el Summit. Avísale a los organizadores." }, 503);
        const b = await request.json().catch(() => ({}));
        const sid = String(b.sid || ""), pistas = (Array.isArray(b.pistas) ? b.pistas : []).filter((p) => /^[\w-]{1,60}$/.test(p)).slice(0, 2);
        const s = await env.DB.prepare("SELECT user_id FROM wc_rtc_ses WHERE sid = ?").bind(sid).first();
        if (!s || s.user_id !== me.id || !pistas.length) return json({ error: "Esa conexión no es tuya." }, 403);
        const antes = await env.DB.prepare("SELECT sid, desde FROM wc_camara WHERE espacio = ?").bind(esp).first(), ahora = Date.now();
        const nueva = !antes || antes.sid !== sid;
        await env.DB.prepare("INSERT OR REPLACE INTO wc_camara (espacio, sid, pistas, titulo, desde, at, por) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(esp, sid, JSON.stringify(pistas), txt(b.titulo, 80), nueva ? ahora : antes.desde, ahora, email).run();
        if (nueva) await anotar(esp, "camara_inicio", { titulo: txt(b.titulo, 80) });
        return json({ ok: true });
      }
    }
    // transmitir en vivo: la entrada del espacio (liga y clave para OBS o el celular) y si está al aire
    if (resto === "/vivo" || resto === "/vivo/simular") {
      const ent = await env.DB.prepare("SELECT * FROM wc_vivo WHERE espacio = ?").bind(esp).first();
      const salida = (e) => e ? { estado: e.estado === "vivo" ? "vivo" : "apagado", titulo: e.titulo || "", desde: e.desde || null, ...(puedeAdmin ? { rtmps: e.rtmps, clave: e.clave } : {}) } : null;
      if (M === "GET") { const l = await enVivo(env); return json({ activo: streamListo(env) || streamSimulado(env), simulado: streamSimulado(env), puedeAdmin, entrada: salida(l.find((x) => x.espacio === esp) || ent) }); }
      if (!puedeAdmin) return json({ error: "Solo los administradores del espacio manejan la transmisión." }, 403);
      if (!streamListo(env) && !streamSimulado(env)) return json({ error: "La transmisión en vivo todavía no está activada en el Summit. Avísale a los organizadores." }, 503);
      const b = await request.json().catch(() => ({}));
      if (resto === "/vivo/simular") {
        if (!streamSimulado(env) || !ent) return json({ error: "Solo en pruebas." }, 400);
        await env.DB.prepare("UPDATE wc_vivo SET estado = ?, desde = ? WHERE espacio = ?").bind(b.on ? "vivo" : "apagado", b.on ? Date.now() : null, esp).run();
        return json({ ok: true });
      }
      if (M === "DELETE") {
        if (ent) { await borrarEntrada(env, ent.uid); await env.DB.prepare("DELETE FROM wc_vivo WHERE espacio = ?").bind(esp).run(); await anotar(esp, "vivo_borrar", {}); }
        return json({ ok: true });
      }
      if (M === "POST") {
        const titulo = txt(b.titulo, 80);
        if (b.accion === "titulo") {
          if (!ent) return json({ error: "Primero crea tu transmisión." }, 400);
          await env.DB.prepare("UPDATE wc_vivo SET titulo = ? WHERE espacio = ?").bind(titulo, esp).run();
          return json({ ok: true, entrada: salida({ ...ent, titulo }) });
        }
        // crear o cambiar la clave (la anterior deja de servir)
        if (!(await limit(env, "wcvivo:" + me.id, 20, 3600e3))) return json({ error: "Demasiados cambios seguidos. Espera un rato." }, 429);
        const datos = await leerEspacio(esp);
        let nueva; try { nueva = await crearEntrada(env, esp, datos?.data?.nombre); } catch (x) { return json({ error: "No se pudo crear la transmisión: " + x.message }, 502); }
        if (ent) await borrarEntrada(env, ent.uid);
        const now = Date.now();
        await env.DB.prepare("INSERT OR REPLACE INTO wc_vivo (espacio, uid, rtmps, clave, titulo, estado, desde, revisado, por, at) VALUES (?, ?, ?, ?, ?, 'apagado', NULL, 0, ?, ?)")
          .bind(esp, nueva.uid, nueva.rtmps, nueva.clave, titulo || ent?.titulo || "", email, now).run();
        await anotar(esp, ent ? "vivo_clave" : "vivo_crear", {});
        return json({ ok: true, entrada: salida({ rtmps: nueva.rtmps, clave: nueva.clave, titulo: titulo || ent?.titulo || "", estado: "apagado" }) });
      }
    }
    // liberar el espacio: queda sin marca y la isla vuelve a mostrar lo de ejemplo (lo de antes queda en la bitácora)
    if (resto === "/liberar" && M === "POST") {
      if (rol !== "summit") return json({ error: "Solo administradores del Summit." }, 403);
      const antes = await env.DB.prepare("SELECT data, marca FROM wc_espacios WHERE espacio = ?").bind(esp).first();
      const vv = await env.DB.prepare("SELECT uid FROM wc_vivo WHERE espacio = ?").bind(esp).first(); if (vv) await borrarEntrada(env, vv.uid);
      await env.DB.batch([env.DB.prepare("DELETE FROM wc_espacios WHERE espacio = ?").bind(esp), env.DB.prepare("DELETE FROM wc_equipo WHERE espacio = ?").bind(esp), env.DB.prepare("DELETE FROM wc_vivo WHERE espacio = ?").bind(esp)]);
      await anotar(esp, "espacio_liberar", { marca: antes?.marca || null, antes: antes?.data ? JSON.parse(antes.data) : null });
      return json({ ok: true });
    }
    // prender o apagar lo publicado (apagado: la isla vuelve a mostrar lo de ejemplo)
    if (resto === "/activo" && M === "POST") {
      if (rol !== "summit") return json({ error: "Solo administradores del Summit." }, 403);
      const b = await request.json().catch(() => ({}));
      const r = await env.DB.prepare("UPDATE wc_espacios SET activo = ? WHERE espacio = ?").bind(b.activo ? 1 : 0, esp).run();
      if (!r.meta?.changes) return json({ error: "El espacio aún no está asignado." }, 400);
      await anotar(esp, b.activo ? "espacio_publicar" : "espacio_ocultar", null);
      return json({ ok: true });
    }
    // leer y guardar el contenido
    if (resto === "" && M === "GET") {
      const r = await leerEspacio(esp);
      return json({ id: esp, rol, data: r?.data || null, activo: r ? r.activo : false, at: r?.at || null, por: r?.por || null });
    }
    if (resto === "" && M === "POST") {
      if (!(await limit(env, "wcpan:" + me.id, 120, 3600e3))) return json({ error: "Demasiados cambios seguidos. Espera un rato." }, 429);
      const b = await request.json().catch(() => ({})), nuevo = limpiarContenido(b.data || {});
      const antes = await leerEspacio(esp), data = { ...(antes?.data || {}), ...nuevo };
      const campos = Object.keys(nuevo).filter((k) => JSON.stringify(antes?.data?.[k]) !== JSON.stringify(nuevo[k]));
      if (!campos.length) return json({ ok: true, data, sinCambios: true });
      const at = Date.now();
      await env.DB.prepare("INSERT OR REPLACE INTO wc_espacios (espacio, data, activo, at, por) VALUES (?, ?, ?, ?, ?)").bind(esp, JSON.stringify(data), antes ? (antes.activo ? 1 : 0) : 1, at, email).run();
      const ant = {}, des = {}; campos.forEach((k) => { ant[k] = antes?.data?.[k] ?? null; des[k] = nuevo[k]; });
      await anotar(esp, "contenido", { campos, antes: ant, despues: des });
      return json({ ok: true, data, at });
    }
    // subir un archivo (imagen o video): el cuerpo es el archivo tal cual
    if (resto === "/archivo" && M === "POST") {
      if (!env.MEDIA) return json({ error: "El almacenamiento no está disponible." }, 500);
      if (!(await limit(env, "wcarch:" + me.id, 200, 3600e3))) return json({ error: "Demasiados archivos seguidos. Espera un rato." }, 429);
      const tipo = (request.headers.get("Content-Type") || "").split(";")[0].toLowerCase();
      const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm" }[tipo];
      if (!ext) return json({ error: "Sube imágenes JPG, PNG o WebP, o videos MP4 o WebM." }, 400);
      const n = +(request.headers.get("Content-Length") || 0), tope = tipo.startsWith("video") ? MAX_VID : MAX_IMG;
      if (!n) return json({ error: "El archivo está vacío." }, 400);
      if (n > tope) return json({ error: tipo.startsWith("video") ? "El video pesa más de 95 MB. Compártelo más ligero (1080p, H.264)." : "La imagen pesa más de 8 MB." }, 413);
      const nombre = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}.${ext}`;
      await env.MEDIA.put(`wbs/${esp}/${nombre}`, request.body, { httpMetadata: { contentType: tipo } });
      const u = `/api/wellness/archivo/${esp}/${nombre}`;
      await anotar(esp, "archivo", { url: u, tipo, bytes: n, campo: txt(url_.searchParams.get("campo"), 40) || null });
      return json({ ok: true, url: u });
    }
    // el equipo del espacio: el de su marca registrada o el asignado a mano
    if (resto === "/equipo") {
      const T = await equipoDe(esp);
      if (M === "GET") {
        const { results } = await env.DB.prepare(`SELECT email, rol, por, at FROM ${T.t} WHERE ${T.k} = ? ORDER BY at`).bind(T.v).all();
        const mk = T.t === "wc_miembros" ? await env.DB.prepare("SELECT nombre FROM wc_marcas WHERE id = ?").bind(T.v).first() : null;
        return json({ equipo: await conCuenta(results), puedeAdmin, marca: T.t === "wc_miembros" ? T.v : null, marcaNombre: mk?.nombre || null });
      }
      if (!puedeAdmin) return json({ error: "Solo los administradores del espacio manejan el equipo." }, 403);
      const b = await request.json().catch(() => ({})), e = correo(b.email);
      if (!CORREO.test(e)) return json({ error: "Escribe un correo válido." }, 400);
      if (M === "POST") {
        const r = b.rol === "admin" ? "admin" : "editor";
        const antes = await env.DB.prepare(`SELECT rol FROM ${T.t} WHERE ${T.k} = ? AND email = ?`).bind(T.v, e).first();
        await env.DB.prepare(`INSERT OR REPLACE INTO ${T.t} (${T.k}, email, rol, por, at) VALUES (?, ?, ?, ?, ?)`).bind(T.v, e, r, email, Date.now()).run();
        await anotar(esp, antes ? "equipo_rol" : "equipo_agregar", { email: e, rol: r, antes: antes?.rol || null, marca: T.t === "wc_miembros" ? T.v : undefined });
        return json({ ok: true });
      }
      if (M === "DELETE") {
        if (e === email && rol !== "summit") {
          const { results } = await env.DB.prepare(`SELECT email FROM ${T.t} WHERE ${T.k} = ? AND rol = 'admin'`).bind(T.v).all();
          if (results.length <= 1) return json({ error: "Eres el único administrador: agrega a otro antes de salirte." }, 400);
        }
        const r = await env.DB.prepare(`DELETE FROM ${T.t} WHERE ${T.k} = ? AND email = ?`).bind(T.v, e).run();
        if (r.meta?.changes) await anotar(esp, "equipo_quitar", { email: e });
        return json({ ok: true });
      }
    }
    // informes del espacio
    if (resto === "/informes" && M === "GET") {
      if (!puedeAdmin) return json({ error: "Los informes los ven los administradores del espacio." }, 403);
      return json(await informeEspacio(env, esp, +url_.searchParams.get("dias") || 30));
    }
    // contactos (la base de datos de la marca): solo los que tienen el permiso prendido
    if (resto === "/contactos" && M === "GET") {
      if (!puedeAdmin) return json({ error: "Los contactos los ven los administradores del espacio." }, 403);
      const { results } = await env.DB.prepare(`SELECT c.user_id, c.primera, c.ultima, c.veces, c.producto, c.origen, t.data, u.email AS cuenta
        FROM wc_contactos c JOIN wc_tarjetas t ON t.user_id = c.user_id AND t.permiso = 1 LEFT JOIN users u ON u.id = c.user_id
        WHERE c.espacio = ? ORDER BY c.ultima DESC LIMIT 5000`).bind(esp).all();
      // lo que hizo cada uno en el espacio: visitas, tiempo y lo que tocó
      const { results: act } = await env.DB.prepare(`SELECT user_id, SUM(tipo = 'entrada') AS visitas, COUNT(DISTINCT CASE WHEN tipo = 'entrada' THEN dia END) AS dias,
        SUM(CASE WHEN tipo = 'tiempo' THEN ms ELSE 0 END) AS ms, GROUP_CONCAT(DISTINCT CASE WHEN tipo = 'clic' AND clic = 'producto' THEN p END) AS productos
        FROM wc_ev WHERE marca = ? AND user_id IS NOT NULL GROUP BY user_id`).bind(esp).all();
      const A = Object.fromEntries(act.map((r) => [r.user_id, r]));
      const lista = results.map((r) => { let d = {}; try { d = JSON.parse(r.data); } catch {} const a = A[r.user_id] || {};
        return { nombre: d.nombre || "", correo: d.correo || r.cuenta || "", whatsapp: d.whatsapp || "", pais: d.pais || "", empresa: d.empresa || "", cargo: d.cargo || "", perfil: d.perfil || "",
          primera: r.primera, ultima: r.ultima, veces: r.veces, origen: r.origen, visitas: a.visitas || 0, dias: a.dias || 0, ms: a.ms || 0,
          productos: [...new Set([...(a.productos ? a.productos.split(",") : []), ...(r.producto ? [r.producto] : [])])].slice(0, 20) }; });
      if (url_.searchParams.get("csv")) {
        await anotar(esp, "contactos_descargar", { n: lista.length });
        const cols = ["nombre", "correo", "whatsapp", "pais", "empresa", "cargo", "perfil", "visitas", "dias", "minutos", "productos", "primera", "ultima"];
        const f = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`, fecha = (t) => (t ? new Date(t - MX).toISOString().slice(0, 16).replace("T", " ") : "");
        const csv = "﻿" + [cols.join(","), ...lista.map((c) => [c.nombre, c.correo, c.whatsapp, c.pais, c.empresa, c.cargo, c.perfil, c.visitas, c.dias, Math.round(c.ms / 60000), c.productos.join(" | "), fecha(c.primera), fecha(c.ultima)].map(f).join(","))].join("\r\n");
        return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="contactos-${esp}.csv"`, "Cache-Control": "no-store" } });
      }
      return json({ contactos: lista });
    }
    // la bitácora del espacio
    if (resto === "/bitacora" && M === "GET") {
      if (!puedeAdmin) return json({ error: "La bitácora la ven los administradores del espacio." }, 403);
      const { results } = await env.DB.prepare("SELECT id, at, email, espacio, accion, detalle FROM wc_bitacora WHERE espacio = ? ORDER BY id DESC LIMIT 300").bind(esp).all();
      return json({ bitacora: results.map(bit) });
    }
    return json({ error: "No existe" }, 404);
  }

  // ---- bitácora de todo el Summit ----
  if (sub === "/bitacora" && M === "GET") {
    if (!puede("informes")) return json({ error: "Solo administradores del Summit." }, 403);
    const esp = url_.searchParams.get("espacio");
    const { results } = esp ? await env.DB.prepare("SELECT id, at, email, espacio, accion, detalle FROM wc_bitacora WHERE espacio = ? ORDER BY id DESC LIMIT 500").bind(esp).all()
      : await env.DB.prepare("SELECT id, at, email, espacio, accion, detalle FROM wc_bitacora ORDER BY id DESC LIMIT 500").all();
    return json({ bitacora: results.map(bit) });
  }
  // regresar el contenido a como estaba antes de un cambio (queda registrado como un cambio más)
  if ((m = sub.match(/^\/bitacora\/(\d+)\/restaurar$/)) && M === "POST") {
    const e = await env.DB.prepare("SELECT espacio, accion, detalle FROM wc_bitacora WHERE id = ?").bind(+m[1]).first();
    if (!e || e.accion !== "contenido") return json({ error: "Ese cambio no se puede regresar." }, 400);
    const rol = await rolEn(e.espacio);
    if (rol !== "summit" && rol !== "admin") return json({ error: "Solo administradores." }, 403);
    let d = {}; try { d = JSON.parse(e.detalle); } catch {}
    const antes = await leerEspacio(e.espacio), data = { ...(antes?.data || {}) };
    for (const [k, v] of Object.entries(d.antes || {})) { if (v === null) delete data[k]; else data[k] = v; }
    await env.DB.prepare("UPDATE wc_espacios SET data = ?, at = ?, por = ? WHERE espacio = ?").bind(JSON.stringify(data), Date.now(), email, e.espacio).run();
    const ant = {}; Object.keys(d.antes || {}).forEach((k) => (ant[k] = antes?.data?.[k] ?? null));
    await anotar(e.espacio, "contenido", { campos: Object.keys(d.antes || {}), antes: ant, despues: d.antes, restaura: +m[1] });
    return json({ ok: true, data });
  }
  // informes del Summit completo
  if (sub === "/informes" && M === "GET") {
    if (!puede("informes")) return json({ error: "Solo administradores del Summit." }, 403);
    return json(await informeSummit(env, +url_.searchParams.get("dias") || 30));
  }
  return json({ error: "No existe" }, 404);
}

function bit(r) { let d = null; try { d = r.detalle ? JSON.parse(r.detalle) : null; } catch {} return { id: r.id, at: r.at, email: r.email, espacio: r.espacio, accion: r.accion, detalle: d }; }

// ---------- informes ----------
const CANALES = new Set(["3d", "web", "portada"]);
// por canal (14 dic 2026, César: "así sabremos cuál prefiere la gente"): personas, sesiones, tiempo, clics y marcas visitadas
const SQL_CANAL = `SELECT COALESCE(canal, '3d') AS canal, COUNT(DISTINCT v) AS visitantes, COUNT(DISTINCT CASE WHEN user_id IS NOT NULL THEN v END) AS conCuenta,
  SUM(tipo = 'sesion') AS sesiones, SUM(CASE WHEN tipo = 'tiempo' THEN ms ELSE 0 END) AS ms, SUM(tipo = 'clic') AS clics,
  SUM(tipo = 'entrada' AND marca IS NOT NULL) AS visitasMarcas, COUNT(DISTINCT CASE WHEN tipo = 'entrada' AND marca IS NOT NULL THEN v END) AS visitanMarcas`;
// la tarjeta que llega desde la web trae origen «web» o «web-producto»
const CANAL_CONTACTO = "CASE WHEN origen LIKE 'web%' THEN 'web' ELSE '3d' END";
function porCanal(filas, contactos) {
  const out = {};
  for (const c of ["3d", "web", "portada"]) {
    const x = filas.find((f) => f.canal === c) || {};
    out[c] = { visitantes: x.visitantes || 0, conCuenta: x.conCuenta || 0, sesiones: x.sesiones || 0, ms: x.ms || 0, clics: x.clics || 0,
      visitasMarcas: x.visitasMarcas || 0, visitanMarcas: x.visitanMarcas || 0, contactos: contactos.find((f) => f.canal === c)?.n || 0,
      promedioPersona: x.visitantes ? (x.ms || 0) / x.visitantes : 0 };
  }
  return out;
}
const desdeDias = (dias) => Date.now() - Math.max(1, Math.min(365, dias)) * DIA;
async function visitantesSummit(env, desde) {
  return (await env.DB.prepare("SELECT COUNT(DISTINCT v) AS n FROM wc_ev WHERE at >= ?").bind(desde).first()).n || 0;
}
async function informeEspacio(env, esp, dias) {
  const desde = desdeDias(dias), q = (sql, ...b) => env.DB.prepare(sql).bind(...b);
  const [tot, reg, porDia, clics, prods, origen, lugares, contactos, summit] = await Promise.all([
    q(`SELECT SUM(tipo = 'entrada') AS entradas, COUNT(DISTINCT CASE WHEN tipo = 'entrada' THEN v END) AS visitantes,
      SUM(CASE WHEN tipo = 'tiempo' THEN ms ELSE 0 END) AS ms, COUNT(DISTINCT CASE WHEN tipo = 'entrada' AND user_id IS NOT NULL THEN v END) AS conCuenta
      FROM wc_ev WHERE marca = ? AND at >= ?`, esp, desde).first(),
    q(`SELECT COUNT(*) AS n FROM (SELECT v FROM wc_ev WHERE marca = ? AND at >= ? AND tipo = 'entrada' GROUP BY v HAVING COUNT(DISTINCT dia) > 1)`, esp, desde).first(),
    q(`SELECT dia, SUM(tipo = 'entrada') AS entradas, COUNT(DISTINCT CASE WHEN tipo = 'entrada' THEN v END) AS visitantes, SUM(CASE WHEN tipo = 'tiempo' THEN ms ELSE 0 END) AS ms
      FROM wc_ev WHERE marca = ? AND at >= ? GROUP BY dia ORDER BY dia`, esp, desde).all(),
    q("SELECT clic, COUNT(*) AS n, COUNT(DISTINCT v) AS personas FROM wc_ev WHERE marca = ? AND at >= ? AND tipo = 'clic' GROUP BY clic ORDER BY n DESC", esp, desde).all(),
    q("SELECT p, COUNT(*) AS n, COUNT(DISTINCT v) AS personas FROM wc_ev WHERE marca = ? AND at >= ? AND tipo = 'clic' AND p IS NOT NULL GROUP BY p ORDER BY n DESC LIMIT 15", esp, desde).all(),
    q("SELECT tz, COUNT(DISTINCT v) AS n FROM wc_ev WHERE marca = ? AND at >= ? AND tipo = 'entrada' GROUP BY tz ORDER BY n DESC LIMIT 15", esp, desde).all(),
    q("SELECT lugar, SUM(tipo = 'entrada') AS entradas, SUM(CASE WHEN tipo = 'tiempo' THEN ms ELSE 0 END) AS ms FROM wc_ev WHERE marca = ? AND at >= ? AND lugar IS NOT NULL GROUP BY lugar ORDER BY entradas DESC", esp, desde).all(),
    q("SELECT COUNT(*) AS n FROM wc_contactos c JOIN wc_tarjetas t ON t.user_id = c.user_id AND t.permiso = 1 WHERE c.espacio = ?", esp).first(),
    visitantesSummit(env, desde),
  ]);
  const [canales, contactosCanal] = await Promise.all([
    q(`${SQL_CANAL} FROM wc_ev WHERE marca = ? AND at >= ? GROUP BY 1`, esp, desde).all(),
    q(`SELECT ${CANAL_CONTACTO} AS canal, COUNT(*) AS n FROM wc_contactos c JOIN wc_tarjetas t ON t.user_id = c.user_id AND t.permiso = 1 WHERE c.espacio = ? GROUP BY 1`, esp).all(),
  ]);
  const ent = tot.entradas || 0, vis = tot.visitantes || 0;
  return {
    dias, desde, visitantesSummit: summit, entradas: ent, visitantes: vis, conCuenta: tot.conCuenta || 0, regresan: reg.n || 0,
    porcentaje: summit ? vis / summit : 0, ms: tot.ms || 0, promedioVisita: ent ? (tot.ms || 0) / ent : 0, promedioPersona: vis ? (tot.ms || 0) / vis : 0,
    porDia: porDia.results, clics: clics.results, productos: prods.results, origen: origen.results, lugares: lugares.results, contactos: contactos.n || 0,
    canales: porCanal(canales.results, contactosCanal.results),
  };
}
async function informeSummit(env, dias) {
  const desde = desdeDias(dias), q = (sql, ...b) => env.DB.prepare(sql).bind(...b);
  const [tot, reg, porDia, marcas, lugares, origen, clics, contactos] = await Promise.all([
    q(`SELECT COUNT(DISTINCT v) AS visitantes, COUNT(DISTINCT CASE WHEN user_id IS NOT NULL THEN v END) AS conCuenta, SUM(tipo = 'sesion') AS sesiones,
      SUM(CASE WHEN tipo = 'tiempo' THEN ms ELSE 0 END) AS ms FROM wc_ev WHERE at >= ?`, desde).first(),
    q("SELECT COUNT(*) AS n FROM (SELECT v FROM wc_ev WHERE at >= ? GROUP BY v HAVING COUNT(DISTINCT dia) > 1)", desde).first(),
    q("SELECT dia, COUNT(DISTINCT v) AS visitantes, SUM(tipo = 'sesion') AS sesiones, SUM(CASE WHEN tipo = 'tiempo' THEN ms ELSE 0 END) AS ms FROM wc_ev WHERE at >= ? GROUP BY dia ORDER BY dia", desde).all(),
    q(`SELECT marca, SUM(tipo = 'entrada') AS entradas, COUNT(DISTINCT CASE WHEN tipo = 'entrada' THEN v END) AS visitantes, SUM(CASE WHEN tipo = 'tiempo' THEN ms ELSE 0 END) AS ms,
      SUM(tipo = 'clic') AS clics FROM wc_ev WHERE at >= ? AND marca IS NOT NULL GROUP BY marca ORDER BY visitantes DESC`, desde).all(),
    q("SELECT lugar, SUM(tipo = 'entrada') AS entradas, COUNT(DISTINCT CASE WHEN tipo = 'entrada' THEN v END) AS visitantes, SUM(CASE WHEN tipo = 'tiempo' THEN ms ELSE 0 END) AS ms FROM wc_ev WHERE at >= ? AND lugar IS NOT NULL GROUP BY lugar ORDER BY visitantes DESC LIMIT 60", desde).all(),
    q("SELECT tz, COUNT(DISTINCT v) AS n FROM wc_ev WHERE at >= ? GROUP BY tz ORDER BY n DESC LIMIT 20", desde).all(),
    q("SELECT clic, COUNT(*) AS n, COUNT(DISTINCT v) AS personas FROM wc_ev WHERE at >= ? AND tipo = 'clic' GROUP BY clic ORDER BY n DESC", desde).all(),
    q("SELECT espacio, COUNT(*) AS n FROM wc_contactos GROUP BY espacio").all(),
  ]);
  const [canales, ambos, puertas, contactosCanal] = await Promise.all([
    q(`${SQL_CANAL} FROM wc_ev WHERE at >= ? GROUP BY 1`, desde).all(),
    q("SELECT COUNT(*) AS n FROM (SELECT v FROM wc_ev WHERE at >= ? AND COALESCE(canal, '3d') IN ('3d', 'web') GROUP BY v HAVING COUNT(DISTINCT COALESCE(canal, '3d')) > 1)", desde).first(),
    q("SELECT clic, COUNT(DISTINCT v) AS personas FROM wc_ev WHERE at >= ? AND canal = 'portada' AND tipo = 'clic' GROUP BY clic", desde).all(),
    q(`SELECT ${CANAL_CONTACTO} AS canal, COUNT(*) AS n FROM wc_contactos WHERE ultima >= ? GROUP BY 1`, desde).all(),
  ]);
  const vis = tot.visitantes || 0, C = Object.fromEntries(contactos.results.map((r) => [r.espacio, r.n]));
  return {
    dias, desde, visitantes: vis, conCuenta: tot.conCuenta || 0, sesiones: tot.sesiones || 0, regresan: reg.n || 0, ms: tot.ms || 0, promedioPersona: vis ? (tot.ms || 0) / vis : 0,
    porDia: porDia.results, marcas: marcas.results.map((r) => ({ ...r, porcentaje: vis ? r.visitantes / vis : 0, contactos: C[r.marca] || 0 })), lugares: lugares.results, origen: origen.results, clics: clics.results,
    canales: porCanal(canales.results, contactosCanal.results), ambos: ambos.n || 0,
    puertas: Object.fromEntries(puertas.results.map((x) => [String(x.clic || "").replace("puerta_", ""), x.personas])),
  };
}
