// Espacios en renta del Wellness Business Summit, sus paquetes y el croquis (13 dic 2026, César: "debo de poder ver un croquis de
// los espacios y también verlos por categorías y lo que incluye de publicidad cada uno... sin decir cuánto, que mande al contacto").
// Lo usan la página pública «Expón tu marca» (exponer/), el panel (panel/) y Aurora en la isla. Sin three.js: se carga rápido.
// Coordenadas medidas en la isla (mundo.js: locales y grandes pabellones; x al oriente, z al sur). Si se mueven los locales en
// mundo.js, hay que volver a medirlas (en la isla con ?prueba: __wc.mundo.locales y __wc.mundo.grandes).
// Precios tentativos al mes (NO se muestran; van aquí para el equipo): básico 3,000, Pro 5,000, terraza 7,000; gran pabellón a cotizar.

export const PAQUETES = {
  basico: {
    nombre: "Local de galería", corto: "Galería", color: "#5f8f5a", orden: 1,
    lema: "Tu tienda en el corazón del Summit",
    resumen: "Un local de un piso en las galerías curvas que rodean el paseo, con la puerta hacia el árbol de la vida.",
    medidas: "Local de 9.6 × 7.6 m",
    incluye: [
      ["Fachada", "Fachada de caliza hasta el techo con tu puerta, tu logo en medallón, una pantalla 16:9 y dos verticales 9:16."],
      ["Adentro", "Pantalla principal en nicho iluminado, vitrina de hasta 50 productos (o doble vitrina de 100), galería de imágenes o pared de videos: tú eliges el arreglo."],
      ["Página de la marca", "Catálogo con buscador y categorías, galería, videos, agenda y contacto, a un toque desde cualquier parte de la isla y con enlace directo para tus redes."],
      ["Presentaciones", "1 presentación a la semana en tu local, anunciada en la agenda del Summit y en las pantallas de la isla."],
      ["Contactos e informes", "La tarjeta de cada visitante que entra (con su permiso), buzón para que te escriban e informes de visitas, tiempo y lo que más interesa."],
    ],
  },
  pro: {
    nombre: "Local Pro", corto: "Pro", color: "#a8813e", orden: 2,
    lema: "Más espacio, escenario propio y presencia en toda la isla",
    resumen: "Local amplio en la galería del poniente, con mini escenario y bancas para dar charlas y demostraciones.",
    medidas: "Local de 11 × 6.4 m con mini escenario",
    incluye: [
      ["Todo lo del local de galería", "Fachada con pantalla y verticales, vitrina, galería, página de la marca, contactos e informes."],
      ["Mini escenario", "Escenario de media luna con bancas curvas: la gente se sienta a ver tus presentaciones y tu pantalla."],
      ["Más pantallas", "Pantalla en la fachada, 3 videos en la pared en lugar de 2 y una galería más grande."],
      ["Patrocinadores", "Tu marca rota en las pantallas de patrocinadores: la llegada a la playa, las pistas con DJ y el proscenio del Auditorio WBS y del Escenario Wellness."],
      ["Presentaciones", "1 presentación a la semana en tu local y 1 al mes en el Escenario Wellness."],
    ],
  },
  terraza: {
    nombre: "Pabellón con terraza", corto: "Terraza", color: "#3f7d5c", orden: 3,
    lema: "Dos niveles, terraza con vista y fiesta propia",
    resumen: "Pabellón en el círculo del paseo: el local Pro abajo y arriba una terraza de teca a 6 m con su propia pantalla, cojines y pérgola.",
    medidas: "Local Pro + terraza a 6 m de altura",
    incluye: [
      ["Todo lo del local Pro", "Mini escenario, más pantallas, vitrina, galería, página de la marca, contactos e informes."],
      ["Terraza", "Terraza con barandal abierto, pérgola, cojines para sentarse y la «Pantalla de la terraza», que se ve desde el paseo. Es su propia zona: ahí solo suena tu video."],
      ["Fiesta con DJ", "Tu terraza se puede programar con DJ y música para hacer fiesta en tus horarios."],
      ["Agenda del Summit", "La pantalla con la agenda del Summit va en la pared de atrás de tu pabellón: todos se detienen a verla."],
      ["Patrocinadores con prioridad", "Sales antes y más seguido en las pantallas de patrocinadores de la playa, las pistas y los escenarios."],
      ["Presentaciones", "2 presentaciones a la semana en tu local o tu terraza y 1 al mes en el Auditorio WBS."],
    ],
  },
  gran: {
    nombre: "Gran pabellón de 3 pisos", corto: "Gran pabellón", color: "#5b4f9a", orden: 4, cotizacion: true,
    lema: "Patrocinador principal del Summit",
    resumen: "El edificio más grande de la isla, en los jardines de afuera: planta baja, salón de experiencia y terraza, con escalinata imperial y elevador.",
    medidas: "18 × 14 m, 3 pisos",
    incluye: [
      ["Planta baja · Galería del agua", "Espejo de agua con árbol de luz, pantalla en muro curvo, vitrina en 3 islas con productos flotando y galería en 6 marcos de oro."],
      ["Piso 2 · Salón de experiencia", "Pantalla curva grande, gradas con cojines para presentaciones, tríptico de videos y segunda vitrina (hasta 100 productos)."],
      ["Terraza", "Pasto, pérgola, cojines y su pantalla, con fiesta con DJ en tus horarios."],
      ["Fachada y costados", "Pantalla 16:9 y dos verticales al frente, pantallas en los costados y atrás, y tu logo en medallones."],
      ["Patrocinador principal", "Primero en todas las pantallas de patrocinadores y en el Auditorio WBS, y agenda de presentaciones a la medida."],
    ],
  },
};
export const ORDEN_PAQUETES = Object.keys(PAQUETES).sort((a, b) => PAQUETES[a].orden - PAQUETES[b].orden);

// zona de cada espacio (para buscarlo y para el letrero)
const ZONAS = { N: "Galería del norte", O: "Galería del oriente", P: "Galería del poniente", T: "Pabellones con terraza", G: "Jardines de afuera" };
function zona(e) {
  if (e.tipo === "gran") return "G";
  if (e.tipo === "terraza") return "T";
  return Math.abs(e.z) > Math.abs(e.x) ? "N" : e.x > 0 ? "O" : "P";
}
const MEDIDOS = [
  ["sal", "basico", -12.7, -68.6, 0.18], ["aroma", "basico", -23.3, -65.8, 0.34], ["pulso", "basico", -33.3, -61.3, 0.5], ["sueno", "basico", 12.7, -68.6, -0.18], ["agua", "basico", 23.3, -65.8, -0.34], ["hoja", "basico", 33.3, -61.3, -0.5],
  ["fruta", "basico", 68.6, -12.7, -1.39], ["eco", "basico", 65.8, -23.3, -1.23], ["brisa", "basico", 61.3, -33.3, -1.07], ["libro", "basico", 68.6, 12.7, -1.75], ["fibra", "basico", 65.8, 23.3, -1.91], ["semilla", "basico", 61.3, 33.3, -2.07],
  ["huerto", "pro", -68.6, 12.7, 1.75], ["rueda", "pro", -65.8, 23.3, 1.91], ["telar", "pro", -61.3, 33.3, 2.07], ["tropico", "pro", -68.6, -12.7, 1.39], ["copal", "pro", -65.8, -23.3, 1.23], ["hamaca", "pro", -61.3, -33.3, 1.07],
  ["bosque", "terraza", 52.3, 48, -2.31], ["yoga", "terraza", 37.1, 60.5, -2.59], ["raiz", "terraza", 19, 68.4, -2.87], ["miel", "terraza", -19, 68.4, 2.87], ["barro", "terraza", -37.1, 60.5, 2.59], ["lino", "terraza", -52.3, 48, 2.31], ["paso", "terraza", 50.2, -50.2, -0.79], ["cacao", "terraza", -50.2, -50.2, 0.79],
  ["selva", "gran", 78.8, -78.8, -0.79], ["luna", "gran", -78.8, -78.8, 0.79], ["mar", "gran", -78.8, 78.8, 2.36], ["maiz", "gran", 78.8, 78.8, -2.36],
];
// número visible de cada espacio: letra de la zona y su orden de poniente a oriente (o de norte a sur)
export const ESPACIOS = (() => {
  const lista = MEDIDOS.map(([id, tipo, x, z, ry]) => ({ id, tipo, x, z, ry }));
  const porZona = {};
  lista.forEach((e) => { e.z0 = zona(e); (porZona[e.z0] ||= []).push(e); });
  Object.entries(porZona).forEach(([k, l]) => {
    l.sort((a, b) => (k === "O" || k === "P" ? a.z - b.z : Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x)));
    l.forEach((e, i) => { e.clave = `${k}${i + 1}`; e.zona = ZONAS[k]; });
  });
  return lista;
})();
export const espacio = (id) => ESPACIOS.find((e) => e.id === id) || null;

// ---------- croquis en SVG (norte arriba) ----------
const COSTA = (a) => 120 + 34 * Math.sin(a) ** 2 + 3 * Math.sin(3 * a + 0.7) + 2 * Math.cos(5 * a);   // la misma de mundo.js
const TAM = { basico: [9.6, 7.6], pro: [11, 8], terraza: [12, 9], gran: [18, 14] };
// estado: (e) => "libre" | "ocupado" | "mio" | "pendiente"; sel: id seleccionado; filtro: paquete o null
export function croquis({ estado = () => "libre", sel = null, filtro = null, etiquetas = true, nombre = null } = {}) {
  const pts = []; for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2, r = COSTA(a); pts.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`); }
  const lugar = (x, z, txt, cls = "") => `<text class="cq-lugar ${cls}" x="${x}" y="${z}">${txt}</text>`;
  const esp = ESPACIOS.map((e) => {
    const [w, h] = TAM[e.tipo], st = estado(e), fuera = filtro && filtro !== e.tipo;
    const giro = (-e.ry * 180) / Math.PI, n = nombre ? nombre(e) : "";
    return `<g class="cq-esp ${e.tipo} ${st}${e.id === sel ? " sel" : ""}${fuera ? " fuera" : ""}" data-esp="${e.id}" transform="translate(${e.x} ${e.z})" tabindex="0" role="button" aria-label="${e.clave} · ${PAQUETES[e.tipo].nombre}${n ? " · " + n : ""}">
      <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="1.6" transform="rotate(${giro.toFixed(1)})" style="--c:${PAQUETES[e.tipo].color}"/>
      ${etiquetas ? `<text class="cq-clave" y="1.6">${e.clave}</text>` : ""}</g>`;
  }).join("");
  return `<svg class="croquis" viewBox="-165 -175 330 360" role="img" aria-label="Croquis de la isla del Wellness Business Summit">
    <defs><radialGradient id="cq-mar" cx="50%" cy="50%" r="60%"><stop offset="60%" stop-color="#2f8fa6"/><stop offset="100%" stop-color="#1d5f74"/></radialGradient></defs>
    <rect x="-165" y="-175" width="330" height="360" fill="url(#cq-mar)"/>
    <polygon class="cq-isla" points="${pts.join(" ")}"/>
    <path class="cq-playa" d="M-70 112 Q0 140 70 112" />
    <circle class="cq-seto" r="90"/><circle class="cq-paseo" r="58"/>
    <circle class="cq-agua" r="30"/><circle class="cq-arbol-isla" r="20"/><circle class="cq-arbol" r="5"/>
    <path class="cq-aud" d="M-36 -138 A36 36 0 0 0 36 -138 Z"/><rect class="cq-pantalla" x="-16" y="-141" width="32" height="2.4"/>
    <circle class="cq-spot" cx="94" cy="34" r="12"/>
    <rect class="cq-muelle" x="-3" y="140" width="6" height="34" rx="2"/><circle class="cq-muelle" cx="0" cy="174" r="7"/>
    <circle class="cq-pista" cx="-30" cy="127" r="9"/><circle class="cq-pista" cx="-101" cy="0" r="8"/>
    ${lugar(0, 26, "Árbol de la vida")}${lugar(0, -150, "Auditorio WBS")}${lugar(94, 52, "Escenario Wellness")}${lugar(-30, 141, "Beach Club")}${lugar(-101, 14, "Jardín del sonido")}${lugar(14, 160, "Muelle · llegada", "izq")}
    <text class="cq-norte" x="148" y="-158">N ↑</text>
    ${esp}</svg>`;
}
// estilos del croquis (la página o el panel los ponen una vez)
export const CSS_CROQUIS = `
.croquis{width:100%;height:auto;display:block;border-radius:18px;touch-action:manipulation}
.croquis .cq-isla{fill:#cbb68a;stroke:#e9dcc3;stroke-width:2}
.croquis .cq-playa{fill:none;stroke:#efe2c4;stroke-width:10;opacity:.7}
.croquis .cq-seto{fill:#6f8f55;stroke:#56733f;stroke-width:1}
.croquis .cq-paseo{fill:#e7dcc6}
.croquis .cq-agua{fill:#4fb3c2}
.croquis .cq-arbol-isla{fill:#e7dcc6}.croquis .cq-arbol{fill:#c9a25a}
.croquis .cq-aud{fill:#e7dcc6;stroke:#c9a25a;stroke-width:1}
.croquis .cq-pantalla{fill:#1b1612}
.croquis .cq-spot{fill:#e7dcc6;stroke:#c9a25a;stroke-width:1}
.croquis .cq-muelle{fill:#9b7a52}
.croquis .cq-pista{fill:#efe6d4;stroke:#c9a25a;stroke-width:1}
.croquis .cq-lugar{font:600 6.2px Jost,system-ui,sans-serif;fill:#3b2f25;text-anchor:middle;paint-order:stroke;stroke:rgba(255,250,240,.75);stroke-width:2}
.croquis .cq-lugar.izq{text-anchor:start}
.croquis .cq-norte{font:700 9px Jost,system-ui,sans-serif;fill:#fff;text-anchor:end}
.croquis .cq-esp{cursor:pointer;outline:none}
.croquis .cq-esp rect{fill:var(--c);stroke:#fffaf0;stroke-width:1.2;transition:opacity .2s}
.croquis .cq-esp .cq-clave{font:700 4.6px Jost,system-ui,sans-serif;fill:#fff;text-anchor:middle;pointer-events:none}
.croquis .cq-esp.ocupado rect{fill:#8d8478;opacity:.75}
.croquis .cq-esp.pendiente rect{stroke:#e0943a;stroke-width:2;stroke-dasharray:2 1.2}
.croquis .cq-esp.mio rect{stroke:#ffd77a;stroke-width:2.4}
.croquis .cq-esp.fuera{opacity:.22}
.croquis .cq-esp:hover rect,.croquis .cq-esp:focus-visible rect{stroke:#ffd77a;stroke-width:2.2}
.croquis .cq-esp.sel rect{stroke:#fff;stroke-width:3}`;
