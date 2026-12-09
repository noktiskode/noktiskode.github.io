// functions/_middleware.js
import { paginaMantenimiento, RUTAS_LIBRES } from './_mantenimiento.js';
//
// Hace dos cosas con cada respuesta del sitio:
//   1) Cabeceras de seguridad (al final del archivo: conSeguridad). Se ponen aquí y no en un
//      archivo _headers porque Cloudflare Pages no aplica _headers a lo que arman las funciones
//      (portada, posts, secciones). Nunca pisan una cabecera que la respuesta ya traiga.
//   2) Caché en el borde, descrito a continuación.
//
// Caché en el borde de Cloudflare para las páginas públicas que se arman
// leyendo D1: portada, secciones, archivo, posts, etiquetas y sitemap.
//
// Sin esto, cada visita dispara varias consultas a la base de datos. Con esto, la
// primera visita arma la página y las siguientes (de cualquier persona, en ese
// centro de datos de Cloudflare) se sirven de la copia guardada hasta que
// vence el tiempo (TTL). Lo que publicás en el panel puede tardar hasta ese
// tiempo en aparecer en la portada y en las listas.
//
// No toca: /admin, /login, /buscar, /api, archivos estáticos ni peticiones que
// no sean GET. Tampoco guarda errores ni páginas vacías (señal de que la base
// falló), para no dejar una página rota en el caché.
//
// El caché solo guarda en el dominio propio (barberenamimunicipio.top). En
// *.pages.dev no guarda nada y el sitio sigue funcionando igual, sin caché.
//
// Para comprobarlo: la respuesta trae el encabezado X-BMM-Cache con el valor
// MISS (se armó la página) o HIT (salió del caché).

// Tiempos de vida, en segundos. Cambiá estos números si querés más o menos caché.
const TTL_PAGINA = 120;   // portada, secciones y posts
const TTL_LARGA = 300;    // archivo y etiquetas
const TTL_SITEMAP = 3600; // sitemap.xml
const TTL_FEED = 600;     // feed.xml (RSS)

// Rutas de una sola palabra que nunca se cachean.
const RESERVADOS = new Set(['admin', 'login', 'buscar', 'api', 'assets', 'images', 'functions']);

// Si la página trae alguna de estas marcas, no hay publicaciones que mostrar.
// Con el sitio lleno de posts eso solo pasa si la base falló, así que no se guarda.
const MARCAS_VACIO = ['class="cb-empty"', 'class="category-empty"'];

const MOVIL = /Mobi|Android|iPhone|iPod/i;

function ttlParaRuta(pathname) {
  if (pathname === '/sitemap.xml') return TTL_SITEMAP;
  if (pathname === '/feed.xml') return TTL_FEED;
  if (pathname === '/') return TTL_PAGINA;
  const partes = pathname.split('/').filter(Boolean);
  if (partes.length === 1) {
    const p = partes[0];
    if (p.includes('.') || RESERVADOS.has(p)) return 0;
    return p === 'archivo' ? TTL_LARGA : TTL_PAGINA;
  }
  if (partes.length === 2 && partes[0] === 'etiqueta') return TTL_LARGA;
  return 0;
}

// Llave del caché: sin parámetros de seguimiento (fbclid, utm...) para que
// todos los enlaces de Facebook compartan la misma copia.
function llaveDeCache(url, request) {
  const key = new URL(url.origin + url.pathname);
  if (url.pathname === '/') {
    const pagina = parseInt(url.searchParams.get('pagina'), 10);
    if (pagina > 1) key.searchParams.set('pagina', String(pagina));
    key.searchParams.set('_d', MOVIL.test(request.headers.get('user-agent') || '') ? 'm' : 'd');
  }
  return new Request(key.toString(), { method: 'GET' });
}

// Lo que recibe la persona: siempre vuelve a preguntar al borde (que responde
// rápido desde el caché), así el navegador no guarda copias viejas por su cuenta.
function paraCliente(resp, estado) {
  const r = new Response(resp.body, resp);
  r.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  r.headers.set('X-BMM-Cache', estado);
  return r;
}

async function manejar(context) {
  const { request, next } = context;
  if (request.method !== 'GET') return next();

  const url = new URL(request.url);
  const ttl = ttlParaRuta(url.pathname);
  if (!ttl) return next();

  let cache = null;
  try { cache = caches.default; } catch (e) { cache = null; }
  if (!cache) return next();

  const keyReq = llaveDeCache(url, request);

  try {
    const hit = await cache.match(keyReq);
    if (hit) return paraCliente(hit, 'HIT');
  } catch (e) { /* si el caché falla, se sirve la página normal */ }

  const resp = await next();
  const tipo = resp.headers.get('content-type') || '';
  const esTexto = tipo.includes('text/html') || tipo.includes('xml');
  if (resp.status !== 200 || !esTexto || resp.headers.has('set-cookie')) return resp;

  const cuerpo = await resp.clone().text();
  if (tipo.includes('text/html') && MARCAS_VACIO.some((m) => cuerpo.includes(m))) return resp;

  try {
    const guardar = new Response(cuerpo, resp);
    guardar.headers.set('Cache-Control', 'public, max-age=' + ttl);
    guardar.headers.delete('Vary');
    guardar.headers.delete('Content-Encoding');
    guardar.headers.delete('Content-Length');
    context.waitUntil(cache.put(keyReq, guardar).catch(() => {}));
  } catch (e) { /* si no se pudo guardar, igual se responde la página */ }

  return paraCliente(resp, 'MISS');
}

// ---------- Cabeceras de seguridad ----------
// No se incluye Content-Security-Policy completa a propósito: el sitio usa AdSense, videos de
// YouTube y Facebook, Google Fonts y scripts propios, y una política estricta los rompería.
// Sí se limita quién puede incrustar nuestras páginas (frame-ancestors).

const CABECERAS_COMUNES = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
};

// Panel del editor y sus APIs: nada de iframes, nada de buscadores, nada de caché.
const esPrivada = (pathname) => /^\/(admin|api|login)(\/|$)/.test(pathname);

function conSeguridad(resp, pathname) {
  const r = new Response(resp.body, resp);
  const h = r.headers;
  const poner = (nombre, valor) => { if (!h.has(nombre)) h.set(nombre, valor); };

  for (const [nombre, valor] of Object.entries(CABECERAS_COMUNES)) poner(nombre, valor);

  if (esPrivada(pathname)) {
    poner('X-Frame-Options', 'DENY');
    poner('Content-Security-Policy', "frame-ancestors 'none'");
    poner('X-Robots-Tag', 'noindex, nofollow');
    h.set('Cache-Control', 'no-store');
  } else {
    poner('X-Frame-Options', 'SAMEORIGIN');
    poner('Content-Security-Policy', "frame-ancestors 'self'");
  }
  return r;
}

// ---------- Modo mantenimiento ----------
// true  = el sitio muestra "Volvemos pronto" (503) a todo el mundo, menos al panel.
// false = el sitio funciona normal. Cambia el valor y sube el cambio a GitHub.
const MANTENIMIENTO = true;

// Acceso privado para ti mientras el sitio está cerrado:
// entra una vez a  https://tudominio.top/?ver=TU_CLAVE  y el navegador queda autorizado
// por 7 días. La clave NO va en este archivo (el repo puede ser público): se guarda en
// Cloudflare, en Settings > Variables and Secrets, con el nombre CLAVE_VER.
// Si esa variable no existe, el acceso privado queda desactivado.
const COOKIE_VER = 'bmm_ver';
const DIAS_VER = 7;

function leerCookie(request, nombre) {
  const todas = request.headers.get('cookie') || '';
  for (const par of todas.split(';')) {
    const i = par.indexOf('=');
    if (i > 0 && par.slice(0, i).trim() === nombre) return decodeURIComponent(par.slice(i + 1).trim());
  }
  return '';
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathname = url.pathname;

  if (MANTENIMIENTO && !esPrivada(pathname) && !RUTAS_LIBRES.test(pathname)) {
    const clave = context.env && context.env.CLAVE_VER;
    let autorizado = false;

    if (clave) {
      // Entró con la clave en la dirección: se guarda en una cookie y se limpia la URL.
      if (url.searchParams.get('ver') === clave) {
        url.searchParams.delete('ver');
        const destino = url.pathname + (url.search || '');
        return new Response(null, {
          status: 302,
          headers: {
            Location: destino,
            'Set-Cookie': COOKIE_VER + '=' + encodeURIComponent(clave) +
              '; Path=/; Max-Age=' + (DIAS_VER * 86400) + '; HttpOnly; Secure; SameSite=Lax',
            'Cache-Control': 'no-store'
          }
        });
      }
      autorizado = leerCookie(context.request, COOKIE_VER) === clave;
    }

    if (!autorizado) return paginaMantenimiento();
  }

  const resp = await manejar(context);
  try {
    return conSeguridad(resp, pathname);
  } catch (e) {
    return resp; // si algo falla al agregar cabeceras, igual se responde la página
  }
}
