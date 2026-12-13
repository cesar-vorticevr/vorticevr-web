// Panel de administración del Wellness Business Summit (13 dic 2026).
// Los organizadores (admins del Summit) ven informes, asignan espacios, publican u ocultan y manejan administradores.
// Cada marca edita el contenido de su espacio, su equipo, y (si es administradora) ve informes, contactos y bitácora.
// Sesión: la cuenta de Vórtice VR (vvr-sesion, la misma que la isla y vorticevr.mx). Servidor: /api/wellness/panel/*.
import { MARCAS, ARREGLOS } from "../js/datos.js";
import { campoPass } from "../js/ojo.js";

const API = new URL("../../api/", location.href).href;
const SES = "vvr-sesion";
const MX = "America/Mexico_City";
const app = document.getElementById("app");

// ---------- utilidades ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (n) => Number(n || 0).toLocaleString("es-MX");
const pct = (x) => { x = Number(x || 0); if (x <= 1) x *= 100; return `${x < 10 && x > 0 ? x.toFixed(1) : Math.round(x)}%`; };
const colorOk = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : "#c9a25a");
const cargando = (t = "Cargando…") => `<p class="cargando"><i></i>${esc(t)}</p>`;
const vacio = (t = "Aún no hay datos en este periodo.") => `<p class="vacio">${esc(t)}</p>`;
const errorHtml = (t) => `<p class="error">${esc(t)}</p>`;
const tagDemo = `<span class="tag">De ejemplo</span>`;

function dur(ms) {
  const s = Math.round((ms || 0) / 1000);
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h} h ${m} min` : `${m} min${r ? ` ${r} s` : ""}`;
}
function aFecha(t) {
  if (t == null || t === "") return null;
  if (typeof t === "number" && t < 1e12) t *= 1000;
  if (typeof t === "string" && /^\d{4}-\d{2}-\d{2} \d/.test(t)) t = t.replace(" ", "T") + "Z";   // así guarda SQLite
  const d = new Date(t); return isNaN(d) ? null : d;
}
const fechaHora = (t) => { const d = aFecha(t); return d ? d.toLocaleString("es-MX", { timeZone: MX, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—"; };
const fechaCorta = (t) => { const d = aFecha(t); return d ? d.toLocaleDateString("es-MX", { timeZone: MX, day: "numeric", month: "short", year: "numeric" }) : "—"; };
const diaCorto = (dia) => { const d = new Date(String(dia).slice(0, 10) + "T12:00:00Z"); return isNaN(d) ? String(dia) : d.toLocaleDateString("es-MX", { timeZone: "UTC", day: "numeric", month: "short" }); };
const hoyMx = () => new Date().toLocaleDateString("en-CA", { timeZone: MX });
const masDias = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

function aviso(t, tipo = "") {
  const a = document.createElement("div"); a.className = `aviso ${tipo}`; a.textContent = t;
  document.getElementById("avisos").appendChild(a);
  setTimeout(() => { a.classList.add("fuera"); setTimeout(() => a.remove(), 400); }, 3200);
}

// nombres amables
const TIPO = (m) => (m?.gran ? "Gran pabellón de 3 pisos" : m?.pro ? "Local Pro" : "Local de galería");
const ROL = { summit: "Organización", admin: "Administrador", editor: "Editor", dueno: "Dueño" };
const CLICS = {
  pantalla: "Pantallas tocadas", video_grande: "Videos en grande", video_completo: "Videos vistos completos", producto: "Productos vistos",
  catalogo: "Catálogo abierto", galeria: "Galería vista", info: "Información del local", solicitar: "Solicitar información",
  tarjeta_enviada: "Tarjetas recibidas", contacto: "Contacto abierto", micrositio: "Página de la marca", ir_marca: "Llegaron con «Ir a»",
  buzon: "Mensajes al buzón", agenda: "Agenda vista", agendar: "Eventos agendados", buzon_entrar: "Entraron a su cuenta", buzon_cuenta: "Crearon cuenta",
};
const nombreClic = (c) => CLICS[c] || String(c || "").replace(/_/g, " ");
const ZONAS = {
  "America/Mexico_City": "Ciudad de México", "America/Merida": "Mérida", "America/Cancun": "Cancún", "America/Monterrey": "Monterrey",
  "America/Chihuahua": "Chihuahua", "America/Mazatlan": "Mazatlán", "America/Hermosillo": "Hermosillo", "America/Tijuana": "Tijuana",
  "America/Matamoros": "Matamoros", "America/Bahia_Banderas": "Bahía de Banderas", "America/Ojinaga": "Ojinaga", "America/Ciudad_Juarez": "Ciudad Juárez",
  "America/New_York": "Nueva York, EE. UU.", "America/Chicago": "Chicago, EE. UU.", "America/Denver": "Denver, EE. UU.", "America/Los_Angeles": "Los Ángeles, EE. UU.",
  "America/Phoenix": "Phoenix, EE. UU.", "America/Toronto": "Toronto, Canadá", "America/Vancouver": "Vancouver, Canadá", "America/Bogota": "Bogotá, Colombia",
  "America/Lima": "Lima, Perú", "America/Santiago": "Santiago, Chile", "America/Argentina/Buenos_Aires": "Buenos Aires, Argentina", "America/Sao_Paulo": "São Paulo, Brasil",
  "America/Guatemala": "Guatemala", "America/Costa_Rica": "Costa Rica", "America/Panama": "Panamá", "America/Caracas": "Caracas, Venezuela",
  "America/Havana": "La Habana, Cuba", "America/Santo_Domingo": "Santo Domingo", "America/Puerto_Rico": "Puerto Rico", "America/El_Salvador": "El Salvador",
  "America/Tegucigalpa": "Honduras", "America/Managua": "Nicaragua", "America/Guayaquil": "Ecuador", "America/Montevideo": "Montevideo, Uruguay",
  "Europe/Madrid": "Madrid, España", "Europe/London": "Londres, Reino Unido", "Europe/Paris": "París, Francia", "Europe/Berlin": "Berlín, Alemania",
  "Europe/Rome": "Roma, Italia", "Europe/Lisbon": "Lisboa, Portugal", "Europe/Amsterdam": "Ámsterdam, Países Bajos", "Asia/Tokyo": "Tokio, Japón",
  "Asia/Shanghai": "China", "Asia/Seoul": "Seúl, Corea", "Asia/Kolkata": "India", "Asia/Dubai": "Dubái", "Australia/Sydney": "Sídney, Australia",
};
const nombreZona = (tz) => (!tz ? "Sin dato" : ZONAS[tz] || String(tz).split("/").pop().replace(/_/g, " "));
const CAMPOS = {
  nombre: "Nombre", giro: "Giro", lema: "Lema", icono: "Icono", color: "Color", descripcion: "Descripción", logo: "Logo", vertical: "Imagen vertical",
  videos: "Videos de las pantallas", frases: "Mensajes de la pantalla", arreglo: "Arreglo del local", vitrina: "Vitrina", productos: "Catálogo",
  galeria: "Galería", agenda: "Agenda", contacto: "Contacto",
};
const ACCIONES = {
  admin_agregar: "Agregó un administrador del Summit", admin_quitar: "Quitó un administrador del Summit", espacio_asignar: "Asignó el espacio",
  espacio_publicar: "Publicó el espacio", espacio_ocultar: "Ocultó el espacio", contenido: "Cambió el contenido", archivo: "Subió un archivo",
  equipo_agregar: "Agregó a alguien al equipo", equipo_quitar: "Quitó a alguien del equipo", equipo_rol: "Cambió un rol del equipo",
  contactos_descargar: "Descargó los contactos",
};

// las marcas de ejemplo (cada espacio es el lugar de una marca demo)
const demo = (id) => MARCAS.find((m) => m.id === id);
const nombreEspacio = (id) => (id ? demo(id)?.nombre || id : "Todo el Summit");
function nombreLugar(l) {
  if (!l) return "Sin dato";
  // claves de la isla (js/metricas.js vía app.js): local:<marca>, gran:<marca>:<piso 0-2>, zona:<lugar>
  const [tipo, a, b] = String(l).split(":");
  if (tipo === "local") return demo(a)?.nombre || a;
  if (tipo === "gran") return `${demo(a)?.nombre || a} · ${["Planta baja", "Piso 2", "Terraza"][+b] || "Piso " + b}`;
  const fijos = { auditorio: "Auditorio WBS", escenario: "Escenario Wellness", muelle: "Muelle", isla: "Árbol de la vida", puente: "Puentes", anillo: "Paseo", galeria: "Galerías", pista: "Pistas con DJ", patrocinios: "Pantallas de patrocinadores", afuera: "Jardines", playa: "Playa" };
  const k = tipo === "zona" ? a : tipo;
  return fijos[k] || String(k || l).replace(/[_-]/g, " ");
}
function iniciales(n) { return String(n || "?").trim().split(/\s+/).slice(0, 2).map((p) => p.charAt(0)).join("").toUpperCase(); }
function medallon(nombre, color, logo, clase = "") {
  return `<span class="med ${clase}" style="--c:${colorOk(color)}">${logo ? `<img src="${esc(logo)}" alt="">` : `<span>${esc(iniciales(nombre))}</span>`}</span>`;
}

// ---------- sesión y servidor ----------
const sesion = () => { try { const s = JSON.parse(localStorage.getItem(SES) || "null"); return s && s.token ? s : null; } catch { return null; } };
async function api(path, json, method) {
  const s = sesion();
  let r;
  try {
    r = await fetch(API + path, { method: method || (json ? "POST" : "GET"), headers: { ...(s ? { Authorization: "Bearer " + s.token } : {}), ...(json ? { "Content-Type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined });
  } catch { throw new Error("No hay conexión con el servidor. Revisa tu internet e intenta de nuevo."); }
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && !/^(login|verify|register)$/.test(path)) localStorage.removeItem(SES);
  if (!r.ok) { const e = new Error(j.error || (r.status === 404 ? "Esto no está disponible aquí." : "Algo salió mal. Intenta de nuevo.")); e.status = r.status; e.data = j; throw e; }
  return j;
}
// si la sesión se venció, a entrar; si no, el mensaje
function fallo(x, el) {
  if (x.status === 401) { YO = null; entrar(); aviso("Tu sesión terminó. Entra de nuevo."); return; }
  if (el) el.innerHTML = errorHtml(x.message);
}

// ---------- estado y rutas (#t=… para el Summit, #espacio=<id>&t=… para un espacio) ----------
let YO = null;      // { yo, summit, espacios }
let E = null;       // el espacio abierto: { id, rol, data, activo, at, por, demo }
let DIAS = 30;
let vuelta = 0;     // cada pintada; si cambió mientras cargaba, no se pinta lo viejo
const ruta = () => Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
window.addEventListener("hashchange", () => pintar());

async function arrancar() {
  pintarCab();
  if (!sesion()) return entrar();
  app.innerHTML = cargando();
  try { YO = await api("wellness/panel/yo"); }
  catch (x) {
    if (x.status === 401) return entrar();
    app.innerHTML = `<section class="tarjeta centro">${errorHtml(x.message)}<button class="btn" id="reintentar">Intentar de nuevo</button></section>`;
    app.querySelector("#reintentar").onclick = arrancar; return;
  }
  pintarCab(); pintar();
}

function pintarCab() {
  const c = document.getElementById("cab-yo");
  if (!YO) { c.innerHTML = ""; return; }
  c.innerHTML = `<span class="cab-correo" title="${esc(YO.yo?.email)}">${esc(YO.yo?.name || YO.yo?.email || "")}</span><button class="btn fino" id="salir">Salir</button>`;
  c.querySelector("#salir").onclick = salir;
}
async function salir() {
  try { await api("logout", {}); } catch {}
  localStorage.removeItem(SES); YO = null; E = null; history.replaceState(null, "", location.pathname); pintarCab(); entrar();
}

function pintar() {
  if (!YO) return;
  vuelta++;
  const r = ruta(), mios = (YO.espacios || []).map((e) => e.id);
  if (!YO.summit && !mios.length) return sinAcceso();
  if (r.espacio && (YO.summit || mios.includes(r.espacio))) return vistaEspacio(r.espacio, r.t);
  if (YO.summit) return vistaSummit(r.t || "resumen");
  history.replaceState(null, "", "#espacio=" + encodeURIComponent(mios[0]));
  return vistaEspacio(mios[0]);
}

const nav = (tabs, act, href) => `<nav class="tabs">${tabs.map(([k, t]) => `<a href="${href(k)}" class="${k === act ? "activo" : ""}"${k === act ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;
const periodo = () => `<div class="periodo" role="group" aria-label="Periodo">${[7, 30, 90].map((n) => `<button data-dias="${n}" class="${n === DIAS ? "activo" : ""}">${n} días</button>`).join("")}</div>`;
const alPeriodo = (c, f) => c.querySelectorAll("[data-dias]").forEach((b) => (b.onclick = () => { DIAS = +b.dataset.dias; f(c); }));

// ---------- entrar o crear cuenta ----------
function entrar(modo = "entrar", correo = "") {
  pintarCab();
  app.innerHTML = `<section class="tarjeta acceso">
    <h1>Entra al panel</h1>
    <p class="sub">Usa tu cuenta de Vórtice VR, la misma con la que entras a la isla.</p>
    <nav class="tabs chicas"><button data-m="entrar" class="${modo === "entrar" ? "activo" : ""}">Entrar</button><button data-m="crear" class="${modo === "crear" ? "activo" : ""}">Crear cuenta</button></nav>
    <form class="forma" novalidate>
      ${modo === "crear" ? `<label class="campo"><span>Tu nombre</span><input name="name" autocomplete="name" required></label>
      <label class="campo"><span>Nombre de usuario</span><input name="handle" autocomplete="username" placeholder="ej. ana_luz" pattern="[a-z0-9_-]{3,24}" required><small>De 3 a 24 letras o números, sin espacios ni acentos.</small></label>` : ""}
      <label class="campo"><span>Correo</span><input name="email" type="email" autocomplete="email" value="${esc(correo)}" required></label>
      <label class="campo"><span>Contraseña</span>${campoPass(`name="password" autocomplete="${modo === "crear" ? "new-password" : "current-password"}" minlength="8" required`)}</label>
      <p class="error" hidden></p>
      <button class="btn ancho" type="submit">${modo === "crear" ? "Crear mi cuenta" : "Entrar"}</button>
      ${modo === "entrar" ? `<a class="enlace" href="../../cuenta/" target="_blank" rel="noopener">Olvidé mi contraseña</a>` : `<p class="nota">Te mandaremos un código a tu correo para confirmarlo.</p>`}
    </form></section>`;
  app.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => entrar(b.dataset.m, app.querySelector("[name=email]").value)));
  const f = app.querySelector("form"), err = f.querySelector(".error");
  f.onsubmit = async (e) => {
    e.preventDefault(); err.hidden = true;
    const d = Object.fromEntries(new FormData(f)); if (d.handle) d.handle = d.handle.trim().toLowerCase(); d.email = (d.email || "").trim();
    if (!d.email || !d.password) { err.textContent = "Escribe tu correo y tu contraseña."; err.hidden = false; return; }
    const b = f.querySelector("button[type=submit]"); b.disabled = true;
    try {
      const r = await api(modo === "crear" ? "register" : "login", d);
      if (r.token) { localStorage.setItem(SES, JSON.stringify(r)); arrancar(); }
      else codigo(d.email, r.dev_code);
    } catch (x) { err.textContent = x.message; err.hidden = false; b.disabled = false; }
  };
}
function codigo(email, dev) {
  app.innerHTML = `<section class="tarjeta acceso"><h1>Confirma tu correo</h1><p class="sub">Te mandamos un código de 6 números a <b>${esc(email)}</b>.</p>
    <form class="forma"><label class="campo"><span>Código</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" value="${esc(dev || "")}" required></label>
    <p class="error" hidden></p><button class="btn ancho" type="submit">Confirmar</button><button class="enlace" type="button" data-volver>Regresar</button></form></section>`;
  const f = app.querySelector("form"), err = f.querySelector(".error");
  f.querySelector("[data-volver]").onclick = () => entrar("entrar", email);
  f.onsubmit = async (e) => {
    e.preventDefault(); err.hidden = true;
    try { const r = await api("verify", { email, code: f.code.value.trim() }); localStorage.setItem(SES, JSON.stringify(r)); arrancar(); }
    catch (x) { err.textContent = x.message; err.hidden = false; }
  };
}

function sinAcceso() {
  app.innerHTML = `<section class="tarjeta centro"><h1>Sin espacios todavía</h1>
    <p>Tu cuenta aún no administra ningún espacio. Pide a los organizadores que te den acceso con este correo:</p>
    <p class="correo-grande">${esc(YO.yo?.email || "")}</p>
    <div class="fila centro"><button class="btn sec" id="otra">Entrar con otra cuenta</button><a class="btn" href="../">Ir a la isla</a></div></section>`;
  app.querySelector("#otra").onclick = salir;
}

// ---------- gráficas sencillas ----------
function barras(lista, clave, etiqueta) {
  if (!lista?.length) return vacio();
  const max = Math.max(1, ...lista.map((d) => d[clave] || 0));
  return `<div class="grafica"><div class="barras">${lista.map((d) => `<div class="barra" title="${esc(diaCorto(d.dia))}: ${esc(etiqueta(d))}"><i style="height:${Math.max(2, Math.round(((d[clave] || 0) / max) * 100))}%"></i></div>`).join("")}</div>
    <div class="eje"><span>${esc(diaCorto(lista[0].dia))}</span><span>Máximo: ${num(max)}</span><span>${esc(diaCorto(lista.at(-1).dia))}</span></div></div>`;
}
function barrasH(items, t = "Aún no hay datos en este periodo.") {
  if (!items.length) return vacio(t);
  const max = Math.max(1, ...items.map((i) => i.n || 0));
  return `<ul class="hbar">${items.map((i) => `<li><span class="hbar-t">${esc(i.t)}${i.sub ? `<small>${esc(i.sub)}</small>` : ""}</span><span class="hbar-b"><i style="width:${Math.max(2, Math.round(((i.n || 0) / max) * 100))}%"></i></span><b>${esc(i.v ?? num(i.n))}</b></li>`).join("")}</ul>`;
}
const tile = (v, t, sub = "", clase = "") => `<div class="tile ${clase}"><b>${esc(v)}</b><span>${esc(t)}</span>${sub ? `<small>${esc(sub)}</small>` : ""}</div>`;
const bloque = (t, html, clase = "") => `<section class="bloque ${clase}"><h3>${esc(t)}</h3>${html}</section>`;

// ======================================================================
// Summit (solo organizadores)
// ======================================================================
function vistaSummit(t) {
  const tabs = [["resumen", "Resumen"], ["espacios", "Espacios"], ["admins", "Administradores"], ["bitacora", "Bitácora"]];
  if (!tabs.some(([k]) => k === t)) t = "resumen";
  if (E) E.fresco = false;   // al volver a un espacio se lee otra vez (pudo cambiar de estado aquí)
  app.innerHTML = `<div class="vista"><header class="vista-cab"><div><h1>Wellness Business Summit</h1><p class="sub">${YO.summit === "dueno" ? "Dueño del Summit" : "Administración del evento"}</p></div><a class="btn fino" href="../" target="_blank" rel="noopener">Ver la isla</a></header>
    ${nav(tabs, t, (k) => "#t=" + k)}<div class="cuerpo" id="cuerpo">${cargando()}</div></div>`;
  const c = app.querySelector("#cuerpo");
  ({ resumen: resumenSummit, espacios: espaciosSummit, admins: adminsSummit, bitacora: (c) => bitacora(c, { summit: true }) })[t](c);
}

async function resumenSummit(c) {
  const v = vuelta;
  c.innerHTML = periodo() + cargando();
  alPeriodo(c, resumenSummit);
  let r;
  try { r = await api(`wellness/panel/informes?dias=${DIAS}`); } catch (x) { if (v === vuelta) fallo(x, c.querySelector(".cargando")); return; }
  if (v !== vuelta) return;
  const marcas = [...(r.marcas || [])].sort((a, b) => (b.visitantes || 0) - (a.visitantes || 0));
  c.innerHTML = periodo() + `
    <div class="tiles">
      ${tile(num(r.visitantes), "Visitantes", `en los últimos ${r.dias || DIAS} días`, "grande")}
      ${tile(num(r.conCuenta), "Con cuenta", r.visitantes ? `${pct((r.conCuenta || 0) / r.visitantes)} de los visitantes` : "")}
      ${tile(num(r.regresan), "Regresan", r.visitantes ? `${pct((r.regresan || 0) / r.visitantes)} volvió otro día` : "")}
      ${tile(num(r.sesiones), "Visitas", "veces que entraron a la isla")}
      ${tile(dur(r.ms), "Tiempo total", "sumando a todos")}
      ${tile(dur(r.promedioPersona), "Promedio por persona")}
    </div>
    ${bloque("Visitantes por día", barras(r.porDia, "visitantes", (d) => `${num(d.visitantes)} visitantes · ${num(d.sesiones)} visitas · ${dur(d.ms)}`))}
    ${bloque("Marcas", marcas.length ? `<div class="tabla-env"><table class="tabla"><thead><tr><th>Marca</th><th>Entró</th><th>Visitantes</th><th>Entradas</th><th>Tiempo</th><th>Clics</th><th>Contactos</th></tr></thead><tbody>
      ${marcas.map((m, i) => { const d = demo(m.marca); return `<tr><td><a href="#espacio=${esc(encodeURIComponent(m.marca))}&t=informes" class="celda-marca"><em>${i + 1}</em>${medallon(d?.nombre || m.marca, d?.color, null, "chico")}${esc(d?.nombre || m.marca)}</a></td>
        <td><span class="pct">${pct(m.porcentaje)}</span></td><td>${num(m.visitantes)}</td><td>${num(m.entradas)}</td><td>${dur(m.ms)}</td><td>${num(m.clics)}</td><td>${num(m.contactos)}</td></tr>`; }).join("")}
      </tbody></table></div><p class="nota">«Entró» es el porcentaje de los visitantes del Summit que entraron a ese espacio.</p>` : vacio())}
    <div class="dos">
      ${bloque("Lugares", barrasH((r.lugares || []).map((l) => ({ t: nombreLugar(l.lugar), n: l.visitantes, v: `${num(l.visitantes)}`, sub: `${num(l.entradas)} entradas · ${dur(l.ms)}` }))))}
      ${bloque("De dónde entran", barrasH((r.origen || []).map((o) => ({ t: nombreZona(o.tz), n: o.n }))))}
    </div>
    ${bloque("Lo que más tocan", barrasH((r.clics || []).map((k) => ({ t: nombreClic(k.clic), n: k.n, sub: `${num(k.personas)} personas` }))))}`;
  alPeriodo(c, resumenSummit);
}

async function espaciosSummit(c) {
  const v = vuelta;
  c.innerHTML = cargando();
  let r;
  try { r = await api("wellness/panel/espacios"); } catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  const filas = new Map((r.espacios || []).map((e) => [e.id, e]));
  let q = "";
  const lista = () => MARCAS.map((m) => ({ m, e: filas.get(m.id) || { id: m.id, asignado: false, activo: false, equipo: [] } }));
  c.innerHTML = `<div class="barra-herr"><input type="search" class="buscar" placeholder="Buscar espacio, marca o correo"><span class="nota">${MARCAS.length} espacios</span></div><div class="esp-grid"></div>`;
  const grid = c.querySelector(".esp-grid");
  c.querySelector(".buscar").oninput = (e) => { q = e.target.value.trim().toLowerCase(); dibujar(); };
  function estado(e) { return e.activo ? ["pub", "Publicado"] : e.asignado ? ["ocu", "Oculto"] : ["demo", "De ejemplo"]; }
  function dibujar() {
    const ls = lista().filter(({ m, e }) => !q || [m.nombre, m.id, e.nombre, ...(e.equipo || []).map((p) => p.email)].join(" ").toLowerCase().includes(q));
    grid.innerHTML = ls.length ? ls.map(({ m, e }) => {
      const [ec, et] = estado(e);
      return `<article class="esp" data-id="${esc(m.id)}" style="--c:${colorOk(m.color)}">
        <header><span class="punto"></span><div class="esp-nom"><b>${esc(e.asignado && e.nombre ? e.nombre : m.nombre)}</b><small>${e.asignado && e.nombre ? `Espacio de ejemplo: ${esc(m.nombre)}` : "Contenido de ejemplo"}</small></div><span class="estado ${ec}">${et}</span></header>
        <p class="esp-tipo">${TIPO(m)}</p>
        <p class="esp-equipo">${(e.equipo || []).length ? e.equipo.map((p) => `<span title="${esc(ROL[p.rol] || p.rol)}">${esc(p.email)}${p.rol === "admin" ? " · admin" : ""}${p.cuenta === false ? " · sin cuenta" : ""}</span>`).join("") : `<span class="tenue">Sin equipo</span>`}</p>
        ${e.at ? `<p class="nota">Último cambio: ${esc(fechaHora(e.at))}${e.por ? ` · ${esc(e.por)}` : ""}</p>` : ""}
        <div class="fila"><a class="btn" href="#espacio=${esc(encodeURIComponent(m.id))}">Abrir</a><button class="btn sec" data-asignar>${e.asignado ? "Reasignar" : "Asignar a una marca"}</button><button class="btn sec" data-activo>${e.activo ? "Ocultar" : "Publicar"}</button></div>
        <form class="forma asignar" hidden>
          <label class="campo"><span>Nombre de la marca</span><input name="nombre" maxlength="60" required value="${esc(e.asignado ? e.nombre || "" : "")}"></label>
          <label class="campo"><span>Correo de quien lo administra</span><input name="email" type="email" required></label>
          <p class="nota">Esa persona entra a este panel con su cuenta de Vórtice VR. Si aún no tiene cuenta, tendrá acceso al registrarse con ese correo.</p>
          <p class="error" hidden></p>
          <div class="fila"><button class="btn" type="submit">Asignar</button><button class="btn sec" type="button" data-cancelar>Cancelar</button></div>
        </form></article>`;
    }).join("") : vacio("Ningún espacio coincide con la búsqueda.");
    grid.querySelectorAll(".esp").forEach((card) => {
      const id = card.dataset.id, e = filas.get(id) || { id, asignado: false, activo: false, equipo: [] }, f = card.querySelector(".asignar");
      card.querySelector("[data-asignar]").onclick = () => { f.hidden = !f.hidden; if (!f.hidden) f.nombre.focus(); };
      f.querySelector("[data-cancelar]").onclick = () => (f.hidden = true);
      f.onsubmit = async (ev) => {
        ev.preventDefault(); const err = f.querySelector(".error"); err.hidden = true;
        const nombre = f.nombre.value.trim(), email = f.email.value.trim();
        if (!nombre || !email) { err.textContent = "Escribe el nombre de la marca y el correo."; err.hidden = false; return; }
        try { await api(`wellness/panel/espacios/${encodeURIComponent(id)}/asignar`, { nombre, email }); aviso(`Espacio asignado a ${nombre}`); espaciosSummit(c); }
        catch (x) { if (x.status === 401) return fallo(x); err.textContent = x.message; err.hidden = false; }
      };
      card.querySelector("[data-activo]").onclick = async (ev) => {
        const activo = !e.activo;
        if (!activo && !confirm("¿Ocultar este espacio? La isla volverá a mostrar el contenido de ejemplo hasta que lo publiques otra vez.")) return;
        if (activo && !confirm("¿Publicar este espacio? La isla mostrará el contenido que guardó la marca.")) return;
        ev.target.disabled = true;
        try { await api(`wellness/panel/espacios/${encodeURIComponent(id)}/activo`, { activo }); aviso(activo ? "Espacio publicado" : "Espacio oculto"); espaciosSummit(c); }
        catch (x) { fallo(x); aviso(x.message, "malo"); ev.target.disabled = false; }
      };
    });
  }
  dibujar();
}

async function adminsSummit(c) {
  const v = vuelta;
  c.innerHTML = cargando();
  let r;
  try { r = await api("wellness/panel/admins"); } catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  const admins = r.admins || [];
  c.innerHTML = `<section class="bloque"><h3>Administradores del Summit</h3>
    <p class="nota">Los administradores del Summit pueden hacer todo, menos quitar al dueño.</p>
    <ul class="personas">${admins.map((a) => `<li data-email="${esc(a.email)}">
      <div class="persona"><b>${esc(a.name || a.email)}</b><small>${esc(a.email)}</small>
        ${a.cuenta === false ? `<small class="aviso-txt">Aún no tiene cuenta: tendrá acceso al registrarse con ese correo</small>` : ""}
        ${a.por ? `<small class="tenue">Agregado por ${esc(a.por)} · ${esc(fechaCorta(a.at))}</small>` : ""}</div>
      ${a.dueno ? `<span class="rol dueno"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>Dueño</span>` : `<button class="btn sec fino" data-quitar>Quitar</button>`}
    </li>`).join("")}</ul></section>
    <section class="bloque"><h3>Agregar administrador</h3>
      <form class="forma en-linea"><label class="campo"><span>Correo</span><input name="email" type="email" required placeholder="correo@ejemplo.com"></label><button class="btn" type="submit">Agregar</button></form>
      <p class="error" hidden></p></section>`;
  c.querySelectorAll("[data-quitar]").forEach((b) => (b.onclick = async () => {
    const email = b.closest("li").dataset.email;
    if (!confirm(`¿Quitar a ${email} como administrador del Summit?`)) return;
    b.disabled = true;
    try { await api("wellness/panel/admins", { email }, "DELETE"); aviso("Administrador quitado"); adminsSummit(c); }
    catch (x) { fallo(x); aviso(x.message, "malo"); b.disabled = false; }
  }));
  const f = c.querySelector("form.en-linea"), err = c.querySelector(".bloque:last-child .error");
  f.onsubmit = async (e) => {
    e.preventDefault(); err.hidden = true;
    const email = f.email.value.trim(); if (!email) return;
    try { await api("wellness/panel/admins", { email }); aviso("Administrador agregado"); adminsSummit(c); }
    catch (x) { if (x.status === 401) return fallo(x); err.textContent = x.message; err.hidden = false; }
  };
}

// ---------- bitácora (del Summit o de un espacio) ----------
async function bitacora(c, { summit, espacio, filtro = "" }) {
  const v = vuelta;
  const sel = summit ? `<div class="barra-herr"><label class="campo en-fila"><span>Espacio</span><select class="filtro"><option value="">Todos</option>${MARCAS.map((m) => `<option value="${esc(m.id)}"${m.id === filtro ? " selected" : ""}>${esc(m.nombre)}</option>`).join("")}</select></label></div>` : "";
  c.innerHTML = sel + cargando();
  if (summit) c.querySelector(".filtro").onchange = (e) => bitacora(c, { summit, filtro: e.target.value });
  let r;
  try { r = await api(summit ? `wellness/panel/bitacora${filtro ? `?espacio=${encodeURIComponent(filtro)}` : ""}` : `wellness/panel/espacios/${encodeURIComponent(espacio)}/bitacora`); }
  catch (x) { if (v === vuelta) fallo(x, c.querySelector(".cargando")); return; }
  if (v !== vuelta) return;
  const lista = r.bitacora || [];
  c.querySelector(".cargando").outerHTML = lista.length ? `<ul class="bitacora">${lista.map((b) => {
    let d = b.detalle; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = { texto: d }; } } d = d || {};
    return `<li data-id="${esc(b.id)}"><div class="bit-cab"><b>${esc(ACCIONES[b.accion] || b.accion)}</b><time>${esc(fechaHora(b.at))}</time></div>
      <p class="tenue">${esc(b.email || "Sistema")}${b.espacio ? ` · ${esc(nombreEspacio(b.espacio))}` : ""}</p>${detalleBit(b.accion, d)}
      ${b.accion === "contenido" && d.antes ? `<button class="btn sec fino" data-restaurar>Regresar a como estaba</button>` : ""}</li>`;
  }).join("")}</ul>` : vacio("Todavía no hay cambios registrados.");
  c.querySelectorAll("[data-restaurar]").forEach((btn) => (btn.onclick = async () => {
    if (!confirm("¿Regresar el contenido a como estaba antes de este cambio? Se publica al instante y queda anotado como un cambio nuevo.")) return;
    btn.disabled = true;
    try { await api(`wellness/panel/bitacora/${encodeURIComponent(btn.closest("li").dataset.id)}/restaurar`, {}); aviso("Contenido restaurado"); if (E) E.fresco = false; bitacora(c, { summit, espacio, filtro }); }
    catch (x) { fallo(x); aviso(x.message, "malo"); btn.disabled = false; }
  }));
}
function detalleBit(accion, d) {
  const partes = [];
  if (accion === "contenido") {
    const cs = d.campos || Object.keys(d.despues || {});
    if (cs.length) partes.push(`Cambió: ${cs.map((k) => CAMPOS[k] || k).join(", ")}`);
    if (d.restaura) partes.push("Regresó el contenido a como estaba antes de un cambio");
  }
  if (d.nombre) partes.push(`Marca: ${d.nombre}`);
  if (d.email) partes.push(`Correo: ${d.email}`);
  if (d.rol) partes.push(`Rol: ${ROL[d.rol] || d.rol}`);
  if (d.campo) partes.push(`Campo: ${CAMPOS[d.campo] || d.campo}`);
  if (d.texto) partes.push(d.texto);
  return partes.length ? `<p class="bit-det">${partes.map(esc).join(" · ")}</p>` : "";
}

// ======================================================================
// Un espacio
// ======================================================================
const puedeAdmin = () => E && (E.rol === "summit" || E.rol === "admin");
const tiene = (c) => !!E.data && Object.prototype.hasOwnProperty.call(E.data, c);
const esDemo = (c) => !tiene(c);
function demoVal(c) {
  const d = E.demo;
  switch (c) {
    case "productos": return (d.productos || []).map((p) => ({ id: p.id, nombre: p.nombre, cat: p.cat || "", precio: p.precio || "", desc: p.desc || "", img: "", icono: p.icono }));
    case "galeria": return (d.galeria || []).map((g) => ({ titulo: g.titulo || "", img: "", icono: g.icono }));
    case "agenda": return (d.agenda || []).map((a) => ({ fecha: masDias(hoyMx(), a.dia || 0), hora: `${String(a.h ?? 12).padStart(2, "0")}:00`, titulo: a.titulo || "", lugar: a.lugar || "En su local" }));
    case "videos": case "frases": return d[c] ? [...d[c]] : [];
    case "contacto": return { correo: "", whatsapp: "", web: "", instagram: "", ...(d.contacto || {}) };
    default: return d[c] ?? "";
  }
}
const valor = (c) => (tiene(c) ? E.data[c] : demoVal(c));
const marcaActual = () => ({ nombre: valor("nombre"), color: valor("color"), logo: valor("logo") });

async function vistaEspacio(id, t) {
  const v = vuelta;
  if (!E || E.id !== id || !E.fresco) {
    app.innerHTML = cargando();
    try { const r = await api(`wellness/panel/espacios/${encodeURIComponent(id)}`); E = { ...r, id, fresco: true }; }
    catch (x) { if (v === vuelta) { fallo(x, app); if (x.status !== 401) app.insertAdjacentHTML("beforeend", `<p class="centro"><a class="btn sec" href="#">Regresar</a></p>`); } return; }
    if (v !== vuelta) return;
    E.demo = demo(id) || { id, nombre: id, color: "#c9a25a", productos: [], galeria: [], agenda: [], frases: [], contacto: {} };
  }
  const tabs = [["contenido", "Contenido"], ["equipo", "Equipo"]];
  if (puedeAdmin()) tabs.push(["informes", "Informes"], ["contactos", "Contactos"], ["bitacora", "Bitácora"]);
  if (!tabs.some(([k]) => k === t)) t = "contenido";
  const mios = YO.espacios || [];
  const selector = !YO.summit && mios.length > 1
    ? `<label class="campo en-fila selector"><span>Espacio</span><select id="cambiar">${mios.map((e) => `<option value="${esc(e.id)}"${e.id === id ? " selected" : ""}>${esc(e.id === id ? valor("nombre") : e.nombre || nombreEspacio(e.id))}</option>`).join("")}</select></label>` : "";
  app.innerHTML = `<div class="vista">
    ${YO.summit ? `<a class="volver" href="#t=espacios">Todos los espacios</a>` : ""}${selector}
    <header class="vista-cab esp-cab" style="--c:${colorOk(valor("color"))}">
      <div class="esp-id">${medallon(valor("nombre"), valor("color"), valor("logo"), "grande")}<div><h1 id="esp-nombre">${esc(valor("nombre"))}</h1>
        <p class="sub">${TIPO(E.demo)}</p>
        <p class="insignias"><span class="rol">${ROL[E.rol] || E.rol}</span><span class="estado ${E.activo ? "pub" : "ocu"}">${E.activo ? "Publicado" : "Sin publicar"}</span></p></div></div>
      <a class="btn fino" href="../#marca=${esc(encodeURIComponent(id))}" target="_blank" rel="noopener">Ver en la isla</a>
    </header>
    ${nav(tabs, t, (k) => `#espacio=${encodeURIComponent(id)}&t=${k}`)}<div class="cuerpo" id="cuerpo"></div></div>`;
  const sel = app.querySelector("#cambiar"); if (sel) sel.onchange = () => (location.hash = "espacio=" + encodeURIComponent(sel.value));
  const c = app.querySelector("#cuerpo");
  ({ contenido, equipo, informes: informesEspacio, contactos, bitacora: (c) => bitacora(c, { espacio: id }) })[t](c);
}
// el nombre, el color o el logo cambiaron: la cabecera se actualiza sin recargar
function refrescarCab() {
  const cab = app.querySelector(".esp-cab"); if (!cab) return;
  cab.style.setProperty("--c", colorOk(valor("color")));
  cab.querySelector(".med").outerHTML = medallon(valor("nombre"), valor("color"), valor("logo"), "grande");
  cab.querySelector("#esp-nombre").textContent = valor("nombre");
}

// ---------- archivos ----------
const IMG = /^image\/(jpeg|png|webp)$/, VID = /^video\/(mp4|webm)$/;
function elegir(accept, multiple = false) {
  return new Promise((ok) => {
    const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = multiple;
    i.onchange = () => ok([...i.files]); i.addEventListener("cancel", () => ok([]));
    i.click();
  });
}
// achica la imagen en el navegador (lado mayor ≤ max) para que suba rápido; el PNG conserva la transparencia
async function prepararImagen(f, max = 1600) {
  if (!IMG.test(f.type)) throw new Error("Esa imagen no sirve: usa JPG, PNG o WebP.");
  let bmp; try { bmp = await createImageBitmap(f); } catch { if (f.size > 8 * 1024 * 1024) throw new Error("La imagen pesa más de 8 MB."); return f; }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (k === 1 && f.size <= 1.5 * 1024 * 1024) { bmp.close?.(); return f; }
  const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height); bmp.close?.();
  const tipo = f.type === "image/jpeg" ? "image/jpeg" : "image/webp";
  let b = await new Promise((ok) => cv.toBlob(ok, tipo, 0.88));
  if (b && tipo === "image/webp" && b.type !== "image/webp") b = await new Promise((ok) => cv.toBlob(ok, f.type === "image/png" ? "image/png" : "image/jpeg", 0.88));
  if (!b || b.size >= f.size && k === 1) b = f;
  if (b.size > 8 * 1024 * 1024) throw new Error("La imagen pesa más de 8 MB, aun achicada.");
  return new File([b], f.name.replace(/\.\w+$/, "") + "." + b.type.split("/")[1], { type: b.type });
}
function subir(campo, f, alAvance) {
  return new Promise((ok, mal) => {
    const s = sesion(), x = new XMLHttpRequest();
    x.open("POST", `${API}wellness/panel/espacios/${encodeURIComponent(E.id)}/archivo?campo=${encodeURIComponent(campo)}`);
    if (s) x.setRequestHeader("Authorization", "Bearer " + s.token);
    x.setRequestHeader("Content-Type", f.type);
    x.upload.onprogress = (e) => e.lengthComputable && alAvance && alAvance(e.loaded / e.total);
    x.onload = () => {
      let j = {}; try { j = JSON.parse(x.responseText); } catch {}
      if (x.status >= 200 && x.status < 300 && j.url) return ok(j.url);
      const e = new Error(j.error || "No se pudo subir el archivo."); e.status = x.status; if (x.status === 401) localStorage.removeItem(SES); mal(e);
    };
    x.onerror = () => mal(new Error("Se cortó la conexión al subir. Intenta de nuevo."));
    x.send(f);
  });
}
// elige, revisa, achica y sube; pinta el avance en «prog»
async function subirArchivo(campo, { video = false, max = 1600, multiple = false, prog } = {}) {
  const fs = await elegir(video ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp", multiple);
  const urls = [];
  for (const [i, f0] of fs.entries()) {
    const pinta = (k, t) => { if (prog) { prog.hidden = false; prog.querySelector("i").style.width = `${Math.round(k * 100)}%`; prog.querySelector("span").textContent = t; } };
    try {
      let f = f0;
      if (video) {
        if (!VID.test(f.type)) throw new Error("Ese video no sirve: usa MP4 (H.264) o WebM.");
        if (f.size > 95 * 1024 * 1024) throw new Error("El video pesa más de 95 MB. Expórtalo en 1080p con menos calidad.");
      } else { pinta(0, "Preparando imagen…"); f = await prepararImagen(f, max); }
      const de = fs.length > 1 ? ` (${i + 1} de ${fs.length})` : "";
      urls.push(await subir(campo, f, (k) => pinta(k, `Subiendo${de}… ${Math.round(k * 100)}%`)));
    } catch (x) {
      if (x.status === 401) { fallo(x); return urls; }
      aviso(`${f0.name}: ${x.message}`, "malo");
    }
  }
  if (prog) prog.hidden = true;
  return urls;
}
const barraProg = () => `<div class="progreso" hidden><span></span><div><i></i></div></div>`;

// ---------- Contenido: una sección por tema, cada una con su Guardar ----------
// Solo se mandan los campos que tocaste: lo que no tocas sigue saliendo del ejemplo y no se congela en la base.
function limpiar(c, v) {
  const s = (x, n) => String(x ?? "").trim().slice(0, n);
  switch (c) {
    case "productos": return v.map((p) => ({ id: p.id, nombre: s(p.nombre, 80), cat: s(p.cat, 40), precio: s(p.precio, 30), desc: s(p.desc, 600), ...(p.img ? { img: p.img } : {}) }));
    case "galeria": return v.map((g) => ({ titulo: s(g.titulo, 80), ...(g.img ? { img: g.img } : {}) }));
    case "agenda": return [...v].sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora)).map((a) => ({ fecha: a.fecha, hora: a.hora, titulo: s(a.titulo, 100), lugar: a.lugar }));
    case "frases": return v.map((f) => s(f, 80)).filter(Boolean);
    case "videos": return v.filter(Boolean);
    case "contacto": return { correo: s(v.correo, 120), whatsapp: s(v.whatsapp, 40), web: s(v.web, 200), instagram: s(v.instagram, 60) };
    case "color": case "logo": case "vertical": case "arreglo": case "vitrina": return v || "";
    default: return typeof v === "string" ? v.trim() : v;
  }
}
function seccion({ titulo, ayuda, campos, pintar, validar }) {
  const el = document.createElement("section"); el.className = "bloque seccion";
  let borr, toc;
  const reiniciar = () => { borr = {}; for (const c of campos) borr[c] = structuredClone(valor(c)); toc = new Set(); };
  reiniciar();
  function montar(msg) {
    el.innerHTML = `<header class="sec-cab"><h3>${esc(titulo)}</h3>${campos.every(esDemo) ? tagDemo : ""}</header>${ayuda ? `<p class="nota">${ayuda}</p>` : ""}
      <div class="sec-cuerpo"></div><footer class="sec-pie"><span class="sec-estado ${msg ? "ok" : ""}">${esc(msg || "")}</span><button class="btn" data-guardar disabled>Guardar</button></footer>`;
    const cuerpo = el.querySelector(".sec-cuerpo"), btn = el.querySelector("[data-guardar]"), est = el.querySelector(".sec-estado");
    const tocar = (c) => { toc.add(c); btn.disabled = false; est.textContent = "Cambios sin guardar"; est.className = "sec-estado pend"; };
    pintar(cuerpo, borr, tocar);
    btn.onclick = async () => {
      const malo = validar && validar(borr);
      if (malo) { est.textContent = malo; est.className = "sec-estado mal"; return; }
      const data = {}; toc.forEach((c) => (data[c] = limpiar(c, borr[c])));
      btn.disabled = true; est.textContent = "Guardando…"; est.className = "sec-estado";
      try {
        const r = await api(`wellness/panel/espacios/${encodeURIComponent(E.id)}`, { data });
        E.data = r.data || { ...(E.data || {}), ...data }; if (r.at) E.at = r.at;
        reiniciar();
        montar(r.sinCambios ? "No había cambios" : E.activo ? "Publicado al instante en la isla" : "Guardado. Se verá en la isla cuando los organizadores publiquen el espacio");
        refrescarCab();
      } catch (x) {
        if (x.status === 401) return fallo(x);
        est.textContent = x.message; est.className = "sec-estado mal"; btn.disabled = false;
      }
    };
  }
  montar();
  return el;
}
const etiqueta = (c, t) => `<span>${esc(t)}${esDemo(c) ? tagDemo : ""}</span>`;
const subir1 = (b, c) => `<button type="button" class="btn sec fino" data-sube="${c}">${b}</button>`;
const mover = (i, n) => `<button type="button" class="mini" data-arriba="${i}" ${i === 0 ? "disabled" : ""} aria-label="Subir">&#8593;</button><button type="button" class="mini" data-abajo="${i}" ${i === n - 1 ? "disabled" : ""} aria-label="Bajar">&#8595;</button>`;
function intercambiar(arr, i, j) { if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }

function contenido(c) {
  c.innerHTML = `<p class="cinta ${E.activo ? "pub" : ""}">${E.activo ? "Lo que guardes se publica al instante en la isla." : "Este espacio aún no está publicado: la isla muestra el contenido de ejemplo. Lo que guardes aquí se verá cuando los organizadores lo publiquen."}
    Lo que dice <span class="tag">De ejemplo</span> todavía no lo ha cambiado tu marca.</p>`;
  const S = [secDatos(), secIdentidad(), secPantallas(), secFrases()];
  if (!E.demo.gran) S.push(secArreglo());
  S.push(secCatalogo(), secGaleria(), secAgenda(), secContacto());
  S.forEach((s) => c.appendChild(s));
}

function secDatos() {
  return seccion({
    titulo: "Datos", campos: ["nombre", "giro", "lema", "descripcion", "color", "icono"],
    ayuda: "Así se presenta tu marca en su local, en su página y en «Ir a».",
    validar: (b) => (!String(b.nombre || "").trim() ? "El nombre no puede ir vacío." : ""),
    pintar(cu, b, tocar) {
      cu.innerHTML = `<div class="campos">
        <label class="campo">${etiqueta("nombre", "Nombre de la marca")}<input data-c="nombre" maxlength="60" value="${esc(b.nombre)}"></label>
        <label class="campo">${etiqueta("giro", "Giro")}<input data-c="giro" maxlength="80" value="${esc(b.giro)}" placeholder="ej. Tés e infusiones"></label>
        <label class="campo ancho">${etiqueta("lema", "Lema")}<input data-c="lema" maxlength="120" value="${esc(b.lema)}"></label>
        <label class="campo ancho">${etiqueta("descripcion", "Descripción")}<textarea data-c="descripcion" maxlength="1500" rows="5" placeholder="Quiénes son, qué hacen y qué hace especial a la marca.">${esc(b.descripcion)}</textarea><small class="cuenta"></small></label>
        <label class="campo">${etiqueta("color", "Color de la marca")}<span class="color"><input type="color" data-c="color" value="${esc(colorOk(b.color))}"><code>${esc(colorOk(b.color))}</code></span></label>
        <label class="campo">${etiqueta("icono", "Icono")}<input data-c="icono" maxlength="8" value="${esc(b.icono)}" class="icono-in"><small>Un emoji. Se usa cuando no hay logo.</small></label>
      </div>`;
      const cuenta = cu.querySelector(".cuenta"), ta = cu.querySelector("textarea");
      const contar = () => (cuenta.textContent = `${ta.value.length} de 1500`); contar();
      cu.querySelectorAll("[data-c]").forEach((i) => (i.oninput = () => {
        b[i.dataset.c] = i.value; tocar(i.dataset.c);
        if (i.type === "color") i.nextElementSibling.textContent = i.value;
        if (i === ta) contar();
      }));
    },
  });
}

function secIdentidad() {
  return seccion({
    titulo: "Identidad", campos: ["logo", "vertical"],
    ayuda: "El logo va en los medallones del local y en su página. La imagen vertical va en las pantallas verticales de la fachada.",
    pintar: function p(cu, b, tocar) {
      const caja = (c, t, nota, forma) => `<div class="ident ${forma}"><b>${t}</b>
        <div class="ident-vista">${b[c] ? `<img src="${esc(b[c])}" alt="">` : `<span class="tenue">Sin imagen${c === "logo" ? ": se ven las iniciales" : ""}</span>`}</div>
        <small>${nota}</small><div class="fila">${subir1(b[c] ? "Cambiar imagen" : "Subir imagen", c)}${b[c] ? `<button type="button" class="btn sec fino" data-quita="${c}">Quitar</button>` : ""}</div>${barraProg()}</div>`;
      cu.innerHTML = `<div class="idents">${caja("logo", "Logo", "Cuadrado, 1080 × 1080 px. Mejor PNG con fondo transparente.", "cuadro")}${caja("vertical", "Imagen vertical", "9:16, 1080 × 1920 px. JPG o PNG.", "vert")}</div>`;
      cu.querySelectorAll("[data-sube]").forEach((btn) => (btn.onclick = async () => {
        const c = btn.dataset.sube; btn.disabled = true;
        const [url] = await subirArchivo(c, { max: c === "logo" ? 1080 : 1920, prog: btn.closest(".ident").querySelector(".progreso") });
        if (url) { b[c] = url; tocar(c); p(cu, b, tocar); } else btn.disabled = false;
      }));
      cu.querySelectorAll("[data-quita]").forEach((btn) => (btn.onclick = () => { b[btn.dataset.quita] = ""; tocar(btn.dataset.quita); p(cu, b, tocar); }));
    },
  });
}

function secPantallas() {
  return seccion({
    titulo: "Pantallas", campos: ["videos"],
    ayuda: "Hasta 4 videos que se reproducen en las pantallas de tu espacio. Horizontales 16:9, 1080p, MP4 (H.264), hasta 95 MB cada uno.",
    pintar: function p(cu, b, tocar) {
      const vs = b.videos || (b.videos = []);
      cu.innerHTML = `<div class="videos">${vs.map((u, i) => `<div class="vid"><video src="${esc(u)}" controls muted playsinline preload="metadata"></video>
        <div class="fila"><span class="tenue">Video ${i + 1}</span>${mover(i, vs.length)}<button type="button" class="btn sec fino" data-quitar="${i}">Quitar</button></div></div>`).join("") || `<p class="vacio">Sin videos: las pantallas muestran el contenido de ejemplo.</p>`}</div>
        ${vs.length < 4 ? `<div class="fila">${subir1("Agregar video", "videos")}</div>${barraProg()}` : `<p class="nota">Ya tienes los 4 videos. Quita uno para subir otro.</p>`}`;
      cu.querySelectorAll("[data-quitar]").forEach((x) => (x.onclick = () => { if (!confirm("¿Quitar este video?")) return; vs.splice(+x.dataset.quitar, 1); tocar("videos"); p(cu, b, tocar); }));
      cu.querySelectorAll("[data-arriba]").forEach((x) => (x.onclick = () => { intercambiar(vs, +x.dataset.arriba, +x.dataset.arriba - 1); tocar("videos"); p(cu, b, tocar); }));
      cu.querySelectorAll("[data-abajo]").forEach((x) => (x.onclick = () => { intercambiar(vs, +x.dataset.abajo, +x.dataset.abajo + 1); tocar("videos"); p(cu, b, tocar); }));
      const btn = cu.querySelector("[data-sube]");
      if (btn) btn.onclick = async () => {
        btn.disabled = true;
        const [url] = await subirArchivo("videos", { video: true, prog: cu.querySelector(".progreso") });
        if (url && vs.length < 4) { vs.push(url); tocar("videos"); p(cu, b, tocar); } else btn.disabled = false;
      };
    },
  });
}

function secFrases() {
  return seccion({
    titulo: "Mensajes de la pantalla", campos: ["frases"],
    ayuda: "Hasta 6 frases cortas que pasan en las pantallas y letreros de tu espacio.",
    pintar: function p(cu, b, tocar) {
      const fs = b.frases || (b.frases = []);
      cu.innerHTML = `<div class="lista-frases">${fs.map((f, i) => `<div class="fila frase"><input data-i="${i}" maxlength="80" value="${esc(f)}" placeholder="Frase ${i + 1}"><button type="button" class="btn sec fino" data-quitar="${i}">Quitar</button></div>`).join("")}</div>
        ${fs.length < 6 ? `<button type="button" class="btn sec fino" data-mas>Agregar frase</button>` : ""}`;
      cu.querySelectorAll("[data-i]").forEach((i) => (i.oninput = () => { fs[+i.dataset.i] = i.value; tocar("frases"); }));
      cu.querySelectorAll("[data-quitar]").forEach((x) => (x.onclick = () => { fs.splice(+x.dataset.quitar, 1); tocar("frases"); p(cu, b, tocar); }));
      const mas = cu.querySelector("[data-mas]"); if (mas) mas.onclick = () => { fs.push(""); tocar("frases"); p(cu, b, tocar); cu.querySelector(`[data-i="${fs.length - 1}"]`)?.focus(); };
    },
  });
}

function secArreglo() {
  return seccion({
    titulo: "Arreglo del local", campos: ["arreglo", "vitrina"],
    ayuda: "Qué va en cada pared de adentro de tu local.",
    pintar(cu, b, tocar) {
      cu.innerHTML = `<div class="opciones">${Object.entries(ARREGLOS).map(([k, a]) => `<label class="opcion"><input type="radio" name="arreglo-${esc(E.id)}" value="${k}" data-c="arreglo" ${b.arreglo === k ? "checked" : ""}><span><b>${esc(a.nombre)}</b><small>${esc(a.desc)}</small></span></label>`).join("")}</div>
        <h4>Vitrina ${esDemo("vitrina") ? tagDemo : ""}</h4>
        <div class="opciones">
          <label class="opcion"><input type="radio" name="vitrina-${esc(E.id)}" value="solo" data-c="vitrina" ${b.vitrina === "solo" ? "checked" : ""}><span><b>Solo los que hay</b><small>Muestra tus productos más grandes, sin repetir.</small></span></label>
          <label class="opcion"><input type="radio" name="vitrina-${esc(E.id)}" value="repetir" data-c="vitrina" ${b.vitrina === "repetir" ? "checked" : ""}><span><b>Llenar la vitrina</b><small>Repite tus productos hasta llenar los 50 lugares.</small></span></label>
        </div>`;
      cu.querySelectorAll("[data-c]").forEach((i) => (i.onchange = () => { b[i.dataset.c] = i.value; tocar(i.dataset.c); }));
    },
  });
}

function secCatalogo() {
  let q = "";
  const abiertos = new Set();
  return seccion({
    titulo: "Catálogo", campos: ["productos"],
    ayuda: "Hasta 100 productos. Imagen cuadrada o 4:5. Lo que aparece primero sale primero en la vitrina.",
    validar: (b) => (b.productos.some((p) => !String(p.nombre || "").trim()) ? "Hay un producto sin nombre." : ""),
    pintar: function p(cu, b, tocar) {
      const ps = b.productos;
      cu.innerHTML = `<div class="barra-herr"><input type="search" class="buscar" placeholder="Buscar producto o categoría" value="${esc(q)}"><span class="nota">${ps.length} de 100</span>${ps.length < 100 ? `<button type="button" class="btn sec fino" data-mas>Agregar producto</button>` : ""}</div><ul class="prods"></ul>`;
      const ul = cu.querySelector(".prods");
      const lista = () => {
        const qq = q.toLowerCase();
        const vis = ps.map((x, i) => [x, i]).filter(([x]) => !qq || `${x.nombre} ${x.cat} ${x.desc}`.toLowerCase().includes(qq));
        ul.innerHTML = vis.map(([x, i]) => `<li class="prod" data-i="${i}"><details${abiertos.has(x.id) ? " open" : ""}>
          <summary><span class="miniatura">${x.img ? `<img src="${esc(x.img)}" alt="">` : esc(x.icono || "")}</span><span class="prod-t"><b>${esc(x.nombre || "Sin nombre")}</b><small>${esc([x.cat, x.precio].filter(Boolean).join(" · "))}</small></span>
            <span class="prod-acc">${mover(i, ps.length)}</span></summary>
          <div class="campos">
            <label class="campo"><span>Nombre</span><input data-k="nombre" maxlength="80" value="${esc(x.nombre)}"></label>
            <label class="campo"><span>Categoría</span><input data-k="cat" maxlength="40" value="${esc(x.cat)}" placeholder="ej. Tés"></label>
            <label class="campo"><span>Precio</span><input data-k="precio" maxlength="30" value="${esc(x.precio)}" placeholder="ej. $250 MXN"></label>
            <label class="campo ancho"><span>Descripción</span><textarea data-k="desc" maxlength="600" rows="3">${esc(x.desc)}</textarea></label>
            <div class="campo ancho"><span>Imagen</span><div class="fila">${x.img ? `<img class="prev-chica" src="${esc(x.img)}" alt="">` : ""}${subir1(x.img ? "Cambiar imagen" : "Subir imagen", "producto")}${x.img ? `<button type="button" class="btn sec fino" data-sinimg>Quitar imagen</button>` : ""}<button type="button" class="btn sec fino peligro" data-quitar>Quitar producto</button></div>${barraProg()}</div>
          </div></details></li>`).join("") || vacio(q ? "Ningún producto coincide." : "Sin productos.");
        ul.querySelectorAll(".prod").forEach((li) => {
          const i = +li.dataset.i, x = ps[i], d = li.querySelector("details");
          d.ontoggle = () => (d.open ? abiertos.add(x.id) : abiertos.delete(x.id));
          li.querySelectorAll("[data-k]").forEach((inp) => (inp.oninput = () => {
            x[inp.dataset.k] = inp.value; tocar("productos");
            li.querySelector(".prod-t b").textContent = x.nombre || "Sin nombre";
            li.querySelector(".prod-t small").textContent = [x.cat, x.precio].filter(Boolean).join(" · ");
          }));
          li.querySelector("[data-arriba]").onclick = (e) => { e.preventDefault(); intercambiar(ps, i, i - 1); tocar("productos"); lista(); };
          li.querySelector("[data-abajo]").onclick = (e) => { e.preventDefault(); intercambiar(ps, i, i + 1); tocar("productos"); lista(); };
          li.querySelector("[data-quitar]").onclick = () => { if (!confirm(`¿Quitar «${x.nombre || "este producto"}» del catálogo?`)) return; ps.splice(i, 1); tocar("productos"); p(cu, b, tocar); };
          const si = li.querySelector("[data-sinimg]"); if (si) si.onclick = () => { x.img = ""; tocar("productos"); lista(); };
          li.querySelector("[data-sube]").onclick = async (e) => {
            e.target.disabled = true;
            const [url] = await subirArchivo("producto", { prog: li.querySelector(".progreso") });
            if (url) { x.img = url; tocar("productos"); lista(); } else e.target.disabled = false;
          };
        });
      };
      lista();
      cu.querySelector(".buscar").oninput = (e) => { q = e.target.value; lista(); };
      const mas = cu.querySelector("[data-mas]");
      if (mas) mas.onclick = () => {
        const x = { id: "p" + Date.now().toString(36), nombre: "", cat: "", precio: "", desc: "", img: "" };
        ps.unshift(x); abiertos.add(x.id); q = ""; tocar("productos"); p(cu, b, tocar);
        cu.querySelector('.prod [data-k="nombre"]')?.focus();
      };
    },
  });
}

function secGaleria() {
  return seccion({
    titulo: "Galería", campos: ["galeria"],
    ayuda: "Hasta 24 imágenes con su título. Cuadradas o 4:5 se ven mejor.",
    validar: (b) => (b.galeria.some((g) => !g.img && !g.icono) ? "Hay una imagen vacía." : ""),
    pintar: function p(cu, b, tocar) {
      const gs = b.galeria;
      cu.innerHTML = `<div class="barra-herr"><span class="nota">${gs.length} de 24</span>${gs.length < 24 ? subir1("Agregar imágenes", "galeria") : ""}</div>${barraProg()}
        <div class="galeria">${gs.map((g, i) => `<figure class="gal" data-i="${i}"><div class="gal-img">${g.img ? `<img src="${esc(g.img)}" alt="">` : `<span>${esc(g.icono || "")}</span>`}</div>
          <input data-t maxlength="80" value="${esc(g.titulo)}" placeholder="Título">
          <div class="fila">${mover(i, gs.length)}<button type="button" class="btn sec fino" data-quitar>Quitar</button></div></figure>`).join("") || vacio("Sin imágenes.")}</div>`;
      cu.querySelectorAll(".gal").forEach((fig) => {
        const i = +fig.dataset.i;
        fig.querySelector("[data-t]").oninput = (e) => { gs[i].titulo = e.target.value; tocar("galeria"); };
        fig.querySelector("[data-arriba]").onclick = () => { intercambiar(gs, i, i - 1); tocar("galeria"); p(cu, b, tocar); };
        fig.querySelector("[data-abajo]").onclick = () => { intercambiar(gs, i, i + 1); tocar("galeria"); p(cu, b, tocar); };
        fig.querySelector("[data-quitar]").onclick = () => { gs.splice(i, 1); tocar("galeria"); p(cu, b, tocar); };
      });
      const btn = cu.querySelector("[data-sube]");
      if (btn) btn.onclick = async () => {
        btn.disabled = true;
        const urls = await subirArchivo("galeria", { multiple: true, prog: cu.querySelector(".progreso") });
        const caben = urls.slice(0, 24 - gs.length);
        if (caben.length < urls.length) aviso("La galería admite 24 imágenes: algunas no se agregaron.", "malo");
        caben.forEach((u) => gs.push({ titulo: "", img: u }));
        if (caben.length) tocar("galeria");
        p(cu, b, tocar);
      };
    },
  });
}

const LUGARES = ["En su local", "Auditorio", "Escenario chico"];
function secAgenda() {
  return seccion({
    titulo: "Agenda", campos: ["agenda"],
    ayuda: "Hasta 30 eventos. La hora es la de México (Ciudad de México); cada visitante la ve también en su hora.",
    validar: (b) => (b.agenda.some((a) => !a.fecha || !/^\d{2}:\d{2}$/.test(a.hora || "") || !String(a.titulo || "").trim()) ? "Cada evento necesita fecha, hora y título." : ""),
    pintar: function p(cu, b, tocar) {
      const as = b.agenda;
      cu.innerHTML = `<div class="barra-herr"><span class="nota">${as.length} de 30</span>${as.length < 30 ? `<button type="button" class="btn sec fino" data-mas>Agregar evento</button>` : ""}</div>
        <ul class="agenda">${as.map((a, i) => `<li data-i="${i}">
          <label class="campo"><span>Fecha</span><input type="date" data-k="fecha" value="${esc(a.fecha)}"></label>
          <label class="campo"><span>Hora de México</span><input type="time" data-k="hora" value="${esc(a.hora)}" step="300"></label>
          <label class="campo ancho"><span>Título</span><input data-k="titulo" maxlength="100" value="${esc(a.titulo)}"></label>
          <label class="campo"><span>Lugar</span><select data-k="lugar">${LUGARES.map((l) => `<option${l === a.lugar ? " selected" : ""}>${l}</option>`).join("")}</select></label>
          <button type="button" class="btn sec fino" data-quitar>Quitar</button></li>`).join("") || vacio("Sin eventos.")}</ul>
        <p class="nota">Al guardar se ordenan por fecha y hora. Auditorio y escenario chico los confirma la organización.</p>`;
      cu.querySelectorAll(".agenda li").forEach((li) => {
        const a = as[+li.dataset.i];
        li.querySelectorAll("[data-k]").forEach((i) => (i.oninput = i.onchange = () => { a[i.dataset.k] = i.value; tocar("agenda"); }));
        li.querySelector("[data-quitar]").onclick = () => { as.splice(+li.dataset.i, 1); tocar("agenda"); p(cu, b, tocar); };
      });
      const mas = cu.querySelector("[data-mas]");
      if (mas) mas.onclick = () => { as.push({ fecha: hoyMx(), hora: "12:00", titulo: "", lugar: "En su local" }); tocar("agenda"); p(cu, b, tocar); cu.querySelector(".agenda li:last-child [data-k=titulo]")?.focus(); };
    },
  });
}

function secContacto() {
  return seccion({
    titulo: "Contacto", campos: ["contacto"],
    ayuda: "Los botones de contacto de la página de tu marca.",
    pintar(cu, b, tocar) {
      const k = b.contacto || (b.contacto = {});
      const campo = (c, t, tipo, ph) => `<label class="campo"><span>${t}</span><input data-k="${c}" type="${tipo}" value="${esc(k[c])}" placeholder="${ph}"></label>`;
      cu.innerHTML = `<div class="campos">${campo("correo", "Correo", "email", "hola@tumarca.com")}${campo("whatsapp", "WhatsApp", "tel", "+52 999 000 0000")}${campo("web", "Sitio web", "url", "https://tumarca.com")}${campo("instagram", "Instagram", "text", "@tumarca")}</div>`;
      cu.querySelectorAll("[data-k]").forEach((i) => (i.oninput = () => { k[i.dataset.k] = i.value; tocar("contacto"); }));
    },
  });
}

// ---------- Equipo ----------
async function equipo(c) {
  const v = vuelta;
  c.innerHTML = cargando();
  let r;
  try { r = await api(`wellness/panel/espacios/${encodeURIComponent(E.id)}/equipo`); } catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  const puede = !!r.puedeAdmin, gente = r.equipo || [];
  c.innerHTML = `<section class="bloque"><h3>Equipo del espacio</h3>
    <p class="nota"><b>Administrador:</b> edita, maneja el equipo y ve informes y contactos. <b>Editor:</b> solo edita el contenido.</p>
    <ul class="personas">${gente.map((p) => `<li data-email="${esc(p.email)}"><div class="persona"><b>${esc(p.name || p.email)}</b><small>${esc(p.email)}</small>
      ${p.cuenta === false ? `<small class="aviso-txt">Sin cuenta aún: tendrá acceso al registrarse con ese correo</small>` : ""}</div>
      ${puede ? `<select data-rol aria-label="Rol"><option value="admin"${p.rol === "admin" ? " selected" : ""}>Administrador</option><option value="editor"${p.rol === "editor" ? " selected" : ""}>Editor</option></select><button class="btn sec fino" data-quitar>Quitar</button>` : `<span class="rol">${ROL[p.rol] || p.rol}</span>`}
    </li>`).join("") || `<li>${vacio("Todavía no hay nadie en el equipo.")}</li>`}</ul></section>
    ${puede ? `<section class="bloque"><h3>Agregar al equipo</h3><form class="forma en-linea">
      <label class="campo"><span>Correo</span><input name="email" type="email" required placeholder="correo@ejemplo.com"></label>
      <label class="campo"><span>Rol</span><select name="rol"><option value="editor">Editor</option><option value="admin">Administrador</option></select></label>
      <button class="btn" type="submit">Agregar</button></form><p class="error" hidden></p>
      <p class="nota">Entra a este panel con su cuenta de Vórtice VR y ese mismo correo.</p></section>` : `<p class="nota">Solo los administradores del espacio pueden cambiar el equipo.</p>`}`;
  if (!puede) return;
  c.querySelectorAll("[data-rol]").forEach((s) => (s.onchange = async () => {
    const email = s.closest("li").dataset.email;
    try { await api(`wellness/panel/espacios/${encodeURIComponent(E.id)}/equipo`, { email, rol: s.value }); aviso("Rol cambiado"); }
    catch (x) { fallo(x); aviso(x.message, "malo"); equipo(c); }
  }));
  c.querySelectorAll("[data-quitar]").forEach((b) => (b.onclick = async () => {
    const email = b.closest("li").dataset.email;
    if (!confirm(`¿Quitar a ${email} del equipo? Ya no podrá entrar a este espacio.`)) return;
    b.disabled = true;
    try { await api(`wellness/panel/espacios/${encodeURIComponent(E.id)}/equipo`, { email }, "DELETE"); aviso("Quitado del equipo"); equipo(c); }
    catch (x) { fallo(x); aviso(x.message, "malo"); b.disabled = false; }
  }));
  const f = c.querySelector("form.en-linea"), err = c.querySelector(".bloque:last-child .error");
  f.onsubmit = async (e) => {
    e.preventDefault(); err.hidden = true;
    const email = f.email.value.trim(); if (!email) return;
    try { await api(`wellness/panel/espacios/${encodeURIComponent(E.id)}/equipo`, { email, rol: f.rol.value }); aviso("Agregado al equipo"); equipo(c); }
    catch (x) { if (x.status === 401) return fallo(x); err.textContent = x.message; err.hidden = false; }
  };
}

// ---------- Informes del espacio ----------
const productosActuales = () => { const m = new Map(); for (const p of valor("productos") || []) m.set(p.id, p.nombre); for (const p of E.demo.productos || []) if (!m.has(p.id)) m.set(p.id, p.nombre); return m; };
async function informesEspacio(c) {
  const v = vuelta;
  c.innerHTML = periodo() + cargando();
  alPeriodo(c, informesEspacio);
  let r;
  try { r = await api(`wellness/panel/espacios/${encodeURIComponent(E.id)}/informes?dias=${DIAS}`); } catch (x) { if (v === vuelta) fallo(x, c.querySelector(".cargando")); return; }
  if (v !== vuelta) return;
  const nombres = productosActuales();
  const lugares = r.lugares || [];
  c.innerHTML = periodo() + `
    <div class="tiles">
      ${tile(pct(r.porcentaje), "de la gente del Summit entró a tu espacio", `${num(r.visitantes)} de ${num(r.visitantesSummit)} visitantes`, "destacado")}
      ${tile(num(r.visitantes), "Visitantes", "personas distintas")}
      ${tile(num(r.entradas), "Entradas", "veces que entraron")}
      ${tile(num(r.conCuenta), "Con cuenta")}
      ${tile(num(r.regresan), "Regresan", "volvieron otro día")}
      ${tile(dur(r.promedioVisita), "Tiempo promedio por visita")}
      ${tile(dur(r.promedioPersona), "Tiempo promedio por persona", `${dur(r.ms)} en total`)}
      ${tile(num(r.contactos), "Contactos", "tarjetas recibidas")}
    </div>
    ${bloque("Visitantes por día", barras(r.porDia, "visitantes", (d) => `${num(d.visitantes)} visitantes · ${num(d.entradas)} entradas · ${dur(d.ms)}`))}
    <div class="dos">
      ${bloque("Lo que más interesa", barrasH((r.clics || []).map((k) => ({ t: nombreClic(k.clic), n: k.n, sub: `${num(k.personas)} personas` }))))}
      ${bloque("Productos más vistos", barrasH((r.productos || []).map((k) => ({ t: nombres.get(k.p) || k.p, n: k.n, sub: `${num(k.personas)} personas` })), "Aún nadie ha abierto un producto en este periodo."))}
    </div>
    <div class="dos">
      ${bloque("De dónde entran", barrasH((r.origen || []).map((o) => ({ t: nombreZona(o.tz), n: o.n }))))}
      ${E.demo.gran || lugares.length > 1 ? bloque(E.demo.gran ? "Pisos" : "Lugares", barrasH(lugares.map((l) => ({ t: nombreLugar(l.lugar), n: l.entradas, sub: dur(l.ms) })))) : ""}
    </div>`;
  alPeriodo(c, informesEspacio);
}

// ---------- Contactos ----------
async function contactos(c) {
  const v = vuelta;
  c.innerHTML = cargando();
  let r;
  try { r = await api(`wellness/panel/espacios/${encodeURIComponent(E.id)}/contactos`); } catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  const todos = r.contactos || [], nombres = productosActuales();
  let q = "";
  c.innerHTML = `<p class="cinta">Solo aparecen las personas que tienen activado compartir su tarjeta con las marcas.</p>
    <div class="barra-herr"><input type="search" class="buscar" placeholder="Buscar por nombre, correo, empresa o país"><span class="nota cuenta"></span><button class="btn" data-csv ${todos.length ? "" : "disabled"}>Descargar CSV</button></div>
    <div class="contactos"></div>`;
  const caja = c.querySelector(".contactos"), cuenta = c.querySelector(".cuenta");
  const wa = (t) => String(t || "").replace(/\D/g, "");
  function dibujar() {
    const qq = q.toLowerCase();
    const ls = todos.filter((p) => !qq || [p.nombre, p.correo, p.whatsapp, p.empresa, p.cargo, p.pais, p.perfil].join(" ").toLowerCase().includes(qq));
    cuenta.textContent = `${ls.length} de ${todos.length}`;
    caja.innerHTML = ls.map((p) => {
      const prods = (p.productos || []).map((id) => nombres.get(id) || id);
      return `<article class="contacto"><header><b>${esc(p.nombre || "Sin nombre")}</b>${p.empresa || p.cargo ? `<small>${esc([p.cargo, p.empresa].filter(Boolean).join(" · "))}</small>` : ""}</header>
        <dl>
          ${p.correo ? `<dt>Correo</dt><dd><a href="mailto:${esc(p.correo)}">${esc(p.correo)}</a></dd>` : ""}
          ${p.whatsapp ? `<dt>WhatsApp</dt><dd>${wa(p.whatsapp).length >= 8 ? `<a href="https://wa.me/${wa(p.whatsapp)}" target="_blank" rel="noopener">${esc(p.whatsapp)}</a>` : esc(p.whatsapp)}</dd>` : ""}
          ${p.pais ? `<dt>País</dt><dd>${esc(p.pais)}</dd>` : ""}
          ${p.perfil ? `<dt>Perfil</dt><dd>${esc(p.perfil)}</dd>` : ""}
          <dt>Visitas</dt><dd>${num(p.visitas)} en ${num(p.dias)} ${p.dias === 1 ? "día" : "días"} · ${dur(p.ms)}</dd>
          ${p.origen ? `<dt>Entró desde</dt><dd>${esc(nombreZona(p.origen))}</dd>` : ""}
          <dt>Primera vez</dt><dd>${esc(fechaHora(p.primera))}</dd>
          <dt>Última vez</dt><dd>${esc(fechaHora(p.ultima))}</dd>
        </dl>
        ${prods.length ? `<p class="chips"><span class="tenue">Productos que vio:</span> ${prods.slice(0, 12).map((n) => `<span class="chip">${esc(n)}</span>`).join("")}${prods.length > 12 ? `<span class="chip">+${prods.length - 12}</span>` : ""}</p>` : ""}</article>`;
    }).join("") || vacio(todos.length ? "Nadie coincide con la búsqueda." : "Todavía no tienes contactos. Llegan cuando alguien con la tarjeta compartida entra a tu espacio.");
  }
  dibujar();
  c.querySelector(".buscar").oninput = (e) => { q = e.target.value.trim(); dibujar(); };
  c.querySelector("[data-csv]").onclick = async (e) => {
    const b = e.target; b.disabled = true; b.textContent = "Preparando…";
    try {
      const s = sesion(), r = await fetch(`${API}wellness/panel/espacios/${encodeURIComponent(E.id)}/contactos?csv=1`, { headers: s ? { Authorization: "Bearer " + s.token } : {} });
      if (!r.ok) { let j = {}; try { j = await r.json(); } catch {} const x = new Error(j.error || "No se pudo descargar."); x.status = r.status; throw x; }
      const blob = await r.blob(), a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `contactos-${E.id}-${hoyMx()}.csv`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    } catch (x) { if (x.status === 401) return fallo(x); aviso(x.message || "No se pudo descargar.", "malo"); }
    b.disabled = false; b.textContent = "Descargar CSV";
  };
}

// ---------- la verificación de edad de la isla, con rutas desde aquí ----------
{
  const capa = document.querySelector(".edad");
  if (capa) {
    const img = capa.querySelector("img"); if (img) img.src = "../modelos/locales/texturas/wbs-sello.png";
    const no = capa.querySelector("[data-no]"); if (no) no.onclick = () => (location.href = "../../");
  }
}

arrancar();
