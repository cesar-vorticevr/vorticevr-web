// Métricas por lugar (10 dic 2026, César: "saber cuántas personas entraron, el tiempo promedio y acumulado... cuántos clics").
// Cada lugar de la isla (cada local con su portal, cada piso de un gran pabellón, el auditorio, el escenario, el muelle...)
// lleva entradas, visitantes distintos (uid anónimo del navegador), tiempo acumulado dentro y clics por tipo. También cuenta
// las sesiones y el flujo de un lugar a otro. No guarda datos personales (la tarjeta que el visitante decide compartir va
// aparte, en wcb-contactos).
// Se guarda en este navegador (wcb-metricas) y los eventos se mandan al servidor (/api/wellness/eventos en el worker de
// vorticevr-web, _wellness/panel.js) cada ~20 s y al salir, con la cuenta de Vórtice VR si hay sesión: de ahí salen los
// informes del panel (/wbs/panel/) de cada marca y del Summit (13 dic 2026).
const K = "wcb-metricas", KU = "wcb-uid", SERVIDOR = new URL("../../api/wellness/eventos", import.meta.url).href;
const token = () => { try { return JSON.parse(localStorage.getItem("vvr-sesion") || "null")?.token || null; } catch { return null; } };
const leer = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

// canal (14 dic 2026, César: "así sabremos cuál prefiere la gente"): "3d" la isla, "web" la página web, "portada" la de las dos puertas
export function crearMetricas({ canal = "3d" } = {}) {
  let uid = localStorage.getItem(KU);
  if (!uid) { uid = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)); localStorage.setItem(KU, uid); }
  const d = leer();
  d.lugares ||= {}; d.marcas ||= {}; d.flujo ||= {}; d.dias ||= {}; d.sesiones = (d.sesiones || 0) + 1; d.ms ||= 0;
  // de dónde entra (11 dic 2026, César: "así tenemos más datos de dónde entra la gente"): zona horaria e idioma del navegador,
  // sin pedir ubicación ni guardar la IP
  let tz = "America/Mexico_City"; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch {}
  const idioma = navigator.language || "";
  d.origen ||= {}; d.origen[tz] = (d.origen[tz] || 0) + 1;
  const cola = [];
  let actual = null, marcaActual = null, t0 = null, tSesion = performance.now(), sucio = true;
  const lugar = (clave, info = {}) => (d.lugares[clave] ||= { nombre: info.nombre || clave, marca: info.marca || null, entradas: 0, uids: [], ms: 0, clics: {} });
  const evento = (tipo, extra) => { cola.push({ t: Date.now(), uid, tz, idioma, canal, tipo, lugar: actual, marca: marcaActual, ...extra }); sucio = true; };
  // cierra el tiempo del lugar donde estás (al cambiar de lugar, al esconder la pestaña o al salir)
  function cerrar() {
    if (!actual || t0 === null) return;
    const ms = performance.now() - t0; lugar(actual).ms += ms; t0 = null; sucio = true;
    evento("tiempo", { ms: Math.round(ms) });
  }
  function entrar(clave, info) {
    if (clave === actual) return;
    cerrar();
    if (actual && clave) { const f = `${actual}>${clave}`; d.flujo[f] = (d.flujo[f] || 0) + 1; }
    actual = clave; marcaActual = info?.marca || null; if (!clave) return;
    const l = lugar(clave, info); l.entradas++; if (!l.uids.includes(uid)) l.uids.push(uid);
    l.tz ||= {}; l.tz[tz] = (l.tz[tz] || 0) + 1;
    if (info?.nombre) l.nombre = info.nombre;
    const dia = (d.dias[hoy()] ||= {}); dia[clave] = (dia[clave] || 0) + 1;
    t0 = document.hidden ? null : performance.now();
    evento("entrada");
  }
  // un clic: cuenta en el lugar donde estás y, si es de una marca, también en la marca (aunque se abra desde otro lado)
  function clic(tipo, marca = null, p = null) {
    if (actual) { const c = lugar(actual).clics; c[tipo] = (c[tipo] || 0) + 1; }
    if (marca) { const m = (d.marcas[marca] ||= { clics: {} }); m.clics[tipo] = (m.clics[tipo] || 0) + 1; }
    evento("clic", { clic: tipo, marca, p });
  }
  function guardar() {
    const abierto = actual && t0 !== null ? performance.now() - t0 : 0;
    d.ms += performance.now() - tSesion; tSesion = performance.now();
    if (actual && abierto) { lugar(actual).ms += abierto; t0 = performance.now(); }
    localStorage.setItem(K, JSON.stringify(d)); sucio = false;
    while (SERVIDOR && cola.length) {
      const lote = JSON.stringify({ eventos: cola.splice(0, 100) }), tk = token();
      fetch(SERVIDOR, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", ...(tk ? { Authorization: "Bearer " + tk } : {}) }, body: lote }).catch(() => {});
    }
  }
  evento("sesion");
  setInterval(() => sucio && guardar(), 20000);
  addEventListener("visibilitychange", () => { if (document.hidden) { cerrar(); guardar(); } else if (actual) t0 = performance.now(); });
  addEventListener("pagehide", () => { cerrar(); guardar(); });
  // resumen de una marca: suma sus lugares (local o pisos del pabellón) y sus clics
  function resumen(marca) {
    const ls = Object.entries(d.lugares).filter(([, l]) => l.marca === marca);
    const abierto = ls.some(([k]) => k === actual) && t0 !== null ? performance.now() - t0 : 0;
    const entradas = ls.reduce((s, [, l]) => s + l.entradas, 0), ms = ls.reduce((s, [, l]) => s + l.ms, 0) + abierto;
    const uids = new Set(ls.flatMap(([, l]) => l.uids)), clics = { ...(d.marcas[marca]?.clics || {}) };
    const origen = {}; ls.forEach(([, l]) => Object.entries(l.tz || {}).forEach(([z, n]) => (origen[z] = (origen[z] || 0) + n)));
    return { origen, entradas, visitantes: uids.size, ms, promedio: entradas ? ms / entradas : 0, clics, lugares: ls.map(([k, l]) => ({ clave: k, ...l })) };
  }
  // lo general de la isla (para el panel del evento)
  function isla() {
    const top = Object.entries(d.lugares).map(([k, l]) => ({ clave: k, nombre: l.nombre, entradas: l.entradas, ms: l.ms })).sort((a, b) => b.entradas - a.entradas);
    const flujo = Object.entries(d.flujo).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return { sesiones: d.sesiones, ms: d.ms, lugares: top, flujo, origen: d.origen };
  }
  return { uid, tz, idioma, canal, entrar, clic, resumen, isla, guardar, get actual() { return actual; }, datos: d };
}
