// Bienvenida del Wellness Business Summit (11 dic 2026, César: "necesitamos una página de bienvenida antes de entrar al mundo, en
// donde especifiques que eres usuario visitante o marca... deberías de estar registrado, sobre todo para poder dar los datos").
// Pasos: 1) ¿cómo entras? visitante o marca expositora; 2) tu cuenta de Vórtice VR (la misma de vorticevr.mx: entrar o crear,
// con código al correo); 3) tu tarjeta, una sola vez (lo que se puede compartir con las marcas); 4) si eres marca, tu espacio.
// La tarjeta se guarda con tu cuenta (/api/wellness/buzon/tarjeta) y una copia en el navegador (wcb-tarjeta).
// El mundo se sigue cargando detrás; al terminar, la pantalla se va y sigue la de carga o el selector de personaje.
import { api, sesion, SES } from "./buzon.js";
import { campoPass } from "./ojo.js";

const LLAVE = "wcb-bienvenida";   // { email, rol }: esta cuenta ya pasó la bienvenida en este navegador
export const PERFILES = ["Visitante", "Founder o emprendedor", "Inversionista", "Marca wellness", "Hospitality", "Longevidad y biohacking", "Belleza", "Medios", "Otro"];
// 13 dic 2026 (César): una cuenta por persona; ya no se elige visitante o marca al entrar, la tarjeta pregunta esto
export const INTERESES = [["visitar", "No, vengo a recorrer", "Pláticas, música, marcas y encuentros."], ["marca", "Sí, tengo o represento una marca", "Entra a tu stand o registra tu marca."], ["exponer", "Me interesa exponer", "Conoce los espacios y lo que incluye cada uno."]];
const PAISES = ["México", "Estados Unidos", "Canadá", "España", "Colombia", "Argentina", "Chile", "Perú", "Guatemala", "Costa Rica", "Brasil", "Otro"];
const SELLO = new URL("../modelos/locales/texturas/wbs-sello.png", import.meta.url).href;
const RAIZ = new URL("../../", import.meta.url).href, WBS = new URL("../", import.meta.url).href;   // enlaces que sirven igual desde /wbs/isla/ y /wbs/web/

const escH = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const leerLocal = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };

// ---------- la tarjeta: el mismo formulario aquí y en «Mis datos» ----------
export function camposTarjeta(t, cuenta) {
  const v = (k, d = "") => escH(t?.[k] ?? d);
  return `<div class="tj-campos">
    <label><span>Nombre</span><input name="nombre" autocomplete="name" placeholder="Ana López" value="${v("nombre", cuenta?.name)}" required></label>
    <label><span>Correo</span><input name="correo" type="email" autocomplete="email" placeholder="ana@correo.com" value="${v("correo", cuenta?.email)}"></label>
    <label><span>WhatsApp <small>opcional</small></span><input name="whatsapp" type="tel" autocomplete="tel" placeholder="+52 55 1234 5678" value="${v("whatsapp")}"></label>
    <label><span>País</span><input name="pais" list="tj-paises" autocomplete="country-name" placeholder="México" value="${v("pais")}"></label>
    <label><span>Empresa <small>opcional</small></span><input name="empresa" autocomplete="organization" value="${v("empresa")}"></label>
    <label><span>Cargo <small>opcional</small></span><input name="cargo" autocomplete="organization-title" value="${v("cargo")}"></label>
    <fieldset class="tj-interes ancho"><legend>¿Tienes o representas una marca?</legend>
      ${INTERESES.map(([k, tt, dd]) => `<label><input type="radio" name="interes" value="${k}"${(t?.interes || "visitar") === k ? " checked" : ""}><span><b>${tt}</b><small>${dd}</small></span></label>`).join("")}
    </fieldset>
    <label class="ancho"><span>Me describe mejor</span><select name="perfil">${PERFILES.map((p) => `<option${(t?.perfil || "Visitante") === p ? " selected" : ""}>${p}</option>`).join("")}</select></label>
    <datalist id="tj-paises">${PAISES.map((p) => `<option value="${p}">`).join("")}</datalist>
    <label class="check ancho"><input type="checkbox" name="permiso"${!t || t.permiso ? " checked" : ""}><span>Acepto que las marcas cuyos locales visite o cuyo contacto abra en el Wellness Business Summit reciban mi tarjeta, según el <a href="${RAIZ}privacidad/" target="_blank" rel="noopener">aviso de privacidad</a>. Lo puedo quitar cuando quiera en Mis datos.</span></label>
  </div>`;
}
export function leerTarjeta(form) {
  const d = Object.fromEntries(new FormData(form)), s = (k) => String(d[k] || "").trim();
  const t = { nombre: s("nombre"), correo: s("correo"), whatsapp: s("whatsapp"), pais: s("pais"), empresa: s("empresa"), cargo: s("cargo"), perfil: s("perfil") || "Visitante", permiso: !!d.permiso, interes: ["marca", "exponer"].includes(d.interes) ? d.interes : "visitar" };
  if (!t.nombre) return { error: "Escribe tu nombre." };
  if (!t.correo && !t.whatsapp) return { error: "Deja al menos tu correo o tu WhatsApp." };
  if (t.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t.correo)) return { error: "Revisa tu correo." };
  if (t.whatsapp && t.whatsapp.replace(/\D/g, "").length < 10) return { error: "Revisa tu WhatsApp (10 dígitos o más)." };
  return { t };
}
// guarda con la cuenta (si hay sesión) y en el navegador
export async function guardarTarjeta(t, rol) {
  const local = { ...t, rol: rol || (t.interes && t.interes !== "visitar" ? "marca" : t.rol) || "visitante", fecha: new Date().toISOString() };
  if (sesion()) await api("wellness/buzon/tarjeta", { ...local });
  localStorage.setItem("wcb-tarjeta", JSON.stringify(local));
  return local;
}

// cerrable (la web, 15 dic 2026): sale una × para volver a la página; iniciar(motivo) cambia la frase de arriba
export function crearRecepcion({ metricas, MARCAS = [], dev = false, cerrable = false }) {
  const capa = document.createElement("div"); capa.id = "bienvenida"; capa.className = "bv"; capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true");
  let rol = null, listo, cuenta = null, motivo = "", abierta = false;
  let hecho = new Promise((r) => (listo = r));
  const pintar = (html) => { capa.innerHTML = `${cerrable ? `<button class="bv-cerrar" type="button" aria-label="Volver a la página">✕</button>` : ""}<div class="bv-caja">${html}</div>`; const x = capa.querySelector(".bv-cerrar"); if (x) x.onclick = cancelar; capa.scrollTop = 0; const f = capa.querySelector("input:not([type=checkbox]), button.bv-op"); if (f && matchMedia("(pointer: fine)").matches) f.focus(); };
  const cab = (sub) => `<header class="bv-cab"><img src="${SELLO}" alt="" width="96" height="96"><b>Wellness Business Summit</b><small>Powered by Vórtice VR</small>${sub ? `<p>${sub}</p>` : ""}</header>`;
  const pasos = (n) => `<ol class="bv-pasos" aria-label="Paso ${n} de 3">${[1, 2, 3].map((k) => `<li class="${k <= n ? "on" : ""}"></li>`).join("")}</ol>`;
  const atras = (fn) => { const b = capa.querySelector("[data-atras]"); if (b) b.onclick = fn; };

  // 1) ¿cómo entras?
  function inicio() {
    pintar(`${cab(motivo || "Un encuentro de bienestar, negocios y experiencias.")}
      <div class="bv-ops">
        <button class="bv-op" data-m="crear"><b>Crear mi cuenta</b><span>Es gratis y la usas en todos los mundos de Vórtice VR.</span></button>
        <button class="bv-op" data-m="entrar"><b>Ya tengo cuenta</b><span>Entra con tu correo de Vórtice VR.</span></button>
      </div>
      <p class="bv-nota">Una cuenta por persona: con ella recorres el Summit y, si tienes una marca, la registras y la administras con tu equipo.</p>`);
    capa.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { metricas?.clic("bienvenida_" + b.dataset.m); cuentaPaso(b.dataset.m); }));
  }

  // 2) la cuenta de Vórtice VR
  function cuentaPaso(modo = "crear", correo = "") {
    pintar(`${cab()}${pasos(1)}<h2>${modo === "crear" ? "Crea tu cuenta de Vórtice VR" : "Entra con tu cuenta de Vórtice VR"}</h2>
      <nav class="bv-tabs"><button data-m="crear" class="${modo === "crear" ? "on" : ""}">Crear cuenta</button><button data-m="entrar" class="${modo === "entrar" ? "on" : ""}">Ya tengo cuenta</button></nav>
      <form class="bv-form" novalidate>
        ${modo === "crear" ? `<label>Tu nombre<input name="name" autocomplete="name" required></label>
        <label>Nombre de usuario<input name="handle" autocomplete="username" placeholder="ej. ana_luz" pattern="[a-z0-9_-]{3,24}" required><small>De 3 a 24 letras o números, sin espacios ni acentos.</small></label>` : ""}
        <label>Correo<input name="email" type="email" autocomplete="email" value="${escH(correo)}" required></label>
        <label>Contraseña${campoPass(`name="password" autocomplete="${modo === "crear" ? "new-password" : "current-password"}" minlength="8" required`)}${modo === "crear" ? "<small>8 caracteres o más.</small>" : ""}</label>
        <p class="bv-error" role="alert" hidden></p>
        <button class="bv-btn" type="submit">${modo === "crear" ? "Crear mi cuenta" : "Entrar"}</button>
        ${modo === "entrar" ? `<a class="bv-link" href="${RAIZ}cuenta/" target="_blank" rel="noopener">Olvidé mi contraseña</a>` : `<p class="bv-nota">Te mandaremos un código a tu correo para confirmarla. Al crearla aceptas los <a href="${RAIZ}terminos/" target="_blank" rel="noopener">términos</a> y el <a href="${RAIZ}privacidad/" target="_blank" rel="noopener">aviso de privacidad</a>.</p>`}
      </form><button class="bv-atras" data-atras>Regresar</button>`);
    capa.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => cuentaPaso(b.dataset.m, capa.querySelector("[name=email]").value)));
    atras(inicio);
    const f = capa.querySelector("form"), err = capa.querySelector(".bv-error");
    f.onsubmit = async (e) => {
      e.preventDefault(); err.hidden = true;
      const d = Object.fromEntries(new FormData(f)); if (d.handle) d.handle = d.handle.trim().toLowerCase();
      const b = f.querySelector("[type=submit]"); b.disabled = true;
      try {
        const r = await api(modo === "crear" ? "register" : "login", d);
        if (r.token) { localStorage.setItem(SES, JSON.stringify(r)); metricas?.clic("bienvenida_entrar"); tarjeta(); }
        else codigo(d.email, r.dev_code);
      } catch (x) { err.textContent = x.message; err.hidden = false; b.disabled = false; }
    };
  }
  function codigo(email, dev) {
    pintar(`${cab()}${pasos(1)}<h2>Confirma tu correo</h2><p class="bv-texto">Te mandamos un código de 6 números a <b>${escH(email)}</b>.</p>
      <form class="bv-form"><label>Código<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" value="${escH(dev || "")}" required></label>
      <p class="bv-error" role="alert" hidden></p><button class="bv-btn" type="submit">Confirmar</button></form><button class="bv-atras" data-atras>Regresar</button>`);
    atras(() => cuentaPaso("entrar", email));
    const f = capa.querySelector("form"), err = capa.querySelector(".bv-error");
    f.onsubmit = async (e) => {
      e.preventDefault(); err.hidden = true;
      try { const r = await api("verify", { email, code: f.code.value.trim() }); localStorage.setItem(SES, JSON.stringify(r)); metricas?.clic("bienvenida_cuenta"); tarjeta(); }
      catch (x) { err.textContent = x.message; err.hidden = false; }
    };
  }

  // 3) la tarjeta: lo que se puede compartir
  async function tarjeta() {
    pintar(`${cab()}${pasos(2)}<p class="bv-texto">Cargando tus datos…</p>`);
    let t = null;
    try { const r = await api("wellness/buzon/tarjeta"); cuenta = r.cuenta; t = r.tarjeta; }
    catch (x) { if (x.status === 401) return cuentaPaso("entrar"); t = leerLocal("wcb-tarjeta"); cuenta = sesion()?.user || null; }
    if (!t) t = leerLocal("wcb-tarjeta");
    const quien = sesion()?.user;
    pintar(`${cab()}${pasos(2)}<h2>Tu tarjeta</h2>
      <p class="bv-texto">La llenas una sola vez. Es lo que reciben las marcas que te interesen para contactarte después.</p>
      <form class="bv-form tj">${camposTarjeta(t, cuenta)}<p class="bv-error" role="alert" hidden></p>
        <button class="bv-btn" type="submit">Guardar y seguir</button></form>
      ${quien ? `<p class="bv-quien">Entraste como <b>${escH(quien.name || quien.handle || quien.email)}</b> · <button data-otra>Usar otra cuenta</button></p>` : ""}
      <button class="bv-atras" data-atras>Regresar</button>`);
    atras(sesion() ? null : inicio); if (sesion()) capa.querySelector("[data-atras]")?.remove();
    const otra = capa.querySelector("[data-otra]"); if (otra) otra.onclick = () => { localStorage.removeItem(SES); localStorage.removeItem(LLAVE); cuentaPaso("entrar"); };
    const f = capa.querySelector("form"), err = capa.querySelector(".bv-error");
    f.onsubmit = async (e) => {
      e.preventDefault(); err.hidden = true;
      const r = leerTarjeta(f); if (r.error) { err.textContent = r.error; err.hidden = false; return; }
      const b = f.querySelector("[type=submit]"); b.disabled = true;
      rol = r.t.interes === "visitar" ? "visitante" : "marca";
      try { await guardarTarjeta(r.t, rol); metricas?.clic("tarjeta_registro"); metricas?.clic("interes_" + r.t.interes); rol === "marca" ? marca(r.t.interes) : terminar(); }
      catch (x) { err.textContent = x.message; err.hidden = false; b.disabled = false; }
    };
  }

  // 4) tiene una marca o le interesa exponer: su stand, registrar la marca y solicitar un espacio (en el panel), o conocer los espacios
  async function marca(interes = "marca") {
    pintar(`${cab()}${pasos(3)}<p class="bv-texto">Buscando tus marcas…</p>`);
    let mias = [], admin = false;
    try { const q = await api("wellness/panel/yo"); admin = !!q.summit; mias = (q.espacios || []).map((e) => MARCAS.find((m) => m.id === e.id)).filter(Boolean); } catch {}
    const ops = (b) => `<div class="bv-ops">${b}</div>`;
    pintar(`${cab()}${pasos(3)}<h2>${mias.length ? "Tu stand en el Summit" : interes === "exponer" ? "Expón tu marca en el Summit" : "Tu marca en el Summit"}</h2>
      ${mias.length ? ops(mias.map((m) => `<button class="bv-op" data-ir="${escH(m.id)}" style="--c:${escH(m.color)}"><b>${escH(m.nombre)}</b><span>Entrar directo a la puerta de tu stand.</span></button>`).join(""))
        : `<p class="bv-texto">${admin ? "Entras como organizador del Summit." : "Registra tu marca desde tu cuenta, comparte el acceso con tu equipo y solicita el espacio que te interese. Los organizadores revisan tu solicitud y te asignan tu stand."}</p>`}
      ${ops(`<button class="bv-op" data-aurora><b>Conocer los espacios con Aurora</b><span>Te acompaña a verlos en la isla y te cuenta todo lo que incluye cada uno.</span></button>
        <a class="bv-op" href="${WBS}exponer/" target="_blank" rel="noopener"><b>Ver los espacios y lo que incluyen</b><span>El croquis de la isla, por categoría, con los que están libres.</span></a>
        <a class="bv-op" href="${WBS}panel/${mias.length ? "" : "#t=marcas"}" target="_blank" rel="noopener"><b>${mias.length ? "Administrar mi stand" : "Registrar mi marca y solicitar un espacio"}</b><span>${mias.length ? "Tu contenido, tu equipo, tus contactos e informes." : "Desde el panel del Summit, con tu misma cuenta."}</span></a>`)}
      <button class="bv-btn sec" data-recorrer>Entrar a recorrer</button><button class="bv-atras" data-atras>Regresar</button>`);
    atras(tarjeta);
    capa.querySelectorAll("[data-ir]").forEach((b) => (b.onclick = () => terminar({ ir: b.dataset.ir })));
    capa.querySelector("[data-aurora]").onclick = () => { metricas?.clic("bienvenida_aurora"); terminar({ aurora: "exponer" }); };
    capa.querySelectorAll("a.bv-op").forEach((a) => (a.onclick = () => metricas?.clic("bienvenida_" + (a.href.includes("exponer") ? "espacios" : "panel"))));
    capa.querySelector("[data-recorrer]").onclick = () => terminar();
  }

  function terminar(extra = {}) {
    const s = sesion(); localStorage.setItem(LLAVE, JSON.stringify({ email: s?.user?.email || null, rol }));
    capa.classList.add("fuera"); setTimeout(() => capa.remove(), 600); abierta = false;
    listo({ rol, ...extra });
  }
  function cancelar() {
    metricas?.clic("bienvenida_cerrar");
    capa.classList.add("fuera"); setTimeout(() => capa.remove(), 600); abierta = false;
    const l = listo; hecho = new Promise((r) => (listo = r)); l({ cancelado: true });
  }

  // ¿ya pasó esta cuenta la bienvenida en este navegador? Entonces directo (la tarjeta se revisa con el servidor en segundo plano)
  function iniciar(porQue = "") {
    if (abierta) return hecho;
    motivo = porQue;
    const s = sesion(), b = leerLocal(LLAVE), t = leerLocal("wcb-tarjeta");
    if (dev || (s && b && b.email && b.email === s.user?.email && t)) { rol = b?.rol || "visitante"; listo({ rol, yaEstaba: true }); return hecho; }
    capa.classList.remove("fuera"); document.body.appendChild(capa); abierta = true;
    if (s) { rol = b?.rol || null; tarjeta(); } else inicio();
    return hecho;
  }
  const listoYa = () => { const s = sesion(), b = leerLocal(LLAVE), t = leerLocal("wcb-tarjeta"); return dev || !!(s && b && b.email && b.email === s.user?.email && t); };
  return { iniciar, get hecho() { return hecho; }, rol: () => rol, listoYa };
}
