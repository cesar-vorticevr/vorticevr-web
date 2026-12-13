import fs from "node:fs";
const ps = JSON.parse(fs.readFileSync("gothru.json", "utf8"));
const mapa = JSON.parse(fs.readFileSync("mapa.json", "utf8"));
const ok = new Set(Object.keys(mapa).map(Number));
// menú del recorrido original de GoThru (nombre, escena, theta = rumbo del mundo, phi)
const MENU = [
  ["Sala", 45886639, 192.11, -20.54],
  ["Habitaciones", [["Habitación 1", 45886651, 50.7, -4.71], ["Habitación 2", 45886657, 31.22, -7.53], ["Habitación 3", 45886664, 11.96, -9.15]]],
  ["Alberca", 45886634, 95.96, 3.23],
];
const lugares = [];
const menu = MENU.map(g => Array.isArray(g[1])
  ? { g: g[0], items: g[1].map(([n, id, h, v]) => (lugares.push({ n, id }), { n, id: String(id), h, v })) }
  : (lugares.push({ n: g[0], id: g[1] }), { n: g[0], id: String(g[1]), h: g[2], v: g[3] }));
const byId = Object.fromEntries(ps.map(p => [p.id, p]));
const zona = {};
const q = lugares.map(l => [l.id, l.n]);
for (const [id, n] of q) zona[id] = n;
while (q.length) {
  const [id, n] = q.shift();
  for (const l of byId[id]?.links || []) if (ok.has(l.id) && zona[l.id] === undefined) { zona[l.id] = n; q.push([l.id, n]); }
}
const r1 = x => Math.round(x * 10) / 10;
const escenas = {};
for (const p of ps) {
  if (!ok.has(p.id)) continue;
  escenas[p.id] = { n: r1(p.north_angle), z: zona[p.id] || "", l: p.links.filter(l => ok.has(l.id)).map(l => [String(l.id), r1(((l.angle + p.north_angle) % 360 + 360) % 360)]) };
}
const img = (id, h) => r1((((h - (byId[id]?.north_angle || 0)) % 360) + 360) % 360);
for (const g of menu) for (const it of g.items || [g]) it.h = img(it.id, it.h);
const geo = ps.filter(p => p.latlong), prom = k => +(geo.reduce((a, p) => a + p.latlong[k], 0) / geo.length).toFixed(6);
const tour = {
  titulo: "Casa Luhá",
  sub: "Casa vacacional: recorre su sala, sus habitaciones y la alberca",
  logo: "logo.jpg", color: "#c38a45",
  corto: "https://vorticevr.mx/casaluha", // link corto (CORTOS en worker.js)
  fotos: "p/",
  realce: { brillo: 1.04, contraste: 0.3, saturacion: 1.1, negro: 0.03 },
  inicio: { id: "45886634", h: img(45886634, 6.68), v: 0.97 },
  whatsapp: { tel: "529841574733", msg: "¡Bienvenidos a Casa Luhá!", boton: "Reservar", reservar: "¡Hola! Vi el recorrido virtual de Casa Luhá. ¿Qué fechas tienen disponibles?" },
  mapa: { lat: prom("lat"), lng: prom("lng"), place: "ChIJMaPOgtYvTI8Rfkp_xN4gEaY" }, // Ver en Google Maps: la ficha del negocio (Place ID de GoThru) o el centro de las fotos
  guia: ["Alberca", "Sala", "Habitación 1", "Habitación 2", "Habitación 3"],
  menu, escenas,
};
fs.mkdirSync(process.argv[2], { recursive: true });
fs.writeFileSync(process.argv[2] + "/tour.json", JSON.stringify(tour));
console.log(Object.keys(escenas).length, "escenas;", Object.values(escenas).filter(e => !e.z).length, "sin zona");
