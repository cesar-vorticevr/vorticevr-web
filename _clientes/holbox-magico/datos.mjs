import fs from "node:fs";
const ps = JSON.parse(fs.readFileSync("gothru.json", "utf8"));
const mapa = JSON.parse(fs.readFileSync("mapa.json", "utf8"));
const ok = new Set(Object.keys(mapa).map(Number));
// GoThru no trae menú en este recorrido: nombres propuestos por Vórtice VR (h = ángulo de la foto, 0 = centro)
const MENU = [
  ["Playa", [["Llegada", 45840153, 0, -5], ["Playa", 45840172, 0, -5], ["Camastros", 45840184, 0, -8], ["Hamacas", 45840162, 0, -10], ["Letrero", 45840220, 0, -5]]],
  ["Palapas", [["Palapas", 45840156, 0, -8], ["Camas balinesas", 45840165, 0, -10], ["Cabaña", 45840170, 0, -8], ["Palapa frente al mar", 45840216, 0, -8]]],
  ["Restaurante", 45840189, 0, -8],
  ["En el mar", [["El agua", 45840175, 0, -10], ["Mar adentro", 45840177, 0, -10]]],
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
const geo = ps.filter(p => p.latlong), prom = k => +(geo.reduce((a, p) => a + p.latlong[k], 0) / geo.length).toFixed(6);
const tour = {
  titulo: "Holbox Mágico",
  sub: "Beach club en Holbox, Quintana Roo",
  logo: "logo.jpg", color: "#e0157a",
  corto: "https://vorticevr.mx/holboxmagico", // link corto (CORTOS en worker.js)
  mapa: { lat: prom("lat"), lng: prom("lng"), place: "ChIJ4ZwUNQCNTY8R1L23n7x9ZGA" }, // Ver en Google Maps: la ficha del negocio (Place ID de GoThru) o el centro de las fotos
  fotos: "p/",
  realce: { brillo: 1.04, contraste: 0.3, saturacion: 1.12, negro: 0.03 },
  inicio: { id: "45840153", h: 0, v: -5 },
  guia: ["Llegada", "Palapas", "Camas balinesas", "Hamacas", "Cabaña", "Playa", "Camastros", "El agua", "Restaurante", "Palapa frente al mar"],
  menu, escenas,
};
fs.mkdirSync(process.argv[2], { recursive: true });
fs.writeFileSync(process.argv[2] + "/tour.json", JSON.stringify(tour));
console.log(Object.keys(escenas).length, "escenas;", Object.values(escenas).filter(e => !e.z).length, "sin zona");
