// Frenos Ringsheim · Mercado Pago: busca el pago de un link y devuelve cuánto te llegó.
// Corre en Cloudflare Pages (misma dirección del cotizador). Secretos en Cloudflare:
//   MP_TOKEN  = Access token de producción de Mercado Pago (lo pone Charlie)
//   PIN_HASH  = SHA-256 del PIN del cotizador
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(t))); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }

export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ error: 'Datos inválidos' }, 400); }
  if (!env.PIN_HASH || (await sha(b.pin || '')) !== env.PIN_HASH) return json({ error: 'PIN incorrecto' }, 401);
  if (!env.MP_TOKEN) return json({ error: 'Falta conectar Mercado Pago (MP_TOKEN en Cloudflare)' }, 503);
  const monto = Math.round(Number(b.monto) || 0); const fecha = /^\d{4}-\d{2}-\d{2}$/.test(b.fecha || '') ? b.fecha : '';
  if (!monto) return json({ error: 'Falta el total de la venta' }, 400);
  // Pagos aprobados desde 3 días antes de la venta hasta 7 días después.
  const d0 = new Date((fecha || new Date().toISOString().slice(0, 10)) + 'T00:00:00-03:00');
  const ini = new Date(d0.getTime() - 3 * 864e5).toISOString(), fin = new Date(Math.min(Date.now(), d0.getTime() + 8 * 864e5)).toISOString();
  const u = 'https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&limit=100&status=approved&range=date_created'
    + '&begin_date=' + encodeURIComponent(ini) + '&end_date=' + encodeURIComponent(fin);
  const r = await fetch(u, { headers: { Authorization: 'Bearer ' + env.MP_TOKEN } });
  if (!r.ok) return json({ error: 'Mercado Pago respondió ' + r.status + (r.status === 401 ? ' (revisa el Access token)' : '') }, 502);
  const pagos = ((await r.json()).results || []).filter(p => Math.round(Number(p.transaction_amount)) === monto);
  return json({ pagos: pagos.slice(0, 5).map(p => ({ id: p.id, fecha: p.date_approved || p.date_created, monto: p.transaction_amount,
    recibido: p.transaction_details && p.transaction_details.net_received_amount, pagador: [p.payer && p.payer.first_name, p.payer && p.payer.last_name].filter(Boolean).join(' '),
    medio: p.payment_method_id, cuotas: p.installments })) });
}
