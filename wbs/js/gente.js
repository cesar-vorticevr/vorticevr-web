// Wellness Business Summit: personas (tu personaje y visitantes de prueba). Mientras cargan los personajes de Meshy (personajes.js)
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
const RADIO_YO = 0.3;
// quien camina se aparta de ti: si su paso lo encima contigo, se queda en tu orilla
export function apartarDeYo(mundo, p) {
  const yo = mundo.yoPos; if (!yo || Math.abs(yo.y - p.y) > 1.6) return false;
  const ex = p.x - yo.x, ez = p.z - yo.z, d = Math.hypot(ex, ez), rr = RADIO_YO + 0.32;
  if (d >= rr) return false;
  const k = rr / (d || 1); p.x = yo.x + ex * k; p.z = yo.z + ez * k; return true;
}
export function choca(x, z, solidos, y = 0) {
  for (const s of solidos) {
    if (s.tipo === "nivel") { if (s.bloquea(x, z, y)) return true; continue; }
    if (s.tipo === "limite") { if (!s.dentro(x, z)) return true; continue; }
    if (s.tipo === "disco") { if ((s.yMax === undefined || y < s.yMax) && Math.hypot(x - s.cx, z - s.cz) < s.r + RADIO) return true; continue; }   // yMax: solo choca abajo (espejo de agua del gran)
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
  // los grandes pabellones también: se entra y se sale por el arco del centro (si no, te atorabas en las columnas)
  const todos = [...mundo.locales, ...(mundo.grandes || [])];
  const a = todos.find((L) => L.dentro(desde.x, desde.z)), b = todos.find((L) => L.dentro(hasta.x, hasta.z));
  if (a && a === b) return [{ x: hasta.x, z: hasta.z }];
  const pts = [];
  if (a) pts.push(a.puertaDentro, ...(a.puertaArco ? [a.puertaArco] : []), a.puertaFuera);
  pts.push(...mundo.pasos(a ? a.puertaFuera : desde, b ? b.puertaFuera : hasta));   // paso norte o portal sur si cambias de zona
  if (b) pts.push(b.puertaFuera, ...(b.puertaArco ? [b.puertaArco] : []), b.puertaDentro);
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
// velocidad (m/s) a la que cada clip de Mixamo no resbala, medida con el pie apoyado (promedio de los personajes)
const PASO = { Caminar: 1.05, CaminarMujer: 1.3, Correr: 3.9 };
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
  mundo.yoPos = g.position;
  function moverYo(p, dx, dz) {
    const x0 = p.x, z0 = p.z, anda = mover(p, dx, dz, mundo.solidos);
    for (const c of mundo.cuerpos) {
      const ex = p.x - c.p.x, ez = p.z - c.p.z, d = Math.hypot(ex, ez), rr = c.r + RADIO_YO;
      if (d >= rr || Math.abs((c.p.y || 0) - p.y) > 1.6) continue;
      if (Math.hypot(x0 - c.p.x, z0 - c.p.z) < rr - 0.05) continue;   // ya estabas encimado (alguien llegó a ti): puedes salir
      const k = rr / (d || 1); p.x = c.p.x + ex * k; p.z = c.p.z + ez * k;
      if (choca(p.x, p.z, mundo.solidos, p.y)) { p.x = x0; p.z = z0; }
    }
    return anda && Math.hypot(p.x - x0, p.z - z0) > 1e-3;
  }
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
      j.andando = moverYo(p, dx, dz);
      girarHacia(g, dx, dz, Math.min(1, dt * 12));
      if (!j.andando && j.camino.length) { j.atorado = (j.atorado || 0) + dt; if (j.atorado > 0.6) { j.atorado = 0; j.parar(); } } else j.atorado = 0;
    }
    if (j.expresion !== "SentadoPiso") j.cojin = 0;   // sentado en un cojín vas encima de él (si no, lo traspasabas con todo y piernas)
    p.y += (mundo.altura(p.x, p.z, p.y) + (j.cojin || 0) - p.y) * Math.min(1, dt * 14);   // gradas, playa, muelle y el mirador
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
    bots.push(b); mundo.cuerpos.push({ p: g.position, r: 0.3 });
    if (personajes) personajes.vestir(g, per.id).then((a) => { b.anim = a; a.poner(b.fijo ? b.fijo.clip : azar(QUIETOS), { fundido: 0 }); a.mezcla.setTime(Math.random() * 4); g.scale.setScalar(0.96 + Math.random() * 0.08); });
  }
  const quieto = (b) => b.anim && b.anim.poner(azar(QUIETOS), { fundido: 0.4 });

  // Cuando bailas: hasta 7 de los que están a menos de 12 m llegan a bailar en círculo alrededor de ti
  let centro = null;
  function bailarCon(yo, si) {
    if (si && !centro) {
      centro = { x: yo.x, z: yo.z };
      // los que bailan fijos en la pista se quedan en su lugar (13 dic 2026: si se los llevaba al círculo, al parar no tenían a dónde
      // volver y buscaban un centro que ya no existía: el mundo se congelaba)
      const cerca = bots.filter((b) => b.anim && !b.fijo && !b.contempla && Math.hypot(b.g.position.x - yo.x, b.g.position.z - yo.z) < 12)
        .sort((a, b) => Math.hypot(a.g.position.x - yo.x, a.g.position.z - yo.z) - Math.hypot(b.g.position.x - yo.x, b.g.position.z - yo.z)).slice(0, 7);
      const a0 = Math.random() * Math.PI * 2;
      cerca.forEach((b, i) => {
        const a = a0 + (i / cerca.length) * Math.PI * 2, r = 2.4 + Math.random() * 0.6;
        b.baile = { x: yo.x + Math.cos(a) * r, z: yo.z + Math.sin(a) * r, clip: azar(BAILES)[0], llego: false, cx: yo.x, cz: yo.z };
        b.camino = [{ x: b.baile.x, z: b.baile.z }]; b.espera = Math.random() * 0.6;
      });
    } else if (!si && centro) {
      centro = null;
      for (const b of bots) if (b.baile && !b.fijo) { b.baile = null; b.camino = []; b.espera = 1 + Math.random() * 4; if (Math.random() < 0.5) b.anim.poner("Platicar", { fundido: 0.5 }); else quieto(b); }
    }
  }

  // Pistas con DJ (13 dic 2026, César): unos cuantos visitantes bailan siempre en cada una, viendo al centro
  function ponerFijo(b) {
    const f = b.fijo; b.g.position.set(f.x, mundo.altura(f.x, f.z), f.z); b.camino = []; b.espera = 0; b.contempla = false;
    b.baile = { x: f.x, z: f.z, clip: f.clip, llego: true, cx: f.cx, cz: f.cz }; girarHacia(b.g, f.cx - f.x, f.cz - f.z, 1); b.anim?.poner(f.clip, { fundido: 0.4 });
  }
  function fijarPista(P, n) {
    bots.filter((b) => !b.fijo).slice(-n).forEach((b, i) => {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6, r = P.r * (0.3 + Math.random() * 0.45);
      b.fijo = { x: P.x + Math.cos(a) * r, z: P.z + Math.sin(a) * r, clip: azar(BAILES)[0], cx: P.x, cz: P.z };
      ponerFijo(b);
    });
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
      } else if (b.contempla) { b.contempla = false; b.espera = Math.random() * 3; if (b.fijo) ponerFijo(b); else quieto(b); }
    }
  }
  return {
    bots, bailarCon, contemplar, fijarPista,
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
          if (b.baile) { b.baile.llego = true; girarHacia(b.g, b.baile.cx - p.x, b.baile.cz - p.z, 1); b.anim.poner(b.baile.clip, { fundido: 0.4 }); continue; }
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
        let anda = mover(p, dx, dz, mundo.solidos);
        if (apartarDeYo(mundo, p)) anda = false;
        p.y += (mundo.altura(p.x, p.z) - p.y) * Math.min(1, d0 * 14);
        girarHacia(b.g, dx, dz, Math.min(1, d0 * 6));
        if (b.anim && anda) { const nm = caminar(b.genero); b.anim.poner(nm, { ritmo: vel / PASO[nm], fundido: 0.3 }); }
        if (!anda) { b.atorado += d0; if (b.atorado > 1) { b.atorado = 0; b.camino = []; b.espera = 0.5; if (b.baile) b.baile.llego = true; quieto(b); } } else b.atorado = 0;
        // si camina pero no se acerca a su punto (va rozando un muro, una jardinera o el agua), cambia de rumbo: se hace a un lado y busca otro camino
        if (q !== b.qAvance) { b.qAvance = q; b.mejorD = d; b.sinAvance = 0; }
        else if (d < b.mejorD - 0.25) { b.mejorD = d; b.sinAvance = 0; }
        else if ((b.sinAvance = (b.sinAvance || 0) + d0) > 2.2 && !b.baile) {
          b.sinAvance = 0; const lado = Math.random() < 0.5 ? -1 : 1, ux = (q.x - p.x) / d, uz = (q.z - p.z) / d;
          const fuera = [2.5, 4, 1.5].map((r) => ({ x: p.x - ux * 1.2 + lado * -uz * r, z: p.z - uz * 1.2 + lado * ux * r })).find((w) => !choca(w.x, w.z, mundo.solidos));
          b.camino = fuera ? [fuera, ...ruta(fuera, mundo.lugarAlAzar(), mundo)] : []; b.qAvance = null;
        }
        balanceo(b.g, anda, t, b.fase);
      }
    },
  };
}

// Anfitrionas de Vórtice VR (personaje "anfitriona": uniforme morado y blanco con el logo) y Aurora, la de la llegada.
// Su letrero (vidrio morado con filete de oro, texCartel) solo sale cuando están contigo: cuando te acercas te saludan y
// te cuentan cosas, y a veces se quedan a acompañarte un rato (20–35 s) caminando a tu lado; luego se despiden y
// regresan a lo suyo. Mientras te acompañan, el letrero cambia cada 3 s, como anuncio: el local que tienes cerca, el
// siguiente evento, el milagro de las 4:20 y consejos. Solo una te acompaña a la vez.
const CONSEJOS = [
  "Toca una pantalla para escuchar su video",
  "En cada local puedes ver el catálogo y pedir información",
  "Los locales Pro tienen terraza: sube por sus escaleras",
  "Desde el mirador del árbol se ve toda la isla",
  "Con «Ir a» llegas en un instante a los pabellones y escenarios",
  "Los grandes pabellones tienen tres pisos y terraza con pista",
  "Del muelle saldrán los viajes a otras islas de Vórtice VR",
  "Si bailas, la gente se acerca a bailar contigo",
  "En el auditorio se transmiten los eventos en vivo",
];
const CAMBIO = 3.2, PASO_ANF = 1.25, CORRE_ANF = 3.8;
let ocupada = null;   // la que te acompaña ahora

function crearGuia({ locales, reloj, eventos, milagro }) {
  const textoHora = (h) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60), h12 = ((hh + 11) % 12) + 1; return `${h12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a. m." : "p. m."}`; };
  function msgMilagro() {
    let m = null; try { m = milagro(); } catch { /* el milagro aún no existe al arrancar */ }
    if (m?.activo) return "¡Mira el árbol! Está pasando el milagro";
    const h = reloj.ahora(), falta = Math.round(((((4 + 20 / 60) - (h % 12)) % 12) + 12) % 12 * 60);
    if (falta <= 15) return `En ${Math.max(1, falta)} min empieza el milagro del árbol de la vida`;
    return "A las 4:20 el árbol de la vida hace su milagro";
  }
  function msgEvento() {
    const porHora = (p, q) => p.h - q.h, hoy = eventos.filter((x) => x.dia === undefined || x.dia === 0).sort(porHora), man = eventos.filter((x) => x.dia === undefined || x.dia === 1).sort(porHora);   // solo lo agendado de hoy y mañana
    if (!hoy.length && !man.length) return msgMilagro();
    const h = reloj.mexico ? reloj.mexico() : reloj.ahora(), e = hoy.find((x) => x.h > h - 0.25);   // la agenda va en hora de México
    if (e && e.h <= h) return `Ya empezó: ${e.titulo} · ${e.lugar}`;
    return e ? `${textoHora(e.h)} · ${e.titulo} · ${e.lugar}` : man.length ? `Mañana ${textoHora(man[0].h)} · ${man[0].titulo}` : msgMilagro();
  }
  // lo que te cuenta, según dónde vas
  function temas(yo, saludo) {
    const out = saludo ? [saludo] : [];
    const cerca = locales.map((L) => ({ L, d: Math.hypot(L.x - yo.x, L.z - yo.z) })).filter((q) => q.d < 35).sort((a, b) => a.d - b.d).slice(0, 2);
    for (const { L } of cerca) out.push(`${L.m.nombre} · ${L.m.lema}`, `Pasa a ${L.m.nombre}: ${L.m.giro.toLowerCase()}`);
    out.push(msgEvento(), msgMilagro());
    const c = [...CONSEJOS].sort(() => Math.random() - 0.5).slice(0, 4);
    for (let i = 0; i < c.length; i++) out.splice(2 + i * 2, 0, c[i]);
    return out;
  }
  return { temas, msgMilagro, msgEvento };
}

// lo que comparten las anfitrionas y Aurora: hablar contigo, acompañarte y despedirse
function crearAnfitriona(h, { mundo, texCartel, guia }) {
  const g = h.g;
  mundo.cuerpos.push({ p: g.position, r: 0.32 });
  function letrero(txt) {
    if (h.texto === txt) return; h.texto = txt;
    const t = texCartel(txt, { tono: "morado", w: 1536, h: 240 });
    if (h.cartel) { h.cartel.material.map.dispose(); h.cartel.material.map = t; h.cartel.material.needsUpdate = true; return; }
    h.cartel = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, opacity: 0 }));
    h.cartel.scale.set(3.6, (3.6 * 240) / 1536, 1); h.cartel.position.y = 2.3; h.cartel.renderOrder = 5; g.add(h.cartel);
  }
  function platicar(yo, saludo, seg) { h.lista = guia.temas(yo, saludo); h.k = 0; letrero(h.lista[0]); h.cambio = CAMBIO; h.habla = seg; }
  return {
    letrero,
    // te saluda; a veces se queda contigo
    saludar(yo, { acompanar = Math.random() < 0.5, saludo = "Hola, soy de Vórtice VR. ¿Te acompaño un ratito?", dur = 20 + Math.random() * 15 } = {}) {
      girarHacia(g, yo.x - g.position.x, yo.z - g.position.z, 1);
      if (acompanar && !ocupada) { ocupada = h; h.modo = "acompana"; h.tiempo = dur; platicar(yo, saludo, 1e9); }
      else platicar(yo, saludo.replace(" ¿Te acompaño un ratito?", ""), 10);
      if (h.anim) h.anim.poner("Saludar", { fundido: 0.3, alTerminar: () => h.anim && h.modo !== "camina" && h.anim.poner("Hablar", { fundido: 0.4 }) });
    },
    // cada cuadro: el letrero, el paso a tu lado y la despedida. Devuelve true si está ocupada contigo.
    update(d0, yo, dYo) {
      if (h.cartel) { const ver = h.habla > 0 && dYo < 14; h.cartel.material.opacity += ((ver ? 1 : 0) - h.cartel.material.opacity) * Math.min(1, d0 * 5); h.cartel.visible = h.cartel.material.opacity > 0.02; }
      if (h.habla > 0) {
        h.habla -= d0; h.cambio -= d0;
        if (h.cambio <= 0 && h.lista) { h.k = (h.k + 1) % h.lista.length; letrero(h.lista[h.k]); h.cambio = CAMBIO; if (h.k === 0) h.lista = guia.temas(yo); }
      }
      if (h.modo !== "acompana") return false;
      h.tiempo -= d0;
      if (h.tiempo <= 0 || dYo > 16 || (h.lejos && h.lejos())) { this.despedir(yo); return false; }
      // a tu lado, a 1.7 m, del lado donde viene
      const p = g.position, ux = (p.x - yo.x) / (dYo || 1), uz = (p.z - yo.z) / (dYo || 1), tx = yo.x + ux * 1.7, tz = yo.z + uz * 1.7;
      const d = Math.hypot(tx - p.x, tz - p.z);
      if (dYo > 2.3 && d > 0.15) {
        const corre = dYo > 5, vel = corre ? CORRE_ANF : PASO_ANF, paso = Math.min(d, vel * d0), dx = ((tx - p.x) / d) * paso, dz = ((tz - p.z) / d) * paso;
        const anda = mover(p, dx, dz, mundo.solidos);
        girarHacia(g, dx, dz, Math.min(1, d0 * 6));
        if (h.anim) { const nm = corre ? "Correr" : "CaminarMujer"; h.anim.poner(nm, { ritmo: vel / PASO[nm], fundido: 0.3 }); }
        h.parada = false;
        if (!anda) { h.atorado = (h.atorado || 0) + d0; if (h.atorado > 2.5) { h.atorado = 0; this.despedir(yo); } } else h.atorado = 0;
      } else {
        girarHacia(g, yo.x - p.x, yo.z - p.z, Math.min(1, d0 * 4));
        if (!h.parada && h.anim) { h.parada = true; h.anim.poner("Hablar", { fundido: 0.4 }); }
      }
      p.y += (mundo.altura(p.x, p.z) - p.y) * Math.min(1, d0 * 14);
      return true;
    },
    despedir(yo) {
      if (ocupada === h) ocupada = null;
      h.modo = "ronda"; h.lista = null; h.habla = 3.5; letrero("Te dejo disfrutar la isla. ¡Aquí ando si me necesitas!");
      h.saludo = 70 + Math.random() * 50;   // no vuelve a acompañarte enseguida
      h.anim && h.anim.poner("Saludar", { fundido: 0.3 });
      h.regresar && h.regresar();
    },
  };
}

// Anfitrionas de Vórtice VR: una recorre los locales del oeste, otra los del este y otra anda junto al árbol.
export function crearAnfitrionas(scene, mundo, n, { sombras, personajes, texCartel, reloj, eventos = [], milagro = () => null }) {
  const hostas = [], L = mundo.locales, guia = crearGuia({ locales: L, reloj, eventos, milagro });
  // paradas de cada una: los locales de su lado (de sur a norte) o puntos alrededor del árbol
  const lado = (s) => L.map((Lc, i) => ({ i, p: Lc.puertaFuera, a: Math.atan2(Lc.x * s, Lc.z) })).filter((q) => Math.sign(L[q.i].x) === s).sort((x, y) => x.a - y.a);
  const centro = [90, 30, -30, -90, -150, 150].map((g) => { const r = (g * Math.PI) / 180; return { i: -1, p: { x: Math.cos(r) * 12.5, z: Math.sin(r) * 12.5 } }; });
  const RONDAS = [lado(-1), lado(1), centro];
  for (let k = 0; k < n; k++) {
    const paradas = RONDAS[k % 3], j = k % 3 === 2 ? 0 : Math.floor(paradas.length / 2), p = paradas[j].p;   // la del árbol empieza del lado del muelle
    const g = figura("#6b2a9b", sombras);
    g.position.set(p.x, mundo.altura(p.x, p.z), p.z); scene.add(g);
    const h = { g, paradas, j, paso: k % 2 ? -1 : 1, centro: k % 3 === 2, camino: [], espera: 1 + Math.random() * 4, anim: null, acum: 0, fase: k * 7, atorado: 0, saludo: 0, habla: 0, modo: "ronda" };
    h.regresar = () => { h.camino = ruta(h.g.position, h.paradas[h.j].p, mundo); h.espera = 0; };
    h.ctl = crearAnfitriona(h, { mundo, texCartel, guia });
    hostas.push(h);
    if (personajes) personajes.vestir(g, "anfitriona").then((a) => { h.anim = a; a.poner("Respirar", { fundido: 0 }); a.mezcla.setTime(Math.random() * 4); });
  }
  function llegar(h) {
    const p = h.g.position, q = h.paradas[h.j], f = q.i >= 0 ? L[q.i].aMundo(0, L[q.i].T.D / 2 + 9) : { x: p.x * 2, z: p.z * 2 };
    girarHacia(h.g, f.x - p.x, f.z - p.z, 1);                    // mira al paseo (o hacia afuera, junto al árbol)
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
        if (dYo > 60 && h.modo === "ronda" && (Math.floor(t * 10) + h.fase) % 3) continue;
        const d0 = Math.min(0.2, h.acum); h.acum = 0;
        if (h.anim) h.anim.update(d0);
        h.saludo -= d0;
        if (h.ctl.update(d0, yo, dYo)) continue;   // te está acompañando
        // si llegas cerca, te saluda y platica contigo (y a veces se queda a acompañarte)
        if (dYo < 6 && h.saludo <= 0 && h.anim) { h.saludo = 45; h.ctl.saludar(yo); if (h.modo === "acompana") continue; h.espera = Math.max(h.espera, 8); }
        if (h.espera > 0) {
          h.espera -= d0;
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

// Aurora, la anfitriona de bienvenida: espera en la llegada (donde el muelle toca la playa). La primera vez que llegas
// te acompaña un tramo contándote de la isla; después, a veces. Con «💬 Preguntar a Aurora» (app.js) le preguntas.
export function crearBienvenida(scene, mundo, { sombras, personajes, texCartel, reloj, eventos = [], milagro = () => null, pos, mira }) {
  const g = figura("#6b2a9b", sombras);
  g.position.set(pos.x, mundo.altura(pos.x, pos.z), pos.z); scene.add(g);
  girarHacia(g, mira.x - pos.x, mira.z - pos.z, 1);
  const guia = crearGuia({ locales: mundo.locales, reloj, eventos, milagro });
  const h = { g, anim: null, saludo: 1.5, habla: 0, modo: "ronda", primera: true, volviendo: false };
  h.lejos = () => Math.hypot(g.position.x - pos.x, g.position.z - pos.z) > 75;   // no se aleja mucho de la llegada
  h.regresar = () => { h.volviendo = true; };
  const ctl = crearAnfitriona(h, { mundo, texCartel, guia });
  if (personajes) personajes.vestir(g, "anfitriona").then((a) => { h.anim = a; a.poner("Respirar", { fundido: 0 }); });
  return {
    g, pos,
    distancia: (yo) => Math.hypot(yo.x - g.position.x, yo.z - g.position.z),
    update(dt, yo) {
      const p = g.position, dYo = Math.hypot(yo.x - p.x, yo.z - p.z);
      if (dYo > 90 && h.modo === "ronda" && !h.volviendo) return;
      if (h.anim) h.anim.update(dt);
      h.saludo -= dt;
      if (ctl.update(dt, yo, dYo)) return;
      if (h.volviendo) {   // regresa a su lugar
        const d = Math.hypot(pos.x - p.x, pos.z - p.z);
        if (d < 0.3) { h.volviendo = false; girarHacia(g, mira.x - p.x, mira.z - p.z, 1); h.anim && h.anim.poner("Respirar", { fundido: 0.5 }); }
        else {
          const paso = Math.min(d, PASO_ANF * dt), dx = ((pos.x - p.x) / d) * paso, dz = ((pos.z - p.z) / d) * paso;
          if (!mover(p, dx, dz, mundo.solidos)) { p.x += dx; p.z += dz; }   // si algo le estorba, pasa (es su camino de siempre)
          p.y += (mundo.altura(p.x, p.z) - p.y) * Math.min(1, dt * 14);
          girarHacia(g, dx, dz, Math.min(1, dt * 6)); h.anim && h.anim.poner("CaminarMujer", { ritmo: PASO_ANF / PASO.CaminarMujer, fundido: 0.3 });
        }
        return;
      }
      if (dYo < 12) girarHacia(g, yo.x - p.x, yo.z - p.z, Math.min(1, dt * 3));
      if (dYo < 9 && h.saludo <= 0 && h.anim) {
        h.saludo = 40;
        ctl.saludar(yo, h.primera
          ? { acompanar: true, saludo: "¡Bienvenida, bienvenido! Soy Aurora y te acompaño un tramo", dur: 28 }
          : { saludo: "Hola de nuevo, soy Aurora. ¿Te acompaño un ratito?", acompanar: Math.random() < 0.35 });
        h.primera = false;
      }
    },
    hablar() { if (h.anim) h.anim.poner("Hablar", { fundido: 0.3 }); h.habla = Math.max(h.habla, 4); },
  };
}
