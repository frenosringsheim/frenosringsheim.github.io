'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Órdenes (archivo agregado)
// - Una pantalla con todo: pedidos web, cotizaciones y ventas. Se ve en tabla, tablero o calendario, con los mismos filtros.
// - El estado se cambia desde la fila y pasa por los mismos pasos de siempre (N° de Blue, confirmar la entrega, pasar a venta).
// - Plazo: día en que toca el paso siguiente, con las mismas reglas de Inicio. No guarda nada; la vista elegida queda en este equipo.
// =====================================================================
const OPAG = 25, OVISTAS = { tabla: 'Tabla', tablero: 'Tablero', cal: 'Calendario' };
const OEST = { web: 'Pedido web', cot: 'Cotizada', comprar: 'Por comprar', comprada: 'Comprada', enviada: 'Enviada', cobrar: 'Entregada', fin: 'Entregada', vencida: 'Vencida', perdida: 'Perdida' };
const OFILT = {
  fecha: ['Creado', [['', 'Todo el tiempo'], ['hoy', 'Hoy'], ['7', 'Últimos 7 días'], ['mes', 'Este mes'], ['ant', 'Mes pasado']]],
  est: ['Estado', [['', 'En marcha'], ['web', 'Pedidos web'], ['cot', 'Cotizadas'], ['comprar', 'Por comprar'], ['comprada', 'Compradas'], ['enviada', 'Enviadas'], ['fin', 'Entregadas'], ['no', 'Vencidas y perdidas'], ['todo', 'Todas']]],
  pago: ['Pago', [['', 'Todo'], ['si', 'Pagado'], ['no', 'Por cobrar']]],
  env: ['Envío', [['', 'Todo'], ...Object.entries(NOM_ENV)]],
  ori: ['Origen', [['', 'Todo'], ['web', 'Tienda web'], ['wsp', 'WhatsApp y otros']]],
  marca: ['Marca', null]
};
let OV = OVISTAS[LS.get('rs-ordv', '')] ? LS.get('rs-ordv', '') : 'tabla', OF = {}, OB = '', OT = false, OP = 0, OO = ['pl', 1], OAB = false, OMES = '';

function filasOrd() {
  const E = etapas(), F = [], ya = new Set();
  const mas = (k, x) => { const c = x.c, p = x.p, v = c && esVenta(c); if (c) ya.add(c.num);
    F.push(Object.assign(x, { e: k, id: p ? p.id : v ? c.venta.orden : c.num, tip: p ? '' : v ? 'Cotización ' + c.num : 'Cotización', f: String(p ? p.fecha : v ? c.venta.fecha : c.fecha).slice(0, 10), v, pg: p ? !!pagoPed(p) : v && pagado(c), tel: p ? waBonito(p.wa) : telCot(c), pat: c ? limpio(c.vehiculo.patente) : '',
      marca: norm(c ? c.vehiculo.marca : String(p.vehiculo || '').split(' ')[0]).trim(), env: c ? (v && !conEnvio(c) ? '' : (c.despacho || {}).tipo || '') : Object.keys(NOM_ENV).find(t => String(p.comuna).includes('· ' + t)) || '', web: !!(p || c.pedidoWeb || c.carroWeb || c.origen === 'web'),
      pr: c ? (v ? lineasVenta(c) : c.grupos).map(g => tituloCorto(g.titulo) + (v ? ' ' + (codVer(g.codigo) || g.sku || '') : '')).join(', ') : (p.items || []).map(i => i.nombre || i.codigo || '').filter(Boolean).join(', ') })) };
  E.forEach(e => e.L.forEach(x => mas(e.k, x)));
  COTS().filter(c => !ya.has(c.num)).forEach(c => { const v = esVenta(c), T = v ? totVenta(c) : totales(c), s = estadoDe(c);
    mas(v ? 'fin' : s === 'Perdida' ? 'perdida' : 'vencida', { n: c.num, c, t: nomSis(c), a: autoTxt(c), m: T.total || 0, desde: !v && T.hay && !T.unico, pl: '', tarde: false }) });
  return { E, F };
}
const activa = x => !['fin', 'vencida', 'perdida'].includes(x.e);
function pasaOrd(x) {
  const h = hoyISO(), m = h.slice(0, 7), e = OF.est || '';
  if (OF.fecha && !(OF.fecha === 'hoy' ? x.f === h : OF.fecha === '7' ? x.f > masDias(h, -7) : x.f.slice(0, 7) === (OF.fecha === 'mes' ? m : mesMas(m, -1)))) return false;
  if (OF.pago && !(x.v || x.p) || OF.pago === 'si' && !x.pg || OF.pago === 'no' && (x.pg || !x.v)) return false;
  if (OF.env && x.env !== OF.env || OF.ori && x.web !== (OF.ori === 'web') || OF.marca && x.marca !== OF.marca || OT && !x.tarde) return false;
  // Al buscar sin elegir un estado, se busca también en lo terminado.
  const b = norm(OB.trim()); if (b) { const t = norm([x.id, x.n, x.t, x.tel, x.a, x.pat, x.pr, x.c && x.v ? segDe(x.c.venta) : ''].join(' ')), d = b.replace(/[\s.+-]/g, ''); if (!b.split(/\s+/).every(w => t.includes(w)) && !(/^\d{4,}$/.test(d) && t.replace(/[\s.+-]/g, '').includes(d))) return false }
  return e === 'todo' ? true : e === 'no' ? ['vencida', 'perdida'].includes(x.e) : e === 'fin' ? ['fin', 'cobrar'].includes(x.e) : e ? x.e === e : b ? true : activa(x);
}
const plTxt = x => { if (!x.pl) return ''; const d = Math.round((new Date(x.pl) - new Date(hoyISO())) / 864e5); return d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : d < 0 ? '−' + -d + (d === -1 ? ' día' : ' días') : 'En ' + d + ' días' };

// ---------- Cambiar el estado desde la fila ----------
function estSel(x) {
  const c = x.c, op = (v, t, s) => `<option value="${v}"${s ? ' selected' : ''}>${t}</option>`;
  const o = x.p ? op('', 'Pedido web', 1) + op('acot', 'Pasar a cotización') : x.v ? pasosDe(c).map(k => op(k, PASOS[k], k === pasoDe(c))).join('')
    : op('', OEST[x.e], 1) + op('venta', 'Pasar a venta') + (x.e === 'perdida' ? op('Abierta', 'Volver a abrir') : op('Perdida', 'Perdida'));
  return `<select class="oes t-${x.e}" aria-label="Estado de ${esc(x.t)}" onclick="event.stopPropagation()" onchange="ponEst(${x.p ? `'${esc(x.p.id)}'` : x.n},this.value)">${o}</select>`;
}
function ponEst(n, v) {
  if (v === 'acot') return pwACot(n);
  if (v === 'venta') { abrirNum(n); return abrirVenta() }
  if (v === 'Perdida' || v === 'Abierta') return marcar(n, v);
  if (v === 'enviada') pideEnvio(n); else if (v) ponPaso(n, v);
  setTimeout(repintaSis); // si se cancela o falta confirmar, el estado vuelve a mostrar el verdadero
}

// ---------- Pantalla ----------
function ponF(k, v) { OF[k] = v; OP = 0; PINTA.tablero() }
function limpiaF() { OF = {}; OT = false; OB = ''; OP = 0; PINTA.tablero() }
function ponOV(v) { OV = v; LS.set('rs-ordv', v); PINTA.tablero() }
function ordenaPor(k) { OO = OO[0] === k ? [k, -OO[1]] : [k, 1]; OP = 0; PINTA.tablero() }
PINTA.tablero = () => {
  const { E, F } = filasOrd(), act = F.filter(activa), tarde = act.filter(x => x.tarde).length, deben = F.filter(x => x.v && !x.pg), nf = Object.values(OF).filter(Boolean).length;
  const marcas = [...new Set(F.map(x => x.marca).filter(Boolean))].sort();
  titulo('ÓRDENES', act.length + ' en marcha');
  $('view').innerHTML = `<div class="bd tbd ord"><div class="oc1"><div class="ovs" role="group" aria-label="Vista">${Object.entries(OVISTAS).map(([k, t]) => `<button class="${OV === k ? 'on' : ''}" aria-pressed="${OV === k}" onclick="ponOV('${k}')">${svg('v' + k, 18)}${t}</button>`).join('')}</div>
   <button class="okp${OT ? ' on' : ''}" onclick="OT=!OT;OP=0;PINTA.tablero()"><small>Esperan algo de ti</small><b>${tarde} ${tarde === 1 ? 'orden' : 'órdenes'}</b></button><button class="okp${OF.pago === 'no' ? ' on' : ''}" onclick="ponF('pago',OF.pago==='no'?'':'no')"><small>Por cobrar</small><b>${fmt(deben.reduce((s, x) => s + x.m, 0))}</b></button></div>
  <div class="oc2"><button class="onv" onclick="ir('cotizar')">+ Cotización</button><button class="ofb${OAB ? ' on' : ''}" aria-expanded="${OAB}" onclick="OAB=!OAB;PINTA.tablero()">${svg('filt', 17)}Filtro${nf ? ` <i>${nf}</i>` : ''}</button><input class="search" type="search" placeholder="Nombre, patente, teléfono, orden o código" value="${esc(OB)}" oninput="OB=this.value;OP=0;pintaOrdenes()">${nf || OT ? '<button class="olm" onclick="limpiaF()">Quitar filtros</button>' : ''}</div>
  ${OAB ? `<div class="ofs">${Object.entries(OFILT).map(([k, [t, L]]) => `<label class="${OF[k] ? 'on' : ''}">${t}<select onchange="ponF('${k}',this.value)">${(L || [['', 'Todo'], ...marcas.map(m => [m, m])]).map(([v, n]) => `<option value="${esc(v)}"${(OF[k] || '') === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`).join('')}</div>` : ''}<div id="ordC"></div></div>`;
  pintaOrdenes({ E, F });
};
function pintaOrdenes(D) {
  const el = $('ordC'); if (!el) return; const { E, F } = D || filasOrd(), L = F.filter(pasaOrd);
  if (OV === 'tablero') { const si = new Set(L); el.innerHTML = tableroHTML(E.map(e => sumaEt(Object.assign({}, e, { L: e.L.filter(x => si.has(x)) })))); return }
  el.innerHTML = OV === 'cal' ? calHTML(L) : tablaHTML(L);
}
const OCOL = [['id', 'Orden'], ['pl', 'Plazo'], ['e', 'Estado'], ['f', 'Creado'], ['a', 'Vehículo'], ['pr', 'Productos'], ['t', 'Cliente'], ['m', 'Total']];
function tablaHTML(L) {
  const [k, s] = OO, es = Object.keys(OEST), val = x => k === 'e' ? es.indexOf(x.e) : k === 'pl' ? x.pl || '9' : k === 'id' ? num(String(x.id).replace(/\D/g, '')) : k === 'm' ? x.m : norm(x[k]);
  L.sort((a, b) => { const p = val(a), q = val(b); return (p < q ? -1 : p > q ? 1 : 0) * s || (a.f < b.f ? 1 : -1) });
  const pags = Math.ceil(L.length / OPAG); OP = Math.min(OP, Math.max(0, pags - 1)); const V = L.slice(OP * OPAG, OP * OPAG + OPAG);
  if (!L.length) return '<p class="empty">No hay órdenes con estos filtros</p>';
  return `<div class="card otb"><div class="ofl oth">${OCOL.map(([c, t]) => `<button class="${k === c ? 'on' : ''}" onclick="ordenaPor('${c}')">${t}${k === c ? (s > 0 ? ' ↑' : ' ↓') : ''}</button>`).join('')}</div>${V.map(filaOrd).join('')}</div>
  <div class="opg">${pags > 1 ? `<button ${OP ? '' : 'disabled'} onclick="OP--;pintaOrdenes();scrollTo(0,0)">‹ Anterior</button><span>${OP + 1} de ${pags}</span><button ${OP < pags - 1 ? '' : 'disabled'} onclick="OP++;pintaOrdenes();scrollTo(0,0)">Siguiente ›</button>` : ''}<small>${L.length} en total</small></div>`;
}
function filaOrd(x) {
  const r = x.c && recPend(x.c)[0], nn = x.c ? notasDe(x.c).length : 0;
  return `<div class="ofl${x.tarde ? ' tarde' : ''}" onclick="${x.p ? "ir('web')" : `verFicha(${x.n})`}">
  <div class="o-id"><b>${esc(x.id)}</b><small>${x.tip}</small></div><div class="o-pl">${x.pl ? `<b>${plTxt(x)}</b><small>${dmy(x.pl).slice(0, 5)}</small>` : '<small>—</small>'}</div><div class="o-es">${estSel(x)}</div>
  <div class="o-f">${dmy(x.f)}<small>${x.web ? 'Tienda web' : ''}</small></div><div class="o-a">${esc(x.a || 'Sin auto anotado')}<small>${esc(x.pat)}</small></div>
  <div class="o-pr">${esc(x.pr)}${r ? `<small class="tbr${r.r <= hoyISO() ? ' ya' : ''}">⏰ ${esc(r.t)} · ${recTxt(r.r)}</small>` : nn ? `<small>📝 ${nn} nota${nn > 1 ? 's' : ''}</small>` : ''}</div>
  <div class="o-t"><b>${esc(x.t)}</b><small>${esc(x.tel)}</small>${waFila(x.c)}</div><div class="o-m"><b>${x.m ? (x.desde ? '<i>desde</i> ' : '') + fmt(x.m) : ''}</b>${x.v || x.p ? `<small class="${x.pg ? 'si' : 'no'}">${x.pg ? 'Pagado' : x.p ? 'Sin pagar' : 'Por cobrar'}</small>` : ''}</div></div>`;
}
// Calendario: cada orden en el día de su plazo (lo atrasado, hoy) y los recordatorios en su fecha.
function calHTML(L) {
  OMES = OMES || hoyISO().slice(0, 7); const h = hoyISO(), D = {}, pon = (f, x) => (D[f] = D[f] || []).push(x);
  L.forEach(x => { if (x.pl) pon(x.pl < h ? h : x.pl, { x, k: x.e, t: x.t, s: x.pl < h ? OEST[x.e] + ' · ' + plTxt(x) : OEST[x.e], tarde: x.tarde }); if (x.c) recPend(x.c).forEach(r => pon(r.r < h ? h : r.r, { x, k: 'rec', t: '⏰ ' + x.t, s: r.t })) });
  const ini = new Date(OMES + '-01T12:00:00'), vac = (ini.getDay() + 6) % 7, n = new Date(ini.getFullYear(), ini.getMonth() + 1, 0).getDate(), it = i => `<a class="oci t-${i.k}${i.tarde ? ' tarde' : ''}" onclick="${i.x.p ? "ir('web')" : `verFicha(${i.x.n})`}"><b>${esc(i.t)}</b><small>${esc(i.s)}</small></a>`;
  const dias = Array.from({ length: n }, (_, i) => OMES + '-' + String(i + 1).padStart(2, '0'));
  return `<div class="mesn"><button aria-label="Mes anterior" onclick="OMES=mesMas(OMES,-1);pintaOrdenes()">‹</button><b>${mesTxt(OMES)}</b><button aria-label="Mes siguiente" onclick="OMES=mesMas(OMES,1);pintaOrdenes()">›</button></div>
  <div class="ocl">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => `<p>${d}</p>`).join('')}${'<div class="ocd v"></div>'.repeat(vac)}${dias.map(d => { const I = D[d] || [], ab = TABAB['c' + d], V = ab ? I : I.slice(0, 4);
    return `<div class="ocd${d === h ? ' hoy' : ''}${I.length ? '' : ' nada'}"><u>${Number(d.slice(8))}<span> ${new Date(d + 'T12:00:00').toLocaleDateString('es-CL', { weekday: 'long' })}</span></u>${V.map(it).join('')}${I.length > V.length ? `<button class="pdm" onclick="TABAB['c${d}']=true;pintaOrdenes()">Ver ${I.length - V.length} más</button>` : ''}</div>` }).join('')}</div>${dias.some(d => D[d]) ? '' : '<p class="empty ocn">Nada en este mes</p>'}`;
}
IC.vtabla = '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M10 4v16"/>'; IC.vtablero = IC.tab;
IC.vcal = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'; IC.filt = '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>';
if (VISTA === 'tablero') PINTA.tablero();
