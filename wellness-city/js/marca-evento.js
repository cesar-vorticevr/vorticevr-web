// Isla Yaxché: marca del Wellness Business Summit y de la isla, dibujada en canvas.
//   simbolo()      el logo del evento (PNG); ceiba() es su respaldo dibujado
//   logoWBS()      ceiba + «Wellness Business Summit»
//   texEstela()    cara de la estela de Yaxché (arco, medallón con la ceiba, letras talladas)
//   texPapel()     atlas de papel picado (flores, ceiba y «WELLNESS BUSINESS SUMMIT» calados)
//   texBanderola() banderola de manta 1:2 para los faroles
//   texFlores()    flores de Metepec sobre crema, para las letras monumentales
// Las letras usan Cinzel y Cormorant Garamond: se dibuja ya y se vuelve a dibujar cuando llegan las fuentes.
import * as THREE from "three";

export const METEPEC = { rosa: "#d6336c", naranja: "#e8772e", amarillo: "#f2b134", turquesa: "#2a9d8f", verde: "#5a8f3c", morado: "#7b4ea3", barro: "#b85c38", cafe: "#5a3420" };
const FUENTES = ["700 80px Cinzel", "600 80px Cinzel", "italic 600 80px 'Cormorant Garamond'", "500 80px 'Cormorant Garamond'"];
export const fuentesListas = Promise.all(FUENTES.map((f) => document.fonts.load(f))).catch(() => {});
// Logo del Wellness Business Summit (propuesta 4 aprobada por César, 7 dic 2026): ceiba con flores de Metepec, PNG con transparencia
const LOGO = new Image();
const logoListo = new Promise((ok) => { LOGO.onload = ok; LOGO.onerror = ok; });
LOGO.src = new URL("../modelos/locales/texturas/logo-wbs.png", import.meta.url).href;
const listo = Promise.all([fuentesListas, logoListo]);
// el símbolo centrado en (x, cy) con lado s; sin el PNG, la ceiba dibujada
export function simbolo(g, x, cy, s, respaldo = "#2f5a3a") {
  if (LOGO.complete && LOGO.naturalWidth) g.drawImage(LOGO, x - s / 2, cy - s / 2, s, s);
  else ceiba(g, x, cy + s * 0.42, s * 0.85, respaldo, { flores: true });
}

function rnd(semilla) { let s = semilla; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function texCanvas(w, h, dibujar) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d"), t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const pinta = () => { g.clearRect(0, 0, w, h); dibujar(g, w, h); t.needsUpdate = true; };
  pinta(); listo.then(pinta);
  return t;
}
// texto con letras espaciadas
function espaciado(g, txt, x, y, sep) {
  const ch = [...txt], anchos = ch.map((c) => g.measureText(c).width), total = anchos.reduce((a, b) => a + b, 0) + sep * (ch.length - 1);
  let cx = x - total / 2; const al = g.textAlign; g.textAlign = "left";
  ch.forEach((c, i) => { g.fillText(c, cx, y); cx += anchos[i] + sep; });
  g.textAlign = al;
}
// letras talladas en piedra: luz abajo a la derecha, sombra arriba a la izquierda
function tallado(g, txt, x, y, color, sep = 0) {
  const f = (dx, dy, c) => { g.fillStyle = c; sep ? espaciado(g, txt, x + dx, y + dy, sep) : g.fillText(txt, x + dx, y + dy); };
  f(-1.5, -1.5, "rgba(60,35,20,.35)"); f(2, 2, "rgba(255,250,238,.85)"); f(0, 0, color);
}
function flor(g, x, y, r, color, centro = METEPEC.amarillo, petalos = 6) {
  g.fillStyle = color;
  for (let i = 0; i < petalos; i++) { const a = (i / petalos) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.3, a, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = centro; g.beginPath(); g.arc(x, y, r * 0.3, 0, Math.PI * 2); g.fill();
}
function hoja(g, x, y, l, a, color) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = color; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.32, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.32, 0, 0); g.fill(); g.restore(); }

// Ceiba estilizada: copa en pisos horizontales (como crece la ceiba), tronco con contrafuertes y raíces que bajan.
// base = el suelo; s = alto total. Con `flores` lleva flores de colores en la copa (estilo Metepec).
export function ceiba(g, cx, base, s, color, { flores = false, raices = true } = {}) {
  const r = rnd(7);
  g.save(); g.translate(cx, base); g.scale(s / 100, s / 100);
  g.fillStyle = color; g.strokeStyle = color; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(-10, 0); g.bezierCurveTo(-5, -6, -4, -22, -3.2, -40); g.lineTo(3.2, -40); g.bezierCurveTo(4, -22, 5, -6, 10, 0); g.closePath(); g.fill();
  if (raices) {
    g.lineWidth = 2.4;
    [[-1, 30, 8], [-1, 18, 15], [-1, 7, 19], [1, 30, 8], [1, 18, 15], [1, 7, 19]].forEach(([d, x, y]) => {
      g.beginPath(); g.moveTo(d * 4, -1); g.bezierCurveTo(d * (x * 0.4), y * 0.1, d * x * 0.8, y * 0.5, d * x, y); g.stroke();
    });
    g.lineWidth = 1.2; g.beginPath(); g.moveTo(-36, 0.5); g.lineTo(36, 0.5); g.stroke();
  }
  g.lineWidth = 2.2;
  [[-36, -48], [36, -48], [-28, -62], [28, -62], [-16, -74], [16, -74], [0, -80]].forEach(([x, y]) => {
    g.beginPath(); g.moveTo(0, -36); g.quadraticCurveTo(x * 0.35, y * 0.92, x, y); g.stroke();
  });
  const pisos = [[-50, 44, 7.5], [-63, 34, 7], [-75, 22, 6.5], [-84, 9, 6]];
  const bolas = [];
  pisos.forEach(([y, a, rr]) => { for (let x = -a; x <= a + 0.1; x += rr * 1.15) bolas.push([x + (r() - 0.5) * 2, y + (r() - 0.5) * 3, rr * (0.85 + r() * 0.3)]); });
  bolas.forEach(([x, y, rr]) => { g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); });
  if (flores) {
    const cols = [METEPEC.rosa, METEPEC.amarillo, METEPEC.turquesa, METEPEC.naranja, METEPEC.morado];
    bolas.forEach(([x, y], i) => { if (i % 2 === 0) flor(g, x + (r() - 0.5) * 4, y + (r() - 0.5) * 3, 3.6, cols[i % cols.length], "#fff3d6"); });
    g.fillStyle = METEPEC.amarillo; g.beginPath(); g.arc(0, -96, 6, 0, Math.PI * 2); g.fill();   // el sol del árbol
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 7.5, -96 + Math.sin(a) * 7.5); g.lineTo(Math.cos(a) * 10.5, -96 + Math.sin(a) * 10.5); g.strokeStyle = METEPEC.amarillo; g.lineWidth = 1.6; g.stroke(); }
  }
  g.restore();
}

// Logo provisional: ceiba arriba y el nombre en Cinzel. (x, y) = centro de arriba; w = ancho del bloque.
export function logoWBS(g, x, y, w, { color = "#5a3420", sub = true } = {}) {
  simbolo(g, x, y + w * 0.27, w * 0.6, color);
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = color;
  g.font = `700 ${w * 0.15}px Cinzel, Georgia, serif`;
  ["WELLNESS", "BUSINESS", "SUMMIT"].forEach((t, i) => g.fillText(t, x, y + w * (0.72 + i * 0.17), w));
  if (sub) {
    g.fillRect(x - w * 0.22, y + w * 1.16, w * 0.44, Math.max(1, w * 0.006));
    g.font = `italic 600 ${w * 0.085}px 'Cormorant Garamond', Georgia, serif`; g.fillText("Isla Yaxché · Vórtice VR", x, y + w * 1.25, w);
  }
}

// Contorno de la estela: rectángulo con remate de medio punto. w × h en px; el arco es de radio w/2.
export function arcoPath(g, x, y, w, h) {
  const r = w / 2; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + r); g.arc(x + r, y + r, r, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath();
}

// Cara de la estela (proporción 1:1.85, igual que su forma en 3D)
export function texEstela(ligero) {
  const W = ligero ? 512 : 900, H = Math.round(W * 1.85);
  return texCanvas(W, H, (g) => {
    const k = W / 900, r = rnd(3);
    g.save(); arcoPath(g, 0, 0, W, H); g.clip();
    const fondo = g.createLinearGradient(0, 0, 0, H); fondo.addColorStop(0, "#f3e8d4"); fondo.addColorStop(1, "#e4d3b6"); g.fillStyle = fondo; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600 * k; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "120,90,60" : "255,255,245"},${0.05 + r() * 0.07})`; g.fillRect(r() * W, r() * H, 1 + r() * 3 * k, 1 + r() * 3 * k); }   // poro de la piedra
    // marco de barro pintado con una línea de oro por dentro
    const m = 34 * k;
    g.lineWidth = 26 * k; g.strokeStyle = METEPEC.barro; arcoPath(g, m, m, W - 2 * m, H - 2 * m); g.stroke();
    g.lineWidth = 3 * k; g.strokeStyle = "#c9a24a"; arcoPath(g, m + 24 * k, m + 24 * k, W - 2 * m - 48 * k, H - 2 * m - 48 * k); g.stroke();
    // flores sobre el marco
    const cols = [METEPEC.rosa, METEPEC.amarillo, METEPEC.turquesa, METEPEC.naranja];
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI, cx = W / 2 + Math.cos(a) * (W / 2 - m), cy = W / 2 + Math.sin(a) * (W / 2 - m); flor(g, cx, cy, 15 * k, cols[i % 4], "#fff3d6"); }
    for (let y = W / 2 + 80 * k; y < H - m; y += 120 * k) [m, W - m].forEach((x, j) => flor(g, x, y, 13 * k, cols[(Math.round(y) + j) % 4], "#fff3d6"));
    // medallón con la ceiba de Metepec
    const cy = 250 * k, rm = 170 * k;
    g.fillStyle = "#1f5d63"; g.beginPath(); g.arc(W / 2, cy, rm, 0, Math.PI * 2); g.fill();
    const cielo = g.createRadialGradient(W / 2, cy - rm * 0.4, 10, W / 2, cy, rm); cielo.addColorStop(0, "#f7d9a8"); cielo.addColorStop(0.6, "#e9a88a"); cielo.addColorStop(1, "#b5718f");
    g.fillStyle = cielo; g.beginPath(); g.arc(W / 2, cy, rm - 10 * k, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(W / 2, cy, rm - 10 * k, 0, Math.PI * 2); g.clip();
    g.fillStyle = "#3f6f4a"; g.fillRect(0, cy + rm * 0.55, W, rm);
    g.fillStyle = "#f6ecd9"; g.beginPath(); g.arc(W / 2, cy, rm, 0, Math.PI * 2); g.fill();
    simbolo(g, W / 2, cy, rm * 1.7);
    g.restore();
    g.lineWidth = 8 * k; g.strokeStyle = "#c9a24a"; g.beginPath(); g.arc(W / 2, cy, rm, 0, Math.PI * 2); g.stroke();
    // letras
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `700 ${150 * k}px Cinzel, Georgia, serif`; tallado(g, "YAXCHÉ", W / 2, 560 * k, "#5a3420", 10 * k);
    g.font = `italic 600 ${78 * k}px 'Cormorant Garamond', Georgia, serif`; tallado(g, "El primer árbol", W / 2, 680 * k, METEPEC.barro);
    // ornamento: línea, flor, línea
    g.fillStyle = "#c9a24a"; g.fillRect(W / 2 - 230 * k, 760 * k, 190 * k, 3 * k); g.fillRect(W / 2 + 40 * k, 760 * k, 190 * k, 3 * k);
    flor(g, W / 2, 761 * k, 22 * k, METEPEC.rosa); hoja(g, W / 2 - 24 * k, 761 * k, 26 * k, Math.PI, METEPEC.verde); hoja(g, W / 2 + 24 * k, 761 * k, 26 * k, 0, METEPEC.verde);
    g.font = `600 ${50 * k}px 'Cormorant Garamond', Georgia, serif`;
    tallado(g, "Yáax che', la ceiba sagrada", W / 2, 850 * k, "#4b3a2c");
    tallado(g, "de los mayas: sus raíces bajan", W / 2, 910 * k, "#4b3a2c");
    tallado(g, "al Xibalbá y sus ramas suben", W / 2, 970 * k, "#4b3a2c");
    tallado(g, "a los trece cielos.", W / 2, 1030 * k, "#4b3a2c");
    g.font = `italic 600 ${50 * k}px 'Cormorant Garamond', Georgia, serif`;
    tallado(g, "Aquí florece como el árbol", W / 2, 1120 * k, METEPEC.barro);
    tallado(g, "de la vida de Metepec.", W / 2, 1180 * k, METEPEC.barro);
    // pie: la isla y el evento
    g.fillStyle = "#c9a24a"; g.fillRect(W / 2 - 160 * k, 1280 * k, 320 * k, 3 * k);
    g.font = `600 ${44 * k}px Cinzel, Georgia, serif`; tallado(g, "ISLA YAXCHÉ", W / 2, 1350 * k, "#5a3420", 8 * k);
    g.font = `italic 600 ${40 * k}px 'Cormorant Garamond', Georgia, serif`; tallado(g, "Wellness Business Summit · Vórtice VR", W / 2, 1420 * k, "#6b4a32");
    simbolo(g, W / 2, 1530 * k, 110 * k);
    g.restore();
  });
}

// Banderola de manta para los faroles (1:2)
export function texBanderola(ligero) {
  const W = ligero ? 160 : 256, H = W * 2;
  return texCanvas(W, H, (g) => {
    const k = W / 256;
    g.fillStyle = "#f4ead8"; g.fillRect(0, 0, W, H);
    g.fillStyle = METEPEC.barro; g.fillRect(0, 0, W, 14 * k);
    g.beginPath(); g.moveTo(0, H - 46 * k); g.lineTo(W / 2, H); g.lineTo(W, H - 46 * k); g.lineTo(W, H); g.lineTo(0, H); g.fill();   // pico de abajo (se corta con alphaMap)
    g.strokeStyle = "#c9a24a"; g.lineWidth = 3 * k; g.strokeRect(12 * k, 26 * k, W - 24 * k, H - 90 * k);
    logoWBS(g, W / 2, 70 * k, W * 0.78, { sub: false });
    flor(g, W / 2, H - 92 * k, 14 * k, METEPEC.rosa); hoja(g, W / 2 - 15 * k, H - 92 * k, 18 * k, Math.PI, METEPEC.verde); hoja(g, W / 2 + 15 * k, H - 92 * k, 18 * k, 0, METEPEC.verde);
  });
}
// Silueta de la banderola (pico abajo): blanco = se ve
export function alfaBanderola() {
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 128; const g = cv.getContext("2d");
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(64, 116); g.lineTo(32, 128); g.lineTo(0, 116); g.fill();
  return new THREE.CanvasTexture(cv);
}

// Papel picado: 6 hojas en un atlas de 3 × 2 (dos con «WELLNESS BUSINESS SUMMIT» calado). Lo blanco del alfa es papel.
export function texPapel(ligero) {
  const CW = ligero ? 128 : 256, CH = Math.round(CW * 1.25), W = CW * 3, H = CH * 2;
  const colores = [METEPEC.rosa, METEPEC.turquesa, METEPEC.amarillo, METEPEC.naranja, METEPEC.verde, METEPEC.morado];
  const hoja1 = (g, i, alfa) => {
    const x0 = (i % 3) * CW, y0 = Math.floor(i / 3) * CH, k = CW / 256;
    g.save(); g.translate(x0, y0);
    g.fillStyle = alfa ? "#fff" : colores[i]; g.fillRect(4 * k, 0, CW - 8 * k, CH - 4 * k);
    if (alfa) {
      g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000";
      // orilla de abajo en picos y fila de agujeros arriba
      for (let x = 4 * k; x < CW; x += 20 * k) { g.beginPath(); g.moveTo(x, CH - 4 * k); g.lineTo(x + 10 * k, CH - 20 * k); g.lineTo(x + 20 * k, CH - 4 * k); g.fill(); }
      for (let x = 22 * k; x < CW - 12 * k; x += 26 * k) { g.beginPath(); g.arc(x, 22 * k, 5 * k, 0, Math.PI * 2); g.fill(); }
      g.lineWidth = 5 * k; g.strokeStyle = "#000"; g.strokeRect(18 * k, 38 * k, CW - 36 * k, CH - 80 * k);
      if (i === 1 || i === 4) {
        g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 ${34 * k}px Cinzel, Georgia, serif`;
        ["WELLNESS", "BUSINESS", "SUMMIT"].forEach((t, j) => g.fillText(t, CW / 2, CH * 0.34 + j * 44 * k, CW - 50 * k));
        for (let j = 0; j < 3; j++) flor(g, CW * (0.3 + j * 0.2), CH * 0.79, 10 * k, "#000", "#000");
      } else if (i === 2 || i === 5) {
        simbolo(g, CW / 2, CH * 0.5, CW * 0.72, "#000");
      } else {
        flor(g, CW / 2, CH * 0.45, 58 * k, "#000", "#000", 8);
        g.globalCompositeOperation = "source-over"; g.fillStyle = "#fff"; g.beginPath(); g.arc(CW / 2, CH * 0.45, 13 * k, 0, Math.PI * 2); g.fill();
        g.globalCompositeOperation = "destination-out";
        [[0.22, 0.24], [0.78, 0.24], [0.22, 0.7], [0.78, 0.7]].forEach(([u, v]) => flor(g, CW * u, CH * v, 20 * k, "#000", "#000", 5));
      }
    }
    g.restore();
  };
  const color = texCanvas(W, H, (g) => { for (let i = 0; i < 6; i++) hoja1(g, i, false); });
  const alfa = texCanvas(W, H, (g) => { for (let i = 0; i < 6; i++) hoja1(g, i, true); });
  alfa.colorSpace = THREE.NoColorSpace;
  return { color, alfa, celdas: [3, 2] };
}

// Flores de Metepec sobre crema (se repite): la cara de las letras monumentales
export function texFlores(ligero) {
  const S = ligero ? 512 : 1024;
  const t = texCanvas(S, S, (g) => {
    const k = S / 1024, r = rnd(11);
    g.fillStyle = "#f3e9d6"; g.fillRect(0, 0, S, S);
    const cols = [METEPEC.rosa, METEPEC.naranja, METEPEC.turquesa, METEPEC.amarillo, METEPEC.morado];
    // guías de enredadera
    g.strokeStyle = METEPEC.verde; g.lineWidth = 6 * k; g.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const y = (i + 0.5) * (S / 7); g.beginPath(); g.moveTo(-20, y);
      for (let x = 0; x <= S + 40; x += 128 * k) g.quadraticCurveTo(x + 64 * k, y + (i % 2 ? 46 : -46) * k, x + 128 * k, y);
      g.stroke();
      for (let x = 30 * k; x < S; x += 64 * k) hoja(g, x, y + (r() - 0.5) * 30 * k, 34 * k, (r() - 0.5) * 2.4 + (r() < 0.5 ? Math.PI : 0), METEPEC.verde);
    }
    for (let i = 0; i < 46; i++) { const x = r() * S, y = r() * S, rr = (24 + r() * 26) * k; [0, S].forEach((dx) => [0, S].forEach((dy) => flor(g, x - dx, y - dy, rr, cols[i % 5], i % 3 ? "#fff3d6" : METEPEC.amarillo, 6 + (i % 3)))); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Letrero de manta para el arco de bienvenida (proporción 7.5:1)
export function texLetrero(ligero, titulo, sub) {
  const W = ligero ? 1024 : 2048, H = Math.round(W / 7.5);
  return texCanvas(W, H, (g) => {
    const k = W / 2048;
    g.fillStyle = "#f4ead8"; g.fillRect(0, 0, W, H);
    g.fillStyle = METEPEC.barro; g.fillRect(0, 0, W, 16 * k); g.fillRect(0, H - 16 * k, W, 16 * k);
    g.strokeStyle = "#c9a24a"; g.lineWidth = 3 * k; g.strokeRect(24 * k, 28 * k, W - 48 * k, H - 56 * k);
    [150 * k, W - 150 * k].forEach((x) => ceiba(g, x, H * 0.8, H * 0.62, "#5a3420"));
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#5a3420";
    g.font = `700 ${H * 0.34}px Cinzel, Georgia, serif`; espaciado(g, titulo, W / 2, H * 0.42, 6 * k);
    g.fillStyle = METEPEC.barro; g.font = `italic 600 ${H * 0.2}px 'Cormorant Garamond', Georgia, serif`; g.fillText(sub, W / 2, H * 0.74);
    [W / 2 - 560 * k, W / 2 + 560 * k].forEach((x, i) => flor(g, x, H * 0.74, 18 * k, i ? METEPEC.turquesa : METEPEC.rosa));
  });
}

// Viga de tzalam de la portada con «WELLNESS BUSINESS SUMMIT» en letras doradas (proporción 14:1)
export function texViga(ligero) {
  const W = ligero ? 1024 : 2048, H = Math.round(W / 14);
  return texCanvas(W, H, (g) => {
    const k = W / 2048, r = rnd(5);
    const fondo = g.createLinearGradient(0, 0, 0, H); fondo.addColorStop(0, "#7a4e2e"); fondo.addColorStop(0.5, "#5e3a22"); fondo.addColorStop(1, "#4a2c19");
    g.fillStyle = fondo; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? "30,15,5" : "150,100,60"},${0.15 + r() * 0.2})`; g.lineWidth = 1 + r() * 2 * k; const y = r() * H; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + (r() - 0.5) * 8, W * 0.6, y + (r() - 0.5) * 8, W, y + (r() - 0.5) * 6); g.stroke(); }
    g.strokeStyle = "#d8b25a"; g.lineWidth = 4 * k; g.strokeRect(14 * k, 12 * k, W - 28 * k, H - 24 * k);
    g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 ${H * 0.56}px Cinzel, Georgia, serif`;
    const oro = g.createLinearGradient(0, H * 0.25, 0, H * 0.8); oro.addColorStop(0, "#fff0b8"); oro.addColorStop(0.5, "#e2b54e"); oro.addColorStop(1, "#a8792a");
    g.fillStyle = "rgba(20,10,0,.55)"; espaciado(g, "WELLNESS BUSINESS SUMMIT", W / 2 + 3 * k, H * 0.54 + 3 * k, 16 * k);
    g.fillStyle = oro; espaciado(g, "WELLNESS BUSINESS SUMMIT", W / 2, H * 0.54, 16 * k);
    [90 * k, W - 90 * k].forEach((x) => { g.fillStyle = "#f6ecd9"; g.beginPath(); g.arc(x, H / 2, H * 0.42, 0, Math.PI * 2); g.fill(); simbolo(g, x, H / 2, H * 0.74); });
  });
}

// Medallón del logo (círculo): crema, aro de oro, ceiba en flor y el nombre
export function texMedallon(ligero) {
  const S = ligero ? 512 : 1024;
  return texCanvas(S, S, (g) => {
    const k = S / 1024, c = S / 2;
    g.fillStyle = "#f6ecd9"; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#c9a24a"; g.lineWidth = 18 * k; g.beginPath(); g.arc(c, c, c - 30 * k, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = METEPEC.barro; g.lineWidth = 6 * k; g.beginPath(); g.arc(c, c, c - 58 * k, 0, Math.PI * 2); g.stroke();
    const cols = [METEPEC.rosa, METEPEC.amarillo, METEPEC.turquesa, METEPEC.naranja];
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; flor(g, c + Math.cos(a) * (c - 30 * k), c + Math.sin(a) * (c - 30 * k), 16 * k, cols[i % 4], "#fff3d6"); }
    simbolo(g, c, c - 60 * k, 560 * k);
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#5a3420";
    g.font = `700 ${62 * k}px Cinzel, Georgia, serif`; espaciado(g, "WELLNESS", c, c + 230 * k, 6 * k);
    g.font = `600 ${44 * k}px Cinzel, Georgia, serif`; espaciado(g, "BUSINESS SUMMIT", c, c + 300 * k, 6 * k);
  });
}

// Remate de barro pintado para lo alto de las torres: flores de Metepec y dos palomas (con transparencia)
export function texCresta(ligero) {
  const W = ligero ? 512 : 1024, H = Math.round(W * 0.62);
  return texCanvas(W, H, (g) => {
    const k = W / 1024, cx = W / 2, base = H - 10 * k;
    const paloma = (x, y, s, dir) => {
      g.save(); g.translate(x, y); g.scale(dir * s, s);
      g.fillStyle = "#fbf5ea"; g.beginPath(); g.ellipse(0, 0, 60, 30, -0.2, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(52, -24, 20, 0, Math.PI * 2); g.fill();
      g.fillStyle = METEPEC.naranja; g.beginPath(); g.moveTo(70, -26); g.lineTo(88, -20); g.lineTo(70, -16); g.fill();
      g.fillStyle = "#2a1a10"; g.beginPath(); g.arc(58, -28, 3.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#efe2cc"; g.beginPath(); g.moveTo(-10, -10); g.quadraticCurveTo(-40, -90, -90, -70); g.quadraticCurveTo(-50, -30, -30, 0); g.fill();
      g.fillStyle = "#fbf5ea"; g.beginPath(); g.moveTo(-50, 5); g.lineTo(-100, 20); g.lineTo(-90, -10); g.fill();
      [[0, 0], [12, 8]].forEach(([dx, dy]) => flor(g, -10 + dx, 5 + dy, 9, dx ? METEPEC.rosa : METEPEC.turquesa));
      g.restore();
    };
    // base de barro (moldura)
    g.fillStyle = METEPEC.barro; g.beginPath(); g.roundRect(W * 0.12, base - 70 * k, W * 0.76, 70 * k, 16 * k); g.fill();
    g.strokeStyle = METEPEC.amarillo; g.lineWidth = 6 * k; g.beginPath(); g.moveTo(W * 0.15, base - 35 * k); g.lineTo(W * 0.85, base - 35 * k); g.stroke();
    // hojas y flores en abanico
    for (let i = 0; i < 9; i++) { const a = Math.PI + 0.25 + (i / 8) * (Math.PI - 0.5); hoja(g, cx, base - 70 * k, 260 * k, a, i % 2 ? METEPEC.verde : "#3f7a3a"); }
    const cols = [METEPEC.rosa, METEPEC.amarillo, METEPEC.turquesa, METEPEC.naranja, METEPEC.morado];
    for (let i = 0; i < 7; i++) { const a = Math.PI + 0.35 + (i / 6) * (Math.PI - 0.7); flor(g, cx + Math.cos(a) * 200 * k, base - 80 * k + Math.sin(a) * 200 * k, 46 * k, cols[i % 5], "#fff3d6", 8); }
    flor(g, cx, base - 250 * k, 80 * k, METEPEC.rosa, METEPEC.amarillo, 10);
    flor(g, cx, base - 250 * k, 40 * k, METEPEC.amarillo, METEPEC.naranja, 8);
    paloma(cx - 290 * k, base - 150 * k, 1.25 * k, 1); paloma(cx + 290 * k, base - 150 * k, 1.25 * k, -1);
  });
}

// Friso de barro pintado para la concha del escenario chico: guía de flores de Metepec con hojas y, al centro,
// una flor grande entre dos pajaritos. Una tira larga (16:1) que recorre el arco de la concha.
export function texFriso(ligero) {
  const W = ligero ? 1536 : 3072, H = W / 16;
  return texCanvas(W, H, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#d07a4e"); gr.addColorStop(1, "#b85f3a");
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = "#f3dcc0"; g.fillRect(0, 0, W, H * 0.06); g.fillRect(0, H * 0.94, W, H * 0.06);
    g.fillStyle = METEPEC.amarillo; g.fillRect(0, H * 0.09, W, H * 0.025); g.fillRect(0, H * 0.885, W, H * 0.025);
    const cx = W / 2, cy = H / 2, hueco = H * 1.5, per = H * 2.2, amp = H * 0.16;
    const yv = (x) => cy + Math.sin((x / per) * Math.PI * 2) * amp;
    // guía (tallo) de lado a lado, sin pasar por el medallón del centro
    g.strokeStyle = "#3f7a3a"; g.lineWidth = H * 0.045; g.lineCap = "round";
    [[0, cx - hueco], [cx + hueco, W]].forEach(([a, b]) => { g.beginPath(); for (let x = a; x <= b; x += 6) (x === a ? g.moveTo(x, yv(x)) : g.lineTo(x, yv(x))); g.stroke(); });
    const cols = [METEPEC.rosa, METEPEC.naranja, METEPEC.morado, METEPEC.turquesa, METEPEC.amarillo];
    let i = 0;
    for (let x = H * 0.55; x < W; x += H * 1.1, i++) {
      if (Math.abs(x - cx) < hueco + H * 0.2) continue;
      const y = yv(x), arriba = i % 2 ? 1 : -1;
      hoja(g, x - H * 0.25, y, H * 0.34, arriba * -0.9 + Math.PI, i % 3 ? METEPEC.verde : "#3f7a3a");
      hoja(g, x + H * 0.25, y, H * 0.34, arriba * 0.9, i % 3 ? "#3f7a3a" : METEPEC.verde);
      flor(g, x, y, H * 0.36, cols[i % 5], i % 5 === 4 ? METEPEC.naranja : METEPEC.amarillo, 8);
      flor(g, x + H * 0.55, yv(x + H * 0.55) - arriba * H * 0.2, H * 0.12, cols[(i + 2) % 5], "#fff3d6", 6);
    }
    // centro: flor grande con dos pajaritos que la miran
    const pajaro = (x, dir) => {
      g.save(); g.translate(x, cy + H * 0.04); g.scale(dir, 1); const s = H / 192;
      g.fillStyle = "#3d74b8"; g.beginPath(); g.ellipse(0, 0, 34 * s, 20 * s, -0.25, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(28 * s, -16 * s, 13 * s, 0, Math.PI * 2); g.fill();
      g.fillStyle = METEPEC.amarillo; g.beginPath(); g.ellipse(-4 * s, 2 * s, 18 * s, 10 * s, -0.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = METEPEC.naranja; g.beginPath(); g.moveTo(40 * s, -18 * s); g.lineTo(54 * s, -13 * s); g.lineTo(40 * s, -10 * s); g.fill();
      g.fillStyle = "#2a1a10"; g.beginPath(); g.arc(32 * s, -19 * s, 2.6 * s, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#2f5a8f"; g.beginPath(); g.moveTo(-28 * s, -4 * s); g.lineTo(-58 * s, -16 * s); g.lineTo(-50 * s, 6 * s); g.fill();
      g.restore();
    };
    hoja(g, cx - H * 0.3, cy + H * 0.1, H * 0.5, Math.PI + 0.3, METEPEC.verde); hoja(g, cx + H * 0.3, cy + H * 0.1, H * 0.5, -0.3, METEPEC.verde);
    flor(g, cx, cy, H * 0.4, METEPEC.rosa, METEPEC.amarillo, 10);
    flor(g, cx, cy, H * 0.2, METEPEC.amarillo, METEPEC.naranja, 8);
    pajaro(cx - H * 0.95, 1); pajaro(cx + H * 0.95, -1);
  });
}

// Remate monumental de barro pintado sobre la pantalla del auditorio: arco rebajado con el sol de Metepec (con cara) al
// centro, dos palomas, guía de flores y hojas. Fuera del arco es transparente. Proporción 5:1.
export function texRemate(ligero) {
  const W = ligero ? 1024 : 2048, H = W / 5;
  return texCanvas(W, H, (g) => {
    const k = W / 2048, cx = W / 2, borde = (x) => H * 0.46 - Math.sin((x / W) * Math.PI) * H * 0.3;   // orilla de arriba
    const arco = () => { g.beginPath(); g.moveTo(0, H); g.lineTo(0, borde(0)); for (let x = 0; x <= W; x += 8) g.lineTo(x, borde(x)); g.lineTo(W, H); g.closePath(); };
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#d8835a"); gr.addColorStop(1, "#b35a37");
    arco(); g.fillStyle = gr; g.fill();
    g.save(); arco(); g.clip();
    // molduras: crema arriba y abajo, filete amarillo
    g.strokeStyle = "#f3dcc0"; g.lineWidth = 16 * k; g.beginPath(); for (let x = 0; x <= W; x += 8) (x ? g.lineTo(x, borde(x) + 8 * k) : g.moveTo(x, borde(x) + 8 * k)); g.stroke();
    g.strokeStyle = METEPEC.amarillo; g.lineWidth = 5 * k; g.beginPath(); for (let x = 0; x <= W; x += 8) (x ? g.lineTo(x, borde(x) + 22 * k) : g.moveTo(x, borde(x) + 22 * k)); g.stroke();
    g.fillStyle = "#f3dcc0"; g.fillRect(0, H - 14 * k, W, 14 * k);
    // guía de hojas y flores siguiendo el arco
    const cols = [METEPEC.rosa, METEPEC.naranja, METEPEC.morado, METEPEC.turquesa, METEPEC.amarillo];
    const yv = (x) => (borde(x) + H) / 2 + 6 * k + Math.sin(x / (90 * k)) * 12 * k;
    g.strokeStyle = "#3f7a3a"; g.lineWidth = 8 * k; g.beginPath(); for (let x = 0; x <= W; x += 6) (x ? g.lineTo(x, yv(x)) : g.moveTo(x, yv(x))); g.stroke();
    let i = 0;
    for (let x = 60 * k; x < W; x += 130 * k, i++) {
      if (Math.abs(x - cx) < 330 * k) continue;
      const y = yv(x), s = 1 - Math.abs(x - cx) / W * 0.5;
      hoja(g, x - 42 * k, y, 56 * k, Math.PI + 0.7, METEPEC.verde); hoja(g, x + 42 * k, y, 56 * k, -0.7, "#3f7a3a");
      flor(g, x, y, 44 * k * s, cols[i % 5], i % 5 === 4 ? METEPEC.naranja : METEPEC.amarillo, 8);
      flor(g, x + 66 * k, y + 30 * k, 16 * k, cols[(i + 2) % 5], "#fff3d6", 6);
    }
    // sol de Metepec con cara
    const sy = H * 0.5, sr = H * 0.22;
    g.fillStyle = METEPEC.amarillo;
    for (let r = 0; r < 16; r++) { const a = (r / 16) * Math.PI * 2; g.save(); g.translate(cx, sy); g.rotate(a); g.beginPath(); g.moveTo(sr * 0.9, -sr * 0.16); g.lineTo(sr * 1.45, 0); g.lineTo(sr * 0.9, sr * 0.16); g.fill(); g.restore(); }
    g.fillStyle = METEPEC.naranja; g.beginPath(); g.arc(cx, sy, sr * 0.98, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#f6c64a"; g.beginPath(); g.arc(cx, sy, sr * 0.84, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#7a4a1e"; g.lineWidth = 6 * k; g.lineCap = "round";
    [-1, 1].forEach((s) => { g.beginPath(); g.arc(cx + s * sr * 0.32, sy - sr * 0.12, sr * 0.14, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); });
    g.beginPath(); g.arc(cx, sy + sr * 0.18, sr * 0.3, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
    g.fillStyle = "rgba(214,51,108,.45)"; [-1, 1].forEach((s) => { g.beginPath(); g.arc(cx + s * sr * 0.5, sy + sr * 0.15, sr * 0.13, 0, Math.PI * 2); g.fill(); });
    // palomas que miran al sol
    const paloma = (x, y, s, dir) => {
      g.save(); g.translate(x, y); g.scale(dir * s, s);
      g.fillStyle = "#fbf5ea"; g.beginPath(); g.ellipse(0, 0, 60, 26, -0.15, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(52, -18, 18, 0, Math.PI * 2); g.fill();
      g.fillStyle = METEPEC.naranja; g.beginPath(); g.moveTo(68, -20); g.lineTo(84, -14); g.lineTo(68, -10); g.fill();
      g.fillStyle = "#2a1a10"; g.beginPath(); g.arc(57, -22, 3.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#efe2cc"; g.beginPath(); g.moveTo(-6, -8); g.quadraticCurveTo(-30, -95, -96, -80); g.quadraticCurveTo(-54, -34, -30, 2); g.fill();
      g.fillStyle = "#fbf5ea"; g.beginPath(); g.moveTo(-50, 4); g.lineTo(-104, 22); g.lineTo(-92, -8); g.fill();
      g.restore();
    };
    paloma(cx - sr * 2.35, sy + sr * 0.1, 1.5 * k, 1); paloma(cx + sr * 2.35, sy + sr * 0.1, 1.5 * k, -1);
    [-1, 1].forEach((s) => { flor(g, cx + s * sr * 3.6, yv(cx + s * sr * 3.6), 40 * k, METEPEC.rosa, METEPEC.amarillo, 10); });
    g.restore();
  });
}
