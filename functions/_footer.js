// functions/_footer.js
//
// Parte inferior del sitio: el pie de página (marca, enlaces legales y copyright) y la barra
// de accesos que se ve abajo en el celular (Inicio, Buscar, Archivo, Acerca).
// Los enlaces de ¿Qué publicamos?, ¿Cómo participar?, Manifiesto y Facebook no van aquí:
// ya están en la página Acerca.
//
// Es el ÚNICO lugar donde se define. Lo usan todas las páginas que arma el sitio desde la base
// de datos y, para las páginas fijas de Jekyll, se copia a _includes/footer.html con:
//     node scripts/sincronizar-includes.mjs
// (la prueba test/sincronia.test.mjs avisa si se te olvida). No exporta onRequest*, así que
// Cloudflare Pages no lo trata como una ruta.

export function footerHtml({ anio = new Date().getFullYear() } = {}) {
  return `<footer class="cb-footer">
  <div class="cb-container">
    <a href="/" class="cb-footer-brand">
      <img src="/images/bmm-black-logo.svg" alt="">
      <span>Barberena Mi Municipio</span>
    </a>
    <p>Blog personal · Opiniones abiertas · Página independiente</p>
    <nav aria-label="Información legal">
      <a href="/correcciones/">Correcciones</a>
      <a href="/privacidad/">Privacidad</a>
      <a href="/feed.xml">RSS</a>
    </nav>
    <small>© ${anio} Barberena Mi Municipio</small>
  </div>
</footer>
<nav class="app-tabs" aria-label="Accesos"><a href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>Inicio</a><a href="/buscar/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4-4"/></svg>Buscar</a><a href="/archivo/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v4H4zM6 8v12h12V8M10 12h4"/></svg>Archivo</a><a href="/acerca/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 8v5m0-9v.1"/></svg>Acerca</a></nav>
<script>document.addEventListener('DOMContentLoaded',function(){document.querySelectorAll('.app-tabs a').forEach(function(a){if(a.getAttribute('href')===location.pathname)a.setAttribute('aria-current','page')})})</script>`;
}
