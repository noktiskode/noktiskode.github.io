// functions/buscar/index.js
//
// Página de búsqueda: /buscar/?q=palabra
// Busca en D1 sobre la columna search_text (ignora tildes y mayúsculas).

import { buscar } from '../_db.js';
import { headerHtml } from '../_header.js';
import { footerHtml } from '../_footer.js';
import { postCardHtml, chipsHtml } from '../_cards.js';

const SITE_URL = 'https://barberenamimunicipio.top';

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
    listHtml = `<div class="cb-post-list">${posts.map(postCardHtml).join('\n')}</div>`;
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
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&display=swap"></noscript>
  <link rel="alternate" type="application/rss+xml" title="Barberena Mi Municipio" href="/feed.xml">
  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" type="image/png" href="/favicon-96x96.png" sizes="96x96">
</head>
<body>
${headerHtml()}
<main class="cb-page">
  <div class="cb-container">
    <header class="cb-page-header">
      <div class="eyebrow mono"><i class="dot"></i> Buscador</div>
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
