// Panel de administración del Wellness Business Summit (/wbs/panel/; 13 dic 2026, César: "quiero poder tener toda la administración
// de las marcas... dar acceso de administración a otros (solo no me pueden eliminar a mí), todos los cambios están registrados").
//
// Quién es quién:
// - Dueño: los correos de ADMIN_EMAILS (César). Nadie lo puede quitar.
// - Admin del Summit (wc_admins, por correo): todo lo del dueño menos quitarlo; agrega o quita otros admins, asigna espacios a
//   las marcas, edita cualquier espacio, ve todos los informes y la bitácora.
// - Equipo de un espacio (wc_equipo, por correo): «admin» edita, agrega gente a su equipo, ve los informes y los contactos de su
//   espacio; «editor» solo edita el contenido. Se invita por correo: si aún no tiene cuenta de Vórtice VR, el acceso le llega al
//   registrarse con ese correo.
// Un espacio es un lugar de la isla con el id de su marca de ejemplo (WEED/wbs/js/datos.js); su contenido (wc_espacios.data) se
// publica al instante y reemplaza, campo por campo, lo de ejemplo. Todo cambio queda en wc_bitacora con lo de antes y lo de
// después (se puede regresar a una versión anterior).
// Métricas (wc_ev): las manda la isla (js/metricas.js) en lotes. Contactos (wc_contactos): a qué marcas les llegó la tarjeta de
// cada cuenta; la marca solo los ve mientras el visitante tenga el permiso prendido (wc_tarjetas.permiso).
// Archivos de las marcas en R2: wbs/<espacio>/<nombre>, servidos en /api/wellness/archivo/<espacio>/<nombre> (con Range).
import { BUZONES } from "./buzon.js";

const ESPACIOS = new Set([...BUZONES].filter((b) => b !== "summit"));
const MB = 1024 * 1024, MAX_IMG = 8 * MB, MAX_VID = 95 * MB;
const DIA = 86400e3, MX = 6 * 3600e3;
const diaMx = (t) => new Date(t - MX).toISOString().slice(0, 10);
const correo = (s) => String(s || "").trim().toLowerCase();
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_contactos (espacio TEXT NOT NULL, user_id INTEGER NOT NULL, primera INTEGER, ultima INTEGER, veces INTEGER DEFAULT 1, producto TEXT, origen TEXT, PRIMARY KEY (espacio, user_id))"),
  ]);
  listo = true;
}

// ---------- contenido de un espacio: se limpia todo lo que manda el panel ----------
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").replace(/[ \t]+/g, " ").trim().slice(0, n);
const largo = (v, n) => String(v ?? "").replace(/\r/g, "").replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, n);
const url = (v) => { const s = String(v || "").trim(); return /^\/api\/wellness\/archivo\/[\w-]+\/[\w.-]+$/.test(s) || /^https:\/\/[^\s"'<>]+$/.test(s) ? s.slice(0, 500) : ""; };
const COLOR = /^#[0-9a-f]{6}$/i;
const ARREGLOS = new Set(["tienda", "videos", "doble", "medios"]);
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
  })).filter((e) => e.fecha && e.hora && e.titulo);
  if (d.contacto && typeof d.contacto === "object") {
    const c = d.contacto; o.contacto = { correo: txt(c.correo, 120), whatsapp: txt(c.whatsapp, 30), web: txt(c.web, 120), instagram: txt(c.instagram, 60) };
  }
  if (d.descripcion !== undefined) o.descripcion = largo(d.descripcion, 1500);
  return o;
}

export async function panelApi(request, env, ctx, url_, path, me, h) {
  if (!/^\/api\/wellness\/(marcas|archivo|eventos|contacto|panel)(\/|$)/.test(path)) return null;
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
    return new Response(JSON.stringify({ espacios, v }), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=20" } });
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
      st.push(env.DB.prepare("INSERT INTO wc_ev (at, dia, v, uid, user_id, tz, idioma, tipo, lugar, marca, clic, p, ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(at, diaMx(at), v, uid, me ? me.id : null, txt(e.tz, 48), txt(e.idioma, 16), tipo, txt(e.lugar, 60) || null, txt(e.marca, 30) || null, txt(e.clic, 30) || null, txt(e.p, 60) || null,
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
  const adminSummit = dueno || !!(await env.DB.prepare("SELECT 1 FROM wc_admins WHERE email = ?").bind(email).first());
  const rolEn = async (esp) => {
    if (adminSummit) return "summit";
    const r = await env.DB.prepare("SELECT rol FROM wc_equipo WHERE espacio = ? AND email = ?").bind(esp, email).first();
    return r ? r.rol : null;
  };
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
    const { results } = adminSummit ? { results: [] } : await env.DB.prepare("SELECT q.espacio, q.rol, e.data FROM wc_equipo q LEFT JOIN wc_espacios e ON e.espacio = q.espacio WHERE q.email = ? ORDER BY q.espacio").bind(email).all();
    const nombre = (d) => { try { return JSON.parse(d || "{}").nombre || ""; } catch { return ""; } };
    return json({ yo: { id: me.id, email, name: me.name || me.handle || "" }, summit: dueno ? "dueno" : adminSummit ? "admin" : null, espacios: results.map((r) => ({ id: r.espacio, rol: r.rol, nombre: nombre(r.data) })) });
  }

  // ---- admins del Summit (solo admins; al dueño no se le quita) ----
  if (sub === "/admins") {
    if (!adminSummit) return json({ error: "Solo administradores del Summit." }, 403);
    if (M === "GET") {
      const { results } = await env.DB.prepare("SELECT email, por, at FROM wc_admins ORDER BY at").all();
      const lista = [...duenos().map((e) => ({ email: e, dueno: true })), ...results.filter((r) => !duenos().includes(r.email))];
      return json({ admins: await conCuenta(lista) });
    }
    const b = await request.json().catch(() => ({})), e = correo(b.email);
    if (!CORREO.test(e)) return json({ error: "Escribe un correo válido." }, 400);
    if (M === "POST") {
      if (duenos().includes(e)) return json({ ok: true });
      await env.DB.prepare("INSERT OR IGNORE INTO wc_admins (email, por, at) VALUES (?, ?, ?)").bind(e, email, Date.now()).run();
      await anotar(null, "admin_agregar", { email: e }); return json({ ok: true });
    }
    if (M === "DELETE") {
      if (duenos().includes(e)) return json({ error: "Al dueño del Summit no se le puede quitar." }, 403);
      const r = await env.DB.prepare("DELETE FROM wc_admins WHERE email = ?").bind(e).run();
      if (r.meta?.changes) await anotar(null, "admin_quitar", { email: e });
      return json({ ok: true });
    }
  }

  // ---- todos los espacios (solo admins del Summit) ----
  if (sub === "/espacios" && M === "GET") {
    if (!adminSummit) return json({ error: "Solo administradores del Summit." }, 403);
    const [{ results: esp }, { results: eq }] = await Promise.all([
      env.DB.prepare("SELECT espacio, data, activo, at, por FROM wc_espacios").all(),
      env.DB.prepare("SELECT espacio, email, rol, por, at FROM wc_equipo ORDER BY at").all(),
    ]);
    const equipo = await conCuenta(eq);
    const out = [...ESPACIOS].map((id) => {
      const r = esp.find((x) => x.espacio === id); let d = {}; try { d = r ? JSON.parse(r.data) : {}; } catch {}
      return { id, asignado: !!r, activo: !!r?.activo, nombre: d.nombre || "", at: r?.at || null, por: r?.por || null, equipo: equipo.filter((x) => x.espacio === id) };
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
      const b = await request.json().catch(() => ({})), e = correo(b.email), nombre = txt(b.nombre, 60);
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
    // el equipo del espacio
    if (resto === "/equipo") {
      if (M === "GET") {
        const { results } = await env.DB.prepare("SELECT email, rol, por, at FROM wc_equipo WHERE espacio = ? ORDER BY at").bind(esp).all();
        return json({ equipo: await conCuenta(results), puedeAdmin });
      }
      if (!puedeAdmin) return json({ error: "Solo los administradores del espacio manejan el equipo." }, 403);
      const b = await request.json().catch(() => ({})), e = correo(b.email);
      if (!CORREO.test(e)) return json({ error: "Escribe un correo válido." }, 400);
      if (M === "POST") {
        const r = b.rol === "admin" ? "admin" : "editor";
        const antes = await env.DB.prepare("SELECT rol FROM wc_equipo WHERE espacio = ? AND email = ?").bind(esp, e).first();
        await env.DB.prepare("INSERT OR REPLACE INTO wc_equipo (espacio, email, rol, por, at) VALUES (?, ?, ?, ?, ?)").bind(esp, e, r, email, Date.now()).run();
        await anotar(esp, antes ? "equipo_rol" : "equipo_agregar", { email: e, rol: r, antes: antes?.rol || null });
        return json({ ok: true });
      }
      if (M === "DELETE") {
        if (e === email && rol !== "summit") {
          const { results } = await env.DB.prepare("SELECT email FROM wc_equipo WHERE espacio = ? AND rol = 'admin'").bind(esp).all();
          if (results.length <= 1) return json({ error: "Eres el único administrador del espacio: agrega a otro antes de salirte." }, 400);
        }
        const r = await env.DB.prepare("DELETE FROM wc_equipo WHERE espacio = ? AND email = ?").bind(esp, e).run();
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
    if (!adminSummit) return json({ error: "Solo administradores del Summit." }, 403);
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
    if (!adminSummit) return json({ error: "Solo administradores del Summit." }, 403);
    return json(await informeSummit(env, +url_.searchParams.get("dias") || 30));
  }
  return json({ error: "No existe" }, 404);
}

function bit(r) { let d = null; try { d = r.detalle ? JSON.parse(r.detalle) : null; } catch {} return { id: r.id, at: r.at, email: r.email, espacio: r.espacio, accion: r.accion, detalle: d }; }

// ---------- informes ----------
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
  const ent = tot.entradas || 0, vis = tot.visitantes || 0;
  return {
    dias, desde, visitantesSummit: summit, entradas: ent, visitantes: vis, conCuenta: tot.conCuenta || 0, regresan: reg.n || 0,
    porcentaje: summit ? vis / summit : 0, ms: tot.ms || 0, promedioVisita: ent ? (tot.ms || 0) / ent : 0, promedioPersona: vis ? (tot.ms || 0) / vis : 0,
    porDia: porDia.results, clics: clics.results, productos: prods.results, origen: origen.results, lugares: lugares.results, contactos: contactos.n || 0,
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
  const vis = tot.visitantes || 0, C = Object.fromEntries(contactos.results.map((r) => [r.espacio, r.n]));
  return {
    dias, desde, visitantes: vis, conCuenta: tot.conCuenta || 0, sesiones: tot.sesiones || 0, regresan: reg.n || 0, ms: tot.ms || 0, promedioPersona: vis ? (tot.ms || 0) / vis : 0,
    porDia: porDia.results, marcas: marcas.results.map((r) => ({ ...r, porcentaje: vis ? r.visitantes / vis : 0, contactos: C[r.marca] || 0 })), lugares: lugares.results, origen: origen.results, clics: clics.results,
  };
}
