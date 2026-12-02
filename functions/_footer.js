// functions/_footer.js
//
// Parte inferior del sitio: el pie de página (marca, enlaces legales y copyright) .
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
  <div class="cb-container cb-foot">
    <div>
      <a href="/" class="cb-footer-brand">Barberena Mi Municipio</a>
      <p>Blog personal · Opiniones abiertas · Barberena, Santa Rosa</p>
    </div>
    <nav aria-label="Información legal">
      <a href="/acerca/">Acerca</a>
      <a href="/archivo/">Archivo</a>
      <a href="/correcciones/">Correcciones</a>
      <a href="/privacidad/">Privacidad</a>
      <a href="/feed.xml">RSS</a>
      <small>© ${anio}</small>
    </nav>
  </div>
</footer>`;
}
