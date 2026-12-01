// functions/feed.xml.js
// Feed RSS 2.0 con las publicaciones más recientes, leídas de D1.
// Los lectores de RSS (Feedly, Inoreader, etc.) y los bots de noticias lo usan
// para enterarse de cada publicación nueva sin tener que entrar al sitio.
//
// Solo lleva título, resumen, imagen y enlace: el texto completo se lee en el sitio.
// No incluye publicaciones marcadas como noindex (igual que el sitemap).
// El caché en el borde (TTL_FEED) lo aplica functions/_middleware.js.

import { SITE_URL } from './_shared.js';
import { ultimos } from './_db.js';

const CANTIDAD = 30;
const TITULO = 'Barberena Mi Municipio';
const DESCRIPCION = 'Blog personal sobre Barberena y El Cerinal: opiniones, historias, acontecimientos y cosas que vale la pena comentar.';
const CATEGORIAS = { opiniones: 'Opiniones', barberena: 'Barberena', historias: 'Historias', 'santa-rosa': 'Santa Rosa' };

function xml(texto) {
  return String(texto == null ? '' : texto)
    // caracteres de control que hacen inválido un XML
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
}

function urlAbsoluta(url) {
  if (!url) return '';
  return /^https?:\/\//i.test(url) ? url : SITE_URL + (url.startsWith('/') ? '' : '/') + url;
}

// Resumen: el excerpt del post; si no tiene, las primeras palabras del cuerpo sin marcas.
function resumen(post) {
  const base = (post.excerpt || '').trim()
    || String(post.body || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*_#>`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  return base.length > 300 ? base.slice(0, 297).replace(/\s+\S*$/, '') + '…' : base;
}

function fechaRfc822(valor) {
  const d = new Date(valor);
  return isNaN(d) ? null : d.toUTCString();
}

export async function onRequestGet(context) {
  let posts;
  try {
    posts = await ultimos(context.env.DB, { limite: CANTIDAD + 10 });
  } catch (e) {
    return new Response('El feed no está disponible por ahora.', {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=UTF-8', 'retry-after': '60' }
    });
  }

  posts = posts
    .filter((p) => p && !p.noindex && typeof p.slug === 'string' && p.slug.trim() !== '' && fechaRfc822(p.published_at))
    .slice(0, CANTIDAD);

  const items = posts.map((p) => {
    const enlace = `${SITE_URL}/${encodeURIComponent(p.slug)}/`;
    const imagen = urlAbsoluta(p.image_url);
    const categorias = [CATEGORIAS[p.category] || 'Barberena', ...(p.tags || [])];
    return `    <item>
      <title>${xml(p.title)}</title>
      <link>${xml(enlace)}</link>
      <guid isPermaLink="true">${xml(enlace)}</guid>
      <pubDate>${fechaRfc822(p.published_at)}</pubDate>
${categorias.map((c) => `      <category>${xml(c)}</category>`).join('\n')}
      <description>${xml(resumen(p))}</description>${imagen ? `\n      <media:content url="${xml(imagen)}" medium="image"/>` : ''}
    </item>`;
  });

  const ultima = posts.length ? fechaRfc822(posts[0].published_at) : new Date().toUTCString();

  const cuerpo = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${xml(TITULO)}</title>
    <link>${SITE_URL}/</link>
    <description>${xml(DESCRIPCION)}</description>
    <language>es-GT</language>
    <lastBuildDate>${ultima}</lastBuildDate>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/>
${items.join('\n')}
  </channel>
</rss>
`;

  return new Response(cuerpo, {
    headers: {
      'content-type': 'application/rss+xml; charset=UTF-8',
      'cache-control': 'public, max-age=300, s-maxage=600'
    }
  });
}
