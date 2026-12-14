// Programación de pantallas (14 dic 2026, César: "un administrador de videos por tiempo... este video lo pasas a tal hora o este
// canal, dejarlo agendado y que solito pase"). Se arma en el panel (Contenido → Programación de pantallas en cada local; pestaña
// «Programación» del Summit para el Auditorio y el Escenario) y se guarda en el servidor (_wellness/panel.js, limpiarPrograma).
// Cada renglón: { fecha ("" = todos los días), hora "HH:MM" de México, dur (min), pantalla, fuente (video subido o enlace de
// YouTube o Facebook), titulo, agenda }. Aquí se decide qué toca ahora en cada pantalla: si dos se enciman, gana el que empezó después.
// Todos ven lo mismo al mismo tiempo: el video subido se pone en el segundo que va desde su hora de inicio (sincronizar) y el de
// YouTube empieza donde va (start).
const MX = -6 * 3600e3;   // México sin horario de verano desde 2022 (igual que agenda.js)
export const esPropio = (u) => /^\/api\/wellness\/archivo\//.test(u || "");
// el inicio (ms) de un renglón en un día dado (fecha "YYYY-MM-DD" en México)
function inicioEn(fecha, hora) { const [y, mo, d] = fecha.split("-").map(Number), [h, mi] = hora.split(":").map(Number); return Date.UTC(y, mo - 1, d, h, mi) - MX; }
const fechaMx = (t) => new Date(t + MX).toISOString().slice(0, 10);
// cuánto dura un video subido (s): el que midió el panel (segs) o, si no, lo que diga el archivo (se pide una vez; 0 mientras llega)
const durs = new Map(); let verDur = 0;
// cambió la programación (la isla la vuelve a pedir cada 30 s, datos.js: refrescarProgramas): se olvida lo calculado
export function programaCambio() { verDur++; }
export function duracion(url, segs) {
  if (segs > 0) return segs;
  if (!durs.has(url)) {
    durs.set(url, 0);
    const v = document.createElement("video"); v.preload = "metadata"; v.muted = true;
    v.onloadedmetadata = () => { durs.set(url, isFinite(v.duration) ? v.duration : 0); verDur++; v.removeAttribute("src"); v.load(); };
    v.src = url;
  }
  return durs.get(url);
}
// Lo que toca ahora en una pantalla: { e, inicio, fin, subido, anuncio } o null. `toca(e)` dice si el renglón va en esa pantalla.
// (14 dic 2026, César: "si se empalman, que estén pasando una después de la otra alternadamente... que siempre salgan comerciales si el
// video no alcanza todo el espacio") Un enlace (YouTube, Facebook) al aire gana completo: suele ser una conferencia o algo en vivo. Los
// videos subidos que coinciden se turnan: uno completo, luego el otro; y si hay `anuncios` (Auditorio y Escenario), entre video y video
// entra un comercial que va rotando. Todo sale del reloj: desde que empezó el tramo ocupado se cuenta video por video, así todos ven lo
// mismo. Un video que ya empezó no se corta porque empiece otro: el nuevo entra en su turno. Sin duración conocida, el video llena su
// horario (se repite) como antes.
const cache = new WeakMap();
export function programaAhora(lista, toca, ahora = Date.now(), { anuncios = [] } = {}) {
  if (!lista?.length) return null;
  const clave = (toca.clave || "") + "|" + anuncios.map((a) => a.fuente).join(","), c = cache.get(lista)?.get(clave);
  if (c && c.ver === verDur && ahora >= c.desde && ahora < c.hasta) return c.r;
  const { r, prox } = calcular(lista, toca, ahora, anuncios);
  if (!cache.has(lista)) cache.set(lista, new Map());
  // se vuelve a calcular al terminar lo que pasa o cuando empieza otro renglón (un enlace que empieza entra de inmediato)
  cache.get(lista).set(clave, { r, ver: verDur, desde: ahora, hasta: Math.min(r ? r.fin : ahora + 5000, prox) });
  return r;
}
function calcular(lista, toca, ahora, anuncios) {
  const dias = [fechaMx(ahora - 864e5), fechaMx(ahora), fechaMx(ahora + 864e5)], inst = [];
  lista.forEach((e, k) => {
    if (!e?.fuente || !e.hora || !toca(e)) return;
    for (const f of e.fecha ? [e.fecha] : dias) {
      if (!dias.includes(f)) continue;
      const a = inicioEn(f, e.hora), b = a + (+e.dur || 0) * 6e4;
      if (b > ahora - 864e5 && a < ahora + 864e5) inst.push({ e, a, b, k, key: k + "|" + a, subido: esPropio(e.fuente) });
    }
  });
  const prox = Math.min(Infinity, ...inst.filter((x) => x.a > ahora).map((x) => x.a));
  const res = (r) => ({ r, prox });
  const ya = inst.filter((x) => x.a <= ahora && ahora < x.b);
  if (!ya.length) return res(null);
  const enl = ya.filter((x) => !x.subido).sort((p, q) => q.a - p.a || q.k - p.k)[0];
  if (enl) return res({ e: enl.e, inicio: enl.a, fin: enl.b, subido: false });
  // el tramo ocupado por videos subidos que incluye ahora: [E, F)
  const sub = inst.filter((x) => x.subido).sort((p, q) => p.a - q.a);
  let E = null, F = null;
  for (const x of sub) { if (E === null || x.a > F) { if (E !== null && E <= ahora && ahora < F) break; E = x.a; F = x.b; } else F = Math.max(F, x.b); }
  // si un enlace interrumpió el tramo, se cuenta desde que terminó (lo de abajo empieza otra vez, no a la mitad de un video)
  for (const x of inst) if (!x.subido && x.b > E && x.b <= ahora) E = x.b;
  const ads = anuncios.map((a) => ({ ...a, dur: duracion(a.fuente, a.segs) * 1000 })).filter((a) => a.dur > 0);
  let cur = E, ultimo = null, tocaAnuncio = false, nAd = 0;
  for (let paso = 0; paso < 20000 && cur < F; paso++) {
    const act = sub.filter((x) => x.a <= cur && cur < x.b).sort((p, q) => p.a - q.a || p.k - q.k);
    if (!act.length) { cur = Math.min(...sub.filter((x) => x.a > cur).map((x) => x.a), F); continue; }
    let r, dur;
    if (tocaAnuncio && ads.length) { const ad = ads[nAd++ % ads.length]; r = { e: { fuente: ad.fuente, titulo: ad.titulo || "" }, anuncio: true }; dur = ad.dur; tocaAnuncio = false; }
    else {
      const i = act.findIndex((x) => x.key === ultimo), x = act[(i + 1) % act.length];
      ultimo = x.key; tocaAnuncio = true;
      const d = duracion(x.e.fuente, x.e.segs) * 1000;
      r = { e: x.e }; dur = d > 0 ? d : x.b - cur;
    }
    const fin = Math.min(cur + Math.max(dur, 1000), F);
    if (ahora < fin) return res({ ...r, inicio: cur, fin, subido: true });
    cur = fin;
  }
  return res(null);
}
// Sin nada programado (14 dic 2026, César: "si no hay eventos siempre muestres comerciales"): los comerciales en ronda, contados
// desde un reloj fijo para que todos vean el mismo en el mismo segundo. Los que aún no tienen duración conocida esperan a medirse.
export function rondaAnuncios(anuncios, ahora = Date.now()) {
  const ads = (anuncios || []).map((a) => ({ a, d: duracion(a.fuente, a.segs) * 1000 })).filter((x) => x.d > 0);
  if (!ads.length) return null;
  const total = ads.reduce((s, x) => s + x.d, 0);
  let cur = ahora - (ahora % total);
  for (const x of ads) { if (ahora < cur + x.d) return { e: { fuente: x.a.fuente, titulo: x.a.titulo || "" }, inicio: cur, fin: cur + x.d, subido: true, anuncio: true }; cur += x.d; }
  return null;
}
// qué pantalla de un local es (para «principal», «fachada» o «terraza»)
export const rolPantalla = (pt) => (pt.terraza ? "terraza" : pt.exterior ? "fachada" : "principal");
export const tocaLocal = (rol) => Object.assign((e) => e.pantalla === "todas" || e.pantalla === rol, { clave: "l:" + rol });
export const tocaSala = (id) => Object.assign((e) => e.pantalla === "ambas" || e.pantalla === id, { clave: "s:" + id });
// el video subido va en el segundo que le toca (se repite si dura más que el video); solo se corrige si se fue más de 1.5 s
export function sincronizar(vd, inicio) {
  if (!vd.duration || !isFinite(vd.duration) || vd.seeking) return;
  const debe = ((Date.now() - inicio) / 1000) % vd.duration;
  if (Math.abs(vd.currentTime - debe) > 1.5) vd.currentTime = debe;
}
// los renglones con «Mostrar en la agenda» como eventos de los próximos días (para agenda.js)
export function paraAgenda(lista, dias = 7, ahora = Date.now()) {
  const out = [];
  for (const e of lista || []) {
    if (!e?.agenda || !e.hora) continue;
    for (let d = 0; d < dias; d++) {
      const f = fechaMx(ahora + d * 864e5); if (e.fecha && e.fecha !== f) continue;
      const [h, mi] = e.hora.split(":").map(Number);
      out.push({ dia: d, h: h + mi / 60, titulo: e.titulo || "En pantalla", dur: +e.dur || 60, pantalla: e.pantalla });
    }
  }
  return out;
}
