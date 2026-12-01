// functions/opiniones/index.js
import { ultimos } from './_db.js';
import { headerHtml } from './_header.js';
import { footerHtml } from './_footer.js';
const SITE_URL = 'https://barberenamimunicipio.top';
const CATEGORY = 'opiniones';
const LABEL = 'Opiniones';
const DESCRIPTION = 'Reflexiones, críticas, comentarios, preguntas y análisis escritos desde una perspectiva personal sobre Barberena y lo que pasa a su alrededor.';
const PATH = '/opiniones/';

export async function onRequestGet({ env }) {
  let posts = [];
  try {
    posts = await ultimos(env.DB, { categoria: CATEGORY, limite: 200 });
  } catch (e) { posts = []; }

  return new Response(renderCategoryPage(posts), {
    headers: { 'content-type': 'text/html; charset=UTF-8' }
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
  const minutes = readingMinutes(post.body);
  const media = mediaBlock(post, title);
  return `<article class="cb-post cb-post--${CATEGORY}">
  ${media}
  <div class="cb-post-meta"><span>${ICON_CAL}${fechaCorta(post.published_at)}</span><span class="cat">${LABEL}</span><span>${ICON_CLOCK}${minutes} min de lectura</span></div>
  <h2><a href="/${post.slug}/">${title}</a></h2>
  ${post.excerpt ? `<p class="cb-post-excerpt">${escapeHtml(post.excerpt)}</p>` : ''}
  <a class="cb-readmore" href="/${post.slug}/" aria-label="Leer más: ${title}">Leer más &gt;</a>
</article>`;
}
function renderCategoryPage(posts) {
  const listHtml = posts.length
    ? `<div class="category-list">${posts.map(postCard).join('\n')}</div>`
    : '<p class="category-empty">Todavía no hay publicaciones en esta sección.</p>';
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <script>(function(){try{var t=localStorage.getItem('bmm-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${LABEL} — Barberena Mi Municipio</title>
  <meta name="description" content="${escapeHtml(DESCRIPTION)}">
  <link rel="canonical" href="${SITE_URL}${PATH}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Barberena Mi Municipio">
  <meta property="og:title" content="${LABEL} — Barberena Mi Municipio">
  <meta property="og:description" content="${escapeHtml(DESCRIPTION)}">
  <meta property="og:url" content="${SITE_URL}${PATH}">
  <meta property="og:image" content="${SITE_URL}/images/portada.webp">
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
<section class="category-page">
  <header class="category-masthead">
    <h1>${LABEL}</h1>
    <p class="category-intro">${escapeHtml(DESCRIPTION)}</p>
  </header>
  ${listHtml}
</section>
${footerHtml()}
</body>
</html>`;
}
