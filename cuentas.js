'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Gastos e IVA (archivo agregado)
// - Entrada propia en el menú: ventas, proveedor y Blue con el IVA de cada uno, y abajo el IVA a pagar al SII. El detalle se abre al tocar cada fila.
// - Sale de las ventas. Solo guarda si le dan factura: en Ajustes de la planilla, clave "cuentas-factura".
// - Blue Express: venta.envioCosto de lo que ya se envió por Blue. El repartidor (express y contra entrega) no entra.
// - Proveedor: costo anotado en las ventas del mes, con IVA, igual que en Finanzas.
// - IVA a pagar: el de todas las ventas del mes, con envío, menos el de las compras con factura. Es una estimación.
// =====================================================================
// Quién le da factura a la empresa: solo eso rebaja IVA. Se cambia tocando la etiqueta. Lo que espera subir manda; si no, lo de la planilla.
const FAC_K = 'cta/factura';
function facturaDe() { let g = PEND[FAC_K]; if (!g) try { g = JSON.parse((DB.r.aj || {})['cuentas-factura'] || '{}') } catch (e) { g = {} } return { prov: g.prov !== false, blue: g.blue !== false } }
{ const _s = subirUno; subirUno = async function (k, v) { if (k !== FAC_K) return _s(k, v); DB.r.aj = limpiaAj(await api('guardarAjustes', { 'cuentas-factura': JSON.stringify({ prov: v.prov, blue: v.blue }) })) } }
function ctaFactura(k) { const f = facturaDe(); f[k] = !f[k]; guardar(FAC_K, f); PINTA.cuentas() }

// Una venta antigua sin forma de envío ni N° de seguimiento no se sabe si fue por Blue: no se cuenta.
const esBlue = c => esVenta(c) && llevaNum(c) && !!((c.despacho || {}).tipo || segDe(c.venta));
const blueDia = c => String((c.venta.avanceF && c.venta.avanceF.enviada) || c.venta.fecha);
const sinEnvio = V => V.envioCosto === '' || V.envioCosto == null;
function cuentasDe(m, V) {
  const B = COTS().filter(c => esBlue(c) && ['enviada', 'entregada'].includes(pasoDe(c)) && blueDia(c).slice(0, 7) === m).sort((a, b) => b.venta.orden - a.venta.orden);
  const P = [...V].sort((a, b) => b.c.venta.orden - a.c.venta.orden), ivaP = x => Math.round(x.T.costo * IVA() / 100), suma = (L, f) => L.reduce((t, x) => t + f(x), 0);
  const F = facturaDe(), blue = suma(B, c => num(c.venta.envioCosto)), iv = suma(V, x => x.T.ivaM), ip = suma(V, ivaP), ib = Math.round(blue * IVA() / (100 + IVA()));
  return { B, P, F, blue, prov: suma(V, x => x.T.costo + ivaP(x)), ventas: suma(V, x => x.T.total), iv, ip, ib, iva: iv - (F.prov ? ip : 0) - (F.blue ? ib : 0),
    sinB: B.filter(c => sinEnvio(c.venta)).length, sinP: V.filter(x => x.T.L.some(l => !l.costo)).length };
}
// "IVA a apartar" de Finanzas, Ventas e Inicio es este mismo número: nunca dos distintos.
{ const _r = resumen; resumen = function (m) { const r = _r(m); r.cta = cuentasDe(m, r.V); r.iva = Math.max(0, r.cta.iva); return r } }

let CTAB = '';
const ctaFila = (c, dia, sub, monto, falta) => `<div class="ctf"><div><b>${esc(nomLindo(limpio(c.venta.nombre || c.cliente) || 'Cliente'))}</b><small>${dmy(dia).slice(0, 5)}${sub ? ' · ' + esc(sub) : ''}</small></div>${falta ? `<button class="cpb" onclick="anotaCosto(${c.num})">Anotar costo</button>` : `<b>${fmt(monto)}</b>`}</div>`;
PINTA.cuentas = () => {
  RMES = RMES || hoyISO().slice(0, 7); const C = resumen(RMES).cta, favor = C.iva < 0, prox = mesTxt(mesMas(RMES, 1)).split(' ')[0].toLowerCase();
  titulo('GASTOS E IVA', 'Solo para ti');
  const falta = n => n ? `<em>${n} sin costo anotado</em>` : '';
  const fila = (k, i, t, s, v, iva, det) => { const rebaja = k !== 'ven', si = !rebaja || C.F[k];
    return `<div class="ctr"><button class="ctb" aria-expanded="${CTAB === k}" onclick="CTAB=CTAB==='${k}'?'':'${k}';PINTA.cuentas()">${svg(i, 24)}<span>${t}<small>${s}</small></span><b>${fmt(v)}</b><b class="iv${si ? '' : ' no'}">${rebaja && si && iva ? '− ' : ''}${fmt(iva)}</b></button>
    ${rebaja ? `<button class="ctc${si ? ' si' : ''}" aria-pressed="${si}" onclick="ctaFactura('${k}')">${si ? '✓ Con factura: rebaja' : 'Sin factura: no rebaja'}<u>Cambiar</u></button>` : ''}${CTAB === k ? `<div class="ctd">${det || '<p class="empty">Nada este mes</p>'}</div>` : ''}</div>` };
  $('view').innerHTML = `<div class="bd ctav">${mesHTML('cuentas')}
  <div class="card cta"><div class="cth"><span></span><b>Monto</b><b>IVA</b></div>
  ${fila('ven', 'cash', 'Ventas', C.P.length + (C.P.length === 1 ? ' venta' : ' ventas'), C.ventas, C.iv, C.P.map(({ c, T }) => ctaFila(c, c.venta.fecha, 'Orden ' + c.venta.orden, T.total)).join(''))}
  ${fila('prov', 'box', 'Proveedor', 'gastado' + falta(C.sinP), C.prov, C.ip, C.P.map(({ c, T }) => ctaFila(c, c.venta.fecha, 'Orden ' + c.venta.orden, T.costo + Math.round(T.costo * IVA() / 100), T.L.some(l => !l.costo))).join(''))}
  ${fila('blue', 'camion', 'Blue Express', 'gastado, ' + C.B.length + (C.B.length === 1 ? ' envío' : ' envíos') + falta(C.sinB), C.blue, C.ib, C.B.map(c => ctaFila(c, blueDia(c), segDe(c.venta), num(c.venta.envioCosto), sinEnvio(c.venta))).join(''))}
  <div class="cts${favor ? ' fav' : ''}"><span>${favor ? 'IVA a tu favor' : 'IVA a pagar al SII'}<small>${favor ? 'te sirve para ' + prox : 'se paga en ' + prox}</small></span><b>${fmt(Math.abs(C.iva))}</b></div></div>
  <p class="hint">Cálculo aproximado. Confírmalo con tu contador.</p></div>`;
};
{ const _g = guardaCosto; guardaCosto = function (n) { _g(n); if (VISTA === 'cuentas') PINTA.cuentas() } }

// Menú de la izquierda, bajo Finanzas. En el celular, un acceso ancho en Inicio.
IC.camion = '<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>';
MENU.splice(MENU.findIndex(m => m[0] === 'finanzas') + 1, 0, ['cuentas', 'camion', 'Gastos e IVA']); TAB.cuentas = 'cuentas';
{ const _i = ir; ir = function (v, atras) { if (v === 'cuentas' && !atras) CTAB = ''; _i(v, atras) } }
{ const _i = PINTA.inicio; PINTA.inicio = () => { _i(); const a = document.querySelector('#view .atj'); if (a) a.insertAdjacentHTML('beforeend', `<button class="anc" onclick="RMES=null;ir('cuentas')">${svg('camion', 22)}<span>Blue, proveedor e IVA</span></button>`) } }
menus(); if (VISTA === 'inicio') PINTA.inicio();
