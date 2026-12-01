// functions/buscar/index.js
//
// Página de búsqueda: /buscar/?q=palabra
// Busca en D1 sobre la columna search_text (ignora tildes y mayúsculas).

import { buscar } from '../_db.js';
import { headerHtml } from '../_header.js';
import { footerHtml } from '../_footer.js';

const SITE_URL = 'https://barberenamimunicipio.top';
const CATEGORY_LABELS = { opiniones: 'Opiniones', barberena: 'Barberena', historias: 'Historias', 'santa-rosa': 'Santa Rosa' };

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 100);

  let posts = [];
  let failed = false;

  if (q.length >= 2) {
    try {
      posts = await buscar(context.env.DB, q, 60);
    } catch (e) {
      failed = true;
    }
  }

  return new Response(renderSearch(q, posts, failed), {
    headers: { 'content-type': 'text/html; charset=UTF-8', 'cache-control': 'no-store' }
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
  return new Date(iso).toLocaleDateString('es-GT', { day: '2-digit', month: '2-digit', year: 'numeric' });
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
function postCard(post) {
  const title = escapeHtml(post.title);
  const label = CATEGORY_LABELS[post.category] || 'Barberena';
  const categoryClass = ['barberena', 'santa-rosa', 'opiniones', 'historias'].includes(post.category) ? post.category : 'barberena';
  const minutes = readingMinutes(post.body);
  const media = mediaBlock(post, title);
  return `<article class="cb-post cb-post--${categoryClass}">
  ${media}
  <div class="cb-post-meta"><span>${ICON_CAL}${fechaCorta(post.published_at)}</span><span class="cat">${label}</span><span>${ICON_CLOCK}${minutes} min de lectura</span></div>
  <h2><a href="/${post.slug}/">${title}</a></h2>
  ${post.excerpt ? `<p class="cb-post-excerpt">${escapeHtml(post.excerpt)}</p>` : ''}
  <a class="cb-readmore" href="/${post.slug}/" aria-label="Leer más: ${title}">Leer más &gt;</a>
</article>`;
}

function renderSearch(q, posts, failed) {
  let status = '';
  let listHtml = '';

  if (!q) {
    status = 'Escribí una palabra o frase para buscar en todas las publicaciones.';
  } else if (q.length < 2) {
    status = 'Escribí al menos 2 letras.';
  } else if (failed) {
    status = 'No se pudo completar la búsqueda ahora. Probá de nuevo en un momento.';
  } else if (!posts.length) {
    status = `No encontramos publicaciones para "${escapeHtml(q)}". Probá con otra palabra.`;
  } else {
    status = `${posts.length === 60 ? 'Más de 60' : posts.length} resultado${posts.length === 1 ? '' : 's'} para "${escapeHtml(q)}".`;
    listHtml = `<div class="cb-post-list">${posts.map(postCard).join('\n')}</div>`;
  }

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <script>(function(){try{var t=localStorage.getItem('bmm-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${q ? escapeHtml(q) + ' — Buscar' : 'Buscar'} — Barberena Mi Municipio</title>
  <meta name="description" content="Buscá en todas las publicaciones de Barberena Mi Municipio.">
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="${SITE_URL}/buscar/">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto+Condensed:wght@500;600;700;800;900&family=Roboto:wght@300;400;500;600&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto+Condensed:wght@500;600;700;800;900&family=Roboto:wght@300;400;500;600&display=swap"></noscript>
  <link rel="alternate" type="application/rss+xml" title="Barberena Mi Municipio" href="/feed.xml">
  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" type="image/png" href="/favicon-96x96.png" sizes="96x96">
</head>
<body>
${headerHtml()}
<main class="cb-page">
  <div class="cb-container">
    <header class="cb-page-header">
      <h1>Buscar</h1>
      <form class="cb-search-form" action="/buscar/" method="get" role="search">
        <input type="search" name="q" value="${escapeHtml(q)}" placeholder="Buscar publicaciones…" aria-label="Buscar publicaciones" autocomplete="off" ${q ? '' : 'autofocus'}>
        <button type="submit">Buscar</button>
      </form>
      <p class="cb-search-status">${status}</p>
    </header>
    ${listHtml}
  </div>
</main>
${footerHtml()}
</body>
</html>`;
}
