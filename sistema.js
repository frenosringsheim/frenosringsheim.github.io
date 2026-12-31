'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Sistema (archivo agregado)
// - Etapas y tablero: todo lo que está en marcha, desde el pedido web hasta el cobro. No guarda nada propio. La pantalla Órdenes está en ordenes.js.
// - Panel: cada cotización o venta se abre al lado, con pestañas, historial con hora y montos, notas y recordatorios. Solo para Charlie: no salen en la imagen, el PDF ni el WhatsApp.
//   Se guardan en cot.notas = [{id, f, h, t, r, ok}]. r: fecha para recordar; ok: fecha en que quedó lista.
// - Buscar: una sola caja para clientes, cotizaciones, ventas, pedidos web y productos (Cmd/Ctrl + K en el computador).
// =====================================================================
TAB.tablero = 'tablero';
const TAB_VER = 6;      // tarjetas a la vista por etapa
const NOTA_MAX = 500;   // la cotización entera va en una celda de la planilla: las notas no pueden crecer sin límite
let TABAB = {}, TCOL = '', FN = null, NREC = '';

// ---------- Notas y recordatorios ----------
const notasDe = c => c && c.notas || [];
const recPend = c => notasDe(c).filter(x => x.r && !x.ok).sort((a, b) => a.r < b.r ? -1 : 1);
const recTxt = r => { const d = Math.round((new Date(r) - new Date(hoyISO())) / 864e5); return d === 0 ? 'hoy' : d === 1 ? 'mañana' : d < 0 ? 'atrasado, era el ' + dmy(r).slice(0, 5) : 'el ' + dmy(r).slice(0, 5) };
function notaPon(n, t, r) {
  t = limpio(t).slice(0, NOTA_MAX); if (!t) return toast('Escribe la nota');
  const c = buscar(n), x = { id: Date.now().toString(36), f: hoyISO(), h: horaAhora(), t };
  if (r) x.r = r;
  c.notas = [...notasDe(c), x]; guardar('cot/' + n, c); toast(r ? 'Listo: te lo recuerdo ' + recTxt(r) + ' en Inicio' : 'Nota guardada'); return true;
}
function notaCambia(n, id, f) { const c = buscar(n), x = notasDe(c).find(y => y.id === id); if (!x) return; f(x); guardar('cot/' + n, c) }
function notaLista(n, id) { notaCambia(n, id, x => { if (x.ok) delete x.ok; else x.ok = hoyISO() }) }
function notaManana(n, id) { notaCambia(n, id, x => { x.r = masDias(hoyISO(), 1) }); toast('Te lo recuerdo mañana') }
function notaBorra(n, id) { if (!confirm('¿Borrar esta nota?')) return; const c = buscar(n); c.notas = notasDe(c).filter(x => x.id !== id); guardar('cot/' + n, c) }
// Una copia es otra cotización: no arrastra las notas de la anterior.
{ const _d = duplicar; duplicar = function (q) { q = copia(q); delete q.notas; _d(q) } }

// ---------- Etapas ----------
const nomSis = c => nomLindo(limpio(c.venta && c.venta.nombre || c.cliente)) || 'N° ' + c.num;
const haceD = d => d === 0 ? 'hoy' : d === 1 ? '1 día' : d + ' días';
function etapas() {
  const C = COTS(), V = C.filter(esVenta), bt = (t, fn, k = '') => `<button class="${k}" onclick="event.stopPropagation();${fn}">${t}</button>`;
  const venta = (c, dias, tope) => { const T = totVenta(c), g = sigPaso(c), pg = pagado(c), d = diasA(dias);
    return { n: c.num, t: nomSis(c), a: autoTxt(c), s: 'Orden ' + c.venta.orden + ' · ' + T.L.map(l => tituloCorto(l.titulo) + ' ' + (codVer(l.codigo) || l.sku || '')).join(', '), m: T.total, k: pg ? '<i class="chip cV">Pagado</i>' : '<i class="chip cX">Por cobrar</i>', d, pl: masDias(String(dias || hoyISO()).slice(0, 10), tope), tarde: d >= tope, b: g ? bt(g[0], g[1], 'pgo') : '', c } };
  const viejo = (a, b) => b.d - a.d, paso = (p, tope) => V.filter(c => pasoDe(c) === p).map(c => venta(c, pasoF(c), tope(c))).sort(viejo);
  return [
    ['web', 'Pedidos web', pedOrden().map(p => { const g = pedPago(p), d = diasA(p.fecha); return { ver: "ir('web')", t: p.nombre || p.id, a: p.vehiculo || '', s: p.id, m: num(g.m), k: g.k, d, p, pl: g.pg ? p.fecha : masDias(p.fecha, 1), tarde: g.pg || d >= 1, b: bt('Pasar a cotización', `pwACot('${esc(p.id)}')`, 'pgo') } })],
    ['cot', 'Cotizadas', C.filter(c => estadoDe(c) === 'Abierta').map(c => { const T = totales(c), d = diasA(c.fecha); return { n: c.num, t: nomSis(c), a: autoTxt(c), s: 'N° ' + c.num + (venceYa(c) ? c.valida === hoyISO() ? ' · vence hoy' : ' · vence mañana' : c.seguidoF ? ' · le escribiste ' + haceDias(diasA(c.seguidoF)) : ''), m: T.hay ? T.total : 0, desde: T.hay && !T.unico, k: '', d, pl: [c.seguidoF && diasA(c.seguidoF) < DIAS_SEG ? '' : c.valida, masDias(String(c.seguidoF || c.fecha).slice(0, 10), DIAS_SEG)].filter(Boolean).sort()[0], tarde: porSeguir(c), b: c.telefono ? bt('Recordar', `recordar(${c.num})`, 'cwwa') : bt('Abrir', `abrir(${c.num})`), c } }).sort((a, b) => b.tarde - a.tarde || a.d - b.d)],
    ['comprar', 'Por comprar', paso('comprar', () => 1)],
    ['comprada', 'Compradas', paso('comprada', () => 1)],
    ['enviada', 'Enviadas', paso('enviada', c => llevaNum(c) ? DIAS_LLEGA : DIAS_LLEGA_RM)],
    ['cobrar', 'Por cobrar', V.filter(c => pasoDe(c) === 'entregada' && !pagado(c)).map(c => venta(c, pasoF(c), 1)).sort(viejo)]
  ].map(([k, t, L]) => sumaEt({ k, t, L }));
}

const sumaEt = e => Object.assign(e, { total: e.L.reduce((s, x) => s + x.m, 0), desde: e.L.some(x => x.desde), tarde: e.L.filter(x => x.tarde).length });

// ---------- Tablero ----------
function tarjTab(x) {
  const r = x.c && recPend(x.c)[0], nn = x.c ? notasDe(x.c).length : 0;
  return `<div class="tbt${x.tarde ? ' tarde' : ''}" onclick="${x.ver || `verFicha(${x.n})`}"><div class="tb1"><b>${esc(x.t)}</b><span title="Tiempo en esta etapa">${haceD(x.d)}</span></div>
  ${x.a ? `<p>${esc(x.a)}</p>` : ''}<small>${esc(x.s)}</small>${r ? `<small class="tbr${r.r <= hoyISO() ? ' ya' : ''}">⏰ ${esc(r.t)} · ${recTxt(r.r)}</small>` : nn ? `<small class="tbr">📝 ${nn} nota${nn > 1 ? 's' : ''}</small>` : ''}${waFila(x.c)}
  <div class="tb2"><b>${x.m ? (x.desde ? 'desde ' : '') + fmt(x.m) : ''}</b>${x.k}</div>${x.b ? `<div class="acts">${x.b}</div>` : ''}</div>`;
}
// E: las etapas que se muestran, ya filtradas (ordenes.js).
function tableroHTML(E) {
  if (!E.some(e => e.k === TCOL)) TCOL = (E.find(e => e.L.length) || E[0]).k;
  return `<div class="tbp">${E.map(e => `<button class="t-${e.k}${e.k === TCOL ? ' on' : ''}" onclick="TCOL='${e.k}';PINTA.tablero()"><b>${e.L.length}</b>${e.t}</button>`).join('')}</div>
  <div class="tbg">${E.map(e => { const L = TABAB[e.k] ? e.L : e.L.slice(0, TAB_VER), q = e.L.length - L.length;
    return `<section class="tbc t-${e.k}${e.k === TCOL ? ' on' : ''}"><div class="tbh"><b>${e.t}</b><i>${e.L.length}</i><small>${e.total ? (e.desde ? 'desde ' : '') + fmt(e.total) : ''}</small></div>${L.map(tarjTab).join('') || '<p class="tbv">Nada aquí</p>'}${q > 0 || TABAB[e.k] ? `<button class="pdm" onclick="TABAB['${e.k}']=${!TABAB[e.k]};PINTA.tablero()">${q > 0 ? `Ver ${q} más` : 'Ver menos'}</button>` : ''}</section>` }).join('')}</div>`;
}

// ---------- Registro de cambios ----------
// cot.hist = [{f, h, k, a, b, t}]: k es el paso (cot, venta, pagado, comprada...) o "total" con el monto anterior y el nuevo. Se anota solo al guardar.
const HIST_MAX = 40;
let HCAMBIA = null; // contacto.js agrega o quita su línea al guardar
const totSis = c => (esVenta(c) ? totVenta(c) : totales(c)).total || 0;
function cambiosDe(a, b) {
  if (!a) return [{ k: 'cot' }];
  const va = esVenta(a), vb = esVenta(b), L = [];
  if (!va && vb) L.push({ k: 'venta' }); else if (va && !vb) L.push({ t: 'Venta anulada' }); else if (totSis(a) !== totSis(b)) L.push({ k: 'total', a: totSis(a), b: totSis(b) });
  if (!vb && a.estado !== b.estado && a.estado !== 'Vendida') L.push({ t: b.estado === 'Perdida' ? 'Marcada como perdida' : 'Vuelta a abrir' });
  if (!vb) return L;
  if (!va ? pagado(b) : pagado(a) !== pagado(b)) L.push(pagado(b) ? { k: 'pagado' } : { t: 'Se quitó el pagado' });
  const p = va ? pasoDe(a) : 'comprar', q = pasoDe(b), ks = Object.keys(PASOS);
  if (p !== q) L.push(ks.indexOf(q) > ks.indexOf(p) ? { k: q } : { t: 'Volvió a ' + PASOS[q].toLowerCase() });
  if (va && segDe(b.venta) && segDe(a.venta) !== segDe(b.venta) && !L.some(x => x.k === 'enviada')) L.push({ t: 'N° de seguimiento: ' + segDe(b.venta) });
  return L;
}
const horaAhora = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') };
{ const _g = guardar; guardar = function (k, v) {
  if (k.startsWith('cot/') && !v.borrado) try { junta(); const a = DB.r[k], L = cambiosDe(a, v).map(x => Object.assign({ f: hoyISO(), h: horaAhora() }, x)), H0 = [...(a && a.hist || []), ...L], H = HCAMBIA ? HCAMBIA(H0) : H0; if (H.length || HCAMBIA) v.hist = H.slice(-HIST_MAX) } catch (e) { console.warn('Historial:', e) } // el registro nunca puede impedir que se guarde
  _g(k, v); setTimeout(repintaSis) } }
{ const _d = duplicar; duplicar = function (q) { q = copia(q); delete q.hist; delete q.seguidoF; _d(q) } }
// Junta las fechas que la app ya guardaba (también en lo antiguo), el registro de cambios y las notas.
function historial(c) {
  const V = c.venta, R = c.hist || [], H = [], p = (k, f, t, o) => { if (!f) return; f = String(f).slice(0, 10); const r = R.filter(x => x.k === k && x.f === f).pop(); H.push(Object.assign({ f, h: r ? r.h : '', i: H.length, k, t }, o)) };
  p('cot', c.fecha, 'Cotización N° ' + c.num + (c.pedidoWeb ? ', desde el pedido web ' + c.pedidoWeb : c.carroWeb ? ', desde un carro de la tienda' : ''));
  const wa = (f, t) => R.some(x => x.k === 'wa' && x.f === String(f || '').slice(0, 10) && (!t || x.t === t)); // ya sale con su hora
  if (!wa(c.seguidoF)) p('rec', c.seguidoF, 'Le recordaste la cotización');
  if (esVenta(c)) {
    const A = V.avanceF || {};
    p('venta', V.fecha, 'Pasó a venta, orden ' + V.orden);
    if (pagado(c)) p('pagado', pagoFe(c), 'Pagado' + (V.pago && V.pago !== 'Pendiente' ? ' · ' + V.pago : '')); else if (!wa(V.cobroF, 'Le cobraste')) p('cobro', V.cobroF, 'Le cobraste');
    p('comp', V.compEnv, 'Comprobante enviado'); p('comprada', A.comprada, 'Comprada al proveedor');
    p('enviada', A.enviada, 'Enviada' + (llevaNum(c) && segDe(V) ? ' · N° ' + segDe(V) : '')); p('entregada', A.entregada, 'Entregada');
    casosDe(c).forEach(k => { p('caso', k.fecha, 'Garantía: ' + k.motivo); p('caso', k.cierre, 'Garantía resuelta') });
  }
  R.forEach(x => { if (x.k === 'total' || x.t) H.push({ f: x.f, h: x.h, i: H.length, k: x.k || 'txt', t: x.t || 'Total modificado', de: x.a, a: x.b }) });
  notasDe(c).forEach(x => H.push({ f: x.f, h: x.h || '', i: H.length, k: 'nota', t: x.t, nota: x }));
  return H.sort((a, b) => { const x = a.f + (a.h || '00:00'), y = b.f + (b.h || '00:00'); return x < y ? 1 : x > y ? -1 : b.i - a.i });
}

// ---------- Panel de la orden: se abre al lado, sin salir de la lista ----------
const PTABS = { info: 'Información', prod: 'Productos', pago: 'Pagos', arch: 'Archivos' };
let PTAB = 'info', PHIS = '';
function verFicha(n) {
  if (!DB.r['cot/' + n]) return toast('No encontré esta orden');
  if (FN !== n || !$('pan')) { PTAB = 'info'; PHIS = ''; NREC = '' } FN = n;
  if (!$('pan')) { const d = document.createElement('div'); d.id = 'pan'; d.onclick = e => { if (e.target === d) cierraPan() }; document.body.appendChild(d); document.body.classList.add('conpan') }
  pintaPan(true);
}
function cierraPan() { const t = $('fnT'); if (t && limpio(t.value) && !confirm('Tienes una nota sin guardar. ¿Cerrar igual?')) return false; quitaPan(); return true }
function quitaPan() { const e = $('pan'); if (e) e.remove(); document.body.classList.remove('conpan') }
// Si un botón del panel abre otra pantalla, "← Volver" regresa a la misma orden, en la misma pestaña. i = lugar de esa pantalla en HIST.
let PREG = [];
{ const _i = ir; ir = function (v, atras) {
  const de = VISTA, lleno = HIST.length >= 30, p = $('pan') && !atras && v !== de && { v: de, n: FN, tab: PTAB, his: PHIS, rec: NREC, txt: $('fnT') ? $('fnT').value : '', y: scrollY };
  const r = atras ? PREG.find(x => x.i === HIST.length && x.v === v) : null;
  quitaPan(); _i(v, atras);
  if (atras) {
    PREG = PREG.filter(x => x.i < HIST.length);
    const c = r && DB.r['cot/' + r.n];
    if (c && !c.borrado) { scrollTo(0, r.y); verFicha(r.n); PTAB = r.tab; PHIS = r.his; NREC = r.rec; $('fnT').value = r.txt; pintaPan() }
    return;
  }
  if (v === 'inicio') { PREG = []; return }
  if (v === de) return;
  if (lleno) PREG = PREG.map(x => Object.assign(x, { i: x.i - 1 })).filter(x => x.i >= 0);
  if (p) PREG.push(Object.assign(p, { i: HIST.length - 1 }));
  // Después de guardar, Volver va directo a la orden y no de nuevo a la edición.
  else if ((v === 'vista' || v === 'comprobante') && (de === 'editar' || de === 'venta') && PREG.some(x => x.i === HIST.length - 2)) HIST.pop();
} }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('pan') && !$('etqm') && !$('gbus')) cierraPan() });
function notaHTML(n, x) {
  const b = (t, fn) => `<a onclick="${fn}(${n},'${esc(x.id)}')">${t}</a>`;
  return `${x.r ? `<small class="tbr${!x.ok && x.r <= hoyISO() ? ' ya' : ''}">${x.ok ? '✓ Listo el ' + dmy(x.ok).slice(0, 5) : '⏰ Recordar ' + recTxt(x.r)}</small>` : ''}<span class="fna">${x.r ? b(x.ok ? 'Volver a pendiente' : 'Marcar listo', 'notaLista') : ''}${b('Borrar', 'notaBorra')}</span>`;
}
const pBt = (t, fn, k = '') => `<button class="${k}" onclick="${fn}">${t}</button>`, pDato = (t, x) => x ? `<p class="cdat"><small>${t}</small>${x}</p>` : '';
const PCUERPO = {
  info(c, v) {
    const V = c.venta || {}, d = c.despacho || {}, tel = telCot(c), k = c.contacto || {}, n = c.num;
    return `<div class="vwd">${pDato('Cliente', esc(nomSis(c)))}${pDato('Teléfono', esc(tel))}${pDato('Correo', esc(V.correo || k.correo || ''))}${pDato('RUT', esc(V.rut || k.rut || ''))}${pDato('Auto', esc(autoTxt(c)))}${pDato('Patente', esc(limpio(c.vehiculo.patente)))}
     ${pDato('Entrega', esc(v ? (conEnvio(c) && NOM_ENV[d.tipo] || entTxt(c)) : NOM_ENV[d.tipo] || ''))}${pDato('Dirección', esc(v ? (conEnvio(c) ? dirSola(V.direccion) : '') : dirTxt(d) || ''))}${v ? pDato('N° de seguimiento', enBlue(c) ? `<a class="bvn" href="${esc(blueUrl(segDe(V)))}" target="_blank" rel="noopener">${esc(segDe(V))} ↗</a>` : '') + (typeof blueLinea === 'function' ? blueLinea(c) : '') : pDato('Vence', c.valida ? dmy(c.valida) : '')}${pDato('Nota del comprobante', esc(V.nota))}</div>
     ${v ? pasoHTML(c) : ''}
     <div class="acts">${tel ? pBt('Escribir por WhatsApp', `escribir(${n})`, 'cwwa') : ''}${waHoy(c) ? '' : pBt('Ya le escribí', `waMano(${n})`)}${pBt('Ficha del cliente', `cliDeCot(${n})`)}${v ? pBt('Editar datos', `abrirNum(${n});ir('venta')`) + pBt('Garantía o cambio', `casoNuevo(${n})`) : pBt('Editar datos', `abrirNum(${n});ir('editar')`)}</div>`;
  },
  prod(c, v, T) {
    const f = (t, s, p, u, i) => `<div class="ppl"><div>${t}<small>${s}</small></div><span>${p}</span><span>${u}</span><b>${i}</b></div>`, cab = '<div class="ppl pph"><span>Producto</span><span>Precio</span><span>Cant.</span><span>Importe</span></div>';
    const lin = l => { const tp = tipoDe(l), u = unidadesDe(tp, l.nombre, l.cant) || 1; return f(`${esc(tituloCorto(l.titulo))} · ${esc(l.nombre)}`, esc([codVer(l.codigo), l.sku].filter(Boolean).join(' · ') || 'Sin código'), fmt(l.precio / u), u + (PAR(tp) ? (u > 1 ? ' pares' : ' par') : ''), fmt(l.precio)) };
    const filas = v ? T.L.map(lin).join('') : c.grupos.map(g => `${g.opciones.length > 1 ? `<p class="ppg">${esc(tituloCorto(g.titulo))} · el cliente elige una</p>` : ''}${g.opciones.map(o => lin(Object.assign({}, o, { titulo: g.titulo, tipo: g.tipo, cant: g.cant, precio: conDto(o.precio, dtoQ(c, g)) }))).join('')}`).join('');
    const env = v ? T.env : T.desp;
    return `<div class="ppt">${cab}${filas}${env ? f('Envío', esc(NOM_ENV[(c.despacho || {}).tipo] || ''), fmt(env), '1', fmt(env)) : ''}</div><div class="acts">${v ? pBt('Cambiar productos o costos', `abrirNum(${c.num});ir('venta')`) : pBt('Editar o agregar productos', `abrirNum(${c.num});ir('editar')`)}${v ? (pasoDe(c) === 'comprar' ? pBt('Pedir al proveedor', `abrirNum(${c.num});pedirProv()`) : '') : ''}</div>`;
  },
  pago(c, v, T) {
    const V = c.venta, n = c.num, pg = v && pagado(c), dato = (t, x, k = '') => x ? `<p class="${k}"><span>${t}</span><b>${x}</b></p>` : '';
    if (!v) return `<p class="hint" style="text-align:left">Todavía es una cotización. El pago se anota al pasarla a venta.</p><div class="acts">${pBt('Pasar a venta', `abrirNum(${n});abrirVenta()`, 'pgo')}${pBt('Ver cotización y link de pago', `abrir(${n})`)}</div>`;
    return `<div class="vd2">${dato('Estado', pg ? 'Pagado' : 'Por cobrar', pg ? 'gn' : '')}${dato('Forma de pago', esc(V.pago))}${pg ? dato('Fecha del pago', dmy(pagoFe(c))) : dato('Último cobro', V.cobroF ? dmy(V.cobroF) : '')}${dato('Recibido por el link', T.rec ? fmt(T.rec) : '')}${dato('Pide factura', V.factura ? 'Sí' : '')}</div>
     <div class="acts">${pBt(pg ? 'Quitar pagado' : 'Marcar pagado', `marcarPagado(${n})`, pg ? '' : 'pgo')}${!pg && telCot(c) ? pBt('Cobrar por WhatsApp', `cobrarWA(${n})`, 'cwwa') : ''}${compBtn(c)}</div>
     <p class="lab">Cómo sale la ganancia · solo para ti</p><div class="vd2">${cuentaGan(c, T, pg, dato)}</div>`;
  },
  arch(c, v) {
    const n = c.num;
    return `<div class="acts pdo">${v ? pBt('Comprobante de venta', `abrirNum(${n});ir('comprobante')`) + (conEnvio(c) ? pBt('Etiqueta de despacho', `etiqueta(${n})`) : '') : ''}${pBt('Cotización en imagen y PDF', `abrir(${n})`)}</div>${v && conEnvio(c) ? `<p class="lab">Respaldo del envío</p>${cajaResp(c)}` : `<p class="hint" style="text-align:left">${v ? 'Esta venta es con retiro: no lleva fotos ni orden de Blue.' : 'Las fotos y la orden de Blue se guardan cuando es una venta.'}</p>`}`;
  }
};
function cliDeCot(n) { CLIS = clientes(); const x = CLIS.find(x => x.cots.some(c => c.num === n)); if (x) verCli(x.id); else toast('Agrega su nombre o teléfono para tener su ficha') }
const PICO = { wa: '➤', total: '$', nota: '✎', pagado: '✓', entregada: '✓', caso: '!' };
function pintaPan(nuevo) {
  const el = $('pan'), c = DB.r['cot/' + FN]; if (!el) return; if (!c || c.borrado) return quitaPan();
  const n = c.num, v = esVenta(c), T = v ? totVenta(c) : totales(c), x = filasOrd().F.find(y => y.n === n), ta = $('fnT'), foco = ta && document.activeElement === ta && [ta.selectionStart, ta.selectionEnd], txt = ta && !nuevo ? ta.value : '', sc = nuevo ? [0, 0] : ['.pcu', '.phl'].map(s => (el.querySelector(s) || {}).scrollTop || 0), cs = !nuevo && (el.firstChild || {}).scrollTop || 0;
  const H = historial(c).filter(y => !PHIS || y.nota), rap = [['', 'Sin aviso'], [masDias(hoyISO(), 1), 'Mañana'], [masDias(hoyISO(), 3), '3 días'], [masDias(hoyISO(), 7), '1 semana']]; let dia = '';
  el.innerHTML = `<div class="pcj" role="dialog" aria-label="Orden"><div class="pma"><div class="pca"><div><b>${v ? 'Orden ' + esc(c.venta.orden) : 'Cotización ' + n}</b><small>${esc(nomSis(c))}${autoTxt(c) ? ' · ' + esc(autoTxt(c)) : ''}</small></div><button class="pcx" aria-label="Cerrar" onclick="cierraPan()">✕</button></div>
   <div class="pes">${estSel(x)}${v ? `<span class="chip ${x.pg ? 'cV' : 'cX'}">${x.pg ? 'Pagado' : 'Por cobrar'}</span>` : ''}${x.pl ? `<span class="ppz${x.tarde ? ' tarde' : ''}">Plazo: ${plTxt(x).toLowerCase()}</span>` : ''}${waPanel(c)}</div>
   <div class="ptb" role="tablist">${Object.entries(PTABS).map(([k, t]) => `<button role="tab" aria-selected="${PTAB === k}" class="${PTAB === k ? 'on' : ''}" onclick="PTAB='${k}';pintaPan()">${t}</button>`).join('')}</div>
   <div class="pcu">${PCUERPO[PTAB](c, v, T)}</div>
   <div class="ppi"><span>Total<b>${T.total ? (!v && !T.unico ? '<i>desde</i> ' : '') + fmt(T.total) : '$0'}</b></span>${v ? (g => g ? pBt(g[0], g[1], 'btn red') : '')(sigPaso(c)) : pBt('Pasar a venta', `abrirNum(${n});abrirVenta()`, 'btn red')}</div></div>
  <div class="phi"><div class="ovs"><button class="${PHIS ? '' : 'on'}" onclick="PHIS='';pintaPan()">Historial</button><button class="${PHIS ? 'on' : ''}" onclick="PHIS='n';pintaPan()">Notas${notasDe(c).length ? ' ' + notasDe(c).length : ''}</button></div>
   <div class="phl">${H.map(y => { const d = y.f !== dia ? `<p class="phd">${new Date(y.f + 'T12:00:00').toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}</p>` : ''; dia = y.f;
     return d + `<div class="phe h-${y.k}${y.nota && y.nota.ok ? ' ok' : ''}"><i>${PICO[y.k] || ''}</i><div><b>${esc(y.t)}</b>${y.de != null ? `<span>${fmt(y.de)} → ${fmt(y.a)}</span>` : ''}${y.nota ? notaHTML(n, y.nota) : ''}</div><small>${y.h}</small></div>` }).join('') || '<p class="hint">Sin notas todavía</p>'}</div>
   <div class="pno"><textarea id="fnT" data-n="${n}" maxlength="${NOTA_MAX}" placeholder="Escribe una nota, solo para ti">${esc(txt)}</textarea>
    <p class="fcr"><span>Recordármelo</span>${rap.map(([k, t]) => `<button class="${NREC === k ? 'on' : ''}" onclick="NREC='${k}';pintaPan()">${t}</button>`).join('')}<input type="date" aria-label="Otra fecha" min="${hoyISO()}" value="${NREC}" onchange="NREC=this.value;pintaPan()"></p>
    <button class="btn red" onclick="guardaNota(${n})">Guardar nota</button></div></div></div>`;
  ['.pcu', '.phl'].forEach((s, i) => { el.querySelector(s).scrollTop = sc[i] }); el.firstChild.scrollTop = cs;
  if (foco) { const t = $('fnT'); t.focus(); t.setSelectionRange(...foco) }
}
function guardaNota(n) { const t = $('fnT').value, r = NREC; if (limpio(t)) { $('fnT').value = ''; NREC = '' } notaPon(n, t, r) }
{ const _v = PINTA.vista; PINTA.vista = async () => { const n = Q && Q.num, r = _v(); fichaBtn(n); return r } }
{ const _c = PINTA.comprobante; PINTA.comprobante = async () => { const n = Q && Q.num, r = _c(); fichaBtn(n); return r } }
function fichaBtn(n) { const s = document.querySelector('#view .side'); if (s && n) s.insertAdjacentHTML('afterbegin', `<button class="btn sl fcb" onclick="verFicha(${n})">Historial y notas${notasDe(DB.r['cot/' + n]).length ? ` (${notasDe(DB.r['cot/' + n]).length})` : ''}</button>`) }
{ const _d = detalleVenta; detalleVenta = function (c, ...r) { return _d(c, ...r).replace('<p class="lab">Venta</p><div class="acts">', x => x + `<button onclick="verFicha(${c.num})">Historial y notas</button>`) } }
// Un cambio hecho desde Órdenes o desde el panel se ve al momento.
function repintaSis() { if (VISTA === 'tablero') { const y = scrollY; PINTA.tablero(); scrollTo(0, y) } if ($('pan')) pintaPan() }

// ---------- Recordatorios en Inicio ----------
{ const _p = pendientes; pendientes = function () {
  const L = COTS().flatMap(c => recPend(c).filter(x => x.r <= hoyISO()).map(x => ({ c, x }))).sort((a, b) => a.x.r < b.x.r ? -1 : 1), bt = (t, fn, k = '') => `<button class="${k}" onclick="${fn}">${t}</button>`;
  return [...L.length ? [{ c: 'r', t: 'Recordatorios', ver: "ir('tablero')", x: '', L: L.map(({ c, x }) => ({ t: nomSis(c), s: x.t + (x.r < hoyISO() ? ' · era para el ' + dmy(x.r).slice(0, 5) : ''), b: bt('Listo', `notaLista(${c.num},'${esc(x.id)}')`, 'pgo') + bt('Mañana', `notaManana(${c.num},'${esc(x.id)}')`) + bt('Ver orden', `verFicha(${c.num})`) })) }] : [], ..._p()] } }

// ---------- Buscar en todo ----------
let GSEL = 0, GRES = [];
function buscaTodo(txt) {
  const b = norm(txt.trim()); if (b.length < 2) return [];
  const W = b.split(/\s+/), d = b.replace(/[\s.+-]/g, ''), dig = /^\d{4,}$/.test(d), va = (...x) => { const t = norm(x.join(' ')); return W.every(w => t.includes(w)) || (d.length >= 4 && t.replace(/[\s.+-]/g, '').includes(d) && (dig || /\d/.test(d))) };
  const G = [], g = (t, L, tope = 5) => { if (L.length) G.push({ t, L: L.slice(0, tope), mas: L.length - tope }) };
  const C = COTS();
  g('Clientes', clientes().filter(x => buscaCli(x, b) && va(x.nombre, x.tel, x.correo, ...x.pats, ...x.autos.map(a => a.txt))).map(x => ({ t: nomLindo(nomCli(x)), s: [telLindo(x), x.autos[0] && x.autos[0].txt].filter(Boolean).join(' · '), d: x.ventas.length ? fmt(x.total) : 'Sin compras', f: () => verCli(x.id) })));
  g('Ventas', C.filter(esVenta).filter(c => va('orden', c.venta.orden, c.num, nomSis(c), telCot(c), autoTxt(c), c.vehiculo.patente, segDe(c.venta), ...lineasVenta(c).flatMap(l => [l.codigo, l.sku]), ...notasDe(c).map(x => x.t))).map(c => ({ t: `Orden ${c.venta.orden} · ${nomSis(c)}`, s: [autoTxt(c), PASOS[pasoDe(c)]].filter(Boolean).join(' · '), d: fmt(totVenta(c).total), f: () => verFicha(c.num) })));
  g('Cotizaciones', C.filter(c => !esVenta(c)).filter(c => va(c.num, c.cliente, telCot(c), autoTxt(c), c.vehiculo.patente, ...c.grupos.flatMap(x => x.opciones.flatMap(o => [o.codigo, o.sku])), ...notasDe(c).map(x => x.t))).map(c => ({ t: `N° ${c.num}${c.cliente ? ' · ' + nomSis(c) : ''}`, s: [autoTxt(c), estadoDe(c)].filter(Boolean).join(' · '), d: dmy(c.fecha).slice(0, 5), f: () => verFicha(c.num) })));
  g('Pedidos web', PWV().filter(p => va(p.id, p.nombre, p.wa, p.vehiculo)).map(p => ({ t: `${p.id} · ${p.nombre || 'Sin nombre'}`, s: [p.vehiculo, p.estado].filter(Boolean).join(' · '), d: fmt(p.total), f: () => ir("web") })));
  const cods = {}; (TW.inventario || []).filter(r => r.codigo && !esLadoOculto(r.codigo) && va(r.codigo, codVer(r.codigo), r.sku, r.marca, r.descripcion)).forEach(r => { const k = String(r.codigo).toUpperCase(), o = cods[k] = cods[k] || { r, n: 0, min: Infinity }; o.n++; if (num(r.precio)) o.min = Math.min(o.min, num(r.precio)) });
  g('Productos', Object.values(cods).map(o => ({ t: codVer(o.r.codigo), s: o.r.descripcion || '', d: isFinite(o.min) ? (o.n > 1 ? 'desde ' : '') + fmt(o.min) : '', f: () => verCat(o.r.codigo) })));
  return G;
}
function abreBuscar() {
  if ($('gbus')) return $('gbI').focus();
  const d = document.createElement('div'); d.id = 'gbus'; d.onclick = e => { if (e.target === d) cierraBuscar() };
  d.innerHTML = `<div class="gbx" role="dialog" aria-label="Buscar en todo"><div class="gbc"><input id="gbI" type="search" autocomplete="off" placeholder="Cliente, patente, teléfono, orden o código"><button onclick="cierraBuscar()">Cerrar</button></div><div id="gbR"></div></div>`;
  document.body.appendChild(d); let r; $('gbI').oninput = () => { clearTimeout(r); r = setTimeout(pintaBus, 120) }; $('gbI').onkeydown = teclaBus; pintaBus(); $('gbI').focus();
}
function cierraBuscar() { const e = $('gbus'); if (e) e.remove() }
function pintaBus() {
  if (!$('gbI')) return; const t = $('gbI').value, G = buscaTodo(t); GSEL = 0; GRES = G.flatMap(g => g.L); let i = 0;
  $('gbR').innerHTML = G.length ? G.map(g => `<p class="lab">${g.t}</p>${g.L.map(x => `<a class="gbl" data-i="${i}" onclick="abreRes(${i++})"><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span><em>${x.d}</em></a>`).join('')}${g.mas > 0 ? `<p class="gbm">y ${g.mas} más: escribe algo más para acotar</p>` : ''}`).join('') : `<p class="empty">${t.trim().length < 2 ? 'Busca en clientes, cotizaciones, ventas, pedidos web y productos a la vez' : 'No hay coincidencias'}</p>`;
  marcaBus();
}
function marcaBus() { document.querySelectorAll('.gbl').forEach((e, i) => { e.classList.toggle('on', i === GSEL); if (i === GSEL && GSEL) e.scrollIntoView({ block: 'nearest' }) }) }
function abreRes(i) { const x = GRES[i]; if (!x) return; cierraBuscar(); x.f() }
function teclaBus(e) {
  if (e.key === 'Escape') return cierraBuscar();
  if (e.key === 'Enter') { e.preventDefault(); pintaSiFalta(); return abreRes(GSEL) }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); GSEL = Math.max(0, Math.min(GRES.length - 1, GSEL + (e.key === 'ArrowDown' ? 1 : -1))); marcaBus() }
}
// Enter apretado antes de que alcance a dibujar: busca lo que está escrito ahora.
function pintaSiFalta() { const s = GSEL; pintaBus(); GSEL = Math.min(s, Math.max(0, GRES.length - 1)) }
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k' && !SOLO && !$('pinbox')) { e.preventDefault(); abreBuscar() } });

// ---------- Menú ----------
IC.tab = '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="9.5" y="4" width="5" height="11" rx="1.5"/><rect x="16" y="4" width="5" height="7" rx="1.5"/>';
IC.bus = '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>';
MENU.splice(1, 0, ['tablero', 'tab', 'Órdenes']);
{ const _m = menus; menus = function () { _m(); if ($('pan')) setTimeout(() => pintaPan());
  const l = document.querySelector('#menu img'); if (l) l.insertAdjacentHTML('afterend', `<button class="mbus" onclick="abreBuscar()">${svg('bus', 18)}<span>Buscar</span><kbd>${/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl '}K</kbd></button>`);
  const t = document.querySelector('.top .tref'); if (t && !$('tbus')) t.insertAdjacentHTML('beforebegin', `<button id="tbus" class="sincat" aria-label="Buscar en todo" onclick="abreBuscar()">${svg('bus', 22)}</button>`) } }
{ const _i = PINTA.inicio; PINTA.inicio = () => { _i(); const a = document.querySelector('#view .atj'); if (a) { a.insertAdjacentHTML('beforebegin', `<button class="ibus" onclick="abreBuscar()">${svg('bus', 20)}Buscar cliente, patente, orden o código</button>`); a.insertAdjacentHTML('afterbegin', `<button class="anc" onclick="ir('tablero')">${svg('tab', 22)}<span>Órdenes</span></button>`) } } }
menus(); if (VISTA === 'inicio') PINTA.inicio();
