'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Seguimiento de ventas (archivo agregado)
// - Cada venta muestra en qué va: por comprar, comprada, enviada o entregada. Es aparte del pago.
// - Se guarda en venta.avance, con la fecha de cada paso en venta.avanceF. El N° de Blue Express va en venta.seguimiento.
// - Domicilio express y contra entrega se envían sin N°. El retiro no tiene paso "Enviada".
// =====================================================================
const PASOS = { comprar: 'Por comprar', comprada: 'Comprada', enviada: 'Enviada', entregada: 'Entregada' };
const SEG_INICIO = '2026-12-23'; // desde esta fecha toda venta parte "Por comprar"
let FPASO = '';

const conEnvio = q => q.venta.entrega === 'Envío a domicilio';
const llevaNum = q => conEnvio(q) && !esExpress(q) && !(q.despacho && q.despacho.tipo === 'Contra entrega');
const pasosDe = q => Object.keys(PASOS).filter(k => k !== 'enviada' || conEnvio(q));
// Antes el número se anotaba en la nota: "Número de seguimiento: 2517495643".
const notaSeg = V => (/seguimiento\D{0,5}(\d{8,14})/i.exec(V.nota || '') || [])[1] || '';
const segDe = V => String(V.seguimiento || '').trim() || notaSeg(V);
function pasoDe(q) {
  const V = q.venta, p = V.avance;
  if (PASOS[p]) return p === 'enviada' && !conEnvio(q) ? 'comprada' : p;
  // Ventas anteriores al seguimiento: se deduce de lo que ya estaba anotado. "Entregada" solo la marca Charlie.
  if (conEnvio(q) && segDe(V)) return 'enviada';
  return String(V.fecha || '') < SEG_INICIO && String(V.proveedor || '').trim() ? 'comprada' : 'comprar';
}

function pasoHTML(q) {
  const V = q.venta, n = q.num, p = pasoDe(q), ks = pasosDe(q), i = ks.indexOf(p), f = V.avanceF && V.avanceF[p], seg = llevaNum(q) ? segDe(V) : '';
  const b = (t, fn, c = '') => `<button class="${c}" onclick="${fn}">${t}</button>`;
  let a = '';
  if (p === 'comprar') a = b('Ya la compré', `ponPaso(${n},'comprada')`, 'pgo');
  else if (p === 'comprada') a = !conEnvio(q) ? b('Ya la retiró', `ponPaso(${n},'entregada')`, 'pgo') : b(llevaNum(q) ? 'Ya la envié' : 'Va en camino', `pideEnvio(${n})`, 'pgo');
  else if (p === 'enviada') a = b('Ya la recibió', `ponPaso(${n},'entregada')`, 'pgo') + (llevaNum(q) ? b(seg ? 'Cambiar N°' : 'Agregar N°', `pideEnvio(${n})`) : '');
  if (p === 'enviada') a += b(seg ? 'Mandar seguimiento por WhatsApp' : 'Avisar por WhatsApp', `mandaSeg(${n})`, 'cwwa');
  if (p !== 'comprar') a += respBoton(q);
  return `<div class="paso"><div class="pbar">${ks.map((k, j) => `<button class="${j < i || p === 'entregada' ? 'ok' : j === i ? 'on' : ''}" onclick="${k === 'enviada' && llevaNum(q) && !seg ? `pideEnvio(${n})` : `ponPaso(${n},'${k}')`}"${j === i ? ' aria-current="step"' : ''}><i></i>${PASOS[k]}</button>`).join('')}</div>
  ${f || seg ? `<p class="pinf">${[f ? PASOS[p] + ' el ' + dmy(f) : '', seg ? `Seguimiento <b>${esc(seg)}</b>` : ''].filter(Boolean).join(' · ')}</p>` : ''}${a ? `<div class="acts">${a}</div>` : ''}</div>`;
}
function repintaPaso() { if (VISTA === 'comprobante') { const e = $('pasoC'); if (e) e.innerHTML = pasoHTML(Q) } else if (VISTA === 'ventas') pintaVentas() }
function anotaPaso(V, p) { V.avance = p; V.avanceF = Object.assign({}, V.avanceF); V.avanceF[p] = hoyISO() }
function ponPaso(n, p) {
  abrirNum(n); if (!Q || !Q.venta) return toast('No encontré la venta');
  if (pasoDe(Q) === p) return;
  anotaPaso(Q.venta, p); guardarQ(); repintaPaso(); toast('Orden ' + Q.venta.orden + ': ' + PASOS[p].toLowerCase());
}

// "Ya la envié": pide el N° de Blue Express y deja listo el mensaje para el cliente.
function pideEnvio(n) {
  abrirNum(n); if (!Q || !Q.venta) return toast('No encontré la venta');
  const V = Q.venta, num_ = llevaNum(Q);
  let m = $('etqm'); if (!m) { m = document.createElement('div'); m.id = 'etqm'; document.body.appendChild(m) }
  m.innerHTML = `<div class="etqb ped"><p class="lab" style="margin-top:0">Orden ${esc(V.orden)} · ${esc(V.nombre || Q.cliente || 'Cliente')}</p>
   ${cajaResp(Q)}
   ${num_ ? `<div class="f"><small>N° de seguimiento Blue Express</small><input id="segN" inputmode="numeric" autocomplete="off" placeholder="Ej: 2517495643" value="${esc(segDe(V))}"></div>` : `<p style="margin:0 0 4px">${esExpress(Q) ? 'Envío express' : 'Contra entrega'}: no lleva N° de seguimiento.</p>`}
   <button class="btn gr" onclick="marcaEnviada(${n},true)">Guardar y avisar por WhatsApp</button>
   <button class="btn sl" onclick="marcaEnviada(${n},false)">Guardar sin avisar</button>
   <button class="btn sl" style="color:var(--gris)" onclick="$('etqm').remove()">Cancelar</button></div>`;
}
function marcaEnviada(n, avisar) {
  const e = $('segN'), s = e ? e.value.replace(/\s/g, '') : '';
  if (e && !s && avisar) return toast('Escribe el N° de seguimiento');
  abrirNum(n); const V = Q.venta, p = pasoDe(Q);
  if (e) {
    // Si la nota era solo el N°, se borra: ahora tiene su espacio y no sale dos veces en el comprobante.
    if (notaSeg(V) && /^\s*n[úu]mero de seguimiento\D*\d+\s*$/i.test(V.nota)) V.nota = '';
    V.seguimiento = s;
  }
  if (!['enviada', 'entregada'].includes(p)) anotaPaso(V, 'enviada'); else V.avance = p; // ya estaba enviada: no se inventa una fecha
  guardarQ(); $('etqm').remove();
  if (avisar) mandaSeg(n); else toast('Orden ' + V.orden + ': enviada');
  if (VISTA === 'comprobante') PINTA.comprobante(); else repintaPaso(); // el N° también sale en el comprobante
}
function textoSeg(q) {
  const V = q.venta, nom = (V.nombre || q.cliente || '').trim().split(' ')[0], seg = llevaNum(q) ? segDe(V) : '';
  const hola = `Hola${nom ? ' ' + nom : ''}, tu pedido de Frenos Ringsheim (orden N° ${V.orden}) ya va en camino`;
  if (llevaNum(q)) return `${hola} con Blue Express 🚚${seg ? `\n*N° de seguimiento:* ${seg}\nPuedes revisarlo en blue.cl, sección Seguimiento.` : ''}\n¡Gracias por tu compra!`;
  const dir = String(V.direccion || '').replace(/^(Domicilio express|Contra entrega|A domicilio) · /, '');
  return `${hola} a tu domicilio 🚀${dir ? `\n*Dirección:* ${dir}` : ''}\nTe escribimos al llegar. ¡Gracias por tu compra!`;
}
function mandaSeg(n) { const c = buscar(n), tel = c.venta.tel || c.telefono; enviarTexto(tel, textoSeg(c), !!tel) }

const esVenta = c => estadoDe(c) === 'Vendida' && c.venta && c.venta.orden;
// Una venta nueva parte "Por comprar". En una anterior queda fijo el paso que ya mostraba.
{ const _g = guardarVenta; guardarVenta = function () { const V = Q.venta, antes = V.avance, p = V.orden && DB.r['cot/' + Q.num] ? pasoDe(DB.r['cot/' + Q.num]) : 'comprar'; if (!antes) V.avance = p; _g(); if (!antes && !V.orden) delete V.avance } }

// ---------- Pantalla Ventas: una lista, una fila por venta ----------
// Arriba lo que falta (por comprar, comprada, enviada o por cobrar) con el botón del paso siguiente; abajo lo entregado y pagado.
// Al tocar una fila se abre ahí mismo su detalle con todas las opciones. Van las ventas del mes elegido y, de cualquier mes,
// las que faltan por entregar o por cobrar. Buscar mira todos los meses.
let VBUS = '', VAB = null; // VAB: venta abierta, por N° de cotización
const COBRAR = 'cobrar', COSTEAR = 'costear'; // filtros aparte de los pasos
const tituloCorto = t => String(t).replace(/ de freno(s)?\b/i, '').replace(/ · par$/i, '');
const abreVenta = n => { VAB = VAB === n ? null : n; pintaVentas() };
function sigPaso(c) {
  const n = c.num, p = pasoDe(c);
  if (p === 'comprar') return ['Ya la compré', `ponPaso(${n},'comprada')`];
  if (p === 'comprada') return conEnvio(c) ? [llevaNum(c) ? 'Ya la envié' : 'Va en camino', `pideEnvio(${n})`] : ['Ya la retiró', `ponPaso(${n},'entregada')`];
  if (p === 'enviada') return ['Ya la recibió', `ponPaso(${n},'entregada')`];
  return pagado(c) ? null : ['Marcar pagado', `marcarPagado(${n})`];
}
function filaVenta({ c, T, p }) {
  const V = c.venta, n = c.num, pg = pagado(c), seg = llevaNum(c) ? segDe(V) : '', go = sigPaso(c), L = lineasVenta(c), ab = VAB === n, falta = faltaCot(c);
  const auto = limpio(vehTxt(c.vehiculo)), pat = limpio(c.vehiculo.patente), f = dmy(V.fecha), dia = f.slice(6) === hoyISO().slice(0, 4) ? f.slice(0, 5) : f;
  return `<div class="vf e-${p}${ab ? ' ab' : ''}"><div class="vfr" onclick="abreVenta(${n})">
   <div class="vfc"><b>${esc(nomLindo(limpio(V.nombre || c.cliente) || 'Cliente'))}</b><small>Orden ${esc(V.orden)} · ${dia}</small></div>
   <div class="vfa"><span>${esc(auto || 'Sin auto anotado')}</span>${pat ? `<small>${esc(pat)}</small>` : ''}</div>
   <div class="vfp">${L.map(l => `<span>${esc(tituloCorto(l.titulo))} <b>${esc(codVer(l.codigo) || l.sku || 'sin código')}</b></span>`).join('')}</div>
   <div class="vfe"><span class="est">${PASOS[p]}</span>${seg ? `<small>${esc(seg)}</small>` : ''}</div>
   <div class="vft"><b>${fmt(T.total)}</b>${pg ? '<i class="vfs">✓ Pagado</i>' : '<i class="vfs no">POR COBRAR</i>'}</div>
   <div class="vfg${pg ? '' : ' pte'}">${T.listo ? `<b><i>${pg ? 'Ganancia' : 'Ganarás'} </i>${fmt(T.caja)}</b><small>${pctGan(T)}</small>` : sinCosto(c) ? `<button class="cpb" onclick="event.stopPropagation();anotaCosto(${n})">Costo pendiente</button>` : '<em>Falta costo del envío</em>'}</div>
   <div class="vfb">${go ? `<button${p === 'entregada' ? ' class="cob"' : ''} onclick="event.stopPropagation();${go[1]}">${go[0]}</button>` : ''}</div>
   <button class="vfx" aria-expanded="${ab}" aria-label="${ab ? 'Cerrar' : 'Ver'} detalle de la orden ${esc(V.orden)}"></button></div>
  ${falta.length || casosDe(c).length ? `<div class="vfn">${casoVentaHTML(c)}${faltaHTML(falta)}</div>` : ''}${ab ? detalleVenta(c, T, p, falta) : ''}</div>`;
}
// La ganancia es la misma "en caja" de Finanzas e Inicio (totVenta y resumen, en app.js): acá solo se muestra la cuenta.
const pctGan = T => T.total ? Math.round(T.caja * 100 / T.total) + '%' : '';
function cuentaGan(c, T, pg, dato) {
  const V = c.venta, menos = n => n ? '− ' + fmt(n) : fmt(0), sin = T.L.filter(l => !l.costo).map(l => tituloCorto(l.titulo).toLowerCase());
  if (!T.listo) return dato('Total de la venta', fmt(T.total)) + `<p class="vdf cpe"><b>${sin.length ? 'Costo pendiente' : 'Falta anotar el costo'} de ${esc(listaY([...sin, T.genv == null ? (esRep(c) ? 'el repartidor' : 'el envío') : ''].filter(Boolean)))}.</b></p><div class="acts"><button onclick="anotaCosto(${c.num})">Anotar costo</button></div>`;
  return dato('Total de la venta', fmt(T.total)) + dato('Costo de los productos, con IVA', menos(Math.round(T.costo * (1 + IVA() / 100)))) + (conEnvio(c) ? dato(esRep(c) ? 'Pagaste al repartidor' : 'Envío que pagaste', menos(num(V.envioCosto))) : '') + (T.com ? dato('Comisión del link de pago', menos(T.com)) : '')
    + dato(pg ? 'Ganancia en caja' : 'Ganarás cuando te pague', `${fmt(T.caja)} <small>${pctGan(T)}</small>`, pg ? 'gn tot' : 'tot')
    + (T.ivaSII > 0 ? dato('IVA a apartar para el SII', menos(T.ivaSII)) + dato(pg ? 'Te queda limpio' : 'Te quedará limpio', fmt(T.gt), 'tot') : '');
}
// Resumen del mes: las mismas cifras de Finanzas, para que nunca haya dos distintas.
function mesVentas(m) {
  const r = resumen(m); if (!r.n && !r.gastos && !r.casos) return '';
  const k = (t, v, s, c = '') => `<div class="${c}"><small>${t}</small><b>${v}</b><span>${s}</span></div>`;
  const resta = [r.gastos ? 'gastos ' + fmt(r.gastos) : '', r.casos ? 'garantías ' + fmt(r.casos) : ''].filter(Boolean).join(' − ');
  return `<div class="card vms" onclick="ir('finanzas')">${k('Vendido', fmt(r.total), `${r.n} venta${r.n === 1 ? '' : 's'}`)}${k('Ganancia en caja', fmt(r.final), resta ? `ventas ${fmt(r.caja)} − ${resta}` : 'de lo ya pagado', 'gn')}${k('IVA a apartar', fmt(r.iva), 'para el SII')}</div>${r.sinCosto && !porCostear().length ? `<p class="vmf cpe">${r.sinCosto} venta${r.sinCosto > 1 ? 's' : ''} pagada${r.sinCosto > 1 ? 's' : ''} con costos por anotar: todavía no suma${r.sinCosto > 1 ? 'n' : ''} en la ganancia.</p>` : ''}`;
}
function detalleVenta(c, T, p, falta) {
  const V = c.venta, n = c.num, pg = pagado(c), seg = llevaNum(c) ? segDe(V) : '', R = resDe(c), F = V.avanceF || {}, ks = pasosDe(c), i = ks.indexOf(p);
  const b = (t, fn, k = '') => `<button class="${k}" onclick="${fn}">${t}</button>`, dato = (t, v, k = '') => v ? `<p class="${k}"><span>${t}</span><b>${v}</b></p>` : '';
  const tel = telCot(c), pideRes = p === 'entregada' && telRes(c).length >= 11;
  return `<div class="vfd"><div class="vseg">${ks.map((k, j) => `<div class="${j <= i ? 'x' : ''}"><i></i>${PASOS[k]}${F[k] ? ` <small>${dmy(F[k]).slice(0, 5)}</small>` : ''}</div>`).join('')}</div>
  <div class="vd1"><p class="lab">Productos</p>${T.L.map(l => `<div class="vdp"><div>${esc(tituloCorto(l.titulo))} · ${esc(l.nombre)}<br><b>${esc(l.codigo || 'Sin código')}</b>${l.sku ? ` · <b>${esc(l.sku)}</b>` : ''}</div><span>${fmt(l.precio)}</span></div>`).join('')}${T.env ? `<div class="vdp"><div>Envío cobrado</div><span>${fmt(T.env)}</span></div>` : ''}
   <p class="lab">Pago y envío</p><div class="vd2">${dato('Pago', esc(V.pago) + (pg ? '' : ' · por cobrar'))}${dato('Entrega', esc([entTxt(c), conEnvio(c) ? dirSola(V.direccion) : ''].filter(Boolean).join(' · ')) + (gratis(V) ? ' · envío gratis' : ''))}${dato('Seguimiento', esc(seg), 'sel')}${llevaNum(c) ? dato('Valor a declarar', fmt(valorDecl(c))) : ''}</div></div>
  <div class="vd2"><p class="lab">Cómo sale la ganancia</p>${cuentaGan(c, T, pg, dato)}</div>
  <div class="vd3">${tel || pideRes ? `<p class="lab">Cliente</p><div class="acts">${tel ? b(falta.length ? 'Pedir datos por WhatsApp' : 'WhatsApp', `escribir(${n})`, 'cwwa') : ''}${p === 'enviada' ? b('Avisar envío', `mandaSeg(${n})`, 'cwwa') : ''}${pideRes ? b(R.p ? 'Reseña: ' + RES_EST[R.p].toLowerCase() : 'Reseña', `resMas(${n})`) : ''}</div>` : p === 'enviada' ? `<p class="lab">Cliente</p><div class="acts">${b('Avisar envío', `mandaSeg(${n})`, 'cwwa')}</div>` : ''}
   <p class="lab">Documentos</p><div class="acts">${b('Comprobante', `abrirNum(${n});ir('comprobante')`)}${conEnvio(c) ? b('Etiqueta', `etiqueta(${n})`) : ''}${respBoton(c)}${b('Cotización ' + n, `abrir(${n})`)}</div>
   <p class="lab">Venta</p><div class="acts">${p === 'comprar' ? b('Pedir al proveedor', `abrirNum(${n});pedirProv()`) : ''}${b('Editar', `abrirNum(${n});ir('venta')`)}${b(pg ? 'Quitar pagado' : 'Marcar pagado', `marcarPagado(${n})`)}${b('Garantía o cambio', `casoNuevo(${n})`)}</div></div></div>`;
}
PINTA.ventas = () => {
  RMES = RMES || hoyISO().slice(0, 7);
  titulo('VENTAS', 'Órdenes y seguimiento');
  $('view').innerHTML = `<div class="bd vancha"><div class="vcab"><input class="search" placeholder="Buscar orden, cliente, patente, código o seguimiento" value="${esc(VBUS)}" oninput="VBUS=this.value;pintaVentas()">${mesHTML('ventas')}</div><div id="vl"></div></div>`;
  pintaVentas();
};
const buscaVenta = (c, b) => norm([c.num, c.vehiculo.patente, vehTxt(c.vehiculo), c.cliente, c.venta.orden, c.venta.nombre, telCot(c), segDe(c.venta), ...lineasVenta(c).flatMap(l => [l.codigo, l.sku])].join(' ')).includes(b);
function pintaVentas() {
  const el = $('vl'); if (!el) return;
  const b = norm(VBUS.trim()), m = RMES, ks = Object.keys(PASOS);
  const L = COTS().filter(c => esVenta(c) && (b ? buscaVenta(c, b) : String(c.venta.fecha).slice(0, 7) === m || pasoDe(c) !== 'entregada' || !pagado(c) || (FPASO === COSTEAR && sinCosto(c)))).map(c => ({ c, T: totVenta(c), p: pasoDe(c), debe: !pagado(c) })).sort((x, y) => y.c.venta.orden - x.c.venta.orden);
  const va = (x, k) => k === COBRAR ? x.debe : k === COSTEAR ? sinCosto(x.c) : x.p === k;
  const F = L.filter(x => !FPASO || va(x, FPASO)).sort((x, y) => ks.indexOf(x.p) - ks.indexOf(y.p));
  const pend = x => x.p !== 'entregada' || x.debe;
  const grupo = (t, G) => G.length ? `<p class="lab vfl">${t} <b>${G.length}</b></p><div class="card vfs0"><div class="vfr vfh"><span>Cliente</span><span>Auto</span><span>Productos</span><span>Estado</span><span>Total</span><span>Ganancia</span><span></span><span></span></div>${G.map(filaVenta).join('')}</div>` : '';
  el.innerHTML = `<div class="pfil p5">${[...ks, COBRAR].map(k => `<button class="e-${k}${FPASO === k ? ' on' : ''}" onclick="FPASO=FPASO==='${k}'?'':'${k}';pintaVentas()"><b>${L.filter(x => va(x, k)).length}</b>${k === COBRAR ? 'Por cobrar' : PASOS[k] + (k === 'comprar' ? '' : 's')}</button>`).join('')}</div>
  ${b ? '' : mesVentas(m)}${barraCosto()}${botonPedido()}
  ${F.length ? grupo('Por hacer', F.filter(pend)) + grupo(b ? 'Entregadas en todos los meses' : 'Entregadas en ' + mesTxt(m), F.filter(x => !pend(x))) : `<p class="empty">${b ? 'No hay coincidencias' : FPASO ? 'No hay ventas en este paso' : 'Sin ventas este mes'}</p>`}`;
}
// Ventas de cualquier mes que esperan el costo del proveedor.
function barraCosto() {
  const n = porCostear().length, on = FPASO === COSTEAR; if (!n && !on) return '';
  return `<button class="cpl${on ? ' on' : ''}" onclick="FPASO=FPASO===COSTEAR?'':COSTEAR;pintaVentas()"><span><b>${n}</b> ${n === 1 ? 'venta' : 'ventas'} con costo pendiente<small>Todavía no ${n === 1 ? 'suma' : 'suman'} en tu ganancia</small></span><u>${on ? 'Ver todas las ventas' : 'Ver'}</u></button>`;
}
function verPorCobrar() { FPASO = COBRAR; VBUS = ''; ir('ventas') }
menus(); // con todo cargado, el menú ya puede mostrar sus números
