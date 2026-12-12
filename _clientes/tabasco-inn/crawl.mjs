import fs from "node:fs";
const B = "https://tourmkr.com/panorama/43627/5246831630504099187/637108/";
const all = {}; const q = [44839731, 46810298, 44839847, 44839590, 44839591, 44839851];
while (q.length) {
  const batch = q.splice(0, 10).filter(id => all[id] === undefined);
  await Promise.all(batch.map(async id => {
    all[id] = null;
    const r = await fetch(B + id); if (r.status !== 200) return;
    const p = await r.json(); if (p.moderation_id != 3410376) return;
    all[id] = p;
    for (const n of [...p.links.map(l => l.id), p.next_pano, p.prev_pano]) if (n && all[n] === undefined) q.push(n);
  }));
}
const ps = Object.values(all).filter(Boolean).sort((a, b) => a.sequence - b.sequence);
fs.writeFileSync("gothru.json", JSON.stringify(ps));
console.log(ps.length);
