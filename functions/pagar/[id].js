// Frenos Ringsheim · Página de pago de una cotización: /pagar/<N°>-<clave>
// Entrega pagar.html (la página pide los datos a /api/pago/cotizacion). No se guarda en caché ni aparece en Google.
export async function onRequestGet({ request, env, params }) {
  const r = await env.ASSETS.fetch(new Request(new URL('/pagar', request.url)));
  const n = (/^(\d{1,7})-/.exec(String(params.id || '')) || [])[1];
  let t = await r.text(); if (n) t = t.replaceAll('Tu cotización de Frenos Ringsheim', 'Tu cotización N° ' + n + ' · Frenos Ringsheim');
  return new Response(t, { status: r.status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer' } });
}
