// functions/index.js
//
// Sirve la portada del sitio leyendo los posts desde Cloudflare D1.
// Reemplaza al index.html generado por Jekyll para que los posts
// creados desde el panel de admin (que solo existen en la base de datos)
// aparezcan sin necesitar un build de Jekyll.

import { destacados, ultimos, paginaExcluyendo } from './_db.js';

const SITE_URL = 'https://barberenamimunicipio.top';
const CATEGORY_LABELS = { opiniones: 'Opiniones', barberena: 'Barberena', historias: 'Historias', 'santa-rosa': 'Santa Rosa' };
// Cuántas tarjetas lleva el carrusel de destacados (en computadora se ven 3 a la vez)
const CAROUSEL_SIZE = 6;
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
  return new Date(iso).toLocaleDateString('es-GT', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function headerHtml() {
  return `<nav class="app-tabs" aria-label="Accesos"><a href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>Inicio</a><a href="/buscar/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4-4"/></svg>Buscar</a><a href="/archivo/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v4H4zM6 8v12h12V8M10 12h4"/></svg>Archivo</a><a href="/que-publicamos/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 8v5m0-9v.1"/></svg>Acerca</a></nav>
<header class="cb-navbar">
  <div class="cb-container cb-navbar-inner">
    <a class="cb-brand" href="/">
      <img src="/images/bmm-orange-logo.svg" alt="" class="cb-brand-icon">
      <span>Barberena Mi Municipio</span>
    </a>
    <nav id="mainNav" class="cb-nav" aria-label="Navegación principal">
      <a href="/">Inicio</a>
      <a href="/barberena/">Barberena</a>
      <a href="/santa-rosa/">Santa Rosa</a>
      <a href="/opiniones/">Opiniones</a>
      <a href="/historias/">Historias</a>
      <a href="/archivo/">Archivo</a>
    </nav>
    <div class="cb-nav-actions">
      <button class="cb-search-toggle" type="button" aria-label="Buscar" aria-expanded="false" aria-controls="searchPanel">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.2-4.2"/></svg>
      </button>
      <button class="cb-theme-toggle" type="button" aria-label="Cambiar a modo oscuro" aria-pressed="false">
        <svg class="icon-sun" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M4.9 4.9 6.3 6.3M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g></svg>
        <svg class="icon-moon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
      </button>
      <button class="cb-menu-toggle" type="button" aria-label="Abrir menú" aria-expanded="false" aria-controls="mainNav"><span></span><span></span><span></span></button>
    </div>
  </div>
  <div class="cb-search-panel" id="searchPanel" hidden>
    <div class="cb-container">
      <form class="cb-search-bar" action="/buscar/" method="get" role="search">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.2-4.2"/></svg>
        <input type="search" name="q" placeholder="Buscar publicaciones…" aria-label="Buscar publicaciones" autocomplete="off" enterkeyhint="search">
        <button type="button" class="cb-search-close" aria-label="Cerrar búsqueda">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </form>
    </div>
  </div>
</header>
<nav class="app-chips" aria-label="Secciones"><a href="/">Todo</a><a href="/barberena/">Barberena</a><a href="/santa-rosa/">Santa Rosa</a><a href="/opiniones/">Opiniones</a><a href="/historias/">Historias</a></nav>
<script>document.addEventListener('DOMContentLoaded',function(){document.querySelectorAll('.app-tabs a,.app-chips a').forEach(function(a){if(a.getAttribute('href')===location.pathname)a.setAttribute('aria-current','page')})})</script>
<script>
(function(){
  var b=document.querySelector('.cb-menu-toggle'),n=document.getElementById('mainNav');
  var s=document.querySelector('.cb-search-toggle'),p=document.getElementById('searchPanel');
  var i=p&&p.querySelector('input'),c=p&&p.querySelector('.cb-search-close');
  function setMenu(open){var h=document.querySelector('.cb-navbar');n.classList.toggle('is-open',open);if(h)h.classList.toggle('menu-open',open);document.body.classList.toggle('menu-open',open);b.setAttribute('aria-expanded',open?'true':'false');b.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');}
  function closeMenu(){if(n&&b)setMenu(false);}
  function openSearch(){closeMenu();p.hidden=false;s.setAttribute('aria-expanded','true');setTimeout(function(){if(i)i.focus();},30);}
  function closeSearch(){p.hidden=true;s.setAttribute('aria-expanded','false');}
  if(b&&n){
    b.addEventListener('click',function(){if(p&&!p.hidden)closeSearch();setMenu(!n.classList.contains('is-open'));});
    document.addEventListener('click',function(e){if(n.classList.contains('is-open')&&!n.contains(e.target)&&!b.contains(e.target))closeMenu();});
    n.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('a'))closeMenu();});
  }
  if(s&&p&&i&&c){
    s.addEventListener('click',function(){if(p.hidden)openSearch();else closeSearch();});
    c.addEventListener('click',closeSearch);
    document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(!p.hidden)closeSearch();if(n&&n.classList.contains('is-open'))closeMenu();}});
    document.addEventListener('click',function(e){if(!p.hidden&&!p.contains(e.target)&&!s.contains(e.target))closeSearch();});
  }
})();
(function(){
  var STORAGE_KEY='bmm-theme',btn=document.querySelector('.cb-theme-toggle');
  if(!btn)return;
  function isDarkNow(){var t=document.documentElement.getAttribute('data-theme');if(t==='dark')return true;if(t==='light')return false;return window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;}
  function updateLabel(dark){btn.setAttribute('aria-pressed',dark?'true':'false');btn.setAttribute('aria-label',dark?'Cambiar a modo claro':'Cambiar a modo oscuro');}
  updateLabel(isDarkNow());
  btn.addEventListener('click',function(){var next=isDarkNow()?'light':'dark';document.documentElement.setAttribute('data-theme',next);try{localStorage.setItem(STORAGE_KEY,next);}catch(e){}updateLabel(next==='dark');});
})();
</script>`;
}
function footerHtml() {
  const year = new Date().getFullYear();
  return `<footer class="cb-footer">
  <div class="cb-container">
    <a href="/" class="cb-footer-brand">
      <img src="/images/bmm-black-logo.svg" alt="">
      <span>Barberena Mi Municipio</span>
    </a>
    <p>Blog personal · Opiniones abiertas · Página independiente</p>
    <nav aria-label="Enlaces del pie de página">
      <a href="/que-publicamos/">¿Qué publicamos?</a>
      <a href="/como-participar/">¿Cómo participar?</a>
      <a href="/manifiesto/">Manifiesto</a>
      <a href="https://www.facebook.com/BarberenaMiMunicipio/" target="_blank" rel="noopener">Facebook</a>
    </nav>
    <small>© ${year} Barberena Mi Municipio</small>
  </div>
</footer>`;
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

function destacadoCard(post, i, total) {
  const title = escapeHtml(post.title);
  const cat = CATEGORY_LABELS[post.category] ? post.category : 'barberena';
  const img = `<img src="${resolveImage(post)}" alt=""${i === 0 ? ' fetchpriority="high"' : (i < 3 ? '' : ' loading="lazy" decoding="async"')}>`;
  return `<li class="dest-slide" role="group" aria-roledescription="publicación" aria-label="${i + 1} de ${total}">
      <article class="dest-card">
        <div class="dest-media">${img}<span class="dest-badge" data-cat="${cat}">${CATEGORY_LABELS[cat]}</span></div>
        <div class="dest-body">
          <p class="dest-meta"><span>${ICON_CAL}${fechaCorta(post.published_at)}</span><span>${ICON_CLOCK}${readingMinutes(post.body)} min de lectura</span></p>
          <h3 class="dest-title"><a href="/${post.slug}/">${title}</a></h3>
          ${post.excerpt ? `<p class="dest-excerpt">${escapeHtml(post.excerpt)}</p>` : ''}
          <a class="dest-cta" href="/${post.slug}/" aria-label="Leer publicación: ${title}">Leer publicación ${ICON_ARROW}</a>
        </div>
      </article>
    </li>`;
}

function destacadosHtml(featuredPosts) {
  if (!featuredPosts.length) return '';
  const cards = featuredPosts.map((p, i) => destacadoCard(p, i, featuredPosts.length)).join('\n    ');
  return `<section class="dest" id="destCarrusel" aria-roledescription="carrusel" aria-label="Publicaciones destacadas">
  <div class="cb-container">
    <header class="dest-head">
      <span class="dest-chip">Destacados</span>
      <h2>De tishudos para tishudos</h2>
    </header>
    <div class="dest-wrap">
      <div class="dest-viewport">
        <ul class="dest-track" aria-live="off">
    ${cards}
        </ul>
      </div>
      <button type="button" class="dest-arrow dest-prev" aria-label="Publicaciones anteriores"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <button type="button" class="dest-arrow dest-next" aria-label="Publicaciones siguientes"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </div>
    <div class="dest-dots" role="group" aria-label="Elegir posición del carrusel"></div>
  </div>
</section>`;
}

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

  const destHtml = destacadosHtml(featuredPosts);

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
${destHtml}
<main class="cb-page">
  <div class="cb-container">
    <header class="cb-page-header">
      <h1>Las últimas</h1>
      <p>Historias, opiniones y cosas que vale la pena comentar sobre Barberena.</p>
    </header>
    <div class="cb-post-list">
      ${cardsHtml}
    </div>
    ${paginationHtml(page, totalPages)}
  </div>
</main>
${footerHtml()}
<script>
(function () {
  var root = document.getElementById('destCarrusel');
  if (!root) return;
  var vp = root.querySelector('.dest-viewport');
  var track = root.querySelector('.dest-track');
  var originals = [].slice.call(track.children);
  var n = originals.length;
  var dotsBox = root.querySelector('.dest-dots');
  var prevBtn = root.querySelector('.dest-prev');
  var nextBtn = root.querySelector('.dest-next');
  var per = 1, loop = false, idx = 0, dots = [];
  var busy = false, busyTimer = null;
  var DURATION = 6000, remaining = DURATION, startedAt = 0, timer = null;
  var hovering = false, inView = true;
  var reducido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Bucle infinito: un juego de copias antes y otro después de las tarjetas reales
  function clones() {
    return originals.map(function (s) {
      var c = s.cloneNode(true);
      c.classList.add('dest-clone');
      c.setAttribute('aria-hidden', 'true');
      [].forEach.call(c.querySelectorAll('a,button'), function (el) { el.setAttribute('tabindex', '-1'); });
      [].forEach.call(c.querySelectorAll('img'), function (im) { im.removeAttribute('fetchpriority'); im.loading = 'lazy'; });
      return c;
    });
  }
  clones().forEach(function (c) { track.insertBefore(c, originals[0]); });
  clones().forEach(function (c) { track.appendChild(c); });

  function mod(i) { return ((i % n) + n) % n; }
  function step() {
    var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return originals[0].getBoundingClientRect().width + gap;
  }
  function pos(i) { return ((loop ? n : 0) + i) * step(); }
  function place(i, animate) {
    track.style.transition = animate ? '' : 'none';
    track.style.transform = 'translate3d(' + (-pos(i)) + 'px,0,0)';
    if (!animate) void track.offsetWidth;
  }
  function paintDots() {
    var a = mod(idx);
    dots.forEach(function (d, i) {
      if (i === a) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
    });
  }
  // Si quedó sobre una copia, vuelve a la tarjeta real equivalente sin animación (no se nota)
  function normalize() {
    if (loop && (idx < 0 || idx >= n)) { idx = mod(idx); place(idx, false); }
  }
  function settle() { busy = false; normalize(); }
  function go(target) {
    if (!loop || busy) return;
    idx = target;
    place(idx, true);
    paintDots();
    busy = true;
    clearTimeout(busyTimer);
    busyTimer = setTimeout(settle, reducido ? 0 : 560);
  }
  track.addEventListener('transitionend', function (e) {
    if (e.target === track && e.propertyName === 'transform') { clearTimeout(busyTimer); settle(); }
  });
  function next() { go(idx + 1); }
  function prev() { go(idx - 1); }

  function buildDots() {
    dotsBox.innerHTML = '';
    dots = [];
    for (var i = 0; i < n; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'dest-dot';
      b.setAttribute('aria-label', 'Ir a la publicación ' + (i + 1) + ' de ' + n);
      b.appendChild(document.createElement('span'));
      b.addEventListener('click', (function (k) { return function () { go(k); restart(); }; })(i));
      dotsBox.appendChild(b);
      dots.push(b);
    }
  }
  function measure() {
    per = parseInt(getComputedStyle(track).getPropertyValue('--per'), 10) || 1;
    loop = n > per;
    root.classList.toggle('sin-control', !loop);
    if (dots.length !== n) buildDots();
    busy = false;
    idx = loop ? mod(idx) : 0;
    place(idx, false);
    paintDots();
  }

  // Deslizar con el dedo o el mouse
  var dragging = false, moved = false, pid = null, startX = 0, dx = 0, startT = 0, suppress = false;
  vp.addEventListener('pointerdown', function (e) {
    if (!loop || busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
    dragging = true; moved = false; pid = e.pointerId; startX = e.clientX; dx = 0; startT = Date.now();
    pauseAuto();
  });
  vp.addEventListener('pointermove', function (e) {
    if (!dragging || e.pointerId !== pid) return;
    dx = e.clientX - startX;
    if (!moved) {
      if (Math.abs(dx) < 6) return;
      moved = true;
      track.style.transition = 'none';
      vp.classList.add('is-dragging');
      try { vp.setPointerCapture(pid); } catch (err) {}
    }
    track.style.transform = 'translate3d(' + (-pos(idx) + dx) + 'px,0,0)';
  });
  function endDrag(e) {
    if (!dragging || e.pointerId !== pid) return;
    dragging = false;
    vp.classList.remove('is-dragging');
    try { vp.releasePointerCapture(pid); } catch (err) {}
    if (moved) {
      suppress = true;
      setTimeout(function () { suppress = false; }, 60);
      var v = dx / ((Date.now() - startT) || 1);
      var th = Math.min(60, step() * 0.15);
      if (dx < -th || (v < -0.5 && dx < -20)) go(idx + 1);
      else if (dx > th || (v > 0.5 && dx > 20)) go(idx - 1);
      else place(idx, true);
    }
    restart();
  }
  vp.addEventListener('pointerup', endDrag);
  vp.addEventListener('pointercancel', endDrag);
  // Tras arrastrar no debe activarse ningún enlace
  track.addEventListener('click', function (e) { if (suppress) { e.preventDefault(); e.stopPropagation(); } }, true);
  track.addEventListener('dragstart', function (e) { e.preventDefault(); });

  // Avance automático con pausa: al reanudar continúa con el tiempo que faltaba
  function schedule() {
    clearTimeout(timer);
    startedAt = Date.now();
    timer = setTimeout(function () { next(); remaining = DURATION; schedule(); }, remaining);
  }
  function canRun() { return loop && !hovering && inView && !document.hidden && !dragging; }
  function pauseAuto() {
    if (!timer) return;
    clearTimeout(timer); timer = null;
    remaining = Math.max(400, remaining - (Date.now() - startedAt));
  }
  function resumeAuto() { if (!timer && canRun()) schedule(); }
  function restart() { clearTimeout(timer); timer = null; remaining = DURATION; if (canRun()) schedule(); }

  if (prevBtn) prevBtn.addEventListener('click', function () { prev(); restart(); });
  if (nextBtn) nextBtn.addEventListener('click', function () { next(); restart(); });

  // Pausa con el mouse (no con el dedo), con el foco de teclado y si el carrusel no se ve
  root.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hovering = true; pauseAuto(); } });
  root.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hovering = false; resumeAuto(); } });
  root.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches(':focus-visible')) pauseAuto(); });
  root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) resumeAuto(); });
  document.addEventListener('visibilitychange', function () { document.hidden ? pauseAuto() : resumeAuto(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      inView ? resumeAuto() : pauseAuto();
    }, { threshold: 0.15 }).observe(root);
  }

  var rt = null;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { measure(); restart(); }, 120);
  });

  measure();
  restart();
})();
</script>
</body>
</html>`;
}
