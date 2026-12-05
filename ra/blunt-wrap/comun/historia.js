// Historia de los Double Platinum Cones (Strawberry Kiwi, Chocolate, Blueberry Burst, Grape): la misma de Rose, con la fruta de cada sabor.
//  0.0  Pilar de luz del empaque, onda y chispas.
//  0.6  Brota la "semilla" (una fruta chica) con un remolino de hojas y pedacitos de fruta.
//  2.6  ¡Explota! Golpe de luz y aparece la fruta grande (el héroe); frutitas 3D la orbitan y un círculo mágico gira detrás.
//  3.2  Suben DOS conos cafés que giran uno alrededor del otro y sobre sí mismos.
//  4.8  Se llenan: un río de fruta, hierba y hojas verdes baja en espiral del héroe a cada cono.
// 10.0  ¡Llenos! Golpe, fuentes y humo; los conos dejan de girar y se cruzan en X (uno adelante, otro atrás).
// 10.6  Aparece el logo 3D; las frutitas se van a orbitarlo con anillos de fruta y hierba.
// 15.0  Todo gira y regresa al empaque.
// historia(cfg) → { build, LOOP, ACORDES, ARCHIVOS }
//  cfg = { semilla: {url, size, rotX}, heroe: {url, size, rotX, gira}, satelites: [{url, size, gira}], bits: ["fresa", "kiwi", …],
//          pal: [colores del sabor], acento, specks: ["#…"], acordes }
//          gira = vueltas por segundo (rad/s) de frente, como rehilete, para remolinos planos de chocolate
import { THREE, TEX, model, wideEnd, loadTex, seg, ease, out, back, elastic, rnd } from "./motor.js";

const GREEN = [0x1b5e20, 0x2e7d32, 0x43a047, 0x66bb6a, 0x9ccc65, 0xc5e1a5, 0x76ff03, 0xb2ff59, 0x00c853, 0x7cb342, 0x558b2f, 0x33691e];
const LIME = [0xb2ff59, 0x76ff03, 0xccff90, 0x69f0ae];
const pick = a => a[(Math.random() * a.length) | 0];
const CONO = "../comun/cono-cafe.glb", LOGO_GLB = "../comun/logo.glb", HOJA = "../rose/hoja.webp";

// ---------- pedacitos de fruta dibujados (con su color; nada de bolitas lisas) ----------
const DIBUJOS = {
  fresa(g, s) {   // fresita con semillas y su corona verde
    const c = s / 2;
    const gr = g.createRadialGradient(c - s * .1, s * .45, s * .02, c, s * .55, s * .42); gr.addColorStop(0, "#ff7b8a"); gr.addColorStop(.6, "#e3203b"); gr.addColorStop(1, "#9c0e22");
    g.fillStyle = gr; g.beginPath(); g.moveTo(c, s * .93);
    g.bezierCurveTo(s * .12, s * .7, s * .08, s * .3, s * .3, s * .26); g.quadraticCurveTo(c, s * .2, s * .7, s * .26);
    g.bezierCurveTo(s * .92, s * .3, s * .88, s * .7, c, s * .93); g.fill();
    g.fillStyle = "#ffe58a";
    for (let i = 0; i < 22; i++) { const x = s * (.24 + Math.random() * .52), y = s * (.34 + Math.random() * .46); if (Math.abs(x - c) > (s * .93 - y) * .62) continue; g.beginPath(); g.ellipse(x, y, s * .012, s * .022, 0, 0, 7); g.fill(); }
    g.fillStyle = "#3fa535";
    for (let i = 0; i < 6; i++) { g.save(); g.translate(c, s * .24); g.rotate(-Math.PI / 2 + (i - 2.5) * .5); g.beginPath(); g.ellipse(s * .12, 0, s * .13, s * .04, 0, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.ellipse(s * .36, s * .42, s * .05, s * .1, -.4, 0, 7); g.fill();
  },
  kiwi(g, s) {    // rodaja de kiwi
    const c = s / 2;
    g.fillStyle = "#7a5a2c"; g.beginPath(); g.arc(c, c, s * .47, 0, 7); g.fill();
    const gr = g.createRadialGradient(c, c, s * .08, c, c, s * .43); gr.addColorStop(0, "#f4ffd0"); gr.addColorStop(.3, "#a8e04a"); gr.addColorStop(1, "#5fae22");
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, s * .43, 0, 7); g.fill();
    g.strokeStyle = "rgba(240,255,200,.55)"; g.lineWidth = 1.5;
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; g.beginPath(); g.moveTo(c + Math.cos(a) * s * .1, c + Math.sin(a) * s * .1); g.lineTo(c + Math.cos(a) * s * .4, c + Math.sin(a) * s * .4); g.stroke(); }
    g.fillStyle = "#1c1408";
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 + Math.random() * .1, r = s * (.17 + Math.random() * .04); g.beginPath(); g.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, s * .018, s * .032, a, 0, 7); g.fill(); }
    g.fillStyle = "#f6ffe0"; g.beginPath(); g.ellipse(c, c, s * .1, s * .07, .3, 0, 7); g.fill();
  },
  choco(g, s) {   // gota de chocolate con brillo
    const c = s / 2, gr = g.createLinearGradient(0, 0, s, s); gr.addColorStop(0, "#8a4a22"); gr.addColorStop(1, "#3a1a08");
    g.fillStyle = gr; g.beginPath(); g.moveTo(c, s * .06);
    g.bezierCurveTo(s * .62, s * .32, s * .86, s * .5, s * .82, s * .68); g.arc(c, s * .66, s * .32, .06, Math.PI - .06); g.bezierCurveTo(s * .14, s * .5, s * .38, s * .32, c, s * .06); g.fill();
    g.fillStyle = "rgba(255,225,190,.55)"; g.beginPath(); g.ellipse(s * .4, s * .6, s * .06, s * .13, .35, 0, 7); g.fill();
  },
  trozo(g, s) {   // trozo de tableta de chocolate
    g.save(); g.translate(s / 2, s / 2); g.rotate(.2);
    g.fillStyle = "#4a240e"; g.beginPath(); g.roundRect(-s * .38, -s * .3, s * .76, s * .6, s * .06); g.fill();
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = -s * .34 + i * s * .233, y = -s * .26 + j * s * .27;
      g.fillStyle = "#6b3818"; g.beginPath(); g.roundRect(x, y, s * .2, s * .23, s * .03); g.fill();
      g.fillStyle = "rgba(255,210,170,.3)"; g.fillRect(x + 3, y + 3, s * .2 - 6, 3);
    }
    g.restore();
  },
  mora(g, s) {    // mora azul con su estrellita arriba
    const c = s / 2, gr = g.createRadialGradient(s * .38, s * .36, s * .03, c, c, s * .46); gr.addColorStop(0, "#9fc2ff"); gr.addColorStop(.35, "#3a5fd8"); gr.addColorStop(1, "#1a2470");
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, s * .44, 0, 7); g.fill();
    g.fillStyle = "rgba(190,210,255,.25)"; g.beginPath(); g.arc(c, c, s * .44, 0, 7); g.fill();
    g.fillStyle = "#16184a"; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? s * .05 : s * .12; g.lineTo(c + Math.cos(a) * r, s * .28 + Math.sin(a) * r * .7); }
    g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(s * .33, s * .42, s * .05, s * .09, -.5, 0, 7); g.fill();
  },
  uva(g, s) {     // uva morada ovalada con rocío
    const c = s / 2, gr = g.createRadialGradient(s * .4, s * .38, s * .03, c, c * 1.05, s * .45); gr.addColorStop(0, "#e2b8ff"); gr.addColorStop(.35, "#8a3fd6"); gr.addColorStop(1, "#3a0d6e");
    g.fillStyle = gr; g.beginPath(); g.ellipse(c, c * 1.06, s * .36, s * .43, 0, 0, 7); g.fill();
    g.strokeStyle = "#5b3a1a"; g.lineWidth = s * .04; g.lineCap = "round"; g.beginPath(); g.moveTo(c, s * .14); g.quadraticCurveTo(c + s * .04, s * .06, c + s * .1, s * .03); g.stroke();
    g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(s * .37, s * .4, s * .05, s * .11, -.4, 0, 7); g.fill();
    g.fillStyle = "rgba(255,255,255,.55)"; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(s * (.5 + Math.random() * .15), s * (.55 + Math.random() * .25), s * .02, 0, 7); g.fill(); }
  },
};
const lienzo = (name, size = 128) => { const c = document.createElement("canvas"); c.width = c.height = size; DIBUJOS[name](c.getContext("2d"), size); return c; };
export const bitURL = name => lienzo(name, 160).toDataURL();   // para la pantalla de carga
const bitTex = name => { const t = new THREE.CanvasTexture(lienzo(name)); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function historia(cfg) {
  const sats = cfg.satelites || [];
  const ARCHIVOS = [...new Set([cfg.semilla.url, cfg.heroe.url, ...sats.map(s => s.url), CONO, LOGO_GLB])];
  const PAL = [0xffffff, ...cfg.pal], ACC = cfg.acento;
  const acc = new THREE.Color(ACC);

  async function build(ctx) {
    const { root } = ctx, S = ctx.sonido;
    const [semilla, heroe, cono, logo, leafTex, ...satModels] = await Promise.all([
      model(cfg.semilla.url, cfg.semilla.size || .62, { center: true }),
      model(cfg.heroe.url, cfg.heroe.size || 1, { center: true }),
      model(CONO, 1.4, { center: true, upright: true }),
      model(LOGO_GLB, 1.15, { center: true }),
      loadTex(HOJA),
      ...sats.map(s => model(s.url, s.size || .22, { center: true })),
    ]);
    const V = (x, y, z) => new THREE.Vector3(x, y, z);

    // ---------- lugares (1 = ancho del empaque; y arriba, z hacia la cámara) ----------
    const HERO = V(0, .72, .62), LOGO = V(0, 1.85, .35), CONE_Y = -.85, CONE_Z = .6;
    const heroPivot = new THREE.Group(); heroPivot.position.copy(HERO); heroPivot.add(heroe); heroe.rotation.x = cfg.heroe.rotX ?? .3; root.add(heroPivot);
    const seedPivot = new THREE.Group(); seedPivot.position.copy(HERO); seedPivot.add(semilla); semilla.rotation.x = cfg.semilla.rotX ?? .2; root.add(seedPivot);
    const logoPivot = new THREE.Group(); logoPivot.position.copy(LOGO); logoPivot.add(logo); root.add(logoPivot);

    // frutitas 3D que orbitan al héroe y luego al logo
    const N_SAT = sats.length ? 7 : 0;
    const satList = Array.from({ length: N_SAT }, (_, i) => {
      const m = satModels[i % satModels.length].clone(true), g = new THREE.Group(); g.add(m); root.add(g);
      return { g, a0: i / N_SAT * Math.PI * 2, spin: V(rnd(-1.5, 1.5), rnd(-2, 2), rnd(-1, 1)), k: rnd(.8, 1.2), gira: sats[i % sats.length].gira, tilt: rnd(-.35, .35), ph: rnd(0, 6) };
    });

    // ---------- dos conos ----------
    const we = wideEnd(cono);
    if (we.dir < 0) cono.rotation.x = Math.PI;
    const H = we.h, R_TOP = Math.max(we.top, we.bot), R_BOT = Math.min(we.top, we.bot);
    const shellMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { level: { value: 0 }, time: { value: 0 }, power: { value: 0 }, flash: { value: 0 }, acc: { value: new THREE.Vector3(acc.r, acc.g, acc.b) } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float level, time, power, flash; uniform vec3 acc; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          float y = vUv.y, fres = pow(1. - abs(dot(vN, vV)), 2.), below = step(y, level);
          float band = exp(-pow((y - level) * 26., 2.));
          float swirl = .5 + .5 * sin(vUv.x * 50.3 + y * 22. - time * 7.);
          vec3 green = vec3(.35, 1., .35), gold = vec3(1., .85, .5);
          vec3 c = mix(green, acc, .5 + .5 * sin(y * 9. - time * 3.)) * below * (.3 + .6 * fres) * (.5 + .7 * swirl);
          c += gold * band * 1.8 * step(.01, level);
          c += vec3(.8, 1., .85) * flash * (.5 + fres);
          gl_FragColor = vec4(c * power, 1.);
        }`,
    });
    const shellGeo = new THREE.LatheGeometry([V(R_BOT * 1.08 + .005, -H / 2, 0), V(R_TOP * 1.06, H / 2, 0)].map(v => new THREE.Vector2(v.x, v.y)), 48);
    const herbTex = (() => {
      const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
      g.fillStyle = "#2f5a1f"; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1100; i++) {
        g.fillStyle = Math.random() < .1 ? pick(cfg.specks) : pick(["#6d9a42", "#86b357", "#4f7430", "#a8c86a", "#3f6b26", "#9bd35a", "#5b8a2c", "#c2e07a"]);
        g.save(); g.translate(Math.random() * 256, Math.random() * 256); g.rotate(Math.random() * 6);
        g.fillRect(-rnd(1, 5), -rnd(1, 2.5), rnd(2, 10), rnd(2, 5)); g.restore();
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
    })();
    const domePts = []; for (let i = 12; i >= 0; i--) { const a = i / 12 * Math.PI / 2; domePts.push(new THREE.Vector2(Math.sin(a) * R_TOP * .93, Math.cos(a) * R_TOP * .75)); }
    const domeGeo = new THREE.LatheGeometry(domePts, 32), domeMat = new THREE.MeshStandardMaterial({ map: herbTex, roughness: .9 });

    const ORB_R = .34;
    const CONES = [{ a0: Math.PI }, { a0: 0 }].map((c, i) => {
      const pivot = new THREE.Group(), model3d = i ? cono.clone(true) : cono, spin = new THREE.Group();
      spin.add(model3d); pivot.add(spin);
      const shell = new THREE.Mesh(shellGeo, shellMat); shell.renderOrder = 15; pivot.add(shell);
      const dome = new THREE.Mesh(domeGeo, domeMat); dome.position.y = H / 2 - .01; pivot.add(dome);
      const mouthMark = new THREE.Object3D(); mouthMark.position.y = H / 2 + .02; pivot.add(mouthMark);
      root.add(pivot);
      return { ...c, pivot, spin, dome, mouthMark, mouth: V(0, 0, 0), base: V(0, 0, 0) };
    });
    const updMouths = () => { root.updateMatrixWorld(); for (const c of CONES) { c.mouthMark.getWorldPosition(c.mouth); root.worldToLocal(c.mouth); } };

    // ---------- luces, haces, círculo mágico ----------
    const glowTex = TEX.glow(), rayTex = TEX.ray(), ringTex = TEX.ring(), sigilTex = TEX.sigil();
    const sprite = (color, size) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
      s.scale.setScalar(size); s.renderOrder = 5; root.add(s); return s;
    };
    const heroGlow = sprite(ACC, 2.1); heroGlow.position.copy(HERO).add(V(0, 0, -.25));
    const logoGlow = sprite(cfg.pal[0], 2.4); logoGlow.position.copy(LOGO).add(V(0, 0, -.2));
    const mouthGlows = CONES.map(() => sprite(0xc8ffb0, .9));
    const baseGlow = sprite(0x9cff7a, 2.6); baseGlow.position.set(0, CONE_Y - H / 2, CONE_Z);

    const pillar = new THREE.Group(); pillar.position.set(0, -.2, .3); root.add(pillar);
    for (let i = 0; i < 2; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(.55, 1), new THREE.MeshBasicMaterial({ map: rayTex, color: i ? 0xb8ff9c : cfg.pal[1], blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      p.geometry.translate(0, .5, 0); p.rotation.y = i * Math.PI / 2; p.renderOrder = 6; pillar.add(p);
    }
    const rays = (pos, n, len, color) => {
      const g = new THREE.Group(); g.position.copy(pos); root.add(g);
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(.26, len), new THREE.MeshBasicMaterial({ map: rayTex, color: i % 3 ? color : 0xb8ff9c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
        m.geometry.translate(0, len / 2, 0); m.rotation.z = i / n * Math.PI * 2; m.scale.x = rnd(.6, 1.5); m.userData.k = rnd(.5, 1); m.renderOrder = 4;
        g.add(m);
      }
      return g;
    };
    const heroRays = rays(HERO.clone().add(V(0, 0, -.35)), 16, 1.7, ACC);
    const logoRays = rays(LOGO.clone().add(V(0, 0, -.3)), 20, 1.4, cfg.pal[0]);
    const setRays = (g, a, now) => g.children.forEach((m, i) => { m.material.opacity = a * m.userData.k * (.55 + .45 * Math.sin(now * 2.3 + i * 1.7)); m.scale.y = .8 + .35 * Math.sin(now * 1.7 + i); });
    const backSigil = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: sigilTex, color: ACC, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    backSigil.position.copy(HERO).add(V(0, 0, -.4)); backSigil.renderOrder = 3; root.add(backSigil);
    const mouthRings = CONES.map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex, color: 0xd0ffc0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 21; root.add(m); return m; });
    const sheen = new THREE.Mesh(new THREE.PlaneGeometry(.14, 1.2), new THREE.MeshBasicMaterial({ map: TEX.streak(), color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    sheen.rotation.z = -.4; sheen.renderOrder = 22; root.add(sheen);

    // ---------- partículas ----------
    const bitSw = cfg.bits.map(b => ctx.swarm({ map: bitTex(b), count: 160, face: "libre", alphaTest: .1 }));
    const bit = o => pick(bitSw).emit({ ...o, color: 0xffffff });
    const leaves = ctx.swarm({ map: leafTex, count: 80, face: "libre", alphaTest: .08 });
    const weed = ctx.swarm({ map: TEX.leaf7(), count: 160, face: "libre", alphaTest: .2 });
    const flakes = [ctx.swarm({ map: TEX.flake(3), count: 200, face: "libre", alphaTest: .25 }), ctx.swarm({ map: TEX.flake(11), count: 200, face: "libre", alphaTest: .25 })];
    const stars = ctx.swarm({ map: TEX.star(), count: 380, additive: true });
    const streaks = ctx.swarm({ map: TEX.streak(), count: 220, additive: true, face: "vel" });
    const smoke = ctx.swarm({ map: TEX.smoke(), count: 80, additive: true });
    const rings = ctx.swarm({ map: ringTex, count: 10, additive: true });

    const star = (pos, o = {}) => stars.emit({ pos, vel: o.vel || V(rnd(-.05, .05), rnd(.02, .12), rnd(-.05, .05)), size: o.size || rnd(.05, .14), life: o.life || rnd(.6, 1.3), color: o.color ?? pick([...PAL, ...LIME, 0xffe3a8]), drag: o.drag || 0, grav: o.grav || 0, spin: V(0, 0, rnd(-3, 3)) });
    const burstStars = (c, n, sp = 1) => { for (let i = 0; i < n; i++) star(c.clone(), { vel: V(rnd(-1, 1), rnd(-1, 1), rnd(-.4, 1)).normalize().multiplyScalar(rnd(.4, 1.5) * sp), drag: 2.2, size: rnd(.07, .18), life: rnd(.7, 1.5) }); };
    const burstStreaks = (c, n, dir, sp = 1.5, grav = 0, colors = [...PAL, ...LIME]) => { for (let i = 0; i < n; i++) { const d = dir ? dir.clone().add(V(rnd(-.6, .6), rnd(-.2, .4), rnd(-.6, .6))).normalize() : V(rnd(-1, 1), rnd(-1, 1), rnd(-.2, 1)).normalize(); streaks.emit({ pos: c.clone(), vel: d.multiplyScalar(rnd(.6, 1.3) * sp), size: rnd(.04, .09), life: rnd(.5, 1.2), color: pick(colors), drag: 1.5, grav }); } };
    const ring = (c, size, grow, color = ACC, life = 1) => rings.emit({ pos: c.clone(), size, grow, life, color, fade: .7, fadeIn: .04, spin: V(0, 0, 0) });
    const bitBurst = (c, n, sp) => { for (let i = 0; i < n; i++) bit({ pos: c.clone(), vel: V(rnd(-1, 1), rnd(-.6, 1), rnd(-.3, 1)).normalize().multiplyScalar(rnd(.5, 1.4) * sp), size: rnd(.11, .2), life: rnd(2.2, 3.6), drag: 1.3, grav: .3, spin: V(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4)) }); };
    const weedBurst = (c, n, sp) => { for (let i = 0; i < n; i++) weed.emit({ pos: c.clone(), vel: V(rnd(-1, 1), rnd(-.5, 1), rnd(-.3, 1)).normalize().multiplyScalar(rnd(.5, 1.3) * sp), size: rnd(.1, .19), life: rnd(2, 3.2), drag: 1.3, grav: .25, color: pick(GREEN), spin: V(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4)) }); };

    const flutter = (p, dt) => { p.pos.y -= .22 * dt; p.pos.x += Math.sin(p.age * 2.2 + p.ph) * .2 * dt; p.pos.z += Math.cos(p.age * 1.7 + p.ph) * .12 * dt; };
    const orbit = (p) => {
      const a = p.a0 + p.age * p.w, r = p.r * (p.grow0 ? Math.min(1, p.age / .8) : 1);
      const x = Math.cos(a) * r, y = Math.sin(a * 2 + p.a0) * p.wob, z = Math.sin(a) * r;
      p.pos.set(p.c.x + x, p.c.y + y + z * Math.sin(p.tilt), p.c.z + z * Math.cos(p.tilt));
    };
    const orbitRing = (c, n, r, opts = {}) => {
      for (let i = 0; i < n; i++) {
        const k = Math.random(), base = { pos: c.clone(), c, a0: i / n * Math.PI * 2 + rnd(-.15, .15), r: r * rnd(.85, 1.15), w: (opts.w || 1.4) * rnd(.85, 1.15), tilt: opts.tilt ?? .35, wob: rnd(.02, .08), grow0: true, fn: orbit, life: opts.life || 5, fade: .15, fadeIn: .15, spin: V(rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)) };
        if (k < (opts.weed ?? .3)) weed.emit({ ...base, size: rnd(.11, .17), color: pick(GREEN) });
        else if (k < (opts.weed ?? .3) + .12) leaves.emit({ ...base, size: rnd(.11, .16), color: 0xffffff });
        else bit({ ...base, size: rnd(.12, .19) });
      }
    };
    const helix = (p) => {
      const u = Math.min(1, p.age / p.life), e = u * u * (3 - 2 * u), r = (1 - e) * p.r + .02, a = p.a0 + u * p.turns * Math.PI * 2;
      p.pos.lerpVectors(p.from, p.to, e); p.pos.x += Math.cos(a) * r; p.pos.z += Math.sin(a) * r * .8; p.pos.y += Math.sin(u * Math.PI) * .2;
    };
    let alt = 0;
    const stream = () => {
      const to = CONES[alt++ % 2].mouth, from = HERO.clone().add(V(rnd(-.3, .3), rnd(-.15, .2), rnd(-.1, .2)));
      const base = { pos: from.clone(), from, to, life: rnd(1.3, 1.9), r: rnd(.3, .55), a0: rnd(0, 6.3), turns: rnd(1.2, 2.2), fn: helix, fade: .08, fadeIn: .1 };
      const k = Math.random();
      if (k < .2) bit({ ...base, size: rnd(.07, .12), spin: V(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)) });
      else if (k < .65) pick(flakes).emit({ ...base, size: rnd(.06, .11), color: pick(GREEN), spin: V(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)) });
      else if (k < .9) weed.emit({ ...base, size: rnd(.08, .13), color: pick(GREEN), spin: V(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)) });
      else leaves.emit({ ...base, size: rnd(.08, .12), color: 0xffffff, spin: V(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)) });
      if (Math.random() < .9) stars.emit({ ...base, from: from.clone(), size: rnd(.04, .09), color: pick([...LIME, ...GREEN, 0xd6ffc4]), spin: V(0, 0, rnd(-3, 3)) });
    };
    const smokeCols = [...cfg.pal.slice(-2), 0x7ccf6a, 0x8fdc7a];
    const smokePuff = (c, n, big = 1) => { for (let i = 0; i < n; i++) smoke.emit({ pos: c.clone().add(V(rnd(-.05, .05), .05, rnd(-.05, .05))), vel: V(rnd(-.14, .14), rnd(.25, .55), rnd(-.08, .08)), size: rnd(.3, .5) * big, grow: 2.2, life: rnd(2.2, 3.4), color: pick(smokeCols), fade: .6, fadeIn: .2, spin: V(0, 0, rnd(-.6, .6)) }); };

    // ---------- reloj ----------
    let prev = -1, orb = 0, crossTo = null; const accu = {};
    const at = (t, x) => prev < x && t >= x;
    const rate = (key, perSec, dt, fn) => { accu[key] = (accu[key] || 0) + perSec * dt; while (accu[key] >= 1) { accu[key]--; fn(); } };
    const satC = V(0, 0, 0);

    return (t, dt, now) => {
      if (t < prev) prev = -1;
      const fin = 1 - ease(seg(t, 14.9, 15.9));
      const amb = seg(t, 0, .8) * fin;
      const spinOut = seg(t, 14.9, 15.9) * 8;

      const pl = seg(t, 0, .9), plOut = 1 - seg(t, 1.2, 2.4);
      pillar.scale.set(1 + pl * .6, Math.max(.001, out(pl) * 4.2), 1); pillar.rotation.y = now * 2;
      pillar.children.forEach(m => m.material.opacity = plOut * (.7 + .3 * Math.sin(now * 20)));
      pillar.visible = t < 2.4;

      // semilla
      const b = back(seg(t, .5, 1.7)) * (1 - ease(seg(t, 2.4, 2.85)));
      seedPivot.scale.setScalar(Math.max(.0001, b));
      seedPivot.position.set(0, HERO.y - .3 * (1 - out(seg(t, .5, 1.7))), HERO.z * out(seg(t, .5, 1.7)));
      seedPivot.rotation.y = (1 - out(seg(t, .5, 2))) * 6 + seg(t, 2.4, 2.85) * 8 + now * .8;
      // héroe
      const r = elastic(seg(t, 2.55, 3.8)) * fin;
      heroPivot.scale.setScalar(Math.max(.0001, r));
      heroPivot.rotation.y = Math.sin(now * .6) * (cfg.heroe.gira ? .15 : .45) + (1 - seg(t, 2.55, 3.4)) * 3 + spinOut;
      if (cfg.heroe.gira) heroe.rotation.z = -now * cfg.heroe.gira;   // remolinos (planos, de frente): giran como rehilete, dentro de sí mismos
      heroPivot.position.y = HERO.y + Math.sin(now * 1.3) * .03 - seg(t, 14.9, 15.9) * .6;

      // frutitas: orbitan al héroe y después del golpe se van al logo
      const toLogo = ease(seg(t, 10.4, 11.6));
      satC.lerpVectors(heroPivot.position, LOGO, toLogo);
      satList.forEach((s, i) => {
        const appear = back(seg(t, 2.7 + i * .06, 3.6 + i * .06)) * fin, a = s.a0 + now * (.9 + toLogo * .3), rr = (.62 + toLogo * .3) * (1 + .1 * Math.sin(now * 2 + i));
        s.g.scale.setScalar(Math.max(.0001, appear * s.k));
        s.g.position.set(satC.x + Math.cos(a) * rr, satC.y + Math.sin(a) * rr * .35 + Math.sin(now * 1.6 + i) * .05, satC.z + Math.sin(a) * rr * .6);
        if (s.gira) s.g.rotation.set(s.tilt, s.tilt * .5, s.ph - now * s.gira);   // remolinos: de frente, giran como rehilete
        else s.g.rotation.set(now * s.spin.x, now * s.spin.y, now * s.spin.z);
      });

      const level = ease(seg(t, 4.8, 9.9)), cross = ease(seg(t, 10.1, 11)) * (1 - ease(seg(t, 14.2, 15))), up = back(seg(t, 3.2, 4.6)) * fin;
      if (t < 3.2) orb = 0;
      if (t < 10) crossTo = null;
      else if (crossTo == null) crossTo = Math.ceil(orb / (Math.PI * 2) + .6) * Math.PI * 2;
      orb += dt * (seg(t, 3.2, 4.6) * 1.1 + seg(t, 9, 10) * 1.2) * (1 - cross);
      if (cross > .999 && crossTo != null) orb = crossTo;
      const aOrb = crossTo == null ? orb : orb + (crossTo - orb) * cross;
      CONES.forEach((c, i) => {
        const rise = out(seg(t, 3.2 + i * .25, 4.6 + i * .25)), a = c.a0 + aOrb, rr = ORB_R * (1 - cross * .92), side = cross * .24;
        c.pivot.scale.setScalar(Math.max(.0001, back(seg(t, 3.2 + i * .25, 4.6 + i * .25)) * fin));
        c.pivot.position.set(Math.cos(a) * rr + Math.sin(a) * side, CONE_Y - .7 * (1 - rise) + cross * .1 - seg(t, 14.9, 15.9) * .4, CONE_Z - Math.sin(a) * rr + Math.cos(a) * side);
        c.pivot.rotation.set(0, a, -.16 * (1 - cross) + .3 * cross);
        c.spin.rotation.y = (1 - out(seg(t, 3.2, 4.8))) * Math.PI * 4 + now * (i ? -1.4 : 1.4) + spinOut;
        c.base.set(c.pivot.position.x, c.pivot.position.y - H / 2, c.pivot.position.z);
        c.dome.scale.set(1, Math.max(.001, out(seg(t, 9.3, 10.1))), 1); c.dome.visible = t > 9.3 && fin > .01;
      });
      updMouths();
      shellMat.uniforms.level.value = level; shellMat.uniforms.time.value = now;
      shellMat.uniforms.power.value = seg(t, 4.5, 5) * fin * up;
      shellMat.uniforms.flash.value = t > 10 ? Math.exp(-(t - 10) * 2.5) : 0;

      const l = elastic(seg(t, 10.6, 11.9)) * fin;
      logoPivot.scale.setScalar(Math.max(.0001, l));
      logoPivot.rotation.y = (1 - out(seg(t, 10.6, 12.2))) * Math.PI * 3 + Math.sin(now * .7) * .14 + spinOut;
      logoPivot.position.y = LOGO.y + Math.sin(now * 1.1 + 1) * .025 - seg(t, 14.9, 15.9) * 1.2;
      const sw = (t - 12.2) % 1.6 / .7;
      sheen.position.set(LOGO.x - .75 + sw * 1.5, logoPivot.position.y, LOGO.z + .14); sheen.visible = t > 12.2 && sw < 1 && fin > .5;

      heroGlow.material.opacity = (.25 + .6 * seg(t, 2.5, 3.2) + .15 * Math.sin(now * 2)) * amb * (t > .5 ? 1 : 0);
      heroGlow.scale.setScalar(2.1 + (t > 2.6 ? Math.exp(-(t - 2.6) * 3) * 2.5 : 0));
      logoGlow.material.opacity = seg(t, 10.6, 11.4) * (.6 + .2 * Math.sin(now * 2.4)) * fin;
      baseGlow.material.opacity = seg(t, 3.2, 4.2) * (.35 + .25 * level + (t > 10 ? Math.exp(-(t - 10) * 2) : 0)) * fin;
      CONES.forEach((c, i) => {
        const g = mouthGlows[i]; g.position.copy(c.mouth);
        g.material.opacity = (seg(t, 4.6, 9.9) * .7 + (t > 10 ? Math.exp(-(t - 10) * 2) * 1.3 : 0)) * fin;
        g.scale.setScalar(.5 + level * .6 + (t > 10 ? Math.exp(-(t - 10) * 2) * 1.6 : 0));
        const mr = seg(t, 10, 11); mouthRings[i].position.copy(c.mouth); mouthRings[i].material.opacity = mr > 0 && mr < 1 ? 1 - mr : 0; mouthRings[i].scale.setScalar(R_TOP * 2 + mr * 1.6);
      });
      setRays(heroRays, amb * (.15 + .7 * seg(t, 2.5, 3.4)), now); heroRays.rotation.z = now * .12;
      setRays(logoRays, seg(t, 10.6, 11.6) * fin * .85, now); logoRays.rotation.z = -now * .1;
      backSigil.material.opacity = seg(t, 2.6, 3.4) * fin * (.32 + .12 * Math.sin(now * 2.6)); backSigil.rotation.z = now * .35; backSigil.scale.setScalar(.4 + .6 * out(seg(t, 2.6, 3.4)));
      backSigil.position.y = heroPivot.position.y;

      // eventos (con sonido)
      if (at(t, .05)) { ring(V(0, 0, .03), .5, 8, ACC, 1.3); ring(V(0, 0, .04), .3, 6, 0x9cff7a, 1.1); burstStreaks(V(0, .1, .1), 40, V(0, 1, .6), 2.2, .6); S?.encendedor(.6); S?.humo(1.6, .4, true); ctx.flash(cfg.flash, .35); }
      if (at(t, .6)) { burstStars(HERO.clone().setZ(.15), 24, .8); S?.humo(.9, .25); orbitRing(HERO, 26, .55, { life: 2.2, w: 3, tilt: .5, weed: .45 }); }
      if (at(t, 2.62)) {
        bitBurst(HERO, 60, 1.3); weedBurst(HERO, 34, 1.2); burstStars(HERO, 50, 1.4); burstStreaks(HERO, 40, null, 2.2);
        ring(HERO, .6, 5, ACC, 1); ring(HERO, .4, 7, 0x9cff7a, 1.2);
        S?.drop808(.9); S?.humo(1.4, .35); ctx.flash(cfg.flash, .6);
        orbitRing(HERO, 30, .8, { life: 7.5, w: 1.2, tilt: .45, weed: .4 });
      }
      if (at(t, 3.2)) S?.humo(1.2, .4, true);
      if (at(t, 3.45)) S?.humo(1.1, .3);
      if (at(t, 4.6)) CONES.forEach(c => { ring(c.mouth, .3, 3, 0xffffff, .7); burstStars(c.mouth, 16, .6); });
      if (at(t, 4.8)) S?.riser(5.2, .22);
      if (at(t, 10)) {
        CONES.forEach(c => { burstStreaks(c.mouth, 45, V(0, 1, 0), 2.6, 1.5); burstStars(c.mouth, 30, 1.2); ring(c.mouth, .45, 5, 0xd6ffcc, 1); smokePuff(c.mouth, 8); weedBurst(c.mouth, 12, .9); });
        S?.drop808(1.1); S?.scratch(.45); S?.humo(1.6, .45); ctx.flash("#c8ffb0", .7);
      }
      if (at(t, 10.6)) {
        ring(LOGO, .7, 5, cfg.pal[0], 1); burstStars(LOGO, 50, 1.5); burstStreaks(LOGO, 40, null, 2.2); bitBurst(LOGO, 26, 1);
        orbitRing(LOGO, 40, 1.05, { life: 4.6, w: 1.1, tilt: .3, weed: .35 }); orbitRing(LOGO, 28, .75, { life: 4.6, w: -1.6, tilt: -.5, weed: .55 });
        S?.humo(1, .35, true); S?.stab([53, 56, 60, 63], .6); ctx.flash(cfg.flash, .45);
      }
      if (at(t, 14.9)) { S?.humo(1.3, .45); burstStars(V(0, .5, .4), 40, 1.2); }

      // emisores continuos
      rate("amb", 22 * amb, dt, () => star(V(rnd(-1, 1), rnd(-1.9, 2.4), rnd(.05, 1.2))));
      rate("rain", (t > 3 ? 7 : 1.5) * amb, dt, () => {
        const o = { pos: V(rnd(-1.2, 1.2), rnd(2.1, 2.6), rnd(0, 1.2)), life: rnd(5, 8), fn: flutter, ph: rnd(0, 6), fade: .2, spin: V(rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)) };
        if (Math.random() < .5) bit({ ...o, size: rnd(.1, .16) });
        else weed.emit({ ...o, size: rnd(.08, .14), color: pick(GREEN) });
      });
      rate("leafOrbit", (t > .8 && t < 2.6 ? 12 : 0), dt, () => {
        const a0 = rnd(0, 6.3), r0 = rnd(.4, .6), k = Math.random(), sw = k < .45 ? weed : k < .7 ? leaves : pick(bitSw);
        sw.emit({ pos: HERO.clone(), size: rnd(.09, .14), life: 1.6, a0, r0, fade: .3, color: sw === weed ? pick(GREEN) : 0xffffff, spin: V(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)),
          fn: p => { const a = p.a0 + p.age * 4.5, rr = p.r0 * (1 - p.age / p.life * .5); p.pos.set(HERO.x + Math.cos(a) * rr, HERO.y - .3 + p.age * .4, HERO.z + Math.sin(a) * rr * .7); } });
      });
      rate("stream", t > 4.8 && t < 9.6 ? 64 : 0, dt, stream);
      rate("mouthStars", t > 5 && t < 10 ? 18 : 0, dt, () => { const c = pick(CONES).mouth; star(c.clone().add(V(rnd(-.08, .08), rnd(0, .1), rnd(-.08, .08))), { vel: V(rnd(-.2, .2), rnd(.2, .7), rnd(-.1, .2)), size: rnd(.05, .1), color: pick(LIME) }); });
      rate("smoke", (t > 10 && t < 14.9 ? 4 : 0) * fin, dt, () => { const c = pick(CONES).mouth; smoke.emit({ pos: c.clone().add(V(0, .08, 0)), vel: V(rnd(-.06, .06), rnd(.18, .32), rnd(-.04, .04)), size: rnd(.22, .36), grow: 2.4, life: rnd(2.4, 3.2), color: pick(smokeCols), fade: .6, fadeIn: .25, spin: V(0, 0, rnd(-.5, .5)) }); });
      rate("coneSparks", t > 3.2 && t < 4.7 ? 60 : 0, dt, () => { const c = pick(CONES); streaks.emit({ pos: c.pivot.position.clone().add(V(rnd(-.15, .15), rnd(-.7, .2), rnd(-.1, .15))), vel: V(rnd(-.2, .2), rnd(-.9, -.3), rnd(-.1, .3)), size: rnd(.03, .07), life: rnd(.4, .8), color: pick([...LIME, cfg.pal[1]]) }); });
      rate("coneTrail", t > 4.4 && t < 14.9 ? (t > 10 ? 70 : 34) : 0, dt, () => { const c = pick(CONES); streaks.emit({ pos: c.base.clone().add(V(rnd(-.06, .06), rnd(0, .5), rnd(-.06, .06))), vel: V(rnd(-.1, .1), rnd(.2, .6), rnd(-.1, .1)), size: rnd(.03, .06), life: rnd(.5, 1), color: pick([...LIME, ...LIME, ACC]) }); });
      rate("logoSparks", t > 11.5 && t < 14.9 ? 10 : 0, dt, () => star(LOGO.clone().add(V(rnd(-.6, .6), rnd(-.3, .3), rnd(0, .2))), { size: rnd(.06, .12) }));
      if (t > 14.9) rate("implode", 60, dt, () => { const p = V(rnd(-1, 1), rnd(-1.5, 2.2), rnd(.1, 1)); stars.emit({ pos: p, vel: p.clone().multiplyScalar(-2), size: rnd(.05, .1), life: .6, color: pick([...PAL, ...LIME]) }); });

      prev = t;
    };
  }
  return { build, LOOP: 16, ACORDES: cfg.acordes || [[53, 56, 60, 63, 67], [49, 53, 56, 60], [46, 49, 53, 56, 60], [48, 52, 55, 58, 61]], ARCHIVOS };
}
