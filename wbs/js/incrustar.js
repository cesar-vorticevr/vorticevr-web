// Enlaces de YouTube y Facebook que se pueden incrustar (sin three.js: lo usan la isla y la página web del Summit).
// el id del video o la dirección para incrustarlo; null si el enlace no sirve
export function incrustable(u) {
  let x; try { x = new URL(String(u || "").trim()); } catch { return null; }
  const h = x.hostname.replace(/^(www|m)\./, "");
  if (h === "youtu.be") return yt(x.pathname.slice(1));
  if (h === "youtube.com") {
    if (x.searchParams.get("v")) return yt(x.searchParams.get("v"));
    const m = x.pathname.match(/^\/(live|embed|shorts)\/([\w-]{6,})/);
    return m ? yt(m[2], m[1] === "shorts") : null;
  }
  // (14 dic 2026, César: el reel se quedaba en pausa al terminar y, vertical, se cortaba) Facebook va con su reproductor oficial
  // (SDK de JavaScript): así se repite, se le prende el sonido y empieza donde va. Los reels son verticales.
  if (h === "facebook.com" || h === "fb.watch") return { tipo: "facebook", href: x.href, src: "fb:" + x.href, vertical: /^\/(reel|reels)\//.test(x.pathname) };
  return null;
}
// loop=1 con playlist=<id>: el video que no es en vivo se repite (si no, se quedaba en la pantalla final de YouTube)
export function yt(id, vertical = false) {
  if (!/^[\w-]{6,20}$/.test(id || "")) return null;
  return { tipo: "youtube", id, vertical, src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&enablejsapi=1&rel=0&modestbranding=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&loop=1&playlist=${id}&origin=${encodeURIComponent(location.origin)}` };
}
