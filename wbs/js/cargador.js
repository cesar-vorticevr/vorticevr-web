// Un solo cargador de modelos (13 dic 2026): Draco para la geometría y KTX2 (Basis Universal) para las texturas. Los GLB de
// modelos/ traen las texturas en KTX2 (tools/ktx2/ktx2-glb.mjs): en la tarjeta de video ocupan 4 a 8 veces menos que en JPG
// o PNG (en el iPhone la memoria cerraba la pestaña). La tarjeta de video dice qué formato le sirve; por eso, antes de cargar
// el primer modelo, app.js llama prepararCargador(renderer). Un GLB con JPG o PNG se sigue cargando igual.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";

const LIBS = "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/";
const draco = new DRACOLoader().setDecoderPath(LIBS + "draco/gltf/");
const ktx2 = new KTX2Loader().setTranscoderPath(LIBS + "basis/");
let listo = false;
export function prepararCargador(renderer) { if (!listo) { ktx2.detectSupport(renderer); listo = true; } }
export function nuevoCargador() { return new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx2); }
