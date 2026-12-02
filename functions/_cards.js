// functions/_cards.js
//
// Piezas compartidas por las páginas que listan publicaciones (portada, secciones, archivo,
// buscador y etiquetas): la tarjeta de una publicación, la fecha corta y los filtros de sección.
// No exporta onRequest*, así que Cloudflare Pages no lo trata como una ruta.

import { SITE_URL, escapeHtml } from './_shared.js';

export const CATEGORY_LABELS = { opiniones: 'Opiniones', barberena: 'Barberena', historias: 'Historias', 'santa-rosa': 'Santa Rosa' };
const SECCIONES = [['/', 'Todas'], ['/barberena/', 'Barberena'], ['/santa-rosa/', 'Santa Rosa'], ['/opiniones/', 'Opiniones'], ['/historias/', 'Historias']];

export function categoriaDe(post) {
  return CATEGORY_LABELS[post.category] ? post.category : 'barberena';
}

export function resolveImage(post) {
  if (!post.image_url) return `${SITE_URL}/images/portada.webp`;
  return post.image_url.startsWith('http') ? post.image_url : `${SITE_URL}${post.image_url}`;
}

export function readingMinutes(body) {
  const words = (body || '').split(/\s+/).filter(Boolean).length;
  return Math.floor(words / 200) + 1;
}

// "01 dic 2026" (el CSS lo pasa a mayúsculas)
export function fechaCorta(iso) {
  return new Date(iso)
    .toLocaleDateString('es-GT', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Guatemala' })
    .replace(/\./g, '').replace(/\s+de\s+/g, ' ');
}

// Línea de datos de una publicación: fecha · minutos de lectura
export function bylineTexto(post) {
  return `${fechaCorta(post.published_at)} · ${readingMinutes(post.body)} min de lectura`;
}

function mediaBlock(post, title) {
  if (!post.video_url && !post.image_url) return '';
  const bg = post.image_url
    ? `<img src="${escapeHtml(resolveImage(post))}" alt="${title}" loading="lazy" class="cb-media-bg">`
    : `<img src="/assets/img/default-thumb.png" alt="${title}" loading="lazy" class="cb-media-bg">`;
  const overlay = post.video_url
    ? '<div class="cb-video-mask"><img src="/assets/img/ver-video.png" alt="Este post contiene un video" loading="lazy" class="cb-video-icon"></div>'
    : '';
  return `<a class="cb-post-image${post.video_url ? ' has-video-overlay' : ''}" href="/${post.slug}/">${bg}${overlay}</a>`;
}

// Tarjeta de la lista: imagen, sección, título, resumen y fecha · lectura
export function postCardHtml(post) {
  const title = escapeHtml(post.title);
  const cat = categoriaDe(post);
  return `<article class="cb-post cb-post--${cat}">
  ${mediaBlock(post, title)}
  <span class="cb-post-tag">${CATEGORY_LABELS[cat]}</span>
  <h2><a href="/${post.slug}/">${title}</a></h2>
  ${post.excerpt ? `<p class="cb-post-excerpt">${escapeHtml(post.excerpt)}</p>` : ''}
  <div class="cb-post-meta"><span>${fechaCorta(post.published_at)}</span><span>${readingMinutes(post.body)} min de lectura</span></div>
</article>`;
}

// Filtros de sección (píldoras). `activa` es la ruta de la página actual ('/', '/barberena/'...).
export function chipsHtml(activa) {
  return `<nav class="filters" aria-label="Secciones">${SECCIONES
    .map(([href, texto]) => `<a class="filter"${href === activa ? ' aria-current="page"' : ''} href="${href}">${texto}</a>`)
    .join('')}</nav>`;
}
