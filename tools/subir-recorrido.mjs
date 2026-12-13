// Sube a R2 las imágenes de un recorrido 360 (las que hace tools/procesar-recorrido.mjs cubos).
//
//   node tools/subir-recorrido.mjs <nombre> <carpeta-salida>
//
// Quedan como recorridos/<nombre>/<escena>/<mini.jpg | nivel/cara.jpg> en el bucket vorticevr-ar, que worker.js sirve en
// /recorridos/<nombre>/p/…  Necesita la sesión de wrangler (npx wrangler login).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const [nombre, carpeta] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(nombre || "") || !carpeta) { console.error("Uso: node tools/subir-recorrido.mjs <nombre> <carpeta-salida>"); process.exit(1); }
const base = path.resolve(carpeta), lista = [];
(function recorrer(rel) {
  for (const d of fs.readdirSync(path.join(base, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${d.name}` : d.name;
    if (d.isDirectory()) recorrer(r);
    else if (/\.jpg$/.test(d.name)) lista.push({ key: `recorridos/${nombre}/${r}`, file: path.join(base, r) });
  }
})("");
const archivo = path.join(os.tmpdir(), `subir-${nombre}.json`);
fs.writeFileSync(archivo, JSON.stringify(lista));
console.log(lista.length, "archivos →", `recorridos/${nombre}/`);
// R2 a veces responde 502 a media subida: se reintenta hasta 3 veces (subir de nuevo lo mismo no daña nada)
let r;
for (let i = 1; i <= 3; i++) {
  r = spawnSync("npx", ["-y", "wrangler@4", "r2", "bulk", "put", "vorticevr-ar", "--remote", "--filename", archivo,
    "--content-type", "image/jpeg", "--concurrency", "20", "--force"], { stdio: "inherit", shell: true });
  if (r.status === 0) break;
  console.error(`Falló la subida (intento ${i} de 3)`);
}
if (r.status !== 0) console.error("NO SE SUBIÓ COMPLETO");
process.exit(r.status ?? 1);
