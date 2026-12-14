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
  for (let d = 0; d < dias; d++) eventos.forEach((e) => (e.dia === undefined || e.dia === d) && lista.push({ t: instanteMx(d, e.h), titulo: e.titulo, marca: porId(e.marca), lugar: e.lugar, video: e.video || "", dura: (e.dur || 0) * 6e4 || DURA }));
  marcas.forEach((m) => (m.agenda || []).forEach((e) => e.dia < dias && lista.push({ t: instanteMx(e.dia, e.h), titulo: e.titulo, marca: m, lugar: /local/i.test(e.lugar) ? `Local de ${m.nombre}` : e.lugar, video: e.video || "", dura: (e.dur || 0) * 6e4 || DURA })));
  const ahora = Date.now();
  return lista.filter((e) => e.t + e.dura > ahora).sort((a, b) => a.t - b.t).map((e) => textos(e));
}
// los textos de un evento: hora de México y, si es distinta, la de quien lo ve
export function textos(e, tz = tuZona()) {
  const d = new Date(e.t), ahora = Date.now(), hoyMx = dia(new Date(), TZ_MX), mananaMx = dia(new Date(ahora + 864e5), TZ_MX), dMx = dia(d, TZ_MX);
  const escenario = ESCENARIOS.test(e.lugar);
  return { ...e, vivo: e.t <= ahora && ahora < e.t + (e.dura || DURA),
    diaMx: dMx === hoyMx ? "Hoy" : dMx === mananaMx ? "Mañana" : cap(diaCorto(d, TZ_MX)), diaLargo: cap(dMx),
    horaMx: hora(d, TZ_MX), tuHora: mismaHora(tz) ? null : `${hora(d, tz)}${dia(d, tz) !== dMx ? ` del ${diaCorto(d, tz)}` : ""}`, tuCiudad: ciudad(tz),
    lugarTxt: escenario ? "Auditorio WBS y Escenario Wellness" : e.lugar, transmite: escenario };
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---------- la pantalla de la agenda en el mundo (11 dic 2026, César: "no se alcanza a ver... resaltar las que serán en ese momento") ----------
// Un solo canvas para todas. A la izquierda, en grande y con el color de la marca, lo que está en vivo o lo que sigue en el escenario;
// a la derecha, los 3 siguientes con letra grande, y cada 9 s los 3 que siguen (hasta 9). Pocas cosas y grandes, para leerse de lejos.
const POR_PAGINA = 3, MAX_LISTA = 9;
const destacadoDe = (lista) => lista.find((e) => e.vivo) || lista.find((e) => e.transmite) || lista[0] || null;
const restoDe = (lista) => { const d = destacadoDe(lista); return lista.filter((e) => e !== d).slice(0, MAX_LISTA); };
export const paginasAgenda = (lista) => Math.max(1, Math.ceil(restoDe(lista).length / POR_PAGINA));
export function pintarAgenda(g, W, H, lista, pagina) {
  const k = W / 1024, f = (px, fam = "Jost", peso = 500, estilo = "") => `${estilo} ${peso} ${Math.round(px * k)}px ${fam}`;
  const fondo = g.createLinearGradient(0, 0, 0, H); fondo.addColorStop(0, "#fffaf1"); fondo.addColorStop(1, "#f1e3c8"); g.fillStyle = fondo; g.fillRect(0, 0, W, H);
  g.strokeStyle = "#c9a25a"; g.lineWidth = 3 * k; g.strokeRect(14 * k, 14 * k, W - 28 * k, H - 28 * k);
  // encabezado compacto
  g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.fillStyle = "#2f2721"; g.font = f(40, "Cinzel", 600); g.fillText("Agenda", 44 * k, 74 * k);
  g.fillStyle = "#a07a34"; g.font = f(16, "Cinzel", 600); g.fillText("W E L L N E S S   B U S I N E S S   S U M M I T", 230 * k, 70 * k);
  const tz = tuZona(), otra = !mismaHora(tz);
  g.textAlign = "right"; g.fillStyle = "#7d6a58"; g.font = f(21, "Cormorant Garamond", 600, "italic"); g.fillText(otra ? `Hora de México · tu hora: ${ciudad(tz)}` : "Hora de México", W - 44 * k, 70 * k);
  const d = destacadoDe(lista), resto = restoDe(lista);
  if (!d) { g.textAlign = "center"; g.fillStyle = "#7d6a58"; g.font = f(34, "Cormorant Garamond", 600, "italic"); g.fillText("Pronto anunciaremos los siguientes eventos", W / 2, H / 2); return; }
  // --- destacado: tarjeta del color de la marca ---
  const cx = 44 * k, cy = 100 * k, cw = 440 * k, ch = 408 * k, col = d.marca?.color || "#a8813e";
  const gr = g.createLinearGradient(cx, cy, cx + cw, cy + ch); gr.addColorStop(0, col); gr.addColorStop(1, mezcla(col, "#1d150c", 0.35));
  g.fillStyle = gr; redondo(g, cx, cy, cw, ch, 26 * k); g.fill();
  g.strokeStyle = "rgba(255, 236, 190, .7)"; g.lineWidth = 2 * k; g.stroke();
  g.fillStyle = "rgba(255, 240, 205, .18)"; g.beginPath(); g.arc(cx + cw - 30 * k, cy + 30 * k, 120 * k, 0, 7); g.fill();
  g.textAlign = "left"; const px = cx + 30 * k;
  if (d.vivo) { g.fillStyle = "rgba(255,255,255,.22)"; redondo(g, px, cy + 26 * k, 150 * k, 38 * k, 19 * k); g.fill(); g.fillStyle = "#ff5a4a"; g.beginPath(); g.arc(px + 22 * k, cy + 45 * k, 8 * k, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = f(20, "Cinzel", 700); g.fillText("EN VIVO", px + 40 * k, cy + 52 * k); }
  else { g.fillStyle = "#fff3d6"; g.font = f(20, "Cinzel", 600); g.fillText(`LO QUE SIGUE · ${d.diaMx.toUpperCase()}`, px, cy + 52 * k); }
  g.fillStyle = "#fff"; g.font = f(74, "Cinzel", 600); g.fillText(d.horaMx, px, cy + 140 * k);
  if (d.tuHora && otra) { g.font = f(22, "Jost", 500); g.fillStyle = "#fff3d6"; g.fillText(`Tu hora: ${d.tuHora}`, px, cy + 172 * k); }
  g.fillStyle = "#fff"; g.font = f(38, "Jost", 600); const lineas = envolver(g, d.titulo, cw - 60 * k, 2); lineas.forEach((t, i) => g.fillText(t, px, cy + 232 * k + i * 46 * k));
  const yb = cy + 232 * k + lineas.length * 46 * k + 8 * k;
  g.fillStyle = "#fff3d6"; g.font = f(26, "Cormorant Garamond", 600, "italic"); g.fillText(corta(g, d.marca ? `Presenta ${d.marca.nombre}` : "Wellness Business Summit", cw - 60 * k), px, yb);
  g.fillStyle = "#fff"; g.font = f(22, "Jost", 500); g.fillText(corta(g, d.lugarTxt, cw - 60 * k), px, cy + ch - 28 * k);
  // --- los siguientes ---
  const pags = Math.max(1, Math.ceil(resto.length / POR_PAGINA)), p = pagina % pags, filas = resto.slice(p * POR_PAGINA, p * POR_PAGINA + POR_PAGINA);
  const lx = 512 * k, lw = W - lx - 44 * k, rh = 110 * k;
  g.fillStyle = "#8a6a32"; g.font = f(19, "Cinzel", 600); g.textAlign = "left"; g.fillText("D E S P U É S", lx, 120 * k);
  filas.forEach((e, i) => {
    const y = 136 * k + i * (rh + 9 * k), c = e.marca?.color || "#a8813e";
    g.fillStyle = e.vivo ? mezcla(c, "#ffffff", 0.82) : "rgba(255, 255, 255, .82)"; redondo(g, lx, y, lw, rh, 18 * k); g.fill();
    g.strokeStyle = "rgba(201, 162, 90, .5)"; g.lineWidth = 1.5 * k; g.stroke();
    g.fillStyle = c; redondo(g, lx, y, 10 * k, rh, 5 * k); g.fill();
    g.fillStyle = "#a07a34"; g.font = f(18, "Cinzel", 600); g.fillText(e.vivo ? "EN VIVO" : e.diaMx.toUpperCase(), lx + 30 * k, y + 32 * k);
    g.fillStyle = "#2f2721"; g.font = f(34, "Cinzel", 600); g.fillText(e.horaMx, lx + 30 * k, y + 72 * k);
    if (e.tuHora && otra) { g.fillStyle = "#7d6a58"; g.font = f(16, "Jost", 500); g.fillText(`tu hora ${e.tuHora}`.slice(0, 22), lx + 30 * k, y + 96 * k); }
    const tx = lx + 210 * k, tw = lw - 230 * k;
    g.fillStyle = "#2f2721"; g.font = f(28, "Jost", 600); envolver(g, e.titulo, tw, 2).forEach((t, j) => g.fillText(t, tx, y + 40 * k + j * 30 * k));
    g.fillStyle = mezcla(c, "#2f2721", 0.25); g.font = f(20, "Jost", 500); g.fillText(corta(g, e.marca ? e.marca.nombre : e.lugarTxt, tw), tx, y + 98 * k);
  });
  // pie
  g.textAlign = "center"; g.fillStyle = "#7d6a58"; g.font = f(21, "Cormorant Garamond", 600, "italic");
  g.fillText("Toca la pantalla para ver toda la agenda", lx + lw / 2, H - 34 * k);
  if (pags > 1) for (let i = 0; i < pags; i++) { g.fillStyle = i === p ? "#c9a25a" : "rgba(201, 162, 90, .35)"; g.beginPath(); g.arc(lx + lw / 2 + (i - (pags - 1) / 2) * 20 * k, H - 64 * k, 5 * k, 0, 7); g.fill(); }
}
function envolver(g, t, ancho, max) {
  const pal = t.split(" "), out = []; let l = "";
  for (const w of pal) { const p = l ? `${l} ${w}` : w; if (g.measureText(p).width > ancho && l) { out.push(l); l = w; } else l = p; }
  if (l) out.push(l);
  if (out.length > max) { out.length = max; out[max - 1] = corta(g, out[max - 1] + "…", ancho); }
  return out;
}
function mezcla(a, b, t) { const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const A = h(a), B = h(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`; }
function redondo(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function corta(g, t, ancho) { if (g.measureText(t).width <= ancho) return t; while (t.length > 3 && g.measureText(t + "…").width > ancho) t = t.slice(0, -1); return t.replace(/…$/, "") + "…"; }
