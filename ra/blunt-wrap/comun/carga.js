// Pantalla "Cargando la magia…": un vórtice de destellos, pétalos y hojitas que giran hacia un núcleo de luz,
// con el avance y frases que cambian. carga(color, imagenes) → { avance(0..1), listo() }
export function carga(color = "#ff8fc4", imgs = [], frases = []) {
  const el = document.createElement("div"); el.id = "carga";
  el.innerHTML = `<canvas></canvas><div class="txt"><b>Cargando la magia</b><span class="frase"></span><div class="barra"><i></i></div></div>`;
  document.body.appendChild(el);
  const cv = el.querySelector("canvas"), g = cv.getContext("2d"), bar = el.querySelector(".barra i"), fr = el.querySelector(".frase");
  const dpr = Math.min(2, devicePixelRatio || 1);
  const fit = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
  fit(); addEventListener("resize", fit);
  const pics = imgs.map(src => { const i = new Image(); i.src = src; return i; });
  const P = Array.from({ length: 140 }, () => nuevo(true));
  function nuevo(inicio) {
    return { a: Math.random() * 6.28, r: inicio ? Math.random() : 1 + Math.random() * .3, s: .4 + Math.random() * 1, k: Math.random(),
      img: Math.random() < .35 && pics.length ? pics[(Math.random() * pics.length) | 0] : null, rot: Math.random() * 6, vr: (Math.random() - .5) * 4 };
  }
  let shown = 0, target = 0, fi = 0, vivo = true, t0 = performance.now();
  const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * .18 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  function frame(now) {
    if (!vivo) return;
    const t = (now - t0) / 1000, W = cv.width, H = cv.height, cx = W / 2, cy = H * .42, R = Math.min(W, H) * .42;
    g.fillStyle = "rgba(8,3,8,.32)"; g.fillRect(0, 0, W, H);
    // núcleo
    const pulse = 1 + Math.sin(t * 4) * .08, core = g.createRadialGradient(cx, cy, 0, cx, cy, R * .35 * pulse);
    core.addColorStop(0, "rgba(255,255,255,.95)"); core.addColorStop(.18, color + "cc"); core.addColorStop(1, "rgba(0,0,0,0)");
    g.globalCompositeOperation = "lighter"; g.fillStyle = core; g.beginPath(); g.arc(cx, cy, R * .4, 0, 7); g.fill();
    // anillos que giran
    g.lineWidth = 2 * dpr;
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = i === 1 ? "rgba(140,220,120,.5)" : color + "88";
      g.beginPath(); g.ellipse(cx, cy, R * (.5 + i * .14), R * (.18 + i * .05), t * (i % 2 ? -.6 : .8), t * 2 + i, t * 2 + i + 4.2); g.stroke();
    }
    // partículas en espiral hacia el centro
    for (const p of P) {
      p.r -= .0035 * (1 + (1 - p.r) * 3); p.a += .025 / Math.max(.15, p.r); p.rot += p.vr * .016;
      if (p.r < .05) Object.assign(p, nuevo(false));
      const x = cx + Math.cos(p.a) * p.r * R * 1.3, y = cy + Math.sin(p.a) * p.r * R * .55, sz = (6 + p.s * 10) * dpr * (.4 + p.r * .8);
      const al = Math.min(1, p.r * 2.5) * Math.min(1, (1.2 - p.r) * 3);
      if (p.img && p.img.complete) {
        g.globalCompositeOperation = "source-over"; g.globalAlpha = al;
        g.save(); g.translate(x, y); g.rotate(p.rot); g.drawImage(p.img, -sz * 1.4, -sz * 1.4, sz * 2.8, sz * 2.8); g.restore();
      } else {
        g.globalCompositeOperation = "lighter"; g.globalAlpha = al * (.6 + .4 * Math.sin(t * 9 + p.k * 20));
        g.fillStyle = p.k < .45 ? "#fff" : p.k < .75 ? color : "#9be07a"; star(x, y, sz * .8);
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    shown += (target - shown) * .08; bar.style.width = (shown * 100).toFixed(1) + "%";
    if (frases.length && Math.floor(t / 1.6) !== fi) { fi = Math.floor(t / 1.6); fr.textContent = frases[fi % frases.length]; }
    requestAnimationFrame(frame);
  }
  if (frases.length) fr.textContent = frases[0];
  requestAnimationFrame(frame);
  return {
    avance(p) { target = Math.max(target, Math.min(1, p)); },
    listo() { target = 1; el.classList.add("fuera"); setTimeout(() => { vivo = false; el.remove(); }, 900); },
  };
}
