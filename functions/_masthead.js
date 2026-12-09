// functions/_masthead.js
//
// Cabecera grande con imagen de fondo, al estilo Clean Blog: título centrado sobre una foto
// oscurecida. La usan la portada, las secciones, el archivo, el buscador, las etiquetas, las
// páginas fijas y, en su variante "post", cada publicación.
//
// Recibe texto SIN escapar: aquí se escapa. Las páginas fijas de Jekyll usan su gemelo,
// _includes/masthead.html. No exporta onRequest*, así que Cloudflare Pages no lo trata como ruta.

import { escapeHtml } from './_shared.js';

export const IMAGEN_PORTADA = '/images/portada.webp';

// tipo: 'sitio' (portada), 'pagina' (secciones y páginas) o 'post' (publicación)
// meta: HTML ya armado y seguro (solo se usa en 'post')
export function mastheadHtml({ titulo, subtitulo = '', imagen = IMAGEN_PORTADA, tipo = 'pagina', meta = '', kicker = '' }) {
  const clase = tipo === 'post' ? 'cb-heading cb-heading--post' : `cb-heading cb-heading--${tipo}`;
  return `<header class="cb-masthead cb-masthead--${tipo}">
  <img src="${escapeHtml(imagen)}" alt="" fetchpriority="high" decoding="async">
  <div class="cb-container">
    <div class="${clase}">
      ${kicker ? `<p class="cb-heading-kicker">${escapeHtml(kicker)}</p>` : ''}
      <h1>${escapeHtml(titulo)}</h1>
      ${subtitulo ? `<p class="cb-subheading">${escapeHtml(subtitulo)}</p>` : ''}
      ${meta ? `<p class="cb-heading-meta">${meta}</p>` : ''}
    </div>
  </div>
</header>`;
}
