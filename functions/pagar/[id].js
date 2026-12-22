// Frenos Ringsheim · Página de pago de una cotización: /pagar/<N°>-<clave>
// Entrega pagar.html (la página pide los datos a /api/pago/cotizacion). No se guarda en caché ni aparece en Google.
export async function onRequestGet({ request, env, params }) {
  const r = await env.ASSETS.fetch(new Request(new URL('/pagar', request.url)));
  const n = (/^(\d{1,7})-/.exec(String(params.id || '')) || [])[1];
  let t = await r.text(); if (n) t = t.replaceAll('Tu cotización de Frenos Ringsheim', 'Tu cotización N° ' + n + ' · Frenos Ringsheim');
  // Vista previa en WhatsApp: la imagen de la cotización, si el link trae su versión (?v=). Si no, el logo chico.
  const v = new URL(request.url).searchParams.get('v') || '';
  if (/^\d{1,7}-[a-z0-9]{10,20}$/.test(String(params.id)) && /^[a-z0-9]{4,10}$/.test(v)) t = t.replace('/img/icon-192.png">', '/cotizacion/' + params.id + '-' + v + '.jpg">').replace('width" content="192"', 'width" content="1080"').replace('height" content="192"', 'height" content="1080"');
  return new Response(t, { status: r.status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer' } });
}
