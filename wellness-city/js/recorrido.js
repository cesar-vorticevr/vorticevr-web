// Isla Yaxché: recorrido aéreo con las palomas (botón «🕊️ Dar recorrido aéreo» en la isla del árbol).
// Llegan palomas blancas de todos lados y te rodean; te elevan sentado con las piernas cruzadas, como en el milagro, y te llevan
// volando: rodean el árbol de la vida, salen sobre los locales, dan la vuelta a toda la isla (auditorio, escenario chico, los cuatro
// jardines, el muelle y la portada), cruzan por encima del árbol y te regresan al punto de donde saliste. Puedes voltear a todos
// lados, pero no moverte: las palomas te llevan. Al final te dejan en el piso y se van volando.
import * as THREE from "three";
import { texBrillo } from "./mundo.js";

const azar = (a, b) => a + Math.random() * (b - a);
const suave = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const VEL = 11, ACEL = 1.1;           // m/s en crucero; aceleración al salir y al llegar
const LLEGAN = 4.5;                   // segundos que tardan las palomas en llegar y rodearte

// La magia del recorrido: una espiral de chispas doradas que sube a tu alrededor, un aura que te envuelve, una luz cálida,
// una estela de chispas que van dejando las palomas y, al despegar, un estallido de luz. Todo aditivo: el color negro es invisible.
function crearMagia(scene, { ligero }) {
  const N = ligero ? 70 : 150, M = ligero ? 110 : 240, ALTO = 3.4;
  const puntos = (n, tam) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const m = new THREE.Points(geo, new THREE.PointsMaterial({ size: tam, map: texBrillo("#ffe6a8"), vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.frustumCulled = false; m.visible = false; scene.add(m); return m;
  };
  const espiral = puntos(N, 0.24), estela = puntos(M, 0.2);
  const ORO = new THREE.Color("#ffd98a"), LILA = new THREE.Color("#e3c9ff"), BLANCO = new THREE.Color("#fff6e0");
  const E = Array.from({ length: N }, (_, i) => ({ fase: Math.random() * 6.283, r: 0.7 + Math.random() * 0.9, h: Math.random() * ALTO,
    vel: 0.45 + Math.random() * 0.5, c: i % 5 === 0 ? LILA : i % 3 === 0 ? BLANCO : ORO }));
  const S = Array.from({ length: M }, () => ({ vida: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), c: ORO }));
  let sig = 0;
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo("#ffdca0"), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  aura.visible = false; scene.add(aura);
  const luz = ligero ? null : new THREE.PointLight("#ffd6a0", 0, 9, 1.6);
  if (luz) scene.add(luz);
  function soltar(p, v, vida, c) {
    const q = S[sig]; sig = (sig + 1) % M;
    q.p.copy(p); q.v.copy(v); q.vida = q.max = vida; q.c = c;
  }
  const tmp = new THREE.Vector3(), tv = new THREE.Vector3();
  return {
    // el estallido al despegar: un anillo de chispas que se abre y sube
    estallido(c) {
      for (let i = 0; i < Math.min(80, M / 2); i++) {
        const a = Math.random() * 6.283, sp = 2 + Math.random() * 3;
        soltar(tmp.set(c.x, c.y + 0.4 + Math.random() * 1.4, c.z), tv.set(Math.cos(a) * sp, 1 + Math.random() * 2.5, Math.sin(a) * sp), 1 + Math.random() * 0.8, i % 4 ? ORO : LILA);
      }
    },
    update(dt, t, c, k, emisores, sube) {
      const ve = k > 0.002;
      espiral.visible = estela.visible = aura.visible = ve || S.some((q) => q.vida > 0);
      if (luz) { luz.intensity = 2.4 * k * (1 + sube); luz.position.set(c.x, c.y + 1.4, c.z); }
      if (!espiral.visible) return;
      // espiral alrededor de ti; al despegar sube más rápido y más brillante
      const pe = espiral.geometry.attributes.position.array, ce = espiral.geometry.attributes.color.array;
      for (let i = 0; i < N; i++) {
        const e = E[i];
        e.h += e.vel * (1 + sube * 2.2) * dt; if (e.h > ALTO) e.h -= ALTO;
        const u = e.h / ALTO, a = e.fase + e.h * 1.6 + t * 0.9, rr = e.r * (1 - u * 0.45) + sube * 0.6;
        pe[i * 3] = c.x + Math.cos(a) * rr; pe[i * 3 + 1] = c.y - 0.3 + e.h; pe[i * 3 + 2] = c.z + Math.sin(a) * rr;
        const b = k * Math.sin(Math.PI * u) * (0.55 + 0.45 * Math.sin(t * 9 + i * 1.7)) * (1 + sube * 0.8);
        ce[i * 3] = e.c.r * b; ce[i * 3 + 1] = e.c.g * b; ce[i * 3 + 2] = e.c.b * b;
      }
      espiral.geometry.attributes.position.needsUpdate = espiral.geometry.attributes.color.needsUpdate = true;
      // las palomas dejan chispas que caen despacio
      if (ve) for (const q of emisores) if (Math.random() < dt * 9) soltar(q, tv.set((Math.random() - 0.5) * 0.3, -0.25 - Math.random() * 0.3, (Math.random() - 0.5) * 0.3), 1.1 + Math.random() * 0.6, Math.random() < 0.25 ? LILA : ORO);
      const ps = estela.geometry.attributes.position.array, cs = estela.geometry.attributes.color.array;
      for (let i = 0; i < M; i++) {
        const q = S[i];
        if (q.vida > 0) { q.vida -= dt; q.p.addScaledVector(q.v, dt); q.v.multiplyScalar(1 - dt * 1.2); q.v.y -= dt * 0.15; }
        const b = Math.max(0, q.vida / q.max) * (0.6 + 0.4 * Math.sin(t * 12 + i));
        ps[i * 3] = q.p.x; ps[i * 3 + 1] = q.p.y; ps[i * 3 + 2] = q.p.z;
        cs[i * 3] = q.c.r * b; cs[i * 3 + 1] = q.c.g * b; cs[i * 3 + 2] = q.c.b * b;
      }
      estela.geometry.attributes.position.needsUpdate = estela.geometry.attributes.color.needsUpdate = true;
      // el aura te envuelve y late despacio
      aura.position.set(c.x, c.y + 1.0, c.z);
      aura.scale.setScalar(3.2 + sube * 1.5 + Math.sin(t * 2.2) * 0.25);
      aura.material.opacity = k * (0.5 + sube * 0.4);
    },
  };
}

export function crearRecorrido({ scene, yo, mundo, palomas, ligero, alAvisar = () => {}, alMagia = () => {} }) {
  let r = null;
  const magia = crearMagia(scene, { ligero });

  // la ruta: sube, rodea el árbol, sale a dar la vuelta a la isla (el sur más afuera, para ver el muelle) y regresa por encima del árbol
  function ruta(S) {
    const a0 = Math.atan2(S.z, S.x) || Math.PI / 2, en = (a, rr, y) => new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    const pts = [new THREE.Vector3(S.x, S.y + 0.7, S.z), new THREE.Vector3(S.x * 1.15, S.y + 9, S.z * 1.15)];
    for (const k of [0.8, 1.7, 2.6]) pts.push(en(a0 + k, 30, 31 + k * 2));               // alrededor del árbol (mide 26 m)
    pts.push(en(a0 + 3.3, 70, 40));                                                       // sobre los locales, hacia afuera
    for (let k = 1; k <= 8; k++) {                                                        // la vuelta a la isla
      const a = a0 + Math.PI + k * (Math.PI / 4), sur = Math.max(0, Math.sin(a));         // al sur, el muelle y la portada
      pts.push(en(a, 108 + sur * 30, 40 - sur * 10));
    }
    pts.push(en(a0 + Math.PI, 55, 40), new THREE.Vector3(0, 42, 0));                      // de regreso, por encima del árbol
    pts.push(new THREE.Vector3(S.x * 1.1, S.y + 12, S.z * 1.1), new THREE.Vector3(S.x, S.y + 0.7, S.z));
    return new THREE.CatmullRomCurve3(pts, false, "centripetal");
  }
  // de regreso antes de tiempo («Regresar ya»): derecho al punto de salida
  function rutaCorta(desde, S) {
    const medio = desde.clone().lerp(new THREE.Vector3(S.x, S.y, S.z), 0.5); medio.y = Math.max(desde.y, 34);
    return new THREE.CatmullRomCurve3([desde.clone(), medio, new THREE.Vector3(S.x, S.y + 12, S.z), new THREE.Vector3(S.x, S.y + 0.7, S.z)], false, "centripetal");
  }

  function iniciar() {
    if (r) return false;
    const p = yo.g.position, S = { x: p.x, y: p.y, z: p.z };
    const curva = ruta(S);
    yo.parar(); yo.expresion = null; yo.llevar(true);
    const n = ligero ? 8 : 14, ps = palomas.escolta(n);
    // cada paloma sale de lejos, de cualquier lado, y llega a su lugar en el anillo que te rodea
    ps.forEach((d, i) => {
      const a = azar(0, Math.PI * 2), lejos = azar(28, 45);
      d.desde = new THREE.Vector3(p.x + Math.cos(a) * lejos, p.y + azar(8, 18), p.z + Math.sin(a) * lejos);
      d.ang = (i / n) * Math.PI * 2 + azar(-0.2, 0.2); d.rad = azar(1.0, 1.9); d.alto = azar(-0.2, 2.4);
      d.w = azar(0.5, 0.85); d.fase = azar(0, 6.28); d.retraso = azar(0, 1.4);
      d.g.position.copy(d.desde); d.prev = d.g.position.clone(); d.ultima = new THREE.Vector3();
    });
    r = { S, curva, largo: curva.getLength(), s: 0, t: 0, ps, avisados: new Set(), regresa: false, fin: 0, estallo: false };
    alAvisar("🕊️ Llegan las palomas…", 3500);
    return true;
  }
  function regresar() {
    if (!r || r.regresa || r.fin) return;
    r.regresa = true;
    const p = r.curva.getPointAt(Math.min(1, r.s / r.largo));
    r.curva = rutaCorta(p, r.S); r.largo = r.curva.getLength(); r.s = 0;
    alAvisar("🕊️ Las palomas te regresan", 3000);
  }

  // Saltar desde la saliente del mirador: saltas hacia afuera, caes un momento y, en corto, llegan las palomas, te agarran y te
  // bajan con cuidado (levitando) al pasto del paseo, dentro del círculo. Usa el mismo final que el recorrido (te dejan y se van).
  const LLEGAN_SALTO = 1.05;
  function saltar(dir, aterriza) {
    if (r) return false;
    const p = yo.g.position, P0 = p.clone(), v0 = new THREE.Vector3(dir.x * 3.3, 3.0, dir.z * 3.3);
    const bal = (t, out = new THREE.Vector3()) => out.set(P0.x + v0.x * t, P0.y + v0.y * t - 4.9 * t * t, P0.z + v0.z * t);
    const S = { x: aterriza.x, y: aterriza.y, z: aterriza.z }, A = bal(LLEGAN_SALTO);
    // te agarran, frenan la caída y planean hacia afuera y abajo, en una curva suave
    const curva = new THREE.CatmullRomCurve3([
      A.clone(), new THREE.Vector3(A.x + dir.x * 3, A.y - 1.2, A.z + dir.z * 3),
      new THREE.Vector3((A.x + S.x) / 2 + dir.z * 4, (A.y + S.y) / 2 + 1, (A.z + S.z) / 2 - dir.x * 4),
      new THREE.Vector3(S.x - dir.x * 3, S.y + 2.2, S.z - dir.z * 3), new THREE.Vector3(S.x, S.y + 0.7, S.z)], false, "centripetal");
    yo.g.rotation.y = Math.atan2(dir.x, dir.z); yo.saltar();
    const n = ligero ? 7 : 11, ps = palomas.escolta(n);
    ps.forEach((d, i) => {   // ya venían cerca: llegan de los lados y de arriba en un segundo
      const a = azar(0, Math.PI * 2), lejos = azar(7, 12);
      d.desde = new THREE.Vector3(A.x + Math.cos(a) * lejos, A.y + azar(3, 7), A.z + Math.sin(a) * lejos);
      d.ang = (i / n) * Math.PI * 2 + azar(-0.2, 0.2); d.rad = azar(0.9, 1.6); d.alto = azar(0, 2.2);
      d.w = azar(0.5, 0.85); d.fase = azar(0, 6.28); d.retraso = azar(0, 0.25);
      d.g.position.copy(d.desde); d.prev = d.g.position.clone(); d.ultima = new THREE.Vector3();
    });
    r = { S, curva, largo: curva.getLength(), s: 0, t: 0, ps, avisados: new Set(mundo.destinos.map((d) => d.nombre)), regresa: true, fin: 0, estallo: false,
      salto: { bal, llegan: LLEGAN_SALTO } };
    alAvisar("🕊️ ¡Las palomas te atrapan!", 3000);
    return true;
  }

  // Mientras estás sentado en el mirador, a veces pasa una parvada de palomas volando enfrente de ti
  let pasando = null;
  function pasan(c, frente) {
    if (pasando || r) return false;
    const lado = Math.random() < 0.5 ? 1 : -1, sx = -frente.z * lado, sz = frente.x * lado, d = azar(7, 12), h = azar(-1, 2.5);
    const pts = [
      new THREE.Vector3(c.x + frente.x * (d + 8) - sx * 40, c.y + h + 6, c.z + frente.z * (d + 8) - sz * 40),
      new THREE.Vector3(c.x + frente.x * d - sx * 12, c.y + h + 1.5, c.z + frente.z * d - sz * 12),
      new THREE.Vector3(c.x + frente.x * (d - 1.5), c.y + h, c.z + frente.z * (d - 1.5)),
      new THREE.Vector3(c.x + frente.x * d + sx * 12, c.y + h + 1, c.z + frente.z * d + sz * 12),
      new THREE.Vector3(c.x + frente.x * (d + 10) + sx * 40, c.y + h + 7, c.z + frente.z * (d + 10) + sz * 40)];
    const curva = new THREE.CatmullRomCurve3(pts, false, "centripetal"), n = ligero ? 4 : 6;
    const ps = palomas.escolta(n);
    ps.forEach((q, i) => { q.of = new THREE.Vector3(azar(-1.6, 1.6), azar(-0.8, 0.8), azar(-1.6, 1.6)); q.retraso = i * 0.12 + azar(0, 0.2); q.fase = azar(0, 6); q.prev = new THREE.Vector3(); q.g.visible = false; });
    pasando = { curva, largo: curva.getLength(), t: 0, ps };
    return true;
  }
  function moverPasan(dt, t) {
    if (!pasando) return;
    pasando.t += dt;
    let todas = true;
    for (const q of pasando.ps) {
      const u = ((pasando.t - q.retraso) * 9) / pasando.largo;
      if (u >= 1) { q.g.visible = false; continue; }
      todas = false;
      if (u < 0) continue;
      pasando.curva.getPointAt(u, pos).add(q.of); pos.y += Math.sin(t * 2 + q.fase) * 0.15;
      if (!q.g.visible) { q.g.visible = true; q.prev.copy(pos); }
      const dx = pos.x - q.prev.x, dy = pos.y - q.prev.y, dz = pos.z - q.prev.z, h = Math.hypot(dx, dz);
      if (h > 1e-4) { q.g.rotation.y = Math.atan2(dx, dz); q.g.rotation.x = -Math.atan2(dy, h) * 0.6; }
      q.g.position.copy(pos); q.prev.copy(pos);
      const planea = Math.sin(t * 0.8 + q.fase) > 0.4;
      q.poner(planea ? "Planear" : "Aletear", planea ? 1 : 1.3); q.mezcla.update(dt);
    }
    if (todas && pasando.t > 2) { palomas.quitar(pasando.ps); pasando = null; }
  }

  const pos = new THREE.Vector3(), tan = new THREE.Vector3(), v = new THREE.Vector3();
  function update(dt, t) {
    moverPasan(dt, t);
    if (!r) { magia.update(dt, t, yo.g.position, 0, [], 0); return; }   // las últimas chispas se apagan solas
    r.t += dt;
    const p = yo.g.position;
    // 1) llegan las palomas; 2) te elevan y te llevan por la ruta; 3) te dejan y se van
    let k = 0;   // 0..1: qué tan «agarrado» estás (brillo y anillo de palomas)
    if (!r.fin) {
      const llegan = r.salto ? r.salto.llegan : LLEGAN;
      if (r.t > llegan) {
        if (r.salto && yo.saltando) { yo.saltando = false; }
        const hecho = r.s, falta = r.largo - r.s;
        const vel = r.salto ? Math.min(4.2, 2.2 + hecho * 0.6, Math.sqrt(2 * 0.7 * falta) + 0.3)
          : Math.min(VEL, Math.sqrt(2 * ACEL * hecho) + 0.6, Math.sqrt(2 * ACEL * falta) + 0.35);
        r.s = Math.min(r.largo, r.s + vel * dt);
        if (r.s >= r.largo - 0.01) { r.fin = r.t; alAvisar("🕊️ De vuelta en tierra", 2500); }
      }
      const u = r.s / r.largo;
      r.curva.getPointAt(u, pos);
      // antes de salir flotas poquito, ya rodeado de palomas
      const flota = r.t < LLEGAN ? suave((r.t - 2) / (LLEGAN - 2)) * 0.7 : 0.7;
      if (r.salto && r.t <= r.salto.llegan) r.salto.bal(r.t, pos);   // el salto: vas cayendo
      else if (r.s === 0 && !r.salto) pos.y = r.S.y + flota;
      p.copy(pos); p.y += Math.sin(t * 1.3) * 0.15 * Math.min(1, r.s / 20);
      r.curva.getTangentAt(Math.min(0.999, u), tan);
      if (r.s > 0.5) yo.g.rotation.y = Math.atan2(tan.x, tan.z);
      k = Math.min(1, r.t / llegan);
      // lo que vas viendo
      for (const d of mundo.destinos) {
        if (r.s < 30 || r.avisados.has(d.nombre) || Math.hypot(d.x - p.x, d.z - p.z) > 42) continue;
        r.avisados.add(d.nombre); alAvisar(`${d.icono} ${d.nombre}`, 3200);
      }
    } else {
      // al final bajas al piso y las palomas se van
      const u = suave((r.t - r.fin) / 1.2);
      p.y = r.S.y + 0.7 * (1 - u);
      k = 1 - suave((r.t - r.fin) / 2.5);
    }
    yo.brillar(0.28 * k);
    // el momento mágico: cuando ya te rodean, un destello y te elevas
    const llegan = r.salto ? r.salto.llegan : LLEGAN;
    if (!r.estallo && r.t > llegan - (r.salto ? 0.05 : 0.5)) { r.estallo = true; magia.estallido(p); alMagia(); }
    const sube = r.fin ? 0 : Math.max(0, 1 - Math.abs(r.t - (llegan + 1.2)) / 2.4);
    magia.update(dt, t, p, k, r.ps.map((d) => d.g.position), sube);

    for (const d of r.ps) {
      const g = d.g.position;
      d.ang += d.w * dt;
      // su lugar en el anillo que te rodea (gira y sube y baja suave)
      const lugar = v.set(p.x + Math.cos(d.ang) * d.rad, p.y + d.alto + Math.sin(t * 1.7 + d.fase) * 0.25, p.z + Math.sin(d.ang) * d.rad);
      if (!r.fin) {
        const u = suave((r.t - d.retraso) / (r.salto ? r.salto.llegan - d.retraso : LLEGAN - 1.4));
        if (u < 1) g.copy(d.desde).lerp(lugar, u); else g.copy(lugar);
        if (u < 1) g.y += Math.sin(u * Math.PI) * 3;   // llegan en curva, desde arriba
      } else {
        // se van: hacia afuera y hacia arriba
        const s = r.t - r.fin - d.retraso * 0.4;
        if (s > 0) { d.ultima.set(Math.cos(d.ang) * 6, 3.5, Math.sin(d.ang) * 6); g.addScaledVector(d.ultima, dt * Math.min(1, s)); d.rad += dt * 4 * s; }
        else g.copy(lugar);
      }
      // mira hacia donde se mueve
      const dx = g.x - d.prev.x, dy = g.y - d.prev.y, dz = g.z - d.prev.z, h = Math.hypot(dx, dz);
      if (h > 1e-4) { d.g.rotation.y = Math.atan2(dx, dz); d.g.rotation.x = -Math.atan2(dy, h) * 0.6; d.g.rotation.z = -0.35; }
      d.prev.copy(g);
      const planea = !r.fin && r.t > llegan && Math.sin(t * 0.6 + d.fase) > 0.55;
      d.poner(planea ? "Planear" : "Aletear", planea ? 1 : 1.25);
      d.mezcla.update(dt);
    }
    if (r.fin && r.t - r.fin > 5) terminar();
  }
  function terminar() {
    if (!r) return;
    palomas.quitar(r.ps);
    const S = r.S; yo.g.position.set(S.x, S.y, S.z);
    yo.llevar(false); yo.brillar(0);
    r = null;
  }

  return {
    iniciar, regresar, update, saltar, pasan,
    get pasando() { return !!pasando; },
    get estadoPasan() { return pasando; },
    get activo() { return !!r; },
    get enTierra() { return !!r && !!r.fin; },
    get rumbo() { return r ? yo.g.rotation.y : 0; },
    get estado() { return r; },
  };
}
