// Pruebas de las cabeceras de seguridad del middleware.  Uso: node test/middleware.test.mjs
const base = new URL('../', import.meta.url).pathname;
const { onRequest } = await import(base + 'functions/_middleware.js');
let fallos = 0;
const ok = (c, m) => { if (!c) { fallos++; console.log('FALLA:', m); } else console.log('ok   :', m); };
const H = 'https://barberenamimunicipio.top';
const ctx = (path, respuesta, method = 'GET') => ({
  request: new Request(H + path, { method }),
  next: async () => respuesta(),
  waitUntil: () => {}
});
const html = (init = {}) => () => new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html; charset=UTF-8' }, ...init });

// Página pública (sin caché disponible en Node: pasa directo por next)
{
  const r = await onRequest(ctx('/', html()));
  ok(r.headers.get('x-content-type-options') === 'nosniff', 'pública: nosniff');
  ok(r.headers.get('referrer-policy') === 'strict-origin-when-cross-origin', 'pública: referrer-policy');
  ok(r.headers.get('x-frame-options') === 'SAMEORIGIN' && r.headers.get('content-security-policy') === "frame-ancestors 'self'", 'pública: solo se puede incrustar desde el mismo sitio');
  ok(/camera=\(\)/.test(r.headers.get('permissions-policy')), 'pública: permissions-policy');
  ok(!r.headers.has('x-robots-tag'), 'pública: sin noindex');
  ok((await r.text()) === '<html></html>', 'el cuerpo llega intacto');
}
// Panel
{
  const r = await onRequest(ctx('/admin/', () => new Response('x', { status: 200, headers: { 'content-type': 'text/html', 'cache-control': 'public, max-age=0, must-revalidate' } })));
  ok(r.headers.get('x-frame-options') === 'DENY' && r.headers.get('content-security-policy') === "frame-ancestors 'none'", 'admin: no se puede incrustar');
  ok(r.headers.get('x-robots-tag') === 'noindex, nofollow', 'admin: noindex');
  ok(r.headers.get('cache-control') === 'no-store', 'admin: no-store');
  const l = await onRequest(ctx('/admin/login', html()));
  ok(l.headers.get('x-robots-tag') === 'noindex, nofollow', 'admin/login: noindex');
}
// API: conserva lo que ya traía y se trata como privada; también para POST
{
  const r = await onRequest(ctx('/api/admin/session', () => new Response('{}', { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })));
  ok(r.headers.get('cache-control') === 'no-store' && r.headers.get('x-robots-tag') === 'noindex, nofollow', 'api: privada');
  const p = await onRequest(ctx('/api/admin/posts', () => new Response('{}', { status: 201 }), 'POST'));
  ok(p.status === 201 && p.headers.get('x-frame-options') === 'DENY', 'POST: conserva el estado y agrega cabeceras');
}
// No pisa lo que la respuesta ya fija, y no pierde cookies ni redirecciones
{
  const r = await onRequest(ctx('/', html({ headers: { 'content-type': 'text/html', 'referrer-policy': 'no-referrer' } })));
  ok(r.headers.get('referrer-policy') === 'no-referrer', 'no pisa una cabecera ya presente');
  const c = await onRequest(ctx('/api/admin/login', () => { const x = new Response('{}', { status: 200 }); x.headers.append('Set-Cookie', 'bmm_session=abc; HttpOnly'); return x; }, 'POST'));
  ok(/bmm_session=abc/.test(c.headers.get('set-cookie')), 'conserva Set-Cookie');
  const red = await onRequest(ctx('/viejo', () => new Response(null, { status: 302, headers: { location: '/nuevo/' } })));
  ok(red.status === 302 && red.headers.get('location') === '/nuevo/', 'conserva redirecciones');
  const nf = await onRequest(ctx('/no-existe', () => new Response('no', { status: 404 })));
  ok(nf.status === 404 && nf.headers.get('x-content-type-options') === 'nosniff', 'conserva el 404');
  const nm = await onRequest(ctx('/', () => new Response(null, { status: 304 })));
  ok(nm.status === 304, 'conserva el 304 (sin cuerpo)');
}
// Camino con caché (HIT y MISS) también lleva las cabeceras
{
  const guardados = [];
  globalThis.caches = { default: {
    async match(req) { return guardados.find((g) => g.url === req.url)?.resp?.clone(); },
    async put(req, resp) { guardados.push({ url: req.url, resp }); }
  } };
  const esperas = [];
  const c = (path) => ({ request: new Request(H + path), next: async () => html()(), waitUntil: (p) => esperas.push(p) });
  const miss = await onRequest(c('/un-post/'));
  ok(miss.headers.get('x-bmm-cache') === 'MISS' && miss.headers.get('x-frame-options') === 'SAMEORIGIN', 'caché MISS lleva cabeceras de seguridad');
  await Promise.all(esperas);
  const hit = await onRequest(c('/un-post/'));
  ok(hit.headers.get('x-bmm-cache') === 'HIT' && hit.headers.get('x-content-type-options') === 'nosniff' && hit.headers.get('referrer-policy'), 'caché HIT lleva cabeceras de seguridad');
  const gu = guardados[0].resp;
  ok(!gu.headers.has('x-frame-options'), 'la copia guardada en caché no arrastra cabeceras (se agregan al servir)');
  delete globalThis.caches;
}
console.log(fallos ? `\n${fallos} FALLOS` : '\nTODO BIEN');
process.exit(fallos ? 1 : 0);
