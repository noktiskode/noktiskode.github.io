// functions/_shared.js
//
// Código común entre las páginas generadas desde la base de datos
// ([slug].js y etiqueta/[tag].js). No exporta onRequest*, así que
// Cloudflare Pages no lo trata como una ruta.

export const SITE_URL = 'https://barberenamimunicipio.top';

export function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// Misma lógica que el panel: sin tildes, minúsculas, guiones.
export function slugify(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}

export function tagUrl(tag) {
  return '/etiqueta/' + slugify(tag) + '/';
}
