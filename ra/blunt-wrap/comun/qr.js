// QR de las experiencias de Blunt Wrap (usa qrcode-generator, cargado por la página).
// dibujarQR(canvas, url, { color, texto, sabor }) → 1024 × 1180 PNG listo para imprimir.
export function dibujarQR(canvas, url, { color = "#ff8fc4", texto = "Escanea y apunta tu cámara al empaque", sabor = "" } = {}) {
  const qr = window.qrcode(0, "H"); qr.addData(url); qr.make();
  const n = qr.getModuleCount(), W = 1024, M = 70, cell = Math.floor((W - 2 * M) / n), off = Math.floor((W - cell * n) / 2);
  canvas.width = W; canvas.height = 1180;
  const x = canvas.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, canvas.height);
  x.fillStyle = "#14080f";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) {
    const finder = (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    x.fillStyle = finder ? color : "#14080f";
    x.beginPath(); x.roundRect(off + c * cell + .5, off + r * cell + .5, cell - 1, cell - 1, cell * .28); x.fill();
  }
  const s = cell * n * .22, p = (W - s) / 2;   // centro: el color del sabor con una estrella
  x.fillStyle = "#fff"; x.beginPath(); x.roundRect(p - 12, p - 12, s + 24, s + 24, 28); x.fill();
  x.fillStyle = color; x.beginPath(); x.roundRect(p, p, s, s, 22); x.fill();
  x.fillStyle = "#fff"; x.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, rr = i % 2 ? s * .1 : s * .36; x.lineTo(W / 2 + Math.cos(a) * rr, W / 2 + Math.sin(a) * rr); }
  x.closePath(); x.fill();
  x.textAlign = "center"; x.fillStyle = "#14080f";
  if (sabor) { x.font = "800 52px Sora, sans-serif"; x.fillText(sabor, W / 2, W + 30); }
  x.fillStyle = "#555"; x.font = "500 30px Sora, sans-serif"; x.fillText(texto, W / 2, W + (sabor ? 82 : 40));
}
export function bajar(canvas, nombre) {
  canvas.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }, "image/png");
}
