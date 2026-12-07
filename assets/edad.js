// Verificación de edad (+18) para todas las páginas públicas de WEED.
(() => {
  const CLAVE = "weed-edad";
  try { if (localStorage.getItem(CLAVE) === "si") return; } catch {}

  const capa = document.createElement("div");
  capa.setAttribute("role", "dialog");
  capa.setAttribute("aria-modal", "true");
  capa.style.cssText = "position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:16px;background:rgba(4,10,7,.96)";
  capa.innerHTML = `
    <div style="max-width:420px;text-align:center;background:#0f2117;border:1px solid #1f3a2a;border-radius:18px;padding:28px">
      <h2 style="margin:0 0 .4em;font-family:Sora,sans-serif">¿Eres mayor de 18 años?</h2>
      <p style="color:#9bb5a5;margin:0 0 20px">Este sitio muestra productos del sector cannábico legal y es solo para mayores de edad.</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
        <button data-si class="btn">Sí, soy mayor de 18</button>
        <button data-no class="btn secundario">No</button>
      </div>
    </div>`;
  const montar = () => document.body.appendChild(capa);
  document.body ? montar() : document.addEventListener("DOMContentLoaded", montar);

  capa.querySelector("[data-si]").onclick = () => {
    try { localStorage.setItem(CLAVE, "si"); } catch {}
    capa.remove();
  };
  capa.querySelector("[data-no]").onclick = () => { location.href = "https://www.google.com"; };
})();
