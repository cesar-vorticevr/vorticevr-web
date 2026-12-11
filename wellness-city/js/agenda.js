// Agenda del Wellness Business Summit (11 dic 2026, César: "pantallas informativas que te digan sobre los eventos que hay
// agendados... a qué hora, hora México... que cambie de acuerdo a cada país").
// Cada evento se guarda UNA vez en hora de México (America/Mexico_City, UTC-6 todo el año desde 2022). De ahí se saca el
// instante exacto y cada visitante lo ve también en su hora, con la zona de su navegador: no hay que programar nada por país.
// En el demo junta los eventos diarios de EVENTOS (datos.js) y la agenda de ejemplo de cada marca; en la versión real los
// sube el organizador y cada marca desde su portal. Lo que pasa en el auditorio se transmite igual en el escenario chico.

export const TZ_MX = "America/Mexico_City";
const OFFSET_MX = 6;                 // horas que hay que sumar a la hora de México para llegar a UTC
const DURA = 60 * 60 * 1000;         // cada evento dura 1 h (para saber si está en vivo)
export const tuZona = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || TZ_MX; } catch { return TZ_MX; } };
// la zona de México del navegador cuenta como la misma (Monterrey, Mérida, Matamoros… con la misma hora)
export const mismaHora = (tz = tuZona()) => { const d = new Date(); return hora(d, tz) === hora(d, TZ_MX) && dia(d, tz) === dia(d, TZ_MX); };
const hora = (d, tz) => d.toLocaleTimeString("es-MX", { timeZone: tz, hour: "numeric", minute: "2-digit" });
const dia = (d, tz) => d.toLocaleDateString("es-MX", { timeZone: tz, weekday: "long", day: "numeric", month: "long" });
const diaCorto = (d, tz) => d.toLocaleDateString("es-MX", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
const ciudad = (tz) => tz.split("/").pop().replace(/_/g, " ");

// instante (ms) de un evento a `dias` de hoy (hoy en México) a la hora h de México (13.5 = 1:30 p. m.)
export function instanteMx(dias, h) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ_MX, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day + dias, Math.floor(h) + OFFSET_MX, Math.round((h % 1) * 60));
}
const ESCENARIOS = /auditorio|escenario/i;
// la lista ordenada de lo que viene (los próximos `dias`), con todo lo que se muestra ya en texto
export function agendaSummit(marcas, eventos, dias = 7) {
  const porId = (id) => marcas.find((m) => m.id === id) || null, lista = [];
  for (let d = 0; d < dias; d++) eventos.forEach((e) => lista.push({ t: instanteMx(d, e.h), titulo: e.titulo, marca: porId(e.marca), lugar: e.lugar }));
  marcas.forEach((m) => (m.agenda || []).forEach((e) => e.dia < dias && lista.push({ t: instanteMx(e.dia, e.h), titulo: e.titulo, marca: m, lugar: /local/i.test(e.lugar) ? `Local de ${m.nombre}` : e.lugar })));
  const ahora = Date.now();
  return lista.filter((e) => e.t + DURA > ahora).sort((a, b) => a.t - b.t).map((e) => textos(e));
}
// los textos de un evento: hora de México y, si es distinta, la de quien lo ve
export function textos(e, tz = tuZona()) {
  const d = new Date(e.t), ahora = Date.now(), hoyMx = dia(new Date(), TZ_MX), mananaMx = dia(new Date(ahora + 864e5), TZ_MX), dMx = dia(d, TZ_MX);
  const escenario = ESCENARIOS.test(e.lugar);
  return { ...e, vivo: e.t <= ahora && ahora < e.t + DURA,
    diaMx: dMx === hoyMx ? "Hoy" : dMx === mananaMx ? "Mañana" : cap(diaCorto(d, TZ_MX)), diaLargo: cap(dMx),
    horaMx: hora(d, TZ_MX), tuHora: mismaHora(tz) ? null : `${hora(d, tz)}${dia(d, tz) !== dMx ? ` del ${diaCorto(d, tz)}` : ""}`, tuCiudad: ciudad(tz),
    lugarTxt: escenario ? "Auditorio y escenario chico" : e.lugar, transmite: escenario };
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---------- la pantalla de la agenda en el mundo: un solo canvas para todas, pasa de página cada 9 s ----------
const POR_PAGINA = 4;
export function pintarAgenda(g, W, H, lista, pagina) {
  const k = W / 1024, f = (px, fam = "Jost", peso = 500, estilo = "") => `${estilo} ${peso} ${Math.round(px * k)}px ${fam}`;
  const fondo = g.createLinearGradient(0, 0, 0, H); fondo.addColorStop(0, "#fffaf1"); fondo.addColorStop(1, "#f3e6cf"); g.fillStyle = fondo; g.fillRect(0, 0, W, H);
  // marco de oro fino y rombos en las esquinas
  g.strokeStyle = "#c9a25a"; g.lineWidth = 3 * k; g.strokeRect(18 * k, 18 * k, W - 36 * k, H - 36 * k); g.lineWidth = 1 * k; g.strokeRect(26 * k, 26 * k, W - 52 * k, H - 52 * k);
  [[26, 26], [W / k - 26, 26], [26, H / k - 26], [W / k - 26, H / k - 26]].forEach(([x, y]) => { g.save(); g.translate(x * k, y * k); g.rotate(Math.PI / 4); g.fillStyle = "#c9a25a"; g.fillRect(-6 * k, -6 * k, 12 * k, 12 * k); g.restore(); });
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillStyle = "#a07a34"; g.font = f(19, "Cinzel", 600); g.fillText("W E L L N E S S   B U S I N E S S   S U M M I T", W / 2, 66 * k);
  g.fillStyle = "#2f2721"; g.font = f(46, "Cinzel", 600); g.fillText("Agenda", W / 2, 118 * k);
  const tz = tuZona(), otra = !mismaHora(tz);
  g.fillStyle = "#7d6a58"; g.font = f(23, "Cormorant Garamond", 600, "italic");
  g.fillText(otra ? `Hora de México · y en tu hora (${ciudad(tz)})` : "Hora de México", W / 2, 150 * k);
  const pags = Math.max(1, Math.ceil(lista.length / POR_PAGINA)), p = pagina % pags, filas = lista.slice(p * POR_PAGINA, p * POR_PAGINA + POR_PAGINA);
  const y0 = 168 * k, alto = 72 * k;
  if (!filas.length) { g.fillStyle = "#7d6a58"; g.font = f(30, "Cormorant Garamond", 600, "italic"); g.fillText("Pronto anunciaremos los siguientes eventos", W / 2, H / 2 + 20 * k); }
  filas.forEach((e, i) => {
    const y = y0 + i * (alto + 8 * k);
    g.fillStyle = e.vivo ? "rgba(201, 162, 90, .22)" : "rgba(255, 255, 255, .72)"; redondo(g, 48 * k, y, W - 96 * k, alto, 14 * k); g.fill();
    g.strokeStyle = "rgba(201, 162, 90, .55)"; g.lineWidth = 1.5 * k; g.stroke();
    // día y hora
    g.textAlign = "left"; g.fillStyle = "#a07a34"; g.font = f(17, "Cinzel", 600); g.fillText(e.vivo ? "EN VIVO" : e.diaMx.toUpperCase(), 70 * k, y + 30 * k);
    g.fillStyle = "#2f2721"; g.font = f(30, "Cinzel", 600); g.fillText(e.horaMx, 70 * k, y + 59 * k);
    if (e.vivo) { g.fillStyle = "#c0392b"; g.beginPath(); g.arc(160 * k, y + 24 * k, 6 * k, 0, 7); g.fill(); }
    // título, quién presenta y dónde
    const x = 300 * k, ancho = W - x - 70 * k;
    g.fillStyle = "#2f2721"; g.font = f(27, "Jost", 600); g.fillText(corta(g, e.titulo, ancho), x, y + 30 * k);
    g.font = f(20, "Jost", 500); g.fillStyle = e.marca?.color || "#7d6a58";
    const quien = e.marca ? `Presenta ${e.marca.nombre}` : "Wellness Business Summit";
    g.fillText(corta(g, `${quien} · ${e.lugarTxt}`, ancho), x, y + 58 * k);
    if (e.tuHora && otra) { g.textAlign = "right"; g.fillStyle = "#7d6a58"; g.font = f(18, "Jost", 500); g.fillText(`Tu hora: ${e.tuHora}`, W - 70 * k, y + 32 * k); }
  });
  // pie: páginas y la invitación a tocar
  g.textAlign = "center"; g.fillStyle = "#7d6a58"; g.font = f(21, "Cormorant Garamond", 600, "italic");
  g.fillText("Toca la pantalla para ver toda la agenda", W / 2, H - 34 * k);
  for (let i = 0; i < pags; i++) { g.fillStyle = i === p ? "#c9a25a" : "rgba(201, 162, 90, .35)"; g.beginPath(); g.arc(W / 2 + (i - (pags - 1) / 2) * 18 * k, H - 64 * k, 4.5 * k, 0, 7); g.fill(); }
}
function redondo(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function corta(g, t, ancho) { if (g.measureText(t).width <= ancho) return t; while (t.length > 3 && g.measureText(t + "…").width > ancho) t = t.slice(0, -1); return t + "…"; }
export const paginasAgenda = (lista) => Math.max(1, Math.ceil(lista.length / POR_PAGINA));
