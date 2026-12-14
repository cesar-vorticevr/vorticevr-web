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
// lo que toca ahora en una pantalla: { e, inicio, fin } o null. `toca(e)` dice si el renglón va en esa pantalla.
export function programaAhora(lista, toca, ahora = Date.now()) {
  if (!lista?.length) return null;
  const hoy = fechaMx(ahora), ayer = fechaMx(ahora - 864e5);
  let mejor = null;
  for (const e of lista) {
    if (!e?.fuente || !e.hora || !toca(e)) continue;
    for (const f of e.fecha ? [e.fecha] : [hoy, ayer]) {
      if (e.fecha && f !== hoy && f !== ayer) continue;
      const ini = inicioEn(f, e.hora), fin = ini + (+e.dur || 0) * 6e4;
      if (ini <= ahora && ahora < fin && (!mejor || ini > mejor.inicio)) mejor = { e, inicio: ini, fin };
    }
  }
  return mejor;
}
// qué pantalla de un local es (para «principal», «fachada» o «terraza»)
export const rolPantalla = (pt) => (pt.terraza ? "terraza" : pt.exterior ? "fachada" : "principal");
export const tocaLocal = (rol) => (e) => e.pantalla === "todas" || e.pantalla === rol;
export const tocaSala = (id) => (e) => e.pantalla === "ambas" || e.pantalla === id;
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
