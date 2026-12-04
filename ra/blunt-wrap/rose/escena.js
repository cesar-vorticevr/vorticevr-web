// Rose Cones: el botón brota del empaque, florece, sus pétalos y la hierba giran en espiral y llenan el
// cono rosa; el cono se ilumina lleno, echa humo rosa y aparece el logo. Loop de 14 s.
import { THREE, TEX, model, wideEnd, loadTex, seg, ease, out, back, elastic, rnd } from "../comun/motor.js";

export const LOOP = 14;
const PINK = [0xff8fc4, 0xffb3d6, 0xff6fae, 0xffd6e8];
const GREEN = [0x5f8f3a, 0x7aa84a, 0x4b6e2c, 0x9bbf5e, 0x6b9a40];
const pick = a => a[(Math.random() * a.length) | 0];

export async function build(ctx) {
  const { root } = ctx;
  const [rosa, boton, cono, logo, petalTex, leafTex] = await Promise.all([
    model("rosa.glb", .9, { center: true }),
    model("boton.glb", .6, { center: true }),
    model("cono.glb", 1.55, { center: true, upright: true }),
    model("../comun/logo.glb", 1.05, { center: true }),
    loadTex("petalo.webp"), loadTex("hoja.webp"),
  ]);

  // ---------- lugares (unidades del empaque: 1 = su ancho; y arriba, z hacia la cámara) ----------
  const ROSE = new THREE.Vector3(0, .78, .6);
  const CONE_Y = -.9, CONE_Z = .55;
  const LOGO = new THREE.Vector3(0, 1.88, .32);

  // la flor mira un poco hacia la cámara
  const rosePivot = new THREE.Group(); rosePivot.position.copy(ROSE); rosePivot.add(rosa); rosa.rotation.x = .55; root.add(rosePivot);
  const budPivot = new THREE.Group(); budPivot.position.copy(ROSE); budPivot.add(boton); root.add(budPivot);

  // el cono, con la boca (el lado ancho) hacia arriba
  const we = wideEnd(cono);
  if (we.dir < 0) cono.rotation.x = Math.PI;
  const conePivot = new THREE.Group(); conePivot.position.set(0, CONE_Y, CONE_Z); conePivot.add(cono); root.add(conePivot);
  const H = we.h, R_TOP = Math.max(we.top, we.bot), R_BOT = Math.min(we.top, we.bot);
  const MOUTH = new THREE.Vector3(0, CONE_Y + H / 2, CONE_Z);

  const logoPivot = new THREE.Group(); logoPivot.position.copy(LOGO); logoPivot.add(logo); root.add(logoPivot);

  // ---------- luz que llena el cono (cáscara aditiva con nivel) ----------
  const shellGeo = new THREE.LatheGeometry([new THREE.Vector2(R_BOT * 1.08 + .005, -H / 2), new THREE.Vector2(R_TOP * 1.06, H / 2)], 48);
  const shellMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { level: { value: 0 }, time: { value: 0 }, power: { value: 0 }, flash: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float level, time, power, flash; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        float y = vUv.y;
        float fres = pow(1. - abs(dot(vN, vV)), 2.);
        float below = step(y, level);
        float band = exp(-pow((y - level) * 28., 2.));
        float swirl = .55 + .45 * sin(vUv.x * 37.7 + y * 18. - time * 6.);
        vec3 pink = vec3(1., .45, .75), green = vec3(.45, 1., .5), gold = vec3(1., .85, .55);
        vec3 c = mix(pink, green, .25 + .25 * sin(y * 12. + time * 2.)) * below * (.25 + .5 * fres) * swirl;
        c += gold * band * 1.6 * step(.01, level);
        c += vec3(1., .8, .95) * flash * (.4 + fres);
        gl_FragColor = vec4(c * power, 1.);
      }`,
  });
  const shell = new THREE.Mesh(shellGeo, shellMat); shell.renderOrder = 15; conePivot.add(shell);

  // ---------- la hierba que asoma por la boca al llenarse ----------
  const herbTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
    g.fillStyle = "#3f5f27"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = Math.random() < .12 ? pick(["#f59ac4", "#ffc0db", "#d86a9c"]) : pick(["#6d9a42", "#86b357", "#4f7430", "#a8c86a", "#5b5a2c", "#8a7a3e"]);
      g.save(); g.translate(Math.random() * 256, Math.random() * 256); g.rotate(Math.random() * 6);
      g.fillRect(-rnd(1, 5), -rnd(1, 2.5), rnd(2, 10), rnd(2, 5)); g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
  })();
  const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * R_TOP * .93, Math.cos(a) * R_TOP * .7)); }
  const mound = new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(), 32), new THREE.MeshStandardMaterial({ map: herbTex, roughness: .9 }));
  mound.position.y = H / 2 - .01; conePivot.add(mound);

  // ---------- resplandores y haces de luz ----------
  const glowTex = TEX.glow(), rayTex = TEX.ray(), ringTex = TEX.ring();
  const sprite = (color, size) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    s.scale.setScalar(size); s.renderOrder = 5; root.add(s); return s;
  };
  const roseGlow = sprite(0xff7fbf, 1.6); roseGlow.position.copy(ROSE).add(new THREE.Vector3(0, 0, -.25));
  const mouthGlow = sprite(0xffd0e6, .9); mouthGlow.position.copy(MOUTH);
  const logoGlow = sprite(0xffc6e4, 2); logoGlow.position.copy(LOGO).add(new THREE.Vector3(0, 0, -.2));

  const rays = (pos, n, len, color) => {
    const g = new THREE.Group(); g.position.copy(pos); root.add(g);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(.22, len), new THREE.MeshBasicMaterial({ map: rayTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
      m.geometry.translate(0, len / 2, 0); m.rotation.z = i / n * Math.PI * 2; m.scale.x = rnd(.6, 1.4); m.userData.k = rnd(.5, 1); m.renderOrder = 4;
      g.add(m);
    }
    return g;
  };
  const roseRays = rays(ROSE.clone().add(new THREE.Vector3(0, 0, -.3)), 14, 1.4, 0xff9ccc);
  const logoRays = rays(LOGO.clone().add(new THREE.Vector3(0, 0, -.25)), 18, 1.1, 0xffe1ef);
  const setRays = (g, a, now) => g.children.forEach((m, i) => { m.material.opacity = a * m.userData.k * (.55 + .45 * Math.sin(now * 2.3 + i * 1.7)); m.scale.y = .8 + .3 * Math.sin(now * 1.7 + i); });

  // aro horizontal en la boca del cono
  const mouthRing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex, color: 0xffc2e0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  mouthRing.rotation.x = -Math.PI / 2; mouthRing.position.copy(MOUTH); mouthRing.renderOrder = 21; root.add(mouthRing);
  // brillo que recorre el logo
  const sheen = new THREE.Mesh(new THREE.PlaneGeometry(.12, 1.1), new THREE.MeshBasicMaterial({ map: TEX.streak(), color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
  sheen.rotation.z = -.4; sheen.renderOrder = 22; root.add(sheen);

  // ---------- partículas ----------
  const petals = ctx.swarm({ map: petalTex, count: 220, face: "libre", alphaTest: .08 });
  const leaves = ctx.swarm({ map: leafTex, count: 60, face: "libre", alphaTest: .08 });
  const flakes = [ctx.swarm({ map: TEX.flake(3), count: 160, face: "libre", alphaTest: .25 }), ctx.swarm({ map: TEX.flake(11), count: 160, face: "libre", alphaTest: .25 })];
  const stars = ctx.swarm({ map: TEX.star(), count: 260, additive: true });
  const streaks = ctx.swarm({ map: TEX.streak(), count: 140, additive: true, face: "vel" });
  const smoke = ctx.swarm({ map: TEX.smoke(), count: 60, additive: true });
  const rings = ctx.swarm({ map: ringTex, count: 8, additive: true });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const star = (pos, o = {}) => stars.emit({ pos, vel: o.vel || V(rnd(-.05, .05), rnd(.02, .12), rnd(-.05, .05)), size: o.size || rnd(.05, .13), life: o.life || rnd(.6, 1.3), color: o.color ?? pick([0xffffff, 0xffd1e8, 0xffe3a8, 0xff9fcf]), drag: o.drag || 0, grav: o.grav || 0, spin: V(0, 0, rnd(-3, 3)) });
  const burstStars = (c, n, sp = 1) => { for (let i = 0; i < n; i++) { const d = V(rnd(-1, 1), rnd(-1, 1), rnd(-.4, 1)).normalize().multiplyScalar(rnd(.4, 1.4) * sp); star(c.clone(), { vel: d, drag: 2.2, size: rnd(.06, .16), life: rnd(.7, 1.4) }); } };
  const burstStreaks = (c, n, dir, sp = 1.5, grav = 0, color) => { for (let i = 0; i < n; i++) { const d = dir ? dir.clone().add(V(rnd(-.6, .6), rnd(-.2, .4), rnd(-.6, .6))).normalize() : V(rnd(-1, 1), rnd(-1, 1), rnd(-.2, 1)).normalize(); streaks.emit({ pos: c.clone(), vel: d.multiplyScalar(rnd(.6, 1.2) * sp), size: rnd(.04, .08), life: rnd(.5, 1.1), color: color ?? pick([0xffffff, 0xffc4e1, 0xffd98f]), drag: 1.6, grav }); } };
  const ring = (c, size, grow, color = 0xff9ccc, life = 1) => rings.emit({ pos: c.clone(), size, grow, life, color, fade: .7, fadeIn: .05, spin: V(0, 0, 0) });
  const petalBurst = (c, n, sp) => { for (let i = 0; i < n; i++) { const d = V(rnd(-1, 1), rnd(-.6, 1), rnd(-.3, 1)).normalize().multiplyScalar(rnd(.5, 1.3) * sp); petals.emit({ pos: c.clone(), vel: d, size: rnd(.07, .13), life: rnd(2, 3.4), drag: 1.4, grav: .35, color: pick([0xffffff, 0xffe0ee, 0xffc6dd]), spin: V(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)) }); } };

  // pétalo que cae meciéndose
  const flutter = (p, dt) => { p.pos.y -= .22 * dt; p.pos.x += Math.sin(p.age * 2.2 + p.ph) * .18 * dt; p.pos.z += Math.cos(p.age * 1.7 + p.ph) * .1 * dt; };
  // espiral de la flor a la boca del cono
  const helix = (p, dt) => {
    const u = Math.min(1, p.age / p.life), e = u * u * (3 - 2 * u), r = (1 - e) * p.r + .02;
    const a = p.a0 + u * p.turns * Math.PI * 2;
    p.pos.lerpVectors(p.from, MOUTH, e); p.pos.x += Math.cos(a) * r; p.pos.z += Math.sin(a) * r * .8;
    p.pos.y += Math.sin(u * Math.PI) * .15;
  };
  const stream = () => {
    const from = ROSE.clone().add(V(rnd(-.25, .25), rnd(-.15, .2), rnd(-.1, .2)));
    const base = { pos: from.clone(), from, life: rnd(1.4, 2), r: rnd(.25, .45), a0: rnd(0, 6.3), turns: rnd(1.2, 2), fn: helix, fade: .08, fadeIn: .1 };
    const k = Math.random();
    if (k < .35) petals.emit({ ...base, size: rnd(.05, .09), color: pick([0xffffff, 0xffd3e6]), spin: V(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)) });
    else if (k < .85) pick(flakes).emit({ ...base, size: rnd(.05, .09), color: pick(GREEN), spin: V(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)) });
    else leaves.emit({ ...base, size: rnd(.06, .09), color: 0xffffff, spin: V(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)) });
    if (Math.random() < .6) stars.emit({ ...base, from: from.clone(), size: rnd(.04, .09), color: pick([0xffffff, 0xffe6a0, 0xffb3d6]), spin: V(0, 0, rnd(-3, 3)) });
  };

  // ---------- reloj ----------
  let prev = -1; const acc = {};
  const at = (t, x) => prev < x && t >= x;
  const rate = (key, perSec, dt, fn) => { acc[key] = (acc[key] || 0) + perSec * dt; while (acc[key] >= 1) { acc[key]--; fn(); } };

  return (t, dt, now) => {
    if (t < prev) prev = -1;
    const fin = 1 - ease(seg(t, 12.9, 13.9));      // todo se recoge al final
    const amb = Math.min(seg(t, 0, .8), 1) * fin;

    // botón: brota del empaque
    const b = back(seg(t, .5, 1.7)) * (1 - ease(seg(t, 2.4, 2.85)));
    budPivot.scale.setScalar(Math.max(.0001, b));
    budPivot.position.set(0, ROSE.y - .25 * (1 - out(seg(t, .5, 1.7))), ROSE.z * out(seg(t, .5, 1.7)));
    budPivot.rotation.y = (1 - out(seg(t, .5, 2))) * 5 + seg(t, 2.4, 2.85) * 6;
    // rosa: florece
    const r = elastic(seg(t, 2.55, 3.8)) * fin;
    rosePivot.scale.setScalar(Math.max(.0001, r));
    rosePivot.rotation.y = Math.sin(now * .6) * .35 + (1 - seg(t, 2.55, 3.4)) * 3;
    rosePivot.position.y = ROSE.y + Math.sin(now * 1.3) * .025;
    // cono: sube y gira
    const c = back(seg(t, 3.1, 4.4)) * fin;
    conePivot.scale.setScalar(Math.max(.0001, c));
    conePivot.position.y = CONE_Y - .5 * (1 - out(seg(t, 3.1, 4.4)));
    conePivot.rotation.y = (1 - out(seg(t, 3.1, 4.6))) * Math.PI * 4 + Math.sin(now * .8) * .15;
    // llenado
    const level = ease(seg(t, 4.6, 9.6));
    shellMat.uniforms.level.value = level; shellMat.uniforms.time.value = now;
    shellMat.uniforms.power.value = seg(t, 4.3, 4.9) * fin;
    shellMat.uniforms.flash.value = Math.exp(-Math.max(0, t - 9.6) * 3) * (t > 9.6 ? 1 : 0);
    mound.scale.set(1, Math.max(.001, out(seg(t, 9.0, 9.9))), 1); mound.visible = t > 9 && fin > .01;
    // logo
    const l = elastic(seg(t, 10, 11.3)) * fin;
    logoPivot.scale.setScalar(Math.max(.0001, l));
    logoPivot.rotation.y = (1 - out(seg(t, 10, 11.5))) * Math.PI * 2 + Math.sin(now * .7) * .12;
    logoPivot.position.y = LOGO.y + Math.sin(now * 1.1 + 1) * .02;
    const sw = seg(t, 11.4, 12.1);
    sheen.position.set(LOGO.x - .7 + sw * 1.4, LOGO.y, LOGO.z + .12); sheen.visible = sw > 0 && sw < 1;

    // luces
    roseGlow.material.opacity = (.25 + .5 * seg(t, 2.5, 3.2) + .15 * Math.sin(now * 2)) * amb * (t > .5 ? 1 : 0);
    mouthGlow.material.opacity = (seg(t, 4.5, 9.6) * .7 + Math.exp(-Math.max(0, t - 9.6) * 2) * (t > 9.6 ? 1.2 : 0)) * fin;
    mouthGlow.scale.setScalar(.6 + level * .6 + (t > 9.6 ? Math.exp(-(t - 9.6) * 2) : 0) * 1.5);
    logoGlow.material.opacity = seg(t, 10, 10.8) * (.55 + .2 * Math.sin(now * 2.4)) * fin;
    setRays(roseRays, amb * (.15 + .6 * seg(t, 2.5, 3.4)), now); roseRays.rotation.z = now * .12;
    setRays(logoRays, seg(t, 10, 11) * fin * .8, now); logoRays.rotation.z = -now * .1;
    const mr = seg(t, 9.6, 10.6);
    mouthRing.material.opacity = mr > 0 && mr < 1 ? (1 - mr) : 0; mouthRing.scale.setScalar(R_TOP * 2 + mr * 1.4);

    // eventos
    if (at(t, .05)) { ring(V(0, 0, .03), .4, 7, 0xff8fc4, 1.2); burstStreaks(V(0, .2, .05), 26, V(0, .4, 1), 1.6); }
    if (at(t, .6)) burstStars(ROSE.clone().setZ(.1), 18, .7);
    if (at(t, 2.62)) { petalBurst(ROSE, 46, 1.1); burstStars(ROSE, 36, 1.2); ring(ROSE, .5, 4, 0xffb0d6, .9); burstStreaks(ROSE, 24, null, 1.8); }
    if (at(t, 4.2)) { ring(MOUTH, .3, 3, 0xffffff, .7); burstStars(MOUTH, 16, .6); }
    if (at(t, 9.6)) {
      burstStreaks(MOUTH, 40, V(0, 1, 0), 2.2, 1.4, pick([0xffffff, 0xffc4e1]));
      burstStars(MOUTH, 40, 1.1); ring(MOUTH, .4, 5, 0xffd6ea, 1);
      for (let i = 0; i < 10; i++) smoke.emit({ pos: MOUTH.clone().add(V(rnd(-.05, .05), .05, rnd(-.05, .05))), vel: V(rnd(-.12, .12), rnd(.25, .5), rnd(-.08, .08)), size: rnd(.3, .5), grow: 2, life: rnd(2.2, 3.4), color: pick([0xd77aa8, 0xc88ab8, 0xe09ac0]) , fade: .6, fadeIn: .2, spin: V(0, 0, rnd(-.6, .6)) });
    }
    if (at(t, 10.1)) { ring(LOGO, .6, 4, 0xffe0f0, 1); burstStars(LOGO, 40, 1.4); burstStreaks(LOGO, 30, null, 2); petalBurst(LOGO, 24, .9); }

    // emisores continuos
    rate("amb", 16 * amb, dt, () => star(V(rnd(-.9, .9), rnd(-1.9, 2.1), rnd(.05, 1.1))));
    rate("rain", (t > 3 ? 6 : 1.5) * amb, dt, () => petals.emit({ pos: V(rnd(-1.1, 1.1), rnd(1.9, 2.4), rnd(0, 1.1)), size: rnd(.06, .11), life: rnd(5, 8), fn: flutter, ph: rnd(0, 6), color: pick([0xffffff, 0xffe0ee]), fade: .2, spin: V(rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)) }));
    rate("leafOrbit", (t > .8 && t < 2.6 ? 9 : 0), dt, () => {
      const a0 = rnd(0, 6.3), r0 = rnd(.35, .55);
      leaves.emit({ pos: ROSE.clone(), size: rnd(.07, .11), life: 1.6, a0, r0, fade: .3, spin: V(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)),
        fn: (p) => { const a = p.a0 + p.age * 4, rr = p.r0 * (1 - p.age / p.life * .5); p.pos.set(ROSE.x + Math.cos(a) * rr, ROSE.y - .2 + p.age * .35, ROSE.z + Math.sin(a) * rr * .7); } });
    });
    rate("stream", t > 4.6 && t < 9.4 ? 30 : 0, dt, stream);
    rate("mouthStars", t > 4.8 && t < 9.6 ? 10 : 0, dt, () => star(MOUTH.clone().add(V(rnd(-.08, .08), rnd(0, .1), rnd(-.08, .08))), { vel: V(rnd(-.2, .2), rnd(.2, .6), rnd(-.1, .2)), size: rnd(.04, .09) }));
    rate("smoke", (t > 9.6 && t < 12.9 ? 3 : 0) * fin, dt, () => smoke.emit({ pos: MOUTH.clone().add(V(0, .08, 0)), vel: V(rnd(-.06, .06), rnd(.18, .3), rnd(-.04, .04)), size: rnd(.22, .35), grow: 2.2, life: rnd(2.4, 3.2), color: pick([0xb8608c, 0xa8709c]), fade: .6, fadeIn: .25, spin: V(0, 0, rnd(-.5, .5)) }));
    rate("coneSparks", t > 3.1 && t < 4.4 ? 40 : 0, dt, () => streaks.emit({ pos: conePivot.position.clone().add(V(rnd(-.15, .15), rnd(-.7, .2), rnd(-.1, .15))), vel: V(rnd(-.2, .2), rnd(-.8, -.3), rnd(-.1, .3)), size: rnd(.03, .06), life: rnd(.4, .8), color: pick([0xffc4e1, 0xffffff]) }));
    rate("logoSparks", t > 11 && t < 12.9 ? 8 : 0, dt, () => star(LOGO.clone().add(V(rnd(-.5, .5), rnd(-.25, .25), rnd(0, .15))), { size: rnd(.05, .11) }));

    prev = t;
  };
}
