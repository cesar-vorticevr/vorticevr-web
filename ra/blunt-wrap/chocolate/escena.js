// Chocolate (Double Platinum Cones) — la historia compartida de comun/historia.js con la fruta del sabor.
import { historia } from "../comun/historia.js";
export const { build, LOOP, ACORDES, ARCHIVOS } = historia({
  semilla: { url: "piezas.glb", size: .6 }, heroe: { url: "remolino.glb", size: 1.25, rotX: .1, gira: 2.4 },
  satelites: [{ url: "piezas.glb", size: .22 }, { url: "ola.glb", size: .26, gira: 3 }], bits: ["choco", "trozo"],
  pal: [0xffe0b8, 0xe0a060, 0x8b4a22], acento: 0xe8a860, flash: "#ffd2a0", specks: ["#6b3818", "#a0602c", "#e0a060"],
});
