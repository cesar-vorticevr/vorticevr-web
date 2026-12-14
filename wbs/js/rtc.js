// Conexión con Cloudflare Realtime (SFU de WebRTC) para la voz por salas y la cámara de los locales (14 dic 2026).
// El navegador manda y recibe audio y video directo con Cloudflare; el servidor del Summit (vorticevr-web/_wellness/rtc.js)
// solo pasa la negociación para que la llave de la app no salga de ahí.
//   const c = await conexion();            // una sesión del SFU
//   await c.publicar([pista], ["voz-12"]);  // tu micrófono o tu cámara
//   const pistas = await c.recibir([{ sid, pista }]);   // las de otros (MediaStreamTrack)
//   c.soltar(pistas); c.cerrar();
export const API_RTC = new URL("../../api/wellness/rtc", import.meta.url).href;
const SES = "vvr-sesion";
const token = () => { try { return JSON.parse(localStorage.getItem(SES) || "null")?.token || ""; } catch { return ""; } };

export async function rtcApi(ruta, metodo = "GET", cuerpo) {
  const t = token();
  const r = await fetch(API_RTC + ruta, { method: metodo, headers: { ...(t ? { Authorization: "Bearer " + t } : {}), ...(cuerpo ? { "Content-Type": "application/json" } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok || j.errorCode) { const e = new Error(j.error || j.errorDescription || "No se pudo conectar."); e.status = r.status; throw e; }
  return j;
}
export async function rtcActivo() { try { return !!(await rtcApi("/estado")).activo; } catch { return false; } }

export async function conexion() {
  // la sesión nace con un canal de datos (así ya está conectada aunque solo reciba) y luego se agregan las pistas
  const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }], bundlePolicy: "max-bundle" });
  pc.createDataChannel("wbs");
  const o0 = await pc.createOffer(); await pc.setLocalDescription(o0);
  let s; try { s = await rtcApi("/sesion", "POST", { sessionDescription: { type: "offer", sdp: o0.sdp } }); } catch (x) { pc.close(); throw x; }
  const sid = s.sessionId;
  await pc.setRemoteDescription(s.sessionDescription);
  const porMid = new Map(), esperan = new Map();   // mid → pista que llegó, mid → quien la espera
  pc.ontrack = (e) => { const mid = e.transceiver.mid; porMid.set(mid, e.track); esperan.get(mid)?.(e.track); esperan.delete(mid); };
  let cola = Promise.resolve();   // una negociación a la vez
  const enCola = (fn) => (cola = cola.then(fn, fn));
  const conectada = () => new Promise((ok, mal) => {
    if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") return ok();
    const t = setTimeout(() => mal(new Error("No se pudo conectar.")), 15000);
    pc.addEventListener("iceconnectionstatechange", function f() { if (/connected|completed/.test(pc.iceConnectionState)) { clearTimeout(t); pc.removeEventListener("iceconnectionstatechange", f); ok(); } });
  });
  await conectada();
  return {
    sid, pc,
    // publica pistas propias (con nombre); el micrófono se apaga con pista.enabled = false sin renegociar
    publicar: (pistas, nombres) => enCola(async () => {
      const trs = pistas.map((p) => pc.addTransceiver(p, { direction: "sendonly" }));
      const o = await pc.createOffer(); await pc.setLocalDescription(o);
      const r = await rtcApi(`/${sid}/tracks`, "POST", { sessionDescription: { type: "offer", sdp: o.sdp }, tracks: trs.map((t, i) => ({ location: "local", mid: t.mid, trackName: nombres[i] })) });
      await pc.setRemoteDescription(r.sessionDescription);
      await conectada();
    }),
    // recibe pistas de otras sesiones; devuelve [{ sid, pista, track, mid }] (las que no llegan quedan fuera)
    recibir: (lista) => enCola(async () => {
      if (!lista.length) return [];
      const r = await rtcApi(`/${sid}/tracks`, "POST", { tracks: lista.map((x) => ({ location: "remote", sessionId: x.sid, trackName: x.pista })) });
      const llegan = (r.tracks || []).map((t, i) => (t.errorCode || !t.mid ? null : new Promise((ok) => {
        if (porMid.has(t.mid)) return ok({ ...lista[i], mid: t.mid, track: porMid.get(t.mid) });
        esperan.set(t.mid, (track) => ok({ ...lista[i], mid: t.mid, track }));
        setTimeout(() => ok(null), 10000);
      })));
      if (r.requiresImmediateRenegotiation) {
        await pc.setRemoteDescription(r.sessionDescription);
        const a = await pc.createAnswer(); await pc.setLocalDescription(a);
        await rtcApi(`/${sid}/renegotiate`, "PUT", { sessionDescription: { type: "answer", sdp: a.sdp } });
      }
      return (await Promise.all(llegan.map((p) => p || null))).filter(Boolean);
    }),
    // deja de recibir pistas (cuando alguien se va de la sala o ya no ves la pantalla)
    soltar: (recibidas) => enCola(async () => {
      const mids = recibidas.map((x) => x.mid).filter(Boolean); if (!mids.length) return;
      pc.getTransceivers().forEach((t) => { if (mids.includes(t.mid)) { try { t.stop(); } catch {} } });
      mids.forEach((m) => porMid.delete(m));
      await rtcApi(`/${sid}/close`, "PUT", { tracks: mids.map((mid) => ({ mid })), force: true }).catch(() => {});
    }),
    cerrar: () => { try { pc.getSenders().forEach((s) => s.track?.stop()); pc.close(); } catch {} },
  };
}
