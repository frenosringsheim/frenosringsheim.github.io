'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Clientes (archivo agregado)
// - Junta las cotizaciones y ventas por persona: mismo teléfono, o misma patente si falta el teléfono. No guarda una lista aparte.
// - Ficha con sus autos, los códigos vendidos, sus compras y sus cotizaciones. "Cotizar" parte con sus datos ya puestos.
// - Aviso de cambio: meses desde la última compra de cada pieza en cada auto. Lo ya avisado queda en venta.avisos, por pieza.
// =====================================================================
const MESES_CAMBIO = { pastillas: 18, patines: 30, discos: 36, tambores: 48, liquido: 24 };
const DIAS_PRONTO = 30; // cuántos días antes se empieza a mostrar
let CBUS = '', CFIL = '', CORD = '', CMAX = 50, CLI = null, CLIS = [];

// ---------- Juntar por persona ----------
const limpio = s => String(s ?? '').replace(/\s+/g, ' ').trim();
// Patente sin el dígito verificador: RXGW66-8 es la misma que RXGW66. "Por confirmar" no es una patente.
const patDe = c => { const m = /^([A-Z]{4}\d{2}|[A-Z]{2}\d{4})[\dK]?$/.exec(norm(c.vehiculo && c.vehiculo.patente).replace(/[^A-Z0-9]/g, '')); return m ? m[1] : '' };
const telDe = c => { const t = telWA(telCot(c)); return t.length >= 11 ? t : '' };
const nomDe = c => limpio(c.cliente || (c.venta && c.venta.nombre));
const autoTxt = c => limpio(vehTxt(c.vehiculo));
function clientes() {
  const L = [];
  const mismoNom = (a, n) => !a.nombre || !n || norm(a.nombre) === norm(n);
  for (const c of COTS().reverse()) { // de la más antigua a la más nueva: mandan los datos más recientes
    const tel = telDe(c), pat = patDe(c), nom = nomDe(c); if (!tel && !pat && !nom) continue;
    // Dos teléfonos distintos son dos personas, aunque el auto sea el mismo (pudo cambiar de dueño), salvo que el nombre calce.
    const p = (tel && L.find(x => x.tel === tel))
      || (pat && L.find(x => x.pats.has(pat) && mismoNom(x, nom) && (!tel || !x.tel || (x.nombre && nom))))
      || (nom.includes(' ') && L.find(x => norm(x.nombre) === norm(nom) && (!tel || !x.tel) && (!pat || !x.pats.size) && x.cots.some(y => norm(autoTxt(y)) === norm(autoTxt(c)))));
    const x = p || { id: c.num, nombre: '', tel: '', telTxt: '', correo: '', dir: '', pats: new Set(), cots: [] };
    if (!p) L.push(x);
    if (nom) x.nombre = nom;
    if (tel) { x.tel = tel; x.telTxt = limpio(telCot(c)) }
    if (pat) x.pats.add(pat);
    if (typeof correoPropio === 'function') { x.correo = correoPropio(c) || x.correo; x.deMp = correoMp(c) || x.deMp || '' } // ventaweb.js se carga después. El de Mercado Pago solo se usa si no hay otro
    x.dir = c.despacho && dirTxt(c.despacho) || x.dir;
    x.cots.unshift(c);
  }
  for (const x of L) {
    if (x.correo) x.deMp = ''; else x.correo = x.deMp;
    x.autos = [];
    for (const c of x.cots) {
      const pat = patDe(c), t = autoTxt(c); if (!pat && !t) continue;
      let a = x.autos.find(a => pat && a.pat ? a.pat === pat : norm(a.txt) === norm(t));
      if (!a) x.autos.push(a = { pat, txt: t, cots: [] });
      a.pat = a.pat || pat; a.txt = a.txt || t; a.cots.push(c);
    }
    x.autos.forEach(a => { a.piezas = piezasDe(a) });
    x.ventas = x.cots.filter(esVenta);
    x.otras = x.cots.filter(c => !esVenta(c));
    x.total = x.ventas.reduce((t, c) => t + totVenta(c).total, 0);
    x.ult = x.cots.reduce((m, c) => [m, String(c.fecha || '').slice(0, 10), esVenta(c) ? String(c.venta.fecha || '').slice(0, 10) : ''].sort().pop(), '');
    const toca = a => a.piezas.some(p => p.est === 'toca' || p.est === 'pronto');
    x.autos.sort((a, b) => toca(b) - toca(a)); x.toca = x.autos.filter(toca);
  }
  return L.sort((a, b) => !!b.toca.length - !!a.toca.length || (a.ult < b.ult ? 1 : a.ult > b.ult ? -1 : b.cots[0].num - a.cots[0].num));
}
const masMeses = (iso, n) => { const d = new Date(iso + 'T12:00:00'), dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return d.toISOString().slice(0, 10) };
// Última compra de cada pieza (tipo y posición) de un auto, con la fecha en que le tocaría cambio.
function piezasDe(a) {
  const P = {}, hoy = hoyISO();
  for (const c of a.cots.filter(esVenta)) c.grupos.forEach((g, i) => {
    const s = c.venta.sel[i], o = s == null || s === -1 ? null : g.opciones[s]; if (!o || piezaDevuelta(c, g.titulo, o.nombre)) return;
    const n = norm(g.titulo), T = TIPOS.find(t => t.re.test(n)) || TIPOS.find(t => t.k === g.tipo), tipo = T ? T.k : 'otros';
    const k = tipo === 'otros' ? n : tipo + '|' + (/DELANT/.test(n) ? 'D' : '') + (/TRASER/.test(n) ? 'T' : ''), f = String(c.venta.fecha || c.fecha || '').slice(0, 10);
    if (!f || (P[k] && P[k].f >= f)) return;
    const vence = MESES_CAMBIO[tipo] ? masMeses(f, MESES_CAMBIO[tipo]) : '', av = c.venta.avisos && c.venta.avisos[k] || '';
    P[k] = { k, f, num: c.num, o, vence, av, txt: tipo === 'liquido' ? 'Líquido de frenos' : tituloCorto(g.titulo),
      est: !vence ? '' : av ? 'avisado' : vence <= hoy ? 'toca' : vence <= masDias(hoy, DIAS_PRONTO) ? 'pronto' : 'falta' };
  });
  return Object.values(P).sort((x, y) => x.f < y.f ? 1 : x.f > y.f ? -1 : 0);
}
const nomCli = x => x.nombre || (x.pats.size ? 'Patente ' + [...x.pats][0] : x.telTxt);
const pilaDe = x => { const n = x.nombre.split(' ')[0]; return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() };
const mesAnio = iso => iso ? mesTxt(iso.slice(0, 7)) : '';

// ---------- Pantalla Clientes: una lista, una fila por cliente ----------
const FCLI = [['', 'Todos', () => true], ['toca', 'Les toca cambio', x => x.toca.length], ['compra', 'Compraron', x => x.ventas.length], ['cotiza', 'Solo cotizaron', x => !x.ventas.length]];
const OCLI = { '': 'Más recientes', nombre: 'Nombre (A a Z)', total: 'Más han comprado' };
// Solo para mostrar: "EMILIO CEBRA" y "rodrigo godoy" se ven parejos. Lo guardado no cambia.
const nomLindo = n => n !== n.toUpperCase() && n !== n.toLowerCase() ? n : n.toLowerCase().replace(/(^|[\s.'-])(\p{L})/gu, (m, a, l) => a + l.toUpperCase()).replace(/ (De|Del|La|Las|Los|Y)(?= )/g, m => m.toLowerCase());
const telLindo = x => { const m = /^569(\d{4})(\d{4})$/.exec(x.tel); return m ? `+56 9 ${m[1]} ${m[2]}` : x.telTxt };
PINTA.clientes = () => {
  CLIS = clientes(); CMAX = 50;
  titulo('CLIENTES', CLIS.length + ' en total');
  $('view').innerHTML = `<div class="bd vancha"><div class="clb"><input class="search" placeholder="Buscar nombre, teléfono, patente, auto o código" value="${esc(CBUS)}" oninput="CBUS=this.value;CMAX=50;pintaClientes()"><div class="clf" id="clf"></div></div><div id="cl"></div></div>`;
  pintaClientes();
};
const ordenCli = k => { CORD = k; CMAX = 50; pintaClientes() };
function pintaClientes() {
  const el = $('cl'); if (!el) return;
  const b = norm(CBUS.trim()), L = CLIS.filter(x => !b || buscaCli(x, b)), F = L.filter(FCLI.find(f => f[0] === CFIL)[2]);
  if (!CORD) F.sort((a, b) => a.ult < b.ult ? 1 : a.ult > b.ult ? -1 : 0);
  if (CORD === 'nombre') F.sort((a, b) => !a.nombre - !b.nombre || a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  if (CORD === 'total') F.sort((a, b) => b.total - a.total);
  $('clf').innerHTML = FCLI.map(([k, t, va]) => `<button class="${k ? 'c-' + k : ''}${CFIL === k ? ' on' : ''}" onclick="CFIL='${k}';CMAX=50;pintaClientes()">${t} <b>${L.filter(va).length}</b></button>`).join('');
  const cab = (k, t) => `<a class="${CORD === k ? 'on' : ''}" onclick="ordenCli('${k}')">${t}${CORD === k ? ' ↓' : ''}</a>`;
  el.innerHTML = F.length ? `<label class="clo">Ordenar por <select onchange="ordenCli(this.value)">${Object.entries(OCLI).map(([k, t]) => `<option value="${k}"${CORD === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
  <div class="card cll"><div class="clr clh">${cab('nombre', 'Cliente')}<span>Auto</span><span>Patente</span>${cab('', 'Último movimiento')}${cab('total', 'Ha comprado')}<span></span></div>${F.slice(0, CMAX).map(filaCli).join('')}
  ${F.length > CMAX ? `<button class="pdm" onclick="CMAX+=50;pintaClientes()">Ver más clientes (quedan ${F.length - CMAX})</button>` : ''}</div>` : `<p class="empty">${b ? 'No hay coincidencias' : CFIL === 'toca' ? 'A nadie le toca cambio todavía' : 'No hay clientes aquí'}</p>`;
}
function filaCli(x) {
  const a = x.autos[0], mas = x.autos.length - 1, n = x.ventas.length, tel = telLindo(x);
  const compro = x.ventas.some(c => String(c.venta.fecha || c.fecha || '').slice(0, 10) === x.ult);
  return `<div class="clr${x.toca.length ? ' toca' : ''}" onclick="verCli(${x.id})">
   <div class="cln"><b${x.nombre ? '' : ' class="sn"'}>${x.nombre ? esc(nomLindo(x.nombre)) : 'Sin nombre'}</b><small>${esc(tel || 'Sin teléfono')}</small>${x.toca.length ? '<span class="chip cX">Le toca cambio</span>' : ''}</div>
   <div class="cla"><span>${esc(a && a.txt || 'Sin auto anotado')}</span>${a && a.pat ? `<em> · ${a.pat}</em>` : ''}${mas > 0 ? `<small>y ${mas} auto${mas > 1 ? 's' : ''} más</small>` : ''}</div>
   <div class="clp">${a && a.pat || ''}</div>
   <div class="clu"><span>${dmy(x.ult)}</span><small>${compro ? 'Compró' : 'Cotizó'}</small></div>
   <div class="clt">${n ? `<b>${fmt(x.total)}</b><small>${n} compra${n > 1 ? 's' : ''}</small>` : '<small>Sin compras</small>'}</div>
   <div class="acts" onclick="event.stopPropagation()"><button class="rd" onclick="cotizarA(${x.id})">Cotizar</button>${x.tel ? `<button class="wa" onclick="escribirCli(${x.id})">WhatsApp</button>` : ''}<button class="vf" onclick="verCli(${x.id})">Ver ficha</button></div></div>`;
}
function buscaCli(x, b) {
  const d = b.replace(/[\s.+-]/g, '');
  if (/^\d{4,}$/.test(d) && x.tel.includes(d)) return true;
  if (d.length >= 4 && [...x.pats].some(p => d.startsWith(p) || p.startsWith(d))) return true;
  const t = norm([x.nombre, x.correo, ...x.cots.flatMap(c => [c.num, autoTxt(c), c.vehiculo.patente, ...(esVenta(c) ? [c.venta.orden, ...lineasVenta(c).flatMap(l => [l.codigo, l.sku])] : [])])].join(' '));
  return b.split(/\s+/).every(w => t.includes(w));
}

// ---------- Ficha del cliente ----------
const cliDe = id => CLIS.find(x => x.id === id);
function verCli(id) { CLI = id; ir('cliente') }
PINTA.cliente = () => {
  CLIS = clientes(); const x = cliDe(CLI);
  if (!x) { titulo('CLIENTE', ''); $('view').innerHTML = '<div class="bd"><p class="empty">No encontré a este cliente</p></div>'; return }
  titulo(nomCli(x).toUpperCase(), 'Ficha del cliente');
  const dato = (t, v) => v ? `<p class="cdat"><small>${t}</small>${esc(v)}</p>` : '';
  $('view').innerHTML = `<div class="bd vancha">
  <div class="card cfic"><div class="cdts">${dato('Teléfono', x.telTxt)}${dato(x.deMp ? 'Correo · de Mercado Pago' : 'Correo', x.correo)}${dato('Dirección', x.dir)}${dato('Compró', x.ventas.length ? `${fmt(x.total)} en ${x.ventas.length} compra${x.ventas.length > 1 ? 's' : ''}` : 'Todavía no')}</div>
   ${x.tel ? `<button class="btn gr" onclick="escribirCli(${x.id})">Escribir por WhatsApp</button>` : '<p class="hint" style="text-align:left">Sin teléfono: agrégalo en una de sus cotizaciones para escribirle.</p>'}</div>
  <div class="vdos"><div><p class="lab">Sus autos</p>${x.autos.map((a, i) => autoHTML(x, a, i)).join('') || `<div class="card cauto"><p class="hint">Sin auto anotado</p><button class="btn red" onclick="cotizarA(${x.id})">COTIZAR</button></div>`}</div>
  <div>${x.ventas.length ? `<p class="lab">Compras</p>${x.ventas.map(compraHTML).join('')}` : ''}${x.otras.length ? `<p class="lab">Cotizaciones</p>${x.otras.map(cotCliHTML).join('')}` : ''}</div></div></div>`;
};
const EST_P = { toca: ['Le toca cambio', 'cX'], pronto: ['Le toca pronto', 'cA'] };
function autoHTML(x, a, i) {
  const avisa = x.toca.includes(a);
  return `<div class="card cauto${avisa ? ' toca' : ''}"><div class="cah"><b>${esc(a.txt || 'Auto sin datos')}</b>${a.pat ? `<span>${a.pat}</span>` : ''}</div>
  ${a.piezas.map(p => `<div class="cpz"><div><b>${esc(p.txt)}</b> · ${esc(p.o.nombre)}<small class="cods">${codTxt(p.o) || 'Sin código guardado'}</small><small>Compra del ${dmy(p.f)}${p.est === 'avisado' ? (p.av === 'no' ? ' · sin aviso de cambio' : ' · avisado el ' + dmy(p.av)) + ` · <a onclick="ponAviso(${x.id},${i},'${esc(p.k)}')">Volver a avisar</a>` : p.vence ? ' · cambio en ' + mesAnio(p.vence) : ''}</small></div>${EST_P[p.est] ? `<span class="chip ${EST_P[p.est][1]}">${EST_P[p.est][0]}</span>` : ''}</div>`).join('') || '<p class="hint" style="text-align:left;margin:8px 0 0">Todavía no le has vendido nada para este auto.</p>'}
  ${avisa && x.tel ? `<button class="btn gr" onclick="avisarCambio(${x.id},${i})">Avisarle por WhatsApp</button>` : ''}
  <div class="acts"><button class="rd" onclick="cotizarA(${x.id},${i})">Cotizar para este auto</button>${avisa ? `<button onclick="noAvisar(${x.id},${i})">No avisar</button>` : ''}</div></div>`;
}
function compraHTML(c) {
  const T = totVenta(c), p = pasoDe(c), n = c.num;
  return `<div class="res"><b>Orden ${esc(c.venta.orden)} · ${fmt(T.total)}</b><span class="chip ${pagado(c) ? 'cV' : 'cX'}">${pagado(c) ? 'Pagado' : 'Por cobrar'}</span><small>${esc([dmy(c.venta.fecha), PASOS[p], autoTxt(c)].filter(Boolean).join(' · '))}</small>
  <small>${T.L.map(l => esc(`${tituloCorto(l.titulo)} ${l.nombre}`)).join(', ')}</small>${casoVentaHTML(c)}
  <div class="acts"><button onclick="abrirNum(${n});ir('comprobante')">Comprobante</button><button onclick="repetir(${n})">Cotizar lo mismo</button><button onclick="casoNuevo(${n})">Garantía o cambio</button></div></div>`;
}
function cotCliHTML(c) {
  const T = totales(c), e = estadoDe(c), n = c.num;
  return `<div class="res"><b>N° ${n}${T.hay ? ` · ${T.unico ? '' : 'desde '}${fmt(T.total)}` : ''}</b><span class="chip ${CHIP[e]}">${e}</span><small>${esc([dmy(c.fecha), autoTxt(c)].filter(Boolean).join(' · '))}</small>
  <small>${c.grupos.map(g => esc(tituloCorto(g.titulo))).join(', ')}</small>
  <div class="acts"><button onclick="abrir(${n})">Abrir</button><button onclick="repetir(${n})">Cotizar lo mismo</button></div></div>`;
}

// ---------- Cotizar de nuevo ----------
// Datos del cliente para una cotización nueva. El envío se calcula otra vez con los precios de hoy.
function datosCli(x, c) {
  const d = (x.cots.find(y => y.despacho && limpio(y.despacho.comuna)) || {}).despacho, k = (c && c.contacto) || (x.cots.find(y => y.contacto) || {}).contacto;
  const q = { cliente: x.nombre, telefono: x.telTxt, descuento: 0, carrito: '', despacho: d ? { tipo: d.tipo || '', calle: d.calle || '', comuna: d.comuna || '', ciudad: d.ciudad || '', direccion: d.direccion || '', valor: 0, auto: true } : { direccion: '', valor: 0 } };
  if (k) q.contacto = Object.assign({}, k, { correo: k.correo || x.correo }, !k.correo && x.deMp ? { correoMp: x.deMp } : {}); else if (x.correo) { if (x.deMp) { prepDC(q); Object.assign(q.contacto, { correo: x.correo, correoMp: x.deMp }) } else q.correoAnt = x.correo }
  return q;
}
function abreNueva(q) { Q = Object.assign({ num: null, estado: 'Abierta' }, q); BQS.e = { user: {} }; ir('editar'); if (Q.despacho.tipo) envCalc() }
// Parte con sus datos y busca al tiro los códigos que le sirven a ese auto.
function cotizarA(id, i) {
  const x = cliDe(id);
  if (i == null && x.autos.length > 1) { verCli(id); return toast('Tiene ' + x.autos.length + ' autos: elige para cuál cotizar') }
  i = i || 0; const a = x.autos[i], c = a && a.cots[0], v = c ? c.vehiculo : {};
  abreNueva(Object.assign(datosCli(x, c), { vehiculo: { patente: a && a.pat || '', marca: limpio(v.marca), modelo: limpio(v.modelo), anio: limpio(v.anio) }, grupos: [{ titulo: 'Pastillas de freno delanteras', tipo: 'otros', opciones: [{ nombre: '', precio: 0 }] }] }));
  if (a && a.txt) { bqBuscar('e', a.txt, true); const e = $('eCod'); if (e) e.value = a.txt }
}
// Los mismos productos de antes, con el precio que tienen hoy en la tienda.
function repetir(n) {
  const c = buscar(n), x = cliDe(CLI); let viejos = 0;
  c.grupos.forEach(g => { delete g.descuento; g.opciones.forEach(o => { const T = tiendaPrecio(o, c.grupos); if (T) { o.precio = T.precio; o.neto = T.neto || o.neto } else viejos++ }) });
  abreNueva(Object.assign(datosCli(x, c), { vehiculo: c.vehiculo, grupos: c.grupos }));
  toast(viejos ? `Ojo: ${viejos} precio${viejos > 1 ? 's' : ''} no está${viejos > 1 ? 'n' : ''} en la tienda y quedó el de antes. Revísalo.` : 'Precios de hoy puestos. Revisa y presiona LISTO.', 5000);
}

// ---------- WhatsApp y aviso de cambio ----------
function escribirCli(id) { const x = cliDe(id), n = pilaDe(x); enviarTexto(x.tel, `Hola${n ? ' ' + n : ''}, te escribe Frenos Ringsheim. `, true) }
function textoCambio(x, a) {
  const P = a.piezas.filter(p => EST_P[p.est]), n = pilaDe(x), q = P.map(p => p.txt.toLowerCase()), f = [...new Set(P.map(p => mesAnio(p.f).replace(' ', ' de ')))];
  return `Hola${n ? ' ' + n : ''}, te escribe Frenos Ringsheim. ${f.length === 1 ? 'En ' + f[0] : 'Hace un tiempo'} nos compraste ${q.length > 1 ? q.slice(0, -1).join(', ') + ' y ' + q.slice(-1) : q[0]}${queCot(a.cots[0]).autoT}. Por el tiempo que ha pasado, conviene revisar cómo están los frenos. Si necesitas cambio, te cotizo altiro.`;
}
function anotaAviso(a, P, v) {
  for (const n of new Set(P.map(p => p.num))) { const c = buscar(n); c.venta.avisos = Object.assign({}, c.venta.avisos); P.filter(p => p.num === n).forEach(p => { if (v) c.venta.avisos[p.k] = v; else delete c.venta.avisos[p.k] }); guardar('cot/' + n, c) }
  PINTA[VISTA]();
}
function avisarCambio(id, i) { const x = cliDe(id), a = x.autos[i], t = textoCambio(x, a); anotaAviso(a, a.piezas.filter(p => EST_P[p.est]), hoyISO()); enviarTexto(x.tel, t, true); toast('Quedó como avisado hoy') }
function noAvisar(id, i) { const a = cliDe(id).autos[i]; anotaAviso(a, a.piezas.filter(p => EST_P[p.est]), 'no'); toast('Listo, no se avisará por estas piezas') }
function ponAviso(id, i, k) { const a = cliDe(id).autos[i]; anotaAviso(a, a.piezas.filter(p => p.k === k), '') }
menus();
