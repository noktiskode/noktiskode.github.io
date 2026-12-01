// functions/[slug].js
//
// Sirve la página de un post leyendo de Cloudflare D1, replicando el layout
// real del sitio (_layouts/post.html + header/footer). Si el slug no
// existe en la tabla `posts`, delega la solicitud al sitio estático de
// Jekyll (context.next()) — así las páginas que no son posts (categorías,
// historia, manifiesto...) siguen funcionando sin cambios.

import { SITE_URL, escapeHtml, slugify, tagUrl } from './_shared.js';
import { headerHtml } from './_header.js';
import { footerHtml } from './_footer.js';
import { postPorSlug, relacionados } from './_db.js';

const ICON_CAL = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const ICON_CLOCK = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CATEGORY_LABELS = { opiniones: 'Opiniones', barberena: 'Barberena', historias: 'Historias', 'santa-rosa': 'Santa Rosa' };

export async function onRequestGet(context) {
  const { params, next } = context;
  const slug = params.slug;

  if (!slug || slug.includes('.') || slug === 'admin' || slug === 'login.html') {
    return next();
  }

  let post;
  let related = [];
  try {
    post = await postPorSlug(context.env.DB, slug);
    if (!post) return next();
    related = await relacionados(context.env.DB, post, 3);
  } catch (e) {
    return next();
  }

  return new Response(renderPost(post, slug, related), {
    headers: { 'content-type': 'text/html; charset=UTF-8' }
  });
}

// ---------- Seguridad del contenido ----------
// Solo el editor escribe posts, pero el texto igual se trata como no confiable: un enlace
// "javascript:" o un atributo onclick en un post no debe poder ejecutarse en el navegador de nadie.

// Enlaces e imágenes: lista blanca de esquemas (mejor que una lista negra, porque el navegador
// ignora tabuladores y saltos de línea dentro de una URL y así se disfrazan los ataques).
// La URL llega ya escapada con escapeHtml. Devuelve '' si no es segura.
function urlSegura(url, esImagen) {
  const t = String(url || '').trim();
  if (/^https?:\/\//i.test(t)) return t;
  if (/^\/(?!\/)/.test(t)) return t; // ruta del propio sitio
  if (!esImagen && (t.startsWith('#') || /^mailto:/i.test(t))) return t;
  return '';
}

function decodificarEntidades(v) {
  return v
    .replace(/&#x([0-9a-f]+);?/gi, (m, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);?/g, (m, d) => String.fromCharCode(Number(d)))
    .replace(/&colon;/gi, ':').replace(/&(tab|newline);/gi, '');
}

// HTML escrito a mano (figure/div/img): se quitan scripts, atributos on*="..." y URLs
// javascript:/vbscript:/data:text/html. Se agrega carga diferida a las imágenes.
function sanearHtmlCrudo(html) {
  let h = html
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<\/?script\b[^>]*>/gi, '');
  h = h.replace(/<[a-z][^>]*>/gi, (etiqueta) => {
    let t = etiqueta;
    for (let i = 0; i < 6 && /[\s/]on[a-z]+\s*=/i.test(t); i++) {
      t = t.replace(/[\s/]on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, ' ');
    }
    return t.replace(/([\s/](?:href|src|xlink:href|action|formaction|poster|srcset)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
      (m, pre, a, b, c) => {
        const limpio = decodificarEntidades(a ?? b ?? c ?? '').replace(/[\u0000-\u0020\u007f-\u009f]+/g, '').toLowerCase();
        return /^(javascript|vbscript|data:text\/html)/.test(limpio) ? `${pre}"#"` : m;
      });
  });
  return h
    .replace(/<img\b(?![^>]*\sloading\s*=)/gi, '<img loading="lazy"')
    .replace(/<img\b(?![^>]*\sdecoding\s*=)/gi, '<img decoding="async"');
}

function markdownToHtml(md) {
  if (!md) return '';
  // Separa el cuerpo en bloques de HTML crudo (figure/div/img sueltos, que
  // ya vienen escritos a mano en tus posts) y bloques de texto/markdown.
  const htmlBlockRegex = /<figure[\s\S]*?<\/figure>|<div[\s\S]*?<\/div>|<img[^>]*>/gi;
  const parts = [];
  let lastIndex = 0;
  let match;
  while ((match = htmlBlockRegex.exec(md)) !== null) {
    if (match.index > lastIndex) parts.push({ type: 'text', content: md.slice(lastIndex, match.index) });
    parts.push({ type: 'html', content: match[0] });
    lastIndex = htmlBlockRegex.lastIndex;
  }
  if (lastIndex < md.length) parts.push({ type: 'text', content: md.slice(lastIndex) });

  return parts
    .map((part) => (part.type === 'html' ? sanearHtmlCrudo(part.content.trim()) : textBlockToHtml(part.content)))
    .filter(Boolean)
    .join('\n');
}

function textBlockToHtml(text) {
  const blocks = text.trim().split(/\n\s*\n/).filter((b) => b.trim());
  return blocks
    .map((block) => {
      // Las etiquetas de imágenes y enlaces se guardan aparte mientras se aplican negritas y
      // cursivas, para que un * o un _ dentro de una URL o de un alt no rompa el HTML.
      const piezas = [];
      const guardar = (pieza) => { piezas.push(pieza); return `\u0000${piezas.length - 1}\u0000`; };
      let html = escapeHtml(block.replace(/\u0000/g, '').trim());
      // Imagen markdown: ![alt](url)
      html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (m, alt, url) => {
        const u = urlSegura(url, true);
        if (!u) return '';
        return guardar(`<img src="${u}" alt="${alt.replace(/[*_]/g, '')}" loading="lazy" decoding="async" style="max-width:100%;border-radius:8px;">`);
      });
      // Enlace markdown: [texto](url). Si la URL no es segura queda solo el texto.
      html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, url) => {
        const u = urlSegura(url, false);
        return u ? guardar(`<a href="${u}" target="_blank" rel="noopener">`) + t + guardar('</a>') : t;
      });
      html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
      html = html.replace(/\n/g, '<br>');
      html = html.replace(/\u0000(\d+)\u0000/g, (m, i) => piezas[Number(i)]);
      return `<p>${html}</p>`;
    })
    .join('\n');
}

function videoEmbed(url) {
  if (!url) return '';
  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    let videoId = '';
    if (url.includes('youtu.be/')) videoId = url.split('youtu.be/')[1].split('?')[0];
    else if (url.includes('watch?v=')) videoId = url.split('v=')[1].split('&')[0];
    else if (url.includes('/embed/')) videoId = url.split('/embed/')[1].split('?')[0];
    return `<div class="video-wrapper youtube-wrapper"><iframe src="https://www.youtube.com/embed/${videoId}" frameborder="0" allowfullscreen loading="lazy"></iframe></div>`;
  }
  if (url.includes('facebook.com')) {
    return `<div id="fb-root"></div>
<script async defer crossorigin="anonymous" src="https://connect.facebook.net/es_LA/sdk.js#xfbml=1&version=v19.0"></script>
<div class="video-wrapper fb-video-wrapper"><div class="fb-video" data-href="${escapeHtml(url)}" data-width="auto" data-show-text="false"></div></div>`;
  }
  return '';
}

// Fuentes: solo enlaces http/https; las que no traen enlace se muestran como texto.
function fuentesLimpias(lista) {
  return (Array.isArray(lista) ? lista : []).map((f) => {
    const t = String((f && f.t) || '').trim();
    const u = String((f && f.u) || '').trim();
    return { t, u: /^https?:\/\/\S+$/i.test(u) ? u : '' };
  }).filter((f) => f.t || f.u).slice(0, 10);
}

function renderPost(post, slug, related) {
  const title = escapeHtml(post.title);
  const desc = escapeHtml((post.excerpt || '').slice(0, 155));
  const canonical = `${SITE_URL}/${slug}/`;
  const image = post.image_url
    ? (post.image_url.startsWith('http') ? post.image_url : `${SITE_URL}${post.image_url}`)
    : `${SITE_URL}/images/portada.webp`;
  const bodyHtml = markdownToHtml(post.body);
  const fecha = new Date(post.published_at).toLocaleDateString('es-GT', { timeZone: 'America/Guatemala', day: 'numeric', month: 'long', year: 'numeric' });
  const publishedIso = new Date(post.published_at).toISOString();
  const categoryLabel = CATEGORY_LABELS[post.category] || 'Barberena';
  const words = (post.body || '').split(/\s+/).filter(Boolean).length;
  const minutes = Math.floor(words / 200) + 1;
  const robotsTag = post.noindex ? '<meta name="robots" content="noindex, follow">' : '';

  const fuentes = fuentesLimpias(post.sources);
  const fuentesHtml = fuentes.length
    ? `<aside class="cb-sources" aria-labelledby="cb-sources-title"><h2 id="cb-sources-title">Fuentes</h2><ul>
${fuentes.map((f) => f.u
    ? `      <li><a href="${escapeHtml(f.u)}" target="_blank" rel="noopener noreferrer">${escapeHtml(f.t || f.u)}</a></li>`
    : `      <li>${escapeHtml(f.t)}</li>`).join('\n')}
    </ul></aside>`
    : '';

  const tagsHtml = (post.tags && post.tags.length)
    ? `<div class="cb-tags"><p class="cb-tags-label">Etiquetas</p>${post.tags.map((t) => `<a class="cb-tag" href="${tagUrl(t)}">${escapeHtml(t)}</a>`).join('')}</div>`
    : '';

  const relatedHtml = (related && related.length)
    ? `<section class="cb-related"><h2>También puedes leer</h2><div class="cb-related-grid">
${related.slice(0, 3).map((r) => `      <a class="cb-related-card" href="/${r.slug}/"><small>${new Date(r.published_at).toLocaleDateString('es-GT', { timeZone: 'America/Guatemala', day: '2-digit', month: '2-digit', year: 'numeric' })}</small><h3>${escapeHtml(r.title)}</h3></a>`).join('\n')}
    </div></section>`
    : '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    headline: String(post.title || '').slice(0, 110),
    description: (post.excerpt || '').slice(0, 300),
    image: [image],
    datePublished: publishedIso,
    dateModified: new Date(post.updated_at || post.published_at).toISOString(),
    inLanguage: 'es-GT',
    articleSection: categoryLabel,
    keywords: (post.tags || []).join(', '),
    wordCount: words,
    ...(fuentes.length ? { citation: fuentes.map((f) => (f.u ? { '@type': 'CreativeWork', name: f.t || f.u, url: f.u } : f.t)) } : {}),
    author: { '@type': 'Organization', name: 'Barberena Mi Municipio', url: SITE_URL },
    publisher: {
      '@type': 'Organization',
      name: 'Barberena Mi Municipio',
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/images/bmm-orange-logo.svg` }
    }
  };
  // "<" escapado para que el contenido nunca pueda cerrar la etiqueta <script>.
  const jsonLdHtml = `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`;

  const mediaHtml = post.video_url
    ? `<div class="cb-article-image">${videoEmbed(post.video_url)}</div>`
    : (post.image_url ? `<figure class="cb-article-image"><img src="${image}" alt="${title}" fetchpriority="high" decoding="async"></figure>` : '');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <script>(function(){try{var t=localStorage.getItem('bmm-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <meta name="description" content="${desc}">
  ${robotsTag}
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Barberena Mi Municipio">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${desc}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${image}">
  <meta property="og:locale" content="es_GT">
  <meta property="article:published_time" content="${publishedIso}">
  ${post.tags && post.tags.length ? post.tags.map((t) => `<meta property="article:tag" content="${escapeHtml(t)}">`).join('\n  ') : ''}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${desc}">
  <meta name="twitter:image" content="${image}">
  <link rel="canonical" href="${canonical}">
  ${jsonLdHtml}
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
<main class="cb-post-page">
  <article class="cb-article">
    <header class="cb-article-header">
      <div class="meta"><a href="/${post.category}/">${categoryLabel}</a><span>${ICON_CAL}${fecha}</span><span>${ICON_CLOCK}${minutes} min de lectura</span></div>
      <h1>${title}</h1>
      ${post.excerpt ? `<p class="cb-article-lead">${escapeHtml(post.excerpt)}</p>` : ''}
    </header>
    ${mediaHtml}
    <div class="cb-article-body">${bodyHtml}</div>
    ${fuentesHtml}
    <div class="cb-share" data-share data-url="${escapeHtml(canonical)}" data-title="${title}">
      <span class="cb-share-label">Compartir:</span>
      <button type="button" class="cb-share-native" data-share-native hidden aria-label="Compartir publicación">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>
        <span>Compartir</span>
      </button>
      <div class="cb-share-fallback" data-share-fallback hidden aria-label="Opciones para compartir">
        <a class="cb-share-btn cb-share-facebook" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonical)}" target="_blank" rel="noopener" aria-label="Compartir en Facebook" title="Facebook">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
        </a>
        <a class="cb-share-btn cb-share-x" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(canonical)}" target="_blank" rel="noopener" aria-label="Compartir en X" title="X">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
        </a>
        <a class="cb-share-btn cb-share-whatsapp" href="https://api.whatsapp.com/send?text=${encodeURIComponent(post.title)}%20${encodeURIComponent(canonical)}" target="_blank" rel="noopener" aria-label="Compartir en WhatsApp" title="WhatsApp">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
        </a>
        <button type="button" class="cb-share-btn cb-share-copy" data-share-copy aria-label="Copiar enlace" title="Copiar enlace">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
        </button>
      </div>
    </div>
    ${tagsHtml}
    <div class="cb-after"><strong>Barberena Mi Municipio</strong><br>Blog personal · Opiniones abiertas. Un espacio independiente para hablar de Barberena.</div>
    ${relatedHtml}
  </article>
</main>
<div class="site-back"><a href="" data-site-back aria-label="Volver a la página anterior">← Volver</a></div>
${footerHtml()}
<script src="/assets/js/site-ui.js" defer></script>
</body>
</html>`;
}
