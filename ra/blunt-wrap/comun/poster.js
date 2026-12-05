// Póster tamaño carta (2550 × 3300, 300 dpi) de cada sabor de Blunt Wrap: el empaque grande (es la imagen que se escanea,
// así que el póster mismo funciona como target), el QR con la identidad de Vórtice VR, los pasos y "Powered by Vórtice VR".
// dibujarPoster(canvas, { slug, nombre, linea, color, url }) → promesa; posterPDF(canvas, nombre) y posterPNG(canvas, nombre).
import { dibujarQR } from "./qr.js";

const W = 2550, H = 3300;
const aqui = p => new URL(p, import.meta.url).href;
const cargar = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const rr = (x, X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };

// azar con semilla: el póster sale igual cada vez
const azar = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

function hoja(x, cx, cy, s, rot, col) {   // hoja de 7 puntas
  x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = col;
  for (const [a, l, w] of [[0, .78, .075], [-.42, .66, .07], [.42, .66, .07], [-.85, .5, .06], [.85, .5, .06], [-1.25, .3, .045], [1.25, .3, .045]]) {
    x.save(); x.rotate(a); x.beginPath(); x.moveTo(0, 0);
    for (let i = 0; i <= 10; i++) x.lineTo(s * w * Math.sin(Math.PI * i / 10), -s * l * i / 10);
    for (let i = 10; i >= 0; i--) x.lineTo(-s * w * Math.sin(Math.PI * i / 10), -s * l * i / 10);
    x.fill(); x.restore();
  }
  x.restore();
}
function estrella(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .18 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); }

function fondo(x) {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0a3a1c"); g.addColorStop(.55, "#05200f"); g.addColorStop(1, "#020d06");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (const [cx, cy, r, c] of [[300, 300, 1500, "rgba(70,200,90,.35)"], [2300, 2900, 1500, "rgba(40,170,80,.3)"], [2200, 500, 1200, "rgba(139,63,214,.32)"], [500, 2700, 1100, "rgba(139,63,214,.22)"]]) {
    const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, c); rg.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = rg; x.fillRect(0, 0, W, H);
  }
  // el vórtice: brazos morados y verdes que giran desde el centro del QR
  x.save(); x.translate(1710, 1800);
  for (let k = 0; k < 4; k++) {
    x.save(); x.rotate(k * Math.PI / 2);
    const cg = x.createRadialGradient(0, 0, 0, 0, 0, 1900); cg.addColorStop(0, k % 2 ? "rgba(125,255,90,.18)" : "rgba(160,90,240,.26)"); cg.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = cg; x.beginPath(); x.moveTo(0, 0);
    for (let t = 0; t <= 1; t += .02) { const a = t * 2.6, r = t * 1900; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    for (let t = 1; t >= 0; t -= .02) { const a = t * 2.6 + .5 + t * .2, r = t * 1900; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.fill(); x.restore();
  }
  x.restore();
  const R = azar(7), verdes = ["#2e7d32", "#43a047", "#7cb342", "#9ccc65", "#76ff03"];
  for (let i = 0; i < 46; i++) { x.globalAlpha = .16 + R() * .18; hoja(x, R() * W, R() * H, 90 + R() * 150, R() * 6.3, verdes[i % 5]); }
  x.globalAlpha = 1;
  for (let i = 0; i < 90; i++) { x.fillStyle = R() < .55 ? `rgba(125,255,90,${.3 + R() * .5})` : `rgba(200,160,255,${.3 + R() * .5})`; estrella(x, R() * W, R() * H, 8 + R() * 22); }
}

// esquinas de visor alrededor del empaque
function esquinas(x, X, Y, w, h, col) {
  const L = 110, o = 34; x.strokeStyle = col; x.lineWidth = 16; x.lineCap = "round";
  for (const [px, py, dx, dy] of [[X - o, Y - o, 1, 1], [X + w + o, Y - o, -1, 1], [X - o, Y + h + o, 1, -1], [X + w + o, Y + h + o, -1, -1]]) {
    x.beginPath(); x.moveTo(px, py + dy * L); x.lineTo(px, py); x.lineTo(px + dx * L, py); x.stroke();
  }
}

function pastilla(x, txt, cx, cy, font, fondoCol, txtCol, padX = 60, h = 110) {
  x.font = font; const w = x.measureText(txt).width + padX * 2;
  x.fillStyle = fondoCol; rr(x, cx - w / 2, cy - h / 2, w, h, h / 2); x.fill();
  x.fillStyle = txtCol; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, cx, cy + 4); x.textBaseline = "alphabetic";
  return w;
}

export async function dibujarPoster(canvas, s) {
  await Promise.all(["800 150px Sora", "700 60px Sora", "500 40px Sora", "500 40px 'IBM Plex Mono'"].map(f => document.fonts.load(f).catch(() => {})));
  const [pack, logo, vvr] = await Promise.all([cargar(aqui(`../${s.slug}/target.jpg`)), cargar(aqui("logo-ovalo.png")), cargar(aqui("../../../assets/logo-vorticevr-blanco.png"))]);
  const qr = document.createElement("canvas"); await dibujarQR(qr, s.url, { sabor: s.nombre });
  canvas.width = W; canvas.height = H; const x = canvas.getContext("2d");
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
  fondo(x);

  // izquierda: el empaque lo más grande posible (es la imagen que se reconoce)
  const top = 200, bot = H - 400, colW = 860;
  let ph = bot - top, pw = pack ? ph * pack.naturalWidth / pack.naturalHeight : 600;
  if (pw > colW) { pw = colW; ph = pack ? pw * pack.naturalHeight / pack.naturalWidth : ph; }
  const px = 140 + (colW - pw) / 2 + 30, py = top + (bot - top - ph) / 2;
  const halo = x.createRadialGradient(px + pw / 2, py + ph / 2, 0, px + pw / 2, py + ph / 2, ph * .62);
  halo.addColorStop(0, s.color + "88"); halo.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = halo; x.fillRect(0, 0, W * .55, H);
  x.save(); x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = 60; x.shadowOffsetY = 24;
  x.fillStyle = "#fff"; rr(x, px - 18, py - 18, pw + 36, ph + 36, 30); x.fill(); x.restore();
  if (pack) { x.save(); rr(x, px, py, pw, ph, 16); x.clip(); x.drawImage(pack, px, py, pw, ph); x.restore(); }
  esquinas(x, px - 18, py - 18, pw + 36, ph + 36, "#7dff5a");
  // "Apunta tu cámara aquí" sobre la orilla de abajo
  pastilla(x, "APUNTA TU CÁMARA AQUÍ", px + pw / 2, py + ph + 18, "500 40px 'IBM Plex Mono'", "#7dff5a", "#05220c", 44, 90);

  // derecha: marca, título, sabor, QR y pasos
  const cx = 1720;
  if (logo) { const lw = 720, lh = lw * logo.naturalHeight / logo.naturalWidth; x.drawImage(logo, cx - lw / 2, 150, lw, lh); }
  x.textAlign = "center"; x.fillStyle = "#effff0"; x.font = "800 150px Sora";
  x.fillText("Tu empaque", cx, 810);
  const g = x.createLinearGradient(cx - 520, 0, cx + 520, 0); g.addColorStop(0, "#7dff5a"); g.addColorStop(.5, "#d8ffb0"); g.addColorStop(1, "#d2b8ff");
  x.fillStyle = g; x.fillText("cobra vida", cx, 960);
  pastilla(x, (s.linea && s.linea !== s.nombre ? `${s.linea} · ${s.nombre}` : s.nombre).toUpperCase(), cx, 1090, "700 50px Sora", s.color, "#1a0826", 60, 110);

  // QR en tarjeta blanca con orilla morada
  const qw = 960, qh = qw * qr.height / qr.width, qx = cx - qw / 2, qy = 1340;
  x.save(); x.shadowColor = "rgba(139,63,214,.7)"; x.shadowBlur = 70; x.fillStyle = "#fff"; rr(x, qx - 30, qy - 30, qw + 60, qh + 60, 50); x.fill(); x.restore();
  x.strokeStyle = "#8b3fd6"; x.lineWidth = 10; rr(x, qx - 30, qy - 30, qw + 60, qh + 60, 50); x.stroke();
  x.drawImage(qr, qx, qy, qw, qh);
  const et = "¡ESCANÉAME!"; x.font = "800 60px Sora"; const ew = x.measureText(et).width + 110;
  x.fillStyle = "#8b3fd6"; rr(x, cx - ew / 2, qy - 100, ew, 104, 52); x.fill(); x.fillStyle = "#fff"; x.textBaseline = "middle"; x.fillText(et, cx, qy - 46); x.textBaseline = "alphabetic";

  // pasos
  const pasos = ["Escanea el QR con tu celular", "Abre la cámara", "Apunta al empaque y mira la magia"];
  let y = qy + qh + 150; x.textAlign = "left";
  for (let i = 0; i < 3; i++) {
    const bx = cx - 520;
    x.fillStyle = "#7dff5a"; x.beginPath(); x.arc(bx + 38, y - 16, 38, 0, 7); x.fill();
    x.fillStyle = "#05220c"; x.font = "800 46px Sora"; x.textAlign = "center"; x.fillText(String(i + 1), bx + 38, y);
    x.fillStyle = "#effff0"; x.font = "500 46px Sora"; x.textAlign = "left"; x.fillText(pasos[i], bx + 104, y);
    y += 100;
  }

  // pie: powered by Vórtice VR (logo en blanco) y aviso
  const fy = H - 170;
  x.fillStyle = "rgba(210,184,255,.25)"; x.fillRect(180, fy - 110, W - 360, 3);
  x.textAlign = "left"; x.font = "500 40px 'IBM Plex Mono'"; const pt = "POWERED BY", ptw = x.measureText(pt).width;
  const lw = 560, lh = vvr ? lw * vvr.naturalHeight / vvr.naturalWidth : 0, gx = (W - (ptw + 50 + lw)) / 2;
  x.fillStyle = "#d2b8ff"; x.fillText(pt, gx, fy + 14);
  if (vvr) x.drawImage(vvr, gx + ptw + 50, fy - lh / 2, lw, lh);
  x.textAlign = "center"; x.fillStyle = "rgba(239,255,240,.6)"; x.font = "500 32px Sora";
  x.fillText("Realidad aumentada · vorticevr.mx · Solo para mayores de 18 años", W / 2, H - 50);
}

// PDF de una página tamaño carta con el póster como JPEG (sin librerías)
export function posterPDF(canvas, name) {
  return new Promise(res => canvas.toBlob(async b => {
    const jpg = new Uint8Array(await b.arrayBuffer()), enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const add = p => { const u = typeof p === "string" ? enc.encode(p) : p; parts.push(u); len += u.length; };
    const obj = (n, body, stream) => { offs[n] = len; add(`${n} 0 obj\n${body}\n`); if (stream) { add("stream\n"); add(stream); add("\nendstream\n"); } add("endobj\n"); };
    const draw = "q 612 0 0 792 0 0 cm /Im0 Do Q";
    add("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
    obj(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>");
    obj(4, `<< /Length ${draw.length} >>`, enc.encode(draw));
    obj(5, `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
    const xref = len; add(`xref\n0 6\n0000000000 65535 f \n${offs.slice(1).map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    guardar(new Blob(parts, { type: "application/pdf" }), name); res();
  }, "image/jpeg", .92));
}
export function posterPNG(canvas, name) { return new Promise(res => canvas.toBlob(b => { guardar(b, name); res(); }, "image/png")); }
function guardar(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
