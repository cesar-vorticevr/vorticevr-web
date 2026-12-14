// Voz por salas (14 dic 2026, César: "que podamos hablar y conversar todos en la plataforma y sean salas de 30 personas";
// "usaremos cloudflare realtime"). Con Cloudflare Realtime (js/rtc.js; servidor vorticevr-web/_wellness/rtc.js).
// - Un botón más en la columna de puntos (arriba del chat). Al tocarlo te unes a la voz del lugar donde estás (cada local, cada
//   piso, el auditorio, la playa… es su sala); al caminar a otro lugar cambias de sala solo. Máximo 30 por sala (si se llena,
//   el servidor abre la 2, la 3…). Escuchas a los de tu sala (hasta 12 a la vez, primero los que hablan).
// - Hablar y escuchar piden la cuenta de Vórtice VR. El micrófono se prende y se apaga en el panel; «Silenciar personas» (en la
//   sala del auditorio), un video en grande o la página de una marca callan a todos (window.silencioPersonas).
import { conexion, rtcApi, rtcActivo } from "./rtc.js";

const MAX_OIR = 12, CADA = 4000;
export const ICONO_MIC = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5v3M9 20.5h6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

export function crearVoz({ aviso, entrar, esc, sala, metricas, sesion }) {
  const boton = document.getElementById("voz-btn"), num = document.createElement("i");
  num.className = "bz-num"; num.hidden = true; boton.innerHTML = `${ICONO_MIC}<small>Voz</small>`; boton.appendChild(num);
  const panel = document.createElement("section");
  panel.className = "voz-panel"; panel.hidden = true; panel.setAttribute("aria-label", "Voz");
  document.body.appendChild(panel);

  let estado = "fuera", c = null, mic = null, pistaMia = null, micOn = true, timer = 0, salaActual = "", numero = 1;
  let gente = [], oyendo = new Map();   // id de la persona → { el, track, mid, nivel }
  let ctxA = null, medidorMio = null, hablo = false, abierto = false;

  function nivel(an) { const d = new Uint8Array(an.fftSize); an.getByteTimeDomainData(d); let s = 0; for (const v of d) s += (v - 128) ** 2; return Math.sqrt(s / d.length) / 128; }
  function medidor(track) {
    try { ctxA ||= new AudioContext(); const an = ctxA.createAnalyser(); an.fftSize = 512; ctxA.createMediaStreamSource(new MediaStream([track])).connect(an); return an; } catch { return null; }
  }

  function pintar() {
    boton.classList.toggle("activo", estado === "dentro");
    boton.classList.toggle("mic", estado === "dentro" && !!mic && micOn);
    const n = estado === "dentro" ? gente.length + 1 : 0; num.textContent = n > 99 ? "99+" : n; num.hidden = !n;
    if (!abierto) { panel.hidden = true; return; }
    panel.hidden = false;
    const s = sala();
    if (estado !== "dentro") {
      panel.innerHTML = `<header class="voz-cab"><b>Voz</b><button class="chat-x" data-x aria-label="Cerrar">✕</button></header>
        <p class="voz-sub">Platica con quien está en el mismo lugar que tú: cada local, cada piso, el auditorio o la playa es una sala de hasta 30 personas.</p>
        <button class="btn primario voz-unir" data-unir ${estado === "conectando" ? "disabled" : ""}>${estado === "conectando" ? "Conectando…" : `Unirme a la voz de ${esc(s.nombre)}`}</button>
        <p class="voz-nota">Te pediremos permiso para usar tu micrófono. Puedes solo escuchar.</p>`;
    } else {
      const lista = [{ yo: true, nombre: "Tú", habla: hablo && micOn }, ...gente.map((g) => ({ ...g, habla: (oyendo.get(g.id)?.nivel || 0) > 0.04 }))];
      panel.innerHTML = `<header class="voz-cab"><b>Voz · ${esc(s.nombre)}${numero > 1 ? ` <small>sala ${numero}</small>` : ""}</b><button class="chat-x" data-x aria-label="Cerrar">✕</button></header>
        <p class="voz-sub">${lista.length} ${lista.length === 1 ? "persona" : "personas"} en esta sala${window.silencioPersonas?.() ? " · personas en silencio" : ""}</p>
        <ul class="voz-gente">${lista.map((g) => `<li class="${g.habla ? "habla" : ""}${g.yo ? " yo" : ""}"><i></i>${esc(g.nombre || "Visitante")}${!g.yo && !g.pista ? " <small>escucha</small>" : ""}</li>`).join("")}</ul>
        <div class="voz-acc">${mic ? `<button class="btn ${micOn ? "primario" : "sec"}" data-mic>${micOn ? "Micrófono encendido" : "Micrófono apagado"}</button>` : `<button class="btn sec" data-pedir>Usar mi micrófono</button>`}<button class="btn sec" data-salir>Salir de la voz</button></div>`;
    }
    panel.querySelector("[data-x]").onclick = () => { abierto = false; pintar(); };
    panel.querySelector("[data-unir]")?.addEventListener("click", unirse);
    panel.querySelector("[data-salir]")?.addEventListener("click", salir);
    panel.querySelector("[data-mic]")?.addEventListener("click", () => { micOn = !micOn; if (mic) mic.enabled = micOn; metricas?.clic(micOn ? "voz_mic_on" : "voz_mic_off"); pintar(); });
    panel.querySelector("[data-pedir]")?.addEventListener("click", pedirMic);
  }

  async function pedirMic() {
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      mic = st.getAudioTracks()[0]; micOn = true; medidorMio = medidor(mic);
      pistaMia = "voz-" + Math.random().toString(36).slice(2, 12);
      if (c) await c.publicar([mic], [pistaMia]);
    } catch (x) { mic = null; pistaMia = null; aviso(x?.name === "NotAllowedError" ? "Sin permiso del micrófono: solo vas a escuchar." : "No se pudo usar el micrófono: solo vas a escuchar."); }
    pintar();
  }

  async function unirse() {
    if (estado !== "fuera") return;
    if (!sesion()) return entrar(() => unirse());
    estado = "conectando"; pintar();
    if (!(await rtcActivo())) { estado = "fuera"; pintar(); return aviso("La voz todavía no está activada en el Summit."); }
    try {
      c = await conexion();
      await pedirMic();
      estado = "dentro"; metricas?.clic("voz_unirse");
      await latido();
      timer = setInterval(latido, CADA);
    } catch (x) { aviso(x.message || "No se pudo conectar a la voz."); salir(); }
    pintar();
  }

  async function latido() {
    if (estado !== "dentro" || !c) return;
    const s = sala();
    let r;
    try { r = await rtcApi("/voz", "POST", { sala: s.clave, sid: c.sid, pista: mic ? pistaMia : null, habla: hablo && micOn }); }
    catch (x) { if (x.status === 401) { aviso("Tu sesión terminó: entra otra vez para platicar."); salir(); } return; }
    if (salaActual && r.sala !== salaActual) aviso(`Voz: ahora estás en la sala de ${s.nombre}`);
    salaActual = r.sala; numero = r.numero || 1; gente = r.gente || [];
    // a quién oír: los que publican, primero los que hablan, hasta MAX_OIR
    const quiero = gente.filter((g) => g.sid && g.pista).sort((a, b) => b.habla - a.habla).slice(0, MAX_OIR);
    const ids = new Set(quiero.map((g) => g.id));
    const fuera = [...oyendo].filter(([id, o]) => !ids.has(id) || quiero.find((g) => g.id === id).pista !== o.pista);
    if (fuera.length) { fuera.forEach(([id, o]) => { o.el.srcObject = null; oyendo.delete(id); }); c.soltar(fuera.map(([, o]) => o)); }
    const nuevos = quiero.filter((g) => !oyendo.has(g.id));
    if (nuevos.length) {
      try {
        const rec = await c.recibir(nuevos.map((g) => ({ id: g.id, sid: g.sid, pista: g.pista })));
        rec.forEach((x) => {
          const el = new Audio(); el.autoplay = true; el.srcObject = new MediaStream([x.track]); el.play().catch(() => {});
          oyendo.set(x.id, { el, track: x.track, mid: x.mid, pista: x.pista, an: medidor(x.track), nivel: 0 });
        });
      } catch {}
    }
    pintar();
  }

  function salir() {
    clearInterval(timer); timer = 0;
    if (estado === "dentro") rtcApi("/voz", "DELETE").catch(() => {});
    oyendo.forEach((o) => { o.el.srcObject = null; }); oyendo.clear();
    try { mic?.stop(); } catch {}
    c?.cerrar(); c = null; mic = null; pistaMia = null; gente = []; salaActual = ""; estado = "fuera"; medidorMio = null;
    pintar();
  }

  // cada cuadro (app.js): silencio, quién habla
  let t = 0;
  function update(dt) {
    if (estado !== "dentro") return;
    const callar = !!window.silencioPersonas?.();
    oyendo.forEach((o) => { o.el.muted = callar; if (o.an) o.nivel = o.nivel * 0.8 + nivel(o.an) * 0.2; });
    if (medidorMio) hablo = nivel(medidorMio) > 0.03 || (hablo && Math.random() < 0.9);
    if ((t += dt) > 0.5) { t = 0; if (abierto) pintar(); }
  }

  boton.onclick = () => { abierto = !abierto; pintar(); };
  addEventListener("pagehide", () => { if (estado === "dentro") { const tk = sesion()?.token; fetch(new URL("../../api/wellness/rtc/voz", import.meta.url), { method: "DELETE", keepalive: true, headers: tk ? { Authorization: "Bearer " + tk } : {} }).catch(() => {}); } });
  pintar();
  return { update, unirse, salir, get dentro() { return estado === "dentro"; } };
}
