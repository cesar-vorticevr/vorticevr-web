// QR de las experiencias de Blunt Wrap (usa qrcode-generator, cargado por la página), con la identidad de Vórtice VR:
// módulos morados, ojos en el morado de Vórtice y el isotipo de Vórtice VR (en su morado original) al centro.
// dibujarQR(canvas, url, { texto, sabor }) → 1024 × 1180 PNG listo para imprimir (devuelve una promesa: el isotipo se carga).
const ICONO = new URL("../../../assets/icono.png", import.meta.url).href;
let iconoP = null;
const icono = () => iconoP ||= new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = ICONO; });

export async function dibujarQR(canvas, url, { texto = "Escanea y apunta tu cámara al empaque", sabor = "" } = {}) {
  const qr = window.qrcode(0, "H"); qr.addData(url); qr.make();
  const n = qr.getModuleCount(), W = 1024, M = 70, cell = Math.floor((W - 2 * M) / n), off = Math.floor((W - cell * n) / 2);
  canvas.width = W; canvas.height = 1180;
  const x = canvas.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, canvas.height);
  const s = cell * n * .24, p = (W - s) / 2;   // hueco del centro (la corrección H aguanta ~30 %)
  const grad = x.createLinearGradient(off, off, off + cell * n, off + cell * n); grad.addColorStop(0, "#3a0f63"); grad.addColorStop(1, "#5a1f8c");
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!qr.isDark(r, c)) continue;
    const finder = (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    if (finder) continue;
    const cx = off + c * cell, cy = off + r * cell;
    if (cx + cell > p - 14 && cx < p + s + 14 && cy + cell > p - 14 && cy < p + s + 14) continue;
    x.fillStyle = grad; x.beginPath(); x.roundRect(cx + .6, cy + .6, cell - 1.2, cell - 1.2, cell * .32); x.fill();
  }
  // ojos: aro redondeado morado Vórtice y centro morado oscuro
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const X = off + c * cell, Y = off + r * cell;
    x.fillStyle = "#8b3fd6"; x.beginPath(); x.roundRect(X, Y, cell * 7, cell * 7, cell * 1.9); x.fill();
    x.fillStyle = "#fff"; x.beginPath(); x.roundRect(X + cell, Y + cell, cell * 5, cell * 5, cell * 1.3); x.fill();
    x.fillStyle = "#3a0f63"; x.beginPath(); x.roundRect(X + cell * 2, Y + cell * 2, cell * 3, cell * 3, cell * .9); x.fill();
  }
  // centro: el isotipo de Vórtice VR en una placa blanca con orilla morada
  x.fillStyle = "#fff"; x.strokeStyle = "#8b3fd6"; x.lineWidth = 6;
  x.beginPath(); x.roundRect(p - 4, p - 4, s + 8, s + 8, 34); x.fill(); x.stroke();
  const ico = await icono();
  if (ico) { const k = s * .78; x.drawImage(ico, (W - k) / 2, (W - k) / 2, k, k); }
  x.textAlign = "center";
  if (sabor) { x.fillStyle = "#3a0f63"; x.font = "800 52px Sora, sans-serif"; x.fillText(sabor, W / 2, W + 30); }
  x.fillStyle = "#6b5a78"; x.font = "500 30px Sora, sans-serif"; x.fillText(texto, W / 2, W + (sabor ? 82 : 40));
  x.fillStyle = "#8b3fd6"; x.font = "700 22px Sora, sans-serif"; x.fillText("POWERED BY VÓRTICE VR", W / 2, canvas.height - 22);
}
export function bajar(canvas, nombre) {
  canvas.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }, "image/png");
}
