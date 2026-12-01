import { crearDB } from './d1mock.mjs';
const base = new URL('../', import.meta.url).pathname;
const DB = crearDB([base + 'd1/schema.sql', base + 'd1/import.sql']);
const env = { DB };
const next = async () => new Response('NEXT', { status: 404 });
const req = (path, ua = 'Mozilla/5.0') => new Request('https://barberenamimunicipio.top' + path, { headers: { 'user-agent': ua } });
let fallos = 0;
function ok(cond, msg) { if (!cond) { fallos++; console.log('FALLA:', msg); } else console.log('ok   :', msg); }

const imp = (p) => import(base + 'functions/' + p);

// Portada
{
  const m = await imp('index.js');
  const r = await m.onRequestGet({ env, request: req('/'), next });
  const h = await r.text();
  ok(r.status === 200 && h.length > 5000, 'portada responde 200 (' + h.length + ' bytes)');
  ok((h.match(/class="cb-post/g) || []).length >= 10, 'portada tiene tarjetas');
  const r2 = await m.onRequestGet({ env, request: req('/?pagina=2'), next });
  ok((await r2.text()).length > 5000, 'portada página 2');
  const r3 = await m.onRequestGet({ env, request: req('/', 'Android Mobi'), next });
  ok(r3.status === 200, 'portada móvil');
}
// Categorías y archivo
for (const [f, nombre] of [['barberena.js', 'barberena'], ['opiniones.js', 'opiniones'], ['historias.js', 'historias'], ['archivo.js', 'archivo']]) {
  const m = await imp(f);
  const r = await m.onRequestGet({ env, request: req('/' + nombre + '/'), next });
  const h = await r.text();
  ok(r.status === 200 && h.includes('cb-post'), nombre + ' lista posts (' + (h.match(/class="cb-post/g) || []).length + ' tarjetas)');
}
// Santa Rosa: categoría nueva, todavía sin posts -> la página carga con el aviso de vacío
{
  const m = await imp('santa-rosa.js');
  const r = await m.onRequestGet({ env, request: req('/santa-rosa/'), next });
  const h = await r.text();
  ok(r.status === 200 && h.includes('<h1>Santa Rosa</h1>') && h.includes('category-empty'), 'santa-rosa carga vacía sin romper');
  DB._raw.prepare("UPDATE posts SET category='santa-rosa' WHERE slug=(SELECT slug FROM posts LIMIT 1)").run();
  const r2 = await m.onRequestGet({ env, request: req('/santa-rosa/'), next });
  ok((await r2.text()).includes('cb-post--santa-rosa'), 'santa-rosa lista un post cuando lo hay');
  DB._raw.prepare("UPDATE posts SET category='barberena' WHERE category='santa-rosa'").run();
}
// Post individual: todos
{
  const m = await imp('[slug].js');
  const slugs = DB._raw.prepare('SELECT slug FROM posts').all().map((r) => r.slug);
  let bien = 0, mal = [];
  for (const slug of slugs) {
    const r = await m.onRequestGet({ env, params: { slug }, request: req('/' + slug + '/'), next });
    const h = await r.text();
    if (r.status === 200 && h.includes('<article') || h.includes('post-')) bien++; else mal.push(slug);
  }
  ok(mal.length === 0, `los ${slugs.length} posts se renderizan (${bien} bien, ${mal.length} mal)`);
  const r = await m.onRequestGet({ env, params: { slug: 'no-existe-xyz' }, request: req('/no-existe-xyz/'), next });
  ok((await r.text()) === 'NEXT', 'slug inexistente delega a next()');
  const r2 = await m.onRequestGet({ env, params: { slug: slugs[0] }, request: req('/x/'), next });
  const h2 = await r2.text();
  ok(/Relacionad|relacionad|related/i.test(h2) || h2.includes('/etiqueta/'), 'post muestra etiquetas/relacionados');
}
// Etiqueta
{
  const m = await imp('etiqueta/[tag].js');
  const r = await m.onRequestGet({ env, params: { tag: 'barberena' }, request: req('/etiqueta/barberena/'), next });
  const h = await r.text();
  ok(r.status === 200 && h.includes('cb-post'), 'etiqueta barberena lista posts');
  const r2 = await m.onRequestGet({ env, params: { tag: 'zzz-no-existe' }, request: req('/etiqueta/zzz/'), next });
  ok((await r2.text()) === 'NEXT', 'etiqueta inexistente delega a next()');
}
// Buscar
{
  const m = await imp('buscar/index.js');
  const r = await m.onRequestGet({ env, request: req('/buscar/?q=ampliación cementerio'), next });
  const h = await r.text();
  ok(h.includes('cementerio'), 'búsqueda con tilde encuentra "ampliación cementerio"');
  const r2 = await m.onRequestGet({ env, request: req('/buscar/?q=AMPLIACION'), next });
  ok((await r2.text()).includes('cb-post'), 'búsqueda sin tilde y en mayúsculas');
  const r3 = await m.onRequestGet({ env, request: req("/buscar/?q=%25_'"), next });
  ok(r3.status === 200, 'búsqueda con caracteres especiales no rompe');
}
// Sitemap
{
  const m = await imp('sitemap.xml.js');
  const r = await m.onRequestGet({ env, request: req('/sitemap.xml'), next });
  const x = await r.text();
  ok((x.match(/<url>/g) || []).length === 519 + 11, 'sitemap tiene 519 posts + 11 páginas fijas (' + (x.match(/<url>/g) || []).length + ')');
}
// Feed RSS
{
  const m = await imp('feed.xml.js');
  const r = await m.onRequestGet({ env, request: req('/feed.xml'), next });
  const x = await r.text();
  const items = (x.match(/<item>/g) || []).length;
  ok(r.status === 200 && /application\/rss\+xml/.test(r.headers.get('content-type')), 'feed responde 200 como application/rss+xml');
  ok(items === 30, 'feed trae las 30 publicaciones más recientes (' + items + ')');
  ok(x.includes('<atom:link href="https://barberenamimunicipio.top/feed.xml" rel="self"'), 'feed declara su propia URL');
  ok(!/<description>[^<]*<\//.test(x.replace(/<description>[^<]*<\/description>/g, '')) && !/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(x), 'feed escapa bien los caracteres especiales');
  // un post marcado noindex no debe salir en el feed
  const nuevo = DB._raw.prepare('SELECT slug FROM posts WHERE published = 1 ORDER BY published_at DESC LIMIT 1').get().slug;
  DB._raw.prepare('UPDATE posts SET noindex = 1 WHERE slug = ?').run(nuevo);
  const x2 = await (await m.onRequestGet({ env, request: req('/feed.xml'), next })).text();
  ok(!x2.includes('/' + encodeURIComponent(nuevo) + '/</link>'), 'feed omite posts noindex');
  DB._raw.prepare('UPDATE posts SET noindex = 0 WHERE slug = ?').run(nuevo);
  // si la base falla, 503 (no una página rota)
  const roto = { prepare() { throw new Error('D1 caída'); } };
  const r3 = await m.onRequestGet({ env: { DB: roto }, request: req('/feed.xml'), next });
  ok(r3.status === 503, 'feed responde 503 si la base falla');
  globalThis.__feedXml = x;
}
// Publicación programada: una fecha futura no se ve hasta que llega
{
  const idx = await imp('index.js'), slugM = await imp('[slug].js'), sm = await imp('sitemap.xml.js'), fd = await imp('feed.xml.js'), bq = await imp('buscar/index.js'), db = await imp('_db.js');
  const fila = DB._raw.prepare("SELECT slug, title, published_at FROM posts WHERE published = 1 ORDER BY published_at DESC LIMIT 1").get();
  const futura = new Date(Date.now() + 3 * 86400000).toISOString();
  DB._raw.prepare('UPDATE posts SET published_at = ? WHERE slug = ?').run(futura, fila.slug);
  const url = '/' + encodeURIComponent(fila.slug) + '/';
  const pagina = await slugM.onRequestGet({ env, request: req(url), params: { slug: fila.slug }, next });
  ok(pagina.status === 404, 'post con fecha futura no se sirve (delega a next)');
  const sitemap = await (await sm.onRequestGet({ env, request: req('/sitemap.xml'), next })).text();
  ok(!sitemap.includes(url), 'post programado no está en el sitemap');
  const feed = await (await fd.onRequestGet({ env, request: req('/feed.xml'), next })).text();
  ok(!feed.includes(url), 'post programado no está en el feed');
  const home = await (await idx.onRequestGet({ env, request: req('/'), next })).text();
  ok(!home.includes('href="' + url + '"') && !home.includes('href="/' + fila.slug + '/"'), 'post programado no sale en la portada');
  const hits = await db.buscar(DB, fila.title.split(' ').slice(0, 4).join(' '));
  ok(!hits.some((h) => h.slug === fila.slug), 'post programado no sale en el buscador');
  // cuando la fecha llega, aparece solo
  DB._raw.prepare('UPDATE posts SET published_at = ? WHERE slug = ?').run(new Date(Date.now() - 1000).toISOString(), fila.slug);
  const pagina2 = await slugM.onRequestGet({ env, request: req(url), params: { slug: fila.slug }, next });
  ok(pagina2.status === 200, 'al llegar la fecha el post se sirve solo');
  const sitemap2 = await (await sm.onRequestGet({ env, request: req('/sitemap.xml'), next })).text();
  ok(sitemap2.includes(url), 'y entra al sitemap');
  DB._raw.prepare('UPDATE posts SET published_at = ? WHERE slug = ?').run(fila.published_at, fila.slug);
  ok((await db.etiquetasFrecuentes(DB)).length > 0, 'etiquetasFrecuentes sigue funcionando');
}
// Imágenes y enlaces dentro de los posts
{
  const slugM = await imp('[slug].js');
  const fila = DB._raw.prepare("SELECT slug, body, image_url FROM posts WHERE published = 1 ORDER BY published_at DESC LIMIT 1").get();
  const ver = async (cuerpo) => {
    DB._raw.prepare('UPDATE posts SET body = ?, image_url = ? WHERE slug = ?').run(cuerpo, 'https://img.barberenamimunicipio.top/portada-prueba.jpg', fila.slug);
    return (await (await slugM.onRequestGet({ env, request: req('/' + fila.slug + '/'), params: { slug: fila.slug }, next })).text());
  };
  let html = await ver('Texto\n\n![Vista del parque](https://img.barberenamimunicipio.top/a_b_c.jpg)\n\n<figure><img src="https://img.barberenamimunicipio.top/x.jpg" alt="x"></figure>');
  ok(/<img src="https:\/\/img[^"]*a_b_c\.jpg" alt="Vista del parque" loading="lazy" decoding="async"/.test(html), 'imagen markdown: alt, carga diferida y guiones bajos intactos');
  ok(/<figure><img(?=[^>]*loading="lazy")(?=[^>]*decoding="async")[^>]*x\.jpg/.test(html), 'imagen en HTML crudo: carga diferida');
  ok(/<img src="https:\/\/img[^"]*portada-prueba\.jpg" alt="[^"]*" fetchpriority="high" decoding="async">/.test(html), 'imagen principal: prioridad alta y sin carga diferida');

  html = await ver('[clic](javascript:alert(1)) y [bien](https://example.com/) y [ruta](/archivo/) y [correo](mailto:a@b.co)');
  ok(!/javascript:/i.test(html) && html.includes('href="https://example.com/"') && html.includes('href="/archivo/"') && html.includes('href="mailto:a@b.co"'), 'enlaces: se bloquea javascript: y se conservan http, rutas del sitio y mailto');
  ok(!/java\s*script:/i.test(await ver('[x](java\nscript:alert(1)) [y](&#106;avascript:alert(1))')), 'enlaces disfrazados (salto de línea, entidades) también se bloquean');
  ok(!(await ver('![](javascript:alert(1)) ![](data:text/html;base64,AAAA)')).match(/<img[^>]*(javascript|data:)/i), 'imagen con esquema peligroso se descarta');
  html = await ver('<div><script>alert(1)</script><img src=x onerror="alert(1)"><a href="&#x6A;avascript:alert(1)" onclick="alert(1)">x</a></div>');
  ok(!/alert\(1\)|onerror|onclick|javascript:/i.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, '')), 'HTML crudo: sin scripts del post, atributos on* ni URLs javascript:');

  DB._raw.prepare('UPDATE posts SET body = ?, image_url = ? WHERE slug = ?').run(fila.body, fila.image_url, fila.slug);
}
console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN');
process.exit(fallos ? 1 : 0);
