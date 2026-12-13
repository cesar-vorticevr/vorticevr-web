// Importa un recorrido de GoThru (tourmkr.com) a Vórtice VR.
//   node tools/importar-gothru.mjs <código tourmkr> <nombre>      p. ej. F1lWFhvjYx casa-luha
// Escribe _clientes/<nombre>/{gothru.json, info.json, mapa.json} y baja las fotos 8K y el logo a
// Documents/vorticevr-recorridos/<nombre>/ (fotos/<escena>.jpg, logo-gothru.*).
// Después: _clientes/<nombre>/extra.json (titulo, sub, place, corto, color, menu si GoThru no trae…) y
//   node tools/tour-gothru.mjs <nombre>   → recorridos/<nombre>/tour.json
//   node tools/procesar-recorrido.mjs cubos <fotos> _clientes/<nombre>/mapa.json <salida>
//   node tools/subir-recorrido.mjs <nombre> <salida>
import fs from "node:fs"; import path from "node:path"; import os from "node:os";
const [codigo, nombre] = process.argv.slice(2);
if (!codigo || !nombre) { console.error("Uso: node tools/importar-gothru.mjs <código tourmkr> <nombre>"); process.exit(1); }
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const CLI = path.join(RAIZ, "_clientes", nombre);
const FUERA = path.join(os.homedir(), "Documents", "vorticevr-recorridos", nombre);
fs.mkdirSync(CLI, { recursive: true }); fs.mkdirSync(path.join(FUERA, "fotos"), { recursive: true });

// Si el recorrido ya no es público ("Not Subscribed"), los datos salen del editor de GoThru (con la sesión del dueño,
// action oeditor_data de gothru.co/overlay_actions.php) y se guardan antes en _clientes/<nombre>/info.json; con --info se usan.
const previo = process.argv.includes("--info") ? JSON.parse(fs.readFileSync(path.join(CLI, "info.json"), "utf8")) : null;
const html = previo ? "" : await (await fetch("https://tourmkr.com/" + codigo)).text();
if (!previo && /<title>Not Subscribed/.test(html)) { console.error("GoThru dice Not Subscribed: saca info.json del editor y usa --info"); process.exit(1); }
const num = k => +(html.match(new RegExp(`"${k}":(\\d+)`)) || [])[1];
const user = previo?.user || num("user_id"), tour = previo?.tour || num("tour_id"), mod = previo?.mod || num("moderation_id");
const fp = previo ? { pano: { id: +previo.inicio.id }, theta: previo.inicio.h, phi: previo.inicio.v } : JSON.parse(html.match(/"first_pano":(\{"pano":\{[^}]*\}[^}]*\})/)[1]);
const titulo = previo?.titulo || (html.match(/"open_graph":\{"title":"([^"]*)"/) || html.match(/"title":"([^"]*)"/) || [])[1] || nombre;
// un objeto JSON que empieza en i (el "{" de después de la clave)
const objeto = i => { let d = 0, j = i; for (; j < html.length; j++) { if (html[j] === "{") d++; if (html[j] === "}" && !--d) break; } return JSON.parse(html.slice(i, j + 1)); };
const texto = v => (v && typeof v === "object" ? v.es || v.en || Object.values(v).find(Boolean) : v) || "";

// menú: grupos (con nombre y sin escena) e items (nombre + escena + theta/phi = rumbo del mundo)
let menu = previo?.menu || [], logo = previo?.logo || "";
const im = previo ? -1 : html.indexOf('"menu":{"widget"');
if (im >= 0) {
  const m = objeto(im + 7); logo = (m.logo || "").replace(/\\u002F/g, "/");
  const nodo = o => {
    if (!o || typeof o !== "object") return [];
    if (Array.isArray(o)) return o.flatMap(nodo);
    const n = texto(o.name || o.title), id = o.pano?.id || (typeof o.pano === "number" ? o.pano : 0);
    if (n && id) return [{ n, id: String(id), h: +o.theta || 0, v: +o.phi || 0 }];
    const hijos = Object.values(o).filter(x => x && typeof x === "object").flatMap(nodo);
    if (n && hijos.length && hijos.every(h => h.id)) return [{ g: n, items: hijos }];
    return hijos;
  };
  menu = nodo(m.items || m.list || m);
}
// WhatsApp (OtherWhatsappComponent)
let whatsapp = previo ? previo.whatsapp : null;
const tel = previo ? null : (html.match(/"key":"number","value":\{"en":"([^"]+)"/) || [])[1];
if (tel) {
  const msg = JSON.parse('"' + ((html.match(/"key":"message","value":\{"en":"((?:[^"\\]|\\.)*)"/) || [])[1] || "") + '"');
  const boton = (html.match(/"key":"whatsapp","value":\{"en":"([^"]*)"/) || [])[1];
  let t = tel.replace(/\D/g, ""); if (t.length === 10) t = "52" + t;
  whatsapp = { tel: t, msg, boton: boton || "Reservar" };
}

// escenas: se recorren las flechas desde la primera y las del menú
const ej = (html.match(/img\.gothru\.org\/(?:cube\/)?(\d+)\/(\d+)\//) || [])[2];
let carpeta = previo?.carpeta || ej;
const ids = [fp.pano.id, ...menu.flatMap(g => g.items || [g]).map(i => +i.id)];
const todas = {}, cola = [...ids];
const pide = async id => {
  for (const c of new Set([carpeta, ej].filter(Boolean))) {
    const r = await fetch(`https://tourmkr.com/panorama/${user}/${c}/${tour}/${id}`);
    if (r.status === 200) { const p = await r.json(); if (p.moderation_id == mod) return p; }
  }
  return null;
};
while (cola.length) {
  const lote = cola.splice(0, 10).filter(id => todas[id] === undefined);
  await Promise.all(lote.map(async id => {
    todas[id] = null; const p = await pide(id); if (!p) return; todas[id] = p;
    if (!carpeta) carpeta = p.url.split("/")[1];
    for (const n of [...(p.links || []).map(l => l.id), p.next_pano, p.prev_pano]) if (n && todas[n] === undefined) cola.push(n);
  }));
}
const ps = Object.values(todas).filter(Boolean).sort((a, b) => a.sequence - b.sequence);
if (!ps.length) { console.error("No encontré escenas"); process.exit(1); }
fs.writeFileSync(path.join(CLI, "gothru.json"), JSON.stringify(ps));
fs.writeFileSync(path.join(CLI, "mapa.json"), JSON.stringify(Object.fromEntries(ps.map(p => [p.id, { file: p.id + ".jpg", giro: 0, dist: 0 }])), null, 1));
const info = previo ? { ...previo, carpeta } : { codigo, link: "https://tourmkr.com/" + codigo, user, tour, mod, carpeta, titulo, inicio: { id: String(fp.pano.id), h: fp.theta || 0, v: fp.phi || 0 }, menu, whatsapp, logo };
fs.writeFileSync(path.join(CLI, "info.json"), JSON.stringify(info, null, 1));

// fotos 8K y logo
let bajadas = 0;
const fila = [...ps];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let p; (p = fila.shift());) {
    const f = path.join(FUERA, "fotos", p.id + ".jpg");
    if (fs.existsSync(f) && fs.statSync(f).size > 100000) continue;
    const r = await fetch("https://img.gothru.org/" + p.url.split("?")[0]);
    if (r.status !== 200) { console.error("FALLÓ", p.id, r.status); continue; }
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); bajadas++;
  }
}));
if (logo) { const r = await fetch(logo); if (r.ok) fs.writeFileSync(path.join(FUERA, "logo-gothru" + (/png/.test(r.headers.get("content-type")) ? ".png" : ".jpg")), Buffer.from(await r.arrayBuffer())); }
console.log(`${titulo}: ${ps.length} escenas, ${bajadas} fotos bajadas, menú ${menu.length}, WhatsApp ${whatsapp ? whatsapp.tel : "no"}, logo ${logo ? "sí" : "no"}`);
