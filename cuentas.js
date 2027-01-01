'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Gastos e IVA (archivo agregado)
// - Entrada propia en el menú: ventas, proveedor y Blue con el IVA de cada uno, y abajo el IVA a pagar al SII. El detalle se abre al tocar cada fila.
// - Sale de las ventas y de las facturas de compra subidas (archivos.js).
// - Blue Express: venta.envioCosto de lo que ya se envió por Blue. El repartidor (express y contra entrega) no entra.
// - Proveedor: costo anotado en las ventas del mes, con IVA, igual que en Finanzas.
// - IVA a pagar: el de todas las ventas del mes, con envío, menos el de cada factura subida a nombre de la empresa. Aparte se muestra cuánto sería con todas las facturas. Es una estimación.
// =====================================================================
// Una venta antigua sin forma de envío ni N° de seguimiento no se sabe si fue por Blue: no se cuenta.
const esBlue = c => esVenta(c) && llevaNum(c) && !!((c.despacho || {}).tipo || segDe(c.venta));
const blueDia = c => String((c.venta.avanceF && c.venta.avanceF.enviada) || c.venta.fecha);
const sinEnvio = V => V.envioCosto === '' || V.envioCosto == null;
function cuentasDe(m, V) {
  const B = COTS().filter(c => esBlue(c) && ['enviada', 'entregada'].includes(pasoDe(c)) && blueDia(c).slice(0, 7) === m).sort((a, b) => b.venta.orden - a.venta.orden);
  const P = [...V].sort((a, b) => b.c.venta.orden - a.c.venta.orden), ivaP = x => Math.round(x.T.costo * IVA() / 100), suma = (L, f) => L.reduce((t, x) => t + f(x), 0);
  const L = facMes(m), fi = q => suma(L.filter(f => f.mio && (!q || f.de === q)), f => num(f.iva)), blue = suma(B, c => num(c.venta.envioCosto)), iv = suma(V, x => x.T.ivaM);
  const ip = suma(V, ivaP), ib = Math.round(blue * IVA() / (100 + IVA())), hoy = fi(), rebaja = Math.max(ip, fi('ital')) + Math.max(ib, fi('blue')) + fi('otro');
  return { B, P, L, blue, prov: suma(V, x => x.T.costo + ivaP(x)), ventas: suma(V, x => x.T.total), iv, ip, ib, io: fi('otro'), rebaja, hoy, iva: iv - hoy, // rebaja: con todas las facturas; hoy: con las subidas
    sinB: B.filter(c => sinEnvio(c.venta)).length, sinP: V.filter(x => x.T.L.some(l => !l.costo)).length };
}
// "IVA a apartar" de Finanzas, Ventas e Inicio es este mismo número: nunca dos distintos.
{ const _r = resumen; resumen = function (m) { const r = _r(m); r.cta = cuentasDe(m, r.V); r.iva = Math.max(0, r.cta.iva); return r } }

// Ventas separadas por cómo pagó el cliente (venta.pago). Juntas suman la fila Ventas: el IVA a pagar cuenta todas.
const MEDIOS = [['Transferencia', 'Transferencia'], ['Link de pago', 'Mercado Pago'], ['Efectivo', 'Efectivo'], ['', 'Sin forma de pago']];
const porMedio = P => MEDIOS.map(([k, t], i) => { const X = P.filter(x => (MEDIOS.some(m => m[0] && m[0] === x.c.venta.pago) ? x.c.venta.pago : '') === k); return { k: 'm' + i, t, X, total: X.reduce((a, x) => a + x.T.total, 0), iva: X.reduce((a, x) => a + x.T.ivaM, 0) } }).filter((g, i) => g.X.length || i < 2);

let CTAB = '';
const ctaFila = (c, dia, sub, monto, falta) => `<div class="ctf"><div><b>${esc(nomLindo(limpio(c.venta.nombre || c.cliente) || 'Cliente'))}</b><small>${dmy(dia).slice(0, 5)}${sub ? ' · ' + esc(sub) : ''}</small></div>${falta ? `<button class="cpb" onclick="anotaCosto(${c.num})">Anotar costo</button>` : `<b>${fmt(monto)}</b>`}</div>`;
PINTA.cuentas = () => {
  RMES = RMES || hoyISO().slice(0, 7); const C = resumen(RMES).cta, favor = C.iva < 0, O = ordVentas().filter(c => blueDia(c).slice(0, 7) === RMES), prox = mesTxt(mesMas(RMES, 1)).split(' ')[0].toLowerCase();
  titulo('GASTOS E IVA', 'Solo para ti');
  const falta = n => n ? `<em>${n} sin costo anotado</em>` : '';
  const otras = C.L.filter(f => f.mio && f.de === 'otro');
  const nv = n => n + (n === 1 ? ' venta' : ' ventas'), lisV = P => P.map(({ c, T }) => ctaFila(c, c.venta.fecha, 'Orden ' + c.venta.orden, T.total)).join('');
  const fila = (k, i, t, s, v, iva, det, sub = '') => `<div class="ctr${sub}"><button class="ctb" aria-expanded="${CTAB === k}" onclick="CTAB=CTAB==='${k}'?'':'${k}';PINTA.cuentas()">${svg(i, 24)}<span>${t}<small>${s}</small></span><b>${fmt(v)}</b><b class="iv">${fmt(iva)}</b></button>${CTAB === k ? `<div class="ctd">${det || '<p class="empty">Nada este mes</p>'}</div>` : ''}</div>`;
  $('view').innerHTML = `<div class="bd ctav">${mesHTML('cuentas')}
  <div class="card cta"><div class="cth"><span></span><b>Monto</b><b>IVA</b></div>
  ${fila('ven', 'cash', 'Ventas', nv(C.P.length), C.ventas, C.iv, lisV(C.P))}${porMedio(C.P).map(g => fila(g.k, 'cash', g.t, nv(g.X.length), g.total, g.iva, lisV(g.X), ' sub')).join('')}
  ${fila('prov', 'box', 'Proveedor', 'gastado' + falta(C.sinP), C.prov, C.ip, C.P.map(({ c, T }) => ctaFila(c, c.venta.fecha, 'Orden ' + c.venta.orden, T.costo + Math.round(T.costo * IVA() / 100), T.L.some(l => !l.costo))).join(''))}
  ${fila('blue', 'camion', 'Blue Express', 'gastado, ' + C.B.length + (C.B.length === 1 ? ' envío' : ' envíos') + falta(C.sinB), C.blue, C.ib, C.B.map(c => ctaFila(c, blueDia(c), segDe(c.venta), num(c.venta.envioCosto), sinEnvio(c.venta))).join(''))}
  ${otras.length ? fila('otro', 'doc', 'Otras compras', otras.length + (otras.length === 1 ? ' factura' : ' facturas'), otras.reduce((t, f) => t + num(f.total), 0), C.io, otras.map(f => `<div class="ctf"><div><b>Factura ${esc(f.num || 'sin N°')}</b><small>${dmy(f.f).slice(0, 5)}</small></div><b>${fmt(num(f.total))}</b></div>`).join('')) : ''}
</div>
  <div class="card cta"><p class="ctx"><span>IVA que puedes rebajar, aprox.<small>pidiendo factura en todo</small></span><b>${fmt(C.rebaja)}</b></p>
  <p class="ctx"><span>Con todas las facturas pagarías</span><b>${fmt(Math.max(0, C.iv - C.rebaja))}</b></p>
  <div class="cts${favor ? ' fav' : ''}"><span>${favor ? 'IVA a tu favor' : 'IVA a pagar al SII'}<small>${C.hoy ? 'con las facturas que subiste' : 'hoy, sin facturas'} · ${favor ? 'te sirve para ' : 'se paga en '}${prox}</small></span><b>${fmt(Math.abs(C.iva))}</b></div></div>
  <div class="arn"><button onclick="ir('facturas')">${svg('doc', 24)}<span>Facturas de compra<small>${C.L.length} guardada${C.L.length === 1 ? '' : 's'}</small></span></button><button onclick="OBUS='';ir('ordenes')">${svg('camion', 24)}<span>Órdenes de Blue<small>${O.filter(c => c.venta.ordenBlue).length} de ${O.length} guardada${O.length === 1 ? '' : 's'}</small></span></button></div>
  <p class="hint">Cálculo aproximado. Confírmalo con tu contador.</p></div>`;
};
{ const _g = guardaCosto; guardaCosto = function (n) { _g(n); if (VISTA === 'cuentas') PINTA.cuentas() } }

// Menú de la izquierda, bajo Finanzas. En el celular, un acceso ancho en Inicio.
IC.camion = '<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>';
MENU.splice(MENU.findIndex(m => m[0] === 'finanzas') + 1, 0, ['cuentas', 'camion', 'Gastos e IVA']); TAB.cuentas = TAB.facturas = TAB.ordenes = 'cuentas';
{ const _i = ir; ir = function (v, atras) { if (v === 'cuentas' && !atras) CTAB = ''; _i(v, atras) } }
{ const _i = PINTA.inicio; PINTA.inicio = () => { _i(); const a = document.querySelector('#view .atj'); if (a) a.insertAdjacentHTML('beforeend', `<button class="anc" onclick="RMES=null;ir('cuentas')">${svg('camion', 22)}<span>Blue, proveedor e IVA</span></button>`) } }
menus(); if (VISTA === 'inicio') PINTA.inicio();
