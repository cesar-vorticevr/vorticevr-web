// Voz y cámara en vivo del Wellness Business Summit con Cloudflare Realtime (SFU de WebRTC). 14 dic 2026, César: "usaremos
// cloudflare realtime para que podamos platicar entre todos nosotros" y "Transmitir con mi cámara" en los locales.
// - El navegador habla WebRTC directo con Cloudflare; aquí solo se pasa la negociación (la llave de la app no sale del servidor):
//   POST /api/wellness/rtc/sesion, POST /rtc/<sid>/tracks, PUT /rtc/<sid>/renegotiate, PUT /rtc/<sid>/close.
// - Salas de voz (/rtc/voz): cada quien avisa cada ~4 s en qué sala está (la zona de la isla donde anda) y qué pista publica;
//   recibe a los demás de su sala. Máximo 30 por sala: si se llena, se abre la sala 2, 3… del mismo lugar.
// - Hablar pide la cuenta de Vórtice VR; escuchar una cámara no (la isla la ve cualquiera).
// - La cámara de un local la anuncia el panel (_wellness/panel.js, /espacios/<id>/camara) y sale en /api/wellness/vivo.
// Secretos: REALTIME_APP_ID y REALTIME_APP_TOKEN (Cloudflare → Realtime → SFU → crear app). Sin ellos responde 503.
// Tablas: wc_rtc_ses (quién abrió cada sesión), wc_voz (quién está en qué sala).

export const POR_SALA = 30;
const VIVO_VOZ = 12e3;
const SALA = /^[\w:.-]{2,60}$/;

let listo = false;
async function migrar(env) {
  if (listo) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_rtc_ses (sid TEXT PRIMARY KEY, user_id INTEGER, ip TEXT, at INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS wc_voz (user_id INTEGER PRIMARY KEY, sala TEXT NOT NULL, sid TEXT, pista TEXT, nombre TEXT, habla INTEGER DEFAULT 0, at INTEGER)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS wc_voz_sala ON wc_voz (sala, at)"),
  ]);
  listo = true;
}
export const rtcListo = (env) => !!(env.REALTIME_APP_ID && env.REALTIME_APP_TOKEN);
async function sfu(env, ruta, metodo, cuerpo) {
  // pruebas locales (DEV_CODES y la app «prueba»): respuestas de mentira, sin llamar a Cloudflare
  if (env.DEV_CODES && env.REALTIME_APP_ID === "prueba") {
    if (ruta === "/sessions/new") return { status: 201, j: { sessionId: "prueba-" + crypto.randomUUID(), sessionDescription: { type: "answer", sdp: "v=0" } } };
    return { status: 200, j: { tracks: (cuerpo?.tracks || []).map((t, i) => ({ ...t, mid: String(i + 1) })), sessionDescription: { type: "answer", sdp: "v=0" } } };
  }
  const r = await fetch(`https://rtc.live.cloudflare.com/v1/apps/${env.REALTIME_APP_ID}${ruta}`, {
    method: metodo, headers: { Authorization: `Bearer ${env.REALTIME_APP_TOKEN}`, "Content-Type": "application/json" }, body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, j };
}
const nombreDe = (me) => String(me.name || me.handle || "Visitante").trim().slice(0, 40);

export async function rtcApi(request, env, ctx, url, path, me, h) {
  if (!path.startsWith("/api/wellness/rtc")) return null;
  const { json, limit } = h, M = request.method, sub = path.slice("/api/wellness/rtc".length) || "/";
  if (sub === "/estado" && M === "GET") return json({ activo: rtcListo(env), porSala: POR_SALA });
  if (!rtcListo(env)) return json({ error: "La voz y la cámara en vivo todavía no están activadas en el Summit." }, 503);
  await migrar(env);
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  let m;

  // ---- una sesión nueva del SFU (una por navegador y por uso: voz o ver una cámara)
  if (sub === "/sesion" && M === "POST") {
    if (!(await limit(env, "wcrtc:" + (me ? "u" + me.id : ip), me ? 60 : 30, 3600e3))) return json({ error: "Demasiadas conexiones seguidas. Espera un rato." }, 429);
    const b = await request.json().catch(() => ({}));
    const r = await sfu(env, "/sessions/new", "POST", b.sessionDescription ? { sessionDescription: b.sessionDescription } : undefined);
    if (r.status >= 300 || !r.j.sessionId) return json({ error: "No se pudo conectar con el servidor de voz." }, 502);
    await env.DB.prepare("INSERT INTO wc_rtc_ses (sid, user_id, ip, at) VALUES (?, ?, ?, ?)").bind(r.j.sessionId, me ? me.id : null, ip, Date.now()).run();
    // de vez en cuando se borran las sesiones de más de un día
    if (Math.random() < 0.02) ctx.waitUntil(env.DB.prepare("DELETE FROM wc_rtc_ses WHERE at < ?").bind(Date.now() - 864e5).run());
    return json({ sessionId: r.j.sessionId, sessionDescription: r.j.sessionDescription || null });
  }

  // ---- pistas y negociación de una sesión: solo quien la abrió
  if ((m = sub.match(/^\/([\w-]{8,80})\/(tracks|renegotiate|close)$/))) {
    const sid = m[1], acc = m[2];
    const s = await env.DB.prepare("SELECT user_id, ip FROM wc_rtc_ses WHERE sid = ?").bind(sid).first();
    if (!s || (s.user_id ? !me || me.id !== s.user_id : s.ip !== ip)) return json({ error: "Esa conexión no es tuya." }, 403);
    const b = await request.json().catch(() => ({}));
    if (acc === "tracks" && M === "POST") {
      const pistas = Array.isArray(b.tracks) ? b.tracks.slice(0, 24) : [];
      if (!pistas.length) return json({ error: "Faltan las pistas." }, 400);
      if (pistas.some((t) => t.location === "local") && !me) return json({ error: "Para hablar o transmitir entra con tu cuenta de Vórtice VR." }, 401);
      const r = await sfu(env, `/sessions/${sid}/tracks/new`, "POST", { sessionDescription: b.sessionDescription, tracks: pistas });
      return json(r.j, r.status);
    }
    if (acc === "renegotiate" && M === "PUT") { const r = await sfu(env, `/sessions/${sid}/renegotiate`, "PUT", { sessionDescription: b.sessionDescription }); return json(r.j, r.status); }
    if (acc === "close" && M === "PUT") { const r = await sfu(env, `/sessions/${sid}/tracks/close`, "PUT", { tracks: b.tracks || [], sessionDescription: b.sessionDescription, force: !!b.force }); return json(r.j, r.status); }
    return json({ error: "No existe" }, 404);
  }

  // ---- salas de voz
  if (sub === "/voz") {
    if (!me) return json({ error: "Para platicar entra con tu cuenta de Vórtice VR." }, 401);
    if (M === "DELETE") { await env.DB.prepare("DELETE FROM wc_voz WHERE user_id = ?").bind(me.id).run(); return json({ ok: true }); }
    if (M !== "POST") return json({ error: "No existe" }, 404);
    if (!(await limit(env, "wcvoz:" + me.id, 1500, 3600e3))) return json({ error: "Demasiados avisos." }, 429);
    const b = await request.json().catch(() => ({}));
    const base = String(b.sala || ""); if (!SALA.test(base)) return json({ error: "Esa sala no existe." }, 400);
    const sid = /^[\w-]{8,80}$/.test(b.sid || "") ? b.sid : null, pista = /^[\w-]{1,60}$/.test(b.pista || "") ? b.pista : null;
    const ahora = Date.now(), desde = ahora - VIVO_VOZ;
    if (sid) { const s = await env.DB.prepare("SELECT user_id FROM wc_rtc_ses WHERE sid = ?").bind(sid).first(); if (!s || s.user_id !== me.id) return json({ error: "Esa conexión no es tuya." }, 403); }
    // la sala: la misma de antes si sigue siendo de este lugar; si no, la primera de este lugar con lugar
    const yo = await env.DB.prepare("SELECT sala FROM wc_voz WHERE user_id = ?").bind(me.id).first();
    let sala = yo && (yo.sala === base || yo.sala.startsWith(base + "#")) ? yo.sala : null;
    if (!sala) {
      const { results } = await env.DB.prepare("SELECT sala, COUNT(*) AS n FROM wc_voz WHERE (sala = ? OR sala LIKE ?) AND at > ? GROUP BY sala").bind(base, base + "#%", desde).all();
      const n = Object.fromEntries(results.map((r) => [r.sala, r.n]));
      for (let k = 1; k < 200 && !sala; k++) { const s = k === 1 ? base : `${base}#${k}`; if ((n[s] || 0) < POR_SALA) sala = s; }
    }
    await env.DB.prepare("INSERT OR REPLACE INTO wc_voz (user_id, sala, sid, pista, nombre, habla, at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(me.id, sala, sid, pista, nombreDe(me), b.habla ? 1 : 0, ahora).run();
    const { results } = await env.DB.prepare("SELECT user_id, sid, pista, nombre, habla FROM wc_voz WHERE sala = ? AND at > ? AND user_id != ? ORDER BY at DESC LIMIT ?").bind(sala, desde, me.id, POR_SALA).all();
    if (Math.random() < 0.01) ctx.waitUntil(env.DB.prepare("DELETE FROM wc_voz WHERE at < ?").bind(ahora - 3600e3).run());
    return json({ sala, numero: sala.includes("#") ? +sala.split("#")[1] : 1, gente: results.map((r) => ({ id: r.user_id, sid: r.sid, pista: r.pista, nombre: r.nombre, habla: !!r.habla })) });
  }
  return json({ error: "No existe" }, 404);
}
