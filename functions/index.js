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
import { CATEGORY_LABELS, categoriaDe, resolveImage, bylineTexto, postCardHtml, chipsHtml } from './_cards.js';

const SITE_URL = 'https://barberenamimunicipio.top';
// La portada lleva una publicación destacada grande y hasta dos más al lado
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

// Destacado grande de la portada
function destacadoHtml(post) {
  const cat = categoriaDe(post);
  return `<a class="feature" href="/${post.slug}/">
  <img src="${escapeHtml(resolveImage(post))}" alt="" fetchpriority="high">
  <div class="feature-content">
    <span class="tag">● ${CATEGORY_LABELS[cat]} · Publicación destacada</span>
    <h2>${escapeHtml(post.title)}</h2>
    ${post.excerpt ? `<p>${escapeHtml(post.excerpt)}</p>` : ''}
    <span class="byline">${bylineTexto(post)}</span>
  </div>
</a>`;
}

// Destacados pequeños, al lado del grande
function historiaHtml(post) {
  const cat = categoriaDe(post);
  return `<a class="story" href="/${post.slug}/">
  <div class="story-img"><img src="${escapeHtml(resolveImage(post))}" alt="" loading="lazy"></div>
  <div class="story-copy"><span class="tag">${CATEGORY_LABELS[cat]}</span><h3>${escapeHtml(post.title)}</h3><div class="byline">${bylineTexto(post)}</div></div>
</a>`;
}

function destacadosHtml(posts) {
  if (!posts.length) return '';
  const [principal, ...resto] = posts;
  const laterales = resto.slice(0, 2);
  return `<div class="sectionline"><h2>Para empezar</h2><span>01 — Destacados</span></div>
<section class="feature-layout${laterales.length ? '' : ' feature-layout--single'}">
  ${destacadoHtml(principal)}
  ${laterales.length ? `<div class="side-stories">${laterales.map(historiaHtml).join('\n  ')}</div>` : ''}
</section>`;
}

const HERO_HTML = `<section class="hero">
  <div>
    <div class="eyebrow mono"><i class="dot"></i> Un espacio para mirar de cerca</div>
    <h1>Lo que pasa.<br>Lo que pensamos.<br><em>Lo que importa.</em></h1>
  </div>
  <aside class="hero-note"><b>Esto no es un noticiero.</b><p>Un blog independiente para compartir opiniones, acontecimientos, historias y esas cosas de Barberena que vale la pena comentar.</p></aside>
</section>`;

const ICON_BUSCAR = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.2-4.2"/></svg>';

const ACERCA_HTML = `<section class="split-feature" id="acerca">
  <div class="visual"><img src="/images/portada.webp" alt="" loading="lazy"></div>
  <div>
    <span class="tag">Acerca del blog</span>
    <h2>Un espacio independiente. Una mirada local.</h2>
    <p>Barberena Mi Municipio es un blog personal. No es un medio oficial ni habla en nombre de la Municipalidad o de ningún político. Aquí caben las opiniones, las historias y los mensajes que ayudan a poner temas sobre la mesa.</p>
    <a class="readlink" href="/acerca/">Conocer el blog ↗</a>
  </div>
</section>`;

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

  const cardsHtml = gridPosts.length
    ? gridPosts.map(postCardHtml).join('\n')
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
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&display=swap"></noscript>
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
<main class="cb-page">
  <div class="cb-container">
    ${page === 1 ? HERO_HTML + '\n' + destacadosHtml(featuredPosts) : ''}
    <div class="sectionline" id="publicaciones"><h2>En el blog</h2><span>${page === 1 ? '02 — ' : ''}Publicaciones</span></div>
    <div class="filterbar">
      ${chipsHtml('/')}
      <form class="searchbox" action="/buscar/" method="get" role="search">${ICON_BUSCAR}<input type="search" name="q" placeholder="Buscar en el blog…" aria-label="Buscar en el blog" autocomplete="off" enterkeyhint="search"></form>
    </div>
    <div class="cb-post-list">
      ${cardsHtml}
    </div>
    ${paginationHtml(page, totalPages)}
    ${page === 1 ? ACERCA_HTML : ''}
  </div>
</main>
${footerHtml()}
</body>
</html>`;
}
