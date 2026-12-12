// Modo VR inmersivo (12 dic 2026, César: "hazlo inmersivo como si fuera yo el personaje").
// Con el visor ves por los ojos de tu personaje: la cámara va en su cabeza (la cabeza se esconde para no verla por dentro) y al
// voltear hacia abajo ves tu cuerpo caminar. Se mueve igual que en la compu, con los choques y los pisos de siempre:
// - stick izquierdo: caminar hacia donde miras (hasta el borde: correr); stick derecho: girar de a 30° (no marea)
// - gatillo o pellizco con la mano: saltar al punto del suelo que señalas (rayo con aro de oro)
// - si caminas en tu cuarto, tu personaje camina contigo (sin atravesar muros)
// El resto del mundo no cambia: el mismo ciclo, sonido, gente y animales. Al salir regresa la cámara en tercera persona.
import * as THREE from "three";
import { XRControllerModelFactory } from "three/addons/webxr/XRControllerModelFactory.js";
import { XRHandModelFactory } from "three/addons/webxr/XRHandModelFactory.js";

const GIRO = Math.PI / 6, ADELANTE = 0.16, ALCANCE = 30;

export function crearVR({ renderer, scene, camera, yo, mundo, choca, alEntrar, alSalir }) {
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local-floor");
  // la cámara va dentro de un soporte que se pone en tus pies; fuera de VR el soporte queda en el origen y no cambia nada
  const rig = new THREE.Group(); rig.name = "vr-rig"; scene.add(rig); rig.add(camera);
  const vr = { activo: false, soportado: false, rig };

  // ---- manos y controles ----
  const fabControl = new XRControllerModelFactory(), fabMano = new XRHandModelFactory();
  const matRayo = new THREE.LineBasicMaterial({ color: "#ffe2a0", transparent: true, opacity: 0.75 });
  const matAro = new THREE.MeshBasicMaterial({ color: "#e8c477", transparent: true, opacity: 0.9, depthWrite: false });
  const manos = [0, 1].map((i) => {
    const c = renderer.xr.getController(i), agarre = renderer.xr.getControllerGrip(i), mano = renderer.xr.getHand(i);
    agarre.add(fabControl.createControllerModel(agarre)); mano.add(fabMano.createHandModel(mano, "mesh"));
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    const rayo = new THREE.Line(geo, matRayo); rayo.scale.z = 4; rayo.visible = false; c.add(rayo);
    const aro = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 32), matAro); aro.rotation.x = -Math.PI / 2; aro.visible = false; scene.add(aro);
    const m = { c, agarre, mano, rayo, aro, fuente: null, punto: null };
    c.addEventListener("connected", (e) => { m.fuente = e.data; rayo.visible = e.data.targetRayMode === "tracked-pointer"; });
    c.addEventListener("disconnected", () => { m.fuente = null; rayo.visible = false; aro.visible = false; });
    c.addEventListener("select", () => { if (m.punto) saltarA(m.punto); });
    rig.add(c, agarre, mano);
    return m;
  });

  // ---- tu cabeza no se ve desde adentro ----
  let cabeza = null, modeloCab = null;
  function esconderCabeza(si) {
    const mod = yo.g.userData.modelo;
    if (mod !== modeloCab) {
      if (cabeza) cabeza.scale.setScalar(1);
      modeloCab = mod; cabeza = null;
      mod?.traverse((o) => { if (o.isBone && !cabeza && /Head$/.test(o.name)) cabeza = o; });
    }
    if (cabeza) cabeza.scale.setScalar(si ? 0.001 : 1);
  }

  // ---- entrar y salir ----
  let sesion = null;
  vr.revisar = async () => {
    try { vr.soportado = !!(navigator.xr && await navigator.xr.isSessionSupported("immersive-vr")); } catch { vr.soportado = false; }
    return vr.soportado;
  };
  vr.entrar = async () => {
    if (sesion || !navigator.xr) return;
    try {
      sesion = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor", "bounded-floor", "hand-tracking", "layers"] });
    } catch (e) { sesion = null; throw e; }
    sesion.addEventListener("end", salio);
    try { renderer.xr.setFoveation(1); } catch {}
    await renderer.xr.setSession(sesion);
    vr.activo = true; giro = yo.g.rotation.y; cabezaAntes = null; camera.position.set(0, 0, 0); camera.quaternion.identity();
    alEntrar?.();
  };
  vr.salir = () => sesion?.end();
  function salio() {
    sesion = null; vr.activo = false;
    rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.updateMatrixWorld(true);
    manos.forEach((m) => { m.aro.visible = false; m.punto = null; });
    esconderCabeza(false);
    alSalir?.();
  }

  // ---- cada cuadro ----
  let giro = 0, giroListo = true, cabezaAntes = null;
  const cab = new THREE.Vector3(), fr = new THREE.Vector3(), q = new THREE.Quaternion();
  // a dónde miras (en el piso): el frente de la cabeza
  function frente() {
    camera.getWorldQuaternion(q); fr.set(0, 0, -1).applyQuaternion(q); fr.y = 0;
    if (fr.lengthSq() < 1e-6) fr.set(-Math.sin(giro), 0, -Math.cos(giro));
    return fr.normalize();
  }
  function ejes(m) {
    const ax = m.fuente?.gamepad?.axes; if (!ax) return null;
    return ax.length >= 4 ? { x: ax[2], y: ax[3] } : { x: ax[0] || 0, y: ax[1] || 0 };
  }
  // 1) lo que caminas en tu cuarto lo camina tu personaje; 2) giros de a 30°. Devuelve la dirección del stick para yo.update
  vr.direccion = () => {
    if (!vr.activo) return null;
    const p = yo.g.position;
    camera.getWorldPosition(cab);
    if (cabezaAntes && !yo.llevado && !yo.vuelo && !yo.camino.length) {
      const f = frente(), mx = cab.x - (p.x + f.x * ADELANTE), mz = cab.z - (p.z + f.z * ADELANTE), d = Math.hypot(mx, mz);
      if (d > 0.01 && d < 1.2 && !choca(p.x + mx, p.z + mz, mundo.solidos, p.y)) { p.x += mx; p.z += mz; p.y = mundo.altura(p.x, p.z, p.y); }
    }
    cabezaAntes = true;
    let dir = null;
    for (const m of manos) {
      const e = ejes(m); if (!e) continue;
      const mano = m.fuente.handedness;
      if (mano === "right") {   // giro de a 30°: se suelta el stick para el siguiente
        if (Math.abs(e.x) > 0.7 && giroListo) { giroListo = false; giro -= Math.sign(e.x) * GIRO; }
        if (Math.abs(e.x) < 0.3) giroListo = true;
      } else {
        const fuerza = Math.hypot(e.x, e.y); if (fuerza < 0.18) continue;
        const f = frente(), dx = -f.z, dz = f.x;   // derecha de la mirada
        const k = Math.min(1, fuerza) / fuerza;
        dir = { x: (f.x * -e.y + dx * e.x) * k, z: (f.z * -e.y + dz * e.x) * k, correr: fuerza > 0.92 };
      }
    }
    return dir;
  };

  // tu cuerpo mira hacia donde ves cuando no caminas; la cabeza del visor va justo encima del cuello
  vr.colocar = (dt) => {
    if (!vr.activo) return;
    const p = yo.g.position, f = frente();
    if (!yo.andando && !yo.llevado && !yo.expresion) {
      const meta = Math.atan2(f.x, f.z), d = Math.atan2(Math.sin(meta - yo.g.rotation.y), Math.cos(meta - yo.g.rotation.y));
      if (Math.abs(d) > 0.5) yo.g.rotation.y += d * Math.min(1, dt * 4);
    }
    // la cabeza del visor dentro del soporte (sin el giro); el soporte se pone para que caiga encima de tu personaje
    rig.rotation.set(0, giro, 0); rig.updateMatrixWorld(true);
    const lx = camera.position.x, lz = camera.position.z, s = Math.sin(giro), c = Math.cos(giro);
    const ox = lx * c + lz * s, oz = -lx * s + lz * c;
    rig.position.set(p.x + f.x * ADELANTE - ox, p.y + (yo.cojin || 0), p.z + f.z * ADELANTE - oz);
    rig.updateMatrixWorld(true);
    yo.g.visible = true; esconderCabeza(true);
    apuntar();
  };

  // el rayo de cada mano: dónde caería en el suelo
  const rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt = new THREE.Vector3();
  function apuntar() {
    for (const m of manos) {
      m.punto = null; m.aro.visible = false;
      if (!m.fuente || m.fuente.targetRayMode !== "tracked-pointer") continue;
      m.c.getWorldPosition(o); m.c.getWorldQuaternion(q); d.set(0, 0, -1).applyQuaternion(q);
      if (d.y > -0.03) { m.rayo.scale.z = 4; continue; }   // apunta al cielo: nada
      rc.set(o, d);
      plano.constant = -yo.g.position.y;
      if (!rc.ray.intersectPlane(plano, pt)) continue;
      plano.constant = -mundo.altura(pt.x, pt.z); rc.ray.intersectPlane(plano, pt);
      const lejos = pt.distanceTo(o);
      const muro = rc.intersectObjects(mundo.muros, false)[0];
      if (lejos > ALCANCE || (muro && muro.distance < lejos) || choca(pt.x, pt.z, mundo.solidos)) { m.rayo.scale.z = Math.min(lejos, muro?.distance ?? 4, ALCANCE); continue; }
      m.rayo.scale.z = lejos;
      const y = mundo.altura(pt.x, pt.z);
      m.aro.position.set(pt.x, y + 0.05, pt.z); m.aro.visible = true;
      m.punto = { x: pt.x, z: pt.z, y };
    }
  }
  function saltarA(q) {
    if (yo.llevado || yo.vuelo) return;
    yo.parar(); yo.expresion = null;
    yo.g.position.set(q.x, q.y, q.z);
    cabezaAntes = null;
  }

  vr.revisar();
  return vr;
}
