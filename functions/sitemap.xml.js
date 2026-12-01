// functions/sitemap.xml.js
// Sitemap dinámico: lee los posts publicados de D1 en cada petición
// (con caché de 1 hora), así lo que publicas desde el panel aparece solo.
// Si la base falla, entrega el sitemap estático de Jekyll como respaldo.

import { paraSitemap } from './_db.js';

const SITE_URL = 'https://barberenamimunicipio.top';

// Páginas fijas que sí deben indexarse (no incluir /buscar/, /admin/, login, etc.)
const STATIC_PATHS = [
  '/',
  '/barberena/',
  '/santa-rosa/',
  '/opiniones/',
  '/historias/',
  '/archivo/',
  '/que-publicamos/',
  '/como-participar/',
  '/manifiesto/',
  '/correcciones/',
  '/privacidad/',
];

function xmlEscape(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  }[c]));
}

function isoDate(value) {
  const d = new Date(value);
  return isNaN(d) ? null : d.toISOString().slice(0, 10);
}

function urlEntry(path, lastmod) {
  return `  <url>\n    <loc>${xmlEscape(SITE_URL + path)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}\n  </url>`;
}

export async function onRequestGet(context) {
  let posts;
  try {
    posts = await paraSitemap(context.env.DB);
  } catch (e) {
    // Respaldo: el sitemap estático generado por Jekyll
    return context.next();
  }

  // Ignora filas sin slug válido
  posts = posts.filter((p) => p && typeof p.slug === 'string' && p.slug.trim() !== '');

  const newest = posts.length ? isoDate(posts[0].published_at) : null;

  const entries = [];
  for (const path of STATIC_PATHS) {
    // Portada y secciones cambian cuando se publica algo nuevo
    const estaticas = ['/que-publicamos/', '/como-participar/', '/manifiesto/', '/correcciones/', '/privacidad/'];
    const dynamic = !estaticas.includes(path);
    entries.push(urlEntry(path, dynamic ? newest : null));
  }
  for (const p of posts) {
    entries.push(urlEntry(`/${encodeURIComponent(p.slug)}/`, isoDate(p.published_at)));
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      'content-type': 'application/xml; charset=UTF-8',
      'cache-control': 'public, max-age=300, s-maxage=3600'
    }
  });
}
