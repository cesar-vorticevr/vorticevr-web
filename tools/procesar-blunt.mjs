// Prepara los archivos de las experiencias a la medida de Blunt Wrap (recortar empaques, quitar fondos,
// comprimir los GLB de Meshy) en Chrome headless, con tools/procesar-blunt.html.
//
//   node tools/procesar-blunt.mjs <trabajo.js> [captura.png]
//
// <trabajo.js> es código que corre en la página (usa recortar(), sinFondo(), comprimir()); las fuentes se leen
// de Descargas en /el/... (solo lectura). Lo que la página guarda con save() se escribe aquí bajo ra/.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DL = path.join(os.homedir(), "Downloads");
const [jobFile, shot] = process.argv.slice(2);
if (!jobFile) { console.error("Uso: node tools/procesar-blunt.mjs <trabajo.js> [captura.png]"); process.exit(1); }
const job = fs.readFileSync(jobFile, "utf8");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".glb": "model/gltf-binary" };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  let file;
  if (url === "/") file = path.join(ROOT, "tools", "procesar-blunt.html");
  else if (url.startsWith("/el/")) file = path.join(DL, url.slice(4));
  else if (url.startsWith("/assets/")) file = path.join(ROOT, url);
  if (!file || !(file.startsWith(DL) || file.startsWith(ROOT))) { res.writeHead(404); return res.end(); }
  fs.readFile(file, (e, d) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" }); res.end(d);
  });
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const pageUrl = `http://127.0.0.1:${server.address().port}/`;

const chromePath = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(p => fs.existsSync(p));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "blunt-"));
const chrome = spawn(chromePath, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--window-size=1400,1000", "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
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
    if (m.error || m.result.exceptionDetails) throw new Error(JSON.stringify(m.error || m.result.exceptionDetails));
    return m.result.result.value;
  };
  await send("Page.navigate", { url: pageUrl });
  for (let i = 0; i < 100; i++) { if (await evaluate("typeof window.comprimir === 'function'").catch(() => false)) break; await sleep(100); }
  const r = await evaluate(`(async () => { ${job} })()`);
  if (r !== undefined) console.log("resultado:", JSON.stringify(r));
  const out = await evaluate("window.__out");
  for (const [rel, b64] of Object.entries(out)) {
    const dest = path.join(ROOT, rel);
    if (!rel.startsWith("ra/") || !dest.startsWith(path.join(ROOT, "ra"))) { console.warn("omitido", rel); continue; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, Buffer.from(b64, "base64"));
    console.log("✓", rel, Math.round(fs.statSync(dest).size / 1024) + " KB");
  }
  if (shot) {
    const m = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    fs.writeFileSync(shot, Buffer.from(m.result.data, "base64"));
  }
  ws.close();
} catch (e) { console.error("✗", e.message || e); process.exitCode = 1; }
finally { try { chrome.kill(); } catch {} server.close(); setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} }, 500); }
