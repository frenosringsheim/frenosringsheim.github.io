'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Link de pago en la cotización (archivo agregado)
// - Interruptor "Incluir link de pago" (activado por defecto) al armar la cotización y antes de enviarla.
// - El link va al final del mensaje de WhatsApp. Abre /pagar: el cliente elige calidad, comuna y dirección, y paga en Mercado Pago.
// - Cuando paga, la planilla deja la cotización como venta pagada (Tienda.gs, cotVendida_). Aquí se cuida de no pisarla.
// =====================================================================
const LINK_BASE = 'https://ringsheim-cotizador.pages.dev/pagar/';
const claveLink = () => [...crypto.getRandomValues(new Uint8Array(14))].map(x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
const pagadaWeb = q => !!(q.pedidoWeb && typeof pagoRef === 'function' && pagoRef(q.pedidoWeb));
const linkPuede = q => !(q.venta && q.venta.orden) && !(q.despacho && q.despacho.tipo === 'Contra entrega') && !pagadaWeb(q);
const linkOn = q => q.linkPago !== false && linkPuede(q);
const linkDe = q => q.num && q.tk && linkOn(q) && totales(q).hay && !(q.valida && q.valida < hoyISO()) ? LINK_BASE + q.num + '-' + q.tk : '';

// La clave del link se crea al guardar la cotización (una sola vez).
{ const _l = listo; listo = function () { if (!Q.tk && linkOn(Q)) Q.tk = claveLink(); _l() } }
// Una copia es otra cotización: lleva su propio link.
{ const _d = duplicar; duplicar = function (q) { q = copia(q); delete q.tk; delete q.linkPago; delete q.anuladaMp; delete q.enPlanilla; _d(q) } }
{ const _t = textoWA; textoWA = function (q) { const u = linkDe(q); return _t(q) + (u ? `\n\n*${totales(q).unico ? 'Paga aquí con Mercado Pago' : 'Elige tu calidad y paga aquí'}:*\n${u}` : '') } }
{ const _w = waCot; waCot = function (abrir) { _w(abrir); if (linkDe(Q) && PEND['cot/' + Q.num]) toast('Ojo: la cotización aún no se guarda en la planilla. El link funciona cuando diga "Guardado en tu planilla".', 7000) } }

function linkCaja(donde) {
  const p = linkPuede(Q), on = donde === 'vista' ? !!linkDe(Q) : linkOn(Q), u = donde === 'vista' ? linkDe(Q) : '';
  const nota = !p ? (pagadaWeb(Q) ? 'El cliente ya pagó este pedido en la tienda.' : 'No va en contra entrega: el cliente paga al recibir.')
    : on ? 'Va al final del WhatsApp. El cliente elige, pone su dirección y paga con Mercado Pago.' : 'El WhatsApp sale sin link.';
  return `<div class="dtsw" id="lkbox"><div><b>Incluir link de pago</b><small style="display:block">${nota}${u ? ` <a href="${esc(u)}" target="_blank" rel="noopener" style="color:var(--rojo);font-weight:700">Ver la página del cliente</a>` : ''}</small></div>${p ? `<button type="button" class="tog ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="Incluir link de pago" onclick="linkCambia('${donde}')"></button>` : ''}</div>`;
}
function linkCambia(donde) {
  if (donde !== 'vista') { Q.linkPago = !linkOn(Q); $('lkbox').outerHTML = linkCaja(donde); return }
  if (linkDe(Q)) Q.linkPago = false;
  else { if (Q.valida && Q.valida < hoyISO()) return toast('Esta cotización está vencida. Duplícala para mandar una vigente.', 5000); Q.linkPago = true; if (!Q.tk) Q.tk = claveLink() }
  guardarQ(); $('lkbox').outerHTML = linkCaja(donde);
}
{ const _e = PINTA.editar; PINTA.editar = () => { _e(); if (Q.venta && Q.venta.orden) return; const t = $('tbox'); if (t) t.insertAdjacentHTML('beforebegin', linkCaja('editar')) } }
// Al elegir o quitar "Contra entrega" se repinta toda la pantalla, y con ella este interruptor.
{ const _v = PINTA.vista; PINTA.vista = () => { const r = _v(); if (!(Q.venta && Q.venta.orden)) { const l = [...document.querySelectorAll('#view .side .lab')].find(x => x.textContent === 'Mensaje de WhatsApp'); if (l) l.insertAdjacentHTML('afterend', '<div style="margin-bottom:8px">' + linkCaja('vista') + '</div>') } return r } }

// Si el cliente pagó mientras este equipo tenía una copia antigua, manda la venta de la planilla: nunca se pisa.
{ const _s = subirUno; subirUno = async function (k, v) {
  if (k.startsWith('cot/') && v.tk && (v.enPlanilla || v.srvAct)) {
    let s = null; try { s = await api('abrirCotizacion', v.num) } catch (e) { if (!/No encontr/.test(e.message)) throw e }
    const V = s && s.tk === v.tk && s.venta;
    if (V && V.auto && !(v.venta && String(v.venta.mpId) === String(V.mpId)) && v.anuladaMp !== String(V.mpId)) {
      s.num = v.num; s.upd = v.upd; s.enPlanilla = true; if (PEND[k]) PEND[k] = Object.assign(s, { upd: PEND[k].upd }); v.upd = s.upd; DB.r[k] = s; LS.set('rs-datos', DB.r);
      if (Q && Q.num === v.num) { Q = null; if (['vista', 'editar', 'venta', 'comprobante'].includes(VISTA)) ir('ventas') }
      toast(`El cliente ya pagó la N° ${v.num}: quedó como orden ${V.orden}. Tu cambio no se aplicó.`, 9000); return;
    }
  }
  await _s(k, v);
  if (k.startsWith('cot/')) { if (DB.r[k]) DB.r[k].enPlanilla = true; if (Q && Q.num === v.num) Q.enPlanilla = true }
} }
// Anular una venta que creó un pago: se anota para que ese mismo pago no la vuelva a crear.
{ const _a = anularVenta; anularVenta = function () { const V = Q.venta || {}; if (V.mpId) Q.anuladaMp = String(V.mpId); _a() } }
