// Arma recorridos/<nombre>/tour.json de un recorrido importado de GoThru (tools/importar-gothru.mjs).
//   node tools/tour-gothru.mjs <nombre>
// Lee _clientes/<nombre>/: gothru.json, mapa.json, info.json (lo que trajo GoThru) y extra.json (lo nuestro):
//   { titulo, sub, color, corto, place (Place ID de Google), realce, guia, whatsapp (reemplaza o false),
//     menu: [{ n, id, h, v } | { g, items }] si GoThru no trae; ahí h es el ángulo de la foto (0 = centro) }
// Convención de GoThru: en el menú, theta es el rumbo del mundo; en las flechas, angle + north_angle.
import fs from "node:fs"; import path from "node:path";
const nombre = process.argv[2];
if (!nombre) { console.error("Uso: node tools/tour-gothru.mjs <nombre>"); process.exit(1); }
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const CLI = path.join(RAIZ, "_clientes", nombre);
const lee = (f, d) => fs.existsSync(path.join(CLI, f)) ? JSON.parse(fs.readFileSync(path.join(CLI, f), "utf8")) : d;
const ps = lee("gothru.json"), mapa = lee("mapa.json"), info = lee("info.json", {}), extra = lee("extra.json", {});
const ok = new Set(Object.keys(mapa).map(Number));
const byId = Object.fromEntries(ps.map(p => [p.id, p]));
const r1 = x => Math.round(x * 10) / 10;
const img = (id, h) => r1((((h - (byId[id]?.north_angle || 0)) % 360) + 360) % 360);

// menú: el nuestro (ángulo de la foto) o el de GoThru (rumbo del mundo → ángulo de la foto)
const propio = !!extra.menu;
const menu = JSON.parse(JSON.stringify(extra.menu || info.menu || [])).filter(g => (g.items || [g]).every(i => ok.has(+i.id)));
if (!propio) for (const g of menu) for (const it of g.items || [g]) it.h = img(it.id, it.h);
// sin menú: "Vistas" con hasta 10 escenas repartidas en el orden de GoThru, para que Lugares y Guiado tengan algo
if (!menu.length) {
  const sec = ps.filter(p => ok.has(p.id)).sort((x, y) => (x.sequence || 0) - (y.sequence || 0));
  const k = Math.min(10, sec.length), pick = [...new Set(Array.from({ length: k }, (_, i) => sec[Math.round(i * (sec.length - 1) / Math.max(1, k - 1))]))];
  menu.push({ g: "Vistas", items: pick.map((p, i) => ({ n: `Vista ${i + 1}`, id: String(p.id), h: 0, v: 0 })) });
}
const lugares = menu.flatMap(g => g.items || [g]);

// zona de cada escena = el lugar con nombre más cercano por pasos
const zona = {}, q = lugares.map(l => [+l.id, l.n]);
for (const [id, n] of q) if (zona[id] === undefined) zona[id] = n;
while (q.length) {
  const [id, n] = q.shift();
  for (const l of byId[id]?.links || []) if (ok.has(l.id) && zona[l.id] === undefined) { zona[l.id] = n; q.push([l.id, n]); }
}
const escenas = {};
for (const p of ps) if (ok.has(p.id))
  escenas[p.id] = { n: r1(p.north_angle), z: zona[p.id] || "", l: (p.links || []).filter(l => ok.has(l.id)).map(l => [String(l.id), r1(((l.angle + p.north_angle) % 360 + 360) % 360)]) };

const geo = ps.filter(p => p.latlong && Math.abs(p.latlong.lat) + Math.abs(p.latlong.lng) > 0.01);   // sin GPS GoThru pone 0,0
const prom = k => +(geo.reduce((a, p) => a + p.latlong[k], 0) / geo.length).toFixed(6);
const ini = extra.inicio || info.inicio;
const wa = extra.whatsapp === false ? null : extra.whatsapp || info.whatsapp;
const tour = {
  titulo: extra.titulo || info.titulo,
  sub: extra.sub || "Recórrelo como si estuvieras ahí",
  logo: "logo.jpg", color: extra.color || "#8b3fd6",
  ...(extra.corto ? { corto: extra.corto } : {}),
  fotos: "p/",
  realce: extra.realce || { brillo: 1.04, contraste: 0.3, saturacion: 1.1, negro: 0.03 },
  inicio: { id: String(ini.id), h: extra.inicio ? ini.h : img(+ini.id, ini.h), v: ini.v },
  ...(wa ? { whatsapp: { tel: wa.tel, msg: wa.msg || "", boton: wa.boton || "Reservar", reservar: wa.reservar || `Hola, vi el recorrido virtual de ${extra.titulo || info.titulo} y quiero más información.` } } : {}),
  ...(geo.length || extra.place ? { mapa: { ...(geo.length ? { lat: prom("lat"), lng: prom("lng") } : {}), ...(extra.place ? { place: extra.place } : {}) } } : {}),
  ...(extra.guia ? { guia: extra.guia } : {}),
  ...((extra.links || info.links || []).length ? { links: extra.links || info.links } : {}),
  menu, escenas,
};
const sal = path.join(RAIZ, "recorridos", nombre);
fs.mkdirSync(sal, { recursive: true });
fs.writeFileSync(path.join(sal, "tour.json"), JSON.stringify(tour));
console.log(`${tour.titulo}: ${Object.keys(escenas).length} escenas, ${lugares.length} lugares, ${Object.values(escenas).filter(e => !e.z).length} sin zona`);
