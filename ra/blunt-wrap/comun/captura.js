// Foto y video de la experiencia (cámara + 3D + logos), como el visor de la plataforma.
// La imagen se compone justo después de cada render (fuera de él, el lienzo 3D ya está vacío).
// captura({ container, renderer, sonido, nombre, logoVVR, logoMarca }) → { afterRender }
export function captura({ container, renderer, sonido, nombre, logoVVR, logoMarca }) {
  const $ = h => { const d = document.createElement("div"); d.innerHTML = h.trim(); return d.firstChild; };
  const ui = $(`<div id="cap"><span class="timer" hidden>0:00</span>
    <button class="shutter" type="button" aria-label="Tomar foto"><span></span></button>
    <div class="modes"><button type="button" data-m="foto" aria-pressed="true">Foto</button><button type="button" data-m="video" aria-pressed="false">Video</button></div></div>`);
  const flash = $(`<div id="capflash"></div>`);
  const sheet = $(`<div id="capsheet" hidden><div class="media"></div>
    <div class="row"><button class="share" type="button">Guardar o compartir</button><a class="dl" download>Descargar</a></div>
    <small>En iPhone: toca "Guardar o compartir" y luego "Guardar imagen" o "Guardar video".</small>
    <button class="close" type="button">Seguir jugando</button></div>`);
  document.body.append(ui, flash, sheet);
  const shutter = ui.querySelector(".shutter"), timer = ui.querySelector(".timer"), media = sheet.querySelector(".media");
  const out = document.createElement("canvas"), ctx = out.getContext("2d");
  let mode = "foto", wantPhoto = false, wantRec = false, recorder = null, chunks = [], recStart = 0, tick = null, lastUrl = null;

  ui.querySelectorAll(".modes button").forEach(b => b.onclick = () => {
    if (recorder) return; mode = b.dataset.m; sonido?.pop(.1);
    ui.querySelectorAll(".modes button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    shutter.classList.toggle("video", mode === "video");
  });
  function size() {
    const r = container.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    let w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); const f = Math.min(1, 1920 / Math.max(w, h));
    w = Math.round(w * f) & ~1; h = Math.round(h * f) & ~1;
    if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }
    return { r, sx: w / r.width, sy: h / r.height };
  }
  function compose() {
    const { r, sx, sy } = size();
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, out.width, out.height);
    for (const el of [container.querySelector("video"), renderer.domElement]) {
      if (!el) continue; const b = el.getBoundingClientRect();
      ctx.drawImage(el, (b.left - r.left) * sx, (b.top - r.top) * sy, b.width * sx, b.height * sy);
    }
    if (logoVVR?.complete && logoVVR.naturalWidth) {   // Vórtice VR arriba
      let lw = out.width * .3, lh = lw * logoVVR.naturalHeight / logoVVR.naturalWidth; const mh = out.height * .05;
      if (lh > mh) { lh = mh; lw = lh * logoVVR.naturalWidth / logoVVR.naturalHeight; }
      ctx.globalAlpha = .95; ctx.drawImage(logoVVR, (out.width - lw) / 2, out.height * .03, lw, lh); ctx.globalAlpha = 1;
    }
    if (logoMarca?.complete && logoMarca.naturalWidth) {   // la marca abajo, en su placa blanca
      const lw = out.width * .26, lh = lw * logoMarca.naturalHeight / logoMarca.naturalWidth, p = lw * .06;
      const x = (out.width - lw) / 2, y = out.height * .965 - lh;
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = lw * .08; ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.roundRect(x - p, y - p, lw + 2 * p, lh + 2 * p, p * 2); ctx.fill(); ctx.restore();
      ctx.drawImage(logoMarca, x, y, lw, lh);
    }
  }
  function afterRender() {
    if (wantRec) { wantRec = false; compose(); beginRec(); }
    else if (wantPhoto) { wantPhoto = false; compose(); out.toBlob(b => show(b, "image"), "image/jpeg", .92); }
    else if (recorder) compose();
  }
  const pickType = () => ["video/mp4;codecs=avc1,mp4a", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
  function beginRec() {
    const stream = out.captureStream(30);
    sonido?.dest?.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const type = pickType(); recorder = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 6e6 } : undefined); chunks = [];
    recorder.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); };
    recorder.onstop = () => { const t = recorder.mimeType || type || "video/webm"; recorder = null; show(new Blob(chunks, { type: t }), "video"); };
    recorder.start(250); recStart = performance.now(); shutter.classList.add("rec"); timer.hidden = false;
    tick = setInterval(() => { const s = Math.floor((performance.now() - recStart) / 1000); timer.textContent = `0:${String(s).padStart(2, "0")}`; if (s >= 30) stopRec(); }, 250);
  }
  function stopRec() {
    wantRec = false; clearInterval(tick); timer.hidden = true; timer.textContent = "0:00"; shutter.classList.remove("rec");
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }
  shutter.onclick = () => {
    if (mode === "foto") { sonido?.shutter(); flash.classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => flash.classList.remove("on"))); wantPhoto = true; }
    else if (recorder) { sonido?.pop(.15); stopRec(); }
    else if (!wantRec) {
      if (!window.MediaRecorder || !out.captureStream) return alerta("Tu navegador no permite grabar video aquí. Usa la opción de foto.");
      sonido?.pop(.15); wantRec = true;
    }
  };
  const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
  function show(blob, kind) {
    if (!blob?.size) return alerta("No se pudo guardar la captura. Intenta de nuevo.");
    if (lastUrl) URL.revokeObjectURL(lastUrl); lastUrl = URL.createObjectURL(blob);
    const name = `${nombre}-${stamp()}.${kind === "image" ? "jpg" : blob.type.includes("mp4") ? "mp4" : "webm"}`;
    const el = document.createElement(kind === "image" ? "img" : "video"); el.src = lastUrl;
    if (kind === "video") Object.assign(el, { controls: true, playsInline: true, autoplay: true, muted: true, loop: true });
    media.replaceChildren(el);
    const dl = sheet.querySelector(".dl"), share = sheet.querySelector(".share");
    dl.href = lastUrl; dl.download = name; dl.hidden = false;
    const file = new File([blob], name, { type: blob.type }), can = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    share.hidden = !can; sheet.querySelector("small").hidden = !can;
    share.onclick = async () => { try { await navigator.share({ files: [file] }); } catch {} };
    sheet.hidden = false;
  }
  function alerta(msg) {
    media.replaceChildren(Object.assign(document.createElement("p"), { textContent: msg }));
    sheet.querySelector(".share").hidden = true; sheet.querySelector(".dl").hidden = true; sheet.querySelector("small").hidden = true; sheet.hidden = false;
  }
  sheet.querySelector(".close").onclick = () => { sheet.hidden = true; media.replaceChildren(); };
  return { afterRender };
}
