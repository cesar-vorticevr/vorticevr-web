// Wellness Business Summit: luz de más calidad.
// - Reflejos del cielo (scene.environment): un cielo chico con el degradado del momento del día (y un brillo donde está el sol)
//   se pasa por PMREM cada vez que cambia el color. La piedra, el agua y los modelos lo reflejan y toman luz de ambiente
//   de verdad (antes solo la luz de hemisferio, que aplana todo). Va en compu y en celular (cuesta casi nada).
// - En compu: sombra suave de contacto (GTAO: donde dos piezas se tocan, rincones, bajo las cosas) y un ajuste de color
//   tipo cine (contraste, saturación, viñeta suave). En celular no, por rendimiento.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const COLOR = {
  uniforms: { tDiffuse: { value: null }, contraste: { value: 1.06 }, saturacion: { value: 1.1 }, vineta: { value: 0.22 }, calido: { value: 0.025 } },
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float contraste, saturacion, vineta, calido; varying vec2 vUv;
    void main() {
      // (13 dic 2026) también hace lo del OutputPass (tono ACES y sRGB, que three pone al dibujar a la pantalla): un pase menos
      gl_FragColor = texture2D(tDiffuse, vUv);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec4 c = gl_FragColor;
      vec3 col = (c.rgb - 0.5) * contraste + 0.5;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, saturacion);
      col += vec3(calido, calido * 0.35, -calido) * smoothstep(0.35, 1.0, l);   // luces un poco más cálidas
      float d = distance(vUv, vec2(0.5)); col *= 1.0 - vineta * smoothstep(0.35, 0.85, d);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

export function crearLuz({ renderer, scene, camera, alta }) {
  // ---------- cielo para los reflejos ----------
  const envScene = new THREE.Scene();
  const uCielo = { hor: { value: new THREE.Color() }, medio: { value: new THREE.Color() }, alto: { value: new THREE.Color() }, suelo: { value: new THREE.Color("#b9a98e") }, dirSol: { value: new THREE.Vector3(0, 1, 0) }, colSol: { value: new THREE.Color() }, k: { value: 0.45 } };
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: uCielo,
    vertexShader: "varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 hor, medio, alto, suelo, dirSol, colSol; uniform float k; varying vec3 vD;
      void main() {
        float y = vD.y;
        vec3 c = y > 0.0 ? mix(mix(hor, medio, smoothstep(0.0, 0.25, y)), alto, smoothstep(0.25, 0.9, y)) : mix(hor, suelo, smoothstep(0.0, 0.3, -y));
        float s = max(dot(vD, dirSol), 0.0);
        c += colSol * (pow(s, 64.0) * 6.0 + pow(s, 6.0) * 0.35);
        gl_FragColor = vec4(c * k, 1.0);
      }`,
  })));
  const pmrem = new THREE.PMREMGenerator(renderer);
  let rt = null, tEnv = 99;
  const previo = { hor: new THREE.Color(-1, 0, 0), sol: new THREE.Vector3() };
  function rehacerEnv() {
    // (12 dic 2026, César: en el visor se trababa y parpadeaba) en three 0.160 el PMREM se dibuja con las cámaras del visor si
    // estás en VR: salía un cuadro roto y una pausa cada vez que cambiaba el color del cielo. Se apaga el XR mientras se calcula.
    const xr = renderer.xr.enabled; renderer.xr.enabled = false;
    const nuevo = pmrem.fromScene(envScene, 0.02);
    renderer.xr.enabled = xr;
    if (rt) rt.dispose();
    rt = nuevo; scene.environment = rt.texture;
  }

  // ---------- compu: sombra de contacto y color ----------
  let composer = null, gtao = null;
  if (alta) {
    const tam = renderer.getDrawingBufferSize(new THREE.Vector2());
    const destino = new THREE.WebGLRenderTarget(tam.x, tam.y, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, destino);
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, tam.x, tam.y);
    gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    gtao.blendIntensity = 0.9;
    // la sombra de contacto no ve los brillos (sprites y planos transparentes sin profundidad): si no, salía un cuadro oscuro
    // alrededor del halo del sol del árbol y del aura del recorrido
    const ocultar = gtao.overrideVisibility.bind(gtao);
    gtao.overrideVisibility = () => {
      ocultar();
      // (14 dic 2026, César: las mariposas salían como un cuadrado negro) tampoco ve lo transparente con recorte (alas de las mariposas):
      // su material de profundidad no recorta y las veía como cuadros completos
      scene.traverse((o) => { const m = o.material; if (o.isSprite || o.isPoints || (m && !Array.isArray(m) && m.transparent)) o.visible = false; });
    };
    composer.addPass(gtao);
    composer.addPass(new ShaderPass(COLOR));   // con el tono y el sRGB adentro (antes OutputPass aparte)
  }

  const ajustes = { uCielo, gtao, rehacer: () => { tEnv = 99; previo.hor.setRGB(-1, 0, 0); } };
  return {
    ajustes,
    get alta() { return !!composer; },
    // colores del cielo del momento (los mismos de ciclo.js) y la dirección y color del sol (o de la luna)
    cielo(hor, medio, alto, dirSol, colSol, dt) {
      tEnv += dt;
      const cambio = Math.abs(hor.r - previo.hor.r) + Math.abs(hor.g - previo.hor.g) + Math.abs(hor.b - previo.hor.b) + previo.sol.distanceTo(dirSol);
      if (tEnv < (renderer.xr.isPresenting ? 90 : 1) || cambio < 0.02) return;   // en VR casi nunca (cada rehecho cuesta un cuadro y en el visor se notaba)
      tEnv = 0; previo.hor.copy(hor); previo.sol.copy(dirSol);
      uCielo.hor.value.copy(hor); uCielo.medio.value.copy(medio); uCielo.alto.value.copy(alto);
      uCielo.dirSol.value.copy(dirSol).normalize(); uCielo.colSol.value.copy(colSol);
      rehacerEnv();
    },
    tam(w, h) {
      if (!composer) return;
      const pr = renderer.getPixelRatio();
      composer.setPixelRatio(pr); composer.setSize(w, h);
    },
    // si va lento, apaga la sombra de contacto (lo que más cuesta) antes de bajar la resolución
    aligerar() { if (gtao && gtao.enabled) { gtao.enabled = false; return true; } return false; },
    render() { if (composer) composer.render(); else renderer.render(scene, camera); },
  };
}
