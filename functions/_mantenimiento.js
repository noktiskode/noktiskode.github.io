// functions/_mantenimiento.js
//
// Página de "volvemos pronto". Se devuelve con estado 503 y Retry-After para que
// Google entienda que es temporal y no desindexe el sitio.

// Cambia estos textos cuando quieras.
const TITULO = 'Volvemos pronto';
const MENSAJE = 'Estamos haciendo ajustes en el sitio. Gracias por tu paciencia, en poco tiempo estaremos de vuelta con las noticias de Barberena.';
const RETRY_AFTER = 3600; // segundos; le indica a buscadores cuándo volver a intentar

// Rutas que siguen funcionando mientras el sitio está cerrado (el logo y los íconos).
export const RUTAS_LIBRES = /^\/(images\/|favicon|apple-touch-icon|web-app-manifest|site\.webmanifest)/;

const HTML = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${TITULO} | Barberena Mi Municipio</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
  :root { --marca: #EF4F1D; --fondo: #fbf6f3; --tinta: #1a1a18; --suave: #6d6a66; }
  @media (prefers-color-scheme: dark) {
    :root { --fondo: #171513; --tinta: #f4efeb; --suave: #a8a29c; }
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body {
    display: flex; align-items: center; justify-content: center;
    padding: 24px; background: var(--fondo); color: var(--tinta);
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    text-align: center; line-height: 1.55;
  }
  main { max-width: 460px; }
  img { width: 88px; height: 88px; margin-bottom: 20px; }
  .barra { width: 56px; height: 5px; border-radius: 3px; background: var(--marca); margin: 0 auto 24px; }
  h1 { margin: 0 0 12px; font-size: clamp(2rem, 8vw, 2.6rem); font-weight: 800; letter-spacing: -.03em; line-height: 1.1; }
  h1 span { color: var(--marca); }
  p { margin: 0; color: var(--suave); font-size: 1.05rem; }
  small { display: block; margin-top: 32px; color: var(--suave); font-size: .85rem; letter-spacing: .04em; text-transform: uppercase; }
</style>
</head>
<body>
<main>
  <img src="/images/bmm-orange-logo.svg" alt="Barberena Mi Municipio">
  <div class="barra"></div>
  <h1>Volvemos <span>pronto</span></h1>
  <p>${MENSAJE}</p>
  <small>Barberena Mi Municipio</small>
</main>
</body>
</html>`;

export function paginaMantenimiento() {
  return new Response(HTML, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Retry-After': String(RETRY_AFTER),
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex'
    }
  });
}
