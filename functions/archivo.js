// functions/archivo/index.js
import { ultimos } from './_db.js';
import { headerHtml } from './_header.js';
import { footerHtml } from './_footer.js';
import { postCardHtml } from './_cards.js';
import { mastheadHtml } from './_masthead.js';
const SITE_URL = 'https://barberenamimunicipio.top';

export async function onRequestGet({ env }) {
  let posts = [];
  try {
    posts = await ultimos(env.DB, { limite: 1000 });
  } catch (e) { posts = []; }

  return new Response(renderArchivo(posts), {
    headers: { 'content-type': 'text/html; charset=UTF-8' }
  });
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
function renderArchivo(posts) {
  const listHtml = posts.length
    ? posts.map(postCardHtml).join('\n')
    : '<p class="cb-empty">Todavía no hay publicaciones.</p>';
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <script>(function(){try{var t=localStorage.getItem('bmm-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Archivo — Barberena Mi Municipio</title>
  <meta name="description" content="La biblioteca completa del blog, ordenada de la más reciente a la más antigua.">
  <link rel="canonical" href="${SITE_URL}/archivo/">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,700;1,400;1,700&family=Open+Sans:ital,wght@0,300;0,400;0,600;0,700;0,800;1,300;1,400&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,700;1,400;1,700&family=Open+Sans:ital,wght@0,300;0,400;0,600;0,700;0,800;1,300;1,400&display=swap"></noscript>
  <link rel="alternate" type="application/rss+xml" title="Barberena Mi Municipio" href="/feed.xml">
  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" type="image/png" href="/favicon-96x96.png" sizes="96x96">
</head>
<body>
${headerHtml()}
${mastheadHtml({ titulo: 'Archivo', subtitulo: 'La biblioteca completa del blog, ordenada de la más reciente a la más antigua.' })}
<main class="cb-page">
  <div class="cb-container cb-narrow">
    <div class="cb-post-list">
      ${listHtml}
    </div>
  </div>
</main>
${footerHtml()}
</body>
</html>`;
}
