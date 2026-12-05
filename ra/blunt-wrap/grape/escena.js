// Grape (Double Platinum Cones) — la historia compartida de comun/historia.js con la fruta del sabor.
import { historia } from "../comun/historia.js";
export const { build, LOOP, ACORDES, ARCHIVOS } = historia({
  semilla: { url: "uva.glb", size: .5 }, heroe: { url: "uvas.glb", size: 1 },
  satelites: [{ url: "uva.glb", size: .18 }], bits: ["uva"],
  pal: [0xe6d4ff, 0xb98cff, 0x8a4dff], acento: 0xb07cff, flash: "#d6b8ff", specks: ["#8a4dff", "#b98cff", "#e6d4ff"],
});
