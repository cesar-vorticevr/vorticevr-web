# Portada de la plataforma (guardada el 13 de diciembre de 2026)

Así estaba vorticevr.mx antes de que César cambiara la portada a "estudio de experiencias inmersivas" (commit `431329f` de `main`).
Esta carpeta no se publica (`.assetsignore`).

| Archivo | Qué era |
|---|---|
| `index.html` | La portada: "Plataforma de experiencias inmersivas / Crea experiencias sin programar", Explora, Pantalla mágica, ¿Qué es la realidad aumentada? con planes Gratis/Pro/Premium, Educación, Nosotros y contacto |
| `navegacion.js` | El menú del sitio (`assets/navegacion.js?v=4`): Explora · Biblioteca · Galerías · Recorridos · Realidad virtual · Educación ▾ y el botón "Crear experiencia" |
| `sitemap.xml` | El sitemap con Explora, Biblioteca, Galerías y Cursos |

## Volver a la portada de la plataforma
1. Copiar `index.html` a la raíz y `navegacion.js` a `assets/` (y subir su `?v=` en todas las páginas).
2. Copiar `sitemap.xml` a la raíz.
3. En `worker.js`, vaciar `OCULTAS` (las rutas que hoy mandan a la portada: Explora, Galerías, Biblioteca y el catálogo de cursos).
4. Nada se borró: la plataforma, las cuentas, las experiencias, los libros, las galerías y los cursos siguen funcionando.
