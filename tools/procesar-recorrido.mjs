// Prepara un recorrido virtual 360 a partir de las panorámicas originales (equirectangulares 2:1), en Chrome headless
// con tools/procesar-recorrido.html.
//
//   node tools/procesar-recorrido.mjs emparejar <carpeta-fotos> <gothru.json> <mapa.json>
//       Empareja cada escena exportada de GoThru (sus miniaturas en img.gothru.org) con la foto original que se le
//       parece (huella de 64 × 32, probando todos los giros horizontales). Escribe { id: { file, giro, dist } }.
//   node tools/procesar-recorrido.mjs cubos <carpeta-fotos> <mapa.json> <carpeta-salida> [desde]
//       Por cada escena: <salida>/<id>/mini.jpg (1024 × 512) y las 6 caras del cubo en 0/ (512), 1/ (1024) y 2/ (2048).
//   node tools/procesar-recorrido.mjs franja <fotos> <foto> <salida.jpg>
//       La franja del horizonte de una foto (±40°, 3600 × 800) que se repite de lado a lado: fondo que gira en /recorridos/.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [modo, fotos, a3, a4, a5] = process.argv.slice(2);
if (!["emparejar", "cubos", "franja"].includes(modo) || !fotos || !a3 || !a4) {
  console.error("Uso: node tools/procesar-recorrido.mjs emparejar <fotos> <gothru.json> <mapa.json>\n     node tools/procesar-recorrido.mjs cubos <fotos> <mapa.json> <salida> [desde]");
  process.exit(1);
}
const SRC = path.resolve(fotos);
const OUT = modo === "cubos" ? path.resolve(a4) : modo === "franja" ? path.dirname(path.resolve(a4)) : null;

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (req.method === "POST" && url.startsWith("/out/") && OUT) {
    const dest = path.join(OUT, url.slice(5));
    if (!dest.startsWith(OUT)) { res.writeHead(403); return res.end(); }
    const chunks = [];
    req.on("data", c => chunks.push(c));
    req.on("end", () => { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, Buffer.concat(chunks)); res.writeHead(200); res.end("ok"); });
    return;
  }
  let file;
  if (url === "/") file = path.join(ROOT, "tools", "procesar-recorrido.html");
  else if (url.startsWith("/src/")) file = path.join(SRC, url.slice(5));
  if (!file || !(file.startsWith(SRC) || file.startsWith(ROOT))) { res.writeHead(404); return res.end(); }
  fs.readFile(file, (e, d) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": file.endsWith(".html") ? "text/html; charset=utf-8" : "image/jpeg" }); res.end(d);
  });
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const pageUrl = `http://127.0.0.1:${server.address().port}/`;

const chromePath = process.env.CHROME_PATH || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(p => fs.existsSync(p));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "recorrido-"));
const chrome = spawn(chromePath, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--js-flags=--max-old-space-size=4096", "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));

function lista(dir, base = "") {
  return fs.readdirSync(path.join(dir, base), { withFileTypes: true }).flatMap(d =>
    d.isDirectory() ? lista(dir, path.join(base, d.name)) : /\.jpe?g$/i.test(d.name) ? [path.join(base, d.name).split(path.sep).join("/")] : []);
}
// distancia entre huellas con giro horizontal (en columnas de 64); normaliza brillo
function norm(g) { const m = g.reduce((a, b) => a + b, 0) / g.length; const s = Math.sqrt(g.reduce((a, b) => a + (b - m) ** 2, 0) / g.length) || 1; return g.map(v => (v - m) / s); }
function dist(a, b) {
  let best = [Infinity, 0];
  for (let s = 0; s < 64; s++) {
    let d = 0;
    for (let y = 4; y < 28; y++) for (let x = 0; x < 64; x++) { const t = a[y * 64 + x] - b[y * 64 + (x + s) % 64]; d += t * t; }
    if (d < best[0]) best = [d, s];
  }
  return best;
}

try {
  let port;
  for (let i = 0; i < 150 && !port; i++) { try { port = fs.readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").split("\n")[0].trim(); } catch { await sleep(100); } }
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async expr => {
    const m = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (m.error || m.result.exceptionDetails) throw new Error(JSON.stringify(m.error || m.result.exceptionDetails).slice(0, 500));
    return m.result.result.value;
  };
  await send("Page.navigate", { url: pageUrl });
  for (let i = 0; i < 100; i++) { if (await evaluate("window.listo === true").catch(() => false)) break; await sleep(100); }

  if (modo === "emparejar") {
    const files = lista(SRC);
    const tour = JSON.parse(fs.readFileSync(a3, "utf8"));
    console.log(files.length, "fotos,", tour.length, "escenas");
    const loc = [];
    for (let i = 0; i < files.length; i += 8) loc.push(...await evaluate(`firmas(${JSON.stringify(files.slice(i, i + 8).map(f => "/src/" + encodeURI(f)))})`));
    const urls = tour.map(p => "https://img.gothru.org/" + p.url.split("?")[0].replace(/\.jpg$/, "_thumb.jpg"));
    const rem = [];
    for (let i = 0; i < urls.length; i += 8) rem.push(...await evaluate(`firmas(${JSON.stringify(urls.slice(i, i + 8))})`));
    const L = loc.map(g => g && norm(g)), R = rem.map(g => g && norm(g));
    // emparejamiento voraz por la menor distancia de todas
    const pares = [];
    R.forEach((r, i) => r && L.forEach((l, j) => { if (l) { const [d, s] = dist(r, l); pares.push([d, i, j, s]); } }));
    pares.sort((a, b) => a[0] - b[0]);
    const usadoR = new Set(), usadoL = new Set(), mapa = {};
    for (const [d, i, j, s] of pares) {
      if (usadoR.has(i) || usadoL.has(j)) continue;
      usadoR.add(i); usadoL.add(j);
      // s columnas: la foto local girada s/64 de vuelta coincide con GoThru
      mapa[tour[i].id] = { file: files[j], giro: s * 360 / 64, dist: Math.round(d) };
    }
    fs.writeFileSync(a4, JSON.stringify(mapa, null, 1));
    const ds = Object.values(mapa).map(m => m.dist).sort((a, b) => a - b);
    console.log("emparejadas", ds.length, "dist mediana", ds[ds.length >> 1], "máx", ds[ds.length - 1]);
    console.log("sin escena:", files.filter((f, j) => !usadoL.has(j)).join(", ") || "ninguna");
    console.log("sin foto:", tour.filter((p, i) => !usadoR.has(i)).map(p => p.id).join(", ") || "ninguna");
  } else if (modo === "franja") {
    await evaluate(`franja(${JSON.stringify("/src/" + encodeURI(a3))}, ${JSON.stringify(path.basename(a4))})`);
    console.log("✓", a4, Math.round(fs.statSync(a4).size / 1024) + " KB");
  } else {
    const mapa = JSON.parse(fs.readFileSync(a3, "utf8"));
    const ids = Object.keys(mapa);
    const desde = a5 ? ids.indexOf(a5) : 0;
    for (let k = Math.max(0, desde); k < ids.length; k++) {
      const pid = ids[k], m = mapa[pid];
      if (fs.existsSync(path.join(OUT, pid, "0", "d.jpg"))) continue;
      const t = Date.now();
      await evaluate(`cubo(${JSON.stringify("/src/" + encodeURI(m.file))}, ${JSON.stringify(pid)}, 2048, ${m.giro || 0})`);
      console.log(`${k + 1}/${ids.length}`, pid, m.file, ((Date.now() - t) / 1000).toFixed(1) + " s");
    }
  }
  ws.close();
} catch (e) { console.error("✗", e.message || e); process.exitCode = 1; }
finally { try { chrome.kill(); } catch {} server.close(); setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} }, 500); }
