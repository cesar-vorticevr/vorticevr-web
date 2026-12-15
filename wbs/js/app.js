// Wellness Business Summit (bloqueo): arranque, cámara en tercera persona, controles (celular y compu), sonido y ventanas.
import * as THREE from "three";
import { MARCAS, ARREGLOS, EVENTOS, FIESTAS, PROGRAMA_SUMMIT, COMERCIALES_SUMMIT, cargarMarcas, refrescarProgramas } from "./datos.js";
import { programaAhora, rondaAnuncios, tocaLocal, tocaSala, rolPantalla, esPropio } from "./programa.js";
import { crearMusica } from "./musica.js";
import { crearReflectores } from "./reflectores.js";
import { crearRecorte } from "./rendimiento.js";
import { prepararCargador } from "./cargador.js";
import { crearMundo, dibujarProducto, dibujarCartel, texTexto, texCartel, MUELLE, enSalienteGran, PISTAS } from "./mundo.js";
import { crearJugador, crearVisitantes, crearAnfitrionas, crearBienvenida, choca } from "./gente.js";
import { MIRADOR, enSaliente, avanceSaliente, dirSaliente } from "./mirador.js";
import { crearPersonajes, PERSONAJES, BAILES, GESTOS } from "./personajes.js";
import { crearVenados } from "./animales.js";
import { crearFauna } from "./fauna.js";
import { crearMapaches } from "./mapaches.js";
import { agendaSummit, textos, instanteMx, pintarAgenda, paginasAgenda, tuZona, mismaHora, TZ_MX } from "./agenda.js";
import { crearPalomas } from "./palomas.js";
import { crearRecorrido } from "./recorrido.js";
import { crearReloj, crearCiclo, textoHora, horaEn, PAISES } from "./ciclo.js";
import { crearMariposas } from "./mariposas.js";
import { crearColibries } from "./colibries.js";
import { crearMilagro, DURA as DURA_MILAGRO } from "./milagro.js";
import { crearLuz } from "./luz.js";
import { crearMetricas } from "./metricas.js";
import { crearBuzon, api, sesion } from "./buzon.js";
import { crearChat } from "./chat.js";
import { crearRecepcion, camposTarjeta, leerTarjeta, guardarTarjeta } from "./bienvenida.js";
import { crearVR } from "./vr.js";
import { crearVivo } from "./vivo.js";
import { crearYoutube, incrustable } from "./youtube.js";
import { crearVoz } from "./voz.js";
import { PAQUETES, ORDEN_PAQUETES, ESPACIOS, espacio as espacioDe, conPropios } from "./espacios.js";
const metricas = crearMetricas();

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const params = new URLSearchParams(location.search);
const tactil = matchMedia("(pointer: coarse)").matches;
const visor = /OculusBrowser|Quest|Pico|Wolvic/i.test(navigator.userAgent);   // navegador de un visor de VR
const prueba = params.has("prueba");
const N_GENTE = Math.max(0, Math.min(60, +(params.get("gente") ?? 29)));   // 29 + tú = 30 personas
const K = { silencio: "wcb-silencio", contactos: "wcb-contactos", arreglos: "wcb-arreglos", personaje: "wcb-personaje" };
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

// ---------- escena ----------
const canvas = $("#escena");
// alpha: la pantalla con YouTube se dibuja como un hueco transparente y el video va detrás del lienzo (youtube.js)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setClearColor(0x000000, 1);   // todo lo demás, opaco
prepararCargador(renderer);   // texturas KTX2 de los modelos: el formato que sirve a esta tarjeta de video
renderer.setPixelRatio(Math.min(devicePixelRatio, tactil ? 1.6 : 1.5));   // más no se nota y cuesta mucho
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const sombras = !tactil && !visor;                       // en compu con sombras; en celular sin ellas por ahora (rendimiento)
renderer.shadowMap.enabled = sombras; renderer.shadowMap.type = THREE.PCFShadowMap;   // la suave costaba el doble y casi no se nota
const scene = new THREE.Scene();
const CIELO = "#f2e4dc", NIEBLA = [130, 420];
scene.background = new THREE.Color(CIELO); scene.fog = new THREE.Fog(CIELO, NIEBLA[0], NIEBLA[1]);   // lejos: el auditorio se ve desde el árbol
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 440);
const hemi = new THREE.HemisphereLight("#fff4ea", "#b3a389", 1.25); scene.add(hemi);
const sol = new THREE.DirectionalLight("#ffe2c4", 1.7); scene.add(sol, sol.target);
// reflejos del cielo en todo; en compu además sombra suave de contacto y ajuste de color (luz.js). ?sinluz para comparar
const luz = crearLuz({ renderer, scene, camera, alta: !tactil && !visor && !params.has("sinluz") });
renderer.info.autoReset = false;
let HEMI_K = 0.3;
if (sombras) {
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 30, far: 150 });   // (13 dic 2026) antes ±60: menos cosas en la sombra y más nítida
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03;
}

const arreglos = leer(K.arreglos, {});
const ligero = tactil || visor || innerWidth < 760;     // celular: modelos de menos triángulos y texturas chicas
await cargarMarcas();   // lo que las marcas publican desde su panel (/wbs/panel/) reemplaza lo de ejemplo
const mundo = crearMundo(scene, MARCAS, { sombras, arreglos, ligero });
const silencio = leer(K.silencio, {});
mundo.locales.forEach((L) => { L.silencio = !!silencio[L.m.id]; });
const personajes = crearPersonajes({ ligero, sombras });
const yo = crearJugador(scene, mundo, { sombras, inicio: MUELLE.inicio, personajes });
const miPersonaje = leer(K.personaje, null);
const vestido = yo.vestir(miPersonaje || PERSONAJES[0].id);
const gente = crearVisitantes(scene, mundo, N_GENTE, { sombras, personajes });
// pistas con DJ y fiestas en las terrazas (js/musica.js); unos visitantes bailan siempre en cada pista
const musica = crearMusica({ scene, mundo, personajes, sombras, ligero, fiestas: FIESTAS, audio: () => audio, salida: () => salidaResto(), forzar: params.has("fiesta") });
PISTAS.forEach((P) => gente.fijarPista(P, Math.min(tactil ? 3 : 5, Math.floor(N_GENTE / 6))));
// reflectores de noche detrás del auditorio (js/reflectores.js)
const reflectores = crearReflectores(scene, { ligero });
// recorte por distancia de plantas, cojines y lámparas (js/rendimiento.js): busca cada 4 s las que van llegando
const recorte = crearRecorte({ ligero });
setInterval(() => recorte.buscar(scene), 4000);
// Modo VR (12 dic 2026, César): con el visor eres tu personaje, en primera persona (js/vr.js)
const vr = crearVR({ renderer, scene, camera, yo, mundo, choca, marcas: MARCAS,
  acciones: {
    irA: (d) => { transportar(d); setTimeout(() => vr.mirarHacia(d.yaw + Math.PI), 400); },
    puertaDe: (m) => puertaDe(m),
    marcaAqui: () => { const m = zona?.L?.m || zona?.L?.gran?.m; return MARCAS.includes(m) ? m : null; },
    pantalla: (pt) => { metricas.clic("pantalla", pt.L?.m?.id); if (pt.L?.silencio) alternarSilencio(pt.L, false); elegida = pt; },
    pintarAgenda: (g, W, H, pag) => { const lista = agendaSummit(MARCAS, EVENTOS), n = paginasAgenda(lista); pintarAgenda(g, W, H, lista, Math.min(pag, n - 1)); return n; },
    solicitar: (m, p) => { metricas.clic("solicitar", m.id); return mandarTarjeta(m, p); },
    clic: (t, id) => metricas.clic(t, id),
  },
  alEntrar: () => { cerrarModal(); panelGestos.hidden = true; aro.visible = false; viendo = null; activarAudio(); document.body.classList.add("en-vr"); distancias(); recorte.escala(0.6); },
  alSalir: () => { document.body.classList.remove("en-vr"); distancias(); recorte.escala(1); cam.yaw = yo.g.rotation.y + Math.PI; cam.pitch = 0.1; ajustar(); },
});
const btnVR = document.createElement("button"); btnVR.id = "entrar-vr"; btnVR.className = "btn mirador vr-btn"; btnVR.hidden = true; btnVR.textContent = "Entrar en VR";
document.body.appendChild(btnVR);
btnVR.onclick = () => { activarAudio(); vr.entrar().catch(() => aviso("No se pudo abrir el visor de VR")); };
const mostrarVR = () => vr.revisar().then((si) => { btnVR.hidden = !si || !$("#cargando").classList.contains("fuera"); });   // ya cargado el mundo
mostrarVR(); navigator.xr?.addEventListener?.("devicechange", mostrarVR);
const reloj = crearReloj(params);
const venados = crearVenados(scene, mundo, { cantidad: Math.max(0, Math.min(12, +(params.get("venados") ?? (tactil ? 4 : 6)))), ligero, sombras });
const nParam = (n, def) => Math.max(0, Math.min(24, +(params.get(n) ?? def)));
const anfitrionas = crearAnfitrionas(scene, mundo, nParam("anfitrionas", 3), { sombras, personajes, texCartel, reloj, eventos: EVENTOS, milagro: () => milagro });
const mapaches = crearMapaches(scene, mundo, { grupos: nParam("mapaches", tactil ? 2 : 4), ligero, sombras, altura: mundo.altura, prueba });
const fauna = crearFauna(scene, { ligero, sombras, flamencos: nParam("flamencos", tactil ? 10 : 18), tortugas: nParam("tortugas", tactil ? 2 : 4) });
const palomas = crearPalomas(scene, mundo, { ligero, sombras, grupos: nParam("palomas", tactil ? 3 : 5) });   // grupos de palomas blancas en el centro
// con los venados y los flamencos también chocas (los demás animales vuelan o nadan)
Promise.resolve(venados.listo).then(() => venados.venados.forEach((v) => mundo.cuerpos.push({ p: v.g.position, r: 0.6 }))).catch(() => {});
Promise.resolve(fauna.listo).then(() => fauna.flamencos.forEach((f) => mundo.cuerpos.push({ p: f.g.position, r: 0.3 }))).catch(() => {});
const recorrido = crearRecorrido({ scene, yo, mundo, palomas, ligero, alAvisar: (t, ms) => aviso(t, ms), alMagia: magiaRecorrido, alSaltar: () => fraseApoyo() });   // recorrido aéreo con las palomas
const ciclo = crearCiclo({ scene, mundo, hemi, sol, ligero, reloj });
const mariposas = crearMariposas(scene, { yo, gente, ligero, camara: camera });
const colibries = crearColibries(scene, { ligero, cantidad: params.has("colibries") ? +params.get("colibries") : undefined, jardines: mundo.grandes.map((G) => G.flores) });   // de día, en las jardineras del borde   // de noche te acompañan y alumbran tu camino
const milagro = crearMilagro({
  scene, mundo, venados, gente, reloj, ligero, noche: () => ciclo.E.noche,
  alEmpezar: () => sonarMilagro(),
  alTerminar: () => {},
});
// la hora de arriba: la del país que elijas (México de inicio). Al tocarla eliges otro país y cambian la hora y el cielo.
const relojEl = $("#reloj"); let relojTxt = "";
function pintarReloj() { const txt = `${textoHora(ciclo.hora)} · ${reloj.pais.split(" · ").pop()}`; if (txt !== relojTxt) relojEl.textContent = relojTxt = txt; }
function elegirPais() {
  const caja = modal(`<div class="ir-lujo"><small>Wellness Business Summit</small><h2>¿Desde qué país nos visitas?</h2><i class="ir-filete"></i>
      <p class="suave">El cielo, el sol y la noche del Summit siguen la hora del país que elijas.</p>
      <div class="paises">${PAISES.map(([n, z]) => `<button data-pais="${n}" class="${n === reloj.pais ? "activo" : ""}"><b>${n}</b><small>${textoHora(horaEn(z))}</small></button>`).join("")}</div></div>`, "modal-ir");
  caja.querySelectorAll("[data-pais]").forEach((b) => (b.onclick = () => {
    reloj.pais = b.dataset.pais; metricas.clic("pais_hora", null);
    cerrarModal(); const f = document.querySelector("#destello"); f.classList.remove("on", "dorado"); void f.offsetWidth; f.classList.add("on", "dorado");
    aviso(`Hora de ${reloj.pais}: ${textoHora(ciclo.hora)}`);
  }));
}
relojEl.onclick = () => { activarAudio(); elegirPais(); };
// en el milagro las mariposas te elevan al sol del árbol y vuelas por la isla; 10 s antes de terminar bajas despacio
// (primero llegan las mariposas y te rodean; luego levitas poco a poco; arriba brillas; al final bajas despacio)
let avisoMariposas = false;
function volarEnMilagro() {
  const k = milagro.activo ? milagro.levita : 0;
  if (milagro.activo && !avisoMariposas && milagro.tiempo > 2) { avisoMariposas = true; }
  if (!milagro.activo) avisoMariposas = false;
  if (k > 0.001 && !milagro.bajando && !yo.vuelo && !recorrido.activo) { yo.volar(true); }
  if (yo.vuelo) { yo.vuelo.k = k; if (milagro.bajando || !milagro.activo) yo.volar(false); }
  yo.brillar(milagro.activo ? Math.pow(k, 1.5) * 0.9 : 0);   // arriba brillas muchísimo
}

// ---------- cámara en tercera persona (cerca del personaje) ----------
// cámara cerca y baja, casi detrás de ti, con los pies apenas a la vista (11 dic 2026, César)
const cam = { yaw: 0, pitch: 0.1, dist: tactil ? 3.3 : 2.9, distAhora: 3, arrastre: false };
const objetivo = new THREE.Vector3(), rayCam = new THREE.Raycaster(), dirCam = new THREE.Vector3();
// Las palomas te llevan (recorrido.js; hoy solo al saltar de la saliente del mirador). Mientras dura, `mirador` no es nulo:
// no caminas ni tocas el suelo (sin joystick ni gestos) y solo giras la vista; la cámara se vuelve sola detrás de ti si no la mueves.
// (9 dic 2026: César quitó los botones de recorrido aéreo, historia y probar milagro.)
let mirador = null;
function alternarMirador() { if (recorrido.activo) recorrido.regresar(); }
// Distancia de dibujo: normal, en el recorrido aéreo (lejos) o en VR (más cerca: el visor dibuja la escena dos veces y si no
// llega a 72 cuadros por segundo se traba y parpadea; 12 dic 2026). En VR el cielo se acerca para que quepa en la cámara.
function distancias() {
  const [n, f, cf, sc] = mirador ? [360, 700, 900, 1] : vr.activo ? [70, 230, 250, 0.68] : [NIEBLA[0], NIEBLA[1], 440, 1];
  scene.fog.near = n; scene.fog.far = f; camera.far = cf; camera.updateProjectionMatrix(); mundo.cielo.scale.setScalar(sc);
}
function enRecorrido(si) {
  if (!si) mirador = null;
  distancias();
  document.body.classList.toggle("en-mirador", si);
  if (!si) cam.pitch = 0.1;
}
// la cámara no se mete en las lámparas capullo de pie (13 dic 2026: en las galerías quedaba dentro del tejido dorado): si cae
// encima de una, sube por arriba de la lámpara (acercarla escondía a tu personaje)
let obstCam = null, alzaCam = 0;
function sobreLamparas(c) {
  if (!obstCam?.length) obstCam = mundo.capullos?.obstaculos?.() || [];
  let meta = 0;
  for (const o of obstCam) {
    const dd = (c.x - o.x) ** 2 + (c.z - o.z) ** 2, rr = o.r + 0.55;
    if (dd > rr * rr || c.y > o.y1 + 0.45 || c.y < o.y0 - 0.5) continue;
    meta = Math.max(meta, o.y1 + 0.45 - c.y);
  }
  alzaCam += (meta - alzaCam) * 0.25;   // suave, sin saltos
  c.y += alzaCam;
}
// ---------- sentarse a ver una pantalla (auditorio y escenario chico) ----------
// Caminas a la grada o cojín más cercano, te sientas y la cámara se pone detrás de ti con la pantalla centrada. Moverte te levanta.
let viendo = null, visitaPalomas = 12;
const COJIN = 0.16;   // lo que sube la cadera al sentarte en un cojín
const btnSentarse = $("#sentarse");
btnSentarse.onclick = () => {
  activarAudio();
  if (sentado()) { yo.expresion = null; return; }
  const p = yo.g.position;
  if (enTerraza()) {   // en el mirador: al cojín más cercano, mirando hacia afuera
    const c = mundo.mirador.cojinPara(p.x, p.z);
    viendo = { ...c, panorama: true, llegando: true, tPaso: 6, n: 0 }; aro.visible = false;
    yo.camino = [{ x: c.x, z: c.z }]; yo.correrCamino = false;
    yo.alLlegar = () => {
      yo.g.rotation.y = Math.atan2(c.mira.x - c.x, c.mira.z - c.z);
      if (yo.expresar("SentadoPiso")) { viendo.llegando = false; yo.cojin = COJIN; cam.yaw = yo.g.rotation.y + Math.PI; cam.pitch = 0.42; yo.g.userData.alturaCara = 0.95; }
      else viendo = null;
    };
    return;
  }
  const s = mundo.asientoPara(p.x, p.z); if (!s) return;
  viendo = { ...s, llegando: true }; aro.visible = false;
  yo.irA({ x: s.x, z: s.z }, () => {
    yo.g.rotation.y = Math.atan2(s.mira.x - yo.g.position.x, s.mira.z - yo.g.position.z);
    if (yo.expresar("SentadoPiso")) { viendo.llegando = false; yo.cojin = COJIN; } else viendo = null;
  });
};
const sentado = () => !!viendo && !viendo.llegando && yo.expresion === "SentadoPiso";
// Sentarse en bancas y cojines (10 dic 2026, César): cerca de uno sale un botón redondo junto a Gestos; caminas, te sientas mirando
// al centro (monolito o pantalla) y al moverte te levantas.
const btnSentar = document.createElement("button"); btnSentar.id = "sentar"; btnSentar.className = "sentar"; btnSentar.hidden = true; btnSentar.setAttribute("aria-label", "Sentarse");
// sillón de frente con una flecha: abajo para sentarte, arriba para levantarte (César: sin letras; el de antes parecía carro)
const SILLON = '<path d="M6 11V6.5C6 5.1 7.1 4 8.5 4h7C16.9 4 18 5.1 18 6.5V11"/><path d="M4 11.5c0-.8.7-1.5 1.5-1.5S7 10.7 7 11.5V14h10v-2.5c0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5V17H4z"/><path d="M6 17v3M18 17v3"/>';
const ICONO_SENTAR = { abajo: `<svg viewBox="0 0 24 24" aria-hidden="true">${SILLON}<path class="flecha" d="M12 5.5v5M9.8 8.4 12 10.6l2.2-2.2"/></svg>`, arriba: `<svg viewBox="0 0 24 24" aria-hidden="true">${SILLON}<path class="flecha" d="M12 10.6v-5M9.8 7.7 12 5.5l2.2 2.2"/></svg>` };
btnSentar.innerHTML = ICONO_SENTAR.abajo;
document.body.appendChild(btnSentar);
let asientoMio = null;
btnSentar.onclick = () => {
  if (yo.expresion === "SentadoBanca" || yo.expresion === "SentadoPiso") { yo.expresion = null; return; }
  const p = yo.g.position, s = mundo.asientoCerca(p.x, p.z, p.y); if (!s) return;
  // te acomoda directo en el lugar (caminando, el choque de la banca no te dejaba llegar y nunca te sentabas)
  asientoMio = s; aro.visible = false; yo.camino = []; yo.alLlegar = null;
  yo.g.position.x = s.x; yo.g.position.z = s.z; yo.g.position.y = s.y;
  yo.g.rotation.y = Math.atan2(s.mira.x - s.x, s.mira.z - s.z); if (yo.expresar(s.piso ? "SentadoPiso" : "SentadoBanca") && s.piso) yo.cojin = COJIN;
};
function revisarSentar() {
  const p = yo.g.position, sent = yo.expresion === "SentadoBanca" || (asientoMio && yo.expresion === "SentadoPiso");
  const ver = !mirador && !viendo && (sent || (!yo.camino.length && !!mundo.asientoCerca(p.x, p.z, p.y)));
  if (btnSentar.hidden === ver) btnSentar.hidden = !ver;
  const t = sent ? "arriba" : "abajo"; if (btnSentar.dataset.f !== t) { btnSentar.dataset.f = t; btnSentar.innerHTML = ICONO_SENTAR[t]; btnSentar.setAttribute("aria-label", sent ? "Levantarse" : "Sentarse"); btnSentar.title = sent ? "Levantarse" : "Sentarse"; }
  if (!sent && asientoMio && !yo.camino.length && !yo.alLlegar) asientoMio = null;
}
const enTerraza = () => { const p = yo.g.position, r = Math.hypot(p.x, p.z); return Math.abs(p.y - MIRADOR.y1) < 0.4 && r < MIRADOR.ri + 0.2; };
function revisarAsiento() {
  revisarSentar();
  if (viendo && (viendo.llegando ? !yo.camino.length && !yo.alLlegar : yo.expresion !== "SentadoPiso")) { viendo = null; yo.g.userData.alturaCara = 1.7; ajustar(); }
  const terraza = !mirador && enTerraza();
  const ver = terraza || !mirador && !!zona && (zona.id === "auditorio" || zona.id === "escenario");
  if (btnSentarse.hidden === ver) btnSentarse.hidden = !ver;
  const txt = sentado() ? "Levantarse" : terraza ? "Sentarse a ver el panorama" : "Sentarse a ver";
  if (btnSentarse.textContent !== txt) btnSentarse.textContent = txt;
  const enf = sentado() && !viendo.panorama;
  if (btnEnfocar.hidden === enf) btnEnfocar.hidden = !enf;
  const tx2 = verCerca ? "Ver mi personaje" : "Pantalla centrada";
  if (btnEnfocar.textContent !== tx2) btnEnfocar.textContent = tx2;
  const inm = enf && verCerca;
  if (document.body.classList.contains("inmersivo") !== inm) { document.body.classList.toggle("inmersivo", inm); if (inm) despertarUI(); }
}
// Pantalla centrada (10 dic 2026, César): todo lo demás se esconde; al mover el mouse o tocar sale con animación y a los
// 2.6 s sin moverte se vuelve a esconder.
let tUI = 0;
function despertarUI() {
  if (!document.body.classList.contains("inmersivo")) return;
  document.body.classList.add("despierto"); clearTimeout(tUI);
  tUI = setTimeout(() => document.body.classList.remove("despierto"), 2600);
}
addEventListener("pointermove", despertarUI); addEventListener("pointerdown", despertarUI);
// Dos vistas sentado: con tu personaje (de espaldas, sentado de piernas cruzadas, con la pantalla completa arriba)
// o la pantalla centrada (la cámara justo enfrente, como pantalla completa). El botón 🔍 cambia entre las dos.
let verCerca = false;
const btnEnfocar = $("#enfocar");
btnEnfocar.onclick = () => { verCerca = !verCerca; };
const mirarA = new THREE.Vector3();
function camaraSentado(p) {
  const m = viendo.mira, dx = p.x - m.x, dz = p.z - m.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
  if (verCerca) {   // pantalla centrada: la cámara justo enfrente, a la distancia en que la pantalla llena la vista
    const vf = THREE.MathUtils.degToRad(50), hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect), h = (viendo.ancho * 9) / 16;
    const d = Math.max((viendo.ancho * 0.52) / Math.tan(hf / 2), (h * 0.53) / Math.tan(vf / 2));
    camera.position.copy(m).addScaledVector(viendo.normal, d); camera.lookAt(m);
    if (Math.abs(camera.fov - 50) > 0.1) { camera.fov = 50; camera.updateProjectionMatrix(); }
    yo.g.visible = false; return;
  }
  // (11 dic 2026, César: la vista estaba muy de arriba) cerca y bajo, sobre tu hombro, viendo hacia arriba todo el escenario:
  // la pantalla, el arco y la publicidad de las alas
  const atras = 1.9, alto = 1.25, lado = 0.45, h = (viendo.ancho * 9) / 16;
  camera.position.set(p.x + ux * atras - uz * lado, p.y + alto, p.z + uz * atras + ux * lado);
  const cy = camera.position.y, D = l + atras;
  // ángulos de lo que tiene que caber: el borde de arriba de la pantalla y, abajo, tu personaje (o el borde de abajo de la pantalla)
  const arriba = Math.atan2(m.y + h / 2 + h * 0.42 - cy, D);   // con el arco de arriba
  const abajo = Math.atan2(p.y + 0.35 - cy, atras * 0.92);      // tus hombros, no los pies
  const centro = (arriba + abajo) / 2;
  const hf = 2 * Math.atan((viendo.ancho * 1.05) / D);   // con las alas de los lados
  const porAncho = 2 * Math.atan(Math.tan(hf / 2) / camera.aspect), porAlto = (arriba - abajo) * 1.06;
  const fov = Math.min(80, Math.max(30, THREE.MathUtils.radToDeg(Math.max(porAncho, porAlto))));
  if (Math.abs(camera.fov - fov) > 0.1) { camera.fov += (fov - camera.fov) * 0.15; camera.updateProjectionMatrix(); }
  mirarA.set(camera.position.x - ux * Math.cos(centro) * 10, cy + Math.sin(centro) * 10, camera.position.z - uz * Math.cos(centro) * 10);
  camera.lookAt(mirarA);
  yo.g.visible = true;
}

// la luz viene del sol o, de noche, de la luna (ciclo.js); la sombra sigue al personaje (así alcanza con un mapa de sombras chico)
function ponerSol(p) {
  const d = ciclo.E.noche > 0.5 ? ciclo.dirLuna : ciclo.dirSol;
  sol.position.set(p.x + d.x * 90, p.y + d.y * 90, p.z + d.z * 90); sol.target.position.set(p.x, p.y, p.z);
}
function colocarCamara(dt) {
  const p = yo.g.position;
  if (sentado() && viendo.panorama) {
    objetivo.set(p.x, p.y + 1.4, p.z);   // la cámara arriba de tu hombro: se ve por encima del barandal
    dirCam.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    camera.position.copy(objetivo).addScaledVector(dirCam, 2.1);
    if (Math.abs(camera.fov - 55) > 0.1) { camera.fov += (55 - camera.fov) * 0.15; camera.updateProjectionMatrix(); }
    camera.lookAt(objetivo.x - dirCam.x * 8, objetivo.y - dirCam.y * 8 + 1.2, objetivo.z - dirCam.z * 8); yo.g.visible = true;
    mundo.cielo.position.copy(camera.position); ponerSol(p); return;
  }
  if (sentado()) { camaraSentado(p); mundo.cielo.position.copy(camera.position); ponerSol(p); return; }
  if (mirador) {
    // si no estás girando la vista, la cámara se acomoda sola detrás de ti, mirando hacia donde vas
    mirador.libre -= dt;
    if (mirador.libre <= 0 && !cam.arrastre) {
      const meta = recorrido.rumbo + Math.PI, d = Math.atan2(Math.sin(meta - cam.yaw), Math.cos(meta - cam.yaw));
      cam.yaw += d * Math.min(1, dt * 0.7); cam.pitch += (0.3 - cam.pitch) * Math.min(1, dt * 0.5);
    }
    objetivo.set(p.x, p.y + 1.0, p.z);
    dirCam.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    camera.position.copy(objetivo).addScaledVector(dirCam, 7);
    camera.position.y = Math.max(camera.position.y, mundo.altura(camera.position.x, camera.position.z, camera.position.y) + 0.4);
    camera.lookAt(objetivo); yo.g.visible = true;
    ponerSol(p); mundo.cielo.position.copy(camera.position);
    return;
  }
  // al caminar, la cámara se acomoda sola detrás (salvo que la estés girando o vengas hacia ella)
  if (yo.andando && !cam.arrastre) {
    const meta = yo.g.rotation.y + Math.PI, d = Math.atan2(Math.sin(meta - cam.yaw), Math.cos(meta - cam.yaw));
    if (Math.abs(d) < 2.2) cam.yaw += d * Math.min(1, dt * 1.6);
  }
  const L = zona?.L, meta = L ? cam.dist * (L.gran ? 0.9 : L.pro ? 0.85 : 0.72) : cam.dist;
  cam.distAhora += (meta - cam.distAhora) * Math.min(1, dt * 3);
  objetivo.set(p.x, p.y + 1.3, p.z);
  dirCam.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
  // si un muro tapa, la cámara se acerca
  rayCam.set(objetivo, dirCam); rayCam.far = cam.distAhora;
  const hit = rayCam.intersectObjects(mundo.muros, false)[0];
  let d = hit ? Math.max(0.9, hit.distance - 0.3) : cam.distAhora;
  camera.position.copy(objetivo).addScaledVector(dirCam, d);
  sobreLamparas(camera.position);
  camera.lookAt(objetivo.x - dirCam.x * 3, objetivo.y + 0.05, objetivo.z - dirCam.z * 3);   // mira un poco adelante de ti
  yo.g.visible = d > 1.1;
  // la sombra sigue al personaje (así alcanza con un mapa de sombras chico)
  ponerSol(p);
  mundo.cielo.position.copy(camera.position);
}

function ajustar() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); luz.tam(w, h); camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 62 : 55; camera.updateProjectionMatrix();
}
addEventListener("resize", ajustar); ajustar();

// ---------- controles ----------
const teclas = {};
addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea, select")) return;
  teclas[e.key.toLowerCase()] = true;
  if (e.key === "Escape") { cerrarModal(); if (mirador) alternarMirador(); }
  if (e.key.toLowerCase() === "m" && audioActivo) alternarSilencio(audioActivo.L);
  activarAudio();
});
addEventListener("keyup", (e) => { teclas[e.key.toLowerCase()] = false; });
addEventListener("blur", () => { for (const k in teclas) teclas[k] = false; });

// joystick en celular
const stick = { x: 0, y: 0, id: null }, base = $("#stick"), bola = $("#stick i");
base.addEventListener("pointerdown", (e) => { stick.id = e.pointerId; base.setPointerCapture(e.pointerId); moverStick(e); activarAudio(); });
base.addEventListener("pointermove", (e) => { if (e.pointerId === stick.id) moverStick(e); });
const soltarStick = () => { stick.id = null; stick.x = stick.y = 0; bola.style.transform = ""; };
base.addEventListener("pointerup", soltarStick); base.addEventListener("pointercancel", soltarStick);
function moverStick(e) {
  const r = base.getBoundingClientRect(), R = r.width / 2;
  let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  stick.x = x; stick.y = -y; bola.style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`;
}
function direccion() {
  let ix = stick.x, iy = stick.y;
  if (teclas.w || teclas.arrowup) iy += 1; if (teclas.s || teclas.arrowdown) iy -= 1;
  if (teclas.a || teclas.arrowleft) ix -= 1; if (teclas.d || teclas.arrowright) ix += 1;
  const m = Math.hypot(ix, iy); if (m < 0.15) return null;
  const k = Math.min(1, m) / m, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  // adelante = hacia donde mira la cámara; corre con Shift o con el joystick hasta el borde
  const correr = !!teclas.shift || Math.hypot(stick.x, stick.y) > 0.85;
  return { x: (-s * iy + c * ix) * k, z: (-c * iy - s * ix) * k, correr };
}

// arrastrar = girar la cámara; tocar = caminar o abrir lo que tocaste
const toque = { x: 0, y: 0, t: 0, id: null, movio: false };
canvas.addEventListener("pointerdown", (e) => { toque.id = e.pointerId; toque.x = e.clientX; toque.y = e.clientY; toque.t = performance.now(); toque.movio = false; activarAudio(); });
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== toque.id) return;
  const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
  if (!toque.movio && Math.hypot(dx, dy) < 6) return;
  if (!toque.movio) { toque.lx = e.clientX; toque.ly = e.clientY; }
  toque.movio = true; cam.arrastre = true;
  const mx = e.clientX - toque.lx, my = e.clientY - toque.ly; toque.lx = e.clientX; toque.ly = e.clientY;
  if (mirador) { mirador.libre = 5; cam.yaw -= mx * 0.006; cam.pitch = Math.min(1.35, Math.max(-0.9, cam.pitch + my * 0.004)); return; }
  cam.yaw -= mx * 0.006; cam.pitch = Math.min(1.1, Math.max(sentado() && viendo.panorama ? -0.35 : 0.08, cam.pitch + my * 0.004));
});
const finToque = (e) => {
  if (e.pointerId !== toque.id) return;
  toque.id = null; cam.arrastre = false;
  if (!toque.movio && performance.now() - toque.t < 400 && !mirador) tocar(e.clientX, e.clientY);
};
canvas.addEventListener("pointerup", finToque); canvas.addEventListener("pointercancel", finToque);

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), sueloPlano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), punto = new THREE.Vector3();
const aro = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 32), new THREE.MeshBasicMaterial({ color: "#c9a25a", transparent: true, opacity: 0.85, depthWrite: false }));
aro.rotation.x = -Math.PI / 2; aro.visible = false; scene.add(aro);
function tocar(cx, cy) {
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(mundo.clic, false)[0];
  const hitMuro = ray.intersectObjects(mundo.muros, false)[0];
  if (hit && (!hitMuro || hit.distance <= hitMuro.distance + 0.05)) {
    const u = hit.object.userData, L = u.L;
    // en un local en renta, la ficha o la foto se ve en grande (con «Solicitar este espacio»); en una marca, en su página
    if (u.tipo === "producto") { const p = L.m.productos[u.cual[Math.floor(hit.faceIndex / 2)]];
      if (L.m.libre) { const ps = L.m.productos; return verImagen(ps.map((q) => ({ titulo: q.nombre, src: q.img, dibujar: (g, s) => dibujarProducto(g, q, L.m, 0, 0, s) })), ps.indexOf(p), L.m); }
      return enLocal(L, L.ante(u.lado), () => micrositio(L.m, "catalogo", { tipo: "producto", p })); }
    if (u.tipo === "galeria") {
      const k = Math.min(u.items.length - 1, (u.base || 0) + Math.floor(hit.uv.x * u.cols) + Math.floor((1 - hit.uv.y) * u.filas) * u.cols);
      if (L.m.libre) return verImagen(u.items.map((it) => ({ titulo: it.titulo, src: it.img, dibujar: (g, s) => dibujarCartel(g, it, L.m, 0, 0, s, s * 0.75), alto: 0.75 })), k, L.m);
      return enLocal(L, L.ante(u.lado), () => micrositio(L.m, "galeria", { tipo: "foto", k }));
    }
    if (u.tipo === "vertical") {   // pendones, tótems y verticales de las fachadas: el 9:16 de la marca (o el del atlas, si no subió uno)
      const { m, A, i } = u, D = A.D, k = A.k;
      return verImagen([{ titulo: m.nombre, src: m.vertical, recorte: { cv: A.cv, x: (i % D.c) * D.cw * k, y: Math.floor(i / D.c) * D.ch * k, w: D.cw * k, h: D.ch * k } }], 0, m);
    }
    if (u.tipo === "pantalla" && u.pt.yt && yt.abrirGrande()) { metricas.clic("pantalla", u.pt.L?.m?.id); return; }   // con su video de YouTube: en grande
    if (u.tipo === "pantalla") { const pt = u.pt; return pt.exterior ? tocarPantalla(pt) : enLocal(L, pt.lado ? L.ante(pt.lado) : L.antePantalla, () => tocarPantalla(pt)); }
    if (u.tipo === "agenda") return verAgenda();
    if (u.tipo === "evento") {
      metricas.clic("pantalla", "evento"); if (yt.abrirGrande()) return;
      // (14 dic 2026, César: "cuando le doy click al auditorio no se pone el video que está en el fondo") con un video programado,
      // en grande va ese video (el de la sala donde estás) y suena; si no, la pantalla del evento
      const sala = zona?.id === "escenario" ? "escenario" : "auditorio";
      return verGrande({ cv: u.cv, L: { m: null }, evento: true, sala, get vd() { return mundo.evento.vids[sala] || null; } });
    }   // como en los locales: la pantalla centrada en grande
  }
  // el suelo tiene desniveles (gradas, playa): se busca el punto en dos pasos
  sueloPlano.constant = -yo.g.position.y;
  if (ray.ray.intersectPlane(sueloPlano, punto)) { sueloPlano.constant = -mundo.altura(punto.x, punto.z); ray.ray.intersectPlane(sueloPlano, punto); }
  if (punto && Number.isFinite(punto.x) && punto.distanceTo(yo.g.position) < 120) {
    aro.position.set(punto.x, mundo.altura(punto.x, punto.z) + 0.04, punto.z); aro.visible = true;
    yo.irA({ x: punto.x, z: punto.z }, () => { aro.visible = false; });
  }
}
// si ya estás dentro del local, se abre; si no, caminas hasta ahí y se abre al llegar
function enLocal(L, lugar, fn) {
  if (zona?.L === L) return fn();
  aro.visible = false; yo.irA(lugar, fn);
}

// ---------- sonido: solo suena una pantalla a la vez ----------
// Suena la que tocaste (mientras sigas cerca) o, si no, la más cercana que tengas enfrente.
let audio = null, audioActivo = null, elegida = null;
const sonidosPt = new Map();
let busResto = null;
function activarAudio() {
  if (audio) { if (audio.state === "suspended") audio.resume(); return; }
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  if (audio) { busResto = audio.createGain(); busResto.connect(audio.destination); }
}
// todo lo que no es una pantalla (milagro, campanitas): con el video en grande se calla
const salidaResto = () => busResto || audio.destination;
const NOTAS = [196, 220, 247, 262, 294, 330, 175, 165, 185, 208];
function sonidoDe(pt) {
  if (!audio) return null;
  if (sonidosPt.has(pt)) return sonidosPt.get(pt);
  const g = audio.createGain(); g.gain.value = 0;
  const filtro = audio.createBiquadFilter(); filtro.type = "lowpass"; filtro.frequency.value = 900;
  const pulso = audio.createGain(); pulso.gain.value = 0.7;
  const oscs = [], lfo = audio.createOscillator(), lfoG = audio.createGain(); lfo.frequency.value = 0.5 + (pt.nota % 7) * 0.07; lfoG.gain.value = 0.3; lfo.connect(lfoG).connect(pulso.gain); lfo.start(); oscs.push(lfo);
  [1, 1.25, 1.5, 2].forEach((r, k) => { const o = audio.createOscillator(); o.type = k === 3 ? "triangle" : "sine"; o.frequency.value = NOTAS[pt.nota % NOTAS.length] * r; const og = audio.createGain(); og.gain.value = k === 3 ? 0.15 : 0.3; o.connect(og).connect(pulso); o.start(); oscs.push(o); });
  pulso.connect(filtro).connect(g).connect(audio.destination);
  const s = { g, oscs, apagado: 0 }; sonidosPt.set(pt, s); return s;
}
const posPt = new THREE.Vector3(), mira = new THREE.Vector3();
// Cada lugar suena solo para quien está en él (10 dic 2026, César): adentro, sus pantallas de adentro; en su portal (el frente
// del local, la escalera del gran pabellón), las de su fachada; las de patrocinadores, en su zona. En los caminos no suena nada.
// la página de la marca está abierta (11 dic 2026, César: ahí solo se oye lo que ves en la página)
const paginaAbierta = () => !$("#modal").hidden && !!$("#modal-caja .micro");
function puedeSonar(pt, p) {
  if (pt.L.silencio || !pt.mesh.parent) return Infinity;
  if (pt.L.evento) { if (zona?.id !== pt.L.evento) return Infinity; pt.mesh.getWorldPosition(posPt); return Math.hypot(posPt.x - p.x, posPt.z - p.z) * 0.2; }   // la sala completa: gana el evento
  if (pt.L.patrocinio) { if (zona?.id !== "patrocinios") return Infinity; }
  else {
    const L = zona?.L, mio = !!L && (L === pt.L || (!!L.gran && L.gran === pt.L));   // en un gran pabellón: cada piso aparte
    if (!mio) return Infinity;
    if (zona.parte === "terraza" ? !pt.terraza : zona.parte === "portal" ? !pt.exterior || pt.terraza : pt.exterior) return Infinity;   // en la terraza, solo su pantalla
  }
  pt.mesh.getWorldPosition(posPt);
  const d = Math.hypot(posPt.x - p.x, posPt.z - p.z);
  if (d > (pt.exterior ? 22 : 18)) return Infinity;
  camera.getWorldDirection(mira); const hacia = (mira.x * (posPt.x - p.x) + mira.z * (posPt.z - p.z)) / Math.max(0.01, d);
  return d * (1.7 - hacia);                                              // cerca y enfrente gana
}
function sonidos(dt) {
  const p = yo.g.position;
  if (elegida && puedeSonar(elegida, p) === Infinity) elegida = null;
  let mejor = elegida, puntos = Infinity;
  const pagina = paginaAbierta(), foco = vgPt || miPt || pagina;
  if (vgPt) mejor = vgMudo ? null : vgSonido();
  else if (miPt) mejor = miMudo ? null : miPt;
  else if (pagina) mejor = null;   // video seleccionado en la página de la marca: solo ese   // video en grande (11 dic 2026, César): solo ese, o nada
  else if (!mejor && !musica.aqui.dentro) for (const pt of [...mundo.pantallas, ...salasPt]) { const s = puedeSonar(pt, p); if (s < puntos) { puntos = s; mejor = pt; } }
  // un poco de "pegajosidad" para que no brinque entre dos pantallas parecidas
  if (audioActivo && mejor !== audioActivo && !elegida && !foco) { const s0 = puedeSonar(audioActivo, p); if (s0 < Infinity && s0 < puntos * 1.25) mejor = audioActivo; }
  if (mejor !== audioActivo) {
    if (audioActivo) audioActivo.sonando = false;
    audioActivo = mejor; if (mejor) mejor.sonando = true;
    barraLocal();
  }
  if (!audio) return;
  if (busResto) busResto.gain.setTargetAtTime(foco ? 0 : 1, audio.currentTime, 0.15);
  for (const [pt, s] of sonidosPt) {
    if (pt !== audioActivo) {
      s.g.gain.setTargetAtTime(0, audio.currentTime, 0.2);
      s.apagado += dt;
      if (s.apagado > 3) { s.oscs.forEach((o) => o.stop()); s.g.disconnect(); sonidosPt.delete(pt); }   // libera las que ya no suenan
    }
  }
  if (audioActivo && !audioActivo.conVideo) {   // con video real (panel) suena el video mismo (mundo.js)
    const s = sonidoDe(audioActivo); s.apagado = 0;
    audioActivo.mesh.getWorldPosition(posPt);
    const d = Math.hypot(posPt.x - p.x, posPt.z - p.z), vol = foco ? 0.06 : audioActivo.exterior ? 0.035 * Math.max(0, 1 - d / 22) : 0.06;
    s.g.gain.setTargetAtTime(vol, audio.currentTime, 0.25);
  }
}
function tocarPantalla(pt) {
  metricas.clic("pantalla", pt.L.m?.id);
  // la pantalla de una marca se abre en su página, en Videos, con ese video seleccionado (11 dic 2026, César)
  const m = pt.L?.m || pt.L?.gran?.m;
  if (m && MARCAS.includes(m)) return micrositio(m, "videos", { tipo: "video", pt });
  if (pt.L.silencio) alternarSilencio(pt.L, false);
  elegida = pt; verGrande(pt);
}
// Video en grande (10 dic 2026, César): al tocar una pantalla se abre con una animación desde donde está, suena, y al
// terminar el video (la barra de avance llega al final) o con la X se cierra y todo queda como antes.
const vg = document.createElement("div"); vg.id = "video-grande"; vg.hidden = true;
vg.innerHTML = '<div class="vg-marco"><canvas width="1280" height="720"></canvas><button class="vg-cerrar" aria-label="Cerrar video">×</button><button class="vg-mudo" aria-label="Silenciar video"></button></div>';
document.body.appendChild(vg);
const vgCanvas = vg.querySelector("canvas"), vgG = vgCanvas.getContext("2d");
let vgPt = null, vgFase = 0, vgAnim = 0, vgMudo = false;
const vgBtnMudo = vg.querySelector(".vg-mudo");
function pintarMudo() { vgBtnMudo.innerHTML = vgMudo ? ICONO_MUDO : ICONO_SONIDO; vgBtnMudo.setAttribute("aria-label", vgMudo ? "Activar sonido" : "Silenciar video"); vgBtnMudo.classList.toggle("off", vgMudo); }
vgBtnMudo.onclick = (e) => { e.stopPropagation(); vgMudo = !vgMudo; pintarMudo(); metricas.clic(vgMudo ? "video_grande_mudo" : "video_grande_sonido", vgPt?.L.m?.id); };
// el sonido del video en grande: el de su pantalla; el del evento, el de la sala donde estás
function vgSonido() { if (!vgPt?.evento) return vgPt; return salasPt.find((pt) => pt.L.evento === zona?.id) || salasPt[0] || null; }
// copia lo que muestra una pantalla del mundo: con video, el video mismo a la resolución del lienzo (14 dic 2026, César: se veía
// borroso; el lienzo de la pantalla es de 512 × 288), recortado al centro si no es 16:9; si no, su lienzo
function copiarPantalla(g, pt, w, h) {
  const vd = pt.vd;
  if (vd && vd.readyState >= 2 && vd.videoWidth) { const k = Math.max(w / vd.videoWidth, h / vd.videoHeight), sw = w / k, sh = h / k; g.drawImage(vd, (vd.videoWidth - sw) / 2, (vd.videoHeight - sh) / 2, sw, sh, 0, 0, w, h); }
  else g.drawImage(pt.cv, 0, 0, w, h);
}
// Imagen en grande (14 dic 2026, César: "las imágenes fijas si las presiono debería de poder verlas en grande y cerrarlas"):
// lista de { titulo, src (URL) | recorte (de un atlas) | dibujar(g, s) }, con flechas si son varias; × , Escape o tocar afuera cierra.
// Abajo: «Solicitar este espacio» en un local en renta o «Página de la marca».
const ig = document.createElement("div"); ig.id = "imagen-grande"; ig.hidden = true;
ig.innerHTML = '<div class="ig-marco"><img class="ig-img" alt=""><button class="ig-cerrar" aria-label="Cerrar imagen">×</button><button class="ig-flecha ant" aria-label="Anterior">‹</button><button class="ig-flecha sig" aria-label="Siguiente">›</button><div class="ig-pie"><b></b><button class="btn primario ig-ir"></button></div></div>';
document.body.appendChild(ig);
let igLista = [], igK = 0, igM = null;
function fuenteImagen(it) {
  if (it.src) return it.src;
  const c = document.createElement("canvas");
  if (it.recorte) { const r = it.recorte; c.width = r.w; c.height = r.h; c.getContext("2d").drawImage(r.cv, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h); }
  else { const s = 1024; c.width = s; c.height = Math.round(s * (it.alto || 1)); it.dibujar(c.getContext("2d"), s); }
  return c.toDataURL("image/jpeg", 0.9);
}
function pintarImagenGrande() {
  const it = igLista[igK]; $(".ig-img", ig).src = fuenteImagen(it); $(".ig-img", ig).alt = it.titulo || "";
  $(".ig-pie b", ig).textContent = it.titulo || ""; $$(".ig-flecha", ig).forEach((b) => (b.hidden = igLista.length < 2));
  const ir = $(".ig-ir", ig); ir.hidden = !igM; ir.textContent = igM?.libre ? "Solicitar este espacio" : "Página de la marca";
}
function verImagen(lista, k, m) {
  if (!lista.length) return;
  igLista = lista; igK = Math.max(0, k); igM = m || null; pintarImagenGrande(); metricas.clic("imagen_grande", m?.id);
  ig.hidden = false; ig.classList.remove("abre"); void ig.offsetWidth; ig.classList.add("abre");
}
function cerrarImagen() { ig.hidden = true; }
const pasarImagen = (d) => { igK = (igK + d + igLista.length) % igLista.length; pintarImagenGrande(); };
$(".ig-cerrar", ig).onclick = cerrarImagen;
$(".ig-flecha.ant", ig).onclick = () => pasarImagen(-1); $(".ig-flecha.sig", ig).onclick = () => pasarImagen(1);
$(".ig-ir", ig).onclick = () => { const m = igM; cerrarImagen(); if (m) micrositio(m); };   // con m.libre, micrositio abre la solicitud
ig.onclick = (e) => { if (e.target === ig) cerrarImagen(); };
addEventListener("keydown", (e) => { if (ig.hidden) return; if (e.key === "Escape") cerrarImagen(); else if (e.key === "ArrowLeft") pasarImagen(-1); else if (e.key === "ArrowRight") pasarImagen(1); });
function verGrande(pt) {
  if (vgPt) vgPt.grande = false;
  vgPt = pt; pt.grande = true; vgFase = pt.fase ?? 0; vgMudo = false; pintarMudo(); metricas.clic("video_grande", pt.L.m?.id);
  vg.hidden = false; vg.classList.remove("cierra"); void vg.offsetWidth; vg.classList.add("abre");
  cancelAnimationFrame(vgAnim); vgAnim = requestAnimationFrame(cuadroGrande);
}
function cuadroGrande() {
  if (!vgPt) return;
  copiarPantalla(vgG, vgPt, 1280, 720);
  const f = vgPt.fase ?? 0;
  if (f + 0.5 < vgFase) { metricas.clic("video_completo", vgPt.L.m?.id); return cerrarGrande(); }   // la barra volvió a empezar: terminó el video
  vgFase = f; vgAnim = requestAnimationFrame(cuadroGrande);
}
function cerrarGrande() {
  if (!vgPt) return;
  vgPt.grande = false; vgPt = null; cancelAnimationFrame(vgAnim);
  vg.classList.remove("abre"); vg.classList.add("cierra"); setTimeout(() => { if (!vgPt) vg.hidden = true; }, 380);
}
vg.querySelector(".vg-cerrar").onclick = (e) => { e.stopPropagation(); cerrarGrande(); };
vg.onclick = (e) => { if (e.target === vg) cerrarGrande(); };
addEventListener("keydown", (e) => { if (e.key === "Escape" && vgPt) cerrarGrande(); });
function alternarSilencio(L, avisar = true) {
  L.silencio = !L.silencio; silencio[L.m.id] = L.silencio; localStorage.setItem(K.silencio, JSON.stringify(silencio));
  if (L.silencio && elegida?.L === L) elegida = null;
  barraLocal(); if (avisar) aviso(L.silencio ? `${L.m.nombre} en silencio` : `${L.m.nombre} con sonido`);
}

// ---------- interfaz ----------
let zona = null;
const saludados = new Set();
function cambiarZona(z) {
  if (zona && z.id === zona.id && z.L === zona.L && z.parte === zona.parte) return;
  zona = z; $("#zona").textContent = z.nombre; barraLocal(); pintarSala();
  // métricas: el local cuenta con su portal; cada piso de un gran pabellón es un lugar aparte
  const Lz = z.L, M = Lz?.gran ? Lz.gran.m : Lz?.m;
  metricas.entrar(Lz ? (Lz.gran ? `gran:${M.id}:${Lz.piso}` : `local:${M.id}`) : `zona:${z.id}`, { nombre: z.nombre, marca: M?.id || null });
  // la tarjeta (11 dic 2026, César: "es lo más importante que quiere un local"): con el permiso, entrar a la tienda ya se la manda, sin avisar
  if (Lz && M && z.parte !== "portal" && tarjeta()?.permiso) mandarTarjeta(M);
}
const ICONO_SONIDO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="onda" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>`;
const ICONO_MUDO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="onda" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>`;
function barraLocal() {
  const L = zona?.L, b = $("#local-barra");
  b.hidden = !L; document.body.classList.toggle("en-local", !!L);
  if (!L) return;
  b.style.setProperty("--c", L.m.color);
  // sin emojis ni tipo de local (11 dic 2026, César): medallón con el logo, nombre y giro
  $("#lb-medallon").outerHTML = medallon(L.m).replace("<span class=\"medallon ", "<span id=\"lb-medallon\" class=\"medallon ");
  $("#lb-nombre").textContent = L.m.nombre;
  $("#lb-2d").textContent = L.m.libre ? "Solicitar este espacio" : "Página de la marca";
  $("#lb-giro").textContent = L.m.giro + (L.gran ? ` · ${mundo.GRAN.nombres[L.piso]}` : "");
  const suena = audioActivo?.L === L;
  $("#lb-sonido").innerHTML = L.silencio ? ICONO_MUDO : ICONO_SONIDO;
  $("#lb-sonido").classList.toggle("activo", suena && !L.silencio);
  $("#lb-sonido").setAttribute("aria-label", L.silencio ? "Activar el sonido del local" : "Silenciar el local");
}
$("#lb-sonido").onclick = () => zona?.L && alternarSilencio(zona.L);
// Auditorio y escenario chico (10 dic 2026, César): el video del evento suena solo dentro de la sala; dos botones silencian
// el video y a las personas del área (las voces de los visitantes, cuando haya chat de voz). Se recuerda en wcb-sala.
const sala = leer("wcb-sala", { video: false, personas: false });
const salasPt = Object.entries(mundo.evento.pantallas || {}).map(([id, mesh], k) => ({ L: { evento: id, get silencio() { return sala.video; }, m: { id: `evento-${id}`, nombre: id } }, mesh, nota: 40 + k * 3, nombre: "Video del evento" }));
const salaBarra = document.createElement("div"); salaBarra.id = "sala-barra"; salaBarra.className = "sala-barra"; salaBarra.hidden = true;
salaBarra.innerHTML = '<button data-s="video"></button><button data-s="personas"></button>'; document.body.appendChild(salaBarra);
function pintarSala() {
  const enSala = zona?.id === "auditorio" || zona?.id === "escenario"; salaBarra.hidden = !enSala; chatIsla?.sala(enSala);
  const [bv, bp] = salaBarra.querySelectorAll("button");
  bv.textContent = sala.video ? "Activar video" : "Silenciar video"; bv.classList.toggle("off", sala.video);
  bp.textContent = sala.personas ? "Escuchar personas" : "Silenciar personas"; bp.classList.toggle("off", sala.personas);
}
salaBarra.onclick = (e) => { const b = e.target.closest("[data-s]"); if (!b) return; sala[b.dataset.s] = !sala[b.dataset.s]; localStorage.setItem("wcb-sala", JSON.stringify(sala)); metricas.clic(`silenciar_${b.dataset.s}`); activarAudio(); pintarSala(); };
// Conferencias en vivo (14 dic 2026, César: "hago un meet que se conecta al canal de youtube y ese link lo pongo en el auditorio"):
// el evento del Auditorio o del Escenario que está en curso y trae enlace de YouTube o Facebook (panel → Agenda) se ve en las
// dos pantallas (js/youtube.js). Se revisa cada 15 s; suena solo dentro de la sala, como el video del evento.
const yt = crearYoutube({ camara: camera });
let tYt = 0, confSala = null, ytPt = null;
// (14 dic 2026, César: "si es música, todos cuando lleguen a la terraza o a la pantalla que pongan bailarán en automático") lo que pasa
// ahora en la pantalla que te toca está marcado «Es música» en la programación: bailas solo (conducta) y se calla la mezcla del DJ
let musicaPant = false;
const ytLocal = new Map();   // marca → su evento «en su local» con enlace, en curso (14 dic 2026, César: cada marca pone videos por enlace)
// lo programado (js/programa.js) con enlace: el iframe empieza donde va el video (start) para que todos vean lo mismo; se calcula
// al ponerlo y no cambia mientras sigas ahí (si cambiara, el iframe se recargaría)
let ytProg = null;
// los comerciales de las salas: los que subió el Summit o, si no hay, un video de cada patrocinador (Vórtice VR, las marcas con local
// de 2 o 3 pisos y el anuncio de los espacios disponibles), como en las pantallas de patrocinadores
let comPatro = null;
function comercialesSala() {
  if (COMERCIALES_SUMMIT.length) return COMERCIALES_SUMMIT;
  return (comPatro ||= (() => {
    const propias = MARCAS.filter((m) => m.propio), reales = MARCAS.filter((m) => !m.libre && !m.propio && (m.gran || m.pro));
    const renta = ["gran", "terraza", "basico"].map((t) => MARCAS.find((m) => m.libre?.tipo === t)).filter(Boolean);
    const out = [], vistos = new Set();
    for (const m of [...propias, ...reales, ...renta]) for (const u of (m.videos || []).slice(0, m.propio ? 2 : 1))
      if (typeof u === "string" && u && !/youtu|facebook|fb\.watch/.test(u) && !vistos.has(u)) { vistos.add(u); out.push({ fuente: u, titulo: m.nombre }); }
    return out;
  })());
}
function infoPrograma(pg) {
  if (!pg || pg.subido) return null;
  const k = pg.e.fuente + "|" + pg.inicio; if (ytProg?.k === k) return ytProg.info;
  const i = incrustable(pg.e.fuente); if (!i) return null;
  const seg = Math.floor((Date.now() - pg.inicio) / 1000), enVivo = /\/live\//.test(pg.e.fuente);
  const info = { ...i, titulo: pg.e.titulo, inicio: pg.inicio, src: i.tipo === "youtube" && !enVivo && seg > 5 ? `${i.src}&start=${seg}` : i.src };
  ytProg = { k, info }; return info;
}
function conferenciaYT(dt) {
  if ((tYt -= dt) <= 0) {
    tYt = 15;
    const ahora = Date.now(), lista = agendaSummit(MARCAS, EVENTOS).filter((e) => e.video && e.t <= ahora && ahora < e.t + e.dura);
    const e = lista.find((e) => e.transmite), info = e && incrustable(e.video);
    confSala = info ? { ...info, titulo: e.titulo, sub: e.marca ? `Presenta ${e.marca.nombre}` : "Wellness Business Summit" } : null;
    ytLocal.clear();
    for (const x of lista) if (!x.transmite && x.marca && /^Local de /.test(x.lugar) && !ytLocal.has(x.marca.id)) { const i = incrustable(x.video); if (i) ytLocal.set(x.marca.id, { ...i, titulo: x.titulo }); }
  }
  // la programación del Auditorio y el Escenario: lo de la agenda con enlace le gana; si no, lo programado en cada sala
  for (const pt of salasPt) {
    // sin nada programado, los comerciales en ronda (rondaAnuncios); sin comerciales, el sello del Summit (pintarEvento)
    const sid = pt.L.evento, pg = confSala ? null : programaAhora(PROGRAMA_SUMMIT, tocaSala(sid), Date.now(), { anuncios: comercialesSala() }) || rondaAnuncios(comercialesSala());
    const subido = !!pg?.subido;
    mundo.evento.programa[sid] = subido ? { url: pg.e.fuente, inicio: pg.inicio, sonar: vgPt ? vgPt.sala === sid && !vgMudo : audioActivo === pt && !sala.video && !miPt && !paginaAbierta() } : null;
    pt.conVideo = !!(confSala || pg);   // sin el sonido de prueba del evento: suena el video
  }
  const idZ = zona?.id === "auditorio" || zona?.id === "escenario" ? zona.id : null;
  const pgS = idZ && !confSala ? programaAhora(PROGRAMA_SUMMIT, tocaSala(idZ), Date.now(), { anuncios: comercialesSala() }) || rondaAnuncios(comercialesSala()) : null;
  const salaInfo = confSala || infoPrograma(pgS && !pgS.subido ? pgS : null);
  musicaPant = !confSala && !!pgS?.e?.musica;
  mundo.evento.vivo = confSala ? { titulo: confSala.titulo, sub: confSala.sub, enVivo: true } : pgS && !pgS.subido && pgS.e.titulo ? { titulo: pgS.e.titulo, sub: "Wellness Business Summit" } : null;
  const libre = $("#modal").hidden && !mirador;
  let mesh = null, info = null, pt = null;
  if (idZ && salaInfo) { info = salaInfo; mesh = libre ? mundo.evento.pantallas[idZ] : null; }
  else if (zona?.L?.m) {
    // en el local de una marca: la pantalla que te toca según dónde estás (adentro la principal, en el portal la de la fachada, en
    // la terraza la suya); su evento de la agenda con enlace o, si no, lo programado con enlace en esa pantalla
    const ok = (p) => p.mesh.geometry.parameters?.width && (zona.parte === "terraza" ? p.terraza : zona.parte === "portal" ? p.exterior && !p.terraza : !p.exterior);
    const c = zona.L.pantallas.filter(ok), cand = c.find((p) => p.variante === 0) || c[0] || null, m = zona.L.m;
    const pgL = cand && m.programa ? programaAhora(m.programa, tocaLocal(rolPantalla(cand))) : null;
    // (14 dic 2026, César: "se quedó uno que había puesto antes... puse pantalla de terraza y se replica en todas") lo programado en esa
    // pantalla le gana al evento de la agenda con enlace; el evento sale en las pantallas del local que no tienen nada programado
    info = (pgL && infoPrograma(pgL)) || (pgL?.subido ? null : ytLocal.get(m.id) || null);
    musicaPant = !!pgL?.e?.musica;
    if (info && cand) { pt = cand; if (libre) mesh = cand.mesh; }
  }
  if (!info) ytProg = null;   // al salir se olvida: al volver empieza otra vez donde va
  if (ytPt !== pt) { if (ytPt) ytPt.yt = false; ytPt = pt; if (pt) pt.yt = true; }
  yt.poner(info);
  const sonar = yt.grande || (!!mesh && !vgPt && !miPt && !paginaAbierta() && (idZ ? !sala.video : audioActivo === pt));
  yt.cuadro(mesh?.visible ? mesh : null, { sonar, vr: renderer.xr.isPresenting });
}
window.silencioPersonas = () => sala.personas || !!vgPt || !!miPt || paginaAbierta();   // con un video en grande no se oye a nadie
$("#lb-2d").onclick = () => zona?.L && micrositio(zona.L.m);

function sonarMilagro() {
  if (!audio) return;
  const ahora = audio.currentTime, g = audio.createGain(); g.connect(salidaResto());
  g.gain.setValueAtTime(0, ahora); g.gain.linearRampToValueAtTime(0.09, ahora + 5); g.gain.setValueAtTime(0.09, ahora + 50); g.gain.linearRampToValueAtTime(0, ahora + 60);
  [261.6, 329.6, 392, 493.9, 784, 1046.5].forEach((f, k) => {
    const o = audio.createOscillator(), go = audio.createGain(), lfo = audio.createOscillator(), gl = audio.createGain();
    o.type = k > 3 ? "sine" : "triangle"; o.frequency.value = f; go.gain.value = k > 3 ? 0.35 : 0.6;
    lfo.frequency.value = 0.15 + k * 0.07; gl.gain.value = 0.25; lfo.connect(gl); gl.connect(go.gain);
    o.connect(go); go.connect(g); o.start(ahora); lfo.start(ahora); o.stop(ahora + 61); lfo.stop(ahora + 61);
  });
}
// el despegue del recorrido aéreo: un destello dorado en la pantalla y un arpegio de campanitas que sube
// ---------- pasos (10 dic 2026, César: que se escuchen apenas, como identidad de que estás ahí) ----------
// Un roce corto de ruido filtrado por cada paso, muy bajito, con un tono distinto según el piso: laja o caliza (locales, isla del
// árbol, paseo), madera (terrazas, mirador, muelle, puentes: cuando vas arriba del suelo), arena (la playa) y pasto o sascab.
// Al correr los pasos van más seguido y un poquito más fuertes. Cada paso varía tantito para que no suene a máquina.
let ruidoPasos = null, fasePaso = 0, ladoPaso = 0;
function pisoBajoYo() {
  const p = yo.g.position, suelo = mundo.altura(p.x, p.z);
  if (zona?.L) return "piedra";
  if (p.y > 0.3 || p.z > 127) return "madera";                       // terrazas, rampa, puentes, muelle
  if (p.z > 106 && Math.abs(p.x) < 90) return "arena";
  const r = Math.hypot(p.x, p.z); if (r < 60 || suelo < -1) return "piedra";   // isla del árbol, paseo, auditorio
  return "pasto";
}
const SONIDO_PISO = {
  piedra: { tipo: "bandpass", f: 1700, q: 0.9, dur: 0.07, vol: 0.022 },
  madera: { tipo: "bandpass", f: 520, q: 1.6, dur: 0.1, vol: 0.03 },
  arena: { tipo: "highpass", f: 1400, q: 0.4, dur: 0.14, vol: 0.016 },
  pasto: { tipo: "bandpass", f: 2600, q: 0.5, dur: 0.09, vol: 0.012 },
};
function sonarPaso(corre) {
  if (!audio || audio.state !== "running") return;
  if (!ruidoPasos) { const n = Math.floor(audio.sampleRate * 0.25), b = audio.createBuffer(1, n, audio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; ruidoPasos = b; }
  const S = SONIDO_PISO[pisoBajoYo()], t0 = audio.currentTime + 0.005, var1 = 0.85 + Math.random() * 0.3;
  const src = audio.createBufferSource(); src.buffer = ruidoPasos; src.playbackRate.value = var1;
  const fl = audio.createBiquadFilter(); fl.type = S.tipo; fl.frequency.value = S.f * (ladoPaso ? 1.08 : 0.94) * var1; fl.Q.value = S.q;
  const g = audio.createGain(), vol = S.vol * (corre ? 1.35 : 1) * (0.8 + Math.random() * 0.35), dur = S.dur * (corre ? 0.8 : 1);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(fl).connect(g).connect(salidaResto()); src.start(t0, Math.random() * 0.1); src.stop(t0 + dur + 0.02);
  ladoPaso ^= 1;
}
function pasos(dt) {
  if (!yo.andando || yo.llevado || yo.vuelo || elevando || mirador || sentado()) { fasePaso = 0.6; return; }
  fasePaso += dt * (yo.corre ? 2.9 : 1.85);   // pasos por segundo
  if (fasePaso >= 1) { fasePaso -= 1; sonarPaso(yo.corre); }
}
function magiaRecorrido() {
  const f = $("#destello"); f.classList.remove("on", "dorado"); void f.offsetWidth; f.classList.add("on", "dorado");
  if (!audio) return;
  const ahora = audio.currentTime;
  [784, 988, 1175, 1568, 1976, 2349].forEach((fr, k) => {
    const o = audio.createOscillator(), g = audio.createGain(), t0 = ahora + k * 0.09;
    o.type = "sine"; o.frequency.value = fr; o.connect(g); g.connect(salidaResto());
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.05, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
    o.start(t0); o.stop(t0 + 1.7);
  });
}
// Frases de apoyo al lanzarte de una saliente (10 dic 2026, César: en vez del aviso «¡Las palomas te atrapan!»): una distinta cada vez
const FRASES_APOYO = ["Suéltate: siempre hay algo que te sostiene", "Soltar también es avanzar", "Respira. El aire también te sostiene",
  "Déjate cuidar", "Lo que te sostiene no siempre se ve", "Cada salto empieza con un respiro", "Confía: nunca caes sin apoyo",
  "Apoyarte en otros también es fuerza", "Aquí te sostenemos", "Vuela ligero: deja atrás lo que pesa", "Tu calma es tu mejor red", "Quien confía, vuela"];
function fraseApoyo() {
  const i = (leer("wcb-frase", -1) + 1) % FRASES_APOYO.length; localStorage.setItem("wcb-frase", JSON.stringify(i));
  const el = document.createElement("div"); el.className = "frase-apoyo"; el.innerHTML = `<i></i><span>${FRASES_APOYO[i]}</span><i></i>`;
  document.body.appendChild(el); setTimeout(() => el.remove(), 4600);
}
function aviso(t, ms = 2400) {
  t = String(t).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim(); if (!t) return;
  const el = document.createElement("div"); el.className = "aviso"; el.textContent = t;
  $("#avisos").appendChild(el); setTimeout(() => el.remove(), ms);
}
function modal(html, clase = "") {
  miPt = null;
  const m = $("#modal"); m.hidden = false; m.className = `modal ${clase}`;
  $("#modal-caja").innerHTML = `<button class="cerrar" aria-label="Cerrar">✕</button>${html}`;
  $(".cerrar", m).onclick = cerrarModal;
  return $("#modal-caja");
}
var trasCerrar = null;   // algo que espera a que se cierre la ventana (la bienvenida después de la página de una marca)
function cerrarModal() { soltarVideos(); miPt = null; $("#modal").hidden = true; $("#modal-caja").innerHTML = ""; if (trasCerrar) { const f = trasCerrar; trasCerrar = null; f(); } }
$("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") cerrarModal(); });

// ---------- expresiones: bailes y gestos (moverte las termina) ----------
// Bailar (10 dic 2026, César): un solo botón que combina varios bailes; cada ~9 s cambia al siguiente mientras sigas bailando
const MIS_BAILES = ["Baile6", "Baile1", "Baile9", "Baile5"];
let baileSig = 0, tBaile = 0;
function bailar(clip) {
  if (!yo.anim) { aviso("Tu personaje todavía está llegando…"); return; }
  clearTimeout(tBaile);
  if (clip === "bailar") {
    const c = MIS_BAILES[baileSig++ % MIS_BAILES.length]; aro.visible = false; yo.expresar(c);
    tBaile = setTimeout(() => { if (yo.expresion === c) bailar("bailar"); }, 9000);
    return;
  }
  aro.visible = false; yo.expresar(clip);
}
// el botón lleva la foto de tu personaje en un aro de oro
function fotoBoton() { const id = yo.personaje?.id || leer(K.personaje, null) || PERSONAJES[0].id; $("#expresar img").src = `modelos/personajes/fotos/${id}.jpg`; }
const panelGestos = $("#gestos");
// 13 dic 2026 (César): ya no se eligen gestos; tu personaje baila solo en las pistas con DJ y saluda solo a quien se le acerca
panelGestos.innerHTML = `
  <div class="g-cuenta"><button class="g-personaje" data-personaje>Cambiar personaje</button><button class="g-personaje" data-datos>Mis datos</button></div>
  <button class="g-salir" data-salir>Salir del Summit</button>`;
$("#expresar").onclick = () => { panelGestos.hidden = !panelGestos.hidden; activarAudio(); };
panelGestos.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  panelGestos.hidden = true;
  if (b.dataset.personaje !== undefined) elegirPersonaje(false);
  else if (b.dataset.datos !== undefined) misDatos();
  else if (b.dataset.salir !== undefined) salirIsla();
  else bailar(b.dataset.clip);
});
canvas.addEventListener("pointerdown", () => { panelGestos.hidden = true; });
fotoBoton();
// Los 4 botones (chat, buzón, ir a y tu personaje) son puntos blancos (13 dic 2026, César: "son muy grandes y distraen"). Al tocar
// uno crecen todos y se quedan 30 s; si estás usando algo (una ventana, el chat, tu menú) siguen grandes hasta que lo cierres.
const HUD = "#voz-btn, #chat-btn, #buzon, #ir, #expresar";
let hudHasta = 0;
const hudEnUso = () => !$("#modal").hidden || !panelGestos.hidden || $(".chat-panel")?.hidden === false || $(".voz-panel")?.hidden === false;
function hudAbrir() { hudHasta = performance.now() + 30000; document.body.classList.remove("hud-mini"); }
document.addEventListener("click", (e) => {
  if (!e.target.closest?.(HUD)) return;
  if (document.body.classList.contains("hud-mini")) { e.stopImmediatePropagation(); e.preventDefault(); activarAudio(); }   // el primer toque solo los agranda
  hudAbrir();
}, true);
// En compu (13 dic 2026, César): con el cursor encima se abren solos; mientras sigue encima no se cierran y al salir se cierran a los 10 s.
let hudEncima = false;
document.addEventListener("pointerover", (e) => {
  if (e.pointerType !== "mouse" || !e.target.closest?.(HUD)) return;
  hudEncima = true; hudAbrir();
});
document.addEventListener("pointerout", (e) => {
  if (e.pointerType !== "mouse" || !e.target.closest?.(HUD) || e.relatedTarget?.closest?.(HUD)) return;
  hudEncima = false; hudHasta = Math.min(hudHasta, performance.now() + 10000);
});
setInterval(() => { if (hudEnUso() || hudEncima) hudHasta = performance.now() + 30000; else if (performance.now() > hudHasta) document.body.classList.add("hud-mini"); }, 1000);
document.body.classList.add("hud-mini");
// El logo (13 dic 2026, César: "muy estorboso"): solo el sello; el nombre sale 5 s como comercial, con destellos, al tocarlo y de vez en cuando
const logoEl = $("#logo");
function anuncioLogo(ms = 5000) { logoEl.classList.remove("abierto"); void logoEl.offsetWidth; logoEl.classList.add("abierto"); clearTimeout(anuncioLogo.t); anuncioLogo.t = setTimeout(() => logoEl.classList.remove("abierto"), ms); }
logoEl.onclick = () => { anuncioLogo(); metricas.clic("logo"); };
setTimeout(() => anuncioLogo(6000), 9000);
setInterval(() => { if (!document.hidden) anuncioLogo(); }, 180000);
// lo que pidió en la bienvenida: ir a la puerta de su local o escribir a los organizadores para pedir un espacio
var trasPersonaje = null;
function despuesRecepcion(r) {
  if (r?.ir) { const m = MARCAS.find((x) => x.id === r.ir), d = m && puertaDe(m); if (d) transportar(d); }
  else if (r?.pedir) buzon.escribirA("summit");
  else if (r?.aurora === "exponer") llevarConAurora();
}
function elegirPersonaje(primera) {
  const caja = modal(`<h2>${primera ? "¿Con quién recorres el Summit?" : "Cambiar personaje"}</h2>
    <p class="suave">Elige tu personaje. Lo puedes cambiar cuando quieras en el botón de tu personaje, abajo a la derecha.</p>
    <div class="personajes">${PERSONAJES.map((p) => `<button data-id="${p.id}" class="${p.id === yo.personaje?.id ? "activo" : ""}"><img src="modelos/personajes/fotos/${p.id}.jpg" alt=""><b>${p.nombre}</b></button>`).join("")}</div>`);
  caja.querySelectorAll("[data-id]").forEach((b) => (b.onclick = () => {
    localStorage.setItem(K.personaje, JSON.stringify(b.dataset.id));
    cerrarModal(); yo.vestir(b.dataset.id).then(() => { yo.expresar("Saludar"); fotoBoton(); });
    if (primera && trasPersonaje) { const f = trasPersonaje; trasPersonaje = null; setTimeout(f, 1200); }   // registro: tu tarjeta, una sola vez $("#expresar img").src = `modelos/personajes/fotos/${b.dataset.id}.jpg`;
  }));
}


const imgs = new Map();
function imagen(m, p, s = 320) {
  if (p.img) return p.img;   // la foto que subió la marca
  const k = `${p.id}@${s}`;
  if (!imgs.has(k)) { const c = document.createElement("canvas"); c.width = c.height = s; dibujarProducto(c.getContext("2d"), p, m, 0, 0, s); imgs.set(k, c.toDataURL("image/png")); }
  return imgs.get(k);
}

// Ficha del producto en pantalla completa
function verProducto(m, p) {
  metricas.clic("producto", m.id, p.pid || p.id);
  const caja = modal(`
    <div class="ficha" style="--c:${m.color}">
      <img class="ficha-img" src="${imagen(m, p, 640)}" alt="${esc(p.nombre)}">
      <div class="ficha-txt">
        <span class="chip">${esc(m.nombre)}</span>
        <h2>${esc(p.nombre)}</h2>
        <p class="precio">${esc(p.precio)}</p>
        <p>${esc(p.desc)}</p>
        <div class="acciones">
          <button class="btn" id="f-info">Contacto</button>
          <button class="btn sec" id="f-cat">Ver todo el catálogo · ${m.productos.length}</button>
        </div>
      </div>
    </div>`, "completo");
  $("#f-info", caja).onclick = () => contacto(m, p);
  $("#f-cat", caja).onclick = () => catalogo(m);
}

// Imagen de la galería en grande (con flechas para pasar)
function verCartel(L, k) {
  metricas.clic("galeria", L.m.id);
  const m = L.m, items = m.galeria, it = items[k];
  const c = document.createElement("canvas"); c.width = 1200; c.height = 800;
  const g = c.getContext("2d"); g.fillStyle = "#fffaf3"; g.fillRect(0, 0, 1200, 800);   // sin fondo, el JPG sale con orilla negra
  dibujarCartel(g, it, m, 0, 0, 1200, 800);
  const caja = modal(`
    <div class="cartel" style="--c:${m.color}">
      <img src="${c.toDataURL("image/jpeg", 0.85)}" alt="${esc(it.titulo)}">
      <div class="cartel-pie">
        <button class="redondo" id="g-ant" aria-label="Anterior">‹</button>
        <div><b>${esc(it.titulo)}</b><small>${esc(m.nombre)} · ${k + 1} de ${items.length}</small></div>
        <button class="redondo" id="g-sig" aria-label="Siguiente">›</button>
      </div>
      <div class="acciones"><button class="btn" id="g-info">Contacto</button><button class="btn sec" id="g-cat">Ver catálogo</button></div>
    </div>`, "completo");
  $("#g-ant", caja).onclick = () => verCartel(L, (k + items.length - 1) % items.length);
  $("#g-sig", caja).onclick = () => verCartel(L, (k + 1) % items.length);
  $("#g-info", caja).onclick = () => contacto(m);
  $("#g-cat", caja).onclick = () => catalogo(m);
}

// Catálogo completo de la marca, con buscador
// categorías del catálogo (las pone la marca): chips arriba, se combinan con el buscador
function categorias(m) { const c = []; m.productos.forEach((p) => p.cat && !c.includes(p.cat) && c.push(p.cat)); return c; }
function chipsCat(m) {
  const cs = categorias(m); if (cs.length < 2) return "";
  return `<nav class="cat-chips" aria-label="Categorías"><button data-cat="" class="activo">Todo <small>${m.productos.length}</small></button>${cs.map((c) => `<button data-cat="${esc(c)}">${esc(c)} <small>${m.productos.filter((p) => p.cat === c).length}</small></button>`).join("")}</nav>`;
}
// filtra por categoría y texto; pinta(lista) dibuja la rejilla
function filtroCatalogo(caja, m, buscar, pinta) {
  let cat = "";
  const aplicar = () => { const t = (buscar?.value || "").trim().toLowerCase(); pinta(m.productos.filter((p) => (!cat || p.cat === cat) && (!t || p.nombre.toLowerCase().includes(t))), buscar?.value || ""); };
  $$(".cat-chips button", caja).forEach((b) => (b.onclick = () => { cat = b.dataset.cat; $$(".cat-chips button", caja).forEach((x) => x.classList.toggle("activo", x === b)); metricas.clic("catalogo_categoria", m.id); aplicar(); }));
  if (buscar) buscar.oninput = aplicar;
  aplicar();
}
function catalogo(m) {
  metricas.clic("catalogo", m.id);
  const caja = modal(`
    <div class="cat" style="--c:${m.color}">
      <div class="cat-cab"><h2>${esc(m.nombre)}</h2><p>${esc(m.giro)} · ${m.productos.length} productos</p>
        <input id="c-buscar" type="search" placeholder="Busca en el catálogo" aria-label="Buscar en el catálogo">${chipsCat(m)}</div>
      <div class="cat-grid" id="c-grid"></div>
    </div>`, "completo");
  const pintar = (lista, q = "") => {
    $("#c-grid", caja).innerHTML = lista.length ? lista.map((p) => `<button class="cat-item" data-p="${p.id}"><img src="${imagen(m, p, 240)}" alt="" loading="lazy"><b>${esc(p.nombre)}</b><small>${esc(p.precio)}</small></button>`).join("") : `<p class="vacio">No hay productos con “${esc(q)}”.</p>`;
    $$("[data-p]", caja).forEach((b) => (b.onclick = () => verProducto(m, m.productos.find((p) => p.id === b.dataset.p))));
  };
  filtroCatalogo(caja, m, $("#c-buscar", caja), pintar);
}

// ---------- contacto con tu tarjeta (11 dic 2026, César: "eso debo de ponerlo solo una vez cuando haga mi registro... y si lo tengo
// desactivado aquí lo puedo activar") ----------
// Tu tarjeta (nombre y correo o WhatsApp) y el permiso se llenan UNA vez, en el registro (después de elegir personaje). Con el permiso,
// cada marca cuyo local visites (o cuyo contacto abras) recibe tu tarjeta sola; en Contacto solo ves los datos de la marca, sus botones para escribirle y un
// interruptor para activar o quitar el permiso. Sin tarjeta, Contacto ofrece llenarla (la misma ventana del registro).
const tarjeta = () => leer("wcb-tarjeta", null);
function mandarTarjeta(m, p = null) {
  const t = tarjeta(); if (!t) return false;
  const lista = leer(K.contactos, []);
  if (sesion()) api("wellness/contacto", { marca: m.id, producto: p?.pid || p?.id || null, origen: p ? "producto" : "local" }).catch(() => {});   // le llega a la marca (panel)
  if (!lista.some((c) => c.marca === m.id)) { lista.push({ marca: m.id, producto: p?.id || null, nombre: t.nombre, correo: t.correo, whatsapp: t.whatsapp, permiso: t.fecha, fecha: new Date().toISOString() }); localStorage.setItem(K.contactos, JSON.stringify(lista)); metricas.clic("tarjeta_enviada", m.id); }
  return true;
}
// los datos de la marca y sus botones para escribirle directo (en el demo los contactos son de ejemplo: avisan en vez de abrir)
function htmlContacto(m) {
  const c = m.contacto;
  return `<div class="tarjeta-marca">
      <div><small>Correo</small><b>${esc(c.correo)}</b></div><div><small>WhatsApp</small><b>${esc(c.whatsapp)}</b></div>
      <div><small>Sitio</small><b>${esc(c.web)}</b></div><div><small>Instagram</small><b>${esc(c.instagram)}</b></div></div>
    <button class="btn k-buzon" data-buzon="${m.id}">Escribir a la marca aquí</button>
    <div class="k-acciones"><button class="btn sec" data-canal="whatsapp" data-txt="su WhatsApp">Escribir por WhatsApp</button><button class="btn sec" data-canal="correo" data-txt="un correo">Enviar correo</button><button class="btn sec" data-canal="instagram" data-txt="su Instagram">Instagram</button><button class="btn sec" data-canal="web" data-txt="su sitio">Sitio web</button></div>
    <div id="k-zona"></div>`;
}
function enlazarCanales(caja, m) {
  $$("[data-buzon]", caja).forEach((b) => (b.onclick = () => buzon.escribirA(b.dataset.buzon)));
  $$("[data-canal]", caja).forEach((b) => (b.onclick = () => { metricas.clic(`contacto_${b.dataset.canal}`, m.id); aviso(`Demo: en la versión real se abre ${b.dataset.txt} (${m.nombre})`); }));
}
// lo de abajo de los datos de la marca: si ya tiene tu tarjeta y el interruptor del permiso
function pintarTarjeta(caja, m, p = null, volver = () => contacto(m, p)) {
  const z = $("#k-zona", caja), t = tarjeta();
  enlazarCanales(caja, m);
  if (!t) {
    z.innerHTML = `<div class="k-enviada"><b>Deja que ${esc(m.nombre)} te contacte</b><span>Llena tu tarjeta una sola vez y las marcas que visites te podrán escribir.</span><div class="acciones"><button class="btn" id="k-llenar">Llenar mi tarjeta</button></div></div>`;
    $("#k-llenar", z).onclick = () => registroTarjeta(volver);
    return;
  }
  if (t.permiso) mandarTarjeta(m, p);   // sin avisar ni interruptor (13 dic 2026, César: va en los términos)
  z.innerHTML = "";
}
// registro de tu tarjeta: una sola vez (después de elegir personaje), o desde Contacto si no la llenaste
function registroTarjeta(alTerminar = null) {
  const t = tarjeta();
  const caja = modal(`<div class="contacto registro">
      <h2>Tu tarjeta</h2>
      <p class="suave">Es lo que reciben las marcas que te interesen para contactarte después de tu visita.</p>
      <form id="k-form" class="bv-form tj" novalidate>${camposTarjeta(t, null)}
        <p class="error" id="k-error" role="alert"></p>
        <div class="acciones"><button class="btn" type="submit">Guardar mi tarjeta</button></div>
      </form></div>`);
  const f = $("#k-form", caja), err = $("#k-error", caja);
  f.oninput = () => (err.textContent = "");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const r = leerTarjeta(f); if (r.error) return (err.textContent = r.error);
    try { await guardarTarjeta({ ...t, ...r.t }); } catch (x) { return (err.textContent = x.message); }
    aviso("Tu tarjeta quedó guardada");
    if (alTerminar) alTerminar(); else cerrarModal();
  };
}
// ---------- agenda del Summit (11 dic 2026, César): pantallas en el paseo y atrás de los pabellones con terraza ----------
// Todas comparten un canvas (mundo.agenda); cambia de página cada 9 s y la lista se rehace cada minuto. Al tocar una, la ventana
// con toda la agenda: hora de México y, si el visitante está en otra zona, también su hora.
let listaAgenda = [], tListaAgenda = 0, pagAgenda = -1, tPagAgenda = 0, letrasAgenda = false;
// la programación y la agenda en tiempo real: cada 30 s (y al volver a la pestaña) se pregunta al servidor; si cambió, se pone ya
async function refrescar() { if (await refrescarProgramas()) { tListaAgenda = 0; tYt = 0; } }
setInterval(() => { if (!document.hidden) refrescar(); }, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refrescar(); });
try { new BroadcastChannel("wbs-programa").onmessage = () => refrescar(); } catch {}   // guardaste en el panel de este navegador: ya
document.fonts?.ready.then(() => { letrasAgenda = true; pagAgenda = -1; });
function pantallasAgenda() {
  const A = mundo.agenda; if (!A) return;
  const ahora = performance.now();
  if (ahora > tListaAgenda) { listaAgenda = agendaSummit(MARCAS, EVENTOS); tListaAgenda = ahora + 60000; pagAgenda = -1; }
  if (pagAgenda >= 0 && ahora < tPagAgenda) return;
  // solo se pinta si hay una cerca (a 60 m)
  const p = yo.g.position; if (!A.mallas.some((m) => { m.getWorldPosition(posPt); return Math.hypot(posPt.x - p.x, posPt.z - p.z) < 60; })) { tPagAgenda = ahora + 1000; return; }
  pagAgenda = (pagAgenda + 1) % paginasAgenda(listaAgenda); tPagAgenda = ahora + 9000;
  pintarAgenda(A.canvas.getContext("2d"), A.canvas.width, A.canvas.height, listaAgenda, pagAgenda); A.tex.needsUpdate = true;
}
// La ventana (11 dic 2026, César: "se hace un scroll infinito... no se ve interesante... resaltar las que serán en ese momento"):
// arriba, en grande y con el color de la marca, lo que está en vivo o lo que sigue (con cuánto falta y botón para ir); abajo un día
// a la vez (pestañas) en dos columnas: el escenario (auditorio y escenario chico) y los locales. Lo que ya pasó queda tenue.
const destinoAuditorio = () => mundo.destinos.find((d) => /Auditorio/.test(d.nombre));
function irAEvento(e) { const d = e.transmite ? destinoAuditorio() : e.marca && puertaDe(e.marca); if (d) transportar(d); }
function verAgenda(diaSel = null) {
  metricas.clic("agenda");
  const todos = agendaSummit(MARCAS, EVENTOS), tz = tuZona(), otra = !mismaHora(tz), ahora = Date.now();
  const dias = []; todos.forEach((e) => { const d = dias.at(-1); if (d && d.dia === e.diaLargo) d.ev.push(e); else dias.push({ dia: e.diaLargo, corto: e.diaMx, ev: [e] }); });
  const mios = todos.filter((e) => agendado(claveEv(e))), verMios = diaSel === "mis";
  const dSel = verMios ? null : dias.find((d) => d.dia === diaSel) || dias[0];
  // destacados: lo que está en vivo; si nada, lo siguiente del escenario y lo siguiente en un local
  const vivos = todos.filter((e) => e.vivo), destacados = vivos.length ? vivos.slice(0, 2) : [todos.find((e) => e.transmite), todos.find((e) => !e.transmite)].filter(Boolean).sort((a, b) => a.t - b.t);
  const tarjeta = (e) => `<article class="agd-card${e.vivo ? " vivo" : ""}" style="--c:${e.marca?.color || "#a8813e"}">
      <div class="agd-cab">${e.vivo ? '<span class="agd-envivo"><i></i>En vivo</span>' : `<span class="agd-falta">${esc(e.diaMx)} · ${esc(falta(e.t - ahora))}</span>`}<span class="agd-lugar">${esc(e.lugarTxt)}</span></div>
      <div class="agd-hora">${esc(e.horaMx)}<small>hora de México${e.tuHora ? ` · ${esc(e.tuHora)} tu hora` : ""}</small></div>
      <h3>${esc(e.titulo)}</h3>
      ${e.marca ? `<p class="agd-presenta">${medallon(e.marca)}<span>Presenta<b>${esc(e.marca.nombre)}</b></span></p>` : ""}
      <div class="agd-acc">${btnAgendar(e, "agd-ag")}<button class="btn" data-ir-ev="${todos.indexOf(e)}">${e.vivo ? "Ir a verlo" : e.transmite ? "Ir al auditorio" : "Ir al local"}</button>${e.marca ? `<button class="btn sec" data-marca="${e.marca.id}">Página de la marca</button>` : ""}</div>
    </article>`;
  const item = (e) => `<li class="agd-item${e.vivo ? " vivo" : ""}${e.t + 3600000 < ahora ? " paso" : ""}" style="--c:${e.marca?.color || "#a8813e"}">
      <span class="agd-t">${esc(e.horaMx)}${e.tuHora ? `<small>${esc(e.tuHora)}</small>` : ""}</span><i class="agd-punto"></i>
      <button class="agd-txt" data-ir-ev="${todos.indexOf(e)}">${e.vivo ? '<em>En vivo</em>' : ""}<b>${esc(e.titulo)}</b><span>${e.marca ? esc(e.marca.nombre) : "Wellness Business Summit"}${e.transmite ? "" : " · en su local"}</span></button>${btnAgendar(e, "mini")}</li>`;
  const col = (titulo, lista) => `<section class="agd-col"><h4>${titulo}</h4>${lista.length ? `<ol class="agd-linea">${lista.map(item).join("")}</ol>` : '<p class="vacio">Nada este día.</p>'}</section>`;
  const caja = modal(`<div class="agd">
      <header class="agd-top"><small>Wellness Business Summit</small><h2>Agenda</h2>
        <p>Hora de México${otra ? ` · también en tu hora (${esc(tz.split("/").pop().replace(/_/g, " "))})` : ""} · lo del Auditorio WBS se ve igual en el Escenario Wellness</p></header>
      <div class="agd-dest">${destacados.map(tarjeta).join("")}</div>
      <nav class="agd-dias"><button data-dia="mis" class="agd-mis${verMios ? " activo" : ""}">Mis eventos<small>${mios.length} agendados</small></button>${dias.map((d) => `<button data-dia="${esc(d.dia)}" class="${d === dSel ? "activo" : ""}">${esc(d.corto)}<small>${d.ev.length} eventos</small></button>`).join("")}</nav>
      ${verMios ? (mios.length ? `<ol class="agd-linea agd-solo">${mios.map((e) => item({ ...e, horaMx: `${e.diaMx} · ${e.horaMx}` })).join("")}</ol>` : '<p class="vacio">Todavía no agendas eventos. Toca «Agendar» en uno y te avisamos arriba 10 minutos antes y cuando empiece.</p>') : dSel ? `<div class="agd-cols">${col("Auditorio WBS y Escenario Wellness", dSel.ev.filter((e) => e.transmite))}${col("En los locales", dSel.ev.filter((e) => !e.transmite))}</div>` : '<p class="vacio">No hay eventos en los próximos días.</p>'}
      <p class="nota">Demo: eventos de ejemplo. En la versión real los sube el organizador y cada marca desde su portal.</p></div>`, "completo agenda-modal");
  $$("[data-dia]", caja).forEach((b) => (b.onclick = () => { verAgenda(b.dataset.dia); const n = $(".agd-dias"); n && n.scrollIntoView({ block: "start" }); }));
  $$("[data-ir-ev]", caja).forEach((b) => (b.onclick = () => irAEvento(todos[+b.dataset.irEv])));
  $$("[data-marca]", caja).forEach((b) => (b.onclick = () => micrositio(MARCAS.find((m) => m.id === b.dataset.marca), "agenda")));
}
// "en 2 h 15 min", "en 25 min", "mañana"
function falta(ms) { const min = Math.max(1, Math.round(ms / 60000)); if (min < 60) return `en ${min} min`; const h = Math.floor(min / 60), r = min % 60; return h < 24 ? `en ${h} h${r ? ` ${r} min` : ""}` : `en ${Math.round(h / 24)} ${Math.round(h / 24) === 1 ? "día" : "días"}`; }

// Mis datos (11 dic 2026, César): tu personaje y tu tarjeta; desde aquí se edita. (13 dic 2026, César) Sin cuántas marcas la tienen
// ni interruptor para dejar de compartirla: eso va en los términos y condiciones y sacaba de la experiencia.
function misDatos() {
  const t = tarjeta(), per = PERSONAJES.find((p) => p.id === (yo.personaje?.id || leer(K.personaje, null))) || PERSONAJES[0];
  const caja = modal(`<div class="contacto mis-datos">
      <h2>Mis datos</h2>
      <div class="md-perfil"><span class="md-foto"><img src="modelos/personajes/fotos/${per.id}.jpg" alt=""></span><div><small>Tu personaje</small><b>${esc(per.nombre)}</b></div></div>
      ${t ? `<div class="tarjeta-marca"><div><small>Nombre</small><b>${esc(t.nombre)}</b></div><div><small>Correo</small><b>${esc(t.correo || "—")}</b></div>
        <div><small>WhatsApp</small><b>${esc(t.whatsapp || "—")}</b></div>${t.pais ? `<div><small>País</small><b>${esc(t.pais)}</b></div>` : ""}${t.empresa || t.cargo ? `<div><small>Empresa</small><b>${esc([t.cargo, t.empresa].filter(Boolean).join(" · "))}</b></div>` : ""}${t.perfil ? `<div><small>Perfil</small><b>${esc(t.perfil)}</b></div>` : ""}</div>`
      : `<p class="suave">Todavía no llenas tu tarjeta. Con ella las marcas que visites te pueden contactar.</p>`}
      <div class="acciones"><button class="btn" id="md-editar">${t ? "Editar mis datos" : "Llenar mi tarjeta"}</button><button class="btn sec" id="md-personaje">Cambiar personaje</button></div>
      ${t ? `<label class="interruptor"><input type="checkbox" id="md-permiso"${t.permiso ? " checked" : ""}><i></i><span>Compartir mi tarjeta con las marcas cuyos locales visite</span></label>` : ""}
      <p class="nota">Tu tarjeta se guarda con tu cuenta de Vórtice VR. Si apagas compartirla, las marcas dejan de verla.</p></div>`);
  $("#md-editar", caja).onclick = () => registroTarjeta(misDatos);
  // el permiso viene prendido desde el registro y cada quien lo puede apagar aquí (13 dic 2026, César)
  const sw = $("#md-permiso", caja);
  if (sw) sw.onchange = async () => {
    try { await guardarTarjeta({ ...tarjeta(), permiso: sw.checked }); metricas.clic(sw.checked ? "permiso_si" : "permiso_no"); aviso(sw.checked ? "Las marcas que visites recibirán tu tarjeta" : "Las marcas ya no verán tu tarjeta"); }
    catch { sw.checked = !sw.checked; aviso("No se pudo guardar. Intenta de nuevo."); }
  };
  $("#md-personaje", caja).onclick = () => elegirPersonaje(false);
}
// salir de la isla, con confirmación: regresa a la página web del Summit
function salirIsla() {
  const caja = modal(`<div class="confirmar"><h2>¿Salir del Wellness Business Summit?</h2>
      <p class="suave">Regresas a la página del Summit. Tu personaje y tu tarjeta quedan guardados en este dispositivo.</p>
      <div class="acciones"><button class="btn" id="s-si">Sí, salir</button><button class="btn sec" id="s-no">Quedarme</button></div></div>`);
  $("#s-no", caja).onclick = cerrarModal;
  $("#s-si", caja).onclick = () => { metricas.clic("salir_isla"); location.href = "./"; };   // (15 dic 2026) a la página web del Summit (<base> es /wbs/)
}
function contacto(m, p = null) {
  metricas.clic("contacto", m.id);
  const caja = modal(`<div class="contacto" style="--c:${m.color}">
      <h2>${esc(m.nombre)}</h2><p class="suave">${p ? `Sobre: <b>${esc(p.nombre)}</b>. ` : ""}Contacta directo a la marca.</p>${htmlContacto(m)}</div>`);
  pintarTarjeta(caja, m, p);
}

// ---------- micrositio 2D: todo lo de la marca sin moverte por el mundo (11 dic 2026, concepto aprobado por César) ----------
// Se arma solo con lo que la marca ya sube para su local: video, catálogo, galería, agenda y contacto. Letra y botones grandes.
// También se abre directo con un enlace: …/wbs/#marca=<id>
const iniciales = (n) => n.split(/\s+/).filter((w) => w.length > 2 || /^[A-ZÁÉÍÓÚ]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
const medallon = (m, clase = "") => (m.logo ? `<span class="medallon ${clase}" style="--c:${m.color}"><img src="${esc(m.logo)}" alt=""></span>` : `<span class="medallon ${clase}" style="--c:${m.color}">${esc(iniciales(m.nombre))}</span>`);
// fecha y hora de un evento de la marca: se guarda en hora de México y se muestra también en la de quien lo ve
const fechaEvento = (ev) => { const e = textos({ t: instanteMx(ev.dia, ev.h), lugar: ev.lugar }); return { dia: e.diaLargo, hora: `${e.horaMx} hora de México${e.tuHora ? ` · ${e.tuHora} en tu hora` : ""}` }; };
const SECCIONES = [["inicio", "Inicio"], ["catalogo", "Catálogo"], ["videos", "Videos"], ["galeria", "Galería"], ["agenda", "Próximo evento"], ["contacto", "Contacto"]];
let microVivo = null; var miPt = null, miMudo = false;   // miPt: el video seleccionado en la página (suena solo él)   // los videos que se copian del mundo mientras el micrositio está abierto
function pantallasDe(m) { return mundo.pantallas.filter((pt) => (pt.L?.m || pt.L?.gran?.m) === m).slice(0, 6); }
function soltarVideos() { if (microVivo) { cancelAnimationFrame(microVivo.raf); microVivo.pts.forEach((pt) => (pt.micro = false)); microVivo = null; } }
function vivos(caja) {
  soltarVideos();
  const cvs = $$("canvas[data-pt]", caja); if (!cvs.length) return;
  const lista = cvs.map((c) => c._pt); lista.forEach((pt) => (pt.micro = true));
  const paso = () => { if (!document.body.contains(cvs[0])) return soltarVideos(); cvs.forEach((c) => copiarPantalla(c.getContext("2d"), c._pt, c.width, c.height)); microVivo.raf = requestAnimationFrame(paso); };
  microVivo = { pts: lista, raf: requestAnimationFrame(paso) };
}
// sel: el elemento que se tocó en el mundo o en la página ({ tipo: "producto", p } · { tipo: "foto", k } · { tipo: "video", pt }).
// Se abre dentro de su sección; su × regresa a la sección completa.
function micrositio(m, sec = "inicio", sel = null) {
  if (m?.libre) return solicitarEspacio(m.libre);   // local en renta: todo lo que se toca abre la solicitud
  soltarVideos(); metricas.clic(`micrositio_${sec}`, m.id);
  const ag = (m.agenda || []).map((ev) => ({ ...ev, ...fechaEvento(ev) }));
  const evHtml = (ev, grande) => `<div class="mi-evento${grande ? " grande" : ""}"><div><small>${esc(ev.dia)} · ${esc(ev.hora)}</small><b>${esc(ev.titulo)}</b><span>${esc(ev.lugar)} · Wellness Business Summit</span></div>${btnAgendar(`${instanteMx(ev.dia, ev.h)}|${ev.titulo}`)}</div>`;
  const prodHtml = (lista) => lista.map((p) => `<button class="cat-item" data-p="${p.id}"><img src="${imagen(m, p, 240)}" alt="" loading="lazy"><b>${esc(p.nombre)}</b><small>${esc(p.precio)}</small></button>`).join("");
  const cartel = (it, w = 600, h = 400) => { if (it.img) return it.img; const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fffaf3"; g.fillRect(0, 0, w, h); dibujarCartel(g, it, m, 0, 0, w, h); return c.toDataURL("image/jpeg", 0.85); };
  const pts = pantallasDe(m); if (sel?.pt && !pts.includes(sel.pt)) pts.unshift(sel.pt);
  const vid = (k, w = 640, h = 360) => `<button class="mi-vid" data-v="${k}" aria-label="Ver ${esc(pts[k].nombre || "video")}"><canvas data-pt="${k}" width="${w}" height="${h}"></canvas><span class="mi-play">${ICONO_PLAY}</span></button>`;
  let cuerpo = "";
  if (sec === "inicio") cuerpo = `
      <div class="mi-hero">${pts.length ? vid(0) : ""}<div><p class="mi-lema">${esc(m.lema)}</p>${ag[0] ? `<h3>Próximo evento</h3>${evHtml(ag[0], true)}` : ""}</div></div>
      <h3>Destacados</h3><div class="cat-grid">${prodHtml(m.productos.slice(0, 6))}</div>
      <button class="btn grande-btn" data-ir="catalogo">Ver todo el catálogo · ${m.productos.length}</button>`;
  else if (sec === "catalogo") cuerpo = `<input id="mi-buscar" type="search" placeholder="Busca en el catálogo" aria-label="Buscar en el catálogo">${chipsCat(m)}<div class="cat-grid" id="mi-grid">${prodHtml(m.productos)}</div>`;
  else if (sec === "videos") cuerpo = pts.length ? `<div class="mi-videos">${pts.map((pt, k) => `<figure>${vid(k)}<figcaption>${esc(pt.nombre || `Video ${k + 1}`)}</figcaption></figure>`).join("")}</div>` : `<p class="vacio">Esta marca todavía no sube videos.</p>`;
  else if (sec === "galeria") cuerpo = `<div class="mi-galeria">${m.galeria.map((it, k) => `<button data-g="${k}"><img src="${cartel(it)}" alt="${esc(it.titulo)}" loading="lazy"><span>${esc(it.titulo)}</span></button>`).join("")}</div>`;
  else if (sec === "agenda") cuerpo = ag.length ? `<div class="mi-agenda">${ag.map((ev) => evHtml(ev, true)).join("")}</div><p class="nota">Demo: fechas de ejemplo. En la versión real la marca sube su agenda.</p>` : `<p class="vacio">Esta marca todavía no tiene eventos.</p>`;
  else if (sec === "contacto") cuerpo = `<div class="contacto"><p class="suave">Contacta directo a la marca.</p>${htmlContacto(m)}</div>`;
  const caja = modal(`<div class="micro" style="--c:${m.color}">
      <header class="mi-cab">${medallon(m, "grande")}<div><h2>${esc(m.nombre)}</h2><p>${esc(m.giro)}</p></div><button class="btn sec mi-volver" id="mi-volver">Salir de la página</button></header>
      <nav class="mi-nav">${SECCIONES.map(([id, t]) => `<button data-ir="${id}" class="${id === sec ? "activo" : ""}">${t}</button>`).join("")}</nav>
      <section class="mi-cuerpo">${cuerpo}</section>
      <footer class="mi-pie"><button class="enlace" id="mi-arreglo">Arreglo del local y métricas (demo)</button></footer>
    </div>`, "completo micro-modal");
  if (sel) elementoMicro(caja, m, sec, sel, pts, cartel);
  $$("canvas[data-pt]", caja).forEach((c) => (c._pt = pts[+c.dataset.pt]));
  vivos(caja);
  $$("[data-ir]", caja).forEach((b) => (b.onclick = () => micrositio(m, b.dataset.ir)));
  $$("[data-v]", caja).forEach((b) => (b.onclick = () => micrositio(m, "videos", { tipo: "video", pt: pts[+b.dataset.v] })));
  $("#mi-volver", caja).onclick = () => { soltarVideos(); cerrarModal(); };
  const L = locales3D(m); $("#mi-arreglo", caja).hidden = !L || !!L.gran; $("#mi-arreglo", caja).onclick = () => L && editorArreglo(L);
  const enlazar = (raiz) => $$("[data-p]", raiz).forEach((b) => (b.onclick = () => micrositio(m, "catalogo", { tipo: "producto", p: m.productos.find((p) => p.id === b.dataset.p) })));
  enlazar(caja);
  const bus = $("#mi-buscar", caja);
  if (bus) filtroCatalogo(caja, m, bus, (lista, q) => { $("#mi-grid", caja).innerHTML = lista.length ? prodHtml(lista) : `<p class="vacio">No encontramos «${esc(q)}».</p>`; enlazar(caja); });
  $$("[data-g]", caja).forEach((b) => (b.onclick = () => micrositio(m, "galeria", { tipo: "foto", k: +b.dataset.g })));
  if (sec === "contacto") pintarTarjeta(caja, m, null, () => micrositio(m, "contacto"));
}
// el elemento seleccionado, dentro de su sección, con su × para ver la sección completa
const ICONO_PLAY = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>`;
function elementoMicro(caja, m, sec, sel, pts, cartel) {
  const cu = $(".mi-cuerpo", caja), nombreSec = (SECCIONES.find(([id]) => id === sec) || [, ""])[1];
  const x = `<button class="mi-x" aria-label="Cerrar y ver ${esc(nombreSec)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  if (sel.tipo === "producto") {
    const p = sel.p; metricas.clic("producto", m.id, p.pid || p.id);
    cu.innerHTML = `<div class="mi-sel"><div class="mi-ficha"><img src="${imagen(m, p, 640)}" alt="${esc(p.nombre)}"><div><h3>${esc(p.nombre)}</h3><p class="precio">${esc(p.precio)}</p><p>${esc(p.desc)}</p>
      <div class="acciones"><button class="btn" data-ir="contacto">Contacto</button><button class="btn sec" data-ir="catalogo">Ver todo el catálogo · ${m.productos.length}</button></div></div></div>${x}</div>`;
  } else if (sel.tipo === "foto") {
    const n = m.galeria.length, k = ((sel.k % n) + n) % n, it = m.galeria[k]; metricas.clic("galeria", m.id);
    cu.innerHTML = `<div class="mi-sel"><div class="mi-foto"><img src="${cartel(it, 1200, 800)}" alt="${esc(it.titulo)}">
      <div class="mi-pasar"><button class="redondo" data-k="${k - 1}" aria-label="Anterior">‹</button><p><b>${esc(it.titulo)}</b><small>${k + 1} de ${n}</small></p><button class="redondo" data-k="${k + 1}" aria-label="Siguiente">›</button></div></div>${x}</div>`;
    $$("[data-k]", cu).forEach((b) => (b.onclick = () => micrositio(m, "galeria", { tipo: "foto", k: +b.dataset.k })));
  } else if (sel.tipo === "video") {
    const k = Math.max(0, pts.indexOf(sel.pt)); metricas.clic("video_grande", m.id);
    miPt = sel.pt; miMudo = false;
    cu.innerHTML = `<div class="mi-sel"><div class="mi-video"><div class="mi-vmarco"><canvas data-pt="${k}" width="1280" height="720"></canvas><button class="mi-mudo"></button></div>
      <p class="mi-vnombre">${esc(sel.pt.nombre || "Video")}</p>
      ${pts.length > 1 ? `<h3>Más videos</h3><div class="mi-videos chicos">${pts.map((pt, j) => j === k ? "" : `<figure><button class="mi-vid" data-v="${j}" aria-label="Ver ${esc(pt.nombre || "video")}"><canvas data-pt="${j}" width="320" height="180"></canvas><span class="mi-play">${ICONO_PLAY}</span></button><figcaption>${esc(pt.nombre || `Video ${j + 1}`)}</figcaption></figure>`).join("")}</div>` : ""}</div>${x}</div>`;
    const b = $(".mi-mudo", cu), pintar = () => { b.innerHTML = miMudo ? ICONO_MUDO : ICONO_SONIDO; b.setAttribute("aria-label", miMudo ? "Activar sonido" : "Silenciar video"); b.classList.toggle("off", miMudo); };
    b.onclick = () => { miMudo = !miMudo; pintar(); activarAudio(); metricas.clic(miMudo ? "video_grande_mudo" : "video_grande_sonido", m.id); };
    pintar(); activarAudio();
  }
  $(".mi-x", cu).onclick = () => micrositio(m, sec);
  caja.scrollTop = 0;
}
// enlace directo al micrositio (…/wbs/#marca=<id>): se abre encima de la pantalla de carga, sin esperar al mundo
function abrirHash() {
  const h = location.hash, id = (h.match(/marca=([\w-]+)/) || [])[1], m = id && MARCAS.find((x) => x.id === id); if (m) micrositio(m);
  // enlaces de la página «Expón tu marca»: ver un espacio en la isla, Aurora que te los presenta, el buzón de los organizadores
  const e = (h.match(/espacio=([\w-]+)/) || [])[1]; if (e) cuandoEntre(() => verEspacio(e));
  if (/aurora=exponer/.test(h)) cuandoEntre(() => llevarConAurora());
  if (/buzon=summit/.test(h)) cuandoEntre(() => buzon.escribirA("summit"));
  // desde la página web (/wbs/): «Visitarla en la isla 3D» te deja en la puerta de su local, mirándola
  const l = (h.match(/local=([\w-]+)/) || [])[1], ml = l && MARCAS.find((x) => x.id === l);
  if (ml) cuandoEntre(() => { const d = puertaDe(ml); if (d) { metricas.clic("desde_web", ml.id); transportar(d); } });
  // (15 dic 2026) desde la sección «La isla» de la web: #lugar=auditorio|escenario|beach|jardin|galerias|arbol|mirador
  const lg = (h.match(/lugar=([\w-]+)/) || [])[1];
  if (lg) cuandoEntre(() => {
    const plano = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const d = mundo.destinos.find((x) => plano(x.nombre).includes(lg.replace(/-/g, " ")));
    if (d) { metricas.clic("desde_web_lugar"); transportar(d); }
  });
}
addEventListener("hashchange", abrirHash); setTimeout(abrirHash, 0);
const locales3D = (m) => mundo.locales?.find((L) => L.m === m) || null;

// Cómo arregla la marca su local (demo: en la versión real esto va en el portal del expositor)
function editorArreglo(L) {
  const m = L.m;
  const caja = modal(`
    <div class="arreglo" style="--c:${m.color}">
      <h2>Arreglar ${esc(m.nombre)}</h2>
      <p class="suave">Elige qué va en cada pared. Al fondo siempre está la pantalla principal.</p>
      <div class="arr-opciones">${Object.entries(ARREGLOS).map(([id, a]) => `
        <button class="opcion${id === L.arreglo ? " sel" : ""}" data-a="${id}"><b>${esc(a.nombre)}</b><small>${esc(a.desc)}</small>
          <span class="mini"><i class="${a.izq}"></i><i class="fondo"></i><i class="${a.der}"></i></span></button>`).join("")}
      </div>
      <h3>Si tienes menos de 50 productos</h3>
      <div class="arr-modo">
        <label><input type="radio" name="modo" value="repetir"${L.modo === "repetir" ? " checked" : ""}> Repetirlos para llenar la vitrina</label>
        <label><input type="radio" name="modo" value="solo"${L.modo === "solo" ? " checked" : ""}> Mostrar solo los que tengo, más grandes</label>
      </div>
      <p class="nota">Demo: el arreglo se guarda en este navegador. En la versión real lo decide la marca desde su portal.</p>
      ${htmlMetricas(m)}
    </div>`);
  let arr = L.arreglo;
  const aplicar = () => {
    const modo = $("input[name=modo]:checked", caja).value;
    arreglos[m.id] = { arreglo: arr, vitrina: modo }; localStorage.setItem(K.arreglos, JSON.stringify(arreglos));
    if (audioActivo?.L === L && audioActivo.enPared) { audioActivo.sonando = false; audioActivo = null; }
    if (elegida?.L === L && elegida.enPared) elegida = null;
    mundo.rearreglar(L, arr, modo);
  };
  $$("[data-a]", caja).forEach((b) => (b.onclick = () => { arr = b.dataset.a; $$("[data-a]", caja).forEach((x) => x.classList.toggle("sel", x === b)); aplicar(); }));
  $$("input[name=modo]", caja).forEach((r) => (r.onchange = aplicar));
}

// Métricas de la marca (demo: lo de este navegador; en la versión real, de todos los visitantes, en el portal del expositor)
const CLICS = { pantalla: "Toques a pantallas", video_grande: "Videos abiertos en grande", video_completo: "Videos vistos completos", producto: "Productos vistos", catalogo: "Catálogo abierto", galeria: "Imágenes de la galería", informacion: "«Información»", solicitar_info: "«Solicitar información»", tarjeta_enviada: "Tarjetas recibidas" };
function duracion(ms) { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`; }
function htmlMetricas(m) {
  const r = metricas.resumen(m.id);
  const fila = (t, v) => `<div><small>${t}</small><b>${v}</b></div>`;
  return `<h3>Métricas de ${esc(m.nombre)}</h3>
    <div class="metricas">${fila("Entradas", r.entradas)}${fila("Visitantes distintos", r.visitantes)}${fila("Tiempo promedio", duracion(r.promedio))}${fila("Tiempo acumulado", duracion(r.ms))}</div>
    <div class="metricas clics">${Object.entries(CLICS).map(([k, t]) => fila(t, r.clics[k] || 0)).join("")}</div>
    <h3>De dónde entran</h3><div class="metricas">${Object.entries(r.origen).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([z, n]) => fila(esc(z.split("/").pop().replace(/_/g, " ")), n)).join("") || fila("Sin datos", 0)}</div>
    <p class="nota">Demo: cuenta solo las visitas de este navegador. El local cuenta desde su portal (el frente con su piso de travertino).</p>`;
}

// ---------- medidor (con ?prueba) ----------
const medidor = prueba ? $("#medidor") : null;
if (medidor) medidor.hidden = false;
let cuadros = 0, tMed = 0;

// ---------- personajes y animales lejanos: sin sombra y, muy lejos, sin dibujar (son lo que más pesa) ----------
const animados = [], miosAnim = new Set(), vAnim = new THREE.Vector3();
let tAnim = 0, tListaAnim = 0;
function repartirAnimados(dt) {
  tListaAnim -= dt; tAnim -= dt;
  if (tListaAnim <= 0) {                     // los modelos llegan poco a poco: se vuelve a juntar la lista cada 3 s
    tListaAnim = 3; animados.length = 0; miosAnim.clear();
    yo.g.traverse((o) => o.isSkinnedMesh && miosAnim.add(o));
    scene.traverse((o) => { if (o.isSkinnedMesh && !miosAnim.has(o)) animados.push(o); });
  }
  if (tAnim > 0) return; tAnim = 0.25;
  const p = (mirador ? camera : yo.g).position;
  for (const o of animados) {
    o.getWorldPosition(vAnim);
    const d = Math.hypot(vAnim.x - p.x, vAnim.z - p.z);
    o.visible = d < (mirador ? 160 : vr.activo ? 40 : 68); o.castShadow = sombras && d < 26;   // en VR, personas y animales hasta 40 m
  }
}

// si va lento varios segundos seguidos, baja la resolución (una vez por paso, hasta 1)
let tLento = 0, tMuestra = 0, cuadrosMuestra = 0;
function calidadAuto(dt) {
  tMuestra += dt; cuadrosMuestra++;
  if (tMuestra < 2) return;
  const fps = cuadrosMuestra / tMuestra; tMuestra = 0; cuadrosMuestra = 0;
  tLento = fps < 32 && !document.hidden ? tLento + 2 : 0;
  const pr = renderer.getPixelRatio();
  if (tLento >= 6 && luz.aligerar()) { tLento = 0; return; }
  // (13 dic 2026) en tarjetas integradas a resolución 1 seguía a 30 cps: puede bajar hasta 0.8 (la interfaz es HTML, no se ve borrosa)
  if (tLento >= 6 && pr > 0.8) { renderer.setPixelRatio(Math.max(0.8, pr - (pr > 1 ? 0.25 : 0.1))); luz.tam(innerWidth, innerHeight); tLento = 0; }
}

// ---------- bienvenida: Aurora, la anfitriona de la llegada, y el botón «🧭 Ir a» para transportarte ----------
const bienvenida = crearBienvenida(scene, mundo, { sombras, personajes, texCartel, reloj, eventos: EVENTOS, milagro: () => milagro, pos: { x: 2.4, z: MUELLE.z0 + 2 }, mira: MUELLE.inicio });
function transportar(d) {
  if (d.opciones) d = { ...d.opciones[Math.floor(Math.random() * d.opciones.length)] };   // las galerías: una al azar
  cerrarModal(); panelGestos.hidden = true;
  if (recorrido.activo) return;
  const f = $("#destello"); f.classList.remove("on", "dorado"); void f.offsetWidth; f.classList.add("on");
  setTimeout(() => {
    yo.parar(); yo.expresion = null; viendo = null; aro.visible = false;
    yo.g.position.set(d.x, mundo.altura(d.x, d.z, d.y ?? 0), d.z); yo.g.rotation.y = d.yaw + Math.PI;
    cam.yaw = d.yaw; cam.pitch = 0.1;
    if (d.aviso) aviso(d.aviso, 4600); else aviso(d.nombre);
  }, 380);
}
const botonesDestino = () => `<div class="destinos">${mundo.destinos.map((d, i) => { const [t, sub] = d.nombre.split(" · "); return `<button data-ir="${i}"${d.estrella ? ' class="estrella"' : ""}><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</button>`; }).join("")}</div>`;
// las marcas en orden de importancia (13 dic 2026, César): grandes pabellones (brillan), luego las destacadas y luego las demás
const rangoMarca = (m) => (m.vivo ? -1 : m.gran ? 0 : m.pro ? 1 : 2);   // las que están en vivo, primero
function conDestinos(caja) { caja.querySelectorAll("[data-ir]").forEach((b) => (b.onclick = () => transportar(mundo.destinos[+b.dataset.ir]))); return caja; }
// Ir a (11 dic 2026, César: "en las marcas debe de salir marcas para navegar en todas ellas"): lugares y, en otra pestaña,
// todas las marcas con buscador; al tocar una te lleva a la puerta de su local, mirándola
function puertaDe(m) {
  const L = mundo.locales.find((x) => x.m === m), G = !L && (mundo.grandes || []).find((x) => x.m === m), P = L?.puertaFuera || G?.puertaFuera;
  if (!P) return null;
  const c = L || G, yaw = Math.atan2(c.x - P.x, c.z - P.z) - Math.PI;
  return { nombre: m.nombre, x: P.x, z: P.z, yaw };
}
function abrirIr(pestana = "lugares", q = "") {
  activarAudio();
  const conLugar = MARCAS.filter((m) => puertaDe(m) && !m.libre), t = q.trim().toLowerCase(), nLibres = MARCAS.filter((m) => m.libre).length;   // los espacios en renta no son marcas: van en un botón aparte
  const lista = conLugar.filter((m) => !t || `${m.nombre} ${m.giro}`.toLowerCase().includes(t)).sort((a, b) => rangoMarca(a) - rangoMarca(b));
  const caja = modal(`<div class="ir-lujo"><small>Wellness Business Summit</small><h2>¿A dónde quieres ir?</h2><i class="ir-filete"></i>
      <nav class="ir-tabs"><button data-tab="lugares" class="${pestana === "lugares" ? "activo" : ""}">Lugares</button><button data-tab="marcas" class="${pestana === "marcas" ? "activo" : ""}">Marcas · ${conLugar.length}</button></nav>
      ${pestana === "lugares" ? botonesDestino() : `<input id="ir-buscar" type="search" placeholder="Busca una marca o lo que vende" aria-label="Buscar marca" value="${esc(q)}">
        <div class="ir-marcas">${lista.map((m) => `<button data-m="${m.id}"${m.gran ? ' class="top"' : m.pro ? ' class="pro"' : ""}>${medallon(m)}<span><b>${esc(m.nombre)}</b><small>${m.vivo ? `<i class="en-vivo">En vivo</i> ${esc(m.vivo.titulo || m.giro)}` : esc(m.giro)}</small></span></button>`).join("") || `<p class="vacio">No encontramos «${esc(q)}».</p>`}</div>
        ${nLibres && !t ? `<button class="btn ir-libres" data-libres>Espacios disponibles para tu marca · ${nLibres}</button>` : ""}`}
    </div>`, "modal-ir");
  conDestinos(caja);
  const bl = $("[data-libres]", caja); if (bl) bl.onclick = () => { cerrarModal(); metricas.clic("ir_libres"); auroraExponer(null); };
  $("[data-tab]", caja).forEach((b) => (b.onclick = () => abrirIr(b.dataset.tab)));
  $$("[data-m]", caja).forEach((b) => (b.onclick = () => { const m = MARCAS.find((x) => x.id === b.dataset.m); metricas.clic("ir_marca", m.id); transportar(puertaDe(m)); }));
  const bus = $("#ir-buscar", caja); if (bus) { bus.oninput = (e) => { const v = e.target.value, pos = e.target.selectionStart; abrirIr("marcas", v); const nb = $("#ir-buscar"); nb.focus(); nb.setSelectionRange(pos, pos); }; if (!tactil) bus.focus(); }
}
$("#ir").onclick = () => abrirIr();
// transmisiones en vivo de las marcas (js/vivo.js): sus pantallas las muestran y salen primero en Ir a → Marcas
const vivo = crearVivo(MARCAS);
// buzón: escribir a las marcas y a los organizadores (js/buzon.js)
const buzon = crearBuzon({ modal, MARCAS, medallon, esc, metricas, aviso, tarjeta,
  alNuevo: (n) => notificar({ titulo: n > 1 ? `Tienes ${n} mensajes nuevos` : "Tienes un mensaje nuevo", texto: "En tu buzón del Wellness Business Summit", boton: "Ver", fn: () => buzon.abrir() }) });
// bienvenida (js/bienvenida.js): visitante o marca, cuenta de Vórtice VR y tarjeta, antes de entrar. Con un enlace directo a una
// marca (#marca=) primero se ve su página y la bienvenida sale al cerrarla. ?prueba&sinregistro se la salta.
const recepcion = crearRecepcion({ metricas, MARCAS, dev: prueba && params.has("sinregistro") });
if (/marca=/.test(location.hash)) trasCerrar = () => recepcion.iniciar(); else recepcion.iniciar();
// chats en vivo: el de toda la isla y el de los auditorios (js/chat.js)
var chatIsla = crearChat({ esc, aviso, metricas, entrar: (cb) => buzon.entrar(cb), uid: () => metricas.uid });
// voz por salas con Cloudflare Realtime (js/voz.js): la sala es el lugar donde estás (cada local, cada piso, el auditorio…)
const voz = crearVoz({ esc, aviso, metricas, entrar: (cb) => buzon.entrar(cb),
  sesion: () => { try { const s = JSON.parse(localStorage.getItem("vvr-sesion") || "null"); return s?.token ? s : null; } catch { return null; } },
  sala: () => { const Lz = zona?.L, M = Lz?.gran ? Lz.gran.m : Lz?.m;
    return { clave: Lz && M ? (Lz.gran ? `gran:${M.id}:${Lz.piso}` : `local:${M.id}`) : `zona:${String(zona?.id || "isla").replace(/[^\w.-]/g, "")}`, nombre: zona?.nombre || "el Summit" }; } });
chatIsla.sala(zona?.id === "auditorio" || zona?.id === "escenario");

const PREGUNTAS = [
  ["¿Qué es este lugar?", () => `<p>Estás en el <b>Wellness Business Summit</b>, powered by <b>Vórtice VR</b>: marcas del mundo del bienestar, charlas, música y encuentros, para visitarse desde el celular, la compu o un visor.</p><p>Al centro está el árbol de la vida; alrededor, los locales de las marcas; al norte, el Auditorio WBS; al este, el Escenario Wellness; afuera, cuatro grandes pabellones de tres pisos; y en la playa y el poniente, dos pistas con DJ y música todo el día.</p>`],
  ["¿Para qué son los botones?", () => `<ul class="anf-botones">
    <li>Los <b>puntos blancos</b> de abajo a la derecha son tus botones (chat, buzón, Ir a y tu personaje): tócalos y se abren.</li>
    <li><b>Ir a</b>: te lleva al Auditorio WBS, al Escenario Wellness, a las pistas con DJ, a las galerías, al árbol o directo a la puerta de cualquier marca.</li>
    <li>En las <b>pistas con DJ</b> (Beach Club y Jardín del sonido) siempre hay música: el aro de luz del piso marca la pista y, si te quedas quieto adentro, tu personaje baila.</li>
    <li>En un <b>gran pabellón</b>, el botón del <b>elevador</b> (arriba a la derecha) te lleva de piso en piso por el <b>elevador</b> de vidrio de la esquina, o subes por la escalinata; en la terraza hay una saliente para lanzarte y las palomas te bajan.</li>
    <li>El botón de <b>tu personaje</b>: cambiar de personaje, tus datos y salir del Summit. Tu personaje saluda solo a quien se le acerca.</li>
    <li>Arriba ves <b>en qué zona estás</b> y la <b>hora</b>; tócala para elegir tu país: el Summit cambia de día a noche con la hora real de ahí.</li>
    <li>En el árbol, sube por la rampa al <b>mirador</b>: ahí puedes <b>sentarte a ver el panorama</b> o saltar desde la saliente y las palomas te bajan.</li>
    <li>En el Auditorio WBS y el Escenario Wellness, <b>Sentarse a ver</b>.</li>
    <li>Dentro de un local: <b>Página de la marca</b> (catálogo, videos, galería, eventos y contacto en una página, sin moverte). Lo que toques en el local (un producto, una foto o una pantalla) se abre ahí mismo.</li></ul>`],
  ["¿Cómo me muevo?", () => `<p>${tactil ? "Usa el <b>joystick</b> de abajo a la izquierda o <b>toca el suelo</b> a donde quieras ir. Arrastra con el dedo para girar la vista." : "Camina con <b>WASD</b> o las <b>flechas</b>, o haz clic en el suelo. <b>Shift</b> para correr y arrastra para girar la vista."} Si tocas un local o una pantalla, caminas hasta ahí.</p>`],
  ["¿Qué hay hoy?", () => htmlHoy()],
  ["¿Qué es el milagro de las 4:20?", () => `<p>A las 4:20 de la tarde y de la madrugada el árbol de la vida florece en luz, llegan mariposas monarca de luz y todos en la isla se elevan un momento. Dura minuto y medio.</p>`],
  ["Quiero exponer mi marca", () => htmlExponer()],
  ["Escribir a los organizadores", () => { setTimeout(() => buzon.escribirA("summit"), 0); return "<p>Te abro el buzón de los organizadores…</p>"; }],
  ["¿A dónde puedo ir?", () => `<p>Toca un lugar y te llevo:</p>${botonesDestino()}`],
];
function hablarAurora(i = -1) {
  activarAudio(); bienvenida.hablar();
  const resp = i < 0 ? `<p>¡Hola! Soy <b>Aurora</b>, tu anfitriona. Te doy la bienvenida al <b>Wellness Business Summit</b>. ¿En qué te ayudo?</p>` : PREGUNTAS[i][1]();
  const caja = modal(`<div class="anf"><div class="anf-cab"><span class="anf-cara">A</span><div><b>Aurora</b><small>Anfitriona del Wellness Business Summit</small></div></div>
    <div class="anf-globo">${resp}</div>
    <div class="anf-chips">${PREGUNTAS.map(([q], k) => `<button data-q="${k}" class="${k === i ? "activa" : ""}">${q}</button>`).join("")}</div></div>`);
  caja.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => hablarAurora(+b.dataset.q)));
  conDestinos(caja); enlazarHoy(caja); enlazarExponer(caja);
}
// ---------- Aurora vende los espacios (13 dic 2026, César: "quizás Aurora te pueda hacer el acompañamiento... vendiéndote los espacios
// y diciendo todo lo que incluye"). Sin precios: manda a la solicitud o a los organizadores. Paquetes y espacios en js/espacios.js ----------
let ocupados = null;
async function espaciosOcupados() {
  if (ocupados) return ocupados;
  try { const r = await fetch(new URL("../../api/wellness/espacios", import.meta.url)); ocupados = conPropios(r.ok ? (await r.json()).ocupados : {}); } catch { ocupados = conPropios({}); }
  return ocupados;
}
espaciosOcupados();
const libresDe = (tipo) => ESPACIOS.filter((e) => e.tipo === tipo && !(ocupados || {})[e.id]);
function htmlExponer(tipo = null) {
  const P = tipo && PAQUETES[tipo];
  if (!P) return `<p>¡Qué gusto! Te cuento cómo funciona: con tu cuenta registras tu marca, compartes el acceso con tu equipo y solicitas el espacio que te interese. Los organizadores revisan tu solicitud, te contactan con la propuesta y te asignan tu stand.</p>
    <p>Hay locales de 1, 2 y 3 pisos. ¿Cuál te cuento?</p>
    <div class="anf-paq">${ORDEN_PAQUETES.map((k) => { const p = PAQUETES[k], n = libresDe(k).length;
      return `<button data-paq="${k}" style="--c:${p.color}"><b>${p.nombre}</b><small>${esc(p.lema)}</small><i>${p.cotizacion ? "Patrocinador principal" : n ? `${n} disponibles` : "Sin lugares por ahora"}</i></button>`; }).join("")}</div>
    <p class="anf-pie"><a href="exponer/" target="_blank" rel="noopener">Ver el croquis con todos los espacios</a></p>`;
  const n = libresDe(tipo).length;
  return `<p><b>${P.nombre}</b> · <i>${esc(P.lema)}</i></p><p>${esc(P.resumen)}</p>
    <ul class="anf-incluye">${P.incluye.map(([t, d]) => `<li><b>${esc(t)}</b> ${esc(d)}</li>`).join("")}</ul>
    <p>${P.cotizacion ? "Es el espacio del patrocinador principal: lo platicamos contigo." : n ? `Hay ${n} disponibles. El costo depende del espacio y del tiempo; te lo comparten los organizadores al revisar tu solicitud.` : "Por ahora están todos ocupados, pero puedes dejar tu solicitud y te avisamos."}</p>
    <div class="anf-acciones">
      <button data-ver-paq="${tipo}">Llévame a ver uno</button>
      <a href="exponer/#${tipo}" target="_blank" rel="noopener">Ver los espacios libres</a>
      <a href="panel/#solicitar=" target="_blank" rel="noopener" data-solicitar>Solicitar un espacio</a>
      <button data-paq="">Otros espacios</button>
    </div>`;
}
function enlazarExponer(caja) {
  $$("[data-paq]", caja).forEach((b) => (b.onclick = () => { metricas.clic("aurora_paquete", null, b.dataset.paq); auroraExponer(b.dataset.paq || null); }));
  $$("[data-ver-paq]", caja).forEach((b) => (b.onclick = () => { metricas.clic("aurora_ver", null, b.dataset.verPaq); verEspacio(ejemploDe(b.dataset.verPaq), true); }));
  $$("[data-solicitar]", caja).forEach((a) => (a.onclick = () => metricas.clic("aurora_solicitar")));
}
function auroraExponer(tipo) {
  const i = PREGUNTAS.findIndex(([q]) => q === "Quiero exponer mi marca");
  hablarAurora(i); const g = $(".anf-globo"); if (g) { g.innerHTML = htmlExponer(tipo); enlazarExponer(g.parentElement); }
}
// uno libre de ese tipo (o cualquiera, si no hay) para ir a verlo
const ejemploDe = (tipo) => { const l = libresDe(tipo), t = ESPACIOS.filter((e) => e.tipo === tipo); return (l[Math.floor(Math.random() * l.length)] || t[0])?.id; };
// te lleva a la puerta del espacio y te dice qué es, con botón para que Aurora te cuente lo que incluye
function verEspacio(id, conAurora = false) {
  const e = espacioDe(id), m = e && MARCAS.find((x) => x.id === id), d = m && puertaDe(m);
  if (!d) return;
  const P = PAQUETES[e.tipo], libre = !(ocupados || {})[id];
  transportar({ ...d, aviso: `${P.nombre} · ${e.zona}${libre ? " · disponible" : ""}` });
  setTimeout(() => notificar({ titulo: conAurora ? `Aurora: este es un ${P.nombre.toLowerCase()}` : `${P.nombre} · ${e.clave}`,
    texto: `${e.zona}. ${libre ? "Está disponible: toca cualquier pantalla y solicítalo para tu marca." : "Este ya tiene marca."}`,
    boton: libre ? "Solicitarlo" : "Lo que incluye", fn: () => (libre && m.libre ? solicitarEspacio(m.libre) : auroraExponer(e.tipo)) }), 1400);
}
// ---------- Solicitar un espacio desde la isla (13 dic 2026, César: "debe de poder darse clic y solicitarlo agregando su marca") ----------
// Todo lo que se toca en un local libre (pantallas, vitrina, galería, la barra) abre esta ventana: qué incluye, con tu cuenta de
// Vórtice VR eliges una de tus marcas o registras una nueva y mandas la solicitud (/api/wellness/panel/solicitudes). Los admins la
// ven en el panel (Solicitudes). Los términos son los mismos del panel.
const TERMINOS_SOL = "Acepto que los organizadores del Wellness Business Summit revisen mi solicitud y me contacten con la propuesta. Si la aceptamos, ellos me asignan el espacio; el costo y las condiciones se acuerdan directamente con ellos.";
async function solicitarEspacio(libre, paso = "info") {
  const e = espacioDe(libre.espacio), P = PAQUETES[libre.tipo];
  if (!e || !P) return;
  const cab = `<div class="sol-cab"><img src="anuncios/renta-${libre.tipo}-vertical.jpg" alt=""><div><small>Espacio disponible · ${esc(e.clave)}</small><h2>${esc(P.nombre)}</h2><p>${esc(e.zona)} · <i>${esc(P.lema)}</i></p></div></div>`;
  if (paso === "info") {
    metricas.clic("renta_ver", null, e.id);
    const caja = modal(`<div class="sol-esp">${cab}<p class="sol-res">${esc(P.resumen)}</p>
      <ul class="sol-inc">${P.incluye.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join("")}</ul>
      <p class="sol-nota">El costo depende del espacio y del tiempo; los organizadores te lo comparten al revisar tu solicitud.</p>
      <div class="sol-acc"><button class="btn" data-sol>Solicitar este espacio para mi marca</button><button class="btn sec" data-aurora>Que Aurora me cuente más</button></div></div>`, "modal-sol");
    $("[data-sol]", caja).onclick = () => solicitarEspacio(libre, "form");
    $("[data-aurora]", caja).onclick = () => { cerrarModal(); auroraExponer(libre.tipo); };
    return;
  }
  // con cuenta: tus marcas (las que administras) o una nueva
  if (!sesion()) return buzon.entrar(() => solicitarEspacio(libre, "form"), "crear");
  const caja = modal(`<div class="sol-esp">${cab}<p class="sol-cargando">Un momento…</p></div>`, "modal-sol");
  let yoP;
  try { yoP = await api("wellness/panel/yo"); }
  catch (x) { if (x.status === 401) return buzon.entrar(() => solicitarEspacio(libre, "form")); $(".sol-cargando", caja).textContent = x.message; return; }
  const mias = (yoP.marcas || []).filter((m) => m.rol === "admin" || yoP.summit);
  const pend = (id) => (yoP.solicitudes || []).find((s) => s.marca === id && s.estado === "pendiente");
  const opc = mias.map((m) => `<option value="${esc(m.id)}"${pend(m.id) ? " disabled" : ""}>${esc(m.nombre)}${m.espacio ? " · ya tiene espacio" : ""}${pend(m.id) ? " · solicitud pendiente" : ""}</option>`).join("");
  $(".sol-cargando", caja).outerHTML = `<form class="sol-form">
    <h3>¿Para qué marca es?</h3>
    ${mias.length ? `<label>Tu marca<select name="marca">${opc}<option value="">+ Registrar otra marca</option></select></label>` : `<p class="sol-nota">Registra tu marca: queda en tu cuenta y después puedes compartir el acceso con tu equipo desde el panel.</p>`}
    <div class="sol-nueva"${mias.length ? " hidden" : ""}><label>Nombre de la marca<input name="nombre" maxlength="60" autocomplete="organization"></label>
      <label>¿A qué se dedica?<input name="giro" maxlength="80" placeholder="Ej. cosmética natural, yoga, café de altura"></label></div>
    <label>Mensaje para los organizadores (opcional)<textarea name="mensaje" rows="3" maxlength="1000" placeholder="Cuéntanos de tu marca o pregunta lo que quieras"></textarea></label>
    <label class="acepto"><input type="checkbox" name="terminos"><span>${esc(TERMINOS_SOL)}</span></label>
    <p class="error" hidden></p>
    <div class="sol-acc"><button class="btn" type="submit">Enviar solicitud</button><button class="btn sec" type="button" data-atras>Atrás</button></div></form>`;
  const fm = $(".sol-form", caja), err = $(".error", fm), sel = fm.marca, nueva = $(".sol-nueva", fm);
  if (sel) { const ver = () => (nueva.hidden = !!sel.value); sel.onchange = ver; if (sel.selectedOptions[0]?.disabled) { const ok = [...sel.options].find((o) => !o.disabled); if (ok) sel.value = ok.value; } ver(); }
  $("[data-atras]", fm).onclick = () => solicitarEspacio(libre, "info");
  fm.onsubmit = async (ev) => {
    ev.preventDefault(); err.hidden = true;
    const mal = (t) => { err.textContent = t; err.hidden = false; };
    let id = sel?.value || "";
    if (!id && !fm.nombre.value.trim()) return mal("Escribe el nombre de tu marca.");
    if (!fm.terminos.checked) return mal("Para enviar la solicitud acepta que los organizadores la revisen y te contacten.");
    const b = $("[type=submit]", fm); b.disabled = true; b.textContent = "Enviando…";
    try {
      if (!id) id = (await api("wellness/panel/marcas", { nombre: fm.nombre.value.trim(), giro: fm.giro.value.trim() })).id;
      await api("wellness/panel/solicitudes", { marca: id, paquete: libre.tipo, espacio: e.id, mensaje: fm.mensaje.value.trim(), terminos: true });
      metricas.clic("renta_solicitud", null, e.id);
      $(".sol-esp", caja).innerHTML = `${cab}<div class="sol-listo"><h3>Solicitud enviada</h3><p>Los organizadores revisan tu solicitud y te contactan con la propuesta. Te avisamos en tu buzón de la isla y por correo.</p>
        <div class="sol-acc"><a class="btn" href="panel/#marca=${encodeURIComponent(id)}&t=espacio" target="_blank" rel="noopener">Ver mi solicitud en el panel</a><button class="btn sec" data-cerrar>Seguir en la isla</button></div></div>`;
      $("[data-cerrar]", caja).onclick = cerrarModal;
    } catch (x) { b.disabled = false; b.textContent = "Enviar solicitud"; if (x.status === 401) return buzon.entrar(() => solicitarEspacio(libre, "form")); mal(x.message); }
  };
}
// desde la bienvenida o el enlace #aurora=exponer: Aurora te presenta los espacios
function llevarConAurora() { metricas.clic("aurora_exponer"); auroraExponer(null); }
// espera a que termine la carga y la bienvenida (si no, la ventana se encima)
function cuandoEntre(fn) { const t = setInterval(() => { if (!document.querySelector("#bienvenida, .registro, #modal-caja .personajes") && $("#cargando")?.classList.contains("fuera")) { clearInterval(t); setTimeout(fn, 600); } }, 400); }

// lo de hoy (hora de México): lo que está en vivo o lo que sigue, en grande, y la tabla del día; botón a toda la agenda
// ---------- Mi agenda (11 dic 2026, César: "que también puedas agendar eventos... y que te salga una notificación arriba") ----------
// Agendas un evento desde la agenda, Aurora, las anfitrionas o la página de la marca; te avisa arriba 10 minutos antes y cuando
// empieza, con botón para ir. Se guarda en este dispositivo (wcb-mi-agenda, wcb-avisados).
const K_MIA = "wcb-mi-agenda";
const miAgenda = () => leer(K_MIA, []);
const claveEv = (e) => `${e.t}|${e.titulo}`;
const agendado = (k) => miAgenda().includes(k);
const ICONO_CAMPANA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.6H5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 20.2a2.2 2.2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
function btnAgendar(e, clase = "") {
  const k = typeof e === "string" ? e : claveEv(e), on = agendado(k);
  return `<button type="button" class="agendar ${clase}${on ? " on" : ""}" data-agendar="${esc(k)}" aria-pressed="${on}" title="${on ? "Quitar de mi agenda" : "Agendar: te avisamos antes de que empiece"}">${ICONO_CAMPANA}<span>${on ? "Agendado" : "Agendar"}</span></button>`;
}
const eventoDe = (k) => agendaSummit(MARCAS, EVENTOS).find((e) => claveEv(e) === k);
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-agendar]"); if (!b) return;
  ev.preventDefault(); ev.stopPropagation();
  const k = b.dataset.agendar, l = miAgenda(), on = !l.includes(k);
  localStorage.setItem(K_MIA, JSON.stringify(on ? [...l, k] : l.filter((x) => x !== k)));
  document.querySelectorAll("[data-agendar]").forEach((x) => { if (x.dataset.agendar !== k) return; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); x.querySelector("span").textContent = on ? "Agendado" : "Agendar"; });
  const n = miAgenda().length; document.querySelectorAll(".agd-mis small").forEach((x) => (x.textContent = `${n} agendados`));
  const e = eventoDe(k); metricas.clic(on ? "agendar" : "desagendar", e?.marca?.id);
  if (on) aviso(e ? `Agendado: ${e.titulo}. Te avisamos 10 minutos antes.` : "Agendado. Te avisamos 10 minutos antes.", 3200);
}, true);
// el aviso de arriba (evento o mensaje): vidrio con filete de oro, con un botón; se va solo o con la ×
function notificar({ titulo, texto, boton, fn, ms = 14000 }) {
  let cont = $("#notis"); if (!cont) { cont = document.createElement("div"); cont.id = "notis"; cont.className = "notis"; cont.setAttribute("aria-live", "polite"); document.body.appendChild(cont); }
  const el = document.createElement("div"); el.className = "noti";
  el.innerHTML = `<span class="noti-ico">${ICONO_CAMPANA}</span><div><b>${esc(titulo)}</b><small>${esc(texto)}</small></div>${boton ? `<button class="btn">${esc(boton)}</button>` : ""}<button class="noti-x" aria-label="Cerrar">✕</button>`;
  const fuera = () => { el.classList.add("fuera"); setTimeout(() => el.remove(), 400); };
  if (boton) $(".btn", el).onclick = () => { fuera(); fn && fn(); };
  $(".noti-x", el).onclick = fuera;
  cont.prepend(el); while (cont.children.length > 3) cont.lastChild.remove();
  try { navigator.vibrate?.(60); } catch {}
  setTimeout(fuera, ms);
}
function revisarMiAgenda() {
  const l = miAgenda(); if (!l.length) return;
  const avisados = leer("wcb-avisados", []), ahora = Date.now();
  agendaSummit(MARCAS, EVENTOS).forEach((e) => {
    const k = claveEv(e); if (!l.includes(k)) return;
    const falta = e.t - ahora, tipo = falta <= 60000 && falta > -15 * 60000 ? "ya" : falta <= 600000 && falta > 60000 ? "10" : null;
    if (!tipo || avisados.includes(`${k}|${tipo}`)) return;
    avisados.push(`${k}|${tipo}`); if (tipo === "ya") avisados.push(`${k}|10`);
    notificar({ titulo: tipo === "ya" ? `Empieza ahora: ${e.titulo}` : `En ${Math.max(1, Math.round(falta / 60000))} min: ${e.titulo}`,
      texto: `${e.marca ? `${e.marca.nombre} · ` : ""}${e.lugarTxt}`, boton: e.transmite ? "Ir al auditorio" : "Ir al local", fn: () => { cerrarModal(); irAEvento(e); }, ms: 20000 });
    metricas.clic("aviso_evento", e.marca?.id);
  });
  localStorage.setItem("wcb-avisados", JSON.stringify(avisados.slice(-300)));
}
setInterval(revisarMiAgenda, 20000); setTimeout(revisarMiAgenda, 4000);

function htmlHoy() {
  const todos = agendaSummit(MARCAS, EVENTOS), sig = todos[0], hoy = todos.filter((e) => e.diaMx === "Hoy" && e !== sig);
  const fila = (e) => `<div class="ag-ev${e.vivo ? " vivo" : ""}"><div class="ag-hora"><b>${esc(e.horaMx)}</b>${e.vivo ? "<small class=\"ag-vivo\">En vivo</small>" : ""}${e.tuHora ? `<small>${esc(e.tuHora)} tu hora</small>` : ""}</div><div class="ag-txt"><b>${esc(e.titulo)}</b><span>${e.marca ? `Presenta ${esc(e.marca.nombre)} · ` : ""}${esc(e.lugarTxt)}</span></div>${btnAgendar(e, "mini")}</div>`;
  return `${sig ? `<p class="hoy-ya">${sig.vivo ? "Ahora mismo, en vivo" : `Lo que sigue · ${esc(sig.diaMx)}, ${esc(sig.horaMx)} hora de México`}</p><div class="ag-lista">${fila(sig)}</div>` : ""}
    ${hoy.length ? `<p class="hoy-ya">Más tarde, hoy</p><div class="ag-lista">${hoy.map(fila).join("")}</div>` : sig?.diaMx === "Hoy" ? "" : sig ? `<p>Hoy ya no hay más eventos.</p>` : `<p>Pronto anunciaremos los siguientes eventos.</p>`}
    <p>Y dos veces al día, a las <b>4:20</b>, el milagro del árbol.</p>
    <div class="acciones"><button class="btn" data-agenda>Ver toda la agenda</button></div>`;
}
function enlazarHoy(caja) { $$("[data-agenda]", caja).forEach((b) => (b.onclick = () => verAgenda())); }
// las anfitrionas que pasean por la isla (11 dic 2026, César): cerca de una sale su botón y te cuentan qué hay hoy
function hablarAnfitriona() {
  activarAudio(); metricas.clic("anfitriona_hoy");
  const caja = modal(`<div class="anf"><div class="anf-cab"><span class="anf-cara">A</span><div><b>Anfitriona</b><small>Wellness Business Summit</small></div></div>
    <div class="anf-globo"><p>¡Hola! Te cuento qué hay hoy en el Summit.</p>${htmlHoy()}</div></div>`);
  enlazarHoy(caja);
}
let quien = null;   // "aurora" en la llegada, "anfitriona" junto a una de las que pasean
$("#preguntar").onclick = () => (quien === "anfitriona" ? hablarAnfitriona() : hablarAurora());
function revisarAurora() {
  const p = yo.g.position;
  const q = mirador ? null : bienvenida.distancia(p) < 13 ? "aurora" : anfitrionas.hostas.some((h) => Math.hypot(h.g.position.x - p.x, h.g.position.z - p.z) < 7) ? "anfitriona" : null;
  if (q === quien) return;
  quien = q; $("#preguntar").hidden = !q;
  if (q) $("#preguntar").textContent = q === "aurora" ? "Preguntar a Aurora" : "¿Qué hay hoy?";
}

// ---------- la saliente del mirador: caminas a la punta, saltas y las palomas te bajan al pasto del paseo ----------
let avisoSaliente = false;
function aterrizaje() {
  const d = dirSaliente(), a0 = Math.atan2(d.z, d.x);
  for (const r of [42, 45, 39, 48]) for (const da of [0.17, -0.17, 0.22, -0.22, 0.12, -0.12]) {   // a un lado del camino: en el pasto
    const x = Math.cos(a0 + da) * r, z = Math.sin(a0 + da) * r;
    if (!choca(x, z, mundo.solidos) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([u, v]) => !choca(x + u, z + v, mundo.solidos))) return { x, z, y: mundo.altura(x, z) };
  }
  return { x: d.x * 44, z: d.z * 44, y: mundo.altura(d.x * 44, d.z * 44) };
}
function revisarSaliente() {
  if (mirador || yo.vuelo || viendo || !mundo.mirador) return;
  const p = yo.g.position;
  if (Math.abs(p.y - MIRADOR.y1) > 0.4 || !enSaliente(p.x, p.z)) { if (Math.hypot(p.x, p.z) < MIRADOR.ri - 1) avisoSaliente = false; return; }
  const k = avanceSaliente(p.x, p.z);
  if (!avisoSaliente && k > 0.15) { avisoSaliente = true; aviso("Camina hasta la punta y suéltate", 3600); }
  if (k > 0.83 && yo.andando) {
    activarAudio(); cerrarModal(); panelGestos.hidden = true; aro.visible = false;
    if (!recorrido.saltar(dirSaliente(), aterrizaje())) return;
    // la cámara de lado y arriba (detrás quedaría bajo la saliente); a los 4 s se acomoda sola detrás de ti
    const d = dirSaliente(); mirador = { libre: 4 }; cam.yaw = Math.atan2(d.x, d.z) + Math.PI + 0.75; cam.pitch = 0.55; enRecorrido(true);
  }
}
// ---------- grandes pabellones: pozo de luz para cambiar de piso y saliente de la azotea para lanzarte ----------
// Los botones de piso salen al entrar a un pabellón. Caminas al pozo de luz de tu piso, te elevas con chispas y un destello
// dorado y apareces en el pozo del piso que elegiste. En la azotea, la saliente del costado: caminas a la punta y las palomas
// te bajan al pasto, igual que desde el mirador del árbol.
let elevando = null;
const btnPisos = $("#pisos");
// el pabellón y el piso donde estás: adentro, por la zona; afuera, si estás junto al pozo de luz de la entrada (piso -1)
function dondePisos() {
  const L = zona?.L; if (L?.gran) return { G: L.gran, piso: L.piso };
  const p = yo.g.position; if (p.y > 2) return null;
  for (const G of mundo.grandes) if (G.entrada && Math.hypot(p.x - G.entrada.x, p.z - G.entrada.z) < 6) return { G, piso: -1 };
  return null;
}
function enPozo() {
  const d = dondePisos(); if (!d) return false;
  const p = yo.g.position, [px, pz] = d.piso < 0 ? mundo.GRAN.entrada : mundo.GRAN.pozos[d.piso], q = d.G.aMundo(px, pz);
  return Math.hypot(p.x - q.x, p.z - q.z) < 1.3;
}
function pintarPisos() {
  const L = dondePisos(), ver = !!L && !mirador && !viendo;
  if (btnPisos.hidden === ver) btnPisos.hidden = !ver;
  if (!ver) return;
  const pulsa = !elevando && enPozo();
  if (pulsa && !btnPisos.classList.contains("pulsa")) { aviso("Elevador: elige a qué piso", 2600); abrirPisos(true); }
  btnPisos.classList.toggle("pulsa", pulsa);
  const nom = L.piso < 0 ? "Elevador" : mundo.GRAN.nombres[L.piso]; if (pisosActual.textContent !== nom) pisosActual.textContent = nom;
  btnPisos.querySelectorAll("[data-piso]").forEach((b) => { const act = +b.dataset.piso === L.piso; b.classList.toggle("activo", act); b.setAttribute("aria-current", act ? "true" : "false"); b.disabled = !!elevando; });
}
btnPisos.querySelectorAll("[data-piso]").forEach((b) => (b.onclick = () => { abrirPisos(false); irAPiso(+b.dataset.piso); }));
// compacto (13 dic 2026, César: en el celular ocupaba mucho): un botón con tu piso; al tocarlo o al pisar el elevador se abren los pisos
// y se vuelven a cerrar solos a los 8 s
const pisosActual = $("#pisos-actual"), pisosAbrir = btnPisos.querySelector(".pisos-abrir");
function abrirPisos(si) {
  btnPisos.classList.toggle("abierto", si); pisosAbrir.setAttribute("aria-expanded", si ? "true" : "false");
  clearTimeout(abrirPisos.t); if (si) abrirPisos.t = setTimeout(() => abrirPisos(false), 8000);
}
pisosAbrir.onclick = () => abrirPisos(!btnPisos.classList.contains("abierto"));
function irAPiso(n) {
  const L = dondePisos(); if (!L || elevando || recorrido.activo) return;
  if (n === L.piso) return aviso(`Ya estás en ${mundo.GRAN.nombres[n].toLowerCase()}`);
  activarAudio(); cerrarModal(); panelGestos.hidden = true;
  const G = L.G, [px, pz] = L.piso < 0 ? mundo.GRAN.entrada : mundo.GRAN.pozos[L.piso], p = G.aMundo(px, pz);
  aviso(`Ve al elevador para ir a ${mundo.GRAN.nombres[n].toLowerCase()}`, 2400);
  aro.visible = false;
  const llegar = () => {
    const [qx, qz] = mundo.GRAN.pozos[n], q = G.aMundo(qx, qz), y1 = mundo.GRAN.pisos[n];
    yo.llevar(true); magiaRecorrido();
    elevando = { t: 0, y0: yo.g.position.y, x0: yo.g.position.x, z0: yo.g.position.z, x1: q.x, z1: q.z, y1, sube: n > L.piso, n, G };   // L.piso -1: el pozo de la entrada
  };
  // cerca del elevador vas derecho (en el mismo piso no hay nada en medio); lejos, por la ruta de siempre
  const yp = yo.g.position;
  if (Math.hypot(yp.x - p.x, yp.z - p.z) < 14) { yo.camino = [{ x: p.x, z: p.z }]; yo.alLlegar = llegar; yo.correrCamino = false; } else yo.irA({ x: p.x, z: p.z }, llegar);
}
function elevar(dt) {
  if (!elevando) return;
  const e = elevando, p = yo.g.position; e.t += dt;
  const s = (k) => k * k * (3 - 2 * k);
  if (e.t < 0.9) p.y = e.y0 + s(e.t / 0.9) * (e.sube ? 1.4 : 0.9);                       // te elevas un poco en el pozo
  else if (!e.salto) { e.salto = true; const f = $("#destello"); f.classList.remove("on", "dorado"); void f.offsetWidth; f.classList.add("on", "dorado"); }
  if (e.t >= 1.15 && !e.llego) { e.llego = true; p.set(e.x1, e.y1 + (e.sube ? 1.2 : 1.6), e.z1); }   // en el destello cambias de piso
  if (e.llego) p.y = e.y1 + (1 - s(Math.min(1, (e.t - 1.15) / 0.9))) * (e.sube ? 1.2 : 1.6);       // y bajas suave en el otro pozo
  if (e.t > 2.1) { p.y = e.y1; yo.llevar(false); elevando = null; aviso(`${e.G.m.nombre} · ${mundo.GRAN.nombres[e.n]}`); }
}
let avisoSalGran = false;
function aterrizajeGran(G) {
  for (const lx of [-25, -23, -27, -21]) for (const lz of [-2.5, 1, -6, 4, -9]) {
    const q = G.aMundo(lx, lz);
    if (!choca(q.x, q.z, mundo.solidos) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([u, v]) => !choca(q.x + u, q.z + v, mundo.solidos))) return { x: q.x, z: q.z, y: mundo.altura(q.x, q.z) };
  }
  const q = G.aMundo(-24, -2.5); return { x: q.x, z: q.z, y: mundo.altura(q.x, q.z) };
}
function revisarSalienteGran() {
  if (mirador || elevando || yo.vuelo || viendo) return;
  const p = yo.g.position, s = enSalienteGran(p.x, p.z, p.y);
  if (!s) { if (zona?.L?.piso !== 2) avisoSalGran = false; return; }
  if (!avisoSalGran && s.k > 0.2) { avisoSalGran = true; aviso("Camina hasta la punta y suéltate", 3600); }
  if (s.k > 0.86 && yo.andando) {
    activarAudio(); cerrarModal(); panelGestos.hidden = true; aro.visible = false;
    const d = { x: -s.G.cos, z: s.G.sin };   // hacia afuera del costado izquierdo
    if (!recorrido.saltar(d, aterrizajeGran(s.G))) return;
    mirador = { libre: 4 }; cam.yaw = Math.atan2(d.x, d.z) + Math.PI + 0.75; cam.pitch = 0.55; enRecorrido(true);
  }
}

// Bailar y saludar solos (13 dic 2026, César: "vamos a quitar la opción de gestos... pero sí se activan cuando deben"):
// - en una pista con DJ o una terraza en fiesta, si te quedas quieto 1 s bailas (y los de cerca llegan a bailar contigo);
//   al caminar dejas de bailar y, quieto otra vez dentro del aro, vuelves a bailar (13 dic 2026, César);
// - si llevas 5 s quieto y alguien está a menos de 5 m, lo saludas (a cada persona una sola vez y no más de una vez cada 25 s);
//   si esa persona está parada, te regresa el saludo.
const posRecorte = new THREE.Vector3();
let quietoT = 0, ultimoSaludo = -1e9;
const saludadas = new WeakSet();
function conducta(dt, dir) {
  const enMusica = musica.aqui.dentro || musicaPant;
  if (yo.bailando() && !enMusica) { clearTimeout(tBaile); yo.expresion = null; yo.anim?.poner("Quieto", { fundido: 0.5 }); }   // se acabó la fiesta
  const libre = !dir && !yo.camino.length && !yo.andando && !viendo && !mirador && !elevando && !yo.vuelo && !yo.llevado && !recorrido.activo && !!yo.anim && !milagro.levita && !vr.activo;
  if (!libre || yo.expresion) { quietoT = 0; return; }
  quietoT += dt;
  if (enMusica) { if (quietoT >= 1) { quietoT = 0; bailar("bailar"); } return; }
  if (quietoT < 5) return;
  if (performance.now() - ultimoSaludo < 25000) return;
  const p = yo.g.position; let quien = null, dm = 5;
  for (const b of gente.bots) {
    if (!b.anim || saludadas.has(b) || !b.g.visible) continue;
    const q = b.g.position, d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < dm && Math.abs(q.y - p.y) < 1.5) { dm = d; quien = b; }
  }
  if (!quien) return;
  saludadas.add(quien); ultimoSaludo = performance.now(); quietoT = 0;
  const q = quien.g.position; yo.g.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
  yo.expresar("Saludar");
  if (!quien.camino.length && !quien.baile && !quien.contempla && quien.anim.nombre !== "SentadoPiso") {
    quien.g.rotation.y = Math.atan2(p.x - q.x, p.z - q.z); quien.espera = Math.max(quien.espera, 2.8);
    setTimeout(() => quien.anim.poner("Saludar", { fundido: 0.3, alTerminar: () => quien.anim.poner("Quieto", { fundido: 0.4 }) }), 450);
  }
}

// sentado en el mirador: de vez en cuando pasan palomas volando enfrente o llega un colibrí a verte (de día)
function avesDelPanorama(dt) {
  if (!sentado() || !viendo.panorama) return;
  if ((viendo.tPaso -= dt) > 0) return;
  const p = yo.g.position, frente = { x: Math.sin(yo.g.rotation.y), z: Math.cos(yo.g.rotation.y) };
  const dia = ciclo.E.noche < 0.5;
  if (dia && viendo.n % 2 === 1) colibries.visitar(p, frente); else recorrido.pasan(p, frente);
  viendo.n++; viendo.tPaso = 14 + Math.random() * 10;
}

// ---------- ciclo ----------
let previo = performance.now();
function cuadro(ahora) {
  const dt = Math.min(0.05, (ahora - previo) / 1000); previo = ahora;
  renderer.info.reset();
  const t = ahora / 1000;
  const dir = vr.activo ? (mirador ? (vr.direccion(dt), null) : vr.direccion(dt)) : $("#modal").hidden && !mirador ? direccion() : null;
  if (dir) aro.visible = false;
  yo.update(dt, dir, t);
  gente.bailarCon(yo.g.position, yo.bailando());
  milagro.update(dt, t);
  ciclo.update(dt, t, milagro.brillo);
  { const E = ciclo.E; luz.cielo(E.hor, E.medio, E.alto, E.noche > 0.6 ? ciclo.dirLuna : ciclo.dirSol, E.sol, dt); hemi.intensity *= HEMI_K; }
  mariposas.update(dt, t, ciclo.E.noche, milagro);
  volarEnMilagro();
  colibries.update(dt, t, yo.g, ciclo.E.noche);
  pintarReloj();
  gente.update(dt, t, yo.g.position, milagro.levita);
  anfitrionas.update(dt, t, yo.g.position);
  bienvenida.update(dt, yo.g.position);
  revisarAurora();
  venados.update(dt, yo.g.position, milagro.levita);
  fauna.update(dt, yo.g.position, milagro.levita);
  mapaches.update(dt, yo.g.position, yo.corre);
  pantallasAgenda();
  palomas.update(dt, yo.g.position, milagro.levita);
  // cerca de una casa de 3 pisos, de vez en cuando llegan de repente unas palomas a su azotea (de noche, sin colibríes, más seguido)
  { const p = yo.g.position, G = mundo.grandes.find((G) => Math.hypot(p.x - G.x, p.z - G.z) < 45);
    if (G && !milagro.levita) { visitaPalomas -= dt; if (visitaPalomas <= 0) { palomas.visita(G.posaderos); visitaPalomas = ciclo.E.noche > 0.6 ? 25 + Math.random() * 30 : 60 + Math.random() * 70; } }
    else visitaPalomas = Math.min(visitaPalomas, 8 + Math.random() * 10); }
  recorrido.update(dt, t);
  revisarSaliente();
  revisarSalienteGran();
  elevar(dt);
  // pasos(dt);   // (11 dic 2026, César: el sonido de los pasos no checaba con el caminar: se quitó)
  pintarPisos();
  avesDelPanorama(dt);
  if (mirador && !recorrido.activo) enRecorrido(false);
  if (!mirador) cambiarZona(mundo.zonaDe(yo.g.position.x, yo.g.position.z, yo.g.position.y));
  musica.update(dt, t, yo.g.position, zona, reloj.mexico(), ciclo.E.noche, !!vgPt || !!miPt || paginaAbierta() || musicaPant);
  reflectores.update(dt, t, ciclo.E.noche);
  camera.getWorldPosition(posRecorte); recorte.update(posRecorte);
  conducta(dt, dir);
  mundo.interior.alumbrar(zona?.L && !zona.L.gran ? zona.L : null, dt);   // luz cálida y haz del tragaluz solo en el local donde estás
  revisarAsiento();
  if (vr.activo) { vr.colocar(dt); camera.getWorldPosition(mundo.cielo.position); ponerSol(yo.g.position); } else colocarCamara(dt);
  mundo.animar(t, dt, yo.g.position, camera, vr.activo ? 6 : 12);   // en VR las pantallas a 6 cuadros por segundo (subir su imagen cuesta)
  repartirAnimados(dt);
  if (!vr.activo) calidadAuto(dt);
  if (aro.visible) aro.rotation.z += dt * 2;
  sonidos(dt);
  conferenciaYT(dt);
  voz.update(dt);
  // (13 dic 2026) las posiciones de los ~5 mil objetos se calculan una vez por cuadro: con la sombra de contacto la escena se
  // dibuja dos veces y three las recalculaba en cada pase (~2 ms cada vez)
  scene.matrixWorldAutoUpdate = true; scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false;
  if (renderer.xr.isPresenting) renderer.render(scene, camera); else luz.render();
  scene.matrixWorldAutoUpdate = true;
  if (medidor) {
    cuadros++; tMed += dt;
    if (tMed > 0.5) {
      const i = renderer.info.render, mem = renderer.info.memory;
      medidor.textContent = `${Math.round(cuadros / tMed)} fps · ${N_GENTE + 1} personas · ${i.calls} dibujos · ${Math.round(i.triangles / 1000)}k triángulos · ${mem.textures} texturas · ${mundo.locales.filter((L) => L.listo).length}/20 locales armados${sombras ? " · sombras" : ""}`;
      cuadros = 0; tMed = 0;
    }
  }
}
renderer.setAnimationLoop(cuadro);
// ---------- pantalla de entrada: no se quita hasta que llegan los modelos (así no se ven las figuras de bloques) ----------
{
  const barra = $("#carga-barra"), frase = $("#carga-frase");
  const FRASES = ["Despertando al árbol de la vida…", "Llamando a los venados guardianes…", "Encendiendo las pantallas…", "Abriendo el muelle…", "Preparando el Summit…"];
  let k = 0; const giro = setInterval(() => { frase.textContent = FRASES[++k % FRASES.length]; }, 2200);
  let pedidos = 0, listos = 0, avance = 0;
  THREE.DefaultLoadingManager.onStart = (u, l, t) => { pedidos = Math.max(pedidos, t); };
  THREE.DefaultLoadingManager.onProgress = (u, l, t) => { listos = l; pedidos = Math.max(pedidos, t); };
  const pinta = setInterval(() => { const meta = pedidos ? Math.min(0.95, listos / pedidos) : 0.1; avance += (meta - avance) * 0.2; barra.style.transform = `scaleX(${avance.toFixed(3)})`; }, 100);
  const todo = Promise.all([vestido, mundo.arbol.listo, mundo.piezasListas, venados.listo, fauna.listo, mapaches.listo, palomas.listo, ...PERSONAJES.map((p) => personajes.cargar(p.id)), personajes.cargar("anfitriona")].map((p) => Promise.resolve(p).catch(() => null)));
  // con todo cargado se preparan de una vez los sombreadores de toda la escena (también lo que está lejos o escondido), bajo la
  // pantalla de carga: si no, cada material nuevo se compila al verlo por primera vez y el cuadro se traba (en el visor de VR
  // esos tirones se veían como parpadeos en blanco; 13 dic 2026)
  const compilar = () => Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  Promise.race([todo, new Promise((r) => setTimeout(r, 30000))]).then(compilar).then(() => {
    barra.style.transform = "scaleX(1)";
    setTimeout(() => {
      clearInterval(giro); clearInterval(pinta);
      $("#cargando").classList.add("fuera"); mostrarVR();
      recepcion.hecho.then((r) => {
        const sigue = () => despuesRecepcion(r);
        if (!miPersonaje) setTimeout(() => { if ($("#modal").hidden) { trasPersonaje = sigue; elegirPersonaje(true); } else sigue(); }, 700); else setTimeout(sigue, 500);
      });
    }, 350);
  });
}
setTimeout(() => $(".ayuda").classList.add("fuera"), 9000);   // la ayuda se va sola para no tapar los letreros
if (prueba) window.__wc = { recorte, musica, reflectores, get audio() { return audio; }, mapaches, metricas, bienvenida, transportar, ciclo, milagro, colibries, reloj, mundo, yo, cam, gente, anfitrionas, venados, fauna, palomas, recorrido, personajes, luz, renderer, vr, mostrarVR, hemiK: (k) => (HEMI_K = k), contacto, verProducto, catalogo, micrositio, chat: chatIsla, editorArreglo, verCartel, get audioActivo() { return audioActivo; } };

// Sin zoom en el celular (11 dic 2026, César: "a veces cuando avanzo en el celular me hace zoom"): Safari ignora
// user-scalable=no, así que se frena el pellizco (dos dedos, p. ej. joystick + girar cámara) y el doble toque.
["gesturestart", "gesturechange", "gestureend"].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
document.addEventListener("touchmove", (e) => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });
{ let ultimo = 0;
  document.addEventListener("touchend", (e) => {
    const t = Date.now();
    if (t - ultimo < 300 && !e.target.closest("input, textarea, select, [contenteditable]")) e.preventDefault();   // doble toque = zoom
    ultimo = t;
  }, { passive: false }); }
