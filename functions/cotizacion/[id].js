// Frenos Ringsheim · Imagen de una cotización para la vista previa del link en WhatsApp: /cotizacion/<N°>-<clave>-<versión>.jpg
// La sube el cotizador a Drive (carpeta privada) y aquí se entrega solo a quien tiene la clave del link.
const PUENTE = 'https://script.google.com/macros/s/AKfycbziqdZ4u_LEWRFHC4aUmIlQ-7cTntS5Fi8VFk29_wTizFRyyO_5jKgW3LkKOycGsqKF9g/exec';
export async function onRequestGet({ request, env, params }) {
  const m = /^\d{1,7}-([a-z0-9]{10,20})-([a-z0-9]{4,10})\.jpg$/.exec(String(params.id || ''));
  const logo = () => new Response(null, { status: 302, headers: { location: '/img/icon-192.png', 'cache-control': 'no-store' } });
  if (!m) return logo();
  const k = new Request(new URL(request.url).origin + '/cotizacion/' + params.id), c = caches.default, h = await c.match(k); if (h) return h;
  try {
    const r = await fetch(PUENTE, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: 'cotImagen', key: env.AVISO_KEY, datos: { tk: m[1], v: m[2] } }), redirect: 'follow' });
    const d = await r.json(); if (!d.ok || !d.data.b64) return logo();
    const s = new Response(Uint8Array.from(atob(d.data.b64), x => x.charCodeAt(0)), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=604800', 'x-robots-tag': 'noindex' } });
    await c.put(k, s.clone()); return s;
  } catch (e) { return logo(); }
}
