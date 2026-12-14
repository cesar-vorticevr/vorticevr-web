// Buzón del Wellness Business Summit (/wbs/; 11 dic 2026, César: "un buzón donde toda la gente y marca
// pueda platicarnos por ahí y nosotros contestar por ahí también... no se pueden eliminar mensajes y se puede reportar o bloquear").
// Plan en WEED/docs/plan-social.md. Mismo espíritu que los mensajes entre cuentas (_mensajes/api.js):
// - Una conversación es entre UNA cuenta (el visitante) y UN buzón: el de una marca de la isla o el de los organizadores ("summit").
// - Solo el visitante empieza (una marca no le escribe primero a nadie: sin spam). Del lado del buzón contestan sus dueños
//   (wc_duenos, los asigna un admin) y, si el buzón no tiene dueño todavía o es "summit", los admins de Vórtice VR.
// - **Nadie borra ni edita un mensaje**; solo un admin lo oculta ("Mensaje ocultado por moderación").
// - Reportar (un mensaje o la conversación) y bloquear: el visitante bloquea a la marca y la marca al visitante; al buzón del
//   Summit no se le bloquea (ellos sí pueden bloquear a alguien). Desbloquea solo quien bloqueó.
// - El visitante no manda enlaces (los buzones sí). Límites por hora y por día.
// Tablas: wc_hilos, wc_msgs, wc_reportes, wc_duenos y wc_tarjetas (la tarjeta de cada cuenta, ver más abajo).

const MAX = 2000;
const LIM = { msgHora: 60, nuevosDia: 15, reportesDia: 10 };
// los buzones que existen: el de los organizadores y las marcas de la isla (WEED/wbs/js/datos.js)
export const BUZONES = new Set(["summit", "bosque", "sal", "yoga", "aroma", "raiz", "pulso", "sueno", "miel", "agua", "barro", "hoja", "lino", "fruta", "eco", "paso", "brisa", "cacao", "hamaca", "copal", "tropico", "telar", "rueda", "huerto", "libro", "fibra", "semilla", "selva", "luna", "mar", "maiz"]);

let listo = false;
async function migrar(env) {
  if (listo) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS wc_hilos (id INTEGER PRIMARY KEY AUTOINCREMENT, buzon TEXT NOT NULL, user_id INTEGER NOT NULL, created INTEGER,
      last_at INTEGER DEFAULT 0, last_lado TEXT, last_text TEXT, v_read INTEGER DEFAULT 0, b_read INTEGER DEFAULT 0, bloq_v INTEGER DEFAULT 0, bloq_b INTEGER DEFAULT 0, UNIQUE (buzon, user_id))`),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_hilos_user ON wc_hilos (user_id, last_at)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_hilos_buzon ON wc_hilos (buzon, last_at)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_msgs (id INTEGER PRIMARY KEY AUTOINCREMENT, hilo INTEGER NOT NULL, lado TEXT NOT NULL, autor INTEGER NOT NULL, body TEXT NOT NULL, at INTEGER, hidden INTEGER DEFAULT 0)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_msgs_hilo ON wc_msgs (hilo, id)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_reportes (id INTEGER PRIMARY KEY AUTOINCREMENT, hilo INTEGER NOT NULL, msg INTEGER, por INTEGER NOT NULL, lado TEXT, nota TEXT, at INTEGER, done INTEGER DEFAULT 0)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_duenos (buzon TEXT NOT NULL, user_id INTEGER NOT NULL, at INTEGER, PRIMARY KEY (buzon, user_id))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_tarjetas (user_id INTEGER PRIMARY KEY, data TEXT NOT NULL, permiso INTEGER DEFAULT 0, rol TEXT, at INTEGER)"),
  ]);
  listo = true;
}
const limpio = (t) => String(t || "").replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim().slice(0, MAX);
const ENLACE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|mx|net|org|io|co|me|ly|app|link|shop|store)\b)/i;

export async function buzonApi(request, env, ctx, url, path, me, h) {
  if (!path.startsWith("/api/wellness/buzon")) return null;
  const { json, limit, isAdmin } = h, M = request.method, admin = isAdmin(env, me);
  if (!me) return json({ error: "Entra con tu cuenta de Vórtice VR para usar el buzón.", login: true }, 401);
  await migrar(env);
  let m;
  const sub = path.slice("/api/wellness/buzon".length) || "/";

  // los buzones que yo contesto: los míos y, si soy admin, el del Summit y los que no tienen dueño
  async function misBuzones() {
    const { results } = await env.DB.prepare("SELECT buzon FROM wc_duenos WHERE user_id = ?").bind(me.id).all();
    const mios = new Set(results.map((r) => r.buzon));
    // los administradores de un espacio (panel, _wellness/panel.js) contestan el buzón de su marca
    try { const { results: eq } = await env.DB.prepare("SELECT espacio FROM wc_equipo WHERE email = ? AND rol = 'admin'").bind(String(me.email || "").toLowerCase()).all(); eq.forEach((r) => mios.add(r.espacio)); } catch {}
    if (admin) {
      mios.add("summit");
      const { results: con } = await env.DB.prepare("SELECT DISTINCT buzon FROM wc_duenos").all();
      const conDueno = new Set(con.map((r) => r.buzon));
      BUZONES.forEach((b) => { if (!conDueno.has(b)) mios.add(b); });
    }
    return mios;
  }
  // de qué lado estoy en esta conversación: "v" (soy el visitante) o "b" (contesto por el buzón)
  async function lado(t, como) {
    if (!t) return null;
    if (como && como !== "yo") return (await misBuzones()).has(t.buzon) && como === t.buzon ? "b" : null;
    return t.user_id === me.id ? "v" : null;
  }
  const salida = (t, l, nombre) => ({
    id: t.id, buzon: t.buzon, lado: l, last_at: t.last_at, last_text: (t.last_text || "").slice(0, 140), last_mio: t.last_lado === l,
    nuevo: !!t.last_at && t.last_lado !== l && t.last_at > (l === "v" ? t.v_read : t.b_read) || 0,
    bloqueadoPorMi: l === "v" ? !!t.bloq_v : !!t.bloq_b, meBloquearon: l === "v" ? !!t.bloq_b : !!t.bloq_v,
    visitante: l === "b" ? { id: t.user_id, name: nombre || "Visitante" } : undefined,
  });

  // ---- admin: reportes, ocultar un mensaje, dueños de los buzones
  if (sub.startsWith("/admin")) {
    if (!admin) return json({ error: "Solo organizadores." }, 403);
    if (sub === "/admin/reportes" && M === "GET") {
      const { results } = await env.DB.prepare(`SELECT r.*, t.buzon, t.user_id, u.name AS v_name, u.email AS v_email, p.name AS por_name, p.email AS por_email, g.body AS msg_body, g.lado AS msg_lado
        FROM wc_reportes r JOIN wc_hilos t ON t.id = r.hilo LEFT JOIN users u ON u.id = t.user_id LEFT JOIN users p ON p.id = r.por LEFT JOIN wc_msgs g ON g.id = r.msg
        ORDER BY r.done, r.at DESC LIMIT 200`).all();
      return json({ reportes: results });
    }
    if ((m = sub.match(/^\/admin\/reportes\/(\d+)$/)) && M === "POST") { await env.DB.prepare("UPDATE wc_reportes SET done = 1 WHERE id = ?").bind(+m[1]).run(); return json({ ok: true }); }
    if ((m = sub.match(/^\/admin\/hilo\/(\d+)$/)) && M === "GET") {
      const t = await env.DB.prepare("SELECT * FROM wc_hilos WHERE id = ?").bind(+m[1]).first(); if (!t) return json({ error: "No existe" }, 404);
      const { results } = await env.DB.prepare("SELECT * FROM wc_msgs WHERE hilo = ? ORDER BY id").bind(t.id).all();
      return json({ hilo: t, mensajes: results });
    }
    if ((m = sub.match(/^\/admin\/msg\/(\d+)$/)) && M === "POST") {
      const b = await request.json().catch(() => ({}));
      await env.DB.prepare("UPDATE wc_msgs SET hidden = ? WHERE id = ?").bind(b.hidden === false ? 0 : 1, +m[1]).run(); return json({ ok: true });
    }
    if (sub === "/admin/duenos" && M === "GET") {
      const { results } = await env.DB.prepare("SELECT d.buzon, d.user_id, u.email, u.name FROM wc_duenos d LEFT JOIN users u ON u.id = d.user_id ORDER BY d.buzon").all();
      return json({ duenos: results });
    }
    if (sub === "/admin/duenos" && (M === "POST" || M === "DELETE")) {
      const b = await request.json().catch(() => ({})), bz = String(b.buzon || "");
      if (!BUZONES.has(bz) || bz === "summit") return json({ error: "Esa marca no existe." }, 400);
      const u = await env.DB.prepare("SELECT id FROM users WHERE email = ? AND verified = 1").bind(String(b.email || "").trim().toLowerCase()).first();
      if (!u) return json({ error: "No hay una cuenta confirmada con ese correo." }, 404);
      await env.DB.prepare(M === "POST" ? "INSERT OR IGNORE INTO wc_duenos (buzon, user_id, at) VALUES (?, ?, ?)" : "DELETE FROM wc_duenos WHERE buzon = ? AND user_id = ? AND ? > 0").bind(bz, u.id, Date.now()).run();
      return json({ ok: true });
    }
    return json({ error: "No existe" }, 404);
  }

  // quién soy y qué buzones contesto
  if (sub === "/yo" && M === "GET") {
    const bz = [...(await misBuzones())];
    // los buzones que contesto donde alguien ya escribió (en «Marcas» solo salen esas)
    const { results } = bz.length ? await env.DB.prepare(`SELECT DISTINCT buzon FROM wc_hilos WHERE last_at > 0 AND buzon IN (${bz.map(() => "?").join(",")})`).bind(...bz).all() : { results: [] };
    return json({ yo: { id: me.id, name: me.name || me.handle || "", handle: me.handle || null }, admin, buzones: bz, conHilos: results.map((x) => x.buzon) });
  }
  // la tarjeta (11 dic 2026, César: para entrar al Summit hay que estar registrado y completar los datos que se pueden compartir).
  // Una por cuenta: nombre, correo, WhatsApp, país, empresa, cargo, perfil, el permiso de compartirla con las marcas y si entra
  // como visitante o como marca. Solo la ve su dueño; a una marca le llega cuando el visitante dio el permiso.
  if (sub === "/tarjeta" && M === "GET") {
    const r = await env.DB.prepare("SELECT data, permiso, rol, at FROM wc_tarjetas WHERE user_id = ?").bind(me.id).first();
    let t = null; if (r) { try { t = { ...JSON.parse(r.data), permiso: !!r.permiso, rol: r.rol, fecha: new Date(r.at).toISOString() }; } catch {} }
    return json({ cuenta: { name: me.name || "", email: me.email }, tarjeta: t });
  }
  if (sub === "/tarjeta" && M === "POST") {
    if (!(await limit(env, "wctar:" + me.id, 40, 3600e3))) return json({ error: "Demasiados cambios seguidos. Espera un rato." }, 429);
    const b = await request.json().catch(() => ({}));
    const txt = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);
    const d = { nombre: txt(b.nombre, 80), correo: txt(b.correo, 120).toLowerCase(), whatsapp: txt(b.whatsapp, 24), pais: txt(b.pais, 60), empresa: txt(b.empresa, 80), cargo: txt(b.cargo, 80), perfil: txt(b.perfil, 40) };
    if (!d.nombre) return json({ error: "Escribe tu nombre." }, 400);
    if (!d.correo && !d.whatsapp) return json({ error: "Deja al menos tu correo o tu WhatsApp." }, 400);
    if (d.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.correo)) return json({ error: "Revisa tu correo." }, 400);
    if (d.whatsapp && d.whatsapp.replace(/\D/g, "").length < 10) return json({ error: "Revisa tu WhatsApp (10 dígitos o más)." }, 400);
    // ¿tiene o representa una marca? (13 dic 2026: una cuenta por persona; ya no se elige visitante o marca al entrar)
    d.interes = ["visitar", "marca", "exponer"].includes(b.interes) ? b.interes : b.rol === "marca" ? "marca" : "visitar";
    const rol = d.interes === "visitar" ? "visitante" : "marca";
    await env.DB.prepare("INSERT OR REPLACE INTO wc_tarjetas (user_id, data, permiso, rol, at) VALUES (?, ?, ?, ?, ?)").bind(me.id, JSON.stringify(d), b.permiso ? 1 : 0, rol, Date.now()).run();
    return json({ ok: true, tarjeta: { ...d, permiso: !!b.permiso, rol } });
  }
  // cuántas conversaciones tienen algo nuevo: las mías y las de cada buzón que contesto
  if (sub === "/nuevos" && M === "GET") {
    const yo = await env.DB.prepare("SELECT COUNT(*) AS n FROM wc_hilos WHERE user_id = ? AND last_at > 0 AND last_lado = 'b' AND last_at > v_read AND bloq_v = 0").bind(me.id).first();
    const bz = [...(await misBuzones())], porBuzon = {};
    if (bz.length) {
      const { results } = await env.DB.prepare(`SELECT buzon, COUNT(*) AS n FROM wc_hilos WHERE buzon IN (${bz.map(() => "?").join(",")}) AND last_lado = 'v' AND last_at > b_read AND bloq_b = 0 GROUP BY buzon`).bind(...bz).all();
      results.forEach((r) => (porBuzon[r.buzon] = r.n));
    }
    return json({ yo: yo.n, buzones: porBuzon, total: yo.n + Object.values(porBuzon).reduce((a, n) => a + n, 0) });
  }
  // la lista: como visitante (como=yo) o como un buzón que contesto (como=<buzon>)
  if (sub === "/hilos" && M === "GET") {
    const como = url.searchParams.get("como") || "yo";
    if (como === "yo") {
      const { results } = await env.DB.prepare("SELECT * FROM wc_hilos WHERE user_id = ? AND last_at > 0 ORDER BY last_at DESC LIMIT 200").bind(me.id).all();
      return json({ hilos: results.map((t) => salida(t, "v")) });
    }
    if (!(await misBuzones()).has(como)) return json({ error: "No contestas por ese buzón." }, 403);
    const { results } = await env.DB.prepare("SELECT t.*, u.name AS v_name, u.handle AS v_handle FROM wc_hilos t LEFT JOIN users u ON u.id = t.user_id WHERE t.buzon = ? AND t.last_at > 0 ORDER BY t.last_at DESC LIMIT 300").bind(como).all();
    return json({ hilos: results.map((t) => salida(t, "b", t.v_name || t.v_handle)) });
  }
  // abrir (o preparar) mi conversación con un buzón; se crea con el primer mensaje
  if (sub === "/abrir" && M === "POST") {
    const b = await request.json().catch(() => ({})), bz = String(b.buzon || "");
    if (!BUZONES.has(bz)) return json({ error: "Ese buzón no existe." }, 404);
    const t = await env.DB.prepare("SELECT * FROM wc_hilos WHERE buzon = ? AND user_id = ?").bind(bz, me.id).first();
    return json({ hilo: t ? salida(t, "v") : { id: 0, buzon: bz, lado: "v", last_at: 0, last_text: "", nuevo: false, bloqueadoPorMi: false, meBloquearon: false } });
  }
  // los mensajes (?after=<id> solo los nuevos); leerlos marca la conversación como leída de mi lado
  if ((m = sub.match(/^\/hilos\/(\d+)$/)) && M === "GET") {
    const t = await env.DB.prepare("SELECT t.*, u.name AS v_name, u.handle AS v_handle FROM wc_hilos t LEFT JOIN users u ON u.id = t.user_id WHERE t.id = ?").bind(+m[1]).first();
    const l = await lado(t, url.searchParams.get("como"));
    if (!l) return json({ error: "No existe" }, 404);
    const after = +url.searchParams.get("after") || 0;
    const { results } = await env.DB.prepare("SELECT id, lado, body, at, hidden FROM wc_msgs WHERE hilo = ? AND id > ? ORDER BY id LIMIT 500").bind(t.id, after).all();
    await env.DB.prepare(`UPDATE wc_hilos SET ${l === "v" ? "v_read" : "b_read"} = ? WHERE id = ?`).bind(Date.now(), t.id).run();
    return json({ hilo: salida(t, l, t.v_name || t.v_handle), mensajes: results.map((x) => ({ id: x.id, mio: x.lado === l, at: x.at, ...(x.hidden ? { oculto: true } : { body: x.body }) })) });
  }
  // mandar: a una conversación (id) o la primera a un buzón (nuevo + buzon). Lo mandado no se borra ni se edita.
  if ((m = sub.match(/^\/hilos\/(\d+|nuevo)\/enviar$/)) && M === "POST") {
    const b = await request.json().catch(() => ({})), text = limpio(b.text);
    if (!text) return json({ error: "Escribe tu mensaje." }, 400);
    if (!(await limit(env, "wcb:" + me.id, LIM.msgHora, 3600e3))) return json({ error: "Mandaste muchos mensajes seguidos. Espera un rato." }, 429);
    let t, l;
    if (m[1] === "nuevo") {
      const bz = String(b.buzon || "");
      if (!BUZONES.has(bz)) return json({ error: "Ese buzón no existe." }, 404);
      t = await env.DB.prepare("SELECT * FROM wc_hilos WHERE buzon = ? AND user_id = ?").bind(bz, me.id).first();
      if (!t) {
        if (!(await limit(env, "wcbnew:" + me.id, LIM.nuevosDia, 864e5))) return json({ error: "Ya empezaste muchas conversaciones hoy. Intenta mañana." }, 429);
        await env.DB.prepare("INSERT OR IGNORE INTO wc_hilos (buzon, user_id, created) VALUES (?, ?, ?)").bind(bz, me.id, Date.now()).run();
        t = await env.DB.prepare("SELECT * FROM wc_hilos WHERE buzon = ? AND user_id = ?").bind(bz, me.id).first();
      }
      l = "v";
    } else {
      t = await env.DB.prepare("SELECT * FROM wc_hilos WHERE id = ?").bind(+m[1]).first();
      l = await lado(t, b.como);
      if (!l) return json({ error: "No existe" }, 404);
    }
    if (l === "v" && t.bloq_b) return json({ error: "No puedes escribir en esta conversación." }, 403);
    if (l === "b" && t.bloq_v) return json({ error: "Esta persona bloqueó a la marca." }, 403);
    if ((l === "v" && t.bloq_v) || (l === "b" && t.bloq_b)) return json({ error: "Bloqueaste esta conversación. Desbloquéala para escribir." }, 403);
    if (l === "v" && ENLACE.test(text)) return json({ error: "Por seguridad, en el buzón no se mandan enlaces." }, 400);
    const now = Date.now();
    const r = await env.DB.prepare("INSERT INTO wc_msgs (hilo, lado, autor, body, at) VALUES (?, ?, ?, ?, ?)").bind(t.id, l, me.id, text, now).run();
    await env.DB.prepare(`UPDATE wc_hilos SET last_at = ?, last_lado = ?, last_text = ?, ${l === "v" ? "v_read" : "b_read"} = ? WHERE id = ?`).bind(now, l, text.slice(0, 200), now, t.id).run();
    return json({ ok: true, hilo: t.id, mensaje: { id: r.meta.last_row_id, mio: true, at: now, body: text } });
  }
  // bloquear / desbloquear / reportar (un mensaje con msg, o la conversación)
  if ((m = sub.match(/^\/hilos\/(\d+)\/(bloquear|desbloquear|reportar)$/)) && M === "POST") {
    const b = await request.json().catch(() => ({}));
    const t = await env.DB.prepare("SELECT * FROM wc_hilos WHERE id = ?").bind(+m[1]).first();
    const l = await lado(t, b.como);
    if (!l) return json({ error: "No existe" }, 404);
    if (m[2] === "reportar") {
      if (!(await limit(env, "wcbrep:" + me.id, LIM.reportesDia, 864e5))) return json({ error: "Ya recibimos varios reportes tuyos hoy." }, 429);
      const msg = b.msg ? await env.DB.prepare("SELECT id FROM wc_msgs WHERE id = ? AND hilo = ?").bind(+b.msg, t.id).first() : null;
      await env.DB.prepare("INSERT INTO wc_reportes (hilo, msg, por, lado, nota, at) VALUES (?, ?, ?, ?, ?, ?)").bind(t.id, msg ? msg.id : null, me.id, l, String(b.nota || "").trim().slice(0, 500), Date.now()).run();
    } else {
      if (l === "v" && t.buzon === "summit") return json({ error: "Al buzón del Summit no se le bloquea; si algo está mal, repórtalo." }, 400);
      await env.DB.prepare(`UPDATE wc_hilos SET ${l === "v" ? "bloq_v" : "bloq_b"} = ? WHERE id = ?`).bind(m[2] === "bloquear" ? 1 : 0, t.id).run();
    }
    const t2 = await env.DB.prepare("SELECT * FROM wc_hilos WHERE id = ?").bind(t.id).first();
    return json({ ok: true, hilo: salida(t2, l) });
  }
  return json({ error: "No existe" }, 404);
}
