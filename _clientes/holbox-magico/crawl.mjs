import fs from "node:fs";
const B = "https://tourmkr.com/panorama/43627/6945814774399090132/692525/";
const all = {}; const q = [45840153, 45840154, 45840220];
let mod = null;
while (q.length) {
  const batch = q.splice(0, 10).filter(id => all[id] === undefined);
  await Promise.all(batch.map(async id => {
    all[id] = null;
    const r = await fetch(B + id); if (r.status !== 200) return;
    const p = await r.json(); if (p.moderation_id != 3466232) return;
    all[id] = p;
    for (const n of [...(p.links||[]).map(l => l.id), p.next_pano, p.prev_pano]) if (n && all[n] === undefined) q.push(n);
  }));
}
const ps = Object.values(all).filter(Boolean).sort((a, b) => a.sequence - b.sequence);
fs.writeFileSync("gothru.json", JSON.stringify(ps));
console.log(ps.length);
