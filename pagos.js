'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Pagos con Mercado Pago (archivo agregado)
// - Venta con "Link de pago": botón "Crear link de Mercado Pago" (lo manda por WhatsApp). El pago queda con la referencia C-<N° cotización>.
// - "Traer de Mercado Pago" busca primero en la pestaña "Pagos MP" de la planilla (pagos que avisó Mercado Pago).
// - Pedidos web pagados en la tienda muestran "PAGADO" con el monto y lo recibido.
// Los cobros los arma Cloudflare (functions/api/pago); el Access token está solo allá (MP_TOKEN).
// =====================================================================
let MPPAGOS = LS.get('rs-pagos', []);
async function bajarPagos() { try { MPPAGOS = await apiT('pagosMP'); LS.set('rs-pagos', MPPAGOS) } catch (e) {} return MPPAGOS }
const pagoRef = ref => MPPAGOS.filter(p => p.ref === ref && p.estado === 'approved')[0] || null;
const refVenta = q => q.pedidoWeb && pagoRef(q.pedidoWeb) ? q.pedidoWeb : 'C-' + q.num;

// Pedidos web: chip de pagado.
{ const _pw = pwTarjeta; pwTarjeta = function (p) { let h = _pw(p); const pg = p.pago && p.pago.estado === 'approved' ? p.pago : pagoRef(p.id);
  if (pg) h = h.replace('</span>', `</span><span class="chip cV">PAGADO MP · ${fmt(pg.monto)}</span>`); return h } }

// Venta: crear link y traer el pago.
async function mpLink() {
  const V = Q.venta, T = totVenta(Q); if (!T.total) return toast('Primero elige los productos de la venta');
  const b = $('mpl'); if (b) b.textContent = 'Creando link…';
  try {
    const r = await fetch('/api/pago/link', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: PIN, ref: 'C-' + Q.num, total: T.total,
      titulo: 'Frenos Ringsheim · cotización N° ' + Q.num + (vehTxt(Q.vehiculo) ? ' · ' + vehTxt(Q.vehiculo) : '') }) });
    if (r.status === 404 || r.status === 405) throw new Error('funciona en la dirección nueva (ringsheim-cotizador.pages.dev)');
    const d = await r.json(); if (!r.ok) throw new Error(d.error || r.status);
    V.mpLink = d.url; V.mpTotal = T.total; PINTA.venta();
    const nom = String(V.nombre || Q.cliente || '').trim().split(' ')[0];
    enviarTexto(V.tel || Q.telefono, `Hola${nom ? ' ' + nom : ''}, te dejo el link para pagar tu pedido de Frenos Ringsheim (${fmt(T.total)}) con Mercado Pago:\n${d.url}\nApenas se apruebe te confirmo el despacho. ¡Gracias!`, !!(V.tel || Q.telefono));
    toast('Link creado. Cuando el cliente pague te llega un aviso y el monto recibido se llena solo.', 6000);
  } catch (e) { toast('No se pudo crear el link: ' + e.message, 7000); if (b) b.textContent = 'Crear link de Mercado Pago' }
}
{ const _tr = mpTraer; mpTraer = async function () {
  const b = $('mpb'); if (b) b.textContent = 'Buscando en Mercado Pago…';
  await bajarPagos(); const pg = pagoRef(refVenta(Q));
  if (pg) { Q.venta.recibido = pg.recibido; Q.venta.mpId = pg.id; PINTA.venta(); toast(`Mercado Pago: te llegaron ${fmt(pg.recibido)} de ${fmt(pg.monto)}${pg.pagador ? ' (' + pg.pagador + ')' : ''}`, 6000); return }
  return _tr() } }
{ const _v = PINTA.venta; PINTA.venta = () => { _v(); const V = Q && Q.venta; if (!V || V.pago !== 'Link de pago') return;
  const a = $('mpb'); if (!a) return;
  a.insertAdjacentHTML('afterend', ` · <a href="#" id="mpl" onclick="mpLink();return false" style="color:var(--rojo);font-weight:700">${V.mpLink ? 'Crear otro link' : 'Crear link de Mercado Pago'}</a>${V.mpLink ? `<br><small style="word-break:break-all">Link enviado: <a href="${esc(V.mpLink)}" target="_blank" rel="noopener">${esc(V.mpLink)}</a></small>` : ''}`);
  // Si el pago ya llegó, se llena solo.
  if (!num(V.recibido)) { const pg = pagoRef(refVenta(Q)); if (pg) { V.recibido = pg.recibido; V.mpId = pg.id; setTimeout(() => { PINTA.venta(); toast('Pago de Mercado Pago encontrado: monto recibido ' + fmt(pg.recibido), 5000) }, 0) } } } }
// Al abrir una venta desde un pedido web pagado, la forma de pago queda "Link de pago".
{ const _av = abrirVenta; abrirVenta = function () { _av(); if (Q && Q.venta && !Q.venta.orden && Q.pedidoWeb && pagoRef(Q.pedidoWeb)) { Q.venta.pago = 'Link de pago'; PINTA.venta() } } }
if (PIN) bajarPagos();
