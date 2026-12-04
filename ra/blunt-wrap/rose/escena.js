// Rose Cones — loop de 16 s:
//  0.0  Un pilar de luz sale del empaque, onda expansiva y fuente de chispas verdes y rosas.
//  0.6  Brota el botón de rosa con un remolino de pétalos y hojas.
//  2.6  ¡Florece! Golpe de luz, explosión de pétalos grandes, hojas y destellos; un círculo mágico gira detrás.
//  3.2  Suben DOS conos (como el 2X del empaque) sobre un círculo mágico en el piso.
//  4.8  Se llenan: pétalos, hierba en muchos verdes y hojas giran en espiral de la rosa a cada cono, con rayos de energía.
// 10.0  ¡Llenos! Golpe, fuentes de chispas, humo rosa y verde; los conos se cruzan en X.
// 10.6  Aparece el logo 3D con un anillo de pétalos que gira a su alrededor y haces de luz.
// 15.0  Todo gira y regresa al empaque.
import { THREE, TEX, model, wideEnd, loadTex, seg, ease, out, back, elastic, rnd } from "../comun/motor.js";

export const LOOP = 16;
export const ACORDES = [[53, 60, 64, 69], [57, 60, 64, 67], [50, 57, 62, 65], [55, 62, 65, 71]];
export const ARCHIVOS = ["rosa.glb", "boton.glb", "cono.glb", "../comun/logo.glb"];
const GREEN = [0x1b5e20, 0x2e7d32, 0x43a047, 0x66bb6a, 0x9ccc65, 0xc5e1a5, 0x76ff03, 0xb2ff59, 0x00c853, 0x7cb342, 0x558b2f, 0x33691e];
const LIME = [0xb2ff59, 0x76ff03, 0xccff90, 0x69f0ae];
const PINK = [0xffffff, 0xffd3e6, 0xffb3d6, 0xff8fc4];
const pick = a => a[(Math.random() * a.length) | 0];

export async function build(ctx) {
  const { root } = ctx, S = ctx.sonido;
  const [rosa, boton, cono, logo, petalTex, leafTex] = await Promise.all([
    model("rosa.glb", 1.0, { center: true }),
    model("boton.glb", .62, { center: true }),
    model("cono.glb", 1.4, { center: true, upright: true }),
    model("../comun/logo.glb", 1.15, { center: true }),
    loadTex("petalo.webp"), loadTex("hoja.webp"),
  ]);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---------- lugares (1 = ancho del empaque; y arriba, z hacia la cámara) ----------
  const ROSE = V(0, .72, .62), LOGO = V(0, 1.85, .35), CONE_Y = -.85, CONE_Z = .6;

  const rosePivot = new THREE.Group(); rosePivot.position.copy(ROSE); rosePivot.add(rosa); rosa.rotation.x = .55; root.add(rosePivot);
  const budPivot = new THREE.Group(); budPivot.position.copy(ROSE); budPivot.add(boton); root.add(budPivot);
  const logoPivot = new THREE.Group(); logoPivot.position.copy(LOGO); logoPivot.add(logo); root.add(logoPivot);

  // ---------- dos conos ----------
  const we = wideEnd(cono);
  if (we.dir < 0) cono.rotation.x = Math.PI;
  const H = we.h, R_TOP = Math.max(we.top, we.bot), R_BOT = Math.min(we.top, we.bot);
  const shellMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { level: { value: 0 }, time: { value: 0 }, power: { value: 0 }, flash: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float level, time, power, flash; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        float y = vUv.y, fres = pow(1. - abs(dot(vN, vV)), 2.), below = step(y, level);
        float band = exp(-pow((y - level) * 26., 2.));
        float swirl = .5 + .5 * sin(vUv.x * 50.3 + y * 22. - time * 7.);
        vec3 pink = vec3(1., .42, .74), green = vec3(.35, 1., .35), gold = vec3(1., .85, .5);
        vec3 c = mix(green, pink, .5 + .5 * sin(y * 9. - time * 3.)) * below * (.3 + .6 * fres) * (.5 + .7 * swirl);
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
      g.fillStyle = Math.random() < .1 ? pick(["#f59ac4", "#ffc0db", "#d86a9c"]) : pick(["#6d9a42", "#86b357", "#4f7430", "#a8c86a", "#3f6b26", "#9bd35a", "#5b8a2c", "#c2e07a"]);
      g.save(); g.translate(Math.random() * 256, Math.random() * 256); g.rotate(Math.random() * 6);
      g.fillRect(-rnd(1, 5), -rnd(1, 2.5), rnd(2, 10), rnd(2, 5)); g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
  })();
  const domePts = []; for (let i = 12; i >= 0; i--) { const a = i / 12 * Math.PI / 2; domePts.push(new THREE.Vector2(Math.sin(a) * R_TOP * .93, Math.cos(a) * R_TOP * .75)); }
  const domeGeo = new THREE.LatheGeometry(domePts, 32), domeMat = new THREE.MeshStandardMaterial({ map: herbTex, roughness: .9 });

  const CONES = [{ x: -.3, lean: .14, cross: -.3 }, { x: .3, lean: -.14, cross: .3 }].map((c, i) => {
    const pivot = new THREE.Group(), model3d = i ? cono.clone(true) : cono;
    pivot.add(model3d);
    const shell = new THREE.Mesh(shellGeo, shellMat); shell.renderOrder = 15; pivot.add(shell);
    const dome = new THREE.Mesh(domeGeo, domeMat); dome.position.y = H / 2 - .01; pivot.add(dome);
    const mouthMark = new THREE.Object3D(); mouthMark.position.y = H / 2 + .02; pivot.add(mouthMark);
    root.add(pivot);
    return { ...c, pivot, dome, mouthMark, mouth: V(0, 0, 0) };
  });
  const updMouths = () => { root.updateMatrixWorld(); for (const c of CONES) { c.mouthMark.getWorldPosition(c.mouth); root.worldToLocal(c.mouth); } };

  // ---------- luces, haces, círculos mágicos ----------
  const glowTex = TEX.glow(), rayTex = TEX.ray(), ringTex = TEX.ring(), sigilTex = TEX.sigil();
  const add = (geo, color, order = 5) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.renderOrder = order; root.add(m); return m; };
  const sprite = (color, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    s.scale.setScalar(size); s.renderOrder = 5; root.add(s); return s;
  };
  const roseGlow = sprite(0xff7fbf, 2.1); roseGlow.position.copy(ROSE).add(V(0, 0, -.25));
  const logoGlow = sprite(0xffc6e4, 2.4); logoGlow.position.copy(LOGO).add(V(0, 0, -.2));
  const mouthGlows = CONES.map(() => sprite(0xc8ffb0, .9));
  const baseGlow = sprite(0x9cff7a, 2.6); baseGlow.position.set(0, CONE_Y - H / 2, CONE_Z);

  // pilar de luz del inicio (dos planos cruzados)
  const pillar = new THREE.Group(); pillar.position.set(0, -.2, .3); root.add(pillar);
  for (let i = 0; i < 2; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(.55, 1), new THREE.MeshBasicMaterial({ map: rayTex, color: i ? 0xb8ff9c : 0xffb3d6, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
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
  const roseRays = rays(ROSE.clone().add(V(0, 0, -.35)), 16, 1.7, 0xff9ccc);
  const logoRays = rays(LOGO.clone().add(V(0, 0, -.3)), 20, 1.4, 0xffe1ef);
  const setRays = (g, a, now) => g.children.forEach((m, i) => { m.material.opacity = a * m.userData.k * (.55 + .45 * Math.sin(now * 2.3 + i * 1.7)); m.scale.y = .8 + .35 * Math.sin(now * 1.7 + i); });

  const sigilMat = c => new THREE.MeshBasicMaterial({ map: sigilTex, color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const floorSigil = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), sigilMat(0x9cff7a)); floorSigil.rotation.x = -Math.PI / 2; floorSigil.renderOrder = 3; root.add(floorSigil);
  floorSigil.position.set(0, CONE_Y - H / 2 - .02, CONE_Z);
  const floorSigil2 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), sigilMat(0xff8fc4)); floorSigil2.rotation.x = -Math.PI / 2; floorSigil2.renderOrder = 3; root.add(floorSigil2);
  floorSigil2.position.copy(floorSigil.position).add(V(0, .01, 0));
  const backSigil = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), sigilMat(0xff9ccc)); backSigil.position.copy(ROSE).add(V(0, 0, -.4)); backSigil.renderOrder = 3; root.add(backSigil);

  // aros horizontales en las bocas
  const mouthRings = CONES.map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex, color: 0xd0ffc0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.renderOrder = 21; root.add(m); return m; });
  // brillo que recorre el logo
  const sheen = new THREE.Mesh(new THREE.PlaneGeometry(.14, 1.2), new THREE.MeshBasicMaterial({ map: TEX.streak(), color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
  sheen.rotation.z = -.4; sheen.renderOrder = 22; root.add(sheen);

  // ---------- rayos de energía (cintas en zigzag que se regeneran) ----------
  const BOLT_N = 14;
  const bolts = Array.from({ length: 4 }, (_, i) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((BOLT_N + 1) * 2 * 3), 3));
    const idx = []; for (let k = 0; k < BOLT_N; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xb8ff9c : 0xffc2e0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    m.renderOrder = 23; m.frustumCulled = false; root.add(m); return { m, next: 0 };
  });
  const bolt = (b, A, B, w, jag) => {
    const p = b.m.geometry.attributes.position, d = V().subVectors(B, A), side = V(-d.y, d.x, 0).normalize();
    for (let k = 0; k <= BOLT_N; k++) {
      const u = k / BOLT_N, j = (k === 0 || k === BOLT_N) ? 0 : rnd(-jag, jag), c = V().lerpVectors(A, B, u).addScaledVector(side, j).add(V(0, 0, rnd(-.03, .03)));
      const ww = w * (1 - Math.abs(u - .5) * 1.2);
      p.setXYZ(k * 2, c.x + side.x * ww, c.y + side.y * ww, c.z); p.setXYZ(k * 2 + 1, c.x - side.x * ww, c.y - side.y * ww, c.z);
    }
    p.needsUpdate = true;
  };

  // ---------- partículas ----------
  const petals = ctx.swarm({ map: petalTex, count: 320, face: "libre", alphaTest: .08 });
  const leaves = ctx.swarm({ map: leafTex, count: 80, face: "libre", alphaTest: .08 });
  const weed = ctx.swarm({ map: TEX.leaf7(), count: 140, face: "libre", alphaTest: .2 });
  const flakes = [ctx.swarm({ map: TEX.flake(3), count: 200, face: "libre", alphaTest: .25 }), ctx.swarm({ map: TEX.flake(11), count: 200, face: "libre", alphaTest: .25 })];
  const stars = ctx.swarm({ map: TEX.star(), count: 380, additive: true });
  const streaks = ctx.swarm({ map: TEX.streak(), count: 220, additive: true, face: "vel" });
  const smoke = ctx.swarm({ map: TEX.smoke(), count: 80, additive: true });
  const rings = ctx.swarm({ map: ringTex, count: 10, additive: true });

  const star = (pos, o = {}) => stars.emit({ pos, vel: o.vel || V(rnd(-.05, .05), rnd(.02, .12), rnd(-.05, .05)), size: o.size || rnd(.05, .14), life: o.life || rnd(.6, 1.3), color: o.color ?? pick([...PINK, ...LIME, 0xffe3a8]), drag: o.drag || 0, grav: o.grav || 0, spin: V(0, 0, rnd(-3, 3)) });
  const burstStars = (c, n, sp = 1) => { for (let i = 0; i < n; i++) star(c.clone(), { vel: V(rnd(-1, 1), rnd(-1, 1), rnd(-.4, 1)).normalize().multiplyScalar(rnd(.4, 1.5) * sp), drag: 2.2, size: rnd(.07, .18), life: rnd(.7, 1.5) }); };
  const burstStreaks = (c, n, dir, sp = 1.5, grav = 0, colors = [...PINK, ...LIME]) => { for (let i = 0; i < n; i++) { const d = dir ? dir.clone().add(V(rnd(-.6, .6), rnd(-.2, .4), rnd(-.6, .6))).normalize() : V(rnd(-1, 1), rnd(-1, 1), rnd(-.2, 1)).normalize(); streaks.emit({ pos: c.clone(), vel: d.multiplyScalar(rnd(.6, 1.3) * sp), size: rnd(.04, .09), life: rnd(.5, 1.2), color: pick(colors), drag: 1.5, grav }); } };
  const ring = (c, size, grow, color = 0xff9ccc, life = 1) => rings.emit({ pos: c.clone(), size, grow, life, color, fade: .7, fadeIn: .04, spin: V(0, 0, 0) });
  const petalBurst = (c, n, sp) => { for (let i = 0; i < n; i++) petals.emit({ pos: c.clone(), vel: V(rnd(-1, 1), rnd(-.6, 1), rnd(-.3, 1)).normalize().multiplyScalar(rnd(.5, 1.4) * sp), size: rnd(.12, .22), life: rnd(2.2, 3.6), drag: 1.3, grav: .3, color: pick([0xffffff, 0xffe0ee, 0xffc6dd]), spin: V(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)) }); };
  const weedBurst = (c, n, sp) => { for (let i = 0; i < n; i++) weed.emit({ pos: c.clone(), vel: V(rnd(-1, 1), rnd(-.5, 1), rnd(-.3, 1)).normalize().multiplyScalar(rnd(.5, 1.3) * sp), size: rnd(.1, .19), life: rnd(2, 3.2), drag: 1.3, grav: .25, color: pick(GREEN), spin: V(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4)) }); };

  // movimientos
  const flutter = (p, dt) => { p.pos.y -= .22 * dt; p.pos.x += Math.sin(p.age * 2.2 + p.ph) * .2 * dt; p.pos.z += Math.cos(p.age * 1.7 + p.ph) * .12 * dt; };
  // órbita inclinada alrededor de un centro (anillo de pétalos)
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
      else petals.emit({ ...base, size: rnd(.14, .22), color: pick([0xffffff, 0xffe0ee]) });
    }
  };
  // espiral de la flor a la boca de un cono
  const helix = (p) => {
    const u = Math.min(1, p.age / p.life), e = u * u * (3 - 2 * u), r = (1 - e) * p.r + .02, a = p.a0 + u * p.turns * Math.PI * 2;
    p.pos.lerpVectors(p.from, p.to, e); p.pos.x += Math.cos(a) * r; p.pos.z += Math.sin(a) * r * .8; p.pos.y += Math.sin(u * Math.PI) * .2;
  };
  let alt = 0;
  const stream = () => {
    const to = CONES[alt++ % 2].mouth, from = ROSE.clone().add(V(rnd(-.3, .3), rnd(-.15, .2), rnd(-.1, .2)));
    const base = { pos: from.clone(), from, to, life: rnd(1.3, 1.9), r: rnd(.3, .55), a0: rnd(0, 6.3), turns: rnd(1.2, 2.2), fn: helix, fade: .08, fadeIn: .1 };
    const k = Math.random();
    if (k < .3) petals.emit({ ...base, size: rnd(.08, .14), color: pick([0xffffff, 0xffd3e6]), spin: V(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)) });
    else if (k < .7) pick(flakes).emit({ ...base, size: rnd(.06, .11), color: pick(GREEN), spin: V(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)) });
    else if (k < .9) weed.emit({ ...base, size: rnd(.08, .13), color: pick(GREEN), spin: V(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)) });
    else leaves.emit({ ...base, size: rnd(.08, .12), color: 0xffffff, spin: V(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)) });
    if (Math.random() < .7) stars.emit({ ...base, from: from.clone(), size: rnd(.05, .1), color: pick([...LIME, 0xffffff, 0xffb3d6]), spin: V(0, 0, rnd(-3, 3)) });
  };
  const smokePuff = (c, n, big = 1) => { for (let i = 0; i < n; i++) smoke.emit({ pos: c.clone().add(V(rnd(-.05, .05), .05, rnd(-.05, .05))), vel: V(rnd(-.14, .14), rnd(.25, .55), rnd(-.08, .08)), size: rnd(.3, .5) * big, grow: 2.2, life: rnd(2.2, 3.4), color: pick([0xd77aa8, 0xc88ab8, 0x7ccf6a, 0x8fdc7a]), fade: .6, fadeIn: .2, spin: V(0, 0, rnd(-.6, .6)) }); };

  // ---------- reloj ----------
  let prev = -1; const acc = {};
  const at = (t, x) => prev < x && t >= x;
  const rate = (key, perSec, dt, fn) => { acc[key] = (acc[key] || 0) + perSec * dt; while (acc[key] >= 1) { acc[key]--; fn(); } };

  return (t, dt, now) => {
    if (t < prev) prev = -1;
    const fin = 1 - ease(seg(t, 14.9, 15.9));                         // al final todo se recoge al empaque
    const amb = seg(t, 0, .8) * fin;
    const spinOut = seg(t, 14.9, 15.9) * 8;

    // pilar de luz
    const pl = seg(t, 0, .9), plOut = 1 - seg(t, 1.2, 2.4);
    pillar.scale.set(1 + pl * .6, Math.max(.001, out(pl) * 4.2), 1); pillar.rotation.y = now * 2;
    pillar.children.forEach(m => m.material.opacity = plOut * (.7 + .3 * Math.sin(now * 20)));
    pillar.visible = t < 2.4;

    // botón
    const b = back(seg(t, .5, 1.7)) * (1 - ease(seg(t, 2.4, 2.85)));
    budPivot.scale.setScalar(Math.max(.0001, b));
    budPivot.position.set(0, ROSE.y - .3 * (1 - out(seg(t, .5, 1.7))), ROSE.z * out(seg(t, .5, 1.7)));
    budPivot.rotation.y = (1 - out(seg(t, .5, 2))) * 6 + seg(t, 2.4, 2.85) * 8;
    // rosa
    const r = elastic(seg(t, 2.55, 3.8)) * fin;
    rosePivot.scale.setScalar(Math.max(.0001, r));
    rosePivot.rotation.y = Math.sin(now * .6) * .35 + (1 - seg(t, 2.55, 3.4)) * 3 + spinOut;
    rosePivot.position.y = ROSE.y + Math.sin(now * 1.3) * .03 - seg(t, 14.9, 15.9) * .6;
    // conos: suben en V, se llenan y al final se cruzan en X
    const level = ease(seg(t, 4.8, 9.9)), cross = ease(seg(t, 10.1, 11)) * (1 - ease(seg(t, 14.2, 15))), up = back(seg(t, 3.2, 4.6)) * fin;
    CONES.forEach((c, i) => {
      const rise = out(seg(t, 3.2 + i * .25, 4.6 + i * .25));
      c.pivot.scale.setScalar(Math.max(.0001, back(seg(t, 3.2 + i * .25, 4.6 + i * .25)) * fin));
      c.pivot.position.set(c.x * (1 - cross * .92), CONE_Y - .7 * (1 - rise) + cross * .1 - seg(t, 14.9, 15.9) * .4, CONE_Z + cross * (i ? -.09 : .09));
      c.pivot.rotation.set(0, (1 - out(seg(t, 3.2, 4.8))) * Math.PI * (i ? -4 : 4) + Math.sin(now * .8 + i) * .15 + spinOut * (i ? -1 : 1), c.lean * (1 - cross) + c.cross * cross);
      c.dome.scale.set(1, Math.max(.001, out(seg(t, 9.3, 10.1))), 1); c.dome.visible = t > 9.3 && fin > .01;
    });
    updMouths();
    shellMat.uniforms.level.value = level; shellMat.uniforms.time.value = now;
    shellMat.uniforms.power.value = seg(t, 4.5, 5) * fin * up;
    shellMat.uniforms.flash.value = t > 10 ? Math.exp(-(t - 10) * 2.5) : 0;
    // logo
    const l = elastic(seg(t, 10.6, 11.9)) * fin;
    logoPivot.scale.setScalar(Math.max(.0001, l));
    logoPivot.rotation.y = (1 - out(seg(t, 10.6, 12.2))) * Math.PI * 3 + Math.sin(now * .7) * .14 + spinOut;
    logoPivot.position.y = LOGO.y + Math.sin(now * 1.1 + 1) * .025 - seg(t, 14.9, 15.9) * 1.2;
    const sw = (t - 12.2) % 1.6 / .7;
    sheen.position.set(LOGO.x - .75 + sw * 1.5, logoPivot.position.y, LOGO.z + .14); sheen.visible = t > 12.2 && sw < 1 && fin > .5;

    // luces y círculos
    roseGlow.material.opacity = (.25 + .6 * seg(t, 2.5, 3.2) + .15 * Math.sin(now * 2)) * amb * (t > .5 ? 1 : 0);
    roseGlow.scale.setScalar(2.1 + (t > 2.6 ? Math.exp(-(t - 2.6) * 3) * 2.5 : 0));
    logoGlow.material.opacity = seg(t, 10.6, 11.4) * (.6 + .2 * Math.sin(now * 2.4)) * fin;
    baseGlow.material.opacity = seg(t, 3.2, 4.2) * (.35 + .25 * level + (t > 10 ? Math.exp(-(t - 10) * 2) : 0)) * fin;
    CONES.forEach((c, i) => {
      const g = mouthGlows[i]; g.position.copy(c.mouth);
      g.material.opacity = (seg(t, 4.6, 9.9) * .7 + (t > 10 ? Math.exp(-(t - 10) * 2) * 1.3 : 0)) * fin;
      g.scale.setScalar(.5 + level * .6 + (t > 10 ? Math.exp(-(t - 10) * 2) * 1.6 : 0));
      const mr = seg(t, 10, 11); mouthRings[i].position.copy(c.mouth); mouthRings[i].material.opacity = mr > 0 && mr < 1 ? 1 - mr : 0; mouthRings[i].scale.setScalar(R_TOP * 2 + mr * 1.6);
    });
    setRays(roseRays, amb * (.15 + .7 * seg(t, 2.5, 3.4)), now); roseRays.rotation.z = now * .12;
    setRays(logoRays, seg(t, 10.6, 11.6) * fin * .85, now); logoRays.rotation.z = -now * .1;
    const sg = seg(t, 3.2, 4.2) * fin;
    floorSigil.material.opacity = sg * (.55 + .25 * Math.sin(now * 3)); floorSigil.rotation.z = now * .5; floorSigil.scale.setScalar(.3 + .7 * out(seg(t, 3.2, 4.2)) + (t > 10 ? Math.exp(-(t - 10) * 2) * .5 : 0));
    floorSigil2.material.opacity = sg * .6; floorSigil2.rotation.z = -now * .8;
    backSigil.material.opacity = seg(t, 2.6, 3.4) * fin * (.32 + .12 * Math.sin(now * 2.6)); backSigil.rotation.z = now * .35; backSigil.scale.setScalar(.4 + .6 * out(seg(t, 2.6, 3.4)));
    backSigil.position.y = rosePivot.position.y;

    // rayos de energía mientras se llenan
    const boltsOn = t > 4.8 && t < 10;
    bolts.forEach((b, i) => {
      b.m.visible = boltsOn && Math.random() < .85;
      if (!boltsOn) return;
      if (now > b.next) { b.next = now + rnd(.05, .11); bolt(b, ROSE.clone().add(V(rnd(-.15, .15), -.2, .05)), CONES[i % 2].mouth.clone().add(V(0, .05, 0)), rnd(.008, .018), rnd(.05, .12)); }
      b.m.material.opacity = .5 + .5 * Math.random();
    });

    // eventos (con sonido)
    if (at(t, .05)) { ring(V(0, 0, .03), .5, 8, 0xff8fc4, 1.3); ring(V(0, 0, .04), .3, 6, 0x9cff7a, 1.1); burstStreaks(V(0, .1, .1), 40, V(0, 1, .6), 2.2, .6); S?.whoosh(1.4, true, .6); S?.sparkle(10); ctx.flash("#ffb3d6", .35); }
    if (at(t, .6)) { burstStars(ROSE.clone().setZ(.15), 24, .8); S?.chime([72, 79, 84], .12, .14); orbitRing(ROSE, 26, .55, { life: 2.2, w: 3, tilt: .5, weed: .45 }); }
    if (at(t, 2.62)) {
      petalBurst(ROSE, 70, 1.3); weedBurst(ROSE, 30, 1.2); burstStars(ROSE, 50, 1.4); burstStreaks(ROSE, 40, null, 2.2);
      ring(ROSE, .6, 5, 0xffb0d6, 1); ring(ROSE, .4, 7, 0x9cff7a, 1.2);
      S?.boom(1); S?.chime([76, 83, 88, 91, 95], .07, .2); S?.sparkle(14); ctx.flash("#ff9ccc", .6);
      orbitRing(ROSE, 34, .75, { life: 7.5, w: 1.2, tilt: .45, weed: .35 });
    }
    if (at(t, 3.2)) { S?.whoosh(1.2, true, .5); ring(floorSigil.position, .5, 5, 0x9cff7a, 1); }
    if (at(t, 3.45)) S?.whoosh(1.1, true, .45);
    if (at(t, 4.6)) CONES.forEach(c => { ring(c.mouth, .3, 3, 0xffffff, .7); burstStars(c.mouth, 16, .6); });
    if (at(t, 4.8)) S?.riser(5.2, .22);
    if (at(t, 10)) {
      CONES.forEach(c => { burstStreaks(c.mouth, 45, V(0, 1, 0), 2.6, 1.5); burstStars(c.mouth, 30, 1.2); ring(c.mouth, .45, 5, 0xd6ffcc, 1); smokePuff(c.mouth, 8); weedBurst(c.mouth, 12, .9); });
      ring(V(0, CONE_Y, CONE_Z), .8, 7, 0xff9ccc, 1.2);
      S?.boom(1.2); S?.chime([79, 86, 91, 95, 98], .06, .2); S?.sparkle(18); ctx.flash("#c8ffb0", .7);
    }
    if (at(t, 10.6)) {
      ring(LOGO, .7, 5, 0xffe0f0, 1); burstStars(LOGO, 50, 1.5); burstStreaks(LOGO, 40, null, 2.2); petalBurst(LOGO, 30, 1);
      orbitRing(LOGO, 46, .95, { life: 4.6, w: 1.1, tilt: .3, weed: .3 }); orbitRing(LOGO, 30, .7, { life: 4.6, w: -1.6, tilt: -.5, weed: .5 });
      S?.whoosh(1, true, .45); S?.chime([84, 88, 91, 96], .09, .18); ctx.flash("#ffe0f0", .45);
    }
    if (at(t, 14.9)) { S?.whoosh(1.1, false, .5); burstStars(V(0, .5, .4), 40, 1.2); }

    // emisores continuos
    rate("amb", 22 * amb, dt, () => star(V(rnd(-1, 1), rnd(-1.9, 2.4), rnd(.05, 1.2))));
    rate("rain", (t > 3 ? 7 : 1.5) * amb, dt, () => {
      const k = Math.random(), o = { pos: V(rnd(-1.2, 1.2), rnd(2.1, 2.6), rnd(0, 1.2)), life: rnd(5, 8), fn: flutter, ph: rnd(0, 6), fade: .2, spin: V(rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)) };
      if (k < .65) petals.emit({ ...o, size: rnd(.11, .18), color: pick([0xffffff, 0xffe0ee]) });
      else weed.emit({ ...o, size: rnd(.08, .14), color: pick(GREEN) });
    });
    rate("leafOrbit", (t > .8 && t < 2.6 ? 12 : 0), dt, () => {
      const a0 = rnd(0, 6.3), r0 = rnd(.4, .6), sw = Math.random() < .5 ? weed : leaves;
      sw.emit({ pos: ROSE.clone(), size: rnd(.09, .14), life: 1.6, a0, r0, fade: .3, color: sw === weed ? pick(GREEN) : 0xffffff, spin: V(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)),
        fn: p => { const a = p.a0 + p.age * 4.5, rr = p.r0 * (1 - p.age / p.life * .5); p.pos.set(ROSE.x + Math.cos(a) * rr, ROSE.y - .3 + p.age * .4, ROSE.z + Math.sin(a) * rr * .7); } });
    });
    rate("stream", t > 4.8 && t < 9.6 ? 46 : 0, dt, stream);
    rate("mouthStars", t > 5 && t < 10 ? 18 : 0, dt, () => { const c = pick(CONES).mouth; star(c.clone().add(V(rnd(-.08, .08), rnd(0, .1), rnd(-.08, .08))), { vel: V(rnd(-.2, .2), rnd(.2, .7), rnd(-.1, .2)), size: rnd(.05, .1), color: pick(LIME) }); });
    rate("smoke", (t > 10 && t < 14.9 ? 4 : 0) * fin, dt, () => { const c = pick(CONES).mouth; smoke.emit({ pos: c.clone().add(V(0, .08, 0)), vel: V(rnd(-.06, .06), rnd(.18, .32), rnd(-.04, .04)), size: rnd(.22, .36), grow: 2.4, life: rnd(2.4, 3.2), color: pick([0xb8608c, 0xa8709c, 0x6aa85a, 0x7cbf6a]), fade: .6, fadeIn: .25, spin: V(0, 0, rnd(-.5, .5)) }); });
    rate("coneSparks", t > 3.2 && t < 4.7 ? 60 : 0, dt, () => { const c = pick(CONES); streaks.emit({ pos: c.pivot.position.clone().add(V(rnd(-.15, .15), rnd(-.7, .2), rnd(-.1, .15))), vel: V(rnd(-.2, .2), rnd(-.9, -.3), rnd(-.1, .3)), size: rnd(.03, .07), life: rnd(.4, .8), color: pick([...LIME, 0xffc4e1]) }); });
    rate("sigilSparks", t > 3.6 && t < 14.9 ? 10 : 0, dt, () => { const a = rnd(0, 6.3), rr = rnd(.3, 1); streaks.emit({ pos: floorSigil.position.clone().add(V(Math.cos(a) * rr, 0, Math.sin(a) * rr * .6)), vel: V(0, rnd(.4, .9), 0), size: rnd(.03, .06), life: rnd(.6, 1.1), color: pick([...LIME, 0xff9ccc]) }); });
    rate("logoSparks", t > 11.5 && t < 14.9 ? 10 : 0, dt, () => star(LOGO.clone().add(V(rnd(-.6, .6), rnd(-.3, .3), rnd(0, .2))), { size: rnd(.06, .12) }));
    if (t > 14.9) rate("implode", 60, dt, () => { const p = V(rnd(-1, 1), rnd(-1.5, 2.2), rnd(.1, 1)); stars.emit({ pos: p, vel: p.clone().multiplyScalar(-2), size: rnd(.05, .1), life: .6, color: pick([...PINK, ...LIME]) }); });

    prev = t;
  };
}
