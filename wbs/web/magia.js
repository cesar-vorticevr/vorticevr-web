// La magia de la página web del Summit (15 dic 2026, César: "hazlo muy mágico e interactivo tipo Vórtice VR... distribuye toda la
// parte 2D para que llame la atención"). Lo mismo que la portada de vorticevr.mx, con la identidad del Summit:
//  · vortice(): miles de partículas de oro y verde que giran en un vórtice y forman el sello del WBS; se apartan del cursor, estallan
//    al tocarlas y se dispersan al bajar (three.js, solo aquí).
//  · portal(): todo enlace a la isla 3D abre un portal de luz antes de irse.
//  · revelar(), inclinar(), chispas(), progreso(), contar(): lo que aparece al bajar, tarjetas que se inclinan con el cursor, la estela
//    dorada del cursor, la barra de avance y los números que cuentan.
// Con «reducir movimiento» todo queda quieto.
const REDUCIR = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINO = matchMedia("(pointer: fine)").matches;
const SELLO = new URL("../modelos/locales/texturas/wbs-sello.png", import.meta.url).href;

// ---------- el vórtice que forma el sello ----------
async function muestraSello(n) {
  const img = new Image(); img.src = SELLO; await img.decode();
  const S = 200, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S).data, px = [];
  for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) { const k = (y * S + i) * 4; if (d[k + 3] > 170) px.push([i, y, d[k], d[k + 1], d[k + 2]]); }
  const out = [];
  for (let j = 0; j < n; j++) { const p = px[(Math.random() * px.length) | 0]; out.push({ x: (p[0] + Math.random() - 0.5) / S - 0.5, y: 0.5 - (p[1] + Math.random() - 0.5) / S, r: Math.min(1, p[2] / 255 * 1.15), g: Math.min(1, p[3] / 255 * 1.1), b: p[4] / 255 }); }
  return out;
}
export async function vortice(canvas, hero) {
  if (!canvas || !hero) return () => {};
  const respaldo = () => { canvas.hidden = true; hero.classList.add("sin-vortice"); };
  let THREE;
  try { THREE = await import("three"); } catch { respaldo(); return () => {}; }
  const chico = innerWidth < 760;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" }); } catch { respaldo(); return () => {}; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, chico ? 1.5 : 1.75));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100); camera.position.set(0, 0, 7);
  const N = chico ? 7000 : 13000;
  const marca = await muestraSello(N);
  const pos = new Float32Array(N * 3), tgt = new Float32Array(N * 3), orb = new Float32Array(N * 4), cL = new Float32Array(N * 3), cV = new Float32Array(N * 3), rnd = new Float32Array(N);
  // oro, oro claro, crema, verde selva claro y verde hoja
  const pal = [[0.93, 0.78, 0.45], [1, 0.9, 0.62], [0.98, 0.95, 0.86], [0.45, 0.75, 0.55], [0.2, 0.48, 0.34]];
  for (let i = 0; i < N; i++) {
    const m = marca[i]; tgt.set([m.x * 2.9, m.y * 2.9, (Math.random() - 0.5) * 0.08], i * 3); cL.set([m.r, m.g, m.b], i * 3);
    const r = 0.35 + Math.pow(Math.random(), 0.65) * 4.6;
    orb.set([r, Math.random() * Math.PI * 2, (0.45 + Math.random() * 0.55) * (Math.random() < 0.04 ? -1 : 1), (Math.random() - 0.5) * 0.35 * (1 + r * 0.25)], i * 4);
    const u = Math.random(), c = pal[u < 0.38 ? 0 : u < 0.6 ? 1 : u < 0.72 ? 2 : u < 0.88 ? 3 : 4]; cV.set(c, i * 3);
    rnd[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aTarget", new THREE.BufferAttribute(tgt, 3)); g.setAttribute("aOrbit", new THREE.BufferAttribute(orb, 4));
  g.setAttribute("aColL", new THREE.BufferAttribute(cL, 3)); g.setAttribute("aColV", new THREE.BufferAttribute(cV, 3)); g.setAttribute("aRand", new THREE.BufferAttribute(rnd, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);
  const U = { uTime: { value: 0 }, uForm: { value: 0 }, uScatter: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uMouse: { value: new THREE.Vector2(9, 9) }, uPush: { value: 0 }, uOff: { value: new THREE.Vector2() }, uBurst: { value: 0 }, uScale: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aTarget; attribute vec4 aOrbit; attribute vec3 aColL; attribute vec3 aColV; attribute float aRand;
      uniform float uTime,uForm,uScatter,uPx,uPush,uBurst,uScale; uniform vec2 uMouse,uOff; varying vec3 vC; varying float vA;
      void main(){
        float r=aOrbit.x*mix(1.,.7,step(.7,aRand)*uForm), a=aOrbit.y+uTime*aOrbit.z*(.9/(r+.4));
        r*=1.0+.06*sin(uTime*.7+aRand*20.0);
        vec3 vp=vec3(cos(a)*r+uOff.x, sin(a)*r*.32+aOrbit.w+uOff.y, sin(a)*r*.95);
        float f=clamp(uForm*1.6-aRand*.6,0.,1.); f=f*f*(3.-2.*f); f*=1.-uScatter;
        f*=1.-uBurst*(.6+.4*aRand);
        f*=step(aRand,.7);
        vec3 tp=aTarget*uScale+vec3(uOff,0.)+.012*vec3(sin(uTime*1.3+aRand*40.),cos(uTime*1.1+aRand*31.),0.);
        vec3 p=mix(vp,tp,f);
        vec2 d=p.xy-uMouse; float k=exp(-dot(d,d)*5.0)*uPush;
        p.xy+=normalize(d+1e-4)*k*.55; p.z+=k*.6;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float sz=mix(1.5+aRand*2.2, 2.5, f);
        gl_PointSize=sz*uPx*(7.0/-mv.z);
        vC=mix(aColV,aColL,f); vA=mix(.45+.4*aRand,.95,f)*(.8+.2*sin(uTime*2.+aRand*60.));
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main(){ vec2 c=gl_PointCoord-.5; float d=length(c); if(d>.5) discard; float a=smoothstep(.5,.08,d)*vA; gl_FragColor=vec4(vC,a); }`,
  });
  const pts = new THREE.Points(g, mat), grupo = new THREE.Group(); grupo.add(pts); scene.add(grupo);
  // polvo de estrellas al fondo
  const SN = chico ? 450 : 850, sp = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) sp.set([(Math.random() - 0.5) * 30, (Math.random() - 0.5) * 18, -6 - Math.random() * 10], i * 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const polvo = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xf1dfb4, size: 0.04, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(polvo);
  function tam() {
    const w = hero.clientWidth, h = hero.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const vh = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z, vw = vh * camera.aspect;
    if (w / h > 1.1) { U.uScale.value = 1; U.uOff.value.set(Math.min(vw * 0.22, 2.7), 0.1); grupo.position.set(vw * 0.1, 0, 0); }
    else { U.uScale.value = Math.min(0.9, (vw * 0.52) / 2.9); U.uOff.value.set(0, vh * 0.25); grupo.position.set(0, vh * 0.06, 0); }
    U.uPx.value = renderer.getPixelRatio();
  }
  tam(); addEventListener("resize", tam);
  const ray = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  let pushT = 0, incX = 0, incY = 0, tx = 0, ty = 0, burstT = 0;
  const mover = (e) => {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); if (ray.ray.intersectPlane(plano, hit)) { hit.sub(grupo.position); U.uMouse.value.set(hit.x, hit.y); pushT = 1; }
    tx = ndc.x; ty = ndc.y;
  };
  hero.addEventListener("pointermove", mover, { passive: true });
  hero.addEventListener("pointerleave", () => { pushT = 0; tx = ty = 0; });
  hero.addEventListener("click", (e) => { if (e.target.closest("a,button")) return; burstT = 1; });
  addEventListener("deviceorientation", (e) => { if (e.gamma == null) return; tx = Math.max(-1, Math.min(1, e.gamma / 30)); ty = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); }, { passive: true });
  let visible = true; const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0 }); io.observe(hero);
  const reloj = new THREE.Clock(), t0 = performance.now();
  let vivo = true;
  function cuadro() {
    const dt = Math.min(reloj.getDelta(), 0.05);
    if (REDUCIR) { U.uForm.value = 1; renderer.render(scene, camera); return; }
    U.uTime.value += dt;
    const desde = (performance.now() - t0) / 1000; U.uForm.value = Math.min(1, Math.max(0, (desde - 0.3) / 2.6));
    U.uScatter.value = Math.min(1, Math.max(0, scrollY / (hero.clientHeight * 0.75)));
    U.uPush.value += (pushT - U.uPush.value) * 0.08;
    burstT = Math.max(0, burstT - dt * 0.55); U.uBurst.value = Math.sin(Math.min(1, burstT) * Math.PI * 0.5);
    incX += (ty * 0.18 - incX) * 0.05; incY += (tx * 0.28 - incY) * 0.05; grupo.rotation.set(-incX, incY, 0);
    pts.rotation.z = U.uScatter.value * 0.6; polvo.rotation.z += dt * 0.004;
    renderer.render(scene, camera);
  }
  if (REDUCIR) { cuadro(); addEventListener("resize", cuadro); }
  else renderer.setAnimationLoop(() => { if (vivo && visible && !document.hidden) cuadro(); });
  // se apaga al salir del inicio (la vista se rearma)
  return () => { vivo = false; renderer.setAnimationLoop(null); io.disconnect(); removeEventListener("resize", tam); g.dispose(); sg.dispose(); mat.dispose(); renderer.dispose(); };
}

// ---------- el portal a la isla ----------
export function portal({ antes } = {}) {
  const capa = document.createElement("div"); capa.className = "portal-salto"; capa.setAttribute("aria-hidden", "true");
  capa.innerHTML = `<div class="ps-remolino"></div><div class="ps-aros"><i></i><i></i><i></i></div><img src="${SELLO}" alt=""><p>Entrando a la isla</p>`;
  document.body.appendChild(capa);
  addEventListener("pageshow", () => capa.classList.remove("on"));   // al regresar con «atrás»
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-isla]");
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    antes?.(a);
    if (REDUCIR) return;   // va directo
    e.preventDefault();
    capa.style.setProperty("--x", e.clientX ? e.clientX + "px" : "50%"); capa.style.setProperty("--y", e.clientY ? e.clientY + "px" : "50%");
    capa.classList.add("on");
    setTimeout(() => { location.href = a.href; }, 950);
  });
}

// ---------- lo que aparece al bajar ----------
let obs = null;
export function revelar(raiz = document) {
  if (REDUCIR || !("IntersectionObserver" in window)) { raiz.querySelectorAll(".revela").forEach((el) => el.classList.add("visto")); return; }
  obs ||= new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("visto"); obs.unobserve(x.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  raiz.querySelectorAll(".revela:not(.visto)").forEach((el) => obs.observe(el));
}

// ---------- tarjetas que se inclinan con el cursor (y un brillo que lo sigue) ----------
export function inclinar(raiz = document) {
  if (REDUCIR || !FINO) return;
  raiz.querySelectorAll(".inclina").forEach((el) => {
    if (el.dataset.inclina) return; el.dataset.inclina = 1;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty("--rx", ((0.5 - y) * 9).toFixed(2) + "deg"); el.style.setProperty("--ry", ((x - 0.5) * 11).toFixed(2) + "deg");
      el.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); el.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    });
    el.addEventListener("pointerleave", () => { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); });
  });
}

// ---------- la estela dorada del cursor ----------
export function chispas() {
  if (REDUCIR || !FINO) return;
  const capa = document.createElement("div"); capa.className = "chispas"; capa.setAttribute("aria-hidden", "true"); document.body.appendChild(capa);
  let ult = 0, n = 0;
  addEventListener("pointermove", (e) => {
    const t = performance.now(); if (t - ult < 34) return; ult = t;
    if (n > 26) return; n++;
    const s = document.createElement("i"), d = 3 + Math.random() * 4;
    s.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;width:${d}px;height:${d}px;--dx:${(Math.random() - 0.5) * 30}px;--dy:${12 + Math.random() * 26}px`;
    capa.appendChild(s); setTimeout(() => { s.remove(); n--; }, 900);
  }, { passive: true });
}

// ---------- barra de avance arriba ----------
export function progreso() {
  const b = document.getElementById("progreso"); if (!b) return;
  const pinta = () => { const h = document.documentElement.scrollHeight - innerHeight; b.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; };
  addEventListener("scroll", pinta, { passive: true }); addEventListener("resize", pinta); pinta();
}

// ---------- números que cuentan al verse ----------
export function contar(raiz = document) {
  raiz.querySelectorAll("[data-cuenta]").forEach((el) => {
    const fin = +el.dataset.cuenta;
    if (REDUCIR || !("IntersectionObserver" in window)) { el.textContent = fin; return; }
    el.textContent = "0";
    const o = new IntersectionObserver(([x]) => {
      if (!x.isIntersecting) return; o.disconnect();
      const t0 = performance.now(), paso = (t) => { const k = Math.min(1, (t - t0) / 1400), v = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(fin * v); if (k < 1) requestAnimationFrame(paso); };
      requestAnimationFrame(paso);
    }, { threshold: 0.4 });
    o.observe(el);
  });
}
