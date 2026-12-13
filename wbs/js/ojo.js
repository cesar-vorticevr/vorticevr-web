// Ojo para ver la contraseña (12 dic 2026, César: "ni se ve el ojo de la contraseña").
// campoPass(attrs) da el campo con su botón; un solo escucha en el documento lo prende y apaga.
const VER = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const OCULTAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.1 6.1A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>`;
export function campoPass(attrs) {
  return `<span class="pass"><input type="password" ${attrs}><button type="button" class="pass-ojo" aria-label="Mostrar contraseña" aria-pressed="false">${VER}</button></span>`;
}
if (!window.__ojoPass) {
  window.__ojoPass = true;
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".pass-ojo"); if (!b) return;
    const i = b.previousElementSibling, ver = i.type === "password";
    i.type = ver ? "text" : "password";
    b.innerHTML = ver ? OCULTAR : VER;
    b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
    b.setAttribute("aria-pressed", String(ver));
  });
}
