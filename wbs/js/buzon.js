import { campoPass } from "./ojo.js";
// Buzón del Wellness Business Summit (11 dic 2026, César; plan en docs/plan-social.md; servidor en vorticevr-web/_wellness/buzon.js).
// Escribes a una marca o a los organizadores y te contestan aquí mismo. Los mensajes no se borran ni se editan; se pueden
// reportar y se puede bloquear. Para escribir hace falta la cuenta de Vórtice VR (la misma sesión que vorticevr.mx: vvr-sesion).
// Si eres dueña de una marca o de la organización, arriba sale una pestaña por cada buzón que contestas.

const API = new URL("../../api/", import.meta.url).href;
const RAIZ = new URL("../../", import.meta.url).href;
export const SES = "vvr-sesion";
export const sesion = () => { try { const s = JSON.parse(localStorage.getItem(SES) || "null"); return s && s.token ? s : null; } catch { return null; } };
export async function api(path, json, method) {
  const s = sesion(), r = await fetch(API + path, { method: method || (json ? "POST" : "GET"), headers: { ...(s ? { Authorization: "Bearer " + s.token } : {}), ...(json ? { "Content-Type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined });
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && s && !/^(login|verify|register)$/.test(path)) localStorage.removeItem(SES);
  if (!r.ok) { const e = new Error(j.error || (r.status === 404 && !j.error ? "El buzón no está disponible aquí." : "Algo salió mal. Intenta de nuevo.")); e.status = r.status; e.data = j; throw e; }
  return j;
}
const ICONO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6.5h17v11h-17z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m3.8 7 8.2 6.3L20.2 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

export function crearBuzon({ modal, MARCAS, medallon, esc, metricas, aviso, tarjeta, alNuevo }) {
  const marca = (id) => MARCAS.find((m) => m.id === id);
  const nombreBuzon = (id) => (id === "summit" ? "Wellness Business Summit" : marca(id)?.nombre || id);
  const sello = (id, clase = "") => (id === "summit" ? `<span class="medallon bz-sello ${clase}">W</span>` : marca(id) ? medallon(marca(id), clase) : `<span class="medallon ${clase}">?</span>`);
  const inicial = (n) => `<span class="medallon bz-persona">${esc((n || "?").trim().charAt(0).toUpperCase())}</span>`;
  const fecha = (t) => { const d = new Date(t), hoy = new Date(); return d.toDateString() === hoy.toDateString() ? d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString("es-MX", { day: "numeric", month: "short" }); };
  let yo = null, como = "yo", sondeo = 0, nuevos = { total: 0, yo: 0, buzones: {} };
  const btn = document.getElementById("buzon");
  if (btn) { btn.innerHTML = `${ICONO}<small>Buzón</small><b class="bz-num" hidden></b>`; btn.onclick = () => abrir(); }

  // el número dorado del botón (cada 60 s si hay sesión)
  async function revisar() {
    if (!sesion()) { pintarNum(0); return; }
    try {
      const antes = nuevos.total; nuevos = await api("wellness/buzon/nuevos"); pintarNum(nuevos.total);
      if (primera) primera = false; else if (nuevos.total > antes && alNuevo && !abierto()) alNuevo(nuevos.total);
    } catch {}
  }
  function pintarNum(n) { const b = btn && btn.querySelector(".bz-num"); if (b) { b.hidden = !n; b.textContent = n > 9 ? "9+" : n; } }
  let primera = true;   // al entrar solo se pone el número; el aviso de arriba sale cuando llega algo nuevo
  const abierto = () => !!document.querySelector("#modal:not([hidden]) .bz");
  setInterval(revisar, 30000); revisar();
  const vivo = (caja) => caja.isConnected && !document.getElementById("modal").hidden;
  const cab = (titulo, sub) => `<header class="bz-cab"><small>Wellness Business Summit</small><h2>${titulo}</h2>${sub ? `<p>${sub}</p>` : ""}</header>`;

  // ---------- entrar o crear cuenta (sin salir de la isla) ----------
  function entrar(despues, modo = "entrar", correo = "") {
    const t = tarjeta && tarjeta();
    const caja = modal(`<div class="bz">${cab("Buzón", "Para escribir a las marcas y a los organizadores usa tu cuenta de Vórtice VR. Así cada mensaje tiene responsable y bloquear sí sirve.")}
      <nav class="bz-tabs"><button data-m="entrar" class="${modo === "entrar" ? "activo" : ""}">Entrar</button><button data-m="crear" class="${modo === "crear" ? "activo" : ""}">Crear cuenta</button></nav>
      <form class="bz-form" novalidate>
        ${modo === "crear" ? `<label>Tu nombre<input name="name" autocomplete="name" value="${esc(t?.nombre || "")}" required></label>
        <label>Nombre de usuario<input name="handle" autocomplete="username" placeholder="ej. ana_luz" pattern="[a-z0-9_-]{3,24}" required><small>De 3 a 24 letras o números, sin espacios ni acentos.</small></label>` : ""}
        <label>Correo<input name="email" type="email" autocomplete="email" value="${esc(correo || (t?.correo || ""))}" required></label>
        <label>Contraseña${campoPass(`name="password" autocomplete="${modo === "crear" ? "new-password" : "current-password"}" minlength="8" required`)}</label>
        <p class="bz-error" hidden></p>
        <button class="btn" type="submit">${modo === "crear" ? "Crear mi cuenta" : "Entrar"}</button>
        ${modo === "entrar" ? `<a class="bz-link" href="${RAIZ}cuenta/" target="_blank" rel="noopener">Olvidé mi contraseña</a>` : `<p class="bz-nota">Te mandaremos un código a tu correo para confirmarlo.</p>`}
      </form></div>`, "bz-modal");
    caja.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => entrar(despues, b.dataset.m, caja.querySelector("[name=email]").value)));
    const f = caja.querySelector("form"), err = caja.querySelector(".bz-error");
    f.onsubmit = async (e) => {
      e.preventDefault(); err.hidden = true;
      const d = Object.fromEntries(new FormData(f)); if (d.handle) d.handle = d.handle.trim().toLowerCase();
      const b = f.querySelector("button[type=submit]"); b.disabled = true;
      try {
        const r = await api(modo === "crear" ? "register" : "login", d);
        if (r.token) { localStorage.setItem(SES, JSON.stringify(r)); yo = null; metricas.clic("buzon_entrar"); despues(); }
        else codigo(d.email, despues, r.dev_code);
      } catch (x) { err.textContent = x.message; err.hidden = false; b.disabled = false; }
    };
  }
  function codigo(email, despues, dev) {
    const caja = modal(`<div class="bz">${cab("Confirma tu correo", `Te mandamos un código de 6 números a <b>${esc(email)}</b>.`)}
      <form class="bz-form"><label>Código<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" value="${esc(dev || "")}" required></label>
      <p class="bz-error" hidden></p><button class="btn" type="submit">Confirmar</button></form></div>`, "bz-modal");
    const f = caja.querySelector("form"), err = caja.querySelector(".bz-error");
    f.onsubmit = async (e) => {
      e.preventDefault(); err.hidden = true;
      try { const r = await api("verify", { email, code: f.code.value.trim() }); localStorage.setItem(SES, JSON.stringify(r)); yo = null; metricas.clic("buzon_cuenta"); despues(); }
      catch (x) { err.textContent = x.message; err.hidden = false; }
    };
  }

  async function quienSoy() { if (!yo) yo = await api("wellness/buzon/yo"); return yo; }

  // ---------- la bandeja ----------
  // pestañas: Mis mensajes, Organizadores y las marcas que contesto (si son más de 2, juntas en «Marcas»)
  function pestanas(q, marcas, agrupar, enMarcas = false) {
    if (!q.buzones.length) return "";
    const num = (n) => (n ? ` <i>${n}</i>` : "");
    const tab = (id, txt, act, n) => `<button data-como="${esc(id)}" class="${act ? "activo" : ""}">${txt}${num(n)}</button>`;
    const nMarcas = marcas.reduce((a, b) => a + (nuevos.buzones[b] || 0), 0);
    return `<nav class="bz-tabs bz-como">${tab("yo", "Mis mensajes", !enMarcas && como === "yo", nuevos.yo)}${q.buzones.includes("summit") ? tab("summit", "Organizadores", !enMarcas && como === "summit", nuevos.buzones.summit) : ""}${
      agrupar ? tab("marcas", "Marcas", enMarcas || marcas.includes(como), nMarcas) : marcas.map((b) => tab(b, esc(nombreBuzon(b)), como === b, nuevos.buzones[b])).join("")}</nav>`;
  }

  // las marcas que contesto, con sus mensajes nuevos arriba
  function listaMarcas(q, marcas) {
    const orden = [...marcas].sort((a, b) => (nuevos.buzones[b] || 0) - (nuevos.buzones[a] || 0));
    const filas = orden.map((b) => `<button class="bz-hilo${nuevos.buzones[b] ? " nuevo" : ""}" data-como="${esc(b)}">${sello(b)}<span><b>${esc(nombreBuzon(b))}</b><small>${nuevos.buzones[b] ? `${nuevos.buzones[b]} sin leer` : "Sin mensajes nuevos"}</small></span></button>`).join("");
    const caja = modal(`<div class="bz">${cab("Buzón · Marcas", q.admin ? "Marcas sin dueño asignado a las que ya les escribieron: contestas tú como organizador." : "Las marcas que contestas.")}${pestanas(q, marcas, true, true)}
      <div class="bz-lista">${filas}</div><footer class="bz-pie"><span>${esc(q.yo.name || q.yo.handle || "")}</span><button class="bz-link" data-salir>Salir de mi cuenta</button></footer></div>`, "bz-modal");
    caja.querySelectorAll("[data-como]").forEach((b) => (b.onclick = () => abrir(b.dataset.como)));
    caja.querySelector("[data-salir]").onclick = async () => { try { await api("logout", {}); } catch {} localStorage.removeItem(SES); yo = null; pintarNum(0); entrar(() => abrir()); };
  }

  async function abrir(c = como) {
    metricas.clic("buzon");
    if (!sesion()) return entrar(() => abrir(c));
    let caja = modal(`<div class="bz">${cab("Buzón")}<p class="bz-cargando">Abriendo tu buzón…</p></div>`, "bz-modal");
    try {
      const q = await quienSoy();
      // solo las marcas donde alguien ya escribió (las demás no tienen caso; César)
      const conHilos = q.conHilos || q.buzones;
      const marcas = q.buzones.filter((b) => b !== "summit" && (conHilos.includes(b) || nuevos.buzones[b])).sort((a, b) => nombreBuzon(a).localeCompare(nombreBuzon(b)));
      const agrupar = marcas.length > 2;
      if (c === "marcas" && agrupar) return listaMarcas(q, marcas);
      como = c !== "yo" && q.buzones.includes(c) ? c : "yo";
      const [{ hilos }] = await Promise.all([api(`wellness/buzon/hilos?como=${encodeURIComponent(como)}`), revisar()]);
      if (!vivo(caja)) return;
      const pest = pestanas(q, marcas, agrupar);
      const lista = hilos.map((t) => `<button class="bz-hilo${t.nuevo ? " nuevo" : ""}" data-h="${t.id}">${como === "yo" ? sello(t.buzon) : inicial(t.visitante?.name)}
          <span><b>${esc(como === "yo" ? nombreBuzon(t.buzon) : t.visitante?.name || "Visitante")}</b><small>${t.last_mio ? "Tú: " : ""}${esc(t.last_text)}</small></span><time>${fecha(t.last_at)}</time></button>`).join("");
      caja = modal(`<div class="bz">${cab(como === "yo" ? "Buzón" : `Buzón · ${esc(como === "summit" ? "Organizadores" : nombreBuzon(como))}`, como === "yo" ? `Hola, ${esc(q.yo.name || "")}. Aquí te contestan las marcas y los organizadores.` : como === "summit" ? "Contestas como organizadores del Summit." : `Contestas como ${esc(nombreBuzon(como))}. La marca no le puede escribir primero a nadie.`)}${pest}
        ${como === "yo" ? `<button class="bz-nuevo" data-escribir="summit">${sello("summit")}<span><b>Escribir a los organizadores</b><small>Dudas, ideas o algo que reportar del Summit</small></span></button>` : ""}
        <div class="bz-lista">${lista || `<p class="bz-vacio">${como === "yo" ? "Todavía no tienes conversaciones. Escribe a una marca desde su página (Contacto) o a los organizadores." : "Nadie ha escrito a este buzón todavía."}</p>`}</div>
        ${q.admin && como === "summit" ? `<div class="bz-admin"><button class="btn sec" data-admin="reportes">Reportes</button><button class="btn sec" data-admin="duenos">Dueños de las marcas</button></div>` : ""}
        <footer class="bz-pie"><span>${esc(q.yo.name || q.yo.handle || "")}</span><button class="bz-link" data-salir>Salir de mi cuenta</button></footer></div>`, "bz-modal");
      caja.querySelectorAll("[data-como]").forEach((b) => (b.onclick = () => abrir(b.dataset.como)));
      caja.querySelectorAll("[data-h]").forEach((b) => (b.onclick = () => chat(+b.dataset.h, hilos.find((t) => t.id === +b.dataset.h))));
      caja.querySelectorAll("[data-escribir]").forEach((b) => (b.onclick = () => escribirA(b.dataset.escribir)));
      caja.querySelectorAll("[data-admin]").forEach((b) => (b.onclick = () => (b.dataset.admin === "reportes" ? reportes() : duenos())));
      caja.querySelector("[data-salir]").onclick = async () => { try { await api("logout", {}); } catch {} localStorage.removeItem(SES); yo = null; pintarNum(0); entrar(() => abrir()); };
    } catch (x) { if (x.status === 401) return entrar(() => abrir(c)); errorEn(caja, x); }
  }
  function errorEn(caja, x) { const p = caja.querySelector(".bz-cargando") || caja.querySelector(".bz"); if (p) p.insertAdjacentHTML("beforeend", `<p class="bz-error">${esc(x.message)}</p>`); }

  // escribir a una marca (desde su página) o a los organizadores
  async function escribirA(buzon) {
    metricas.clic("buzon_escribir", buzon === "summit" ? undefined : buzon);
    if (!sesion()) return entrar(() => escribirA(buzon));
    try { const { hilo } = await api("wellness/buzon/abrir", { buzon }); como = "yo"; chat(hilo.id, hilo); }
    catch (x) { if (x.status === 401) return entrar(() => escribirA(buzon)); aviso(x.message); }
  }

  // ---------- una conversación ----------
  async function chat(id, h) {
    const mio = como, soyV = mio === "yo", quien = soyV ? nombreBuzon(h.buzon) : h.visitante?.name || "Visitante";
    const caja = modal(`<div class="bz bz-chat">
      <header class="bz-chat-cab"><button class="bz-atras" aria-label="Volver al buzón">‹</button>${soyV ? sello(h.buzon) : inicial(quien)}<div><b>${esc(quien)}</b><small>${soyV ? (h.buzon === "summit" ? "Organizadores del Summit" : "Buzón de la marca") : "Visitante"}</small></div>
        <div class="bz-menu"><button class="bz-link" data-acc="bloq" hidden></button><button class="bz-link" data-acc="rep">Reportar</button></div></header>
      <div class="bz-msgs" aria-live="polite">${id ? "" : `<p class="bz-vacio">Escribe tu mensaje a ${esc(quien)}. ${soyV && h.buzon !== "summit" ? "La marca te contesta aquí mismo." : ""}</p>`}</div>
      <p class="bz-estado" hidden></p>
      <form class="bz-escribir"><textarea rows="1" maxlength="2000" placeholder="Escribe un mensaje" aria-label="Mensaje"></textarea><button class="btn" type="submit">Enviar</button></form>
      <p class="bz-aviso">Los mensajes no se pueden borrar. No compartas contraseñas ni datos de pago.${soyV ? " No se permiten enlaces." : ""}</p></div>`, "bz-modal");
    const lista = caja.querySelector(".bz-msgs"), f = caja.querySelector("form"), ta = f.querySelector("textarea"), est = caja.querySelector(".bz-estado"), bBloq = caja.querySelector("[data-acc=bloq]");
    let ultimo = 0, hilo = h;
    caja.querySelector(".bz-atras").onclick = () => abrir(mio);
    const estado = () => {
      const msg = hilo.bloqueadoPorMi ? "Bloqueaste esta conversación." : hilo.meBloquearon ? (soyV ? "Esta marca ya no recibe tus mensajes." : "Esta persona bloqueó a la marca.") : "";
      est.textContent = msg; est.hidden = !msg; f.hidden = !!msg;
      const puede = !(soyV && hilo.buzon === "summit") && id;
      bBloq.hidden = !puede; bBloq.textContent = hilo.bloqueadoPorMi ? "Desbloquear" : "Bloquear";
    };
    const pintar = (ms) => {
      if (ms.length && !ultimo) lista.innerHTML = "";
      ms.forEach((x) => {
        lista.insertAdjacentHTML("beforeend", `<div class="bz-m${x.mio ? " mio" : ""}" data-msg="${x.id}">${x.oculto ? `<p class="oculto">Mensaje ocultado por moderación</p>` : `<p>${esc(x.body).replace(/\n/g, "<br>")}</p>`}<small>${fecha(x.at)}${!x.mio && !x.oculto ? ` · <button class="bz-link" data-rep="${x.id}">Reportar</button>` : ""}</small></div>`);
        ultimo = Math.max(ultimo, x.id);
      });
      if (ms.length) lista.scrollTop = lista.scrollHeight;
    };
    async function traer() {
      if (!id) return estado();
      try { const r = await api(`wellness/buzon/hilos/${id}?after=${ultimo}${soyV ? "" : `&como=${encodeURIComponent(mio)}`}`); hilo = r.hilo; pintar(r.mensajes); estado(); }
      catch (x) { if (!ultimo) lista.innerHTML = `<p class="bz-error">${esc(x.message)}</p>`; }
    }
    await traer(); revisar();
    clearInterval(sondeo); sondeo = setInterval(() => { if (!vivo(caja)) return clearInterval(sondeo); traer(); }, 5000);
    ta.oninput = () => { ta.style.height = "auto"; ta.style.height = Math.min(140, ta.scrollHeight) + "px"; ta.style.overflowY = ta.scrollHeight > 140 ? "auto" : "hidden"; };
    ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer: fine)").matches) { e.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = async (e) => {
      e.preventDefault(); const text = ta.value.trim(); if (!text) return;
      const b = f.querySelector("button"); b.disabled = true;
      try {
        const r = await api(`wellness/buzon/hilos/${id || "nuevo"}/enviar`, { text, buzon: hilo.buzon, como: soyV ? undefined : mio });
        if (!id) { id = r.hilo; hilo = { ...hilo, id }; }
        ta.value = ""; ta.oninput(); await traer(); metricas.clic("buzon_mensaje", hilo.buzon === "summit" ? undefined : hilo.buzon);
      } catch (x) { aviso(x.message, 3600); }
      b.disabled = false; ta.focus();
    };
    caja.addEventListener("click", async (e) => {
      const rep = e.target.closest("[data-rep], [data-acc=rep]"), bl = e.target.closest("[data-acc=bloq]");
      if (rep && id) {
        const nota = prompt(rep.dataset.rep ? "¿Qué pasa con este mensaje? (opcional)" : "¿Qué pasa en esta conversación? (opcional)");
        if (nota === null) return;
        try { await api(`wellness/buzon/hilos/${id}/reportar`, { msg: rep.dataset.rep ? +rep.dataset.rep : undefined, nota, como: soyV ? undefined : mio }); aviso("Gracias. Los organizadores revisarán tu reporte.", 3200); }
        catch (x) { aviso(x.message); }
      }
      if (bl) {
        const quitar = hilo.bloqueadoPorMi;
        if (!quitar && !confirm(soyV ? `¿Bloquear a ${quien}? Ya no te podrá escribir.` : `¿Bloquear a ${quien}? Ya no podrá escribirle a la marca.`)) return;
        try { const r = await api(`wellness/buzon/hilos/${id}/${quitar ? "desbloquear" : "bloquear"}`, { como: soyV ? undefined : mio }); hilo = r.hilo; estado(); }
        catch (x) { aviso(x.message); }
      }
    });
    if (matchMedia("(pointer: fine)").matches) ta.focus();
  }

  // ---------- organizadores ----------
  async function reportes() {
    const caja = modal(`<div class="bz">${cab("Reportes del buzón")}<p class="bz-cargando">Cargando…</p></div>`, "bz-modal");
    try {
      const { reportes: rs } = await api("wellness/buzon/admin/reportes");
      if (!vivo(caja)) return;
      caja.querySelector(".bz-cargando").outerHTML = `<button class="bz-link bz-volver">‹ Volver</button><div class="bz-lista">${rs.map((r) => `<article class="bz-rep${r.done ? " listo" : ""}">
          <p><b>${esc(nombreBuzon(r.buzon))}</b> · visitante ${esc(r.v_name || "")} (${esc(r.v_email || "")})</p>
          <p class="suave">Reportó ${esc(r.por_name || "")} (${r.lado === "v" ? "visitante" : "la marca"}), ${fecha(r.at)}${r.nota ? `: «${esc(r.nota)}»` : ""}</p>
          ${r.msg_body ? `<blockquote>${esc(r.msg_body)}</blockquote>` : "<p class='suave'>Reportó la conversación completa.</p>"}
          <div class="bz-acc">${r.msg ? `<button class="btn sec" data-ocultar="${r.msg}">Ocultar mensaje</button>` : ""}<button class="btn sec" data-ver="${r.hilo}">Ver conversación</button>${r.done ? "" : `<button class="btn" data-listo="${r.id}">Listo</button>`}</div></article>`).join("") || "<p class='bz-vacio'>No hay reportes.</p>"}</div>`;
      caja.querySelector(".bz-volver").onclick = () => abrir("summit");
      caja.querySelectorAll("[data-ocultar]").forEach((b) => (b.onclick = async () => { await api(`wellness/buzon/admin/msg/${b.dataset.ocultar}`, { hidden: true }); aviso("Mensaje ocultado."); reportes(); }));
      caja.querySelectorAll("[data-listo]").forEach((b) => (b.onclick = async () => { await api(`wellness/buzon/admin/reportes/${b.dataset.listo}`, {}); reportes(); }));
      caja.querySelectorAll("[data-ver]").forEach((b) => (b.onclick = () => verHilo(+b.dataset.ver)));
    } catch (x) { errorEn(caja, x); }
  }
  async function verHilo(id) {
    const { hilo, mensajes } = await api(`wellness/buzon/admin/hilo/${id}`);
    const caja = modal(`<div class="bz">${cab(`Conversación con ${esc(nombreBuzon(hilo.buzon))}`, "Vista de moderación: completa, con lo ocultado.")}<button class="bz-link bz-volver">‹ Reportes</button>
      <div class="bz-msgs grande">${mensajes.map((x) => `<div class="bz-m${x.lado === "b" ? " mio" : ""}"><p>${esc(x.body).replace(/\n/g, "<br>")}</p><small>${x.lado === "b" ? esc(nombreBuzon(hilo.buzon)) : "Visitante"} · ${fecha(x.at)}${x.hidden ? " · oculto" : ""} · <button class="bz-link" data-o="${x.id}" data-h="${x.hidden ? 0 : 1}">${x.hidden ? "Mostrar" : "Ocultar"}</button></small></div>`).join("")}</div></div>`, "bz-modal");
    caja.querySelector(".bz-volver").onclick = reportes;
    caja.querySelectorAll("[data-o]").forEach((b) => (b.onclick = async () => { await api(`wellness/buzon/admin/msg/${b.dataset.o}`, { hidden: b.dataset.h === "1" }); verHilo(id); }));
  }
  async function duenos() {
    const caja = modal(`<div class="bz">${cab("Dueños de las marcas", "La cuenta que asignes contesta el buzón de esa marca. Mientras una marca no tenga dueño, lo contestan los organizadores.")}<button class="bz-link bz-volver">‹ Volver</button>
      <form class="bz-form fila"><select name="buzon">${MARCAS.map((m) => `<option value="${m.id}">${esc(m.nombre)}</option>`).join("")}</select><input name="email" type="email" placeholder="correo de su cuenta" required><button class="btn">Asignar</button></form>
      <p class="bz-error" hidden></p><div class="bz-lista bz-duenos"></div></div>`, "bz-modal");
    caja.querySelector(".bz-volver").onclick = () => abrir("summit");
    const err = caja.querySelector(".bz-error");
    const pintar = async () => { const { duenos: ds } = await api("wellness/buzon/admin/duenos"); caja.querySelector(".bz-duenos").innerHTML = ds.map((d) => `<p>${sello(d.buzon)}<b>${esc(nombreBuzon(d.buzon))}</b> · ${esc(d.name || "")} ${esc(d.email || "")} <button class="bz-link" data-q='${esc(JSON.stringify({ buzon: d.buzon, email: d.email }))}'>Quitar</button></p>`).join("") || "<p class='bz-vacio'>Ninguna marca tiene dueño todavía.</p>";
      caja.querySelectorAll("[data-q]").forEach((b) => (b.onclick = async () => { await api("wellness/buzon/admin/duenos", JSON.parse(b.dataset.q), "DELETE"); pintar(); })); };
    caja.querySelector("form").onsubmit = async (e) => { e.preventDefault(); err.hidden = true; try { await api("wellness/buzon/admin/duenos", Object.fromEntries(new FormData(e.target))); e.target.email.value = ""; pintar(); } catch (x) { err.textContent = x.message; err.hidden = false; } };
    pintar().catch((x) => { err.textContent = x.message; err.hidden = false; });
  }

  return { abrir, escribirA, revisar, entrar };
}
