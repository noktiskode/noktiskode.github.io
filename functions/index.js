// functions/index.js
//
// Sirve la portada del sitio leyendo los posts desde Cloudflare D1.
// Reemplaza al index.html generado por Jekyll para que los posts
// creados desde el panel de admin (que solo existen en la base de datos)
// aparezcan sin necesitar un build de Jekyll.

import { destacados, ultimos, paginaExcluyendo } from './_db.js';
import { headerHtml } from './_header.js';
import { footerHtml } from './_footer.js';

const SITE_URL = 'https://barberenamimunicipio.top';
const CATEGORY_LABELS = { opiniones: 'Opiniones', barberena: 'Barberena', historias: 'Historias', 'santa-rosa': 'Santa Rosa' };
// La portada lleva una sola publicación destacada
const CAROUSEL_SIZE = 1;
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
    // Carrusel de destacados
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

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function resolveImage(post) {
  if (!post.image_url) return `${SITE_URL}/images/portada.webp`;
  return post.image_url.startsWith('http') ? post.image_url : `${SITE_URL}${post.image_url}`;
}

function readingMinutes(body) {
  const words = (body || '').split(/\s+/).filter(Boolean).length;
  return Math.floor(words / 200) + 1;
}

function fechaCorta(iso) {
  return new Date(iso).toLocaleDateString('es-GT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Guatemala' });
}

function mediaBlock(post, title) {
  if (!post.video_url && !post.image_url) return '';
  const bg = post.image_url
    ? `<img src="${resolveImage(post)}" alt="${title}" loading="lazy" class="cb-media-bg">`
    : `<img src="/assets/img/default-thumb.png" alt="${title}" loading="lazy" class="cb-media-bg">`;
  const overlay = post.video_url
    ? `<div class="cb-video-mask"><img src="/assets/img/ver-video.png" alt="Este post contiene un video" loading="lazy" class="cb-video-icon"></div>`
    : '';
  return `<a class="cb-post-image${post.video_url ? ' has-video-overlay' : ''}" href="/${post.slug}/">${bg}${overlay}</a>`;
}
const ICON_CAL = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const ICON_CLOCK = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_ARROW = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function destacadoHtml(post) {
  if (!post) return '';
  const cat = CATEGORY_LABELS[post.category] ? post.category : 'barberena';
  return `<a class="v3-feature" href="/${post.slug}/">
  <img src="${resolveImage(post)}" alt="" fetchpriority="high">
  <div class="v3-feature-body">
    <span class="v3-tag">${CATEGORY_LABELS[cat]}</span>
    <h2>${escapeHtml(post.title)}</h2>
    ${post.excerpt ? `<p>${escapeHtml(post.excerpt)}</p>` : ''}
    <span class="v3-by">${fechaCorta(post.published_at)} · ${readingMinutes(post.body)} min de lectura</span>
  </div>
</a>`;
}

const HERO_HTML = `<section class="v3-hero">
  <h1>Lo que pasa.<br>Lo que pensamos.<br><em>Lo que importa.</em></h1>
  <aside class="v3-note"><b>Esto no es un noticiero.</b><p>Un blog independiente para compartir opiniones, acontecimientos, historias y esas cosas de Barberena que vale la pena comentar.</p></aside>
</section>`;

const CHIPS_HTML = `<nav class="v3-chips" aria-label="Secciones"><a href="/" aria-current="page">Todas</a><a href="/barberena/">Barberena</a><a href="/santa-rosa/">Santa Rosa</a><a href="/opiniones/">Opiniones</a><a href="/historias/">Historias</a></nav>`;

function postCard(post) {
  const title = escapeHtml(post.title);
  const label = CATEGORY_LABELS[post.category] || 'Barberena';
  const minutes = readingMinutes(post.body);
  const media = mediaBlock(post, title);

  return `<article class="cb-post">
  ${media}
  <div class="cb-post-meta"><span>${ICON_CAL}${fechaCorta(post.published_at)}</span><span class="cat">${label}</span><span>${ICON_CLOCK}${minutes} min de lectura</span></div>
  <h2><a href="/${post.slug}/">${title}</a></h2>
  ${post.excerpt ? `<p class="cb-post-excerpt">${escapeHtml(post.excerpt)}</p>` : ''}
  <a class="cb-readmore" href="/${post.slug}/" aria-label="Leer más: ${title}">Leer más &gt;</a>
</article>`;
}

function paginationHtml(page, totalPages) {
  if (totalPages <= 1) return '';
  const href = (p) => (p === 1 ? '/' : `/?pagina=${p}`);
  return `<nav class="cb-pagination" aria-label="Paginación">
    ${page > 1 ? `<a class="cb-more" rel="prev" href="${href(page - 1)}">&lsaquo; Más recientes</a>` : ''}
    <span>Página ${page} de ${totalPages}</span>
    ${page < totalPages ? `<a class="cb-more" rel="next" href="${href(page + 1)}">Más antiguas &rsaquo;</a>` : ''}
  </nav>`;
}

function renderHome(featuredPosts, gridPosts, page, totalPages) {
  const desc = 'Blog personal sobre Barberena y El Cerinal. Opiniones, historias, acontecimientos y cosas que vale la pena comentar.';
  const og = featuredPosts[0];  // vacío en páginas > 1

  const destHtml = destacadoHtml(featuredPosts[0]);

  const cardsHtml = gridPosts.length
    ? gridPosts.map(postCard).join('\n')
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
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto+Condensed:wght@500;600;700;800;900&family=Roboto:wght@300;400;500;600&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto+Condensed:wght@500;600;700;800;900&family=Roboto:wght@300;400;500;600&display=swap"></noscript>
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
<main class="cb-page v3-home">
  <div class="cb-container">
    ${page === 1 ? HERO_HTML + '\n' + destHtml : ''}
    <div class="v3-sec"><h2>En el blog</h2><form class="v3-search" action="/buscar/" method="get" role="search"><input type="search" name="q" placeholder="Buscar en el blog" aria-label="Buscar en el blog"></form></div>
    ${CHIPS_HTML}
    <div class="cb-post-list">
      ${cardsHtml}
    </div>
    ${paginationHtml(page, totalPages)}
  </div>
</main>
${footerHtml()}
</body>
</html>`;
}
