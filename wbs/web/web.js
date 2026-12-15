// La página web del Wellness Business Summit (14 dic 2026, César: "debemos definitivamente tener la página web 2D y la del mundo
// virtual... la 2D es como página web donde salen todas las marcas, y el 3D es ya para hacer networking... tal vez en la 2D también
// esté la transmisión del auditorio pero no lo de cada marca").
// Usa los mismos datos que la isla (datos.js: lo que cada marca publica en el panel), la misma cuenta, tarjeta, buzón y agenda. Lo que
// solo está en la isla: voz, chat, ver a la gente y las transmisiones de cada local. Las métricas van con canal «web» (metricas.js).
// Rutas: #inicio, #marcas, #agenda, #marca=<id>[&s=catalogo|galeria|videos|agenda|contacto]
import { MARCAS, EVENTOS, PROGRAMA_SUMMIT, COMERCIALES_SUMMIT, cargarMarcas, refrescarProgramas } from "../js/datos.js";
import { agendaSummit, mismaHora, tuZona } from "../js/agenda.js";
import { programaAhora, rondaAnuncios, tocaSala, sincronizar } from "../js/programa.js";
import { incrustable } from "../js/incrustar.js";
import { crearMetricas } from "../js/metricas.js";
import { crearBuzon, api, sesion } from "../js/buzon.js";
import { crearRecepcion } from "../js/bienvenida.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const SELLO = "../modelos/locales/texturas/wbs-sello.png";
const ISLA = "../isla/";
const iniciales = (n) => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
const medallon = (m, clase = "") => (m.logo ? `<span class="medallon ${clase}" style="--c:${m.color}"><img src="${esc(m.logo)}" alt=""></span>` : `<span class="medallon ${clase}" style="--c:${m.color}">${esc(iniciales(m.nombre))}</span>`);
const tipoDe = (m) => (m.gran ? "gran" : m.pro ? "terraza" : "basico");
const TIPOS = { gran: "Pabellón", terraza: "Con terraza", basico: "Local" };
const ICONO_SON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const ICONO_MUDO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const ICONO_CAMPANA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.6H5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 20.2a2.2 2.2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

const metricas = crearMetricas({ canal: "web" });

// ---------- ventanas y avisos (las mismas clases que la isla: estilo.css) ----------
function aviso(t, ms = 2600) {
  const el = document.createElement("div"); el.className = "aviso"; el.textContent = String(t).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").trim();
  $("#avisos").appendChild(el); setTimeout(() => el.remove(), ms);
}
function modal(html, clase = "") {
  const m = $("#modal"); m.hidden = false; m.className = `modal ${clase}`;
  $("#modal-caja").innerHTML = `<button class="cerrar" aria-label="Cerrar">✕</button>${html}`;
  $(".cerrar", m).onclick = cerrarModal;
  document.body.style.overflow = "hidden";
  return $("#modal-caja");
}
function cerrarModal() { $("#modal").hidden = true; $("#modal-caja").innerHTML = ""; document.body.style.overflow = ""; }
$("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") cerrarModal(); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modal").hidden) cerrarModal(); });

// ---------- tarjeta: le llega a la marca al abrir su página (como al entrar a su local en la isla), con el permiso del registro ----------
const tarjeta = () => leer("wcb-tarjeta", null);
const enviadas = new Set();
function mandarTarjeta(m, p = null) {
  const t = tarjeta(); if (!t || !t.permiso || m.libre) return;
  const k = m.id + (p ? "|" + p.id : ""); if (enviadas.has(k)) return; enviadas.add(k);
  if (sesion()) api("wellness/contacto", { marca: m.id, producto: p?.pid || p?.id || null, origen: p ? "web-producto" : "web" }).catch(() => {});
  const lista = leer("wcb-contactos", []);
  if (!lista.some((c) => c.marca === m.id)) { lista.push({ marca: m.id, producto: p?.id || null, nombre: t.nombre, correo: t.correo, whatsapp: t.whatsapp, permiso: t.fecha, fecha: new Date().toISOString() }); localStorage.setItem("wcb-contactos", JSON.stringify(lista)); metricas.clic("tarjeta_enviada", m.id); }
}

// ---------- Mi agenda (la misma de la isla: wcb-mi-agenda) ----------
const K_MIA = "wcb-mi-agenda";
const miAgenda = () => leer(K_MIA, []);
const claveEv = (e) => `${e.t}|${e.titulo}`;
const btnAgendar = (e) => { const k = claveEv(e), on = miAgenda().includes(k); return `<button type="button" class="agendar${on ? " on" : ""}" data-agendar="${esc(k)}" aria-pressed="${on}">${ICONO_CAMPANA}<span>${on ? "Agendado" : "Agendar"}</span></button>`; };
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-agendar]"); if (!b) return;
  ev.preventDefault();
  const k = b.dataset.agendar, l = miAgenda(), on = !l.includes(k);
  localStorage.setItem(K_MIA, JSON.stringify(on ? [...l, k] : l.filter((x) => x !== k)));
  $$("[data-agendar]").forEach((x) => { if (x.dataset.agendar !== k) return; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); $("span", x).textContent = on ? "Agendado" : "Agendar"; });
  const e = agenda().find((x) => claveEv(x) === k); metricas.clic(on ? "agendar" : "desagendar", e?.marca?.id);
  if (on) aviso("Agendado. Te avisamos 10 minutos antes si tienes la página abierta.", 3200);
});
// el aviso 10 minutos antes y al empezar, mientras la página esté abierta
function revisarMiAgenda() {
  const l = miAgenda(); if (!l.length) return;
  const av = leer("wcb-avisados", []), ahora = Date.now();
  for (const e of agenda()) {
    const k = claveEv(e); if (!l.includes(k)) continue;
    const falta = e.t - ahora, tipo = falta <= 0 && e.vivo ? "ya" : falta > 0 && falta <= 10 * 6e4 ? "pronto" : null;
    if (!tipo || av.includes(k + "|" + tipo)) continue;
    av.push(k + "|" + tipo); localStorage.setItem("wcb-avisados", JSON.stringify(av.slice(-200)));
    aviso(tipo === "ya" ? `Ya empezó: ${e.titulo}` : `En ${Math.max(1, Math.round(falta / 6e4))} min: ${e.titulo}`, 7000);
  }
}

// ---------- datos ----------
const visibles = () => MARCAS.filter((m) => !m.libre);
const agenda = () => agendaSummit(MARCAS, EVENTOS);
const lineaEv = (e, { marca = true } = {}) => `<div class="ev${e.vivo ? " vivo" : ""}"><div>
    <small>${e.vivo ? `<span class="vivo-txt">En vivo</span> · ` : ""}${esc(e.diaMx)} · ${esc(e.horaMx)} hora de México${e.tuHora ? ` · ${esc(e.tuHora)} en ${esc(e.tuCiudad)}` : ""}</small>
    <b>${esc(e.titulo)}</b><span>${esc(e.lugarTxt)}${marca && e.marca ? ` · <a href="#marca=${esc(e.marca.id)}">${esc(e.marca.nombre)}</a>` : ""}</span></div>${btnAgendar(e)}</div>`;

// ---------- el Auditorio WBS en vivo ----------
// Lo mismo que se ve en la pantalla del Auditorio de la isla (app.js, conferenciaYT): el evento de la agenda con enlace que esté al
// aire; si no, lo programado para el Auditorio (con comerciales entre video y video) o los comerciales en ronda; si no, el sello.
let comPatro = null;
function comerciales() {
  if (COMERCIALES_SUMMIT.length) return COMERCIALES_SUMMIT;
  return (comPatro ||= (() => {
    const out = [], vistos = new Set();
    for (const m of [...MARCAS.filter((m) => m.propio), ...MARCAS.filter((m) => !m.libre && !m.propio && (m.gran || m.pro))])
      for (const u of (m.videos || []).slice(0, m.propio ? 2 : 1)) if (typeof u === "string" && u && !/youtu|facebook|fb\.watch/.test(u) && !vistos.has(u)) { vistos.add(u); out.push({ fuente: u, titulo: m.nombre }); }
    return out;
  })());
}
function queVaEnSala() {
  const ahora = Date.now(), e = agenda().find((x) => x.video && x.transmite && x.t <= ahora && ahora < x.t + x.dura), info = e && incrustable(e.video);
  if (info) return { clave: "ev|" + e.video, enlace: info, inicio: e.t, vivo: true, titulo: e.titulo, sub: e.marca ? `Presenta ${e.marca.nombre}` : "Wellness Business Summit", marca: e.marca };
  const pg = programaAhora(PROGRAMA_SUMMIT, tocaSala("auditorio"), ahora, { anuncios: comerciales() }) || rondaAnuncios(comerciales());
  if (!pg) return null;
  if (pg.subido) return { clave: `v|${pg.e.fuente}|${pg.inicio}`, video: pg.e.fuente, inicio: pg.inicio, fin: pg.fin, titulo: pg.anuncio ? "" : pg.e.titulo, sub: pg.anuncio ? "" : "Wellness Business Summit" };
  const i = incrustable(pg.e.fuente);
  return i ? { clave: `p|${pg.e.fuente}|${pg.inicio}`, enlace: i, inicio: pg.inicio, programado: true, titulo: pg.e.titulo, sub: "Wellness Business Summit" } : null;
}
let sala = { clave: null, mudo: true, el: null };
function srcEnlace(i, inicio, mudo, programado) {
  const seg = Math.floor((Date.now() - inicio) / 1000);
  if (i.tipo === "youtube") { let s = i.src; if (!mudo) s = s.replace("mute=1", "mute=0"); if (programado && seg > 5) s += `&start=${seg}`; return s; }
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(i.href)}&show_text=false&autoplay=true&mute=${mudo ? "true" : "false"}&allowfullscreen=false`;
}
function pintarSala(forzar = false) {
  const caja = $("#sala"); if (!caja) return;
  const q = queVaEnSala(), clave = q?.clave || "nada";
  if (!forzar && clave === sala.clave) return;
  sala.clave = clave; sala.q = q;
  const pant = $(".pantalla", caja), tit = $(".sala-titulo", caja), vivo = $(".en-vivo", caja);
  vivo.hidden = !q?.vivo;
  if (!q) {
    const sig = agenda().find((e) => e.transmite);
    pant.innerHTML = `<div class="pantalla-vacia"><img src="${SELLO}" alt=""><b>Auditorio WBS</b><span>${sig ? `${sig.vivo ? "Ahora" : "Sigue"}: ${esc(sig.titulo)}${sig.vivo ? "" : ` · ${esc(sig.diaMx)}, ${esc(sig.horaMx)}`}` : "Pronto anunciaremos los siguientes eventos"}</span></div>`;
    tit.innerHTML = ""; return;
  }
  const boton = `<button class="sonido" type="button">${sala.mudo ? ICONO_MUDO : ICONO_SON}<span>${sala.mudo ? "Activar sonido" : "Silenciar"}</span></button>`;
  if (q.video) pant.innerHTML = `<video src="${esc(q.video)}" autoplay playsinline loop ${sala.mudo ? "muted" : ""}></video><div class="tapa"></div>${boton}`;
  else pant.innerHTML = `<iframe src="${esc(srcEnlace(q.enlace, q.inicio, sala.mudo, q.programado))}" class="${q.enlace.vertical ? "vertical" : ""}" allow="autoplay; encrypted-media; picture-in-picture" title="${esc(q.titulo || "Auditorio WBS")}"></iframe><div class="tapa"></div>${boton}`;
  tit.innerHTML = q.titulo ? `<b>${esc(q.titulo)}</b><span>${q.marca ? `<a href="#marca=${esc(q.marca.id)}">${esc(q.sub)}</a>` : esc(q.sub)}</span>` : "";
  const vd = $("video", pant); if (vd) { vd.onloadedmetadata = () => sincronizar(vd, q.inicio); vd.play().catch(() => {}); }
  $(".sonido", pant).onclick = () => {
    sala.mudo = !sala.mudo; metricas.clic(sala.mudo ? "auditorio_mudo" : "auditorio_sonido");
    const f = $("iframe", pant);
    if (vd) { vd.muted = sala.mudo; vd.play().catch(() => {}); }
    else if (f && q.enlace.tipo === "youtube") f.contentWindow?.postMessage(JSON.stringify({ event: "command", func: sala.mudo ? "mute" : "unMute", args: [] }), "*");
    else if (f) f.src = srcEnlace(q.enlace, q.inicio, sala.mudo, true);   // Facebook: se vuelve a cargar con o sin sonido
    $(".sonido", pant).innerHTML = `${sala.mudo ? ICONO_MUDO : ICONO_SON}<span>${sala.mudo ? "Activar sonido" : "Silenciar"}</span>`;
  };
}
setInterval(() => {
  if (!$("#sala")) return;
  const vd = $("#sala video"); if (vd && sala.q?.inicio) sincronizar(vd, sala.q.inicio);
  pintarSala();
}, 3000);

// ---------- vistas ----------
let vistaActual = "";
function nav(id) { $$("[data-nav]").forEach((a) => a.classList.toggle("on", a.dataset.nav === id)); }
function inicio() {
  nav("inicio"); metricas.entrar("web:inicio", { nombre: "Web · Inicio" });
  const ag = agenda(), sala = ag.filter((e) => e.transmite).slice(0, 4), locales = ag.filter((e) => !e.transmite).slice(0, 3);
  const dest = visibles().sort((a, b) => (b.propio ? 0 : b.gran ? 3 : b.pro ? 2 : 1) - (a.propio ? 0 : a.gran ? 3 : a.pro ? 2 : 1)).slice(0, 8);
  $("#vista").innerHTML = `
    <section class="hero"><div class="envoltura hero-grid">
      <div id="sala">
        <div class="sala-cab"><h1>Auditorio WBS</h1><span class="en-vivo" hidden>En vivo</span></div>
        <div class="pantalla"></div>
        <div class="sala-titulo"></div>
      </div>
      <aside class="lado">
        <h2>En el Auditorio</h2>
        <div class="proximos">${sala.length ? sala.map((e) => lineaEv(e)).join("") : `<p class="nada">Pronto anunciaremos los siguientes eventos.</p>`}</div>
        ${locales.length ? `<h2 style="margin-top:18px">En los locales</h2><div class="proximos">${locales.map((e) => lineaEv(e)).join("")}</div>` : ""}
        <a class="ver-todo" href="#agenda">Ver toda la agenda</a>
      </aside>
    </div></section>
    <section class="seccion"><div class="envoltura">
      <div class="seccion-cab"><div><h2>Las marcas del Summit</h2><p>Conoce sus productos y escríbeles directo.</p></div><a href="#marcas">Ver todas</a></div>
      <div class="marcas">${dest.map(tarjetaMarca).join("")}${tarjetaExpon()}</div>
    </div></section>`;
  pintarSala(true);
}
function tarjetaMarca(m) {
  const img = m.vertical && !/renta-/.test(m.vertical) ? m.vertical : m.galeria?.find((g) => g.img)?.img || null;
  return `<a class="tarjeta" href="#marca=${esc(m.id)}" style="--c:${esc(m.color)}">
    <div class="tarjeta-portada">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span class="icono" aria-hidden="true">${esc(m.icono || "")}</span>`}${m.gran || m.propio ? `<span class="sello-tipo">${m.propio ? "Anfitrión" : "Pabellón"}</span>` : ""}</div>
    <div class="tarjeta-cuerpo">${medallon(m)}<h3>${esc(m.nombre)}</h3><p>${esc(m.giro)}</p>${m.lema ? `<p class="lema">${esc(m.lema)}</p>` : ""}</div></a>`;
}
const tarjetaExpon = () => `<a class="tarjeta expon" href="../exponer/" data-expon><img src="${SELLO}" alt=""><h3>Tu marca aquí</h3><p>Hay espacios disponibles en el Summit. Conoce lo que incluye cada uno.</p><span class="btn-isla">Expón tu marca</span></a>`;

let filtro = { q: "", tipo: "" };
function marcas() {
  nav("marcas"); metricas.entrar("web:marcas", { nombre: "Web · Marcas" });
  const tipos = [...new Set(visibles().map(tipoDe))];
  $("#vista").innerHTML = `<section class="seccion"><div class="envoltura">
    <div class="seccion-cab"><div><h2>Marcas</h2><p>Todas las marcas del Wellness Business Summit.</p></div></div>
    <div class="filtros"><input id="m-buscar" type="search" placeholder="Busca una marca o lo que vende" aria-label="Buscar marcas" value="${esc(filtro.q)}">
      ${tipos.length > 1 ? `<div class="chips" role="group" aria-label="Tipo de espacio"><button data-tipo="" class="${filtro.tipo ? "" : "on"}">Todas</button>${["gran", "terraza", "basico"].filter((t) => tipos.includes(t)).map((t) => `<button data-tipo="${t}" class="${filtro.tipo === t ? "on" : ""}">${TIPOS[t]}</button>`).join("")}</div>` : ""}</div>
    <div class="marcas" id="m-lista"></div></div></section>`;
  const pintar = () => {
    const t = filtro.q.trim().toLowerCase();
    const l = visibles().filter((m) => (!filtro.tipo || tipoDe(m) === filtro.tipo) && (!t || [m.nombre, m.giro, m.lema, ...(m.productos || []).map((p) => p.nombre)].join(" ").toLowerCase().includes(t)));
    $("#m-lista").innerHTML = l.length ? l.map(tarjetaMarca).join("") + (t ? "" : tarjetaExpon()) : `<p class="vacio-dir">No hay marcas con “${esc(filtro.q)}”.</p>`;
  };
  $("#m-buscar").oninput = (e) => { filtro.q = e.target.value; pintar(); };
  $$("[data-tipo]").forEach((b) => (b.onclick = () => { filtro.tipo = b.dataset.tipo; $$("[data-tipo]").forEach((x) => x.classList.toggle("on", x === b)); metricas.clic("web_filtro_" + (filtro.tipo || "todas")); pintar(); }));
  pintar();
}

let diaAg = 0;
function verAgenda() {
  nav("agenda"); metricas.entrar("web:agenda", { nombre: "Web · Agenda" });
  const ag = agenda(), dias = [...new Map(ag.map((e) => [e.diaLargo, e.diaMx])).entries()];
  if (diaAg >= dias.length) diaAg = 0;
  const mis = miAgenda(), lista = diaAg === -1 ? ag.filter((e) => mis.includes(claveEv(e))) : ag.filter((e) => e.diaLargo === dias[diaAg]?.[0]);
  $("#vista").innerHTML = `<section class="seccion"><div class="envoltura">
    <div class="seccion-cab"><div><h2>Agenda del Summit</h2><p>Conferencias en el Auditorio WBS y actividades en los locales.</p></div></div>
    ${ag.length ? `<div class="dias" role="tablist">${dias.map(([largo, corto], k) => `<button role="tab" data-dia="${k}" class="${k === diaAg ? "on" : ""}" aria-selected="${k === diaAg}">${esc(corto)}</button>`).join("")}<button role="tab" data-dia="-1" class="${diaAg === -1 ? "on" : ""}">Mis eventos · ${mis.length}</button></div>
    ${mismaHora() ? "" : `<p class="tu-hora">Las horas van en hora de México y en la tuya (${esc(tuZona().split("/").pop().replace(/_/g, " "))}).</p>`}
    <div class="lista-ev">${lista.length ? lista.map((e) => lineaEv(e)).join("") : `<p class="vacio-dir">${diaAg === -1 ? "Todavía no agendas eventos. Toca «Agendar» en los que te interesen." : "No hay eventos este día."}</p>`}</div>`
    : `<p class="vacio-dir">Pronto anunciaremos los eventos del Summit.</p>`}
  </div></section>`;
  $$("[data-dia]").forEach((b) => (b.onclick = () => { diaAg = +b.dataset.dia; verAgenda(); }));
}

// ---------- la página de una marca ----------
const SECCIONES = [["inicio", "Inicio"], ["catalogo", "Catálogo"], ["galeria", "Galería"], ["videos", "Videos"], ["agenda", "Agenda"], ["contacto", "Contacto"]];
const foto = (m, it, alt = "") => (it.img ? `<img class="foto" src="${esc(it.img)}" alt="${esc(alt)}" loading="lazy">` : `<span class="foto" style="--c:${esc(m.color)}" aria-hidden="true">${esc(it.icono || m.icono || "")}</span>`);
const prodHtml = (m, l) => l.map((p) => `<button class="prod" data-p="${esc(p.id)}">${foto(m, p, p.nombre)}<b>${esc(p.nombre)}</b><small>${esc(p.precio || "")}</small></button>`).join("");
function videoHtml(u) {
  const i = incrustable(u);
  if (i?.tipo === "youtube") return `<div class="video-marca"><iframe src="${esc(i.src.replace("controls=0", "controls=1").replace("autoplay=1", "autoplay=0"))}" allow="encrypted-media; picture-in-picture" allowfullscreen title="Video"></iframe></div>`;
  if (i) return `<div class="video-marca"><iframe src="https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(i.href)}&show_text=false" allow="encrypted-media; picture-in-picture" allowfullscreen title="Video"></iframe></div>`;
  return `<div class="video-marca"><video src="${esc(u)}" controls playsinline preload="metadata"></video></div>`;
}
function verMarca(id, sec = "inicio") {
  const m = MARCAS.find((x) => x.id === id);
  if (!m || m.libre) { location.hash = "marcas"; return; }
  nav("marcas"); metricas.entrar(`web:${m.id}`, { nombre: `Web · ${m.nombre}`, marca: m.id });
  if (!SECCIONES.some(([s]) => s === sec)) sec = "inicio";
  metricas.clic(`micrositio_${sec}`, m.id);
  mandarTarjeta(m);
  const ag = agenda().filter((e) => e.marca === m), vids = (m.videos || []).filter((u) => typeof u === "string" && u);
  let cuerpo = "";
  if (sec === "inicio") cuerpo = `<div class="m-intro${vids.length ? " con-video" : ""}">${vids.length ? videoHtml(vids[0]) : ""}<div>${m.lema ? `<p class="m-lema">${esc(m.lema)}</p>` : ""}${m.descripcion ? `<p class="m-desc">${esc(m.descripcion)}</p>` : ""}
      ${ag[0] ? `<h2>Próximo evento</h2><div class="lista-ev">${lineaEv(ag[0], { marca: false })}</div>` : ""}</div></div>
      ${m.productos?.length ? `<h2>Destacados</h2><div class="prods">${prodHtml(m, m.productos.slice(0, 8))}</div>${m.productos.length > 8 ? `<p style="margin-top:14px"><a class="btn" href="#marca=${esc(m.id)}&s=catalogo">Ver todo el catálogo · ${m.productos.length}</a></p>` : ""}` : ""}`;
  else if (sec === "catalogo") {
    const cats = [...new Set((m.productos || []).map((p) => p.cat).filter(Boolean))];
    cuerpo = `<div class="filtros"><input id="c-buscar" type="search" placeholder="Busca en el catálogo" aria-label="Buscar en el catálogo">${cats.length > 1 ? `<div class="chips cat-chips"><button data-cat="" class="on">Todo</button>${cats.map((c) => `<button data-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}</div><div class="prods" id="c-lista"></div>`;
  } else if (sec === "galeria") cuerpo = m.galeria?.length ? `<div class="galeria">${m.galeria.map((g, k) => `<button data-g="${k}">${foto(m, g, g.titulo)}${g.titulo ? `<span>${esc(g.titulo)}</span>` : ""}</button>`).join("")}</div>` : `<p class="vacio-dir">Esta marca todavía no sube fotos.</p>`;
  else if (sec === "videos") cuerpo = vids.length ? `<div class="videos">${vids.map(videoHtml).join("")}</div>` : `<p class="vacio-dir">Esta marca todavía no sube videos.</p>`;
  else if (sec === "agenda") cuerpo = ag.length ? `<div class="lista-ev">${ag.map((e) => lineaEv(e, { marca: false })).join("")}</div>` : `<p class="vacio-dir">Esta marca todavía no tiene eventos.</p>`;
  else if (sec === "contacto") {
    const c = m.contacto || {}, ej = (v) => /\.ejemplo|demo/.test(v || "");
    const fila = (t, v) => (v ? `<div><small>${t}</small><b>${esc(v)}</b></div>` : "");
    const wa = c.whatsapp && !ej(c.whatsapp) ? "https://wa.me/" + c.whatsapp.replace(/\D/g, "") : null, mail = c.correo && !ej(c.correo) ? "mailto:" + c.correo : null;
    const web = c.web && !ej(c.web) ? (/^https?:/.test(c.web) ? c.web : "https://" + c.web) : null, ig = c.instagram && !ej(c.instagram) ? "https://instagram.com/" + c.instagram.replace(/^@/, "") : null;
    cuerpo = `<div class="contacto" style="max-width:640px"><div class="tarjeta-marca" style="--c:${esc(m.color)}">${fila("Correo", c.correo)}${fila("WhatsApp", c.whatsapp)}${fila("Sitio", c.web)}${fila("Instagram", c.instagram)}</div>
      <p style="margin:14px 0"><button class="btn" data-buzon style="--c:${esc(m.color)}">Escribir a la marca aquí</button></p>
      <div class="k-acciones">${[[wa, "whatsapp", "WhatsApp"], [mail, "correo", "Enviar correo"], [ig, "instagram", "Instagram"], [web, "web", "Sitio web"]].filter(([u]) => u).map(([u, k, t]) => `<a class="btn sec" href="${esc(u)}" target="_blank" rel="noopener" data-canal="${k}">${t}</a>`).join("")}</div>
      ${tarjeta() ? "" : `<div class="k-enviada"><b>Deja que ${esc(m.nombre)} te contacte</b><span>Entra con tu cuenta y llena tu tarjeta una sola vez: las marcas que visites te podrán escribir.</span><div class="acciones"><button class="btn" data-registro>Llenar mi tarjeta</button></div></div>`}</div>`;
  }
  $("#vista").innerHTML = `
    <header class="m-cab" style="--c:${esc(m.color)}"><div class="envoltura">
      <a class="volver" href="#marcas">‹ Todas las marcas</a>
      <div class="m-fila">${medallon(m)}<div><h1>${esc(m.nombre)}</h1><p>${esc(m.giro)}</p></div></div>
      <div class="m-acciones"><a class="btn-isla" href="${ISLA}#local=${esc(m.id)}" data-isla="marca">Visitar su local en la isla 3D</a><a class="btn-claro" href="#marca=${esc(m.id)}&s=contacto">Contacto</a></div>
    </div></header>
    <nav class="m-nav" aria-label="Secciones de la marca"><div class="envoltura">${SECCIONES.map(([s, t]) => `<a href="#marca=${esc(m.id)}${s === "inicio" ? "" : "&s=" + s}" class="${s === sec ? "on" : ""}">${t}</a>`).join("")}</div></nav>
    <section class="envoltura m-cuerpo" style="--c:${esc(m.color)}">${cuerpo}
      <div class="isla-cta"><div><b>Visita a ${esc(m.nombre)} en la isla</b><p>Entra a su local en 3D, platica con la gente y conoce a su equipo.</p></div><a class="btn-isla" href="${ISLA}#local=${esc(m.id)}" data-isla="marca-pie">Ir a su local</a></div>
    </section>`;
  const v = $("#vista");
  $$("[data-p]", v).forEach((b) => (b.onclick = () => verProducto(m, m.productos.find((p) => p.id === b.dataset.p))));
  $$("[data-g]", v).forEach((b) => (b.onclick = () => verFoto(m, +b.dataset.g)));
  $$("[data-canal]", v).forEach((a) => a.addEventListener("click", () => metricas.clic(`contacto_${a.dataset.canal}`, m.id)));
  const bz = $("[data-buzon]", v); if (bz) bz.onclick = () => buzon.escribirA(m.id);
  const rg = $("[data-registro]", v); if (rg) rg.onclick = () => recepcion.iniciar().then(() => verMarca(m.id, "contacto"));
  $$("video", v).forEach((vd) => vd.addEventListener("play", () => metricas.clic("video", m.id), { once: true }));
  if (sec === "catalogo") {
    let cat = "";
    const pintar = () => { const t = ($("#c-buscar").value || "").trim().toLowerCase(), l = m.productos.filter((p) => (!cat || p.cat === cat) && (!t || p.nombre.toLowerCase().includes(t)));
      $("#c-lista").innerHTML = l.length ? prodHtml(m, l) : `<p class="vacio-dir">No hay productos con “${esc(t)}”.</p>`;
      $$("[data-p]", v).forEach((b) => (b.onclick = () => verProducto(m, m.productos.find((p) => p.id === b.dataset.p)))); };
    $("#c-buscar").oninput = pintar;
    $$("[data-cat]", v).forEach((b) => (b.onclick = () => { cat = b.dataset.cat; $$("[data-cat]", v).forEach((x) => x.classList.toggle("on", x === b)); metricas.clic("catalogo_categoria", m.id); pintar(); }));
    pintar(); metricas.clic("catalogo", m.id);
  }
}
function verProducto(m, p) {
  if (!p) return;
  metricas.clic("producto", m.id, p.pid || p.id); mandarTarjeta(m, p);
  const caja = modal(`<div class="ficha" style="--c:${esc(m.color)}">${p.img ? `<img class="ficha-img" src="${esc(p.img)}" alt="${esc(p.nombre)}" style="object-fit:cover">` : `<span class="ficha-img foto" style="font-size:6rem">${esc(p.icono || m.icono || "")}</span>`}
    <div class="ficha-txt"><span class="chip">${esc(m.nombre)}</span><h2>${esc(p.nombre)}</h2>${p.precio ? `<p class="precio">${esc(p.precio)}</p>` : ""}<p>${esc(p.desc || "")}</p>
      <div class="acciones"><button class="btn" data-k>Contacto</button><button class="btn sec" data-buzon>Preguntar a la marca</button></div></div></div>`, "ancha");
  $("[data-k]", caja).onclick = () => { cerrarModal(); location.hash = `marca=${m.id}&s=contacto`; };
  $("[data-buzon]", caja).onclick = () => buzon.escribirA(m.id);
}
function verFoto(m, k) {
  const l = m.galeria, n = l.length; k = (k + n) % n; metricas.clic("galeria", m.id);
  const caja = modal(`<div class="lienzo" style="--c:${esc(m.color)}">${foto(m, l[k], l[k].titulo)}<div class="lienzo-pie"><button data-a aria-label="Anterior">‹</button><span>${esc(l[k].titulo || "")}</span><button data-s aria-label="Siguiente">›</button></div></div>`, "ancha");
  $("[data-a]", caja).onclick = () => verFoto(m, k - 1); $("[data-s]", caja).onclick = () => verFoto(m, k + 1);
}

// ---------- rutas ----------
function ruta() {
  const h = decodeURIComponent(location.hash.slice(1)), p = new URLSearchParams(h.includes("=") ? h : "");
  const clave = h || "inicio";
  if (!$("#modal").hidden) cerrarModal();
  if (p.get("marca")) verMarca(p.get("marca"), p.get("s") || "inicio");
  else if (h === "marcas") marcas();
  else if (h === "agenda") verAgenda();
  else inicio();
  if (clave !== vistaActual) { scrollTo({ top: 0, behavior: "instant" }); vistaActual = clave; }
}
addEventListener("hashchange", ruta);
// lo que lleva a la isla y a «Expón tu marca», en las métricas (qué tanto pasan de la web a la isla)
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-isla]"); if (a) { metricas.clic("ir_isla_" + a.dataset.isla, (a.href.match(/local=([\w-]+)/) || [])[1]); metricas.guardar(); }
  if (e.target.closest("[data-expon]")) { metricas.clic("ir_exponer"); metricas.guardar(); }
});

// ---------- arranque ----------
await cargarMarcas();
const buzon = crearBuzon({ modal, MARCAS, medallon, esc, metricas, aviso, tarjeta, alNuevo: (n) => aviso(n > 1 ? `Tienes ${n} mensajes nuevos en tu buzón` : "Tienes un mensaje nuevo en tu buzón", 5000) });
const q = new URLSearchParams(location.search);
const recepcion = crearRecepcion({ metricas, MARCAS, dev: q.has("prueba") && q.has("sinregistro") });   // ?prueba&sinregistro se la salta, como en la isla
ruta();
// cuenta y tarjeta, las mismas reglas que en la isla (así la comparación entre las dos es pareja)
recepcion.iniciar().then((r) => {
  if (r?.ir) location.hash = "marca=" + r.ir;
  else if (r?.aurora) location.href = ISLA + "#aurora=exponer";
  buzon.revisar?.();
});
// en tiempo real: la programación y la agenda cambian sin recargar (como en la isla)
// (en el inicio no se rearma la página: la pantalla del Auditorio se volvería a cargar a la mitad de una conferencia)
setInterval(async () => { if (await refrescarProgramas()) { pintarSala(); if (location.hash.slice(1) === "agenda") verAgenda(); } revisarMiAgenda(); }, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refrescarProgramas().then((c) => c && pintarSala()); });
revisarMiAgenda();
