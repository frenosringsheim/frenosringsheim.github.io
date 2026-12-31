'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Sistema (archivo agregado)
// - Etapas y tablero: todo lo que está en marcha, desde el pedido web hasta el cobro. No guarda nada propio. La pantalla Órdenes está en ordenes.js.
// - Ficha: una página por cotización o venta, con su historial, notas y recordatorios. Solo para Charlie: no salen en la imagen, el PDF ni el WhatsApp.
//   Se guardan en cot.notas = [{id, f, h, t, r, ok}]. r: fecha para recordar; ok: fecha en que quedó lista.
// - Buscar: una sola caja para clientes, cotizaciones, ventas, pedidos web y productos (Cmd/Ctrl + K en el computador).
// =====================================================================
const TAB_VER = 6;      // tarjetas a la vista por etapa
const NOTA_MAX = 500;   // la cotización entera va en una celda de la planilla: las notas no pueden crecer sin límite
let TABAB = {}, TCOL = '', FN = null, NREC = '';

// ---------- Notas y recordatorios ----------
const notasDe = c => c && c.notas || [];
const recPend = c => notasDe(c).filter(x => x.r && !x.ok).sort((a, b) => a.r < b.r ? -1 : 1);
const recTxt = r => { const d = Math.round((new Date(r) - new Date(hoyISO())) / 864e5); return d === 0 ? 'hoy' : d === 1 ? 'mañana' : d < 0 ? 'atrasado, era el ' + dmy(r).slice(0, 5) : 'el ' + dmy(r).slice(0, 5) };
function notaPon(n, t, r) {
  t = limpio(t).slice(0, NOTA_MAX); if (!t) return toast('Escribe la nota');
  const c = buscar(n), d = new Date(), x = { id: Date.now().toString(36), f: hoyISO(), h: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), t };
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
    ['cot', 'Cotizadas', C.filter(c => estadoDe(c) === 'Abierta').map(c => { const T = totales(c), d = diasA(c.fecha); return { n: c.num, t: nomSis(c), a: autoTxt(c), s: 'N° ' + c.num + (venceYa(c) ? c.valida === hoyISO() ? ' · vence hoy' : ' · vence mañana' : c.seguidoF ? ' · le recordaste ' + haceDias(diasA(c.seguidoF)) : ''), m: T.hay ? T.total : 0, desde: T.hay && !T.unico, k: '', d, pl: [c.valida, masDias(String(c.seguidoF || c.fecha).slice(0, 10), DIAS_SEG)].filter(Boolean).sort()[0], tarde: porSeguir(c), b: c.telefono ? bt('Recordar', `recordar(${c.num})`, 'cwwa') : bt('Abrir', `abrir(${c.num})`), c } }).sort((a, b) => b.tarde - a.tarde || a.d - b.d)],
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
  ${x.a ? `<p>${esc(x.a)}</p>` : ''}<small>${esc(x.s)}</small>${r ? `<small class="tbr${r.r <= hoyISO() ? ' ya' : ''}">⏰ ${esc(r.t)} · ${recTxt(r.r)}</small>` : nn ? `<small class="tbr">📝 ${nn} nota${nn > 1 ? 's' : ''}</small>` : ''}
  <div class="tb2"><b>${x.m ? (x.desde ? 'desde ' : '') + fmt(x.m) : ''}</b>${x.k}</div>${x.b ? `<div class="acts">${x.b}</div>` : ''}</div>`;
}
// E: las etapas que se muestran, ya filtradas (ordenes.js).
function tableroHTML(E) {
  if (!E.some(e => e.k === TCOL)) TCOL = (E.find(e => e.L.length) || E[0]).k;
  return `<div class="tbp">${E.map(e => `<button class="t-${e.k}${e.k === TCOL ? ' on' : ''}" onclick="TCOL='${e.k}';PINTA.tablero()"><b>${e.L.length}</b>${e.t}</button>`).join('')}</div>
  <div class="tbg">${E.map(e => { const L = TABAB[e.k] ? e.L : e.L.slice(0, TAB_VER), q = e.L.length - L.length;
    return `<section class="tbc t-${e.k}${e.k === TCOL ? ' on' : ''}"><div class="tbh"><b>${e.t}</b><i>${e.L.length}</i><small>${e.total ? (e.desde ? 'desde ' : '') + fmt(e.total) : ''}</small></div>${L.map(tarjTab).join('') || '<p class="tbv">Nada aquí</p>'}${q > 0 || TABAB[e.k] ? `<button class="pdm" onclick="TABAB['${e.k}']=${!TABAB[e.k]};PINTA.tablero()">${q > 0 ? `Ver ${q} más` : 'Ver menos'}</button>` : ''}</section>` }).join('')}</div>`;
}

// ---------- Ficha con historial ----------
function verFicha(n) { NREC = ''; FN = n; if (VISTA === 'ficha') PINTA.ficha(); else ir('ficha') }
// Sale de las fechas que la app ya guarda; las notas se mezclan en su día.
function historial(c) {
  const V = c.venta, H = [], p = (f, t, o) => { if (f) H.push(Object.assign({ f: String(f).slice(0, 10), h: '', i: H.length, t }, o)) };
  p(c.fecha, 'Cotización N° ' + c.num + (c.pedidoWeb ? ', desde el pedido web ' + c.pedidoWeb : c.carroWeb ? ', desde un carro de la tienda' : ''));
  p(c.seguidoF, 'Le recordaste la cotización');
  if (esVenta(c)) {
    const A = V.avanceF || {};
    p(V.fecha, 'Pasó a venta, orden ' + V.orden);
    if (pagado(c)) p(pagoFe(c), 'Pagado' + (V.pago && V.pago !== 'Pendiente' ? ' · ' + V.pago : '')); else p(V.cobroF, 'Le cobraste');
    p(V.compEnv, 'Comprobante enviado'); p(A.comprada, 'Comprada al proveedor');
    p(A.enviada, 'Enviada' + (llevaNum(c) && segDe(V) ? ' · N° ' + segDe(V) : '')); p(A.entregada, 'Entregada');
    casosDe(c).forEach(k => { p(k.fecha, 'Garantía: ' + k.motivo); p(k.cierre, 'Garantía resuelta') });
  }
  notasDe(c).forEach(x => p(x.f, x.t, { h: x.h || '', nota: x }));
  return H.sort((a, b) => a.f < b.f ? 1 : a.f > b.f ? -1 : (a.h && b.h ? (a.h < b.h ? 1 : -1) : b.i - a.i));
}
function notaHTML(n, x) {
  const b = (t, fn, k = '') => `<a class="${k}" onclick="${fn}(${n},'${esc(x.id)}')">${t}</a>`;
  return `${x.r ? `<small class="tbr${!x.ok && x.r <= hoyISO() ? ' ya' : ''}">${x.ok ? '✓ Listo el ' + dmy(x.ok).slice(0, 5) : '⏰ Recordar ' + recTxt(x.r)}</small>` : ''}<span class="fna">${x.r ? b(x.ok ? 'Volver a pendiente' : 'Marcar listo', 'notaLista') : ''}${b('Borrar', 'notaBorra')}</span>`;
}
PINTA.ficha = () => {
  const c = FN && DB.r['cot/' + FN];
  if (!c || c.borrado) { titulo('FICHA', ''); $('view').innerHTML = '<div class="bd"><p class="empty">No encontré esta cotización</p></div>'; return }
  const n = c.num, v = esVenta(c), V = c.venta, tel = telCot(c), T = v ? totVenta(c) : totales(c), e = estadoDe(c), g = v && sigPaso(c), escrito = $('fnT') && $('fnT').dataset.n == n ? $('fnT').value : '';
  const b = (t, fn, k = '') => `<button class="${k}" onclick="${fn}">${t}</button>`, dato = (t, x) => x ? `<p class="cdat"><small>${t}</small>${x}</p>` : '';
  titulo(nomSis(c).toUpperCase(), v ? `Orden ${V.orden} · Cotización N° ${n}` : 'Cotización N° ' + n);
  const prods = v ? T.L.map(l => `<div class="vdp"><div>${esc(tituloCorto(l.titulo))} · ${esc(l.nombre)}<br><b>${esc(codVer(l.codigo) || 'Sin código')}</b></div><span>${fmt(l.precio)}</span></div>`).join('')
    : c.grupos.map(x => { const P = x.opciones.filter(o => o.precio); return `<div class="vdp"><div>${esc(tituloCorto(x.titulo))}<br><b>${P.length} ${P.length === 1 ? 'opción' : 'opciones'}</b></div><span>${P.length ? (P.length > 1 ? 'desde ' : '') + fmt(Math.min(...P.map(o => conDto(o.precio, dtoQ(c, x))))) : ''}</span></div>` }).join('');
  const H = historial(c), rap = [['', 'Sin aviso'], [masDias(hoyISO(), 1), 'Mañana'], [masDias(hoyISO(), 3), 'En 3 días'], [masDias(hoyISO(), 7), 'En 1 semana']];
  $('view').innerHTML = `<div class="bd vancha fch"><div class="fc1"><div class="card fcd"><div class="fce">${v ? `<span class="chip ${pagado(c) ? 'cV' : 'cX'}">${pagado(c) ? 'Pagado' : 'Por cobrar'}</span><span class="chip cP">${PASOS[pasoDe(c)]}</span>` : `<span class="chip ${CHIP[e]}">${e}</span>`}<b>${T.total ? (!v && !T.unico ? 'desde ' : '') + fmt(T.total) : ''}</b></div>
    <div class="vwd">${dato('Auto', esc([autoTxt(c), limpio(c.vehiculo.patente)].filter(Boolean).join(' · ')))}${dato('Teléfono', esc(tel))}${v ? dato('Entrega', esc(entTxt(c))) : dato('Vence', c.valida ? dmy(c.valida) : '')}${v ? dato('Seguimiento', esc(llevaNum(c) ? segDe(V) : '')) : ''}</div>
    <div class="fcp">${prods}</div>
    <div class="acts">${g ? b(g[0], g[1], 'pgo') : ''}${!v && e !== 'Perdida' ? b('Pasar a venta', `abrirNum(${n});abrirVenta()`, 'pgo') : ''}${tel ? b('WhatsApp', `escribir(${n})`, 'cwwa') : ''}${v ? b('Comprobante', `abrirNum(${n});ir('comprobante')`) + b('Editar venta', `abrirNum(${n});ir('venta')`) : ''}${b('Ver cotización', `abrir(${n})`)}</div></div></div>
  <div class="fc2"><div class="card fcn"><p class="lab">Anotar algo · solo para ti</p><textarea id="fnT" data-n="${n}" class="ta" maxlength="${NOTA_MAX}" placeholder="Ej: quedó de confirmar el viernes, prefiere las cerámicas">${esc(escrito)}</textarea>
    <p class="fcr"><span>Recordármelo</span>${rap.map(([k, t]) => `<button class="${NREC === k ? 'on' : ''}" onclick="NREC='${k}';PINTA.ficha()">${t}</button>`).join('')}<input type="date" aria-label="Otra fecha" min="${hoyISO()}" value="${NREC}" onchange="NREC=this.value;PINTA.ficha()"></p>
    <button class="btn red" onclick="const t=$('fnT').value,r=NREC;if(limpio(t)){$('fnT').value='';NREC=''}notaPon(${n},t,r)">GUARDAR</button></div>
  <div class="card fch2"><p class="lab">Historial</p>${H.map(x => `<div class="fhl${x.nota ? ' nt' : ''}${x.nota && x.nota.ok ? ' ok' : ''}"><small>${dmy(x.f).slice(0, 5)}${x.h ? '<br>' + x.h : ''}</small><div>${esc(x.t)}${x.nota ? notaHTML(n, x.nota) : ''}</div></div>`).join('')}</div></div></div>`;
};
TAB.tablero = TAB.ficha = 'tablero';
{ const _v = PINTA.vista; PINTA.vista = async () => { const n = Q && Q.num, r = _v(); fichaBtn(n); return r } }
{ const _c = PINTA.comprobante; PINTA.comprobante = async () => { const n = Q && Q.num, r = _c(); fichaBtn(n); return r } }
function fichaBtn(n) { const s = document.querySelector('#view .side'); if (s && n) s.insertAdjacentHTML('afterbegin', `<button class="btn sl fcb" onclick="verFicha(${n})">Historial y notas${notasDe(DB.r['cot/' + n]).length ? ` (${notasDe(DB.r['cot/' + n]).length})` : ''}</button>`) }
{ const _d = detalleVenta; detalleVenta = function (c, ...r) { return _d(c, ...r).replace('<p class="lab">Venta</p><div class="acts">', x => x + `<button onclick="verFicha(${c.num})">Historial y notas</button>`) } }
// Un cambio hecho desde el Tablero o la Ficha se ve al momento.
const repintaSis = () => { if (VISTA !== 'tablero' && VISTA !== 'ficha') return; const y = scrollY; PINTA[VISTA](); scrollTo(0, y) };
{ const _g = guardar; guardar = function (k, v) { _g(k, v); setTimeout(repintaSis) } }

// ---------- Recordatorios en Inicio ----------
{ const _p = pendientes; pendientes = function () {
  const L = COTS().flatMap(c => recPend(c).filter(x => x.r <= hoyISO()).map(x => ({ c, x }))).sort((a, b) => a.x.r < b.x.r ? -1 : 1), bt = (t, fn, k = '') => `<button class="${k}" onclick="${fn}">${t}</button>`;
  return [...L.length ? [{ c: 'r', t: 'Recordatorios', ver: "ir('tablero')", x: '', L: L.map(({ c, x }) => ({ t: nomSis(c), s: x.t + (x.r < hoyISO() ? ' · era para el ' + dmy(x.r).slice(0, 5) : ''), b: bt('Listo', `notaLista(${c.num},'${esc(x.id)}')`, 'pgo') + bt('Mañana', `notaManana(${c.num},'${esc(x.id)}')`) + bt('Ver ficha', `verFicha(${c.num})`) })) }] : [], ..._p()] } }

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
{ const _m = menus; menus = function () { _m();
  const l = document.querySelector('#menu img'); if (l) l.insertAdjacentHTML('afterend', `<button class="mbus" onclick="abreBuscar()">${svg('bus', 18)}<span>Buscar</span><kbd>${/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl '}K</kbd></button>`);
  const t = document.querySelector('.top .tref'); if (t && !$('tbus')) t.insertAdjacentHTML('beforebegin', `<button id="tbus" class="sincat" aria-label="Buscar en todo" onclick="abreBuscar()">${svg('bus', 22)}</button>`) } }
{ const _i = PINTA.inicio; PINTA.inicio = () => { _i(); const a = document.querySelector('#view .atj'); if (a) { a.insertAdjacentHTML('beforebegin', `<button class="ibus" onclick="abreBuscar()">${svg('bus', 20)}Buscar cliente, patente, orden o código</button>`); a.insertAdjacentHTML('afterbegin', `<button class="anc" onclick="ir('tablero')">${svg('tab', 22)}<span>Órdenes</span></button>`) } } }
menus(); if (VISTA === 'inicio') PINTA.inicio();
