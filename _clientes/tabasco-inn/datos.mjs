import fs from "node:fs";
const ps = JSON.parse(fs.readFileSync("gothru.json", "utf8"));
const mapa = JSON.parse(fs.readFileSync("mapa.json", "utf8"));
const ok = new Set(Object.keys(mapa).map(Number));
// menú del recorrido original (nombre, escena, theta, phi)
const MENU = [
  ["Habitaciones", [["Sencilla", 44839626, 343.89, -13.99], ["Doble", 44839637, 4.06, -18.21], ["Junior Suite", 44839635, 19.96, -13.92]]],
  ["Salones", [["Carrizal", 44839825, 346.64, -12.4], ["Astapa", 44839769, 356.15, -8.16], ["Nance", 44839802, 0.4, -8.92], ["Jalapa", 44839794, 182.34, -4.21], ["Cacao", 44839797, 4.67, -16.39], ["Jahuacapa", 44839798, 332.16, -8.38], ["Gran Salón 1", 44839703, 326.56, -9.58], ["Gran Salón 2", 44839779, 306, -8.15], ["Mango", 44839677, 312.97, -10.31], ["Grijalva", 46810299, 356.01, -1.18], ["Usumacinta", 46810294, 359.79, -2.25]]],
  ["Locaciones", [["Exterior", 44839731, 351.14, 4.72], ["Recepción", 44839601, 81.23, 2.31], ["Piso 3", 44839648, 88.49, -3.04], ["Terraza", 44839831, 30.99, -10.01], ["Ganesha", 44839742, 342.39, -3.65], ["Souvenirs", 44839756, 353.43, -14.61]]],
  ["Restaurante", 44839661, 6.93, -4.2],
  ["Lungo cafetería", 44839853, 357.21, -1.79],
];
const lugares = [];
const menu = MENU.map(g => Array.isArray(g[1])
  ? { g: g[0], items: g[1].map(([n, id, h, v]) => (lugares.push({ n, id, h, v }), { n, id: String(id), h, v })) }
  : (lugares.push({ n: g[0], id: g[1], h: g[2], v: g[3] }), { n: g[0], id: String(g[1]), h: g[2], v: g[3] }));
const byId = Object.fromEntries(ps.map(p => [p.id, p]));
// zona de cada escena = el lugar con nombre más cercano por pasos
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
  titulo: "Hotel Tabasco Inn",
  sub: "Recorre sus habitaciones, salones, restaurante y terraza", // texto de la entrada
  logo: "logo.jpg", color: "#3f8a17", // color del QR para imprimir
  corto: "https://vorticevr.mx/tabascoinn", // link corto (CORTOS en worker.js)
  inicio: { id: "44839731", h: img(44839731, 351.14), v: 4.72 },
  whatsapp: { tel: "529934740594", msg: "¡Bienvenido a Tabasco Inn! Disfruta este recorrido virtual por nuestras instalaciones. Si deseas reservar, escríbenos por WhatsApp.", boton: "Reservar", reservar: "Hola, vi el recorrido virtual del hotel y quiero información para reservar." },
  mapa: { lat: prom("lat"), lng: prom("lng"), place: "ChIJW5k9KT3Y7YURc_16rJF90Eg" }, // Ver en Google Maps: la ficha del negocio (Place ID de GoThru) o el centro de las fotos
  fotos: "e/", // el visor nuevo usa las fotos editadas (sin personas ni la cámara), en R2 recorridos/tabasco-inn/editadas/
  realce: { brillo: 1.06, contraste: 0.35, saturacion: 1.2, negro: 0.04 }, // color de las fotos en el visor (?realce=0 lo apaga)
  guia: ["Exterior", "Recepción", "Junior Suite", "Gran Salón 1", "Restaurante", "Lungo cafetería", "Terraza"], // recorrido guiado
  menu, escenas,
};
fs.mkdirSync(process.argv[2], { recursive: true });
fs.writeFileSync(process.argv[2] + "/tour.json", JSON.stringify(tour));
console.log(Object.keys(escenas).length, "escenas;", Object.values(escenas).filter(e => !e.z).length, "sin zona");
