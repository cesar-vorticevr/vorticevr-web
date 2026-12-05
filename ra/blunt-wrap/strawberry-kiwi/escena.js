// Strawberry Kiwi (Double Platinum Cones) — la historia compartida de comun/historia.js con la fruta del sabor.
import { historia } from "../comun/historia.js";
export const { build, LOOP, ACORDES, ARCHIVOS } = historia({
  semilla: { url: "kiwi.glb", size: .55 }, heroe: { url: "fresa.glb", size: 1 },
  satelites: [{ url: "fresa.glb", size: .22 }, { url: "kiwi.glb", size: .22 }], bits: ["fresa", "kiwi"],
  pal: [0xffd0d8, 0xff6b81, 0xe3203b], acento: 0xff5c7a, flash: "#ff9cb0", specks: ["#ff5c7a", "#ffd0d8", "#b8e86a"],
});
