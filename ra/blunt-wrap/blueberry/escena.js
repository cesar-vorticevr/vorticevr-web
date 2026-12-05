// Blueberry Burst (Double Platinum Cones) — la historia compartida de comun/historia.js con la fruta del sabor.
import { historia } from "../comun/historia.js";
export const { build, LOOP, ACORDES, ARCHIVOS } = historia({
  semilla: { url: "mora.glb", size: .5 }, heroe: { url: "racimo.glb", size: 1 },
  satelites: [{ url: "mora.glb", size: .18 }], bits: ["mora"],
  pal: [0xcfe4ff, 0x7ab8ff, 0x3d6fff], acento: 0x5aa8ff, flash: "#a8ccff", specks: ["#3d6fff", "#7ab8ff", "#cfe4ff"],
});
