'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Contacto de las ventas de la tienda (archivo agregado)
// - En los pedidos, cotizaciones y ventas que vienen de la página se ven el contacto, el pago y el correo de la cuenta que pagó.
// - Avisa qué falta para despachar (dirección, apellido, correo) y arma el WhatsApp para pedirlo. Charlie lo revisa y lo envía.
// - "Anotar datos" guarda lo que respondió el cliente en la cotización y en la venta a la vez.
// - Avisa si un pedido parece repetido. Solo avisa: no borra ni cambia nada.
// Todo sale de los pedidos web y de la pestaña "Pagos MP". Nada de esto va en los documentos del cliente.
// =====================================================================
const correoEn = s => (/[^\s@<>·,;]+@[^\s@<>·,;]+\.[a-z]{2,}/i.exec(String(s || '')) || [''])[0];
const listaY = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : L[0] || '';

// ---------- Pago y pedido de cada cotización ----------
const pagoPed = p => p && p.pago && p.pago.estado === 'approved' ? p.pago : p ? pagoRef(p.id) : null;
const pedDe = c => c.pedidoWeb ? PW.find(p => p.id === c.pedidoWeb) || null : null;
const pagoCot = c => pagoPed(pedDe(c)) || (c.pedidoWeb && pagoRef(c.pedidoWeb)) || pagoRef('C-' + c.num);
const deWeb = c => !!(c.pedidoWeb || c.carroWeb || c.origen === 'web' || pagoCot(c));
const pagadaC = c => !!pagoCot(c) || pagado(c);

// ---------- Qué falta para despachar ----------
// La venta guarda la dirección en un solo texto: "A domicilio · Lampa, Región Metropolitana". Lo que no es tipo, comuna, ciudad ni región es la calle.
function calleDe(c) {
  const d = c.despacho || {}, V = c.venta; if (!V || !V.direccion) return limpio(d.calle);
  const conocido = [...TIPOS_D, d.comuna, d.ciudad, d.region, 'Chile'].map(norm).filter(Boolean);
  return String(V.direccion).split(/ · |,/).map(limpio).filter(x => x && !conocido.includes(norm(x)) && !/^REGION /.test(norm(x))).join(', ');
}
const rutDe = c => limpio(c.venta && c.venta.rut || c.contacto && c.contacto.rut);
// Correo: primero el que se anotó o el que el cliente dejó para la factura. Si no hay, el de la cuenta que pagó en Mercado Pago.
// El que se llenó solo queda marcado en correoMp: puede ser de otra persona, así que no sale en los documentos del cliente hasta que Charlie lo guarde o lo cambie.
const esDeMp = o => !!(o && o.correoMp && norm(o.correo) === norm(o.correoMp));
const correoDoc = o => o && !esDeMp(o) ? limpio(o.correo) : '';
const correoPropio = c => correoDoc(c.venta) || correoDoc(c.contacto) || limpio(typeof facDe === 'function' && (facDe(c) || {}).correo || '');
const correoMp = c => { const pg = pagoCot(c); return pg && correoEn(pg.pagador) || limpio([c.venta, c.contacto].filter(esDeMp).map(o => o.correo)[0]) };
const correoDe = c => correoPropio(c) || correoMp(c);
const NOTA_MP = 'Viene de la cuenta de Mercado Pago que pagó. Si es de otra persona, cámbialo.';
// El RUT es opcional (Charlie, 29-dic): se puede anotar, pero no cuenta como faltante ni se le pide al cliente.
function faltan(nombre, calle, correo) {
  return [calle ? '' : 'dirección', limpio(nombre).includes(' ') ? '' : limpio(nombre) ? 'apellido' : 'nombre', correo ? '' : 'correo'].filter(Boolean);
}
// Solo lo ya vendido o pagado y que todavía no sale. En un retiro no se pide nada.
function faltaCot(c) {
  if (!deWeb(c) || !(esVenta(c) || pagoCot(c)) || estadoDe(c) === 'Perdida') return [];
  if (esVenta(c) ? !conEnvio(c) || !['comprar', 'comprada'].includes(pasoDe(c)) : !(c.despacho && c.despacho.tipo)) return [];
  return faltan(nomCot(c), calleDe(c), correoDe(c));
}
const nomCot = c => limpio(c.venta && c.venta.nombre || c.cliente);
const faltaTxt = c => { const f = faltaCot(c); return f.length ? 'Falta ' + listaY(f) : '' };
const correoPed = p => { const pg = pagoPed(p); return limpio(p.factura && p.factura.correo) || (pg ? correoEn(pg.pagador) : '') };
const faltaPed = p => { const d = envioWeb(p.comuna); return pagoPed(p) && d.tipo ? faltan(p.nombre, '', correoPed(p)) : [] };

// ---------- Pedidos repetidos ----------
// Mismo cliente y mismos productos con menos de dos días de diferencia.
function repetidos(p) {
  if (!p) return [];
  const quien = x => String(x.wa || '').replace(/\D/g, '') || (/^[A-Z0-9]{5,6}$/.test(x.patente) ? x.patente : ''), que = x => (x.items || []).map(i => [i.cod, i.marca, i.cant].join('|')).sort().join('/');
  const cuando = x => new Date(x.fecha + 'T' + (/^\d\d:\d\d$/.test(x.hora) ? x.hora : '12:00') + ':00').getTime();
  if (!quien(p)) return [];
  return PWV().filter(x => { if (x.id === p.id || x.estado === 'Descartado' || quien(x) !== quien(p) || que(x) !== que(p) || !(Math.abs(cuando(x) - cuando(p)) <= 2 * 864e5)) return false;
    const c = x.cot && DB.r['cot/' + x.cot]; return !(c && (c.borrado || c.estado === 'Perdida')) });
}
function repHTML(p) {
  return repetidos(p).map(x => { const c = x.cot && DB.r['cot/' + x.cot], a = !!pagoPed(p), b = !!pagoPed(x), ver = c ? ` <a onclick="abrir(${Number(x.cot)})">Ver cotización N° ${Number(x.cot)}</a>` : '';
    return `<div class="vwrep">${a && b ? `<b>Ojo: también pagó el pedido ${esc(x.id)}, que es igual.</b> Confirma si quiere dos o si pagó doble.` : b ? `<b>Parece repetido.</b> El pedido ${esc(x.id)} es igual y ya está pagado: no despaches este.` : `<b>Hay otro pedido igual${a ? ' sin pagar' : ''}: ${esc(x.id)}.</b> ${a ? 'Parece repetido, despacha solo este.' : 'Puede ser el mismo repetido.'}`}${ver}</div>` }).join('');
}

// ---------- Mensajes ----------
function pideDatos(nombre, compra, pago, falta, d) {
  const n = nombreCorto(nombre), com = limpio(d.comuna), punto = /punto/i.test(d.tipo || ''), L = [];
  if (falta.includes('dirección')) L.push(punto ? `El punto Blue Express que te acomoda${com ? ' en ' + com : ''}, o tu dirección para buscar el más cercano` : `Dirección completa${com ? ' en ' + com : ''} (calle, número y depto)`);
  if (falta.includes('apellido') || falta.includes('nombre')) L.push('Nombre y apellido');
  if (falta.includes('correo')) L.push('Un correo de contacto');
  return `Hola${n ? ' ' + n : ''}, te escribe Frenos Ringsheim. ${pago ? `Recibimos tu pago${pago.monto ? ' de ' + fmt(pago.monto) : ''} por ${compra}, ¡gracias!` : `Te escribo por ${compra}.`}\n\nPara despachar tu pedido, mándame por favor:\n${L.map(x => '• ' + x).join('\n')}`;
}
function textoPide(c) {
  const { que, autoT } = queCot(c), pg = pagoCot(c);
  return pideDatos(nomCot(c), `tu compra de ${que}${autoT}${esVenta(c) ? ` (orden N° ${c.venta.orden})` : c.pedidoWeb ? ` (pedido ${c.pedidoWeb})` : ''}`, pg || (pagadaC(c) ? {} : null), faltaCot(c), c.despacho || {});
}
// Todos los botones de WhatsApp de siempre: si faltan datos para despachar, el mensaje los pide.
{ const _e = escribir; escribir = function (n) { const c = buscar(n); if (c && telCot(c) && faltaCot(c).length) enviarTexto(telCot(c), textoPide(c), true); else _e(n) } }
{ const _e = pwEscribir; pwEscribir = function (id) { const p = PW.find(x => x.id === id), f = p ? faltaPed(p) : []; if (!p || !p.wa || !f.length) return _e(id);
  abreWA(p.wa, pideDatos(p.nombre, `tu pedido ${p.id}`, pagoPed(p), f, envioWeb(p.comuna))) } }

// ---------- Bloque con los datos ----------
const pagoTxt = pg => `PAGADO · ${fmt(pg.monto)}${pg.recibido ? ` · te llegaron ${fmt(pg.recibido)}` : ''}`;
function copiaCorreo(b) { const t = b.dataset.c, ok = () => toast('Correo copiado'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, () => toast(t, 6000)); else toast(t, 6000) }
const linkCorreo = t => `${esc(t)} <a data-c="${esc(t)}" onclick="copiaCorreo(this)">Copiar</a>`;
const faltaHTML = f => f.length ? `<div class="vwfal"><b>Falta para despachar:</b> ${esc(listaY(f))}</div>` : '';
function fichaWeb(c) {
  const p = pedDe(c), pg = pagoCot(c), f = faltaCot(c), mp = pg ? correoEn(pg.pagador) : '', co = correoDe(c), deMp = !!co && !correoPropio(c), tel = telCot(c), d = c.despacho || {}, V = c.venta;
  const fila = (t, h, ancho) => `<p class="cdat"${ancho ? ' style="grid-column:1/-1"' : ''}><small>${t}</small>${h || '<i>Sin dato</i>'}</p>`;
  return `<div class="card vwf"><p class="lab" style="margin:0">Cliente de la tienda · solo para ti</p>${pg ? `<span class="chip cV">${pagoTxt(pg)}</span>` : ''}
  ${repHTML(p)}<div class="vwd">${fila('Nombre', esc(nomCot(c)))}${fila('WhatsApp', tel ? esc(waBonito(tel)) : '')}${fila('Correo de contacto', co ? linkCorreo(co) + (deMp ? ' <span class="chip cMP">De Mercado Pago</span>' : '') : '', co)}${mp && norm(mp) !== norm(co) ? fila('Correo de la cuenta que pagó', linkCorreo(mp), 1) : ''}${rutDe(c) ? fila('RUT', esc(rutDe(c))) : ''}${fila('Entrega', esc(V && V.entrega ? verTipo((conEnvio(c) ? V.direccion : V.entrega)) : verTipo(despTxt(d))), 1)}</div>
  ${deMp ? `<p class="hint" style="text-align:left;margin:6px 0 0">${NOTA_MP.replace('Viene', 'El correo viene').replace('cámbialo', 'cámbialo en "Anotar datos"')}</p>` : ''}
  ${faltaHTML(f)}${tel ? `<button class="btn gr" onclick="escribir(${c.num})">${f.length ? 'Pedir los datos por WhatsApp' : 'Escribir por WhatsApp'}</button>` : '<p class="hint" style="text-align:left">Sin WhatsApp: el cliente no lo dejó en la tienda.</p>'}
  <button class="btn sl" onclick="anotaDatos(${c.num})">Anotar datos del cliente</button></div>`;
}
{ const _v = PINTA.vista; PINTA.vista = () => { const r = _v(), s = document.querySelector('#view .side'); if (s && Q && Q.num && deWeb(Q)) s.insertAdjacentHTML('afterbegin', fichaWeb(Q)); return r } }
{ const _c = PINTA.comprobante; PINTA.comprobante = () => { const r = _c(), b = document.querySelector('#view .side .ban.ok'); if (b && Q && deWeb(Q)) b.insertAdjacentHTML('afterend', fichaWeb(Q)); return r } }

// ---------- Listas ----------
// Versión corta para las tarjetas de Cotizaciones, Ventas y Tienda web.
const antesDe = (h, marca, x) => { const i = h.indexOf(marca); return i < 0 ? h : h.slice(0, i) + x + h.slice(i) };
{ const _t = tarjetaCot; tarjetaCot = function (c) { const h = _t(c); if (!deWeb(c)) return h; const pg = pagoCot(c), mp = correoDe(c) || (pg ? correoEn(pg.pagador) : '');
  return antesDe(h, '<div class="acts">', `${pg ? `<small class="vwp">${pagoTxt(pg)}${mp ? ' · ' + esc(mp) : ''}</small>` : ''}${repHTML(pedDe(c))}${faltaHTML(faltaCot(c))}`) } }
{ const _p = pwTarjeta; pwTarjeta = function (p) { const pg = pagoPed(p), mp = pg ? correoEn(pg.pagador) : '';
  return antesDe(_p(p), '<div class="acts">', `${mp ? `<small class="vwp">Correo de la cuenta que pagó: ${linkCorreo(mp)}</small>` : ''}${repHTML(p)}${faltaHTML(faltaPed(p))}`) } }

// ---------- Anotar lo que respondió el cliente ----------
function anotaDatos(n) {
  abrirNum(n); if (!Q) return toast('No encontré la cotización');
  prepDC(Q); const d = Q.despacho, N = nomCot(Q).split(' ');
  let m = $('etqm'); if (!m) { m = document.createElement('div'); m.id = 'etqm'; document.body.appendChild(m) }
  const f = (id, t, v, x = '') => `<div class="f"><small>${t}</small><input id="${id}" autocomplete="off" value="${esc(v)}" ${x}></div>`;
  m.innerHTML = `<div class="etqb"><p class="lab" style="margin-top:0">Datos del cliente · ${esVenta(Q) ? 'Orden ' + esc(Q.venta.orden) : 'Cotización ' + Q.num}</p>
   ${f('vwN', 'Nombre', N[0] || '')}${f('vwA', 'Apellido', N.slice(1).join(' '))}${f('vwR', 'RUT (opcional)', rutDe(Q))}${f('vwC', 'Correo', correoDe(Q), 'inputmode="email"')}
   ${!correoPropio(Q) && correoDe(Q) ? `<p class="hint" style="text-align:left;margin:0 0 8px">${NOTA_MP}</p>` : ''}
   ${Q.venta && Q.venta.entrega === 'Retiro' ? '' : f('vwD', /punto/i.test(d.tipo) ? 'Punto Blue Express o dirección' : 'Dirección (calle, número, depto)', calleDe(Q)) + (d.comuna ? `<p class="hint" style="text-align:left;margin:0 0 8px">Comuna: <b>${esc(d.comuna)}</b>. Para cambiarla, usa Editar.</p>` : '')}
   <button class="btn red" onclick="guardaDatos(${n})">Guardar</button><button class="btn sl" onclick="$('etqm').remove()">Cancelar</button></div>`;
}
function guardaDatos(n) {
  const v = id => $(id) ? limpio($(id).value) : null, nom = v('vwN'), ape = v('vwA'), rut = v('vwR'), cor = v('vwC'), dir = v('vwD');
  if (cor && !correoEn(cor)) return toast('Revisa el correo: parece incompleto');
  abrirNum(n); prepDC(Q); const V = Q.venta, d = Q.despacho, todo = limpio(nom + ' ' + ape), nomAntes = nomCot(Q), dirAntes = V && V.direccion;
  Object.assign(Q.contacto, { nombre: nom, apellido: ape, correo: cor, rut }); Q.cliente = todo; delete Q.contacto.correoMp; if (V) delete V.correoMp; // guardado por Charlie: ya es el correo del cliente
  if (dir != null && dir !== calleDe(Q)) { d.calle = dir; d.direccion = dirTxt(d); if (V) V.direccion = despTxt(d) }
  if (V) { V.nombre = todo; V.rut = rut; V.correo = cor;
    // La etiqueta ya hecha guarda su propia copia: se actualiza si seguía con los datos de antes.
    if (V.etq) { if (V.etq.nombre === nomAntes) V.etq.nombre = todo; if (V.etq.dir === dirAntes) V.etq.dir = V.direccion } }
  guardarQ(); $('etqm').remove(); PINTA[VISTA](); toast('Datos guardados');
}
// Al pasar a venta sigue el RUT ya anotado.
{ const _a = abrirVenta; abrirVenta = function () { _a(); const V = Q && Q.venta; if (V && !V.orden && !V.rut && Q.contacto && Q.contacto.rut) { V.rut = Q.contacto.rut; PINTA.venta() } } }

// El correo de Mercado Pago se llena solo al pasar el pedido a cotización y a venta, únicamente si no hay otro.
function llenaCorreoMp(o) { const m = correoMp(Q); if (m && !correoPropio(Q) && !limpio(o.correo)) { o.correo = m; o.correoMp = m; return true } return false }
{ const _p = pedidoACot; pedidoACot = function (p, extra) { _p(p, extra); if (!(extra && extra.pedidoWeb)) return; prepDC(Q); if (!limpio(p.factura && p.factura.correo)) llenaCorreoMp(Q.contacto) } }
{ const _a = abrirVenta; abrirVenta = function () { _a(); const V = Q && Q.venta; if (!V || V.orden) return;
  if (esDeMp(Q.contacto) && V.correo === Q.contacto.correo) V.correoMp = Q.contacto.correoMp; else if (!llenaCorreoMp(V)) return; PINTA.venta() } }
const notaMp = (sel, o) => { const i = esDeMp(o) && document.querySelector(sel); if (i) i.closest('.f').insertAdjacentHTML('beforeend', `<small class="nmp">${NOTA_MP}</small>`) };
{ const _e = PINTA.editar; PINTA.editar = () => { const r = _e(); notaMp('#view input[oninput*="contacto.correo"]', Q && Q.contacto); return r } }
{ const _v = PINTA.venta; PINTA.venta = () => { const r = _v(); notaMp('#view input[oninput*="venta.correo"]', Q && Q.venta); return r } }

// Los pagos se bajan junto con los pedidos: antes solo se leían al abrir la app.
{ const _b = bajarTienda; bajarTienda = async function () { await _b(); if (!PIN) return; const antes = JSON.stringify(MPPAGOS); await bajarPagos(); if (JSON.stringify(MPPAGOS) !== antes && ['inicio', 'web', 'lista', 'ventas'].includes(VISTA)) PINTA[VISTA]() } }
