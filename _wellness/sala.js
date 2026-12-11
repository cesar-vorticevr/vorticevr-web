// Chats en vivo del Wellness Business Summit (/wellness-city/; 11 dic 2026, César: "debe de haber un chat general de todos los de ese
// mundo en ese momento... y un chat general para los auditorios, es el mismo para los dos").
// - Dos salas: "isla" (todos los que están en la isla) y "auditorio" (auditorio y escenario chico, la misma plática).
// - Leer no pide cuenta: es lo que se está platicando ahora (últimas 6 h). Escribir sí: la cuenta de Vórtice VR.
// - Nadie borra ni edita; un admin oculta un mensaje o silencia una cuenta en el chat. Se reporta un mensaje.
// - Nadie manda enlaces. Límite de mensajes por minuto y por hora.
// - Quién está: cada visitante (uid anónimo del navegador) avisa cada ~30 s; se cuenta quién avisó en el último minuto.
// Tablas: wc_sala_msgs, wc_sala_rep, wc_sala_mudos, wc_presencia.

export const SALAS = new Set(["isla", "auditorio"]);
const MAX = 400, VENTANA = 6 * 3600e3, VIVO = 75e3;
const ENLACE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|mx|net|org|io|co|me|ly|app|link|shop|store|gg|tv)\b)/i;

let listo = false;
async function migrar(env) {
  if (listo) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_sala_msgs (id INTEGER PRIMARY KEY AUTOINCREMENT, sala TEXT NOT NULL, autor INTEGER NOT NULL, nombre TEXT, body TEXT NOT NULL, at INTEGER, hidden INTEGER DEFAULT 0)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_sala_msgs_sala ON wc_sala_msgs (sala, id)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_sala_rep (id INTEGER PRIMARY KEY AUTOINCREMENT, msg INTEGER NOT NULL, por INTEGER NOT NULL, nota TEXT, at INTEGER, done INTEGER DEFAULT 0)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_sala_mudos (user_id INTEGER PRIMARY KEY, at INTEGER, por INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_presencia (uid TEXT NOT NULL, sala TEXT NOT NULL, at INTEGER, PRIMARY KEY (uid, sala))"),
  ]);
  listo = true;
}
const limpio = (t) => String(t || "").replace(/\s+/g, " ").trim().slice(0, MAX);
const nombreDe = (me) => String(me.name || me.handle || "Visitante").trim().slice(0, 40);

export async function salaApi(request, env, ctx, url, path, me, h) {
  if (!path.startsWith("/api/wellness/sala")) return null;
  const { json, limit, isAdmin } = h, M = request.method, admin = !!me && isAdmin(env, me);
  await migrar(env);
  let m;
  const sub = path.slice("/api/wellness/sala".length) || "/";

  // ---- admin: reportes, ocultar, silenciar
  if (sub.startsWith("/admin")) {
    if (!admin) return json({ error: "Solo organizadores." }, 403);
    if (sub === "/admin/reportes" && M === "GET") {
      const { results } = await env.DB.prepare(`SELECT r.*, g.sala, g.body, g.nombre, g.autor, g.hidden, u.email AS autor_email, p.name AS por_name, p.email AS por_email
        FROM wc_sala_rep r JOIN wc_sala_msgs g ON g.id = r.msg LEFT JOIN users u ON u.id = g.autor LEFT JOIN users p ON p.id = r.por ORDER BY r.done, r.at DESC LIMIT 200`).all();
      return json({ reportes: results });
    }
    if ((m = sub.match(/^\/admin\/reportes\/(\d+)$/)) && M === "POST") { await env.DB.prepare("UPDATE wc_sala_rep SET done = 1 WHERE id = ?").bind(+m[1]).run(); return json({ ok: true }); }
    if ((m = sub.match(/^\/admin\/msg\/(\d+)$/)) && M === "POST") {
      const b = await request.json().catch(() => ({}));
      await env.DB.prepare("UPDATE wc_sala_msgs SET hidden = ? WHERE id = ?").bind(b.hidden === false ? 0 : 1, +m[1]).run(); return json({ ok: true });
    }
    if (sub === "/admin/silenciar" && M === "POST") {
      const b = await request.json().catch(() => ({})), u = +b.user_id; if (!u) return json({ error: "Falta la cuenta." }, 400);
      await env.DB.prepare(b.quitar ? "DELETE FROM wc_sala_mudos WHERE user_id = ? AND ? > 0 AND ? > 0" : "INSERT OR REPLACE INTO wc_sala_mudos (user_id, at, por) VALUES (?, ?, ?)").bind(u, Date.now(), me.id).run();
      return json({ ok: true });
    }
    return json({ error: "No existe" }, 404);
  }

  if (!(m = sub.match(/^\/(\w+)(\/\w+)?$/)) || !SALAS.has(m[1])) return json({ error: "Esa sala no existe." }, 404);
  const sala = m[1], acc = m[2] || "";

  // leer: lo de las últimas 6 h (o lo nuevo desde after) y cuántos están; con u= avisa que sigo aquí
  if (!acc && M === "GET") {
    const after = Math.max(0, +url.searchParams.get("after") || 0), ahora = Date.now(), uid = String(url.searchParams.get("u") || "").slice(0, 64);
    if (uid && url.searchParams.get("ping")) await env.DB.prepare("INSERT OR REPLACE INTO wc_presencia (uid, sala, at) VALUES (?, ?, ?)").bind(uid, sala, ahora).run();
    const { results } = await env.DB.prepare(after
      ? "SELECT id, autor, nombre, body, at, hidden FROM wc_sala_msgs WHERE sala = ? AND id > ? ORDER BY id LIMIT 100"
      : "SELECT * FROM (SELECT id, autor, nombre, body, at, hidden FROM wc_sala_msgs WHERE sala = ? AND at > ? ORDER BY id DESC LIMIT 80) ORDER BY id").bind(sala, after || ahora - VENTANA).all();
    const pres = await env.DB.prepare("SELECT COUNT(*) AS n FROM wc_presencia WHERE sala = ? AND at > ?").bind(sala, ahora - VIVO).first();
    const mudo = me ? !!(await env.DB.prepare("SELECT 1 FROM wc_sala_mudos WHERE user_id = ?").bind(me.id).first()) : false;
    return json({
      mensajes: results.map((g) => ({ id: g.id, nombre: g.nombre, body: g.hidden ? "" : g.body, oculto: !!g.hidden, at: g.at, mio: !!me && g.autor === me.id, autor: admin ? g.autor : undefined })),
      aqui: pres?.n || 0, yo: me ? { name: nombreDe(me) } : null, mudo, admin,
    });
  }
  if (!me) return json({ error: "Entra con tu cuenta de Vórtice VR para escribir en el chat.", login: true }, 401);

  if (acc === "/enviar" && M === "POST") {
    const b = await request.json().catch(() => ({})), text = limpio(b.text);
    if (!text) return json({ error: "Escribe algo." }, 400);
    if (ENLACE.test(text)) return json({ error: "En el chat no se mandan enlaces." }, 400);
    if (await env.DB.prepare("SELECT 1 FROM wc_sala_mudos WHERE user_id = ?").bind(me.id).first()) return json({ error: "Los organizadores pausaron tu participación en el chat." }, 403);
    if (!(await limit(env, "wcsm:" + me.id, 8, 60e3)) || !(await limit(env, "wcsh:" + me.id, 120, 3600e3))) return json({ error: "Vas muy rápido. Espera un momento." }, 429);
    const r = await env.DB.prepare("INSERT INTO wc_sala_msgs (sala, autor, nombre, body, at) VALUES (?, ?, ?, ?, ?) RETURNING id").bind(sala, me.id, nombreDe(me), text, Date.now()).first();
    return json({ ok: true, id: r.id });
  }
  if (acc === "/reportar" && M === "POST") {
    const b = await request.json().catch(() => ({})), id = +b.msg;
    const g = id && await env.DB.prepare("SELECT id FROM wc_sala_msgs WHERE id = ? AND sala = ?").bind(id, sala).first();
    if (!g) return json({ error: "No encontramos ese mensaje." }, 404);
    if (!(await limit(env, "wcsrep:" + me.id, 15, 864e5))) return json({ error: "Ya recibimos varios reportes tuyos hoy." }, 429);
    await env.DB.prepare("INSERT INTO wc_sala_rep (msg, por, nota, at) VALUES (?, ?, ?, ?)").bind(id, me.id, String(b.nota || "").slice(0, 500), Date.now()).run();
    return json({ ok: true });
  }
  return json({ error: "No existe" }, 404);
}
