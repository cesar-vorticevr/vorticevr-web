// Reflectores de noche (13 dic 2026, César: "luces de esas que apuntan al cielo, que se vean atrás del auditorio para llamar la
// atención"): 6 haces de luz que salen de detrás del auditorio WBS (entre la fachada y el mar) y se cruzan en el cielo, barriendo
// despacio. Se encienden al atardecer y brillan de noche. Cada haz es un cono abierto con un sombreador: más brillante en el centro
// y al pie, se desvanece hacia arriba y en las orillas. Aditivos, sin sombra ni profundidad: casi no cuestan.
import * as THREE from "three";
import { AUD } from "./mundo.js";

export function crearReflectores(scene, { ligero = false } = {}) {
  const ALTO = 260;
  const geo = new THREE.CylinderGeometry(7, 0.45, ALTO, ligero ? 16 : 24, 1, true).translate(0, ALTO / 2, 0);
  const uniforms = { uI: { value: 0 }, uC: { value: new THREE.Color("#fff1d6") } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
      void main() { vY = position.y / ${ALTO.toFixed(1)}; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uI; uniform vec3 uC; varying float vY; varying vec3 vN; varying vec3 vV;
      void main() { float borde = pow(abs(dot(normalize(vN), normalize(vV))), 2.2); float a = borde * pow(1.0 - vY, 1.6) * (0.35 + 0.65 * exp(-vY * 9.0)); gl_FragColor = vec4(uC * a * uI, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  // de dónde salen: detrás de la fachada del auditorio, en abanico
  const base = [-34, -20, -7, 7, 20, 34].map((x, i) => ({ x: AUD.x + x, z: AUD.fondo - 9 - Math.abs(x) * 0.08, fase: i * 1.1, inc: 0.32 + (i % 3) * 0.06, lado: i < 3 ? -1 : 1 }));
  const haces = base.map((b) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(b.x, -2, b.z); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m);
    return { m, ...b };
  });
  // el resplandor al pie de cada haz (un solo Points)
  const gP = new THREE.BufferGeometry(); gP.setAttribute("position", new THREE.BufferAttribute(new Float32Array(base.flatMap((b) => [b.x, 1, b.z])), 3));
  const cv = document.createElement("canvas"); cv.width = cv.height = 64; { const g = cv.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,235,200,.6)"); gr.addColorStop(1, "rgba(255,220,170,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const matP = new THREE.PointsMaterial({ map: tex, size: 9, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const pies = new THREE.Points(gP, matP); pies.visible = false; scene.add(pies);
  return {
    // noche: 0 (día) a 1 (noche cerrada); se prenden desde el atardecer
    update(dt, t, noche) {
      const k = THREE.MathUtils.smoothstep(noche, 0.3, 0.85), on = k > 0.01;
      pies.visible = on; matP.opacity = k * 0.9; uniforms.uI.value = k * (ligero ? 0.5 : 0.42);
      for (const h of haces) {
        h.m.visible = on; if (!on) continue;
        // barren de lado a lado y hacia adelante y atrás; los de cada lado se cruzan con los del otro
        const s = t * 0.16 + h.fase;
        h.m.rotation.set(-0.12 + Math.sin(s * 0.7) * 0.2, 0, h.lado * (-h.inc + Math.sin(s) * 0.45));
      }
    },
  };
}
