// Wellness Business Summit: el milagro de las 4:20 (hora de México), dos veces al día, de noche y de tarde.
// Durante minuto y medio el árbol de la vida florece: un haz de luz sube desde su sol, flores de luz salen de la copa,
// el agua se enciende, una aurora cruza el cielo, los venados guardianes llegan al árbol y la gente se detiene a mirar.
// Ritmo (segundos): 0–12 llegan muchas mariposas y te rodean; 12–35 todos levitan poco a poco (tú hasta el sol del árbol);
// 35–68 arriba, brillando; 68–86 bajan despacio; 86–90 las mariposas se van.
// Diez minutos antes, las pantallas de los escenarios hacen la cuenta regresiva. Es un espectáculo visual, nada más.
import * as THREE from "three";
import { texBrillo } from "./mundo.js";

export const DURA = 90;
export const RITMO = { llegan: 12, arriba: 35, baja: 68, abajo: 86 };
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function crearMilagro({ scene, mundo, venados, gente, reloj, ligero, noche = () => 1, alEmpezar, alTerminar }) {
  let t = -1, env = 0, ultimo = null;

  // haz de luz que sube desde el sol del árbol
  const matHaz = new THREE.MeshBasicMaterial({ color: "#ffd98a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const haz = new THREE.Group();
  const h1 = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 6, 300, 28, 1, true), matHaz);
  const matHaz2 = matHaz.clone(); matHaz2.color.set("#fff4d6");
  const h2 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.8, 300, 16, 1, true), matHaz2);
  haz.add(h1, h2); haz.position.set(0, 24 + 150, 0); haz.visible = false; scene.add(haz);

  // flores de luz: suben en espiral desde la copa
  const N = ligero ? 260 : 620, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sem = new Float32Array(N * 4);
  const tonos = ["#ff8fb8", "#ffd36b", "#7ff0e0", "#c9a2ff", "#ffffff"].map((c) => new THREE.Color(c)), cBase = [];
  for (let i = 0; i < N; i++) { sem.set([Math.random() * Math.PI * 2, 2.5 + Math.random() * 6, 9 + Math.random() * 15, Math.random()], i * 4); cBase.push(tonos[i % tonos.length]); }
  const gF = new THREE.BufferGeometry(); gF.setAttribute("position", new THREE.BufferAttribute(pos, 3)); gF.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const matF = new THREE.PointsMaterial({ map: texBrillo("#ffffff"), size: ligero ? 1.3 : 1.1, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const flores = new THREE.Points(gF, matF); flores.frustumCulled = false; flores.visible = false; scene.add(flores);

  // aurora: una cortina de luz en el cielo (va dentro del cielo, que sigue a la cámara)
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128;
  {
    const g = cv.getContext("2d");
    for (let x = 0; x < 512; x += 2) {
      const k = x / 512, a = 0.35 + 0.65 * Math.abs(Math.sin(k * 23) * Math.sin(k * 7 + 1));
      const gr = g.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, "rgba(255,120,200,0)"); gr.addColorStop(0.35, `rgba(200,120,255,${a * 0.6})`);
      gr.addColorStop(0.7, `rgba(90,255,190,${a})`); gr.addColorStop(1, "rgba(90,255,190,0)");
      g.fillStyle = gr; g.fillRect(x, 0, 2, 128);
    }
  }
  const texA = new THREE.CanvasTexture(cv); texA.wrapS = THREE.RepeatWrapping; texA.colorSpace = THREE.SRGBColorSpace;
  const matA = new THREE.MeshBasicMaterial({ map: texA, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const aurora = new THREE.Mesh(new THREE.CylinderGeometry(300, 300, 110, 64, 1, true, -Math.PI * 0.95, Math.PI * 1.9), matA);
  aurora.position.y = 135; aurora.visible = false; mundo.cielo.add(aurora);

  function iniciar() {
    if (t >= 0) return;
    t = 0; haz.visible = flores.visible = aurora.visible = true;
    venados?.reunir?.(true); gente?.contemplar?.(true);
    alEmpezar?.();
  }
  function terminar() {
    t = -1; env = 0; haz.visible = flores.visible = aurora.visible = false;
    venados?.reunir?.(false); gente?.contemplar?.(false);
    alTerminar?.();
  }

  return {
    iniciar,
    get activo() { return t >= 0; },
    get brillo() { return env; },
    get tiempo() { return t; },
    // cuánto levitan todos (0 a 1) y si ya van bajando
    get levita() { return t < 0 ? 0 : suave(RITMO.llegan, RITMO.arriba, t) * (1 - suave(RITMO.baja, RITMO.abajo, t)); },
    get bajando() { return t >= RITMO.baja; },
    update(dt, tiempo) {
      // ¿ya son las 4:20? (a. m. o p. m.)
      const h = reloj.ahora(), h12 = h % 12, min = Math.floor((h % 1) * 60), clave = Math.floor(h);
      if (Math.floor(h12) === 4 && min === 20 && ultimo !== clave && t < 0) { ultimo = clave; iniciar(); }
      // la cuenta regresiva en las pantallas
      const falta = ((((4 + 20 / 60) - h12) % 12) + 12) % 12 * 3600;   // segundos
      if (t >= 0) mundo.evento.anuncio = { titulo: "✨ El árbol de la vida florece", sub: "Son las 4:20 en el Wellness Business Summit" };
      else if (falta <= 600) mundo.evento.anuncio = { titulo: "El milagro del árbol", sub: `Empieza en ${Math.floor(falta / 60)}:${String(Math.floor(falta % 60)).padStart(2, "0")} · junto al árbol de la vida` };
      else mundo.evento.anuncio = null;
      if (t < 0) return;

      t += dt;
      env = suave(0, 5, t) * (1 - suave(DURA - 8, DURA, t));
      const k = 0.25 + 0.75 * noche();   // de día el haz es más tenue (con cielo claro se veía como un pilar blanco)
      matHaz.opacity = env * 0.22 * k * (0.85 + 0.15 * Math.sin(tiempo * 3)); matHaz2.opacity = env * 0.5 * k;
      matA.opacity = env * 0.75; texA.offset.x += dt * 0.015;
      for (let i = 0; i < N; i++) {
        const a = sem[i * 4], r0 = sem[i * 4 + 1], y0 = sem[i * 4 + 2], s = sem[i * 4 + 3];
        const vida = (t * 0.09 + s) % 1, r = r0 + vida * 9, ang = a + vida * 3 + tiempo * 0.25;
        pos[i * 3] = Math.cos(ang) * r; pos[i * 3 + 1] = y0 + vida * 34; pos[i * 3 + 2] = Math.sin(ang) * r * 0.75;
        const b = env * (0.45 + 0.55 * noche()) * Math.sin(vida * Math.PI);   // aparece y se apaga; de día más tenue (con mezcla aditiva, oscuro = invisible)
        col[i * 3] = cBase[i].r * b; col[i * 3 + 1] = cBase[i].g * b; col[i * 3 + 2] = cBase[i].b * b;
      }
      gF.attributes.position.needsUpdate = true; gF.attributes.color.needsUpdate = true;
      if (t > DURA) terminar();
    },
  };
}
