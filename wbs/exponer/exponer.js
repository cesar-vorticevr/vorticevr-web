// Página pública «Expón tu marca» del Wellness Business Summit (13 dic 2026, César: "una página con toda la información para las
// marcas: el croquis de los espacios, por categorías, lo que incluye de publicidad cada uno... sin decir cuánto cuesta; que mande al contacto").
// Nunca muestra precios. Los espacios ocupados vienen de /api/wellness/espacios; si no responde (servidor local), todos van libres.
import { PAQUETES, ORDEN_PAQUETES, ESPACIOS, espacio, croquis, CSS_CROQUIS, conPropios } from "../js/espacios.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SOLICITAR = "../panel/#solicitar=";

const estado = { ocupados: conPropios({}), filtro: null, sel: null };   // el de Vórtice VR nunca está libre
const libre = (e) => !estado.ocupados[e.id];
const cuenta = (tipo) => {
  const l = ESPACIOS.filter((e) => e.tipo === tipo);
  return { total: l.length, libres: l.filter(libre).length };
};
const textoLibres = ({ libres, total }) => `${libres} ${libres === 1 ? "libre" : "libres"} de ${total}`;
const ordenEsp = (a, b) => a.clave.localeCompare(b.clave, "es", { numeric: true });

// estilos del croquis una sola vez
{ const s = document.createElement("style"); s.textContent = CSS_CROQUIS; document.head.appendChild(s); }

// ---------- chips de categorías ----------
function pintarChips() {
  const chip = (clave, nombre, color, extra) =>
    `<button type="button" class="chip${estado.filtro === clave ? " activo" : ""}" data-filtro="${clave ?? ""}" aria-pressed="${estado.filtro === clave}"${color ? ` style="--c:${color}"` : ""}>
      ${color ? '<i aria-hidden="true"></i>' : ""}<span>${esc(nombre)}</span>${extra ? `<small>${esc(extra)}</small>` : ""}</button>`;
  const total = ESPACIOS.length, libres = ESPACIOS.filter(libre).length;
  $("#chips").innerHTML = chip(null, "Todos", null, textoLibres({ libres, total })) +
    ORDEN_PAQUETES.map((k) => chip(k, PAQUETES[k].nombre, PAQUETES[k].color, textoLibres(cuenta(k)))).join("");
}
$("#chips").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-filtro]"); if (!b) return;
  estado.filtro = b.dataset.filtro || null;
  if (estado.sel && estado.filtro && espacio(estado.sel)?.tipo !== estado.filtro) cerrarDetalle(false);
  pintarChips(); pintarMapa();
});

// ---------- croquis ----------
function pintarMapa() {
  const nombre = (e) => (estado.ocupados[e.id] && estado.ocupados[e.id] !== "Ocupado" ? estado.ocupados[e.id] : (libre(e) ? "Disponible" : "Ocupado"));
  $("#mapa").innerHTML = croquis({ estado: (e) => (libre(e) ? "libre" : "ocupado"), sel: estado.sel, filtro: estado.filtro, nombre });
}
const mapa = $("#mapa");
mapa.addEventListener("click", (ev) => { const g = ev.target.closest("[data-esp]"); if (g) abrirDetalle(g.dataset.esp); });
mapa.addEventListener("keydown", (ev) => {
  if (ev.key !== "Enter" && ev.key !== " ") return;
  const g = ev.target.closest("[data-esp]"); if (!g) return;
  ev.preventDefault(); abrirDetalle(g.dataset.esp);
});

// ---------- detalle del espacio ----------
const movil = matchMedia("(max-width: 899px)");
let origenFoco = null;
function abrirDetalle(id, { foco = true } = {}) {
  const e = espacio(id); if (!e) return;
  const p = PAQUETES[e.tipo], ocupadoPor = estado.ocupados[e.id];
  estado.sel = id; origenFoco = document.activeElement;
  const est = ocupadoPor
    ? `<p class="det-estado ocupado">${ocupadoPor && ocupadoPor !== "Ocupado" ? `Ocupado por ${esc(ocupadoPor)}` : "Ocupado"}</p>`
    : `<p class="det-estado libre">Disponible</p>`;
  $("#det-contenido").innerHTML = `
    <button type="button" class="det-cerrar" aria-label="Cerrar detalle">×</button>
    <div class="det-cab" style="--c:${p.color}">
      <span class="det-clave">${esc(e.clave)}</span>
      <div><p class="det-zona">${esc(e.zona)}</p><h3 id="det-t">${esc(p.nombre)}</h3></div>
    </div>
    ${est}
    <p class="det-lema">${esc(p.lema)}</p>
    <h4>Qué incluye</h4>
    <ul class="incluye">${p.incluye.map(([t, x]) => `<li><b>${esc(t)}</b><span>${esc(x)}</span></li>`).join("")}</ul>
    ${p.cotizacion ? '<p class="det-nota">Patrocinador principal · lo platicamos contigo.</p>' : ""}
    <p class="det-nota">El costo depende del espacio y del tiempo; te lo compartimos al revisar tu solicitud.</p>
    <div class="det-btns">
      ${ocupadoPor ? "" : `<a class="btn" href="${SOLICITAR}${encodeURIComponent(e.id)}">Solicitar este espacio</a>`}
      <a class="btn claro" href="../isla/#espacio=${encodeURIComponent(e.id)}">Verlo en la isla</a>
      <a class="btn claro" href="#contacto" data-contacto>Pedir información</a>
    </div>`;
  $("#det-vacio").hidden = true; $("#det-contenido").hidden = false;
  const d = $("#detalle"); d.classList.add("abierto");
  if (movil.matches) { $("#velo").hidden = false; document.body.classList.add("sin-scroll"); }
  pintarMapa();
  if (foco) { d.scrollTop = 0; (movil.matches ? $(".det-cerrar", d) : d).focus({ preventScroll: !movil.matches }); }
  if (!movil.matches && foco) { const r = d.getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * .6) d.scrollIntoView({ behavior: suave(), block: "nearest" }); }
}
function cerrarDetalle(devolverFoco = true) {
  estado.sel = null;
  $("#detalle").classList.remove("abierto");
  $("#det-contenido").hidden = true; $("#det-vacio").hidden = false;
  $("#velo").hidden = true; document.body.classList.remove("sin-scroll");
  pintarMapa();
  if (devolverFoco && origenFoco && document.contains(origenFoco)) origenFoco.focus();
  else if (devolverFoco) { const g = mapa.querySelector("[data-esp]"); g?.focus(); }
}
$("#detalle").addEventListener("click", (ev) => {
  if (ev.target.closest(".det-cerrar")) return cerrarDetalle();
  if (ev.target.closest("[data-contacto]")) { if (movil.matches) cerrarDetalle(false); }
});
$("#velo").addEventListener("click", () => cerrarDetalle());
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && estado.sel) cerrarDetalle(); });
movil.addEventListener?.("change", () => {
  if (!movil.matches) { $("#velo").hidden = true; document.body.classList.remove("sin-scroll"); }
  else if (estado.sel) { $("#velo").hidden = false; document.body.classList.add("sin-scroll"); }
});
const suave = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

// ---------- lista accesible bajo el mapa ----------
function pintarLista() {
  $("#lista").innerHTML = ORDEN_PAQUETES.map((k) => {
    const p = PAQUETES[k], l = ESPACIOS.filter((e) => e.tipo === k).sort(ordenEsp);
    return `<div class="lista-grupo" style="--c:${p.color}">
      <h3><i aria-hidden="true"></i>${esc(p.nombre)} <small>${textoLibres(cuenta(k))}</small></h3>
      <ul>${l.map((e) => {
        const o = estado.ocupados[e.id];
        return `<li><button type="button" data-ver="${e.id}">
          <b>${esc(e.clave)}</b><span>${esc(e.zona)}</span>
          <em class="${o ? "ocupado" : "libre"}">${o ? (o !== "Ocupado" ? `Ocupado por ${esc(o)}` : "Ocupado") : "Disponible"}</em></button></li>`;
      }).join("")}</ul></div>`;
  }).join("");
}
$("#lista").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-ver]"); if (!b) return;
  if (estado.filtro && espacio(b.dataset.ver).tipo !== estado.filtro) { estado.filtro = null; pintarChips(); }
  abrirDetalle(b.dataset.ver);
  if (!movil.matches) $("#espacios").scrollIntoView({ behavior: suave(), block: "start" });
});

// ---------- categorías ----------
function pintarCategorias() {
  $("#lista-cat").innerHTML = ORDEN_PAQUETES.map((k) => {
    const p = PAQUETES[k], c = cuenta(k);
    const cta = p.cotizacion
      ? `<p class="cat-nota">Patrocinador principal · lo platicamos contigo.</p>
         <div class="cat-btns"><a class="btn" href="${SOLICITAR}">Solicitar información</a><a class="btn claro" href="#contacto">Hablar con los organizadores</a></div>`
      : `<div class="cat-btns"><a class="btn" href="${SOLICITAR}">Solicitar un espacio de este tipo</a><button type="button" class="btn claro" data-ver-tipo="${k}">Verlos en el croquis</button></div>`;
    return `<article class="cat" style="--c:${p.color}" aria-labelledby="cat-${k}">
      <div class="cat-cab">
        <p class="cat-corto">${esc(p.corto)}</p>
        <h3 id="cat-${k}">${esc(p.nombre)}</h3>
        <p class="cat-lema">${esc(p.lema)}</p>
      </div>
      <p class="cat-resumen">${esc(p.resumen)}</p>
      <p class="cat-datos"><span class="${c.libres ? "hay" : "nohay"}">${c.libres ? textoLibres(c) : "Sin espacios libres por ahora"}</span></p>
      <ul class="incluye">${p.incluye.map(([t, x]) => `<li><b>${esc(t)}</b><span>${esc(x)}</span></li>`).join("")}</ul>
      <p class="cat-precio">El costo depende del espacio y del tiempo; te lo compartimos al revisar tu solicitud.</p>
      ${cta}
    </article>`;
  }).join("");
}
$("#lista-cat").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-ver-tipo]"); if (!b) return;
  estado.filtro = b.dataset.verTipo; if (estado.sel && espacio(estado.sel)?.tipo !== estado.filtro) cerrarDetalle(false);
  pintarChips(); pintarMapa();
  $("#espacios").scrollIntoView({ behavior: suave(), block: "start" });
  setTimeout(() => $("#chips .activo")?.focus({ preventScroll: true }), 400);
});

function pintarTodo() { pintarChips(); pintarMapa(); pintarLista(); pintarCategorias(); }

// ---------- arranque ----------
pintarTodo();
(async () => {
  try {
    const r = await fetch(new URL("../../api/wellness/espacios", location.href), { headers: { accept: "application/json" } });
    if (!r.ok) return;
    const d = await r.json();
    if (d && d.ocupados && typeof d.ocupados === "object") {
      estado.ocupados = conPropios(d.ocupados);
      const sel = estado.sel; pintarTodo();
      if (sel) abrirDetalle(sel, { foco: false });
    }
  } catch { /* sin servidor: todos libres, sin avisar */ }
})();
// enlace directo a un espacio: …/exponer/#espacio=<id>
{
  const m = location.hash.match(/espacio=([\w-]+)/);
  if (m && espacio(m[1])) { $("#espacios").scrollIntoView({ block: "start" }); abrirDetalle(m[1], { foco: false }); }
}

// ---------- la verificación de edad de la isla, con rutas desde aquí ----------
{
  const capa = document.querySelector(".edad");
  if (capa) {
    const img = capa.querySelector("img"); if (img) img.src = "../modelos/locales/texturas/wbs-sello.png";
    const no = capa.querySelector("[data-no]"); if (no) no.onclick = () => (location.href = "../../");
  }
}

// aparición suave de las secciones (sin movimiento si se pidió reducirlo)
if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
  const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("visto"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".seccion").forEach((s) => { s.classList.add("aparece"); io.observe(s); });
}
