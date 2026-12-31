'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Gastos e IVA (archivo agregado)
// - Entrada propia en el menú: tres números del mes. El detalle se abre al tocar cada uno. No guarda nada: sale de las ventas.
// - Blue Express: venta.envioCosto de lo que ya se envió por Blue. El repartidor (express y contra entrega) no entra.
// - Proveedor: costo anotado en las ventas del mes, con IVA, igual que en Finanzas.
// - IVA a pagar: el de todas las ventas del mes, con envío, menos el de las compras con factura. Es una estimación.
// =====================================================================
const FACTURA = { prov: true, blue: false }; // quién le da factura a la empresa: solo eso rebaja IVA

// Una venta antigua sin forma de envío ni N° de seguimiento no se sabe si fue por Blue: no se cuenta.
const esBlue = c => esVenta(c) && llevaNum(c) && !!((c.despacho || {}).tipo || segDe(c.venta));
const blueDia = c => String((c.venta.avanceF && c.venta.avanceF.enviada) || c.venta.fecha);
const sinEnvio = V => V.envioCosto === '' || V.envioCosto == null;
function cuentasDe(m, V) {
  const B = COTS().filter(c => esBlue(c) && ['enviada', 'entregada'].includes(pasoDe(c)) && blueDia(c).slice(0, 7) === m).sort((a, b) => b.venta.orden - a.venta.orden);
  const P = [...V].sort((a, b) => b.c.venta.orden - a.c.venta.orden), ivaP = x => Math.round(x.T.costo * IVA() / 100), suma = (L, f) => L.reduce((t, x) => t + f(x), 0);
  const blue = suma(B, c => num(c.venta.envioCosto)), ventas = suma(V, x => x.T.ivaM);
  const rProv = FACTURA.prov ? suma(V, ivaP) : 0, rBlue = FACTURA.blue ? Math.round(blue * IVA() / (100 + IVA())) : 0;
  return { B, P, blue, prov: suma(V, x => x.T.costo + ivaP(x)), ventas, rProv, rBlue, iva: ventas - rProv - rBlue,
    sinB: B.filter(c => sinEnvio(c.venta)).length, sinP: V.filter(x => x.T.L.some(l => !l.costo)).length };
}
// "IVA a apartar" de Finanzas, Ventas e Inicio es este mismo número: nunca dos distintos.
{ const _r = resumen; resumen = function (m) { const r = _r(m); r.cta = cuentasDe(m, r.V); r.iva = Math.max(0, r.cta.iva); return r } }

let CTAB = '';
const ctaFila = (c, dia, sub, monto, falta) => `<div class="ctf"><div><b>${esc(nomLindo(limpio(c.venta.nombre || c.cliente) || 'Cliente'))}</b><small>${dmy(dia).slice(0, 5)}${sub ? ' · ' + esc(sub) : ''}</small></div>${falta ? `<button class="cpb" onclick="anotaCosto(${c.num})">Anotar costo</button>` : `<b>${fmt(monto)}</b>`}</div>`;
PINTA.cuentas = () => {
  RMES = RMES || hoyISO().slice(0, 7); const C = resumen(RMES).cta, favor = C.iva < 0, linea = (t, v) => `<div class="ctf"><div>${t}</div><b>${v}</b></div>`;
  titulo('GASTOS E IVA', 'Solo para ti');
  const falta = n => n ? `<em>${n} sin costo anotado</em>` : '';
  const caja = (k, i, t, s, v, det) => `<div class="card cta${CTAB === k ? ' ab' : ''}"><button class="ctb" aria-expanded="${CTAB === k}" onclick="CTAB=CTAB==='${k}'?'':'${k}';PINTA.cuentas()">${svg(i, 26)}<span>${t}<small>${s}</small></span><b class="${k}">${fmt(v)}</b></button>${CTAB === k ? `<div class="ctd">${det || '<p class="empty">Nada este mes</p>'}</div>` : ''}</div>`;
  $('view').innerHTML = `<div class="bd ctav">${mesHTML('cuentas')}
  ${caja('blue', 'camion', 'Blue Express', C.B.length + (C.B.length === 1 ? ' envío' : ' envíos') + falta(C.sinB), C.blue, C.B.map(c => ctaFila(c, blueDia(c), segDe(c.venta), num(c.venta.envioCosto), sinEnvio(c.venta))).join(''))}
  ${caja('prov', 'box', 'Proveedor', 'con IVA' + falta(C.sinP), C.prov, C.P.map(({ c, T }) => ctaFila(c, c.venta.fecha, 'Orden ' + c.venta.orden, Math.round(T.costo) + Math.round(T.costo * IVA() / 100), T.L.some(l => !l.costo))).join(''))}
  ${caja('iva', 'graf', favor ? 'IVA a tu favor' : 'IVA a pagar', 'de tus ventas', Math.abs(C.iva), linea('IVA de tus ventas', fmt(C.ventas)) + (C.rProv ? linea('Menos el IVA del proveedor', '− ' + fmt(C.rProv)) : '') + (C.rBlue ? linea('Menos el IVA de Blue', '− ' + fmt(C.rBlue)) : '') + `<p class="cts">Cálculo aproximado.${C.sinP && FACTURA.prov ? ' Baja al anotar el costo que falta.' : ''} Confírmalo con tu contador.</p>`)}
  </div>`;
};
{ const _g = guardaCosto; guardaCosto = function (n) { _g(n); if (VISTA === 'cuentas') PINTA.cuentas() } }

// Menú de la izquierda, bajo Finanzas. En el celular, un acceso ancho en Inicio.
IC.camion = '<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>';
MENU.splice(MENU.findIndex(m => m[0] === 'finanzas') + 1, 0, ['cuentas', 'camion', 'Gastos e IVA']); TAB.cuentas = 'cuentas';
{ const _i = ir; ir = function (v, atras) { if (v === 'cuentas' && !atras) CTAB = ''; _i(v, atras) } }
{ const _i = PINTA.inicio; PINTA.inicio = () => { _i(); const a = document.querySelector('#view .atj'); if (a) a.insertAdjacentHTML('beforeend', `<button class="anc" onclick="RMES=null;ir('cuentas')">${svg('camion', 22)}<span>Blue, proveedor e IVA</span></button>`) } }
menus(); if (VISTA === 'inicio') PINTA.inicio();
