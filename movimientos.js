'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Movimientos (archivo agregado)
// - Pestaña de Finanzas: una fila por entrada y salida del mes. No guarda nada: sale de las ventas, los gastos y las garantías.
// - Suma lo mismo que "Ganancia en caja" (resumen, en app.js): solo ventas pagadas y con sus costos, en el mes de la venta.
//   Una venta pagada a la que le falta un costo se muestra, pero no suma hasta anotarlo, igual que en Cuentas.
// =====================================================================
const MCAT = { '': 'Todo', en: 'Entradas', sa: 'Salidas', prov: 'Proveedor', env: 'Envíos', gas: 'Gastos' };
let MFIL = '';
function movMes(m) {
  const r = resumen(m), L = [], pon = (f, k, t, s, v, o) => { if (v) L.push(Object.assign({ f: String(f).slice(0, 10), k, t, s, v, i: L.length }, o)) };
  r.V.filter(x => pagado(x.c)).sort((a, b) => a.c.venta.orden - b.c.venta.orden).forEach(({ c, T }) => {
    const V = c.venta, o = { n: c.num, no: !T.listo }, de = 'Orden ' + V.orden, q = nomSis(c);
    pon(V.fecha, 'venta', `${de} · ${q}`, ['Venta', V.pago, autoTxt(c)].filter(Boolean).join(' · ') + (T.listo ? '' : ' · falta un costo: todavía no suma'), T.total, o);
    if (!T.listo) return;
    pon(V.fecha, 'prov', 'Repuestos de la ' + de.toLowerCase(), 'Proveedor, con IVA · ' + T.L.map(l => codVer(l.codigo) || l.sku).filter(Boolean).join(', '), -Math.round(T.costo * (1 + IVA() / 100)), o);
    if (conEnvio(c)) pon(V.fecha, 'env', 'Envío de la ' + de.toLowerCase(), esRep(c) ? 'Repartidor' : 'Blue Express', -num(V.envioCosto), o);
    pon(V.fecha, 'com', 'Comisión de la ' + de.toLowerCase(), 'Link de pago', -T.com, o);
  });
  r.G.forEach(g => pon(g.fecha, 'gas', g.cat, ['Gasto', g.nota].filter(Boolean).join(' · '), -num(g.monto)));
  r.K.forEach(({ c, k }) => pon(k.cierre, 'gar', 'Garantía de la orden ' + c.venta.orden, k.motivo || '', -costoCaso(k), { n: c.num }));
  L.sort((a, b) => a.f < b.f ? -1 : a.f > b.f ? 1 : a.i - b.i); let s = 0; L.forEach(x => { if (!x.no) s += x.v; x.s0 = s });
  return { L, r, neto: s };
}
function pintaMov() {
  RMES = RMES || hoyISO().slice(0, 7); const { L, neto } = movMes(RMES), va = x => !MFIL || (MFIL === 'en' ? x.v > 0 : MFIL === 'sa' ? x.v < 0 : x.k === MFIL), F = L.filter(va).reverse(), su = f => L.filter(x => !x.no && f(x)).reduce((s, x) => s + x.v, 0);
  titulo('FINANZAS', 'Entradas y salidas · solo para ti');
  const sv = v => (v < 0 ? '−' : '') + fmt(Math.abs(v));
  $('view').innerHTML = `<div class="bd vancha">${mesHTML('finanzas')}${verTabs()}
  <div class="mvt"><div><small>Entradas</small><b style="color:#1d7a43">${fmt(su(x => x.v > 0))}</b></div><div><small>Salidas</small><b style="color:#b30d29">${sv(su(x => x.v < 0))}</b></div><div><small>Ganancia en caja</small><b>${sv(neto)}</b></div></div>
  <div class="mvf">${Object.entries(MCAT).map(([k, t]) => `<button class="${MFIL === k ? 'on' : ''}" onclick="MFIL='${k}';pintaMov()">${t}</button>`).join('')}<button onclick="verFin('cuentas');const e=$('g_monto');if(e){e.scrollIntoView({block:'center'});e.focus()}">+ Agregar gasto</button></div>
  ${F.length ? `<div class="card otb"><div class="mv mvh"><span>Fecha</span><span>Detalle</span><span>Entrada</span><span>Salida</span><span>Acumulado</span></div>${F.map(x => `<div class="mv${x.n ? ' ir' : ''}"${x.n ? ` onclick="verFicha(${x.n})"` : ''}><small>${dmy(x.f).slice(0, 5)}</small><div>${esc(x.t)}<small>${esc(x.s)}</small></div>${x.v > 0 ? `<b class="en">${fmt(x.v)}</b><b class="x0"></b>` : `<b class="x0"></b><b class="sa">${sv(x.v)}</b>`}<em>${x.no ? '—' : sv(x.s0)}</em></div>`).join('')}</div>` : '<p class="empty">Sin movimientos este mes</p>'}
  <p class="hint">Va por la fecha de la venta, igual que Cuentas. Las ventas por cobrar aparecen cuando te paguen.</p></div>`;
}
