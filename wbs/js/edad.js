// Verificación de edad (+18) del Wellness Business Summit (11 dic 2026, César: el texto de WEED hablaba del sector cannábico).
// Mismo estilo que la bienvenida: verde selva, sello y oro. Se recuerda en wcb-edad (y respeta weed-edad de antes).
(() => {
  try { if (localStorage.getItem("wcb-edad") === "si" || localStorage.getItem("weed-edad") === "si") return; } catch {}
  // rutas desde este archivo (wbs/js/): sirven igual en /wbs/, /wbs/panel/ y /wbs/exponer/
  const raiz = new URL("../", document.currentScript?.src || location.href).href;
  const capa = document.createElement("div");
  capa.className = "edad"; capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true"); capa.setAttribute("aria-labelledby", "edad-t");
  capa.innerHTML = `<div class="edad-caja">
      <img src="${raiz}modelos/locales/texturas/wbs-sello.png" alt="" width="84" height="84">
      <b>Wellness Business Summit</b><small>Powered by Vórtice VR</small>
      <h2 id="edad-t">¿Eres mayor de 18 años?</h2>
      <p>El Wellness Business Summit es un encuentro de bienestar y negocios para mayores de edad.</p>
      <div class="edad-btns"><button data-si>Sí, soy mayor de 18</button><button data-no>No</button></div>
    </div>`;
  const montar = () => document.body.appendChild(capa);
  document.body ? montar() : document.addEventListener("DOMContentLoaded", montar);
  capa.querySelector("[data-si]").onclick = () => { try { localStorage.setItem("wcb-edad", "si"); } catch {} capa.classList.add("fuera"); setTimeout(() => capa.remove(), 500); };
  capa.querySelector("[data-no]").onclick = () => { location.href = new URL("../", raiz).href; };
})();
