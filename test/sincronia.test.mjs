// Header y pie: una sola fuente de verdad.  Uso: node test/sincronia.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { crearDB } from './d1mock.mjs';
const base = new URL('../', import.meta.url).pathname;
let fallos = 0;
const ok = (c, m) => { if (!c) { fallos++; console.log('FALLA:', m); } else console.log('ok   :', m); };

// 1) Los includes de Jekyll están al día con los módulos
const { generar } = await import(base + 'scripts/sincronizar-includes.mjs');
for (const [nombre, esperado] of Object.entries(generar())) {
  const actual = fs.readFileSync(base + '_includes/' + nombre, 'utf8');
  ok(actual === esperado, `_includes/${nombre} está al día (si falla: node scripts/sincronizar-includes.mjs)`);
}
for (const nombre of ['header.html', 'footer.html']) {
  const t = fs.readFileSync(base + '_includes/' + nombre, 'utf8');
  ok((t.match(/{% raw %}/g) || []).length === (t.match(/{% endraw %}/g) || []).length, `${nombre}: raw/endraw balanceados`);
  ok(!/<!--\s*GENERADO/.test(t), `${nombre}: el aviso es un comentario de Liquid (no llega al HTML público)`);
}

// 2) Nadie vuelve a copiar el header o el pie dentro de una página
const lista = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? lista(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const copias = lista(base + 'functions').filter((f) => f.endsWith('.js') && !/_header\.js$|_footer\.js$/.test(f))
  .filter((f) => /function (headerHtml|footerHtml)\b/.test(fs.readFileSync(f, 'utf8')));
ok(copias.length === 0, 'ninguna página define su propio header/pie' + (copias.length ? ' → ' + copias.map((f) => path.relative(base, f)).join(', ') : ''));

// 3) Lo que salió del pie sigue alcanzable desde Acerca, y Acerca desde el menú de escritorio
const acerca = fs.readFileSync(base + 'pages/acerca.html', 'utf8');
for (const u of ['/que-publicamos/', '/como-participar/', '/manifiesto/', '/correcciones/', '/privacidad/', 'facebook.com/BarberenaMiMunicipio']) {
  ok(acerca.includes(u), 'Acerca enlaza ' + u);
}
const { headerHtml } = await import(base + 'functions/_header.js');
ok(/<nav id="mainNav"[\s\S]*?<a href="\/acerca\/">Acerca<\/a>[\s\S]*?<\/nav>/.test(headerHtml()), 'el menú superior (escritorio) enlaza Acerca');

// 4) Todas las páginas de la base llevan header, pie y barra inferior, una vez cada uno
const DB = crearDB([base + 'd1/schema.sql', base + 'd1/import.sql']);
const env = { DB };
const next = async () => new Response('NEXT', { status: 404 });
const post = DB._raw.prepare("SELECT slug, tags FROM posts WHERE published = 1 AND tags != '[]' ORDER BY published_at DESC LIMIT 1").get();
const etq = JSON.parse(post.tags)[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const paginas = [['index.js', '/', {}], ['barberena.js', '/barberena/', {}], ['santa-rosa.js', '/santa-rosa/', {}], ['opiniones.js', '/opiniones/', {}],
  ['historias.js', '/historias/', {}], ['archivo.js', '/archivo/', {}], ['buscar/index.js', '/buscar/?q=agua', {}],
  ['[slug].js', '/' + post.slug + '/', { slug: post.slug }], ['etiqueta/[tag].js', '/etiqueta/' + etq + '/', { tag: etq }]];
for (const [archivo, ruta, params] of paginas) {
  const m = await import(base + 'functions/' + archivo);
  const html = await (await m.onRequestGet({ env, request: new Request('https://barberenamimunicipio.top' + ruta), params, next, waitUntil() {} })).text();
  const n = (re) => (html.match(re) || []).length;
  const pie = html.match(/<footer class="cb-footer">[\s\S]*?<\/footer>/)?.[0] || '';
  ok(n(/<header class="cb-navbar">/g) === 1 && n(/<footer class="cb-footer">/g) === 1 && n(/<nav class="app-tabs"/g) === 0, `${ruta}: un header y un pie, sin barra inferior`);
  ok(['/correcciones/', '/privacidad/', '/feed.xml'].every((u) => pie.includes(`href="${u}"`)) && !/Qué publicamos|Cómo participar|Manifiesto|Facebook/.test(pie), `${ruta}: el pie solo trae los enlaces legales`);
}
console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN');
process.exit(fallos ? 1 : 0);
