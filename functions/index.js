// functions/index.js
//
// Sirve la portada del sitio leyendo los posts desde Cloudflare D1.
// Reemplaza al index.html generado por Jekyll para que los posts
// creados desde el panel de admin (que solo existen en la base de datos)
// aparezcan sin necesitar un build de Jekyll.

import { destacados, ultimos, paginaExcluyendo } from './_db.js';
import { headerHtml } from './_header.js';
import { footerHtml } from './_footer.js';
import { escapeHtml } from './_shared.js';
import { resolveImage, postCardHtml } from './_cards.js';
import { mastheadHtml } from './_masthead.js';

const SITE_URL = 'https://barberenamimunicipio.top';
// Cuántas publicaciones destacadas van arriba de la lista en la primera página
const CAROUSEL_SIZE = 3;
// Publicaciones por página en "Las últimas"
const PAGE_SIZE_DESKTOP = 12;
const PAGE_SIZE_MOBILE = 12;

export async function onRequestGet(context) {
  const db = context.env.DB;
  const url = new URL(context.request.url);
  const page = Math.max(1, parseInt(url.searchParams.get('pagina'), 10) || 1);
  const ua = context.request.headers.get('user-agent') || '';
  const pageSize = /Mobi|Android|iPhone|iPod/i.test(ua) ? PAGE_SIZE_MOBILE : PAGE_SIZE_DESKTOP;

  let featuredPosts = [];
  let gridPosts = [];
  let total = 0;
  try {
    // Destacados de la portada
    featuredPosts = await destacados(db, CAROUSEL_SIZE);

    // Si hay menos destacados que tarjetas, completa con los más recientes
    if (featuredPosts.length < CAROUSEL_SIZE) {
      const recent = await ultimos(db, { limite: CAROUSEL_SIZE * 2 });
      const used = new Set(featuredPosts.map((p) => p.slug));
      for (const p of recent) {
        if (featuredPosts.length >= CAROUSEL_SIZE) break;
        if (!used.has(p.slug)) { featuredPosts.push(p); used.add(p.slug); }
      }
    }

    // Lista paginada: excluye los del carrusel y pide solo la página actual
    const res = await paginaExcluyendo(db, featuredPosts.map((p) => p.slug), pageSize, (page - 1) * pageSize);
    gridPosts = res.posts;
    total = res.total;
  } catch (e) {
    featuredPosts = []; gridPosts = []; total = 0;
  }
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // El carrusel solo se muestra en la primera página
  return new Response(renderHome(page === 1 ? featuredPosts : [], gridPosts, page, totalPages), {
    headers: { 'content-type': 'text/html; charset=UTF-8', 'vary': 'User-Agent' }
  });
}

function paginationHtml(page, totalPages) {
  if (totalPages <= 1) return '';
  const href = (p) => (p === 1 ? '/' : `/?pagina=${p}`);
  return `<nav class="cb-pagination" aria-label="Paginación">
    ${page > 1 ? `<a class="cb-more" rel="prev" href="${href(page - 1)}">← Más recientes</a>` : ''}
    <span>Página ${page} de ${totalPages}</span>
    ${page < totalPages ? `<a class="cb-more" rel="next" href="${href(page + 1)}">Más antiguas →</a>` : ''}
  </nav>`;
}

function renderHome(featuredPosts, gridPosts, page, totalPages) {
  const desc = 'Blog personal sobre Barberena y El Cerinal. Opiniones, historias, acontecimientos y cosas que vale la pena comentar.';
  const og = featuredPosts[0];  // vacío en páginas > 1

  const destacadasHtml = featuredPosts.map((p) => postCardHtml(p, { destacada: true }));
  const restoHtml = gridPosts.map((p) => postCardHtml(p));
  const listaHtml = destacadasHtml.length || restoHtml.length
    ? [...destacadasHtml, ...restoHtml].join('\n')
    : '<p class="cb-empty">Todavía no hay más publicaciones.</p>';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <script>(function(){try{var t=localStorage.getItem('bmm-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Barberena Mi Municipio</title>
  <meta name="description" content="${escapeHtml(desc)}">
  <link rel="canonical" href="${SITE_URL}${page > 1 ? `/?pagina=${page}` : '/'}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Barberena Mi Municipio">
  <meta property="og:title" content="Barberena Mi Municipio">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:url" content="${SITE_URL}/">
  <meta property="og:image" content="${og ? resolveImage(og) : SITE_URL + '/images/portada.webp'}">
  <meta property="og:locale" content="es_GT">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,700;1,400;1,700&family=Open+Sans:ital,wght@0,300;0,400;0,600;0,700;0,800;1,300;1,400&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,700;1,400;1,700&family=Open+Sans:ital,wght@0,300;0,400;0,600;0,700;0,800;1,300;1,400&display=swap"></noscript>
  <link rel="alternate" type="application/rss+xml" title="Barberena Mi Municipio" href="/feed.xml">
  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" type="image/png" href="/favicon-96x96.png" sizes="96x96">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="shortcut icon" href="/favicon.ico">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta name="google-site-verification" content="rnI2_KGt4xMqGnZfDKDdzVr7GxNS1HKlzvXbb8d2ja4">
</head>
<body>
${headerHtml()}
${mastheadHtml({ titulo: 'Barberena Mi Municipio', subtitulo: 'Lo que pasa. Lo que pensamos. Lo que importa.', tipo: 'sitio' })}
<main class="cb-page" id="publicaciones">
  <div class="cb-container cb-narrow">
    <div class="cb-post-list">
      ${listaHtml}
    </div>
    ${paginationHtml(page, totalPages)}
  </div>
</main>
${footerHtml()}
</body>
</html>`;
}
