const PREFIX = '/bench-first';
const ORIGIN = 'https://bench-first.pages.dev';

export async function onRequest({ request }) {
  const url = new URL(request.url);
  if (url.pathname === PREFIX) {
    url.pathname += '/';
    return Response.redirect(url.href, 308);
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }

  const upstream = new URL(ORIGIN);
  upstream.pathname = url.pathname.slice(PREFIX.length);
  upstream.search = url.search;
  const headers = new Headers({ 'X-Bench-First-Proxy': '1' });
  for (const name of ['If-None-Match', 'If-Modified-Since', 'Range']) {
    if (request.headers.has(name)) headers.set(name, request.headers.get(name));
  }
  const response = await fetch(upstream, { method: request.method, headers, redirect: 'manual' });
  const location = response.headers.get('Location');
  if (location && response.status >= 300 && response.status < 400) {
    const target = new URL(location, upstream);
    if (target.origin === ORIGIN) {
      url.pathname = PREFIX + target.pathname;
      url.search = target.search;
      url.hash = target.hash;
      return Response.redirect(url.href, response.status);
    }
  }
  return response;
}
