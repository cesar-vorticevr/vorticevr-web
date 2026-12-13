import fs from "node:fs";
const B = "https://tourmkr.com/panorama/43627/11966381826051623550/694229/";
const all = {}; const q = [45886633, 45886636, 45886639, 45886651, 45886634];
let mod = null;
while (q.length) {
  const batch = q.splice(0, 10).filter(id => all[id] === undefined);
  await Promise.all(batch.map(async id => {
    all[id] = null;
    const r = await fetch(B + id); if (r.status !== 200) return;
    const p = await r.json(); if (p.moderation_id != 3467936) return;
    all[id] = p;
    for (const n of [...(p.links||[]).map(l => l.id), p.next_pano, p.prev_pano]) if (n && all[n] === undefined) q.push(n);
  }));
}
const ps = Object.values(all).filter(Boolean).sort((a, b) => a.sequence - b.sequence);
fs.writeFileSync("gothru.json", JSON.stringify(ps));
console.log(ps.length);
