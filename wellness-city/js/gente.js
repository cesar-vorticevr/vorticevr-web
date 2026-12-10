// Isla Yaxché: personas (tu personaje y visitantes de prueba). Mientras cargan los personajes de Meshy (personajes.js)
// se ve una figura sencilla (cápsula + cabeza); luego cada quien camina, corre, platica y baila con animaciones.
import * as THREE from "three";
import { PERSONAJES, BAILES } from "./personajes.js";

const RADIO = 0.4;
const geoCuerpo = new THREE.CapsuleGeometry(0.32, 0.86, 4, 10), geoCabeza = new THREE.SphereGeometry(0.22, 14, 10), geoVisor = new THREE.BoxGeometry(0.3, 0.08, 0.06);
const matPiel = new THREE.MeshStandardMaterial({ color: "#e9d2bc", roughness: 0.7 }), matVisor = new THREE.MeshStandardMaterial({ color: "#2b2622", roughness: 0.4 });

export function figura(color, sombras) {
  const g = new THREE.Group(), cuerpo = new THREE.Mesh(geoCuerpo, new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
  cuerpo.position.y = 0.8; g.add(cuerpo);
  const cabeza = new THREE.Mesh(geoCabeza, matPiel); cabeza.position.y = 1.72; g.add(cabeza);
  const visor = new THREE.Mesh(geoVisor, matVisor); visor.position.set(0, 1.74, 0.2); g.add(visor);   // hacia dónde mira
  cuerpo.castShadow = cabeza.castShadow = sombras;
  g.userData = { cuerpo, cabeza, visor };
  return g;
}

// Choques: cajas (pueden estar giradas), discos (el tronco), anillos con huecos (el estanque y el seto, con sus puentes y puertas)
// y el límite de la isla (hasta donde se puede entrar al agua).
// Se mueve por eje para resbalar sobre los muros.
const difAng = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export function choca(x, z, solidos, y = 0) {
  for (const s of solidos) {
    if (s.tipo === "nivel") { if (s.bloquea(x, z, y)) return true; continue; }
    if (s.tipo === "limite") { if (!s.dentro(x, z)) return true; continue; }
    if (s.tipo === "disco") { if (Math.hypot(x - s.cx, z - s.cz) < s.r + RADIO) return true; continue; }
    if (s.tipo === "anillo") {
      const d = Math.hypot(x, z);
      if (d > s.r0 - RADIO && d < s.r1 + RADIO) { const a = Math.atan2(z, x); if (!s.huecos.some(([c, h]) => difAng(a, c) < h - RADIO / d)) return true; }
      continue;
    }
    if (y > 3.2) continue;   // las cajas son de abajo: arriba (terraza del Pro) mandan los niveles
    const dx = x - s.cx, dz = z - s.cz;
    if (Math.abs(dx * s.ax[0] + dz * s.ax[1]) < s.hx + RADIO && Math.abs(dx * s.az[0] + dz * s.az[1]) < s.hz + RADIO) return true;
  }
  return false;
}
export function mover(p, dx, dz, solidos) {
  const x0 = p.x, z0 = p.z;
  const y = p.y || 0;
  if (choca(p.x, p.z, solidos, y)) { p.x += dx; p.z += dz; return true; }   // si quedó dentro de algo, puede salir
  if (!choca(p.x + dx, p.z, solidos, y)) p.x += dx;
  if (!choca(p.x, p.z + dz, solidos, y)) p.z += dz;
  return Math.hypot(p.x - x0, p.z - z0) > 1e-4;
}

// Ruta sencilla: entra y sale de los locales por su puerta; entre la plaza y las zonas de afuera, por el paso o el portal
export function ruta(desde, hasta, mundo) {
  const a = mundo.locales.find((L) => L.dentro(desde.x, desde.z)), b = mundo.locales.find((L) => L.dentro(hasta.x, hasta.z));
  if (a && a === b) return [{ x: hasta.x, z: hasta.z }];
  const pts = [];
  if (a) pts.push(a.puertaDentro, a.puertaFuera);
  pts.push(...mundo.pasos(a ? a.puertaFuera : desde, b ? b.puertaFuera : hasta));   // paso norte o portal sur si cambias de zona
  if (b) pts.push(b.puertaFuera, b.puertaDentro);
  pts.push(hasta);
  return pts.map((q) => ({ x: q.x, z: q.z }));
}

function girarHacia(g, dx, dz, k) {
  const meta = Math.atan2(dx, dz); let d = meta - g.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * k;
}
function balanceo(g, andando, t, fase) {
  if (g.userData.modelo) return;
  const b = andando ? Math.abs(Math.sin(t * 9 + fase)) * 0.06 : 0;
  g.userData.cuerpo.position.y = 0.8 + b; g.userData.cabeza.position.y = 1.72 + b;
}
// Velocidad a la que los clips no resbalan los pies (m/s, a la estatura de 1.8 m)
const PASO = { Caminar: 1.25, CaminarMujer: 1.2, Correr: 3.9 };
const caminar = (genero) => (genero === "m" ? "CaminarMujer" : "Caminar");
const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];

// Tu personaje: camina (o corre con Shift, el joystick hasta el borde o si tocas lejos), y puede bailar o hacer gestos.
// Levitar (milagro y recorrido aéreo): encima del clip de respirar, los brazos se abren abajo de los hombros y ondean despacio, las piernas
// van juntas, colgando, con los pies en punta. Se apunta cada hueso a una dirección del personaje (no a sus ejes), así sirve igual
// en los cuatro personajes aunque Meshy oriente distinto los huesos de cada uno. w (0 a 1) mezcla con la animación de abajo.
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(),
  _qm = new THREE.Quaternion(), _t = new THREE.Vector3(), _qi = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _qa = new THREE.Quaternion();
function huesosLevitar(modelo) {
  if (modelo.userData.levitar !== undefined) return modelo.userData.levitar;
  const B = {};
  modelo.traverse((o) => { if (o.isBone) { const n = o.name.replace(/^mixamorig[:_]?/, ""); B[n] = o; } });
  const par = (a, b) => (B[a] && B[b] ? [B[a], B[b]] : null);
  const L = { brazos: [], piernas: [] };
  for (const s of ["Left", "Right"]) {
    L.brazos.push([par(`${s}Arm`, `${s}ForeArm`), par(`${s}ForeArm`, `${s}Hand`), par(`${s}Hand`, `${s}HandMiddle1`), s]);
    L.piernas.push([par(`${s}UpLeg`, `${s}Leg`), par(`${s}Leg`, `${s}Foot`), par(`${s}Foot`, `${s}ToeBase`), s]);
  }
  return (modelo.userData.levitar = L.brazos[0][0] ? L : null);
}
// gira el hueso para que apunte (hacia su hijo) en la dirección dir, dada en el espacio del personaje
function apuntar([hueso, hijo], dir, w) {
  hueso.getWorldPosition(_a); hijo.getWorldPosition(_b);
  _d.subVectors(_b, _a).normalize();
  _q.setFromUnitVectors(_d, _b.copy(dir).applyQuaternion(_qm).normalize());
  _qw.identity().slerp(_q, w);
  hueso.getWorldQuaternion(_qa); hueso.parent.getWorldQuaternion(_qp);
  hueso.quaternion.copy(_qi.copy(_qp).invert().multiply(_qw).multiply(_qa));
  hueso.updateMatrixWorld(true);
}
export function poseLevitar(g, w, t) {
  const modelo = g.userData.modelo; if (!modelo || w <= 0.001) return;
  const L = huesosLevitar(modelo); if (!L) return;
  modelo.updateMatrixWorld(true);
  g.getWorldQuaternion(_qm);
  const R = THREE.MathUtils.degToRad, ola = Math.sin(t * 1.5);
  for (const [brazo, ante, mano, s] of L.brazos) {
    const sx = s === "Left" ? 1 : -1;
    // abiertos pero abajo de los hombros (arriba, la piel automática de Meshy estira el hombro), un poco al frente, codos sueltos
    // y palmas abiertas; ondean apenas, como si flotaran (el antebrazo y la mano van detrás)
    const e1 = -R(40) + R(5) * ola, e2 = -R(30) + R(6) * Math.sin(t * 1.5 - 0.6), e3 = -R(18) + R(8) * Math.sin(t * 1.5 - 1.1);
    if (brazo) apuntar(brazo, _t.set(sx * Math.cos(e1), Math.sin(e1), 0.12), w);
    if (ante) apuntar(ante, _t.set(sx * Math.cos(e2), Math.sin(e2), 0.32), w);
    if (mano) apuntar(mano, _t.set(sx * Math.cos(e3), Math.sin(e3), 0.3), w);
  }
  for (const [muslo, pierna, pie, s] of L.piernas) {
    const sx = s === "Left" ? 1 : -1, mece = Math.sin(t * 1.2 + (sx > 0 ? 0 : 0.5)) * 0.04;
    if (muslo) apuntar(muslo, _t.set(sx * 0.02, -1, 0.06 + mece), w);
    if (pierna) apuntar(pierna, _t.set(0, -1, -0.22 - mece), w);          // las rodillas apenas dobladas, los pies hacia atrás
    if (pie) apuntar(pie, _t.set(0, -0.85, 0.5), w);                     // en punta
  }
}

export function crearJugador(scene, mundo, { sombras, inicio, personajes, personaje }) {
  const g = figura("#c9a25a", sombras); g.position.set(inicio.x, mundo.altura(inicio.x, inicio.z), inicio.z); g.rotation.y = Math.PI; scene.add(g);
  const CAMINA = 2.1, CORRE = 5.4;
  const j = { g, camino: [], alLlegar: null, andando: false, corre: false, correrCamino: false, anim: null, expresion: null, vel: 0, personaje: null };
  j.irA = (destino, alLlegar = null) => {
    j.camino = ruta(g.position, destino, mundo); j.alLlegar = alLlegar;
    let L = 0, a = g.position; for (const q of j.camino) { L += Math.hypot(q.x - a.x, q.z - a.z); a = q; }
    j.correrCamino = L > 12;
  };
  j.parar = () => { j.camino = []; j.alLlegar = null; };
  j.vestir = async (id) => {
    if (!personajes) return;
    j.personaje = PERSONAJES.find((p) => p.id === id) || PERSONAJES[0];
    const a = await personajes.vestir(g, j.personaje.id);
    a.poner("Quieto", { fundido: 0 }); j.anim = a; j.expresion = null;
    g.userData.modelo.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  };
  // baile (se repite hasta que te mueves) o gesto (una vez y regresa a quieto)
  j.expresar = (n) => {
    if (!j.anim || j.vuelo) return false;
    j.parar(); j.expresion = n;
    j.anim.poner(n, { fundido: 0.35, alTerminar: () => { if (j.expresion === n) j.expresion = null; } });
    return true;
  };
  j.bailando = () => !!j.expresion && j.expresion.startsWith("Baile");

  // El milagro: las mariposas te elevan poco a poco (sentado, piernas cruzadas) hasta el sol del árbol y vuelas por la isla,
  // sin choques salvo la orilla y el tronco. La altura la marca el milagro (j.vuelo.k, 0 a 1). Al bajar, si abajo hay un local
  // u otra cosa, primero planeas al lugar libre más cercano.
  const ALTO_VUELO = 23, VUELO = 7, VUELO_RAPIDO = 12;
  const limite = mundo.solidos.find((s) => s.tipo === "limite");
  const libreEn = (x, z) => !choca(x, z, mundo.solidos);
  function lugarLibre(p) {
    if (libreEn(p.x, p.z)) return null;
    for (let r = 1.5; r < 40; r += 1.5) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (libreEn(x, z)) return { x, z };
    }
    return { x: 0, z: 60 };
  }
  j.vuelo = null;
  j.volar = (si) => {
    if (si) { if (j.vuelo) return; j.parar(); j.expresion = null; j.vuelo = { baja: false, k: 0 }; j.anim?.poner("Respirar", { fundido: 0.8 }); }
    else if (j.vuelo && !j.vuelo.baja) { j.vuelo.baja = true; j.vuelo.destino = lugarLibre(g.position); }
  };
  function volando(dt, dir, t) {
    const v = j.vuelo, p = g.position, x0 = p.x, z0 = p.z, k = v.k; let dx = 0, dz = 0;
    const suelo = mundo.altura(p.x, p.z, p.y);
    if (!v.baja) {
      const lento = Math.min(1, k * 1.5);   // mientras subes te mueves despacio
      if (k > 0.15 && dir) { j.parar(); const vel = (dir.correr ? VUELO_RAPIDO : VUELO) * lento; dx = dir.x * vel * dt; dz = dir.z * vel * dt; }
      else if (k > 0.15 && j.camino.length) {   // tocaste un lugar: vuela derecho hacia allá
        const q = j.camino[j.camino.length - 1], d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < 0.4) j.parar(); else { const paso = Math.min(d, VUELO * lento * dt); dx = ((q.x - p.x) / d) * paso; dz = ((q.z - p.z) / d) * paso; }
      } else if (dir || j.camino.length) j.parar();
    } else if (v.destino) {
      const q = v.destino, d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < 0.3) v.destino = null; else { const paso = Math.min(d, 8 * dt); dx = ((q.x - p.x) / d) * paso; dz = ((q.z - p.z) / d) * paso; }
    }
    let meta = suelo + k * (ALTO_VUELO - suelo) + Math.sin(t * 1.1) * 0.3 * k;   // flota meciéndose
    if (v.destino) meta = Math.max(meta, 10);   // no bajes encima de un local
    p.y += (meta - p.y) * Math.min(1, dt * 1.5);
    if (v.baja && !v.destino && k <= 0.001 && Math.abs(p.y - suelo) < 0.04) { p.y = suelo; j.vuelo = null; j.brillar(0); j.anim?.poner("Quieto", { fundido: 0.8 }); }
    if (dx || dz) {
      const nx = p.x + dx, nz = p.z + dz;
      if ((!limite || limite.dentro(nx, nz)) && Math.hypot(nx, nz) > 6) { p.x = nx; p.z = nz; }
      girarHacia(g, dx, dz, Math.min(1, dt * 5));
    }
    const vel = dt > 0 ? Math.hypot(p.x - x0, p.z - z0) / dt : 0;
    j.vel += (vel - j.vel) * Math.min(1, dt * 10);
    j.andando = j.vel > 0.3;   // para que la cámara se acomode detrás
    if (j.anim) { if (j.vuelo) j.anim.poner("Respirar", { fundido: 0.8 }); j.anim.update(dt); }
    levitando(dt, t, !!j.vuelo);
  }

  // brillar (0 a 1): tu personaje se enciende en dorado desde adentro (sus materiales son copias, para no encender a los demás)
  let matsBrillo = null; const dorado = new THREE.Color("#ffc46b");
  j.brillar = (k) => {
    if (!g.userData.modelo || (!k && !matsBrillo)) return;
    if (!matsBrillo || matsBrillo.modelo !== g.userData.modelo) {
      matsBrillo = []; matsBrillo.modelo = g.userData.modelo;
      g.userData.modelo.traverse((o) => { if (o.isMesh && o.material.emissive) { o.material = o.material.clone(); o.material.emissive.copy(dorado); o.material.emissiveMap = o.material.map; o.material.needsUpdate = true; matsBrillo.push(o.material); } });
    }
    for (const m of matsBrillo) m.emissiveIntensity = k;
  };

  // llevado (recorrido aéreo): las palomas te mueven; tú solo vas sentado con las piernas cruzadas
  j.llevado = false;
  j.llevar = (si) => {
    j.llevado = si; j.saltando = false; j.parar(); j.expresion = null; j.andando = false; j.vel = 0;
    j.anim?.poner(si ? "Respirar" : "Quieto", { fundido: 0.8 });
  };
  // la pose de levitar entra y sale poco a poco
  j.wLev = 0;
  function levitando(dt, t, si) {
    j.wLev = Math.max(0, Math.min(1, j.wLev + (si ? 1 : -1) * dt * 1.1));
    const w = j.wLev * j.wLev * (3 - 2 * j.wLev);
    if (w > 0) poseLevitar(g, w, t);
  }
  // saltar desde la saliente del mirador: el clip Saltar mientras caes, antes de que te agarren las palomas
  j.saltando = false;
  j.saltar = () => { j.llevar(true); j.saltando = true; j.anim?.poner("Saltar", { fundido: 0.12 }); };
  j.update = (dt, dir, t) => {
    if (j.llevado) {
      j.andando = false;
      if (j.anim) { if (!j.saltando) j.anim.poner("Respirar", { fundido: 0.8 }); j.anim.update(dt); }
      levitando(dt, t, !j.saltando); return;
    }
    if (j.vuelo) { volando(dt, dir, t); return; }
    const p = g.position, x0 = p.x, z0 = p.z; let dx = 0, dz = 0;
    if (dir) {
      j.parar(); j.corre = !!dir.correr;
      const v = j.corre ? CORRE : CAMINA; dx = dir.x * v * dt; dz = dir.z * v * dt;
    } else if (j.camino.length) {
      let q = j.camino[0], d = Math.hypot(q.x - p.x, q.z - p.z);
      while (d < 0.25 && j.camino.length) { j.camino.shift(); if (!j.camino.length) break; q = j.camino[0]; d = Math.hypot(q.x - p.x, q.z - p.z); }
      if (!j.camino.length) { const cb = j.alLlegar; j.alLlegar = null; cb && cb(); }
      else {
        let L = d, a = q; for (let k = 1; k < j.camino.length; k++) { L += Math.hypot(j.camino[k].x - a.x, j.camino[k].z - a.z); a = j.camino[k]; }
        j.corre = j.correrCamino && L > 2.5;   // al final llega caminando
        const paso = Math.min(d, (j.corre ? CORRE : CAMINA) * dt); dx = ((q.x - p.x) / d) * paso; dz = ((q.z - p.z) / d) * paso;
      }
    }
    j.andando = false;
    if (dx || dz) {
      j.andando = mover(p, dx, dz, mundo.solidos);
      girarHacia(g, dx, dz, Math.min(1, dt * 12));
      if (!j.andando && j.camino.length) { j.atorado = (j.atorado || 0) + dt; if (j.atorado > 0.6) { j.atorado = 0; j.parar(); } } else j.atorado = 0;
    }
    p.y += (mundo.altura(p.x, p.z, p.y) - p.y) * Math.min(1, dt * 14);   // gradas, playa, muelle y el mirador
    const v = dt > 0 ? Math.hypot(p.x - x0, p.z - z0) / dt : 0;
    j.vel += (v - j.vel) * Math.min(1, dt * 10);
    if (j.anim) {
      if (j.andando) {
        j.expresion = null;
        const n = j.corre && j.vel > 3 ? "Correr" : caminar(j.personaje.genero);
        j.anim.poner(n, { ritmo: Math.max(0.6, j.vel / PASO[n]), fundido: 0.2 });
      } else if (!j.expresion) j.anim.poner("Quieto", { fundido: 0.3 });
      j.anim.update(dt);
      if (j.wLev > 0) levitando(dt, t, false);
    } else balanceo(g, j.andando, t, 0);
  };
  return j;
}

// Visitantes de prueba: caminan por la ciudad, entran a los locales, platican y, si bailas cerca, llegan a bailar contigo.
const COLORES = ["#7b6bb8", "#4f9fa3", "#d2734f", "#5f8f5a", "#c8962e", "#a07ab8", "#4d5c9a", "#b5634a", "#8a9f6a", "#d4a7b8"];
const QUIETOS = ["Quieto", "Quieto", "Balanceo", "Respirar", "Platicar", "Hablar"];
export function crearVisitantes(scene, mundo, n, { sombras, personajes }) {
  const bots = [];
  for (let k = 0; k < n; k++) {
    const g = figura(COLORES[k % COLORES.length], sombras), p = mundo.lugarAlAzar();
    g.position.set(p.x, mundo.altura(p.x, p.z), p.z); scene.add(g);
    const per = PERSONAJES[k % PERSONAJES.length];
    const b = { g, camino: [], espera: Math.random() * 3, vel: 1.1 + Math.random() * 0.4, fase: k, atorado: 0, genero: per.genero, anim: null, baile: null, acum: 0 };
    bots.push(b);
    if (personajes) personajes.vestir(g, per.id).then((a) => { b.anim = a; a.poner(azar(QUIETOS), { fundido: 0 }); a.mezcla.setTime(Math.random() * 4); g.scale.setScalar(0.96 + Math.random() * 0.08); });
  }
  const quieto = (b) => b.anim && b.anim.poner(azar(QUIETOS), { fundido: 0.4 });

  // Cuando bailas: hasta 7 de los que están a menos de 12 m llegan a bailar en círculo alrededor de ti
  let centro = null;
  function bailarCon(yo, si) {
    if (si && !centro) {
      centro = { x: yo.x, z: yo.z };
      const cerca = bots.filter((b) => b.anim && Math.hypot(b.g.position.x - yo.x, b.g.position.z - yo.z) < 12)
        .sort((a, b) => Math.hypot(a.g.position.x - yo.x, a.g.position.z - yo.z) - Math.hypot(b.g.position.x - yo.x, b.g.position.z - yo.z)).slice(0, 7);
      const a0 = Math.random() * Math.PI * 2;
      cerca.forEach((b, i) => {
        const a = a0 + (i / cerca.length) * Math.PI * 2, r = 2.4 + Math.random() * 0.6;
        b.baile = { x: yo.x + Math.cos(a) * r, z: yo.z + Math.sin(a) * r, clip: azar(BAILES)[0], llego: false };
        b.camino = [{ x: b.baile.x, z: b.baile.z }]; b.espera = Math.random() * 0.6;
      });
    } else if (!si && centro) {
      centro = null;
      for (const b of bots) if (b.baile) { b.baile = null; b.camino = []; b.espera = 1 + Math.random() * 4; if (Math.random() < 0.5) b.anim.poner("Platicar", { fundido: 0.5 }); else quieto(b); }
    }
  }

  // El milagro de las 4:20: todos se detienen, voltean al árbol y lo miran (algunos con un gesto); al final siguen su camino
  function contemplar(si) {
    for (const b of bots) {
      if (!b.anim) continue;
      if (si) {
        if (b.anim.nombre === "SentadoPiso") continue;   // los que están sentados se quedan sentados
        b.baile = null; b.camino = []; b.espera = 999; b.contempla = true;
        girarHacia(b.g, -b.g.position.x, -b.g.position.z, 1);
        const gesto = azar(["Corazon", "Festejar", "ManosJazz", null, null, null]);
        b.anim.poner(gesto || "Respirar", { fundido: 0.6, alTerminar: gesto ? () => b.anim.poner("Respirar", { fundido: 0.6 }) : null });
      } else if (b.contempla) { b.contempla = false; b.espera = Math.random() * 3; quieto(b); }
    }
  }
  return {
    bots, bailarCon, contemplar,
    // levita (0 a 1): en el milagro todos flotan, cada quien a su altura (2 a 6 m), meciéndose
    update(dt, t, yo, levita = 0) {
      for (const b of bots) {
        const p = b.g.position;
        if (levita > 0.001 || b.enAire) {
          b.altoFlota ??= 2 + Math.random() * 4;
          p.y = mundo.altura(p.x, p.z) + levita * (b.altoFlota + Math.sin(t * 1.2 + b.fase) * 0.2);
          b.enAire = levita > 0.001;
        }
        b.acum += dt;
        const lejos = Math.hypot(p.x - yo.x, p.z - yo.z) > 60;   // los lejanos se actualizan menos
        if (lejos && (Math.floor(t * 10) + b.fase) % 3) continue;
        const d0 = Math.min(0.2, b.acum); b.acum = 0;
        if (b.anim) b.anim.update(d0);
        if (b.espera > 0) { b.espera -= d0; balanceo(b.g, false, t, b.fase); continue; }
        if (b.baile && b.baile.llego) continue;
        if (!b.camino.length) {
          if (b.baile) { b.baile.llego = true; girarHacia(b.g, centro.x - p.x, centro.z - p.z, 1); b.anim.poner(b.baile.clip, { fundido: 0.4 }); continue; }
          b.camino = ruta(p, mundo.lugarAlAzar(), mundo);
        }
        const q = b.camino[0], d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < 0.3) {
          b.camino.shift();
          if (!b.camino.length && !b.baile) {
            const s = mundo.asiento(p.x, p.z);   // en las gradas o en un cojín se sientan a ver la pantalla
            if (s && b.anim) { girarHacia(b.g, s.x - p.x, s.z - p.z, 1); b.anim.poner("SentadoPiso", { fundido: 0.5 }); b.espera = 12 + Math.random() * 25; }
            else { b.espera = 2 + Math.random() * 7; quieto(b); }
          }
          continue;
        }
        const vel = b.baile ? 2.2 : b.vel;
        const paso = Math.min(d, vel * d0), dx = ((q.x - p.x) / d) * paso, dz = ((q.z - p.z) / d) * paso;
        const anda = mover(p, dx, dz, mundo.solidos);
        p.y += (mundo.altura(p.x, p.z) - p.y) * Math.min(1, d0 * 14);
        girarHacia(b.g, dx, dz, Math.min(1, d0 * 6));
        if (b.anim && anda) { const nm = caminar(b.genero); b.anim.poner(nm, { ritmo: vel / PASO[nm], fundido: 0.3 }); }
        if (!anda) { b.atorado += d0; if (b.atorado > 1) { b.atorado = 0; b.camino = []; b.espera = 0.5; if (b.baile) b.baile.llego = true; quieto(b); } } else b.atorado = 0;
        balanceo(b.g, anda, t, b.fase);
      }
    },
  };
}

// Anfitrionas de Vórtice VR (personaje "anfitriona": uniforme morado y blanco con el logo). Recorren el paseo de local en
// local; en cada puerta se paran mirando hacia el paseo y te invitan a pasar con un letrero sobre la cabeza.
// Si llegas cerca te saludan. Su personaje no está en PERSONAJES: nadie más lo usa y tú no lo puedes escoger.
const INVITAR = ["✨ ¡Pasa a conocer %!", "💜 Te invito a %", "🌿 Entra a %, te va a encantar", "👋 Bienvenida, bienvenido a %"];
// Anfitrionas de Vórtice VR: una recorre los locales del oeste, otra los del este y otra anda junto al árbol.
// Su letrero invita a pasar al local de junto, a ver el milagro de las 4:20 y a los eventos que siguen.
export function crearAnfitrionas(scene, mundo, n, { sombras, personajes, texTexto, reloj, eventos = [], milagro = () => null }) {
  const hostas = [], L = mundo.locales;
  const textoHora = (h) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60), h12 = ((hh + 11) % 12) + 1; return `${h12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a. m." : "p. m."}`; };
  function msgMilagro() {
    let m = null; try { m = milagro(); } catch { /* el milagro aún no existe al arrancar */ }
    if (m?.activo) return "✨ ¡Mira el árbol! Está pasando el milagro";
    const h = reloj.ahora(), falta = Math.round(((((4 + 20 / 60) - (h % 12)) % 12) + 12) % 12 * 60);   // minutos
    if (falta <= 15) return `✨ En ${Math.max(1, falta)} min, el milagro del árbol de la vida`;
    return "🌳 Ven a las 4:20 a ver el milagro del árbol";
  }
  function msgEvento() {
    if (!eventos.length) return msgMilagro();
    const h = reloj.ahora(), e = eventos.find((x) => x.h > h - 0.25);
    if (e && e.h <= h) return `🎶 Ya empezó: ${e.titulo} · ${e.lugar}`;
    return e ? `🎶 ${textoHora(e.h)} · ${e.titulo} · ${e.lugar}` : `🎶 Mañana ${textoHora(eventos[0].h)} · ${eventos[0].titulo}`;
  }
  function letrero(h, txt) {
    if (h.texto === txt) return; h.texto = txt;
    const t = texTexto(txt, { w: 1536, h: 150, fondo: "rgba(107,42,155,.92)", color: "#ffffff", tam: 62 });
    if (h.cartel) { h.cartel.material.map.dispose(); h.cartel.material.map = t; h.cartel.material.needsUpdate = true; return; }
    h.cartel = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
    h.cartel.scale.set(5, 0.49, 1); h.cartel.position.y = 2.45; h.cartel.renderOrder = 5; h.g.add(h.cartel);
  }
  // paradas de cada una: los locales de su lado (de sur a norte) o puntos alrededor del árbol
  const lado = (s) => L.map((Lc, i) => ({ i, p: Lc.puertaFuera, a: Math.atan2(Lc.x * s, Lc.z) })).filter((q) => Math.sign(L[q.i].x) === s).sort((x, y) => x.a - y.a);
  const centro = [90, 30, -30, -90, -150, 150].map((g) => { const r = (g * Math.PI) / 180; return { i: -1, p: { x: Math.cos(r) * 12.5, z: Math.sin(r) * 12.5 } }; });
  const RONDAS = [lado(-1), lado(1), centro];
  for (let k = 0; k < n; k++) {
    const paradas = RONDAS[k % 3], j = k % 3 === 2 ? 0 : Math.floor(paradas.length / 2), p = paradas[j].p;   // la del árbol empieza del lado del muelle
    const g = figura("#6b2a9b", sombras);
    g.position.set(p.x, mundo.altura(p.x, p.z), p.z); scene.add(g);
    const h = { g, paradas, j, paso: k % 2 ? -1 : 1, centro: k % 3 === 2, camino: [], espera: 1 + Math.random() * 4, anim: null, acum: 0, fase: k * 7, atorado: 0, saludo: 0, msg: 0, cambio: 0 };
    hostas.push(h); mensaje(h);
    if (personajes) personajes.vestir(g, "anfitriona").then((a) => { h.anim = a; a.poner("Respirar", { fundido: 0 }); a.mezcla.setTime(Math.random() * 4); });
  }
  // cada rato cambia el letrero: el local de junto, el milagro y el siguiente evento
  function mensaje(h) {
    const q = h.paradas[h.j], Lc = q.i >= 0 ? L[q.i] : null;
    const op = h.centro ? [msgMilagro, msgEvento, () => "🌳 Bienvenida, bienvenido al Wellness Business Summit"] : [() => INVITAR[(q.i + h.fase) % INVITAR.length].replace("%", Lc.m.nombre), msgMilagro, msgEvento];
    letrero(h, op[h.msg % op.length]()); h.msg++; h.cambio = 6;
  }
  function llegar(h) {
    const p = h.g.position, q = h.paradas[h.j], f = q.i >= 0 ? L[q.i].aMundo(0, L[q.i].T.D / 2 + 6) : { x: p.x * 2, z: p.z * 2 };
    girarHacia(h.g, f.x - p.x, f.z - p.z, 1);                    // mira al paseo (o hacia afuera, junto al árbol)
    h.msg = 0; mensaje(h);
    h.espera = 12 + Math.random() * 8;
    h.anim && h.anim.poner("Respirar", { fundido: 0.4 });
  }
  return {
    hostas,
    update(dt, t, yo) {
      for (const h of hostas) {
        const p = h.g.position;
        h.acum += dt;
        const dYo = Math.hypot(p.x - yo.x, p.z - yo.z);
        if (h.cartel) h.cartel.visible = dYo < 45;
        if (dYo > 60 && (Math.floor(t * 10) + h.fase) % 3) continue;
        const d0 = Math.min(0.2, h.acum); h.acum = 0;
        if (h.anim) h.anim.update(d0);
        h.saludo -= d0;
        if (h.espera > 0) {
          h.espera -= d0;
          // si llegas cerca, te mira y te saluda (una vez cada rato)
          // si llegas cerca, te mira, te saluda y te cuenta del milagro o del siguiente evento
          if (dYo < 7 && h.saludo <= 0 && h.anim) {
            h.saludo = 20; girarHacia(h.g, yo.x - p.x, yo.z - p.z, 1); h.espera = Math.max(h.espera, 7);
            letrero(h, (h.fase + Math.floor(t / 20)) % 2 ? msgEvento() : msgMilagro()); h.cambio = 7;
            h.anim.poner("Saludar", { fundido: 0.3, alTerminar: () => h.anim.poner("Hablar", { fundido: 0.4 }) });
          }
          h.cambio -= d0; if (h.cambio <= 0) mensaje(h);
          if (h.espera <= 0) {
            // va y viene por sus paradas (las del árbol son una vuelta)
            const N = h.paradas.length;
            if (h.centro) h.j = (h.j + 1) % N;
            else { if (h.j + h.paso < 0 || h.j + h.paso >= N) h.paso *= -1; h.j += h.paso; }
            h.camino = ruta(p, h.paradas[h.j].p, mundo);
          }
          continue;
        }
        if (!h.camino.length) { llegar(h); continue; }
        const q = h.camino[0], d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < 0.3) { h.camino.shift(); if (!h.camino.length) llegar(h); continue; }
        const vel = 1.15, paso = Math.min(d, vel * d0), dx = ((q.x - p.x) / d) * paso, dz = ((q.z - p.z) / d) * paso;
        const anda = mover(p, dx, dz, mundo.solidos);
        p.y += (mundo.altura(p.x, p.z) - p.y) * Math.min(1, d0 * 14);
        girarHacia(h.g, dx, dz, Math.min(1, d0 * 6));
        if (h.anim && anda) h.anim.poner("CaminarMujer", { ritmo: vel / PASO.CaminarMujer, fundido: 0.3 });
        if (!anda) { h.atorado += d0; if (h.atorado > 1.5) { h.atorado = 0; h.camino = []; } } else h.atorado = 0;
      }
    },
  };
}

// Anfitriona de bienvenida: se queda en la llegada (donde el muelle toca la playa), te mira cuando estás cerca, te saluda
// y en su letrero invita a preguntarle. Las preguntas se abren con el botón «💬 Preguntar a Aurora» (app.js).
export function crearBienvenida(scene, mundo, { sombras, personajes, texTexto, pos, mira }) {
  const g = figura("#6b2a9b", sombras);
  g.position.set(pos.x, mundo.altura(pos.x, pos.z), pos.z); scene.add(g);
  girarHacia(g, mira.x - pos.x, mira.z - pos.z, 1);
  mundo.solidos.push({ tipo: "disco", cx: pos.x, cz: pos.z, r: 0.45 });
  const h = { anim: null, volver: 0, saludo: 1.5, cartel: null, texto: "", msg: 0, cambio: 0 };
  const MSG = ["👋 ¡Bienvenidos al Wellness Business Summit!", "💬 Soy Aurora: pregúntame lo que quieras", "🧭 Toca «Ir a» para transportarte"];
  function letrero(txt) {
    if (h.texto === txt) return; h.texto = txt;
    const t = texTexto(txt, { w: 1536, h: 150, fondo: "rgba(107,42,155,.92)", color: "#ffffff", tam: 62 });
    if (h.cartel) { h.cartel.material.map.dispose(); h.cartel.material.map = t; h.cartel.material.needsUpdate = true; return; }
    h.cartel = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }));
    h.cartel.scale.set(5, 0.49, 1); h.cartel.position.y = 2.45; h.cartel.renderOrder = 5; g.add(h.cartel);
  }
  letrero(MSG[0]);
  if (personajes) personajes.vestir(g, "anfitriona").then((a) => { h.anim = a; a.poner("Respirar", { fundido: 0 }); });
  return {
    g, pos,
    distancia: (yo) => Math.hypot(yo.x - pos.x, yo.z - pos.z),
    update(dt, yo) {
      const d = Math.hypot(yo.x - pos.x, yo.z - pos.z);
      if (h.cartel) h.cartel.visible = d < 45;
      if (d > 60) return;
      if (h.anim) h.anim.update(dt);
      h.cambio -= dt; if (h.cambio <= 0) { letrero(MSG[h.msg++ % MSG.length]); h.cambio = 5; }
      if (d < 12) girarHacia(g, yo.x - pos.x, yo.z - pos.z, Math.min(1, dt * 3));
      if (h.volver > 0 && (h.volver -= dt) <= 0 && h.anim) h.anim.poner("Respirar", { fundido: 0.5 });
      h.saludo -= dt;
      if (d < 12 && h.saludo <= 0 && h.anim) {
        h.saludo = 25;
        h.anim.poner("Saludar", { fundido: 0.3, alTerminar: () => { h.anim.poner("Hablar", { fundido: 0.4 }); h.volver = 4; } });
      }
    },
    hablar() { if (h.anim) { h.anim.poner("Hablar", { fundido: 0.3 }); h.volver = 5; } },
  };
}
