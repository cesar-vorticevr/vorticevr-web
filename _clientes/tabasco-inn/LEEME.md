# Hotel Tabasco Inn · recorrido virtual 360

Fuentes del recorrido publicado en `/recorrido/tabasco-inn/` (ver CLAUDE.md).

- `crawl.mjs` → `gothru.json`: las escenas del recorrido de GoThru (norte, flechas, coordenadas), leídas de tourmkr.com.
- `mapa.json`: qué foto original (carpetas del zip de César) es cada escena (`tools/procesar-recorrido.mjs emparejar`).
- `datos.mjs <carpeta>` → `tour.json` del visor (menú del hotel, zonas, flechas en rumbo del mundo).
- Imágenes: `node tools/procesar-recorrido.mjs cubos <fotos> mapa.json <salida>` y subirlas a R2:
  `node tools/subir-recorrido.mjs tabasco-inn <salida>` (necesita `npx wrangler login`).
  Las 171 escenas ya convertidas (388 MB) están en `Documents/vorticevr-recorridos/tabasco-inn/` (fuera del repo); `recorridos/tabasco-inn/p` es un enlace a esa carpeta para probar en local.
