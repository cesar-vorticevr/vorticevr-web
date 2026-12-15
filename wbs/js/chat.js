// Chats en vivo de el Wellness Business Summit (11 dic 2026, César: "un chat general de todos los de ese mundo en ese momento... y un chat
// general para los auditorios, es el mismo para los dos"). Servidor en vorticevr-web/_wellness/sala.js.
// - Pestañas «Isla» (todos) y «Auditorios» (auditorio y escenario chico: la misma plática, estés en la sala que estés).
//   Al entrar a una de las salas se abre sola la de Auditorios (si el chat está abierto).
// - Leer no pide cuenta; escribir sí (la cuenta de Vórtice VR, la misma del buzón). Sin enlaces; nada se borra; se reporta.
// - Panel flotante que no tapa el mundo: sigues caminando con él abierto. Abierto revisa cada 4 s; cerrado cada 25 s
//   (para el número de nuevos y para contar quién está).

const API = new URL("../../api/", import.meta.url).href;
const SES = "vvr-sesion";
const sesion = () => { try { const s = JSON.parse(localStorage.getItem(SES) || "null"); return s && s.token ? s : null; } catch { return null; } };
async function api(path, json) {
  const s = sesion(), r = await fetch(API + path, { method: json ? "POST" : "GET", headers: { ...(s ? { Authorization: "Bearer " + s.token } : {}), ...(json ? { "Content-Type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) { const e = new Error(j.error || (r.status === 404 ? "El chat no está disponible aquí." : "Algo salió mal. Intenta de nuevo.")); e.status = r.status; throw e; }
  return j;
}
export const ICONO_CHAT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10H9.5L5.5 19v-3.5H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 9.5h8M8 12.3h5.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
const NOMBRES = { isla: "Summit", auditorio: "Auditorios" };
const SUB = { isla: "Todos los que están en el Summit", auditorio: "Auditorio WBS y Escenario Wellness: la misma plática" };

export function crearChat({ esc, aviso, entrar, metricas, uid }) {
  const boton = document.getElementById("chat-btn"), num = document.createElement("i");
  num.className = "bz-num"; num.hidden = true; boton.innerHTML = `${ICONO_CHAT}<small>Chat</small>`; boton.appendChild(num);
  const panel = document.createElement("section");
  panel.className = "chat-panel"; panel.hidden = true; panel.setAttribute("aria-label", "Chat en vivo");
  panel.innerHTML = `<header class="chat-cab"><nav class="chat-tabs"></nav><button class="chat-x" aria-label="Cerrar el chat">✕</button></header>
    <p class="chat-sub"></p><div class="chat-msgs" aria-live="polite"></div>
    <form class="chat-form"><input class="chat-in" maxlength="400" placeholder="Escribe al chat" aria-label="Mensaje al chat" autocomplete="off"><button class="chat-env" aria-label="Enviar">Enviar</button></form>
    <p class="chat-nota">Lo que escribas lo ven todos. Sin enlaces; los mensajes no se borran.</p>`;
  document.body.appendChild(panel);
  const $ = (s) => panel.querySelector(s);
  const salas = { isla: { ultimo: 0, msgs: [], aqui: 0, vistos: 0 }, auditorio: { ultimo: 0, msgs: [], aqui: 0, vistos: 0 } };
  let sala = "isla", enSala = false, abierto = false, timer = 0, ultPing = { isla: 0, auditorio: 0 }, info = { yo: null, mudo: false, admin: false };

  const hora = (t) => new Date(t).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
  function tabs() {
    const lista = enSala || sala === "auditorio" ? ["isla", "auditorio"] : ["isla"];
    $(".chat-tabs").innerHTML = lista.map((s) => { const n = s === sala ? 0 : nuevos(s); return `<button data-s="${s}" class="${s === sala ? "activo" : ""}">${NOMBRES[s]}${n ? ` <i>${n}</i>` : ""}</button>`; }).join("");
    panel.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => cambiar(b.dataset.s)));
    const a = salas[sala].aqui; $(".chat-sub").textContent = `${SUB[sala]}${a ? ` · ${a} ${a === 1 ? "persona" : "personas"} aquí` : ""}`;
  }
  const nuevos = (s) => salas[s].msgs.filter((g) => g.id > salas[s].vistos && !g.mio).length;
  function pintarNum() { const n = abierto ? 0 : nuevos("isla") + (enSala ? nuevos("auditorio") : 0); num.textContent = n > 9 ? "9+" : n; num.hidden = !n; }
  function pintar() {
    const S = salas[sala], caja = $(".chat-msgs"), abajo = caja.scrollHeight - caja.scrollTop - caja.clientHeight < 60;
    caja.innerHTML = S.msgs.length ? S.msgs.map((g) => `<div class="chat-m${g.mio ? " mio" : ""}" data-id="${g.id}"><b>${esc(g.nombre || "Visitante")}</b>${g.oculto ? `<em>Mensaje ocultado por moderación</em>` : `<span>${esc(g.body)}</span>`}<time>${hora(g.at)}</time>${g.mio || g.oculto ? "" : `<button class="chat-rep" data-rep="${g.id}">Reportar</button>`}${info.admin && !g.oculto ? `<button class="chat-rep" data-ocultar="${g.id}">Ocultar</button>` : ""}</div>`).join("")
      : `<p class="chat-vacio">Todavía nadie escribe aquí. Saluda.</p>`;
    if (abajo || !S.pintado) caja.scrollTop = caja.scrollHeight; S.pintado = true;
    caja.querySelectorAll("[data-rep]").forEach((b) => (b.onclick = () => reportar(+b.dataset.rep)));
    caja.querySelectorAll("[data-ocultar]").forEach((b) => (b.onclick = async () => { try { await api(`wellness/sala/admin/msg/${b.dataset.ocultar}`, { hidden: true }); const g = S.msgs.find((x) => x.id === +b.dataset.ocultar); if (g) g.oculto = true; pintar(); } catch (x) { aviso(x.message); } }));
    S.vistos = Math.max(S.vistos, S.msgs.at(-1)?.id || 0);
    const inp = $(".chat-in"); inp.placeholder = info.mudo ? "Los organizadores pausaron tu participación" : sesion() ? `Escribe al chat de ${sala === "isla" ? "todo el Summit" : "los auditorios"}` : "Entra con tu cuenta para escribir"; inp.disabled = info.mudo;
  }
  async function leer(s, ping) {
    const S = salas[s], u = ping && uid ? `&u=${encodeURIComponent(uid())}&ping=1` : "";
    const r = await api(`wellness/sala/${s}?after=${S.ultimo}${u}`);
    info = { yo: r.yo, mudo: r.mudo, admin: r.admin }; S.aqui = r.aqui;
    const nuevosM = r.mensajes.filter((g) => g.id > S.ultimo);   // si dos revisiones se cruzan, no se repite nada
    if (nuevosM.length) { S.msgs = S.msgs.concat(nuevosM).slice(-150); S.ultimo = S.msgs.at(-1).id; }
    if (!S.cargado) { S.cargado = true; S.vistos = S.ultimo; }   // al llegar, lo de antes no cuenta como nuevo
  }
  let corriendo = false, otraVez = false;
  async function ciclo() {
    clearTimeout(timer);
    if (corriendo) { otraVez = true; return; }
    corriendo = true;
    const ahora = Date.now(), lista = enSala ? ["isla", "auditorio"] : abierto && sala === "auditorio" ? ["isla", "auditorio"] : ["isla"];
    try {
      for (const s of lista) { const ping = ahora - ultPing[s] > 30e3 && (s === "isla" || enSala); if (ping) ultPing[s] = ahora; await leer(s, ping); }
      if (abierto) { tabs(); pintar(); } pintarNum();
    } catch {}
    corriendo = false;
    if (otraVez) { otraVez = false; return ciclo(); }
    timer = setTimeout(ciclo, abierto ? 4000 : document.hidden ? 60000 : 25000);
  }
  function cambiar(s) { sala = s; salas[s].pintado = false; tabs(); pintar(); ciclo(); metricas?.clic(`chat_${s}`); }
  function abrir(s) { abierto = true; panel.hidden = false; boton.classList.add("activo"); if (s) sala = s; else if (enSala) sala = "auditorio"; salas[sala].pintado = false; tabs(); pintar(); pintarNum(); ciclo(); metricas?.clic("chat_abrir"); }
  function cerrar() { abierto = false; panel.hidden = true; boton.classList.remove("activo"); pintarNum(); ciclo(); }
  async function reportar(id) {
    if (!sesion()) return entrar(() => reportar(id));
    const nota = prompt("¿Qué pasa con este mensaje? (opcional)"); if (nota === null) return;
    try { await api(`wellness/sala/${sala}/reportar`, { msg: id, nota }); aviso("Gracias. Los organizadores revisarán tu reporte.", 3200); } catch (x) { aviso(x.message); }
  }
  boton.onclick = () => (abierto ? cerrar() : abrir());
  $(".chat-x").onclick = cerrar;
  $(".chat-in").addEventListener("focus", () => { if (!sesion()) { $(".chat-in").blur(); entrar(() => { abrir(); ciclo(); }); } });
  $(".chat-form").onsubmit = async (e) => {
    e.preventDefault(); const inp = $(".chat-in"), text = inp.value.trim(); if (!text) return;
    if (!sesion()) return entrar(() => abrir());
    inp.disabled = true;
    try { await api(`wellness/sala/${sala}/enviar`, { text }); inp.value = ""; await leer(sala); tabs(); salas[sala].pintado = false; pintar(); metricas?.clic(`chat_enviar_${sala}`); }
    catch (x) { if (x.status === 401) entrar(() => abrir()); else aviso(x.message, 3200); }
    inp.disabled = info.mudo; inp.focus();
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) ciclo(); });
  setTimeout(ciclo, 2500);
  return {
    abrir, cerrar,
    // estás en el auditorio o el escenario chico: aparece la pestaña Auditorios (y se abre si el chat está abierto)
    sala(dentro) { if (dentro === enSala) return; enSala = dentro; if (dentro && abierto) cambiar("auditorio"); else if (!dentro && sala === "auditorio" && abierto) cambiar("isla"); else { tabs(); ciclo(); } },
  };
}
