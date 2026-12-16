// Panel de administración del Wellness Business Summit (13 dic 2026).
// Los organizadores (admins del Summit) ven informes, asignan espacios, publican u ocultan y manejan administradores.
// Cada marca edita el contenido de su espacio, su equipo, y (si es administradora) ve informes, contactos y bitácora.
// Sesión: la cuenta de Vórtice VR (vvr-sesion, la misma que la isla y vorticevr.mx). Servidor: /api/wellness/panel/*.
import { MARCAS, ARREGLOS, deVortice } from "../js/datos.js";
import { campoPass } from "../js/ojo.js";
import { PAQUETES, ORDEN_PAQUETES, ESPACIOS, espacio, croquis, CSS_CROQUIS, conPropios, PROPIOS } from "../js/espacios.js";

const API = new URL("../../api/", location.href).href;
const SES = "vvr-sesion";
const MX = "America/Mexico_City";
const app = document.getElementById("app");
{ const st = document.createElement("style"); st.textContent = CSS_CROQUIS; document.head.appendChild(st); }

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
// tipo de espacio = su paquete (espacios.js); clave y zona para ubicarlo en el croquis
const tipoDe = (id) => espacio(id)?.tipo || "basico";
const TIPO = (id) => PAQUETES[tipoDe(id)]?.nombre || "Espacio";
const ubicacion = (id) => { const e = espacio(id); return e ? `${e.clave} · ${e.zona}` : ""; };
const ESTADO_SOL = { pendiente: "Pendiente", aprobada: "Aprobada", rechazada: "Rechazada", cancelada: "Cancelada" };
const INTERES = { exponer: "Le interesa exponer", marca: "Tiene una marca", visitar: "Solo visitar" };
const CATEGORIAS = ["Alimentos y bebidas", "Cosmética y cuidado personal", "Spa y bienestar", "Yoga y movimiento", "Salud y nutrición", "Hogar y decoración", "Moda y textiles", "Arte y artesanía", "Turismo y hospedaje", "Servicios", "Otra"];
// nombres de las marcas del catálogo (se llena con lo que llega del servidor)
const CAT = new Map();
const nombreMarca = (id) => CAT.get(id) || id;
const anotarMarcas = (ls) => (ls || []).forEach((m) => m && m.id && CAT.set(m.id, m.nombre));
const ROL = { summit: "Organización", admin: "Administrador", editor: "Editor", dueno: "Dueño" };
const CLICS = {
  pantalla: "Pantallas tocadas", video_grande: "Videos en grande", video_completo: "Videos vistos completos", producto: "Productos vistos",
  catalogo: "Catálogo abierto", galeria: "Galería vista", info: "Información del local", solicitar: "Solicitar información",
  tarjeta_enviada: "Tarjetas recibidas", contacto: "Contacto abierto", micrositio: "Página de la marca", ir_marca: "Llegaron con «Ir a»",
  buzon: "Mensajes al buzón", agenda: "Agenda vista", agendar: "Eventos agendados", buzon_entrar: "Entraron a su cuenta", buzon_cuenta: "Crearon cuenta",
  // la página web y la portada (14 dic 2026)
  puerta_web: "Portada: eligieron la web", puerta_3d: "Portada: eligieron la isla 3D", desde_web: "Llegaron a su local desde la web",
  ir_isla_marca: "De la web a su local en la isla", "ir_isla_marca-pie": "De la web a su local en la isla", ir_isla_cabecera: "De la web a la isla", ir_isla_banda: "De la web a la isla", ir_isla_barra: "De la web a la isla",
  ir_exponer: "De la web a «Expón tu marca»", desde_web_lugar: "Llegaron a un lugar desde la web", bienvenida_cerrar: "Cerraron el registro",
  ir_isla_hero: "De la web a la isla", ir_isla_portal: "De la web a la isla", ir_isla_lugar: "De la web a un lugar de la isla", auditorio_sonido: "Web: le subieron al Auditorio",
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
  galeria: "Galería", agenda: "Agenda", contacto: "Contacto", dj: "DJ de la terraza",
};
const ACCIONES = {
  admin_agregar: "Agregó un administrador del Summit", admin_quitar: "Quitó un administrador del Summit", espacio_asignar: "Asignó el espacio",
  espacio_publicar: "Publicó el espacio", espacio_ocultar: "Ocultó el espacio", contenido: "Cambió el contenido", archivo: "Subió un archivo",
  equipo_agregar: "Agregó a alguien al equipo", equipo_quitar: "Quitó a alguien del equipo", equipo_rol: "Cambió un rol del equipo",
  contactos_descargar: "Descargó los contactos", espacio_liberar: "Liberó el espacio", usuarios_descargar: "Descargó los usuarios",
  marca_registrar: "Registró una marca", marca_editar: "Editó los datos de una marca", miembro_agregar: "Agregó a alguien a una marca",
  miembro_quitar: "Quitó a alguien de una marca", miembro_rol: "Cambió un rol en una marca", solicitud_nueva: "Solicitó un espacio",
  solicitud_aprobar: "Aprobó una solicitud", solicitud_rechazar: "Rechazó una solicitud", solicitud_cancelar: "Canceló una solicitud", vivo_crear: "Creó la transmisión en vivo", vivo_clave: "Cambió la clave de la transmisión", vivo_borrar: "Borró la transmisión en vivo",
};
const CAMPOS_MARCA = { nombre: "Nombre", giro: "Giro", categoria: "Categoría", descripcion: "Descripción", logo: "Logo", web: "Sitio web", instagram: "Instagram", correo: "Correo", whatsapp: "WhatsApp", pais: "País", ciudad: "Ciudad", color: "Color" };

// las marcas de ejemplo (cada espacio es el lugar de una marca demo)
// el local de Vórtice VR (PROPIOS) parte de lo suyo (deVortice), no de la marca de ejemplo; sus rutas relativas a /wbs/ van completas
const propios = {};
function demo(id) {
  const m = MARCAS.find((x) => x.id === id); if (!m || !PROPIOS[id]) return m;
  if (!propios[id]) {
    const v = structuredClone({ ...m, productos: [], galeria: [] }); deVortice(v);
    const abs = (u) => (u && !/^(https?:|\/)/.test(u) ? new URL("../" + u, location.href).href : u);
    v.logo = abs(v.logo); v.vertical = abs(v.vertical); v.videos = (v.videos || []).map(abs);
    propios[id] = v;
  }
  return propios[id];
}
const nombreEspacio = (id) => { if (!id) return "Todo el Summit"; const e = espacio(id); return `${e ? e.clave + " · " : ""}${demo(id)?.nombre || id}`; };
function nombreLugar(l) {
  if (!l) return "Sin dato";
  // claves de la isla (js/metricas.js vía app.js): local:<marca>, gran:<marca>:<piso 0-2>, zona:<lugar>
  const [tipo, a, b] = String(l).split(":");
  if (tipo === "local") return demo(a)?.nombre || a;
  // la página web (web/web.js): web:inicio, web:marcas, web:agenda y web:<marca> (la página de la marca)
  if (tipo === "web") return { inicio: "Web · Inicio y Auditorio", marcas: "Web · Directorio de marcas", agenda: "Web · Agenda" }[a] || `Web · ${demo(a)?.nombre || a}`;
  if (tipo === "portada") return "Portada (las dos puertas)";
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
let YO = null;      // { yo, summit, permisos, espacios }
// (15 dic 2026, César: permisos especiales) «dueno» y «admin» pueden todo; «permisos» solo lo de YO.permisos
const PERMISOS = [["programacion", "Programación de pantallas", "Videos y comerciales del Auditorio y el Escenario"], ["espacios", "Espacios y marcas", "Solicitudes, asignar y liberar espacios, editar cualquier local"], ["informes", "Informes y usuarios", "Informes del Summit, usuarios registrados y bitácora"]];
const todo = () => YO?.summit === "dueno" || YO?.summit === "admin";
const puedo = (p) => todo() || !!YO?.permisos?.includes(p);
let E = null;       // el espacio abierto: { id, rol, data, activo, at, por, demo }
let DIAS = 30;
let vuelta = 0;     // cada pintada; si cambió mientras cargaba, no se pinta lo viejo
const ruta = () => Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
window.addEventListener("hashchange", () => pintar());

async function arrancar() {
  pintarCab();
  if (!sesion()) return entrar();
  app.innerHTML = cargando();
  try { YO = await api("wellness/panel/yo"); anotarMarcas(YO.marcas); }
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

// lo que sabe el panel de mí, otra vez (después de registrar una marca, solicitar o resolver)
async function refrescarYo() {
  try { YO = await api("wellness/panel/yo"); anotarMarcas(YO.marcas); pintarCab(); } catch (x) { if (x.status === 401) fallo(x); }
}

function pintar() {
  if (!YO) return;
  vuelta++;
  const r = ruta(), mios = (YO.espacios || []).map((e) => e.id);
  if (r.solicitar) return irASolicitar(r.solicitar);
  if (r.t === "registrar") return vistaRegistrar(r);
  if (r.marca) return vistaMarca(r.marca, r.t, r);
  if (r.espacio && (puedo("espacios") || mios.includes(r.espacio))) return vistaEspacio(r.espacio, r.t);
  if (YO.summit && !(r.t === "marcas" && !puedo("espacios"))) return vistaSummit(r.t || "");
  // sin espacio propio (o pidiendo sus marcas): Mis marcas
  if (r.t === "marcas" || (YO.marcas || []).length || !mios.length) return misMarcas();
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
    ${ruta().solicitar ? `<p class="nota">Para solicitar un espacio entra o crea tu cuenta. Luego registras tu marca y eliges el espacio.</p>` : ""}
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
// Web contra isla 3D (14 dic 2026, César: "así sabremos cuál prefiere la gente"): las mismas medidas lado a lado
function compararCanales(r, summit = false) {
  const k = r.canales; if (!k) return "";
  const w = k.web, d = k["3d"], filas = [
    ["Personas", num(w.visitantes), num(d.visitantes)],
    ["Con cuenta", num(w.conCuenta), num(d.conCuenta)],
    ...(summit ? [["Visitas", num(w.sesiones), num(d.sesiones)]] : []),
    ["Tiempo promedio por persona", dur(w.promedioPersona), dur(d.promedioPersona)],
    ["Tiempo total", dur(w.ms), dur(d.ms)],
    [summit ? "Entradas a marcas" : "Entradas a tu espacio", num(w.visitasMarcas), num(d.visitasMarcas)],
    ["Clics", num(w.clics), num(d.clics)],
    ["Tarjetas recibidas", num(w.contactos), num(d.contactos)],
  ];
  const total = (w.visitantes || 0) + (d.visitantes || 0);
  const p = r.puertas || {}, elig = (p.web || 0) + (p["3d"] || 0);
  return bloque(summit ? "Web o isla 3D" : "Desde la web o la isla 3D", `<div class="tabla-env"><table class="tabla"><thead><tr><th></th><th>Página web</th><th>Isla 3D</th></tr></thead><tbody>
    ${filas.map(([t, a, b]) => `<tr><td>${esc(t)}</td><td>${a}</td><td>${b}</td></tr>`).join("")}</tbody></table></div>
    <p class="nota">${total ? `${pct((w.visitantes || 0) / total)} de las personas usó la web y ${pct((d.visitantes || 0) / total)} la isla 3D` : "Aún no hay datos en este periodo"}${summit && r.ambos ? `; ${num(r.ambos)} usaron las dos` : ""}.${summit && elig ? ` En la portada, ${num(p.web || 0)} eligieron la web y ${num(p["3d"] || 0)} la isla.` : ""}</p>`);
}
const bloque = (t, html, clase = "") => `<section class="bloque ${clase}"><h3>${esc(t)}</h3>${html}</section>`;

// ======================================================================
// Summit (solo organizadores)
// ======================================================================
function vistaSummit(t) {
  const pend = YO.pendientes ? ` <i class="badge">${num(YO.pendientes)}</i>` : "";
  // cada pestaña con el permiso que pide (los de «todo» las ven todas)
  const tabs = [["resumen", "Resumen", "informes"], ["solicitudes", "Solicitudes" + pend, "espacios"], ["espacios", "Espacios", "espacios"], ["marcas", "Marcas", "espacios"], ["usuarios", "Usuarios", "informes"], ["programa", "Programación", "programacion"], ["admins", "Administradores", "todo"], ["bitacora", "Bitácora", "informes"]]
    .filter(([, , p]) => (p === "todo" ? todo() : puedo(p)));
  if (!puedo("espacios") && ((YO.marcas || []).length || (YO.espacios || []).length)) tabs.push(["marcas", "Mis marcas"]);
  if (!tabs.some(([k]) => k === t)) t = tabs[0][0];
  if (E) E.fresco = false;   // al volver a un espacio se lee otra vez (pudo cambiar de estado aquí)
  app.innerHTML = `<div class="vista"><header class="vista-cab"><div><h1>Wellness Business Summit</h1><p class="sub">${YO.summit === "dueno" ? "Dueño del Summit" : todo() ? "Administración del evento" : "Tus permisos: " + PERMISOS.filter(([k]) => puedo(k)).map(([, n]) => n).join(", ")}</p></div><a class="btn fino" href="../isla/" target="_blank" rel="noopener">Ver la isla</a></header>
    ${nav(tabs, t, (k) => "#t=" + k)}<div class="cuerpo" id="cuerpo">${cargando()}</div></div>`;
  const c = app.querySelector("#cuerpo");
  ({ resumen: resumenSummit, solicitudes: solicitudesSummit, espacios: espaciosSummit, marcas: catalogoMarcas, usuarios: usuariosSummit, programa: programaSummit, admins: adminsSummit, bitacora: (c) => bitacora(c, { summit: true }) })[t](c);
}
// el número de solicitudes pendientes en la pestaña
function pintarPendientes(n) {
  YO.pendientes = n;
  const a = app.querySelector('.tabs a[href="#t=solicitudes"]');
  if (a) a.innerHTML = "Solicitudes" + (n ? ` <i class="badge">${num(n)}</i>` : "");
}

// ---------- croquis (espacios.js) ----------
// pinta el croquis en «caja» y avisa qué espacio tocaron (clic, Enter o barra); devuelve con qué volver a pintarlo
function montarCroquis(caja, opts, alElegir) {
  const dibujar = (sel) => {
    caja.innerHTML = croquis({ ...opts, sel });
    if (sel) caja.querySelector(`[data-esp="${CSS.escape(sel)}"]`)?.focus({ preventScroll: true });
  };
  dibujar(opts.sel || null);
  caja.onclick = (e) => { const g = e.target.closest("[data-esp]"); if (g) alElegir(g.dataset.esp); };
  caja.onkeydown = (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const g = e.target.closest("[data-esp]"); if (g) { e.preventDefault(); alElegir(g.dataset.esp); }
  };
  return dibujar;
}
function incluyeHtml(tipo) {
  const P = PAQUETES[tipo]; if (!P) return "";
  return `${P.cotizacion ? `<p class="cotiza">Patrocinador principal · se cotiza con los organizadores</p>` : ""}
    <dl class="incluye-l">${P.incluye.map(([t, x]) => `<dt>${esc(t)}</dt><dd>${esc(x)}</dd>`).join("")}</dl>`;
}

// ---------- datos del Summit que se usan en varias pestañas ----------
let ESP_SUMMIT = new Map();   // filas de panel/espacios por id
let CATALOGO = null;          // marcas de panel/marcas
// solicitudes por espacio (13 dic 2026, César: "debemos de ver cuántas solicitudes hay como administradores")
let SOLS = [];
const solsDe = (id) => SOLS.filter((s) => s.espacio === id);
async function cargarSolicitudes() { try { SOLS = (await api("wellness/panel/solicitudes")).solicitudes || []; } catch { SOLS = []; } return SOLS; }
async function cargarEspaciosSummit() {
  const r = await api("wellness/panel/espacios");
  ESP_SUMMIT = new Map((r.espacios || []).map((e) => [e.id, e]));
  return ESP_SUMMIT;
}
async function cargarCatalogo() {
  const r = await api("wellness/panel/marcas");
  CATALOGO = r.marcas || []; anotarMarcas(CATALOGO);
  return CATALOGO;
}
const filaEsp = (id) => ESP_SUMMIT.get(id) || { id, asignado: false, activo: false, equipo: [] };
const ocupante = (f) => f.marcaNombre || (f.marca ? nombreMarca(f.marca) : f.asignado ? f.nombre : "") || "";
const estadoEsp = (f) => (f.activo ? ["pub", "Publicado"] : f.asignado ? ["ocu", "Oculto"] : ["demo", "De ejemplo"]);

// ---------- Espacios: croquis o lista, por paquete ----------
let VISTA_ESP = "croquis", FILTRO_ESP = null, SEL_ESP = null, BUSCA_ESP = "";
async function espaciosSummit(c) {
  const v = vuelta;
  c.innerHTML = cargando();
  try { await Promise.all([cargarEspaciosSummit(), cargarCatalogo(), cargarSolicitudes()]); } catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  const recargar = async () => {
    try { await Promise.all([cargarEspaciosSummit(), cargarCatalogo(), cargarSolicitudes()]); } catch (x) { fallo(x); return; }
    if (c.isConnected) todo();
  };
  const cuenta = (tipo) => { const ls = ESPACIOS.filter((e) => !tipo || e.tipo === tipo); return [ls.length, ls.filter((e) => !filaEsp(e.id).asignado && !PROPIOS[e.id]).length]; };
  function todo() {
    const chips = [[null, "Todos"], ...ORDEN_PAQUETES.map((k) => [k, PAQUETES[k].corto])].map(([k, t]) => {
      const [n, l] = cuenta(k);
      return `<button data-f="${k || ""}" class="${FILTRO_ESP === k ? "activo" : ""}"${k ? ` style="--c:${PAQUETES[k].color}"` : ""}>${k ? `<i class="punto"></i>` : ""}${esc(t)} <small>${n} · ${l} ${l === 1 ? "libre" : "libres"}</small></button>`;
    }).join("");
    c.innerHTML = `<div class="barra-herr"><div class="alterna" role="group" aria-label="Vista"><button data-v="croquis" class="${VISTA_ESP === "croquis" ? "activo" : ""}">Croquis</button><button data-v="lista" class="${VISTA_ESP === "lista" ? "activo" : ""}">Lista</button></div>
      ${VISTA_ESP === "lista" ? `<input type="search" class="buscar" placeholder="Buscar clave, zona, marca o correo" value="${esc(BUSCA_ESP)}">` : ""}</div>
      <div class="chips-filtro">${chips}</div><div class="esp-vista"></div>`;
    c.querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => { VISTA_ESP = b.dataset.v; todo(); }));
    c.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { FILTRO_ESP = b.dataset.f || null; todo(); }));
    const caja = c.querySelector(".esp-vista");
    if (VISTA_ESP === "croquis") verCroquis(caja); else verLista(caja);
  }
  function verCroquis(caja) {
    caja.innerHTML = `<div class="cq-vista"><div class="cq-caja"></div><aside class="cq-ficha" hidden></aside></div>
      <p class="nota leyenda"><i class="ley libre"></i>Libre <i class="ley ocupado"></i>Ocupado <i class="ley pendiente"></i>Con solicitudes pendientes. Toca un espacio para ver su ficha.</p>`;
    const ficha = caja.querySelector(".cq-ficha");
    const abrir = (id) => {
      SEL_ESP = id; dibujar(id);
      ficha.hidden = false; ficha.innerHTML = fichaEspacio(id, { cerrar: true });
      conectarFicha(ficha, id, recargar, () => { ficha.hidden = true; SEL_ESP = null; dibujar(null); });
    };
    const dibujar = montarCroquis(caja.querySelector(".cq-caja"), {
      filtro: FILTRO_ESP, estado: (e) => (filaEsp(e.id).asignado || PROPIOS[e.id] ? "ocupado" : solsDe(e.id).some((s) => s.estado === "pendiente") ? "pendiente" : "libre"), nombre: (e) => ocupante(filaEsp(e.id)),
    }, abrir);
    if (SEL_ESP && espacio(SEL_ESP)) abrir(SEL_ESP);
  }
  function verLista(caja) {
    const q = BUSCA_ESP.toLowerCase();
    const pasa = (e) => {
      const f = filaEsp(e.id);
      return !q || [e.clave, e.zona, demo(e.id)?.nombre, ocupante(f), ...(f.equipo || []).map((p) => p.email)].join(" ").toLowerCase().includes(q);
    };
    caja.innerHTML = ORDEN_PAQUETES.filter((k) => !FILTRO_ESP || FILTRO_ESP === k).map((k) => {
      const ls = ESPACIOS.filter((e) => e.tipo === k && pasa(e)).sort((a, b) => a.clave.localeCompare(b.clave, "es", { numeric: true }));
      if (!ls.length) return "";
      const [n, l] = cuenta(k);
      return `<h3 class="grupo" style="--c:${PAQUETES[k].color}"><i class="punto"></i>${esc(PAQUETES[k].nombre)} <small>${n} espacios · ${l} ${l === 1 ? "libre" : "libres"}</small></h3>
        <div class="esp-grid">${ls.map((e) => `<article class="esp" data-id="${esc(e.id)}" style="--c:${PAQUETES[k].color}">${fichaEspacio(e.id)}</article>`).join("")}</div>`;
    }).join("") || vacio("Ningún espacio coincide con la búsqueda.");
    caja.querySelectorAll(".esp").forEach((card) => conectarFicha(card, card.dataset.id, recargar));
    const b = c.querySelector(".buscar");
    if (b) b.oninput = (e) => { BUSCA_ESP = e.target.value.trim(); verLista(caja); };
  }
  todo();
}
// cuántas solicitudes tiene un espacio (en su ficha)
function solsHtml(id) {
  const l = solsDe(id), p = l.filter((s) => s.estado === "pendiente").length;
  if (!l.length) return "";
  return `<p class="esp-sols"><a href="#t=solicitudes"><b>${num(l.length)}</b> ${l.length === 1 ? "solicitud" : "solicitudes"}${p ? ` · <em>${num(p)} ${p === 1 ? "pendiente" : "pendientes"}</em>` : ""}</a></p>`;
}
// cuántas solicitudes hay (Resumen del Summit): por estado, por tipo de local y los espacios más pedidos; todas, no solo las del periodo
function resumenSolicitudes() {
  const por = (k) => SOLS.filter((s) => s.estado === k).length, pend = por("pendiente");
  const cuenta = {}; SOLS.forEach((s) => s.espacio && (cuenta[s.espacio] = (cuenta[s.espacio] || 0) + 1));
  const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => { const e = espacio(id); return { t: e ? `${e.clave} · ${PAQUETES[e.tipo].nombre}` : id, n, sub: e?.zona || "" }; });
  const tipos = ORDEN_PAQUETES.map((k) => { const l = SOLS.filter((s) => s.paquete === k); return { t: PAQUETES[k].nombre, n: l.length, sub: `${num(l.filter((s) => s.estado === "pendiente").length)} pendientes` }; }).filter((x) => x.n);
  return bloque("Solicitudes de espacio", `<div class="tiles">
      ${tile(num(SOLS.length), "Solicitudes", "desde el inicio", "grande")}
      ${tile(num(pend), "Pendientes", pend ? "esperan respuesta" : "nada por revisar")}
      ${tile(num(por("aprobada")), "Aprobadas")}${tile(num(por("rechazada")), "Rechazadas")}${tile(num(por("cancelada")), "Canceladas")}
    </div>
    <div class="dos">${bloque("Por tipo de local", barrasH(tipos, "Todavía no hay solicitudes."))}${bloque("Espacios más pedidos", barrasH(top, "Todavía no hay solicitudes con un espacio elegido."))}</div>
    ${puedo("espacios") ? `<p><a class="btn fino" href="#t=solicitudes">Ver las solicitudes</a></p>` : ""}`, "resumen-sols");
}
// la ficha de un espacio (en el croquis y en la lista)
function fichaEspacio(id, { cerrar = false } = {}) {
  const e = espacio(id), f = filaEsp(id), P = PAQUETES[e.tipo], nom = ocupante(f), [ec, et] = estadoEsp(f);
  return `<div class="ficha" style="--c:${P.color}">
    ${cerrar ? `<button type="button" class="mini cerrar" data-cerrar aria-label="Cerrar">&#215;</button>` : ""}
    <p class="ficha-clave"><b>${esc(e.clave)}</b><span>${esc(e.zona)}</span></p>
    <h4>${esc(nom || "Libre")}</h4>
    <p class="insignias"><span class="paq">${esc(P.nombre)}</span><span class="estado ${ec}">${et}</span></p>
    ${nom ? "" : PROPIOS[id] ? `<p class="nota">Local de ${esc(PROPIOS[id])}: no se renta.</p>` : `<p class="nota">La isla muestra el anuncio «Espacio disponible»; al tocarlo se solicita.</p>`}
    ${solsHtml(id)}
    <p class="esp-equipo">${(f.equipo || []).length ? f.equipo.map((p) => `<span>${esc(p.email)}${p.rol === "admin" ? " · admin" : ""}${p.cuenta === false ? " · sin cuenta" : ""}</span>`).join("") : `<span class="tenue">Sin equipo</span>`}</p>
    ${f.at ? `<p class="nota">Último cambio: ${esc(fechaHora(f.at))}${f.por ? ` · ${esc(f.por)}` : ""}</p>` : ""}
    <div class="fila"><a class="btn fino" href="#espacio=${esc(encodeURIComponent(id))}">Abrir</a><button type="button" class="btn sec fino" data-asignar>${f.asignado ? "Reasignar" : "Asignar"}</button>
      ${f.asignado ? `<button type="button" class="btn sec fino" data-liberar>Liberar</button>` : ""}<button type="button" class="btn sec fino" data-activo>${f.activo ? "Ocultar" : "Publicar"}</button></div>
    <form class="forma asignar" hidden></form>
    <details class="incluye"><summary>Qué incluye</summary>${incluyeHtml(e.tipo)}</details>
  </div>`;
}
function conectarFicha(raiz, id, recargar, cerrar) {
  const f = filaEsp(id), form = raiz.querySelector(".asignar");
  const x = raiz.querySelector("[data-cerrar]"); if (x && cerrar) x.onclick = cerrar;
  raiz.querySelector("[data-asignar]").onclick = () => {
    form.hidden = !form.hidden; if (form.hidden) return;
    const libres = (CATALOGO || []).filter((m) => !m.espacio);
    const opciones = (q) => libres.filter((m) => !q || `${m.nombre} ${m.giro} ${m.categoria}`.toLowerCase().includes(q.toLowerCase()))
      .map((m) => `<option value="${esc(m.id)}">${esc(m.nombre)}${m.giro ? ` · ${esc(m.giro)}` : ""}${m.solicitud?.estado === "pendiente" && m.solicitud.espacio === id ? " · solicitó este espacio" : ""}</option>`).join("");
    form.innerHTML = `<label class="campo"><span>Marca del catálogo</span><input type="search" data-buscar placeholder="Buscar marca"></label>
      <select name="marca" size="6" aria-label="Marca">${opciones("")}</select>
      <p class="nota">Solo salen las marcas que todavía no tienen espacio. <a href="#t=registrar&asignar=${esc(encodeURIComponent(id))}">Crear la marca en el catálogo</a></p>
      <p class="error" hidden></p>
      <div class="fila"><button class="btn" type="submit">Asignar</button><button class="btn sec" type="button" data-cancelar>Cancelar</button></div>`;
    if (!libres.length) form.querySelector("select").outerHTML = `<p class="vacio">Todas las marcas del catálogo ya tienen espacio.</p>`;
    const sel = form.querySelector("select"), err = form.querySelector(".error");
    form.querySelector("[data-buscar]").oninput = (e) => { if (sel) sel.innerHTML = opciones(e.target.value.trim()); };
    form.querySelector("[data-cancelar]").onclick = () => (form.hidden = true);
    form.onsubmit = async (ev) => {
      ev.preventDefault(); err.hidden = true;
      if (!sel || !sel.value) { err.textContent = "Elige una marca."; err.hidden = false; return; }
      if (f.asignado && !confirm(`Este espacio ya es de ${ocupante(f) || "otra marca"}. ¿Asignarlo a ${nombreMarca(sel.value)}?`)) return;
      try { await api(`wellness/panel/espacios/${encodeURIComponent(id)}/asignar`, { marca: sel.value }); aviso(`Espacio asignado a ${nombreMarca(sel.value)}`); recargar(); }
      catch (x) { if (x.status === 401) return fallo(x); err.textContent = x.message; err.hidden = false; }
    };
  };
  const lib = raiz.querySelector("[data-liberar]");
  if (lib) lib.onclick = async () => {
    if (!confirm("¿Liberar este espacio? La isla vuelve a mostrar el contenido de ejemplo. Lo de la marca queda en la bitácora.")) return;
    lib.disabled = true;
    try { await api(`wellness/panel/espacios/${encodeURIComponent(id)}/liberar`, {}); aviso("Espacio liberado"); recargar(); }
    catch (x) { fallo(x); aviso(x.message, "malo"); lib.disabled = false; }
  };
  const act = raiz.querySelector("[data-activo]");
  act.onclick = async () => {
    const activo = !f.activo;
    if (!activo && !confirm("¿Ocultar este espacio? La isla volverá a mostrar el contenido de ejemplo hasta que lo publiques otra vez.")) return;
    if (activo && !confirm("¿Publicar este espacio? La isla mostrará el contenido que guardó la marca.")) return;
    act.disabled = true;
    try { await api(`wellness/panel/espacios/${encodeURIComponent(id)}/activo`, { activo }); aviso(activo ? "Espacio publicado" : "Espacio oculto"); recargar(); }
    catch (x) { fallo(x); aviso(x.message, "malo"); act.disabled = false; }
  };
}

// ---------- Solicitudes de espacio ----------
// tarjeta de una solicitud; con «revisar» salen Aprobar y Rechazar (Summit), con «cancelar» el botón de la marca
function tarjetaSol(s, { revisar = false, cancelar = false } = {}) {
  const e = s.espacio && espacio(s.espacio), P = PAQUETES[s.paquete];
  return `<article class="sol ${esc(s.estado)}" data-id="${esc(s.id)}" style="--c:${P?.color || "#c9a25a"}">
    <header><div><b>${esc(s.marca_nombre || nombreMarca(s.marca))}</b>${s.marca_giro ? `<small>${esc(s.marca_giro)}</small>` : ""}</div><span class="estado sol-${esc(s.estado)}">${esc(ESTADO_SOL[s.estado] || s.estado)}</span></header>
    <p class="sol-que"><span class="paq">${esc(P?.nombre || s.paquete)}</span> ${e ? `<b>${esc(e.clave)}</b> · ${esc(e.zona)}` : `<span class="tenue">Sin espacio específico</span>`}</p>
    ${s.mensaje ? `<blockquote>${esc(s.mensaje)}</blockquote>` : ""}
    <p class="nota">${revisar || s.user_name || s.email ? `${esc(s.user_name || s.email || "")}${s.user_name && s.email ? ` · ${esc(s.email)}` : ""} · ` : ""}${esc(fechaHora(s.at))}</p>
    ${s.estado !== "pendiente" && (s.resuelto_por || s.resuelto_at) ? `<p class="nota">${esc(ESTADO_SOL[s.estado] || s.estado)}${s.resuelto_por ? ` por ${esc(s.resuelto_por)}` : ""}${s.resuelto_at ? ` · ${esc(fechaHora(s.resuelto_at))}` : ""}</p>` : ""}
    ${s.nota ? `<p class="sol-nota"><span>Nota de los organizadores</span>${esc(s.nota)}</p>` : ""}
    ${revisar && s.estado === "pendiente" ? `<div class="fila"><button type="button" class="btn" data-aprobar>Aprobar</button><button type="button" class="btn sec" data-rechazar>Rechazar</button><a class="btn sec fino" href="#marca=${esc(encodeURIComponent(s.marca))}">Ver la marca</a></div><div class="sol-panel"></div>` : ""}
    ${cancelar && s.estado === "pendiente" ? `<div class="fila"><button type="button" class="btn sec fino peligro" data-cancelar-sol>Cancelar solicitud</button></div>` : ""}
  </article>`;
}
async function solicitudesSummit(c) {
  const v = vuelta;
  c.innerHTML = cargando();
  let ls;
  try { const [r] = await Promise.all([api("wellness/panel/solicitudes"), cargarEspaciosSummit()]); ls = r.solicitudes || []; }
  catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  anotarMarcas(ls.map((s) => ({ id: s.marca, nombre: s.marca_nombre })));
  const pend = ls.filter((s) => s.estado === "pendiente"), res = ls.filter((s) => s.estado !== "pendiente");
  pintarPendientes(pend.length);
  c.innerHTML = `${pend.length ? `<div class="sols">${pend.map((s) => tarjetaSol(s, { revisar: true })).join("")}</div>` : `<p class="vacio claro">No hay solicitudes pendientes.</p>`}
    ${res.length ? `<details class="resueltas"><summary>Resueltas (${res.length})</summary><div class="sols">${res.map((s) => tarjetaSol(s)).join("")}</div></details>` : ""}`;
  const otra = () => solicitudesSummit(c);
  c.querySelectorAll(".sol.pendiente").forEach((card) => {
    const s = pend.find((x) => String(x.id) === card.dataset.id); if (!s) return;
    card.querySelector("[data-aprobar]").onclick = () => panelAprobar(card, s, otra);
    card.querySelector("[data-rechazar]").onclick = () => panelRechazar(card, s, otra);
  });
}
function panelAprobar(card, s, alTerminar) {
  const p = card.querySelector(".sol-panel"), P = PAQUETES[s.paquete];
  let sel = s.espacio && espacio(s.espacio)?.tipo === s.paquete && !filaEsp(s.espacio).asignado ? s.espacio : null;
  p.innerHTML = `<div class="aprobar"><p class="nota">Elige un espacio libre de ${esc(P?.nombre || s.paquete)}. Los ocupados salen en gris.</p>
    <div class="cq-caja"></div><p class="elegido"></p>
    <label class="campo"><span>Nota para la marca (opcional)</span><textarea name="nota" rows="2" maxlength="500" placeholder="Llega a su buzón de la isla y a su correo."></textarea></label>
    <p class="error" hidden></p>
    <div class="fila"><button type="button" class="btn" data-ok disabled>Aprobar y asignar</button><button type="button" class="btn sec" data-cerrar>Cancelar</button></div></div>`;
  const elegido = p.querySelector(".elegido"), ok = p.querySelector("[data-ok]"), err = p.querySelector(".error");
  const marcar = () => { const e = sel && espacio(sel); elegido.innerHTML = e ? `Espacio: <b>${esc(e.clave)}</b> · ${esc(e.zona)}` : "Toca un espacio libre en el croquis."; ok.disabled = !sel; };
  const dibujar = montarCroquis(p.querySelector(".cq-caja"), {
    filtro: s.paquete, sel,
    estado: (e) => (filaEsp(e.id).asignado ? "ocupado" : e.id === s.espacio ? "pendiente" : "libre"), nombre: (e) => ocupante(filaEsp(e.id)),
  }, (id) => {
    const e = espacio(id);
    if (e.tipo !== s.paquete) return aviso(`${e.clave} es ${PAQUETES[e.tipo].nombre}; la solicitud es de ${P?.nombre || s.paquete}.`, "malo");
    if (filaEsp(id).asignado) return aviso(`${e.clave} ya está ocupado.`, "malo");
    sel = id; dibujar(sel); marcar();
  });
  marcar();
  p.querySelector("[data-cerrar]").onclick = () => (p.innerHTML = "");
  ok.onclick = async () => {
    err.hidden = true; ok.disabled = true;
    try {
      await api(`wellness/panel/solicitudes/${encodeURIComponent(s.id)}/resolver`, { estado: "aprobada", espacio: sel, nota: p.querySelector("textarea").value.trim() });
      aviso(`Aprobada: ${s.marca_nombre || nombreMarca(s.marca)} ya tiene ${espacio(sel)?.clave || "su espacio"}`); refrescarYo(); alTerminar();
    } catch (x) { if (x.status === 401) return fallo(x); err.textContent = x.message; err.hidden = false; ok.disabled = false; }
  };
}
function panelRechazar(card, s, alTerminar) {
  const p = card.querySelector(".sol-panel");
  p.innerHTML = `<div class="aprobar"><label class="campo"><span>Nota para la marca (opcional)</span><textarea rows="2" maxlength="500" placeholder="Por qué no, o qué le proponen. Llega a su buzón y a su correo."></textarea></label>
    <p class="error" hidden></p><div class="fila"><button type="button" class="btn peligro-lleno" data-ok>Rechazar solicitud</button><button type="button" class="btn sec" data-cerrar>Cancelar</button></div></div>`;
  const err = p.querySelector(".error");
  p.querySelector("[data-cerrar]").onclick = () => (p.innerHTML = "");
  p.querySelector("[data-ok]").onclick = async (ev) => {
    if (!confirm(`¿Rechazar la solicitud de ${s.marca_nombre || nombreMarca(s.marca)}?`)) return;
    ev.target.disabled = true; err.hidden = true;
    try { await api(`wellness/panel/solicitudes/${encodeURIComponent(s.id)}/resolver`, { estado: "rechazada", nota: p.querySelector("textarea").value.trim() }); aviso("Solicitud rechazada"); refrescarYo(); alTerminar(); }
    catch (x) { if (x.status === 401) return fallo(x); err.textContent = x.message; err.hidden = false; ev.target.disabled = false; }
  };
}

// ---------- Marcas: el catálogo (Summit) ----------
let BUSCA_MARCA = "";
async function catalogoMarcas(c) {
  const v = vuelta;
  c.innerHTML = cargando();
  try { await cargarCatalogo(); } catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  c.innerHTML = `<div class="barra-herr"><input type="search" class="buscar" placeholder="Buscar marca, giro o categoría" value="${esc(BUSCA_MARCA)}"><span class="nota cuenta"></span><a class="btn" href="#t=registrar">Registrar una marca</a></div><div class="marcas-lista"></div>`;
  const caja = c.querySelector(".marcas-lista"), cuenta = c.querySelector(".cuenta");
  const dibujar = () => {
    const q = BUSCA_MARCA.toLowerCase();
    const ls = CATALOGO.filter((m) => !q || `${m.nombre} ${m.giro} ${m.categoria} ${m.data?.ciudad || ""} ${m.data?.pais || ""}`.toLowerCase().includes(q));
    cuenta.textContent = `${ls.length} de ${CATALOGO.length}`;
    caja.innerHTML = ls.map(filaMarca).join("") || vacio(CATALOGO.length ? "Ninguna marca coincide." : "Todavía no hay marcas en el catálogo.");
  };
  c.querySelector(".buscar").oninput = (e) => { BUSCA_MARCA = e.target.value.trim(); dibujar(); };
  dibujar();
}
function filaMarca(m) {
  const d = m.data || {}, e = m.espacio && espacio(m.espacio), s = m.solicitud;
  const lugar = e ? `<span class="paq" style="--c:${PAQUETES[e.tipo].color}">${esc(e.clave)} · ${esc(PAQUETES[e.tipo].corto)}</span>`
    : s ? `<span class="estado sol-${esc(s.estado)}">Solicitud ${esc((ESTADO_SOL[s.estado] || s.estado).toLowerCase())}${PAQUETES[s.paquete] ? ` · ${esc(PAQUETES[s.paquete].corto)}` : ""}</span>` : `<span class="tenue">Sin espacio</span>`;
  return `<a class="marca-fila" href="#marca=${esc(encodeURIComponent(m.id))}">${medallon(m.nombre, d.color, d.logo)}
    <span class="mf-nom"><b>${esc(m.nombre)}</b><small>${esc([m.giro, m.categoria].filter(Boolean).join(" · ") || "Sin giro")}</small></span>
    <span class="mf-dat">${lugar}<small>${num(m.miembros)} ${m.miembros === 1 ? "persona" : "personas"}${m.por ? ` · ${esc(m.por)}` : ""}${m.at ? ` · ${esc(fechaCorta(m.at))}` : ""}</small></span></a>`;
}

// ---------- Usuarios (Summit) ----------
let FILTRO_US = "", BUSCA_US = "";
async function usuariosSummit(c) {
  const v = vuelta;
  c.innerHTML = cargando();
  let us;
  try { const [r] = await Promise.all([api("wellness/panel/usuarios"), CATALOGO ? null : cargarCatalogo().catch(() => null)]); us = r.usuarios || []; }
  catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  const n = (k) => us.filter((u) => !k || u.interes === k).length;
  c.innerHTML = `<div class="chips-filtro">${[["", "Todos"], ["exponer", INTERES.exponer], ["marca", INTERES.marca], ["visitar", INTERES.visitar]].map(([k, t]) => `<button data-f="${k}" class="${FILTRO_US === k ? "activo" : ""}${k === "exponer" ? " lead" : ""}">${esc(t)} <small>${num(n(k))}</small></button>`).join("")}</div>
    <div class="barra-herr"><input type="search" class="buscar" placeholder="Buscar nombre, correo, empresa o país" value="${esc(BUSCA_US)}"><span class="nota cuenta"></span><button class="btn" data-csv ${us.length ? "" : "disabled"}>Descargar CSV</button></div>
    <div class="usuarios"></div>`;
  const caja = c.querySelector(".usuarios"), cuenta = c.querySelector(".cuenta");
  const wa = (t) => String(t || "").replace(/\D/g, "");
  const dibujar = () => {
    const q = BUSCA_US.toLowerCase();
    const ls = us.filter((u) => (!FILTRO_US || u.interes === FILTRO_US) && (!q || [u.nombre, u.email, u.whatsapp, u.empresa, u.cargo, u.pais, u.perfil].join(" ").toLowerCase().includes(q)));
    cuenta.textContent = `${ls.length} de ${us.length}`;
    caja.innerHTML = ls.map((u) => `<article class="usuario ${u.interes === "exponer" ? "lead" : ""}">
      <header><div><b>${esc(u.nombre || u.email || "Sin nombre")}</b>${u.empresa || u.cargo ? `<small>${esc([u.cargo, u.empresa].filter(Boolean).join(" · "))}</small>` : ""}</div>${u.interes ? `<span class="interes ${esc(u.interes)}">${esc(INTERES[u.interes] || u.interes)}</span>` : ""}</header>
      <dl>
        ${u.email ? `<dt>Correo</dt><dd><a href="mailto:${esc(u.email)}">${esc(u.email)}</a>${u.cuenta === false ? ` <span class="tenue">(sin cuenta)</span>` : ""}</dd>` : ""}
        ${u.whatsapp ? `<dt>WhatsApp</dt><dd>${wa(u.whatsapp).length >= 8 ? `<a href="https://wa.me/${wa(u.whatsapp)}" target="_blank" rel="noopener">${esc(u.whatsapp)}</a>` : esc(u.whatsapp)}</dd>` : ""}
        ${u.pais ? `<dt>País</dt><dd>${esc(u.pais)}</dd>` : ""}
        ${u.perfil ? `<dt>Perfil</dt><dd>${esc(u.perfil)}</dd>` : ""}
        <dt>Comparte tarjeta</dt><dd>${u.permiso ? "Sí" : "No"}</dd>
        ${(u.marcas || []).length ? `<dt>Marcas</dt><dd>${u.marcas.map((id) => `<a href="#marca=${esc(encodeURIComponent(id))}">${esc(nombreMarca(id))}</a>`).join(", ")}</dd>` : ""}
        <dt>Días que entró</dt><dd>${num(u.dias)}</dd>
        <dt>Registro</dt><dd>${esc(fechaCorta(u.registro))}</dd>
        <dt>Última visita</dt><dd>${esc(fechaHora(u.ultima))}</dd>
      </dl></article>`).join("") || vacio(us.length ? "Nadie coincide con la búsqueda." : "Todavía no hay usuarios registrados.");
  };
  c.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { FILTRO_US = b.dataset.f; c.querySelectorAll("[data-f]").forEach((x) => x.classList.toggle("activo", x === b)); dibujar(); }));
  c.querySelector(".buscar").oninput = (e) => { BUSCA_US = e.target.value.trim(); dibujar(); };
  c.querySelector("[data-csv]").onclick = (e) => descargar("wellness/panel/usuarios?csv=1", `usuarios-wbs-${hoyMx()}.csv`, e.target);
  dibujar();
}
// descarga con la sesión (un enlace normal no lleva el token)
async function descargar(path, nombre, b) {
  const txt = b?.textContent; if (b) { b.disabled = true; b.textContent = "Preparando…"; }
  try {
    const s = sesion(), r = await fetch(API + path, { headers: s ? { Authorization: "Bearer " + s.token } : {} });
    if (!r.ok) { let j = {}; try { j = await r.json(); } catch {} const x = new Error(j.error || "No se pudo descargar."); x.status = r.status; throw x; }
    const blob = await r.blob(), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  } catch (x) { if (x.status === 401) return fallo(x); aviso(x.message || "No se pudo descargar.", "malo"); }
  if (b) { b.disabled = false; b.textContent = txt; }
}

async function resumenSummit(c) {
  const v = vuelta;
  c.innerHTML = periodo() + cargando();
  alPeriodo(c, resumenSummit);
  let r;
  try { [r] = await Promise.all([api(`wellness/panel/informes?dias=${DIAS}`), cargarSolicitudes()]); } catch (x) { if (v === vuelta) fallo(x, c.querySelector(".cargando")); return; }
  if (v !== vuelta) return;
  const marcas = [...(r.marcas || [])].sort((a, b) => (b.visitantes || 0) - (a.visitantes || 0));
  c.innerHTML = periodo() + resumenSolicitudes() + `
    <div class="tiles">
      ${tile(num(r.visitantes), "Visitantes", `en los últimos ${r.dias || DIAS} días`, "grande")}
      ${tile(num(r.conCuenta), "Con cuenta", r.visitantes ? `${pct((r.conCuenta || 0) / r.visitantes)} de los visitantes` : "")}
      ${tile(num(r.regresan), "Regresan", r.visitantes ? `${pct((r.regresan || 0) / r.visitantes)} volvió otro día` : "")}
      ${tile(num(r.sesiones), "Visitas", "veces que entraron al Summit (web o isla)")}
      ${tile(dur(r.ms), "Tiempo total", "sumando a todos")}
      ${tile(dur(r.promedioPersona), "Promedio por persona")}
    </div>
    ${compararCanales(r, true)}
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

const nombrePermisos = (l = ["todo"]) => (l.includes("todo") ? "Todo" : PERMISOS.filter(([k]) => l.includes(k)).map(([, n]) => n).join(" · "));
const casillasPermisos = (l = ["todo"]) => `<div class="permisos-casillas">${[["todo", "Todo", "Todo el Summit, incluidos los administradores"], ...PERMISOS].map(([k, n, d]) =>
  `<label class="check"><input type="checkbox" value="${k}"${l.includes(k) ? " checked" : ""}><span><b>${n}</b><small>${d}</small></span></label>`).join("")}</div>`;
async function adminsSummit(c) {
  const v = vuelta;
  c.innerHTML = cargando();
  let r;
  try { r = await api("wellness/panel/admins"); } catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  const admins = r.admins || [];
  c.innerHTML = `<section class="bloque"><h3>Administradores del Summit</h3>
    <p class="nota">Con «Todo» pueden hacer todo, menos quitar al dueño. Con permisos especiales solo ven lo suyo: la programación de las pantallas, los espacios y las marcas, o los informes.</p>
    <ul class="personas">${admins.map((a) => `<li data-email="${esc(a.email)}">
      <div class="persona"><b>${esc(a.name || a.email)}</b><small>${esc(a.email)}</small>
        <small class="permisos-txt">${esc(nombrePermisos(a.permisos))}</small>
        ${a.dueno ? "" : `<details class="permisos-edit"><summary>Cambiar permisos</summary><form class="permisos-form">${casillasPermisos(a.permisos)}<button class="btn fino" type="submit">Guardar</button></form></details>`}
        ${a.cuenta === false ? `<small class="aviso-txt">Aún no tiene cuenta: tendrá acceso al registrarse con ese correo</small>` : ""}
        ${a.por ? `<small class="tenue">Agregado por ${esc(a.por)} · ${esc(fechaCorta(a.at))}</small>` : ""}</div>
      ${a.dueno ? `<span class="rol dueno"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>Dueño</span>` : `<button class="btn sec fino" data-quitar>Quitar</button>`}
    </li>`).join("")}</ul></section>
    <section class="bloque"><h3>Agregar administrador</h3>
      <form class="forma en-linea agregar-admin"><label class="campo"><span>Correo</span><input name="email" type="email" required placeholder="correo@ejemplo.com"></label>
        <fieldset class="permisos-campo"><legend>¿Qué puede hacer?</legend>${casillasPermisos(["todo"])}</fieldset>
        <button class="btn" type="submit">Agregar</button></form>
      <p class="error" hidden></p></section>`;
  c.querySelectorAll("[data-quitar]").forEach((b) => (b.onclick = async () => {
    const email = b.closest("li").dataset.email;
    if (!confirm(`¿Quitar a ${email} como administrador del Summit?`)) return;
    b.disabled = true;
    try { await api("wellness/panel/admins", { email }, "DELETE"); aviso("Administrador quitado"); adminsSummit(c); }
    catch (x) { fallo(x); aviso(x.message, "malo"); b.disabled = false; }
  }));
  // «Todo» apaga las demás casillas; una casilla especial apaga «Todo»
  c.querySelectorAll(".permisos-casillas").forEach((g) => g.addEventListener("change", (e) => {
    const t = g.querySelector('[value="todo"]');
    if (e.target === t && t.checked) g.querySelectorAll("input").forEach((x) => x !== t && (x.checked = false));
    else if (e.target !== t && e.target.checked) t.checked = false;
  }));
  const leerP = (fm) => [...fm.querySelectorAll(".permisos-casillas input:checked")].map((x) => x.value);
  c.querySelectorAll(".permisos-form").forEach((fm) => (fm.onsubmit = async (e) => {
    e.preventDefault();
    const email = fm.closest("li").dataset.email, permisos = leerP(fm);
    if (!permisos.length) return aviso("Elige al menos un permiso", "malo");
    try { await api("wellness/panel/admins", { email, permisos }); aviso("Permisos guardados"); adminsSummit(c); }
    catch (x) { fallo(x); aviso(x.message, "malo"); }
  }));
  const f = c.querySelector("form.agregar-admin"), err = c.querySelector(".bloque:last-child .error");
  f.onsubmit = async (e) => {
    e.preventDefault(); err.hidden = true;
    const email = f.email.value.trim(), permisos = leerP(f); if (!email) return;
    if (!permisos.length) { err.textContent = "Elige qué puede hacer."; err.hidden = false; return; }
    try { await api("wellness/panel/admins", { email, permisos }); aviso("Administrador agregado"); adminsSummit(c); }
    catch (x) { if (x.status === 401) return fallo(x); err.textContent = x.message; err.hidden = false; }
  };
}

// ---------- bitácora (del Summit o de un espacio) ----------
async function bitacora(c, { summit, esp, filtro = "" }) {
  const v = vuelta;
  const orden = [...ESPACIOS].sort((a, b) => a.clave.localeCompare(b.clave, "es", { numeric: true }));
  const sel = summit ? `<div class="barra-herr"><label class="campo en-fila"><span>Espacio</span><select class="filtro"><option value="">Todos</option>${orden.map((e) => `<option value="${esc(e.id)}"${e.id === filtro ? " selected" : ""}>${esc(nombreEspacio(e.id))}</option>`).join("")}</select></label></div>` : "";
  c.innerHTML = sel + cargando();
  if (summit) c.querySelector(".filtro").onchange = (e) => bitacora(c, { summit, filtro: e.target.value });
  let r;
  try { r = await api(summit ? `wellness/panel/bitacora${filtro ? `?espacio=${encodeURIComponent(filtro)}` : ""}` : `wellness/panel/espacios/${encodeURIComponent(esp)}/bitacora`); }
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
    try { await api(`wellness/panel/bitacora/${encodeURIComponent(btn.closest("li").dataset.id)}/restaurar`, {}); aviso("Contenido restaurado"); if (E) E.fresco = false; bitacora(c, { summit, esp, filtro }); }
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
  if (accion === "marca_editar") {
    const a = d.antes || {}, b = d.despues || {}, plano = (o) => ({ ...o, ...(o.data || {}) });
    const pa = plano(a), pb = plano(b);
    const cs = Object.keys(CAMPOS_MARCA).filter((k) => JSON.stringify(pa[k] ?? "") !== JSON.stringify(pb[k] ?? ""));
    if (cs.length) partes.push(`Cambió: ${cs.map((k) => CAMPOS_MARCA[k]).join(", ")}`);
  }
  if (d.marca) partes.push(`Marca: ${nombreMarca(d.marca)}`);
  else if (d.nombre) partes.push(`Marca: ${d.nombre}`);
  if (d.paquete) partes.push(`Paquete: ${PAQUETES[d.paquete]?.nombre || d.paquete}`);
  if (d.espacio && espacio(d.espacio)) partes.push(`Espacio: ${ubicacion(d.espacio)}`);
  if (d.nota) partes.push(`Nota: ${d.nota}`);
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
    case "dj": return { video: "", nombre: "" };
    case "programa": return [];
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
  tabs.push(["vivo", "En vivo"]);
  if (puedeAdmin()) tabs.push(["informes", "Informes"], ["contactos", "Contactos"], ["bitacora", "Bitácora"]);
  if (!tabs.some(([k]) => k === t)) t = "contenido";
  const mios = YO.espacios || [];
  const selector = !puedo("espacios") && mios.length > 1
    ? `<label class="campo en-fila selector"><span>Espacio</span><select id="cambiar">${mios.map((e) => `<option value="${esc(e.id)}"${e.id === id ? " selected" : ""}>${esc(e.id === id ? valor("nombre") : e.nombre || nombreEspacio(e.id))}</option>`).join("")}</select></label>` : "";
  app.innerHTML = `<div class="vista">
    ${puedo("espacios") ? `<a class="volver" href="#t=espacios">Todos los espacios</a>` : `<a class="volver" href="#t=marcas">Mis marcas</a>`}${selector}
    <header class="vista-cab esp-cab" style="--c:${colorOk(valor("color"))}">
      <div class="esp-id">${medallon(valor("nombre"), valor("color"), valor("logo"), "grande")}<div><h1 id="esp-nombre">${esc(valor("nombre"))}</h1>
        <p class="sub">${esc(TIPO(id))}${espacio(id) ? ` · ${esc(ubicacion(id))}` : ""}</p>
        <p class="insignias"><span class="rol">${ROL[E.rol] || E.rol}</span><span class="estado ${E.activo ? "pub" : "ocu"}">${E.activo ? "Publicado" : "Sin publicar"}</span></p></div></div>
      <a class="btn fino" href="../isla/#marca=${esc(encodeURIComponent(id))}" target="_blank" rel="noopener">Ver en la isla</a>
    </header>
    ${nav(tabs, t, (k) => `#espacio=${encodeURIComponent(id)}&t=${k}`)}<div class="cuerpo" id="cuerpo"></div></div>`;
  const sel = app.querySelector("#cambiar"); if (sel) sel.onchange = () => (location.hash = "espacio=" + encodeURIComponent(sel.value));
  const c = app.querySelector("#cuerpo");
  ({ contenido, equipo, vivo: enVivo, informes: informesEspacio, contactos, bitacora: (c) => bitacora(c, { esp: id }) })[t](c);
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
const urlArchivoEspacio = (campo) => `${API}wellness/panel/espacios/${encodeURIComponent(E.id)}/archivo?campo=${encodeURIComponent(campo)}`;
const urlArchivoMarca = (id) => `${API}wellness/panel/marcas/${encodeURIComponent(id)}/archivo`;
function subir(url, f, alAvance) {
  return new Promise((ok, mal) => {
    const s = sesion(), x = new XMLHttpRequest();
    x.open("POST", url);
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
async function subirArchivo(campo, { video = false, max = 1600, multiple = false, prog, url } = {}) {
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
      urls.push(await subir(url || urlArchivoEspacio(campo), f, (k) => pinta(k, `Subiendo${de}… ${Math.round(k * 100)}%`)));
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
    case "agenda": return [...v].sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora)).map((a) => ({ fecha: a.fecha, hora: a.hora, titulo: s(a.titulo, 100), lugar: a.lugar, video: s(a.video, 300), dur: Math.min(480, Math.max(15, +a.dur || 60)) }));
    case "frases": return v.map((f) => s(f, 80)).filter(Boolean);
    case "videos": return v.filter(Boolean);
    case "contacto": return { correo: s(v.correo, 120), whatsapp: s(v.whatsapp, 40), web: s(v.web, 200), instagram: s(v.instagram, 60) };
    case "dj": return { video: v?.video || "", nombre: s(v?.nombre, 60) };
    case "programa": return limpiarRenglones(v);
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
        if (!r.sinCambios) avisarIsla();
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
  if (tipoDe(E.id) === "terraza") S.push(secDj());
  if (tipoDe(E.id) !== "gran") S.push(secArreglo());
  S.push(secCatalogo(), secGaleria(), secAgenda(), secPrograma(), secContacto());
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

// DJ de la terraza (14 dic 2026, César: "quiero que cada administrador pueda poner al DJ tocando en su terraza... no se puede subir
// audio de momento, pero sí se puede colocar un video en lugar de música"): el video se ve en la pantalla de la terraza y su sonido
// es la música de la fiesta (js/musica.js), sincronizado para todos. Sin video, se turnan los DJ del Summit con su mezcla.
function secDj() {
  return seccion({
    titulo: "DJ de la terraza", campos: ["dj"],
    ayuda: "En tu terraza siempre hay fiesta: se turnan los DJ del Summit. Si subes el video de tu DJ tocando, ese se ve en la pantalla de la terraza y su sonido es la música de la fiesta, igual para todos los que estén ahí (se repite al terminar). Horizontal 16:9, MP4 (H.264), hasta 95 MB: un set de 30 min en 720p cabe.",
    pintar: function p(cu, b, tocar) {
      const d = b.dj && typeof b.dj === "object" ? b.dj : (b.dj = { video: "", nombre: "" });
      cu.innerHTML = `<label class="campo"><span>Nombre del DJ</span><input data-nombre maxlength="60" value="${esc(d.nombre || "")}" placeholder="DJ …"></label>
        <div class="videos">${d.video ? `<div class="vid"><video src="${esc(d.video)}" controls muted playsinline preload="metadata"></video><div class="fila"><span class="tenue">Set del DJ</span><button type="button" class="btn sec fino" data-quitar>Quitar</button></div></div>` : `<p class="vacio">Sin video: en tu terraza se turnan los DJ del Summit con la mezcla de la isla.</p>`}</div>
        <div class="fila">${subir1(d.video ? "Cambiar video" : "Subir video del DJ", "dj")}</div>${barraProg()}`;
      cu.querySelector("[data-nombre]").oninput = (e) => { d.nombre = e.target.value; tocar("dj"); };
      const q = cu.querySelector("[data-quitar]"); if (q) q.onclick = () => { if (!confirm("¿Quitar el video del DJ?")) return; d.video = ""; tocar("dj"); p(cu, b, tocar); };
      const btn = cu.querySelector("[data-sube]");
      btn.onclick = async () => {
        btn.disabled = true;
        const [url] = await subirArchivo("dj", { video: true, prog: cu.querySelector(".progreso") });
        if (url) { d.video = url; tocar("dj"); p(cu, b, tocar); } else btn.disabled = false;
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

// un enlace de YouTube o Facebook que se puede poner en las pantallas (el mismo criterio que js/youtube.js en la isla)
const enlaceVivo = (u) => { try { const x = new URL(u), h = x.hostname.replace(/^(www|m)\./, ""); return h === "youtu.be" || (h === "youtube.com" && (x.searchParams.get("v") || /^\/(live|embed|shorts)\/[\w-]{6,}/.test(x.pathname))) || h === "facebook.com" || h === "fb.watch"; } catch { return false; } };
const LUGARES = ["En su local", "Auditorio", "Escenario chico"];
function secAgenda() {
  return seccion({
    titulo: "Agenda", campos: ["agenda"],
    ayuda: "Hasta 30 eventos. La hora es la de México (Ciudad de México); cada visitante la ve también en su hora.",
    validar: (b) => (b.agenda.some((a) => !a.fecha || !/^\d{2}:\d{2}$/.test(a.hora || "") || !String(a.titulo || "").trim()) ? "Cada evento necesita fecha, hora y título."
      : b.agenda.some((a) => a.video && !enlaceVivo(a.video)) ? "El enlace en vivo debe ser de un video de YouTube (youtube.com/live/…, youtube.com/watch?v=… o youtu.be/…) o de Facebook." : ""),
    pintar: function p(cu, b, tocar) {
      const as = b.agenda;
      cu.innerHTML = `<div class="barra-herr"><span class="nota">${as.length} de 30</span>${as.length < 30 ? `<button type="button" class="btn sec fino" data-mas>Agregar evento</button>` : ""}</div>
        <ul class="agenda">${as.map((a, i) => `<li data-i="${i}">
          <label class="campo"><span>Fecha</span><input type="date" data-k="fecha" value="${esc(a.fecha)}"></label>
          <label class="campo"><span>Hora de México</span><input type="time" data-k="hora" value="${esc(a.hora)}" step="300"></label>
          <label class="campo ancho"><span>Título</span><input data-k="titulo" maxlength="100" value="${esc(a.titulo)}"></label>
          <label class="campo"><span>Lugar</span><select data-k="lugar">${LUGARES.map((l) => `<option${l === a.lugar ? " selected" : ""}>${l}</option>`).join("")}</select></label>
          <label class="campo"><span>Dura (minutos)</span><input type="number" data-k="dur" min="15" max="480" step="15" value="${esc(a.dur || 60)}"></label>
          <label class="campo ancho"><span>Enlace en vivo de YouTube o Facebook (opcional)</span><input type="url" data-k="video" maxlength="300" placeholder="https://youtube.com/live/…" value="${esc(a.video || "")}"></label>
          <button type="button" class="btn sec fino" data-quitar>Quitar</button></li>`).join("") || vacio("Sin eventos.")}</ul>
        <p class="nota">Al guardar se ordenan por fecha y hora. Auditorio y escenario chico los confirma la organización. Con enlace de YouTube o Facebook, mientras dura el evento ese video sale en las pantallas: en el Auditorio WBS y el Escenario Wellness, o en la pantalla principal de tu local si es «En su local». Sirve un video normal o una transmisión en vivo (por ejemplo, tu Google Meet transmitiendo a YouTube; YouTube te da el enlace al programar la transmisión).</p>`;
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

// ---------- Programación de pantallas (14 dic 2026, César: "un administrador de videos por tiempo... de que este video lo pasas a
// tal hora o este canal, dejarlo agendado y que solito pase"). Como la parrilla de un canal: cada renglón dice qué pasa en qué
// pantalla, a qué hora (de México) y cuánto dura; un video subido o un enlace de YouTube o Facebook. Fuera de horario, los videos
// de siempre. Si dos se enciman en la misma pantalla, gana el que empezó después. Lo usan cada local (Contenido) y el Summit para
// el Auditorio y el Escenario (pestaña «Programación»).
const PANT_LOCAL = [["todas", "Todas las pantallas"], ["principal", "Pantalla principal (adentro)"], ["fachada", "Pantalla de la fachada"], ["terraza", "Pantalla de la terraza"]];
const PANT_SUMMIT = [["ambas", "Auditorio y Escenario"], ["auditorio", "Auditorio WBS"], ["escenario", "Escenario Wellness"]];
const esPropio = (u) => /^\/api\/wellness\/archivo\//.test(u || "");
const ahoraMx = () => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value])); return { fecha: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute }; };
// ¿está al aire? (mismo cálculo que la isla, js/programa.js; también lo que empezó ayer y sigue después de medianoche)
function alAire(e) {   // (ya no se usa: ver estadoAhora)
  const { fecha, min } = ahoraMx(), [h, m] = (e.hora || "0:0").split(":").map(Number), ini = h * 60 + m, ayer = masDias(fecha, -1);
  const hoyToca = !e.fecha || e.fecha === fecha, ayerToca = !e.fecha || e.fecha === ayer;
  return (hoyToca && min >= ini && min < ini + (+e.dur || 0)) || (ayerToca && min + 1440 < ini + (+e.dur || 0));
}
// (14 dic 2026, César: "«Dura (minutos)» ¿a qué se refiere?... ¿no debería de poder verlo como agenda?") La agenda del día: una fila
// por pantalla con cada renglón como un bloque de su hora de inicio a la de fin; lo que tapa otro que empieza después va rayado
// en naranja, con el aviso de a qué hora se corta.
const GRUPO = { ambas: ["auditorio", "escenario"], todas: ["principal", "fachada", "terraza"] };
const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mi = m % 60; return `${h % 12 || 12}:${String(mi).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}`; };
function bloquesDia(lista, dia, reales) {
  const out = [];
  lista.forEach((e, i) => {
    if (!/^\d{2}:\d{2}$/.test(e.hora || "")) return;
    const [h, m] = e.hora.split(":").map(Number), ini = h * 60 + m, dur = Math.max(1, +e.dur || 0);
    const ps = (GRUPO[e.pantalla] || [e.pantalla]).filter((p) => reales.includes(p));
    // el de hoy y lo que empezó ayer y sigue después de medianoche
    for (const [f, d] of [[dia, 0], [masDias(dia, -1), -1440]]) {
      if (e.fecha && e.fecha !== f) continue;
      const a = ini + d, b = a + dur; if (b <= 0 || a >= 1440) continue;
      for (const p of ps) out.push({ e, i, p, a, b });
    }
  });
  // (14 dic 2026, César: "si se empalman, que estén pasando una después de la otra alternadamente") Un enlace (YouTube, Facebook)
  // tapa todo lo que coincide con él (entre enlaces, el que empezó después); los videos subidos que se enciman se turnan
  for (const x of out) {
    x.tapa = []; x.turno = [];
    const xs = esPropio(x.e.fuente);
    for (const y of out) {
      if (y === x || y.p !== x.p || !(y.a < x.b && x.a < y.b)) continue;
      const ys = esPropio(y.e.fuente), c = [Math.max(x.a, y.a), Math.min(x.b, y.b), y];
      if (xs && ys) x.turno.push(c);
      else if (!ys && (xs || y.a > x.a || (y.a === x.a && y.i > x.i))) x.tapa.push(c);
    }
  }
  // carriles: los que se enciman en la misma pantalla van uno debajo del otro
  for (const p of reales) {
    const fin = [];
    for (const x of out.filter((x) => x.p === p).sort((a, b) => a.a - b.a || a.i - b.i)) { let k = fin.findIndex((f) => f <= x.a); if (k < 0) k = fin.length; fin[k] = x.b; x.carril = k; }
  }
  return out;
}
function agendaPrograma(lista, pantallas, dia, anuncios = false) {
  const reales = pantallas.map(([v]) => v).filter((v) => !GRUPO[v]), nombre = Object.fromEntries(pantallas);
  const bs = bloquesDia(lista, dia, reales);
  // la ventana: de una hora antes del primero a una después del último, mínimo 6 horas
  let a0 = 0, a1 = 1440;
  if (bs.length) { a0 = Math.max(0, Math.floor((Math.min(...bs.map((b) => b.a)) - 60) / 60) * 60); a1 = Math.min(1440, Math.ceil((Math.max(...bs.map((b) => b.b)) + 60) / 60) * 60); if (a1 - a0 < 360) { a1 = Math.min(1440, a0 + 360); a0 = Math.max(0, a1 - 360); } }
  const X = (m) => (((Math.min(a1, Math.max(a0, m)) - a0) / (a1 - a0)) * 100).toFixed(3) + "%";
  const W = (a, b) => (((Math.min(a1, b) - Math.max(a0, a)) / (a1 - a0)) * 100).toFixed(3) + "%";
  const horas = []; for (let m = a0; m <= a1; m += (a1 - a0) > 720 ? 120 : 60) horas.push(m);
  const ahora = ahoraMx(), lineaAhora = ahora.fecha === dia && ahora.min >= a0 && ahora.min <= a1 ? `<i class="pg-ahora" style="left:${X(ahora.min)}"></i>` : "";
  const dias = Array.from({ length: 7 }, (_, k) => masDias(hoyMx(), k));
  const nomDia = (f, k) => k === 0 ? "Hoy" : k === 1 ? "Mañana" : new Date(f + "T12:00:00Z").toLocaleDateString("es-MX", { weekday: "short", day: "numeric", timeZone: "UTC" });
  const avisos = [];
  for (const b of bs) {
    if (!b.tapa.length) continue;
    const t = (b.e.titulo || (esPropio(b.e.fuente) ? "Video subido" : "Enlace")), corte = Math.min(...b.tapa.map((c) => c[0]));
    const todo = b.tapa.some((c) => c[0] <= b.a && c[1] >= b.b);
    const otro = b.tapa.find((c) => c[0] === corte)[2];
    avisos.push(`«${esc(t)}» de las ${hhmm(b.a)} en ${esc(nombre[b.p] || b.p)} ${todo ? "no se ve: lo tapa" : b.tapa.find((c) => c[0] === corte)[1] < b.b ? `se interrumpe de las ${hhmm(corte)} a las ${hhmm(b.tapa.find((c) => c[0] === corte)[1])} por` : `se corta a las ${hhmm(corte)} por`} «${esc(otro.e.titulo || (esPropio(otro.e.fuente) ? "Video subido" : "Enlace"))}» de las ${hhmm(otro.a)}`);
  }
  const nom = (e) => e.titulo || "Video subido", vistos = new Set();
  for (const b of bs) for (const [c0, c1, y] of b.turno) {
    const k = [b.p, ...[b.i, y.i].sort(), Math.round(c0)].join("|"); if (vistos.has(k)) continue; vistos.add(k);
    avisos.push(`«${esc(nom(b.e))}» y «${esc(nom(y.e))}» se turnan en ${esc(nombre[b.p] || b.p)} de las ${hhmm(c0)} a las ${hhmm(c1)}: uno completo y luego el otro${anuncios ? ", con comerciales en medio" : ""}`);
  }
  return `<div class="pg-agenda">
    <div class="pg-dias">${dias.map((f, k) => `<button type="button" class="chip${f === dia ? " activo" : ""}" data-diaag="${f}">${nomDia(f, k)}</button>`).join("")}</div>
    <div class="pg-tabla">
      <div class="pg-fila pg-horas"><span></span><div class="pg-riel">${horas.map((m) => `<b style="left:${X(m)}">${hhmm(m).replace(":00", "")}</b>`).join("")}</div></div>
      ${reales.map((p) => `<div class="pg-fila"><span>${esc((nombre[p] || p).replace(/ \(adentro\)/, ""))}</span><div class="pg-riel" style="height:${8 + 32 * Math.max(1, ...bs.filter((b) => b.p === p).map((b) => b.carril + 1))}px">${horas.map((m) => `<i class="pg-linea" style="left:${X(m)}"></i>`).join("")}${lineaAhora}
        ${bs.filter((b) => b.p === p).map((b) => `<button type="button" class="pg-bloque${b.tapa.length ? " cortado" : ""}${b.turno.length ? " turno" : ""}" data-ir="${b.i}" style="left:${X(b.a)};width:${W(b.a, b.b)};top:${4 + 32 * b.carril}px" title="${esc((b.e.titulo || "Sin título") + " · " + hhmm(b.a) + " a " + hhmm(b.b))}">
          <span>${esc(b.e.titulo || (esPropio(b.e.fuente) ? "Video" : b.e.fuente ? "Enlace" : "Sin video"))}</span>${b.tapa.map(([c0, c1]) => `<em style="left:${(((c0 - b.a) / (b.b - b.a)) * 100).toFixed(2)}%;width:${(((c1 - c0) / (b.b - b.a)) * 100).toFixed(2)}%"></em>`).join("")}</button>`).join("")}</div></div>`).join("")}
    </div>
    ${avisos.length ? `<ul class="pg-avisos">${avisos.map((t) => `<li>${t}</li>`).join("")}</ul>` : bs.length ? `<p class="nota">Nada se encima este día.</p>` : `<p class="nota">Nada programado este día.</p>`}
    <p class="nota"><b>Dura</b> es cuánto tiempo ocupa la pantalla, no lo que dura el video: si el video es más corto, se repite${anuncios ? " con comerciales entre una vuelta y otra" : ""} hasta completar ese tiempo. Si dos videos subidos se enciman, se turnan; un enlace de YouTube o Facebook se ve completo mientras dura. Toca un bloque para ir a su renglón.</p>
  </div>`;
}
// cuánto dura un video subido (en segundos), con caché
// ahora mismo, por renglón: al aire (se ve en al menos una pantalla) o tapado por otro que empezó después y hasta qué hora
// (14 dic 2026, César: "están las dos al aire pero solo se ve 1": en una pantalla se ve uno a la vez)
function estadoAhora(lista, pantallas) {
  const reales = pantallas.map(([v]) => v).filter((v) => !GRUPO[v]), { fecha, min } = ahoraMx(), est = {};
  for (const b of bloquesDia(lista, fecha, reales)) {
    if (!b.e.fuente || !(b.a <= min && min < b.b)) continue;
    const c = b.tapa.find(([c0, c1]) => c0 <= min && min < c1), x = (est[b.i] ||= { vivo: false, tapa: null });
    if (!c) { x.vivo = true; for (const [t0, t1, y] of b.turno) if (t0 <= min && min < t1) (x.turnos ||= new Set()).add(y.e.titulo || "Video subido"); }
    else if (!x.tapa) x.tapa = { otro: c[2], hasta: c[1], fin: b.b };
  }
  return est;
}
const durVideos = new Map();
function durVideo(u) {
  if (!durVideos.has(u)) durVideos.set(u, new Promise((ok) => { const v = document.createElement("video"); v.preload = "metadata"; v.muted = true; v.onloadedmetadata = () => ok(isFinite(v.duration) ? v.duration : 0); v.onerror = () => ok(0); v.src = u; }));
  return durVideos.get(u);
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
function editorPrograma(cu, lista, tocar0, { pantallas, videos = [], subirUrl, repintar, rotulo = "de tus pantallas", anuncios = false }) {
  const nombreVid = (u) => { const i = videos.indexOf(u); return i >= 0 ? `Video ${i + 1} ${rotulo}` : "Video subido"; };
  const pintarAg = () => { const d = cu.querySelector(".pg-ag"); if (d) { d.innerHTML = agendaPrograma(lista, pantallas, cu._dia || hoyMx(), anuncios); enlazarAg(); } };
  const tocar = () => { tocar0(); pintarAg(); };
  // al escoger o subir un video, «Dura» se llena con lo que dura (en minutos, hacia arriba); se puede cambiar
  const durDe = async (e, li) => { const s2 = await durVideo(e.fuente); if (!s2) return; e.segs = Math.round(s2 * 10) / 10; e.dur = Math.max(1, Math.ceil(s2 / 60)); const x = li?.querySelector('[data-k="dur"]'); if (x) x.value = e.dur; tocar(); };
  function enlazarAg() {
    cu.querySelectorAll("[data-diaag]").forEach((b) => (b.onclick = () => { cu._dia = b.dataset.diaag; pintarAg(); }));
    cu.querySelectorAll("[data-ir]").forEach((b) => (b.onclick = () => { const li = cu.querySelector(`.programa li[data-i="${b.dataset.ir}"]`); if (!li) return; li.scrollIntoView({ behavior: "smooth", block: "center" }); li.classList.remove("resalta"); void li.offsetWidth; li.classList.add("resalta"); }));
  }
  const ahoraEst = estadoAhora(lista, pantallas), titulo = (e) => e.titulo || (esPropio(e.fuente) ? "Video subido" : "Enlace");
  cu.innerHTML = `<div class="pg-ag"></div><div class="barra-herr"><span class="nota">${lista.length} de 60</span>${lista.length < 60 ? `<button type="button" class="btn sec fino" data-mas>Agregar a la programación</button>` : ""}</div>
    <ul class="programa">${lista.map((e, i) => {
      const enlace = e.fuente && !esPropio(e.fuente), tipo = e._tipo || (enlace ? "enlace" : "video"), st = ahoraEst[i], vivo = st?.vivo, tapado = st && !st.vivo && st.tapa;
      return `<li data-i="${i}" class="${vivo ? "al-aire" : ""}">
        ${vivo ? `<span class="pg-vivo">Al aire ahora${st.turnos ? ` · se turna con «${esc([...st.turnos].join("», «"))}»` : ""}</span>` : tapado ? `<span class="pg-vivo tapado">Tapado ahora por «${esc(titulo(tapado.otro.e))}» · ${tapado.hasta < tapado.fin ? `regresa a las ${hhmm(tapado.hasta)}` : "ya no regresa hoy"}</span>` : ""}
        <label class="campo"><span>Día</span><select data-dia><option value=""${!e.fecha ? " selected" : ""}>Todos los días</option><option value="fecha"${e.fecha ? " selected" : ""}>Un día</option></select></label>
        ${e.fecha ? `<label class="campo"><span>Fecha</span><input type="date" data-k="fecha" value="${esc(e.fecha)}"></label>` : ""}
        <label class="campo"><span>Hora de México</span><input type="time" data-k="hora" value="${esc(e.hora)}" step="60"></label>
        <label class="campo"><span>Dura en pantalla (minutos)</span><input type="number" data-k="dur" min="1" max="720" value="${esc(e.dur || 60)}"><small class="pg-durvid" data-durvid></small></label>
        <label class="campo"><span>Pantalla</span><select data-k="pantalla">${pantallas.map(([v, t]) => `<option value="${v}"${v === e.pantalla ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <label class="campo ancho"><span>Título <small>opcional</small></span><input data-k="titulo" maxlength="80" value="${esc(e.titulo || "")}" placeholder="Ej. Video de bienvenida"></label>
        <fieldset class="pg-fuente ancho"><legend>Qué pasa</legend>
          <label class="radio"><input type="radio" name="pg-t${i}" value="video"${tipo === "video" ? " checked" : ""}> Un video subido</label>
          <label class="radio"><input type="radio" name="pg-t${i}" value="enlace"${tipo === "enlace" ? " checked" : ""}> Un enlace de YouTube o Facebook</label>
          ${tipo === "video" ? `<div class="fila">${videos.length ? `<select data-vid><option value="">Elige un video…</option>${videos.map((u, k) => `<option value="${esc(u)}"${u === e.fuente ? " selected" : ""}>Video ${k + 1} ${rotulo}</option>`).join("")}${esPropio(e.fuente) && !videos.includes(e.fuente) ? `<option value="${esc(e.fuente)}" selected>${nombreVid(e.fuente)}</option>` : ""}</select>` : esPropio(e.fuente) ? `<span class="tenue">Video subido</span>` : ""}
            <button type="button" class="btn sec fino" data-subir>Subir un video</button></div>${barraProg()}
            ${esPropio(e.fuente) ? `<video src="${esc(e.fuente)}" muted playsinline preload="metadata" controls class="pg-vista"></video>` : ""}`
          : `<input type="url" data-k="fuente" maxlength="300" placeholder="https://youtube.com/live/… o https://youtu.be/…" value="${esc(enlace ? e.fuente : "")}">
            <small class="nota">Un video o una transmisión en vivo. Un video de YouTube empieza donde va: si entras a la mitad, lo ves desde la mitad.</small>`}
        </fieldset>
        <label class="check ancho"><input type="checkbox" data-agenda${e.agenda ? " checked" : ""}> Mostrar en la agenda del Summit</label>
        <label class="check ancho"><input type="checkbox" data-musica${e.musica ? " checked" : ""}> Es música: quien llegue a esta pantalla baila solo, y los visitantes de alrededor se le unen</label>
        <button type="button" class="btn sec fino" data-quitar>Quitar</button></li>`;
    }).join("") || vacio("Nada programado: las pantallas pasan sus videos de siempre.")}</ul>
    <p class="nota">Fuera de lo programado, las pantallas pasan sus videos de siempre. Si dos videos subidos se enciman en la misma pantalla, se turnan; un enlace le gana a lo demás mientras dura. Lo de «Todos los días» se repite diario a la misma hora.</p>`;
  cu.querySelectorAll(".programa li").forEach((li) => {
    const e = lista[+li.dataset.i];
    li.querySelectorAll("[data-k]").forEach((x) => (x.oninput = x.onchange = () => { e[x.dataset.k] = x.dataset.k === "dur" ? +x.value : x.value; tocar(); }));
    li.querySelector("[data-dia]").onchange = (ev) => { e.fecha = ev.target.value ? hoyMx() : ""; tocar(); repintar(); };
    li.querySelectorAll("input[type=radio]").forEach((x) => (x.onchange = () => { e._tipo = x.value; e.fuente = ""; tocar(); repintar(); }));
    const sel = li.querySelector("[data-vid]"); if (sel) sel.onchange = () => { e.fuente = sel.value; tocar(); repintar(); if (esPropio(e.fuente)) durDe(e); };
    const dv = li.querySelector("[data-durvid]");
    if (dv && esPropio(e.fuente)) durVideo(e.fuente).then((s2) => { if (s2 && !(e.segs > 0)) e.segs = Math.round(s2 * 10) / 10; if (s2) dv.textContent = `El video dura ${mmss(s2)}${s2 < (+e.dur || 0) * 60 - 1 ? (anuncios ? ": se repite con comerciales en medio" : ": se repite") : ""}`; });
    li.querySelector("[data-agenda]").onchange = (ev) => { e.agenda = ev.target.checked; tocar(); };
    li.querySelector("[data-musica]").onchange = (ev) => { e.musica = ev.target.checked; tocar(); };
    li.querySelector("[data-quitar]").onclick = () => { lista.splice(+li.dataset.i, 1); tocar(); repintar(); };
    const sb = li.querySelector("[data-subir]");
    if (sb) sb.onclick = async () => {
      sb.disabled = true;
      const [u] = await subirArchivo("programa", { video: true, prog: li.querySelector(".progreso"), url: subirUrl });
      if (u) { e.fuente = u; tocar(); repintar(); durDe(e); } else sb.disabled = false;
    };
  });
  pintarAg();
  const mas = cu.querySelector("[data-mas]");
  if (mas) mas.onclick = () => { lista.push({ fecha: "", hora: "12:00", dur: 60, pantalla: pantallas[0][0], fuente: "", titulo: "", agenda: false, _tipo: "video" }); tocar(); repintar(); };
}
const validarPrograma = (lista) => (lista.some((e) => !/^\d{2}:\d{2}$/.test(e.hora || "")) ? "Cada renglón necesita su hora."
  : lista.some((e) => !e.fuente) ? "A cada renglón le falta el video o el enlace."
  : lista.some((e) => !esPropio(e.fuente) && !enlaceVivo(e.fuente)) ? "El enlace debe ser de un video o transmisión de YouTube (youtube.com/live/…, youtube.com/watch?v=… o youtu.be/…) o de Facebook." : "");
const limpiarRenglones = (lista) => [...lista].sort((a, b) => ((a.fecha || "0") + a.hora).localeCompare((b.fecha || "0") + b.hora))
  .map((e) => ({ fecha: e.fecha || "", hora: e.hora, dur: Math.min(720, Math.max(1, Math.round(+e.dur || 60))), pantalla: e.pantalla, fuente: String(e.fuente || "").trim(), titulo: String(e.titulo || "").trim().slice(0, 80), agenda: !!e.agenda, ...(e.musica ? { musica: true } : {}), ...(esPropio(e.fuente) && e.segs > 0 ? { segs: e.segs } : {}) }));

function secPrograma() {
  return seccion({
    titulo: "Programación de pantallas", campos: ["programa"],
    ayuda: "Deja agendado qué pasa en tus pantallas y a qué hora: un video subido o un enlace de YouTube o Facebook (un video o tu transmisión en vivo). Llega solo a su hora, igual para todos los que estén en tu local.",
    validar: (b) => validarPrograma(b.programa),
    pintar: function p(cu, b, tocar) {
      const vids = (tiene("videos") ? E.data.videos : []).filter(esPropio);
      editorPrograma(cu, b.programa, () => tocar("programa"), { pantallas: PANT_LOCAL.filter(([v]) => v !== "terraza" || tipoDe(E.id) !== "basico"), videos: vids, subirUrl: urlArchivoEspacio("programa"), repintar: () => p(cu, b, tocar) });
    },
  });
}
// (14 dic 2026, César: "sí se cambió pero tardó") al guardar, la isla abierta en este navegador se actualiza al momento
// (app.js escucha «wbs-programa»); los demás visitantes en máximo 30 s
function avisarIsla() { try { new BroadcastChannel("wbs-programa").postMessage(Date.now()); } catch {} }
// la del Summit: Auditorio WBS y Escenario Wellness (solo administradores del Summit)
async function programaSummit(c) {
  const v = vuelta;
  let r; try { r = await api("wellness/panel/summit/programa"); } catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  const lista = structuredClone(r.programa || []), coms = structuredClone(r.comerciales || []);
  c.innerHTML = `<section class="bloque seccion"><header class="sec-cab"><h3>Programación del Auditorio y el Escenario</h3></header>
    <p class="nota">Lo que pasa en las pantallas del Auditorio WBS y el Escenario Wellness, a su hora: videos subidos o enlaces de YouTube o Facebook (conferencias en vivo, videos de patrocinadores, la espera entre pláticas). Los eventos de la agenda con enlace le ganan a esto mientras duran.${r.at ? ` Último cambio: ${esc(fechaHora(r.at))}${r.por ? ` por ${esc(r.por)}` : ""}.` : ""}</p>
    <div class="sec-cuerpo"></div>
    <div class="pg-coms"></div>
    <footer class="sec-pie"><span class="sec-estado"></span><button class="btn" data-guardar disabled>Guardar</button></footer></section>`;
  const cu = c.querySelector(".sec-cuerpo"), btn = c.querySelector("[data-guardar]"), est = c.querySelector(".sec-estado");
  const tocar = () => { btn.disabled = false; est.textContent = "Cambios sin guardar"; est.className = "sec-estado pend"; };
  const pintar = () => editorPrograma(cu, lista, tocar, { pantallas: PANT_SUMMIT, videos: [...new Set(lista.map((e) => e.fuente).filter(esPropio))], subirUrl: `${API}wellness/panel/summit/archivo`, repintar: pintar, rotulo: "subido", anuncios: true });
  // (14 dic 2026, César: "que siempre salgan comerciales si el video no alcanza todo el espacio") los comerciales entran entre video y
  // video de lo programado, rotando; sin ninguno, la isla usa los videos de los patrocinadores
  const cc = c.querySelector(".pg-coms");
  const pintarComs = () => {
    cc.innerHTML = `<h4>Comerciales</h4>
      <p class="nota">Entran entre video y video de lo programado en el Auditorio y el Escenario, uno distinto cada vez. Si no subes ninguno, se usan los videos de los patrocinadores (Vórtice VR, las marcas con local de 2 o 3 pisos y el anuncio de los espacios disponibles). No entran mientras se ve un enlace de YouTube o Facebook.</p>
      <ul class="pg-com-lista">${coms.map((x, i) => `<li data-i="${i}"><video src="${esc(x.fuente)}" muted playsinline preload="metadata" class="pg-vista"></video>
        <label class="campo"><span>Nombre <small>opcional</small></span><input data-t maxlength="80" value="${esc(x.titulo || "")}" placeholder="Ej. Patrocinador"></label>
        <small class="nota" data-d>${x.segs ? `Dura ${mmss(x.segs)}` : ""}</small>
        <button type="button" class="btn sec fino" data-q>Quitar</button></li>`).join("") || `<li class="tenue">Sin comerciales propios: se usan los de los patrocinadores.</li>`}</ul>
      ${coms.length < 20 ? `<div class="fila"><button type="button" class="btn sec fino" data-subirc>Subir un comercial</button>${barraProg()}</div>` : ""}`;
    cc.querySelectorAll(".pg-com-lista li[data-i]").forEach((li) => {
      const x = coms[+li.dataset.i];
      li.querySelector("[data-t]").oninput = (ev) => { x.titulo = ev.target.value; tocar(); };
      li.querySelector("[data-q]").onclick = () => { coms.splice(+li.dataset.i, 1); tocar(); pintarComs(); };
      if (!(x.segs > 0)) durVideo(x.fuente).then((s2) => { if (s2) { x.segs = Math.round(s2 * 10) / 10; li.querySelector("[data-d]").textContent = `Dura ${mmss(s2)}`; } });
    });
    const sb = cc.querySelector("[data-subirc]");
    if (sb) sb.onclick = async () => {
      sb.disabled = true;
      const [u] = await subirArchivo("programa", { video: true, prog: cc.querySelector(".progreso"), url: `${API}wellness/panel/summit/archivo` });
      if (u) { const x = { fuente: u, titulo: "" }; const s2 = await durVideo(u); if (s2) x.segs = Math.round(s2 * 10) / 10; coms.push(x); tocar(); }
      pintarComs();
    };
  };
  pintar(); pintarComs();
  btn.onclick = async () => {
    const malo = validarPrograma(lista); if (malo) { est.textContent = malo; est.className = "sec-estado mal"; return; }
    btn.disabled = true; est.textContent = "Guardando…"; est.className = "sec-estado";
    try { const x = await api("wellness/panel/summit/programa", { programa: limpiarRenglones(lista), comerciales: coms.map((x) => ({ fuente: x.fuente, titulo: String(x.titulo || "").trim().slice(0, 80), ...(x.segs > 0 ? { segs: x.segs } : {}) })) }); if (!x.sinCambios) avisarIsla(); lista.splice(0, lista.length, ...(x.programa || [])); if (x.comerciales) coms.splice(0, coms.length, ...x.comerciales); pintar(); pintarComs(); est.textContent = x.sinCambios ? "No había cambios" : "Publicado al instante en la isla"; est.className = "sec-estado ok"; }
    catch (x) { if (x.status === 401) return fallo(x); est.textContent = x.message; est.className = "sec-estado mal"; btn.disabled = false; }
  };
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
  const deMarca = r.marca || null, puede = !!r.puedeAdmin && !deMarca, gente = r.equipo || [];
  if (deMarca) anotarMarcas([{ id: deMarca, nombre: r.marcaNombre || CAT.get(deMarca) }].filter((m) => m.nombre));
  c.innerHTML = `<section class="bloque"><h3>Equipo del espacio</h3>
    ${deMarca ? `<p class="cinta clara">El equipo es el de la marca <b>${esc(nombreMarca(deMarca))}</b>. ${r.puedeAdmin ? `Para agregar o quitar personas ve a <a href="#marca=${esc(encodeURIComponent(deMarca))}&t=equipo">el equipo de la marca</a>.` : ""}</p>` : ""}
    <p class="nota"><b>Administrador:</b> edita, maneja el equipo y ve informes y contactos. <b>Editor:</b> solo edita el contenido.</p>
    <ul class="personas">${gente.map((p) => `<li data-email="${esc(p.email)}"><div class="persona"><b>${esc(p.name || p.email)}</b><small>${esc(p.email)}</small>
      ${p.cuenta === false ? `<small class="aviso-txt">Sin cuenta aún: tendrá acceso al registrarse con ese correo</small>` : ""}</div>
      ${puede ? `<select data-rol aria-label="Rol"><option value="admin"${p.rol === "admin" ? " selected" : ""}>Administrador</option><option value="editor"${p.rol === "editor" ? " selected" : ""}>Editor</option></select><button class="btn sec fino" data-quitar>Quitar</button>` : `<span class="rol">${ROL[p.rol] || p.rol}</span>`}
    </li>`).join("") || `<li>${vacio("Todavía no hay nadie en el equipo.")}</li>`}</ul></section>
    ${puede ? `<section class="bloque"><h3>Agregar al equipo</h3><form class="forma en-linea">
      <label class="campo"><span>Correo</span><input name="email" type="email" required placeholder="correo@ejemplo.com"></label>
      <label class="campo"><span>Rol</span><select name="rol"><option value="editor">Editor</option><option value="admin">Administrador</option></select></label>
      <button class="btn" type="submit">Agregar</button></form><p class="error" hidden></p>
      <p class="nota">Entra a este panel con su cuenta de Vórtice VR y ese mismo correo.</p></section>` : deMarca ? "" : `<p class="nota">Solo los administradores del espacio pueden cambiar el equipo.</p>`}`;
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
    ${compararCanales(r)}
    ${bloque("Visitantes por día", barras(r.porDia, "visitantes", (d) => `${num(d.visitantes)} visitantes · ${num(d.entradas)} entradas · ${dur(d.ms)}`))}
    <div class="dos">
      ${bloque("Lo que más interesa", barrasH((r.clics || []).map((k) => ({ t: nombreClic(k.clic), n: k.n, sub: `${num(k.personas)} personas` }))))}
      ${bloque("Productos más vistos", barrasH((r.productos || []).map((k) => ({ t: nombres.get(k.p) || k.p, n: k.n, sub: `${num(k.personas)} personas` })), "Aún nadie ha abierto un producto en este periodo."))}
    </div>
    <div class="dos">
      ${bloque("De dónde entran", barrasH((r.origen || []).map((o) => ({ t: nombreZona(o.tz), n: o.n }))))}
      ${tipoDe(E.id) === "gran" || lugares.length > 1 ? bloque(tipoDe(E.id) === "gran" ? "Pisos" : "Lugares", barrasH(lugares.map((l) => ({ t: nombreLugar(l.lugar), n: l.entradas, sub: dur(l.ms) })))) : ""}
    </div>`;
  alPeriodo(c, informesEspacio);
}

// ---------- Contactos ----------
// ---------- En vivo (13 dic 2026): la marca transmite desde OBS o una app del celular a su liga y clave; mientras está al aire, las
// pantallas de su local en la isla muestran la transmisión con «En vivo». La clave solo la ven los administradores del espacio ----------
// ---------- En vivo: la cámara desde el panel (14 dic 2026, César: "lo más fácil para todos") con Cloudflare Realtime (js/rtc.js).
// La marca prende su cámara aquí y sale en las pantallas de su local con 1 o 2 segundos de retraso, sin OBS ni claves. Sigue al
// aire aunque cambies de pestaña del panel (mientras no cierres esta página); avisa al servidor cada 10 s.
const cam = { estado: "apagada", stream: null, c: null, timer: 0, esp: null, titulo: "", desde: 0 };
addEventListener("beforeunload", (e) => { if (cam.estado === "vivo") { e.preventDefault(); e.returnValue = ""; } });
async function enVivo(c) {
  c.innerHTML = `<section class="vivo cam-sec"></section>
    <details class="vivo-obs"><summary>Transmitir con OBS o con una app del celular (avanzado)</summary><div></div></details>`;
  camaraLocal(c.querySelector(".cam-sec"));
  enVivoObs(c.querySelector(".vivo-obs > div"));
}
async function camaraLocal(c) {
  const v = vuelta, ruta = `wellness/panel/espacios/${encodeURIComponent(E.id)}/camara`;
  c.innerHTML = cargando();
  let r; try { r = await api(ruta); } catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  const otro = cam.estado !== "apagada" && cam.esp !== E.id;
  function pintar() {
    if (!r.activo) { c.innerHTML = `<h3>Transmitir con mi cámara</h3><p class="cinta">La cámara en vivo todavía no está activada en el Summit. Cuando los organizadores la activen, aquí podrás transmitir con un botón.</p>`; return; }
    if (!r.puedeAdmin) { c.innerHTML = `<h3>Transmitir con mi cámara</h3><p class="nota">${r.alAire ? "Tu local está en vivo ahora." : "Un administrador del espacio puede transmitir desde aquí."}</p>`; return; }
    if (otro) { c.innerHTML = `<h3>Transmitir con mi cámara</h3><p class="cinta">Estás transmitiendo en otro espacio. Termina esa transmisión para transmitir aquí.</p>`; return; }
    const al = cam.estado === "vivo";
    c.innerHTML = `<h3>Transmitir con mi cámara</h3>
      <div class="vivo-estado ${al ? "al-aire" : ""}"><i aria-hidden="true"></i><div><b>${al ? "Estás en vivo" : cam.estado === "conectando" ? "Conectando…" : "Fuera del aire"}</b>
        <small>${al ? `Desde las ${new Date(cam.desde).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" })} · Las pantallas de tu local muestran tu cámara. No cierres esta página.` : "Tu cámara y tu micrófono salen en las pantallas de tu local, con uno o dos segundos de retraso. Sin programas ni claves."}</small></div></div>
      <video class="cam-vista" autoplay muted playsinline ${cam.stream ? "" : "hidden"}></video>
      <label class="campo"><span>Título <small>opcional</small></span><input id="cam-titulo" maxlength="80" value="${esc(cam.titulo || r.titulo || "")}" placeholder="Ej. Cata de cacao en vivo" ${al ? "disabled" : ""}></label>
      <p class="acciones-fila">${!cam.stream ? `<button class="btn" data-prender>Prender mi cámara</button>`
        : al ? `<button class="btn peligro" data-terminar>Terminar la transmisión</button>`
        : `<button class="btn" data-transmitir ${cam.estado === "conectando" ? "disabled" : ""}>Transmitir a mi local</button><button class="btn sec" data-apagar>Apagar la cámara</button>`}</p>
      <p class="nota">Mejor con buena luz, wifi y la cámara en horizontal. Para que la gente sepa a qué hora, ponla en <a href="#espacio=${esc(encodeURIComponent(E.id))}&t=contenido">Contenido → Agenda</a>.</p>`;
    const vd = c.querySelector(".cam-vista"); if (cam.stream) vd.srcObject = cam.stream;
    c.querySelector("[data-prender]")?.addEventListener("click", prender);
    c.querySelector("[data-apagar]")?.addEventListener("click", () => { apagar(); pintar(); });
    c.querySelector("[data-transmitir]")?.addEventListener("click", transmitir);
    c.querySelector("[data-terminar]")?.addEventListener("click", () => { if (confirm("¿Terminar la transmisión? Tu local deja de estar en vivo.")) terminar(); });
  }
  async function prender() {
    try { cam.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (x) { aviso(x?.name === "NotAllowedError" ? "Da permiso a la cámara y al micrófono en tu navegador para transmitir." : "No se encontró una cámara.", "malo"); return; }
    cam.esp = E.id; pintar();
  }
  function apagar() { cam.stream?.getTracks().forEach((t) => t.stop()); cam.stream = null; if (cam.estado !== "vivo") cam.esp = null; }
  async function avisar() { await api(ruta, { sid: cam.c.sid, pistas: cam.pistas, titulo: cam.titulo }); }
  async function transmitir() {
    cam.titulo = c.querySelector("#cam-titulo").value.trim(); cam.estado = "conectando"; pintar();
    try {
      const { conexion } = await import("../js/rtc.js");
      cam.c = await conexion();
      const pistas = [cam.stream.getVideoTracks()[0], cam.stream.getAudioTracks()[0]].filter(Boolean), id = Math.random().toString(36).slice(2, 10);
      cam.pistas = pistas.map((t) => `cam-${t.kind === "video" ? "v" : "a"}-${id}`);
      await cam.c.publicar(pistas, cam.pistas);
      await avisar();
      cam.estado = "vivo"; cam.desde = Date.now(); cam.esp = E.id;
      cam.timer = setInterval(() => avisar().catch(() => {}), 10000);
      aviso("Estás en vivo en tu local.");
    } catch (x) { cam.c?.cerrar(); cam.c = null; cam.estado = "apagada"; aviso(x.message || "No se pudo transmitir.", "malo"); }
    pintar();
  }
  async function terminar() {
    clearInterval(cam.timer); cam.timer = 0;
    await api(ruta, undefined, "DELETE").catch(() => {});
    cam.c?.cerrar(); cam.c = null; cam.estado = "apagada"; apagar(); cam.esp = null;
    aviso("Transmisión terminada."); pintar();
  }
  pintar();
}
async function enVivoObs(c) {
  const v = vuelta, ruta = `wellness/panel/espacios/${encodeURIComponent(E.id)}/vivo`;
  c.innerHTML = cargando();
  let r;
  try { r = await api(ruta); } catch (x) { if (v === vuelta) fallo(x, c); return; }
  if (v !== vuelta) return;
  const copiar = (t, b) => { navigator.clipboard?.writeText(t).then(() => { b.textContent = "Copiado"; setTimeout(() => (b.textContent = "Copiar"), 1600); }, () => aviso("No se pudo copiar: selecciónalo y cópialo a mano.")); };
  function pintar() {
    const e = r.entrada, al = e?.estado === "vivo";
    if (!r.activo) { c.innerHTML = `<p class="cinta">La transmisión en vivo todavía no está activada en el Summit. Cuando los organizadores la activen, aquí te aparecerá tu liga para transmitir.</p>`; return; }
    c.innerHTML = `<section class="vivo">
      <div class="vivo-estado ${al ? "al-aire" : ""}"><i aria-hidden="true"></i><div><b>${al ? "Estás en vivo" : e ? "Fuera del aire" : "Sin transmisión"}</b>
        <small>${al ? `Al aire desde las ${new Date(e.desde).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" })} · Las pantallas de tu local muestran tu transmisión.` : e ? "Cuando empieces a transmitir, tu local pasa a «En vivo» en menos de un minuto." : "Crea tu transmisión para recibir tu liga y tu clave."}</small></div>
        <button class="btn sec fino" data-act>Actualizar</button></div>
      ${r.simulado && e ? `<p class="cinta">Modo de prueba: no hay servicio de video conectado. <button class="btn fino" data-sim>${al ? "Simular que se apaga" : "Simular que transmito"}</button></p>` : ""}
      ${!e ? (r.puedeAdmin ? `<p>Cada local tiene su propia transmisión: pueden transmitir todas las marcas a la vez. Se ve en las pantallas de tu local y en su página, con unos segundos de retraso.</p>
        <label class="campo"><span>Título de la transmisión <small>opcional</small></span><input id="vivo-titulo" maxlength="80" placeholder="Ej. Cata de cacao en vivo"></label>
        <button class="btn" data-crear>Crear mi transmisión</button>` : `<p class="nota">Un administrador del espacio crea la transmisión.</p>`)
      : `<label class="campo"><span>Título de la transmisión</span><span class="en-fila"><input id="vivo-titulo" maxlength="80" value="${esc(e.titulo)}" placeholder="Ej. Cata de cacao en vivo"${r.puedeAdmin ? "" : " disabled"}>${r.puedeAdmin ? `<button class="btn sec" data-titulo>Guardar</button>` : ""}</span></label>
        ${r.puedeAdmin ? `<div class="vivo-claves">
          <label class="campo"><span>Servidor (URL)</span><span class="en-fila"><input readonly value="${esc(e.rtmps)}"><button class="btn sec" data-copiar="${esc(e.rtmps)}">Copiar</button></span></label>
          <label class="campo"><span>Clave de transmisión</span><span class="en-fila"><input readonly type="password" value="${esc(e.clave)}" id="vivo-clave"><button class="btn sec" data-ver>Ver</button><button class="btn sec" data-copiar="${esc(e.clave)}">Copiar</button></span>
            <small class="nota">No la compartas: con ella cualquiera transmite en tu local. Si se filtra, cámbiala.</small></label>
        </div>
        <details class="vivo-como" open><summary>Cómo transmitir</summary>
          <ol>
            <li><b>Desde la compu, con OBS Studio</b> (gratis): Ajustes → Emisión → Servicio «Personalizado». Pega el <b>servidor</b> y la <b>clave</b>. Salida: 1920×1080 o 1280×720, 30 cuadros por segundo, de 3,000 a 6,000 kbps, fotogramas clave cada 2 s. Luego «Iniciar transmisión».</li>
            <li><b>Desde el celular</b>, con una app que transmita por RTMP (por ejemplo Larix Broadcaster, gratis): nueva conexión con el servidor seguido de la clave (<code>servidor/clave</code>). Mejor con wifi y el celular en horizontal.</li>
            <li>En cuanto empiezas, tu local pasa a «En vivo» en la isla y sale primero en «Ir a → Marcas». Al terminar, las pantallas regresan a tus videos.</li>
            <li>Agenda tu transmisión en <a href="#espacio=${esc(encodeURIComponent(E.id))}&t=contenido">Contenido → Agenda</a> para que la gente la vea en la agenda del Summit.</li>
          </ol></details>
        <p class="acciones-fila"><button class="btn sec fino" data-nueva>Cambiar la clave</button><button class="btn sec fino peligro" data-borrar>Borrar la transmisión</button></p>` : ""}`}
    </section>`;
    c.querySelector("[data-act]").onclick = () => enVivoObs(c);
    c.querySelectorAll("[data-copiar]").forEach((b) => (b.onclick = (ev) => { ev.preventDefault(); copiar(b.dataset.copiar, b); }));
    const ver = c.querySelector("[data-ver]"); if (ver) ver.onclick = (ev) => { ev.preventDefault(); const i = c.querySelector("#vivo-clave"); i.type = i.type === "password" ? "text" : "password"; ver.textContent = i.type === "password" ? "Ver" : "Ocultar"; };
    const accion = async (b, cuerpo, metodo, msj) => { b.disabled = true; try { const x = await api(ruta, cuerpo, metodo); if (x.entrada !== undefined) r.entrada = x.entrada; if (metodo === "DELETE") r.entrada = null; if (msj) aviso(msj); pintar(); } catch (x) { fallo(x); aviso(x.message, "malo"); b.disabled = false; } };
    const crear = c.querySelector("[data-crear]"); if (crear) crear.onclick = () => accion(crear, { accion: "crear", titulo: c.querySelector("#vivo-titulo").value }, null, "Tu transmisión está lista.");
    const tit = c.querySelector("[data-titulo]"); if (tit) tit.onclick = (ev) => { ev.preventDefault(); accion(tit, { accion: "titulo", titulo: c.querySelector("#vivo-titulo").value }, null, "Título guardado."); };
    const nueva = c.querySelector("[data-nueva]"); if (nueva) nueva.onclick = () => { if (confirm("¿Cambiar la clave? La anterior deja de servir y tendrás que poner la nueva en OBS o en tu app.")) accion(nueva, { accion: "crear" }, null, "Clave nueva lista."); };
    const borrar = c.querySelector("[data-borrar]"); if (borrar) borrar.onclick = () => { if (confirm("¿Borrar la transmisión? La liga y la clave dejan de servir.")) accion(borrar, undefined, "DELETE", "Transmisión borrada."); };
    const sim = c.querySelector("[data-sim]"); if (sim) sim.onclick = async () => { sim.disabled = true; try { await api(ruta + "/simular", { on: !al }); enVivoObs(c); } catch (x) { aviso(x.message, "malo"); } };
  }
  pintar();
}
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

// ======================================================================
// Marcas: Mis marcas, registrar, la ficha de una marca y solicitar un espacio
// ======================================================================
const ultimaSol = (id) => (YO.solicitudes || []).filter((s) => s.marca === id).sort((a, b) => (aFecha(b.at) || 0) - (aFecha(a.at) || 0))[0] || null;
const esAdminMarca = (rol) => rol === "summit" || rol === "admin";

function misMarcas() {
  const ms = YO.marcas || [];
  const sueltos = (YO.espacios || []).filter((e) => !ms.some((m) => m.espacio === e.id));
  app.innerHTML = `<div class="vista">${YO.summit ? `<a class="volver" href="#t=">Administración del Summit</a>` : ""}<header class="vista-cab"><div><h1>Mis marcas</h1><p class="sub">Tu marca en el Wellness Business Summit</p></div>${ms.length ? `<a class="btn fino" href="#t=registrar">Registrar otra marca</a>` : ""}</header>
    <div class="cuerpo">
      ${ms.length ? `<div class="mis-marcas">${ms.map(tarjetaMiMarca).join("")}</div>` : `<section class="bloque centro"><h3>Aún no tienes una marca registrada</h3>
        <p>Registra tu marca para solicitar un espacio en la isla.</p>
        <p class="nota">Si alguien de tu equipo ya la registró, pídele que te agregue con este correo: <b>${esc(YO.yo?.email || "")}</b></p>
        <p><a class="btn" href="#t=registrar">Registrar mi marca</a></p></section>`}
      ${sueltos.length ? bloque("Espacios que administras", `<ul class="personas">${sueltos.map((e) => `<li><div class="persona"><b>${esc(e.nombre || nombreEspacio(e.id))}</b><small>${esc(TIPO(e.id))} · ${esc(ubicacion(e.id))}</small></div><a class="btn fino" href="#espacio=${esc(encodeURIComponent(e.id))}">Abrir</a></li>`).join("")}</ul>`) : ""}
      <p class="nota claro centro"><a href="../isla/" target="_blank" rel="noopener">Ir a la isla</a></p>
    </div></div>`;
}
function tarjetaMiMarca(m) {
  const e = m.espacio && espacio(m.espacio), s = ultimaSol(m.id), id = encodeURIComponent(m.id);
  const pie = e
    ? `<p class="ubic"><span class="paq" style="--c:${PAQUETES[e.tipo].color}">${esc(PAQUETES[e.tipo].nombre)}</span> <b>${esc(e.clave)}</b> · ${esc(e.zona)}</p>
       <div class="fila"><a class="btn" href="#espacio=${esc(encodeURIComponent(m.espacio))}">Abrir mi espacio</a><a class="btn sec" href="#marca=${esc(id)}">Datos y equipo</a></div>`
    : `<p class="ubic">${s ? `<span class="estado sol-${esc(s.estado)}">Solicitud ${esc((ESTADO_SOL[s.estado] || s.estado).toLowerCase())}</span> ${PAQUETES[s.paquete] ? esc(PAQUETES[s.paquete].nombre) : ""}${s.espacio && espacio(s.espacio) ? ` · ${esc(espacio(s.espacio).clave)}` : ""}` : `<span class="tenue">Sin espacio todavía</span>`}</p>
       ${s?.nota && s.estado !== "pendiente" ? `<p class="sol-nota"><span>Nota de los organizadores</span>${esc(s.nota)}</p>` : ""}
       <div class="fila"><a class="btn sec" href="#marca=${esc(id)}">Abrir la marca</a>${esAdminMarca(m.rol) && s?.estado !== "pendiente" ? `<a class="btn" href="#marca=${esc(id)}&t=espacio&pedir=1">Solicitar un espacio</a>` : ""}</div>`;
  return `<article class="mi-marca"><header>${medallon(m.nombre, m.color, m.logo)}<div><b>${esc(m.nombre)}</b><small>${esc([m.giro, m.categoria].filter(Boolean).join(" · "))}</small></div><span class="rol">${esc(ROL[m.rol] || m.rol)}</span></header>${pie}</article>`;
}

// enlace de la página pública: #solicitar=<espacio>
function irASolicitar(espId) {
  const e = espacio(espId), ms = YO.marcas || [], admins = ms.filter((m) => esAdminMarca(m.rol));
  if (!e) { history.replaceState(null, "", "#t=marcas"); return pintar(); }
  if (!ms.length) { history.replaceState(null, "", `#t=registrar&pedir=${encodeURIComponent(espId)}`); return vistaRegistrar(ruta()); }
  if (admins.length === 1) { history.replaceState(null, "", `#marca=${encodeURIComponent(admins[0].id)}&t=espacio&pedir=${encodeURIComponent(espId)}`); return vistaMarca(admins[0].id, "espacio", ruta()); }
  app.innerHTML = `<section class="tarjeta"><h1>Solicitar ${esc(e.clave)}</h1><p class="sub">${esc(PAQUETES[e.tipo].nombre)} · ${esc(e.zona)}</p>
    ${admins.length ? `<p>¿Para qué marca es el espacio?</p><ul class="personas">${admins.map((m) => `<li><div class="persona"><b>${esc(m.nombre)}</b><small>${esc(m.giro || "")}</small></div><a class="btn fino" href="#marca=${esc(encodeURIComponent(m.id))}&t=espacio&pedir=${esc(encodeURIComponent(espId))}">Elegir</a></li>`).join("")}</ul>`
      : `<p>Solo los administradores de una marca pueden solicitar un espacio. Pide a quien administra tu marca que lo solicite, o registra una marca propia.</p>`}
    <div class="fila"><a class="btn sec" href="#t=registrar&pedir=${esc(encodeURIComponent(espId))}">Registrar otra marca</a><a class="btn sec" href="#t=marcas">Mis marcas</a></div></section>`;
}

function vistaRegistrar(r) {
  const para = puedo("espacios") ? "una" : "mi";
  app.innerHTML = `<div class="vista"><a class="volver" href="#t=marcas">${puedo("espacios") ? "Catálogo de marcas" : "Mis marcas"}</a>
    <header class="vista-cab"><div><h1>Registrar ${para} marca</h1><p class="sub">${r.pedir ? "Primero tu marca; luego eliges tu espacio" : r.asignar ? `Para asignarle ${esc(espacio(r.asignar)?.clave || "el espacio")}` : "Los datos de la marca en el Summit"}</p></div></header>
    <div class="cuerpo" id="cuerpo"></div></div>`;
  formMarca(app.querySelector("#cuerpo"), null, {
    alGuardar: async (id) => {
      await refrescarYo();
      if (r.asignar && puedo("espacios")) {
        try { await api(`wellness/panel/espacios/${encodeURIComponent(r.asignar)}/asignar`, { marca: id }); aviso(`Marca registrada y ${espacio(r.asignar)?.clave || "el espacio"} asignado`); SEL_ESP = r.asignar; location.hash = "t=espacios"; }
        catch (x) { fallo(x); aviso(`La marca quedó registrada, pero no se pudo asignar: ${x.message}`, "malo"); location.hash = `marca=${encodeURIComponent(id)}`; }
        return;
      }
      aviso("Marca registrada");
      if (r.pedir) location.hash = `marca=${encodeURIComponent(id)}&t=espacio&pedir=${encodeURIComponent(r.pedir)}`;
      else location.hash = `marca=${encodeURIComponent(id)}&t=${puedo("espacios") ? "equipo" : "espacio"}`;
    },
  });
}

// formulario de la marca: nueva (m null) o editar. Al crear, el logo se sube después de tener id.
function formMarca(c, m, { editable = true, alGuardar } = {}) {
  const d = m?.data || {};
  let logo = d.logo || "", pendiente = null;   // pendiente: archivo elegido antes de que exista la marca
  const cats = CATEGORIAS.includes(m?.categoria) || !m?.categoria ? CATEGORIAS : [m.categoria, ...CATEGORIAS];
  const campo = (n, t, extra = "", v = d[n]) => `<label class="campo"><span>${t}</span><input name="${n}" value="${esc(v || "")}" ${extra}></label>`;
  c.innerHTML = `<form class="bloque forma marca-form" novalidate><h3>${m ? "Datos de la marca" : "Tu marca"}</h3>
    <div class="campos">
      ${campo("nombre", "Nombre de la marca *", 'maxlength="60" required', m?.nombre)}
      ${campo("giro", "Giro", 'maxlength="80" placeholder="ej. Tés e infusiones"', m?.giro)}
      <label class="campo"><span>Categoría</span><select name="categoria"><option value="">Elige una</option>${cats.map((k) => `<option${k === m?.categoria ? " selected" : ""}>${esc(k)}</option>`).join("")}</select></label>
      <label class="campo"><span>Color de la marca</span><span class="color"><input type="color" name="color" value="${esc(colorOk(d.color))}"><code>${esc(colorOk(d.color))}</code></span></label>
      <label class="campo ancho"><span>Descripción</span><textarea name="descripcion" maxlength="1500" rows="4" placeholder="Quiénes son, qué hacen y qué hace especial a la marca.">${esc(d.descripcion || "")}</textarea></label>
      <div class="campo ancho"><span>Logo</span><div class="fila logo-fila"><span class="logo-prev"></span><button type="button" class="btn sec fino" data-logo>Subir logo</button><button type="button" class="btn sec fino" data-sinlogo hidden>Quitar</button></div>
        <small>Cuadrado, 1080 × 1080 px. Mejor PNG con fondo transparente.</small>${barraProg()}</div>
      ${campo("web", "Sitio web", 'type="url" placeholder="https://tumarca.com"')}
      ${campo("instagram", "Instagram", 'placeholder="@tumarca"')}
      ${campo("correo", "Correo", 'type="email" placeholder="hola@tumarca.com"')}
      ${campo("whatsapp", "WhatsApp", 'type="tel" placeholder="+52 999 000 0000"')}
      ${campo("pais", "País", 'placeholder="México"')}
      ${campo("ciudad", "Ciudad")}
    </div>
    <p class="error" hidden></p>
    ${editable ? `<footer class="sec-pie"><span class="sec-estado"></span><button class="btn" type="submit">${m ? "Guardar" : "Registrar la marca"}</button></footer>` : `<p class="nota">Solo el equipo de la marca puede cambiar sus datos.</p>`}
  </form>`;
  const f = c.querySelector("form"), err = f.querySelector(".error"), prev = f.querySelector(".logo-prev"), sin = f.querySelector("[data-sinlogo]");
  const verLogo = () => { prev.innerHTML = medallon(f.nombre.value || "?", f.color.value, pendiente ? URL.createObjectURL(pendiente) : logo, "grande"); sin.hidden = !(logo || pendiente) || !editable; };
  verLogo();
  f.color.oninput = () => { f.color.nextElementSibling.textContent = f.color.value; verLogo(); };
  f.nombre.oninput = () => { if (!logo && !pendiente) verLogo(); };
  if (!editable) { f.querySelectorAll("input, select, textarea, button").forEach((x) => (x.disabled = true)); return; }
  sin.onclick = () => { logo = ""; pendiente = null; verLogo(); };
  f.querySelector("[data-logo]").onclick = async (ev) => {
    const b = ev.target; b.disabled = true;
    if (m) {
      const [url] = await subirArchivo("logo", { url: urlArchivoMarca(m.id), max: 1080, prog: f.querySelector(".progreso") });
      if (url) logo = url;
    } else {
      const [a] = await elegir("image/jpeg,image/png,image/webp");
      if (a) { try { pendiente = await prepararImagen(a, 1080); } catch (x) { aviso(x.message, "malo"); } }
    }
    b.disabled = false; verLogo();
  };
  f.onsubmit = async (e) => {
    e.preventDefault(); err.hidden = true;
    const v = (n) => String(f[n].value || "").trim();
    if (!v("nombre")) { err.textContent = "Escribe el nombre de la marca."; err.hidden = false; f.nombre.focus(); return; }
    const cuerpo = () => ({ nombre: v("nombre"), giro: v("giro"), categoria: v("categoria"),
      data: { descripcion: v("descripcion"), logo, web: v("web"), instagram: v("instagram"), correo: v("correo"), whatsapp: v("whatsapp"), pais: v("pais"), ciudad: v("ciudad"), color: f.color.value } });
    const b = f.querySelector("[type=submit]"), est = f.querySelector(".sec-estado"); b.disabled = true; est.textContent = "Guardando…";
    try {
      let id = m?.id;
      if (m) await api(`wellness/panel/marcas/${encodeURIComponent(id)}`, cuerpo());
      else {
        id = (await api("wellness/panel/marcas", cuerpo())).id;
        if (pendiente) {
          est.textContent = "Subiendo el logo…";
          try { logo = await subir(urlArchivoMarca(id), pendiente); await api(`wellness/panel/marcas/${encodeURIComponent(id)}`, cuerpo()); }
          catch (x) { aviso(`La marca quedó registrada, pero el logo no se subió: ${x.message}`, "malo"); }
        }
      }
      est.textContent = ""; if (alGuardar) alGuardar(id);
    } catch (x) { if (x.status === 401) return fallo(x); err.textContent = x.message; err.hidden = false; est.textContent = ""; b.disabled = false; }
  };
}

// ---------- la ficha de una marca: Datos, Equipo y Espacio ----------
let M = null;   // { marca, rol, miembros, solicitudes, espacio }
const espacioDeMarca = () => (typeof M.espacio === "string" ? M.espacio : M.espacio?.id || M.marca.espacio || null);
async function vistaMarca(id, t, r = {}) {
  const v = vuelta;
  app.innerHTML = cargando();
  try { M = await api(`wellness/panel/marcas/${encodeURIComponent(id)}`); }
  catch (x) { if (v === vuelta) { fallo(x, app); if (x.status !== 401) app.insertAdjacentHTML("beforeend", `<p class="centro"><a class="btn sec" href="#t=marcas">Regresar</a></p>`); } return; }
  if (v !== vuelta) return;
  anotarMarcas([M.marca]);
  const m = M.marca, d = m.data || {}, espId = espacioDeMarca();
  const tabs = [["datos", "Datos"], ["equipo", "Equipo"], ["espacio", "Espacio"]];
  if (!tabs.some(([k]) => k === t)) t = r.pedir ? "espacio" : "datos";
  app.innerHTML = `<div class="vista"><a class="volver" href="#t=marcas">${puedo("espacios") ? "Catálogo de marcas" : "Mis marcas"}</a>
    <header class="vista-cab esp-cab" style="--c:${colorOk(d.color)}">
      <div class="esp-id">${medallon(m.nombre, d.color, d.logo, "grande")}<div><h1>${esc(m.nombre)}</h1>
        <p class="sub">${esc([m.giro, m.categoria].filter(Boolean).join(" · ") || "Marca")}</p>
        <p class="insignias"><span class="rol">${esc(ROL[M.rol] || M.rol)}</span>${espId && espacio(espId) ? `<span class="estado pub">${esc(espacio(espId).clave)} · ${esc(PAQUETES[espacio(espId).tipo].corto)}</span>` : ""}</p></div></div>
      ${espId ? `<a class="btn fino" href="#espacio=${esc(encodeURIComponent(espId))}">Abrir su espacio</a>` : ""}
    </header>
    ${nav(tabs, t, (k) => `#marca=${encodeURIComponent(id)}&t=${k}`)}<div class="cuerpo" id="cuerpo"></div></div>`;
  const c = app.querySelector("#cuerpo");
  if (t === "datos") formMarca(c, m, { editable: !!M.rol, alGuardar: async () => { aviso("Datos guardados"); await refrescarYo(); vistaMarca(id, "datos"); } });
  else if (t === "equipo") equipoMarca(c);
  else espacioMarca(c, r);
}

function equipoMarca(c) {
  const id = M.marca.id, puede = esAdminMarca(M.rol), gente = M.miembros || [];
  const url = `wellness/panel/marcas/${encodeURIComponent(id)}/miembros`;
  const otra = async () => { try { M = { ...M, ...(await api(`wellness/panel/marcas/${encodeURIComponent(id)}`)) }; } catch (x) { return fallo(x, c); } if (c.isConnected) equipoMarca(c); };
  c.innerHTML = `<section class="bloque"><h3>Equipo de la marca</h3>
    <p class="nota">Las personas que agregues podrán editar el stand de la marca; los administradores además ven informes y contactos y manejan el equipo. Si no tienen cuenta, el acceso les llega al registrarse con ese correo.</p>
    <ul class="personas">${gente.map((p) => `<li data-email="${esc(p.email)}"><div class="persona"><b>${esc(p.name || p.email)}</b><small>${esc(p.email)}</small>
      ${p.cuenta === false ? `<small class="aviso-txt">Sin cuenta aún: tendrá acceso al registrarse con ese correo</small>` : ""}${p.por ? `<small class="tenue">Agregado por ${esc(p.por)} · ${esc(fechaCorta(p.at))}</small>` : ""}</div>
      ${puede ? `<select data-rol aria-label="Rol"><option value="admin"${p.rol === "admin" ? " selected" : ""}>Administrador</option><option value="editor"${p.rol === "editor" ? " selected" : ""}>Editor</option></select><button class="btn sec fino" data-quitar>Quitar</button>` : `<span class="rol">${esc(ROL[p.rol] || p.rol)}</span>`}
    </li>`).join("") || `<li>${vacio("Todavía no hay nadie en el equipo.")}</li>`}</ul></section>
    ${puede ? `<section class="bloque"><h3>Agregar al equipo</h3><form class="forma en-linea">
      <label class="campo"><span>Correo</span><input name="email" type="email" required placeholder="correo@ejemplo.com"></label>
      <label class="campo"><span>Rol</span><select name="rol"><option value="editor">Editor</option><option value="admin">Administrador</option></select></label>
      <button class="btn" type="submit">Agregar</button></form><p class="error" hidden></p></section>` : `<p class="nota claro">Solo los administradores de la marca pueden cambiar el equipo.</p>`}`;
  if (!puede) return;
  c.querySelectorAll("[data-rol]").forEach((s) => (s.onchange = async () => {
    try { await api(url, { email: s.closest("li").dataset.email, rol: s.value }); aviso("Rol cambiado"); }
    catch (x) { fallo(x); aviso(x.message, "malo"); otra(); }
  }));
  c.querySelectorAll("[data-quitar]").forEach((b) => (b.onclick = async () => {
    const email = b.closest("li").dataset.email;
    if (!confirm(`¿Quitar a ${email} de la marca? Ya no podrá editar su stand.`)) return;
    b.disabled = true;
    try { await api(url, { email }, "DELETE"); aviso("Quitado de la marca"); if (email === YO.yo?.email) refrescarYo(); otra(); }
    catch (x) { fallo(x); aviso(x.message, "malo"); b.disabled = false; }
  }));
  const f = c.querySelector("form.en-linea"), err = c.querySelector(".bloque:last-child .error");
  f.onsubmit = async (e) => {
    e.preventDefault(); err.hidden = true;
    const email = f.email.value.trim(); if (!email) return;
    try { await api(url, { email, rol: f.rol.value }); aviso("Agregado a la marca"); otra(); }
    catch (x) { if (x.status === 401) return fallo(x); err.textContent = x.message; err.hidden = false; }
  };
}

function espacioMarca(c, r = {}) {
  const m = M.marca, espId = espacioDeMarca(), admin = esAdminMarca(M.rol);
  if (espId && espacio(espId)) {
    const e = espacio(espId), P = PAQUETES[e.tipo];
    c.innerHTML = `<section class="bloque ficha-marca" style="--c:${P.color}"><h3>Su espacio en la isla</h3>
      <p class="ficha-clave"><b>${esc(e.clave)}</b><span>${esc(e.zona)}</span></p>
      <p class="insignias"><span class="paq">${esc(P.nombre)}</span></p>
      <div class="fila"><a class="btn" href="#espacio=${esc(encodeURIComponent(espId))}">Abrir el espacio</a><a class="btn sec" href="../isla/#marca=${esc(encodeURIComponent(espId))}" target="_blank" rel="noopener">Ver en la isla</a></div>
      <details class="incluye"><summary>Qué incluye</summary>${incluyeHtml(e.tipo)}</details></section>`;
    return;
  }
  const sols = [...(M.solicitudes || [])].sort((a, b) => (aFecha(b.at) || 0) - (aFecha(a.at) || 0));
  const pend = sols.find((s) => s.estado === "pendiente");
  if (r.pedir && admin && !pend) {
    const pre = r.pedir !== "1" ? r.pedir : null;
    history.replaceState(null, "", `#marca=${encodeURIComponent(m.id)}&t=espacio`);
    return flujoSolicitar(c, m, { espacio: pre });
  }
  c.innerHTML = `${r.pedir && pend ? `<p class="cinta">Ya tienes una solicitud pendiente. Puedes cancelarla para pedir otro espacio.</p>` : ""}
    ${sols.length ? bloque("Solicitudes", `<div class="sols">${sols.map((s) => tarjetaSol({ ...s, marca_nombre: s.marca_nombre || m.nombre }, { cancelar: admin })).join("")}</div>`) : ""}
    ${pend ? "" : `<section class="bloque centro"><h3>Sin espacio todavía</h3>
      <p>Elige el tipo de espacio y el lugar en el croquis. Los organizadores revisan tu solicitud y te contactan con la propuesta.</p>
      ${admin ? `<p><button class="btn" data-pedir>Solicitar un espacio</button></p>` : `<p class="nota">Solo los administradores de la marca pueden solicitar un espacio.</p>`}</section>`}`;
  const b = c.querySelector("[data-pedir]"); if (b) b.onclick = () => flujoSolicitar(c, m, {});
  c.querySelectorAll("[data-cancelar-sol]").forEach((x) => (x.onclick = async () => {
    if (!confirm("¿Cancelar tu solicitud de espacio?")) return;
    x.disabled = true;
    try {
      await api(`wellness/panel/solicitudes/${encodeURIComponent(x.closest(".sol").dataset.id)}/cancelar`, {});
      aviso("Solicitud cancelada"); await refrescarYo(); vistaMarca(m.id, "espacio");
    } catch (e) { fallo(e); aviso(e.message, "malo"); x.disabled = false; }
  }));
}

// ---------- Solicitar un espacio: paquete, lugar en el croquis y mensaje ----------
const TERMINOS = "Acepto que los organizadores del Wellness Business Summit revisen mi solicitud y me contacten con la propuesta. Si la aceptamos, ellos me asignan el espacio; el costo y las condiciones se acuerdan directamente con ellos.";
async function flujoSolicitar(c, m, pre = {}) {
  c.innerHTML = cargando();
  let ocupados = conPropios({});
  try { ocupados = conPropios((await api("wellness/espacios")).ocupados); } catch {}
  if (!c.isConnected) return;
  const st = { paso: 1, paquete: null, espacio: null, mensaje: "", acepto: false };
  const e0 = pre.espacio && espacio(pre.espacio);
  if (e0) {
    st.paquete = e0.tipo; st.paso = 2;
    if (ocupados[e0.id]) aviso(`${e0.clave} ya está ocupado; elige otro de ${PAQUETES[e0.tipo].nombre}.`, "malo"); else st.espacio = e0.id;
  }
  const libres = (k) => ESPACIOS.filter((e) => e.tipo === k && !ocupados[e.id]).length;
  const pasos = () => `<ol class="pasos">${["Tipo de espacio", "Lugar", "Enviar"].map((t, i) => `<li class="${st.paso === i + 1 ? "activo" : st.paso > i + 1 ? "hecho" : ""}"><i>${i + 1}</i>${t}</li>`).join("")}</ol>`;
  function pintarPaso() {
    if (st.paso === 1) {
      c.innerHTML = `<section class="bloque"><h3>Solicitar un espacio para ${esc(m.nombre)}</h3>${pasos()}
        <p class="nota">Elige el tipo de espacio. Los organizadores te contactan con la propuesta y las condiciones.</p>
        <div class="paquetes">${ORDEN_PAQUETES.map((k) => { const P = PAQUETES[k], l = libres(k); return `<article class="paquete${st.paquete === k ? " sel" : ""}" style="--c:${P.color}">
          <h4>${esc(P.nombre)}</h4><p class="lema">${esc(P.lema)}</p><p>${esc(P.resumen)}</p>
          ${incluyeHtml(k)}
          <p class="nota">${l ? `${l} ${l === 1 ? "espacio libre" : "espacios libres"}` : "Sin espacios libres por ahora"}</p>
          <button type="button" class="btn" data-paq="${k}">Elegir ${esc(P.corto)}</button></article>`; }).join("")}</div>
        <div class="fila"><button type="button" class="btn sec" data-salir>Cancelar</button></div></section>`;
      c.querySelectorAll("[data-paq]").forEach((b) => (b.onclick = () => {
        if (st.paquete !== b.dataset.paq) st.espacio = null;
        st.paquete = b.dataset.paq; st.paso = 2; pintarPaso();
      }));
    } else if (st.paso === 2) {
      const P = PAQUETES[st.paquete];
      c.innerHTML = `<section class="bloque"><h3>${esc(P.nombre)}</h3>${pasos()}
        <p class="nota">Toca un espacio libre en el croquis. Los grises ya están ocupados.</p>
        <div class="cq-vista"><div class="cq-caja"></div><aside class="cq-lado"><div class="elegido"></div>
          <button type="button" class="btn sec ancho" data-recomendar>Que los organizadores me recomienden uno</button></aside></div>
        <div class="fila"><button type="button" class="btn sec" data-atras>Atrás</button><button type="button" class="btn" data-seguir>Continuar</button></div></section>`;
      const elegido = c.querySelector(".elegido"), seguir = c.querySelector("[data-seguir]");
      const marcar = () => {
        const e = st.espacio && espacio(st.espacio);
        elegido.innerHTML = e ? `<p class="ficha-clave"><b>${esc(e.clave)}</b><span>${esc(e.zona)}</span></p><p class="insignias"><span class="paq" style="--c:${P.color}">${esc(P.nombre)}</span><span class="estado pub">Libre</span></p>`
          : `<p class="tenue">Aún no eliges un espacio.</p>`;
        seguir.disabled = !e;
      };
      const dibujar = montarCroquis(c.querySelector(".cq-caja"), {
        filtro: st.paquete, sel: st.espacio, estado: (e) => (ocupados[e.id] ? "ocupado" : "libre"), nombre: (e) => (ocupados[e.id] && ocupados[e.id] !== "Ocupado" ? ocupados[e.id] : ""),
      }, (id) => {
        const e = espacio(id);
        if (e.tipo !== st.paquete) return aviso(`${e.clave} es ${PAQUETES[e.tipo].nombre}. Para elegirlo, regresa y cambia el tipo de espacio.`, "malo");
        if (ocupados[id]) return aviso(`${e.clave} ya está ocupado.`, "malo");
        st.espacio = id; dibujar(id); marcar();
      });
      marcar();
      c.querySelector("[data-atras]").onclick = () => { st.paso = 1; pintarPaso(); };
      c.querySelector("[data-recomendar]").onclick = () => { st.espacio = null; st.paso = 3; pintarPaso(); };
      seguir.onclick = () => { st.paso = 3; pintarPaso(); };
    } else {
      const P = PAQUETES[st.paquete], e = st.espacio && espacio(st.espacio);
      c.innerHTML = `<section class="bloque"><h3>Enviar la solicitud</h3>${pasos()}
        <div class="resumen-sol" style="--c:${P.color}"><p><span class="paq">${esc(P.nombre)}</span></p>
          <p>${e ? `Espacio <b>${esc(e.clave)}</b> · ${esc(e.zona)}` : "Que los organizadores te recomienden uno"}</p><p class="nota">Para ${esc(m.nombre)}</p></div>
        <form class="forma">
          <label class="campo"><span>Mensaje para los organizadores (opcional)</span><textarea name="mensaje" rows="4" maxlength="1000" placeholder="Qué te gustaría presentar, fechas, dudas.">${esc(st.mensaje)}</textarea></label>
          <label class="acepto"><input type="checkbox" name="terminos" ${st.acepto ? "checked" : ""}><span>${esc(TERMINOS)}</span></label>
          <p class="error" hidden></p>
          <div class="fila"><button type="button" class="btn sec" data-atras>Atrás</button><button class="btn" type="submit">Enviar solicitud</button></div>
        </form></section>`;
      const f = c.querySelector("form"), err = f.querySelector(".error");
      f.mensaje.oninput = () => (st.mensaje = f.mensaje.value);
      f.terminos.onchange = () => (st.acepto = f.terminos.checked);
      c.querySelector("[data-atras]").onclick = () => { st.paso = 2; pintarPaso(); };
      f.onsubmit = async (ev) => {
        ev.preventDefault(); err.hidden = true;
        if (!f.terminos.checked) { err.textContent = "Para enviar la solicitud acepta que los organizadores la revisen y te contacten."; err.hidden = false; return; }
        const b = f.querySelector("[type=submit]"); b.disabled = true;
        try {
          await api("wellness/panel/solicitudes", { marca: m.id, paquete: st.paquete, ...(st.espacio ? { espacio: st.espacio } : {}), mensaje: f.mensaje.value.trim(), terminos: true });
          c.innerHTML = `<section class="bloque centro listo"><h3>Solicitud enviada</h3><p>Recibimos tu solicitud. Te avisamos en tu buzón de la isla y por correo.</p>
            <p><a class="btn" href="#marca=${esc(encodeURIComponent(m.id))}&t=espacio" data-ver>Ver mi solicitud</a></p></section>`;
          c.querySelector("[data-ver]").onclick = (x) => { x.preventDefault(); vistaMarca(m.id, "espacio"); };
          refrescarYo();
        } catch (x) { if (x.status === 401) return fallo(x); err.textContent = x.message; err.hidden = false; b.disabled = false; }
      };
    }
    c.querySelector("[data-salir]")?.addEventListener("click", () => vistaMarca(m.id, "espacio"));
    c.scrollIntoView?.({ block: "start", behavior: "smooth" });
  }
  pintarPaso();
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
