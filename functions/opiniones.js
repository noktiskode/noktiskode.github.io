// functions/opiniones/index.js
import { ultimos } from './_db.js';
import { headerHtml } from './_header.js';
import { footerHtml } from './_footer.js';
import { postCardHtml, chipsHtml } from './_cards.js';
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
function renderCategoryPage(posts) {
  const listHtml = posts.length
    ? `<div class="category-list">${posts.map(postCardHtml).join('\n')}</div>`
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
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&display=swap"></noscript>
  <link rel="alternate" type="application/rss+xml" title="Barberena Mi Municipio" href="/feed.xml">
  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" type="image/png" href="/favicon-96x96.png" sizes="96x96">
</head>
<body>
${headerHtml()}
<main class="category-page">
  <div class="cb-container">
    <header class="category-masthead">
      <div class="eyebrow mono"><i class="dot"></i> Sección</div>
      <h1>${LABEL}</h1>
      <p class="category-intro">${escapeHtml(DESCRIPTION)}</p>
    </header>
    ${chipsHtml(PATH)}
    ${listHtml}
  </div>
</main>
${footerHtml()}
</body>
</html>`;
}
