// scripts/sincronizar-includes.mjs
//
// El header y el pie del sitio se definen UNA sola vez, en functions/_header.js y
// functions/_footer.js. Las páginas que arma el sitio desde la base de datos los usan directo.
// Las páginas fijas de Jekyll (Acerca, Manifiesto, Privacidad, 404...) usan _includes/header.html
// y _includes/footer.html, que se GENERAN a partir de esos mismos módulos con este script.
//
// Uso (desde la raíz del repo):
//   node scripts/sincronizar-includes.mjs           reescribe los dos includes
//   node scripts/sincronizar-includes.mjs --check   solo revisa; sale con error si no están al día
//
// No edites _includes/header.html ni _includes/footer.html a mano: se pisarían.

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { headerHtml } from '../functions/_header.js';
import { footerHtml } from '../functions/_footer.js';

// Comentario de Liquid: Jekyll lo elimina al construir, no llega al HTML público.
const AVISO = '{% comment %}GENERADO por scripts/sincronizar-includes.mjs a partir de functions/_header.js y _footer.js. No editar a mano.{% endcomment %}';

// {% raw %} evita que Jekyll (Liquid) interprete cualquier llave del código de la página.
export function generar() {
  const marca = '@@ANIO@@';
  const pie = footerHtml({ anio: marca }).replace(marca, "{% endraw %}{{ 'now' | date: '%Y' }}{% raw %}");
  return {
    'header.html': `${AVISO}\n{% raw %}\n${headerHtml()}\n{% endraw %}\n`,
    'footer.html': `${AVISO}\n{% unless page.url == '/' %}\n<div class="site-back"><a href="" data-site-back aria-label="Volver a la página anterior">← Volver</a></div>\n{% endunless %}\n{% raw %}\n${pie}\n{% endraw %}\n`
  };
}

const carpeta = new URL('../_includes/', import.meta.url);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const revisar = process.argv.includes('--check');
  let desfasados = 0;
  for (const [nombre, contenido] of Object.entries(generar())) {
    const ruta = new URL(nombre, carpeta);
    const actual = fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf8') : null;
    if (actual === contenido) { console.log('al día  :', nombre); continue; }
    if (revisar) { desfasados++; console.log('DESFASADO:', nombre); continue; }
    fs.writeFileSync(ruta, contenido);
    console.log('escrito :', nombre);
  }
  if (revisar && desfasados) { console.log('\nCorre: node scripts/sincronizar-includes.mjs'); process.exit(1); }
}
