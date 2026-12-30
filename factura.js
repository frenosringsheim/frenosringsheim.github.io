'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Factura pedida en la tienda (archivo agregado)
// El cliente elige Factura en el carro y deja los datos de su empresa. Llegan con el pedido web (p.factura),
// se ven en Tienda web, en la cotización y en la venta, y la venta queda marcada con "Pide factura".
// =====================================================================
const FAC_T = [['rut', 'RUT'], ['razon', 'Razón social'], ['giro', 'Giro'], ['dir', 'Dirección'], ['comuna', 'Comuna'], ['correo', 'Correo']];
const facDe = c => c && (c.factura || (pedDe(c) || {}).factura) || null;
const facTxt = f => FAC_T.map(([k, t]) => `${t}: ${f[k] || ''}`).join('\n');
function copiaFac(b) { const t = b.dataset.c, ok = () => toast('Datos de factura copiados'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, () => toast(t, 8000)); else toast(t, 8000) }
const facHTML = f => f ? `<div class="facx"><b>Pide factura</b>${FAC_T.map(([k, t]) => `<div><small>${t}</small> ${esc(f[k] || 'Sin dato')}</div>`).join('')}<a data-c="${esc(facTxt(f))}" onclick="copiaFac(this)">Copiar datos</a></div>` : '';
{ const _p = pwTarjeta; pwTarjeta = function (p) { return antesDe(_p(p), '<div class="acts">', facHTML(p.factura)) } }
{ const _f = fichaWeb; fichaWeb = function (c) { return antesDe(_f(c), '<button class="btn sl" onclick="anotaDatos', facHTML(facDe(c))) } }
{ const _a = pedidoACot; pedidoACot = function (p, extra) { _a(p, extra); const f = p.factura; if (!f) return; Q.factura = f;
  if (!Q.contacto) { const n = String(Q.cliente || '').trim().split(/\s+/); Q.contacto = { nombre: n[0] || '', apellido: n.slice(1).join(' '), correo: '' } }
  Q.contacto.rut = Q.contacto.rut || f.rut; Q.contacto.correo = Q.contacto.correo || f.correo } }
// Al pasar a venta, "Pide factura" parte marcado. Si Charlie lo desmarca, se respeta.
{ const _a = abrirVenta; abrirVenta = function () { _a(); const V = Q && Q.venta, f = facDe(Q); if (V && !V.orden && f && V.factura === undefined) { Q.factura = f; V.factura = true; V.rut = V.rut || f.rut; V.correo = V.correo || f.correo; PINTA.venta() } } }
