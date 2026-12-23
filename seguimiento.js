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
  return `<div class="paso"><div class="pbar">${ks.map((k, j) => `<button class="${j < i || p === 'entregada' ? 'ok' : j === i ? 'on' : ''}" onclick="${k === 'enviada' && llevaNum(q) && !seg ? `pideEnvio(${n})` : `ponPaso(${n},'${k}')`}"${j === i ? ' aria-current="step"' : ''}><i></i>${PASOS[k]}</button>`).join('')}</div>
  ${f || seg ? `<p class="pinf">${[f ? PASOS[p] + ' el ' + dmy(f) : '', seg ? `Seguimiento <b>${esc(seg)}</b>` : ''].filter(Boolean).join(' · ')}</p>` : ''}${a ? `<div class="acts">${a}</div>` : ''}</div>`;
}
function repintaPaso() { if (VISTA === 'comprobante') { const e = $('pasoC'); if (e) e.innerHTML = pasoHTML(Q) } else if ($('ll')) PINTA.lista() }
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
  m.innerHTML = `<div class="etqb"><p class="lab" style="margin-top:0">Orden ${esc(V.orden)} · ${esc(V.nombre || Q.cliente || 'Cliente')}</p>
   ${num_ ? `<div class="f"><small>N° de seguimiento Blue Express</small><input id="segN" inputmode="numeric" autocomplete="off" placeholder="Ej: 2517495643" value="${esc(segDe(V))}"></div>` : `<p style="margin:0 0 4px">${esExpress(Q) ? 'Domicilio express' : 'Contra entrega'}: no lleva N° de seguimiento.</p>`}
   <button class="btn gr" onclick="marcaEnviada(${n},true)">Guardar y avisar por WhatsApp</button>
   <button class="btn sl" onclick="marcaEnviada(${n},false)">Guardar sin avisar</button>
   <button class="btn sl" style="color:var(--gris)" onclick="$('etqm').remove()">Cancelar</button></div>`;
  if (num_) $('segN').focus();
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

// ---------- Lista de vendidas: cuántas hay en cada paso ----------
const esVenta = c => estadoDe(c) === 'Vendida' && c.venta && c.venta.orden;
{ const _l = PINTA.lista; PINTA.lista = () => { _l(); if (FILTRO !== 'Vendida') return;
  const t = {}; COTS().filter(esVenta).forEach(c => { const p = pasoDe(c); t[p] = (t[p] || 0) + 1 });
  $('ll').insertAdjacentHTML('beforebegin', `<div class="pfil">${Object.keys(PASOS).map(k => `<button class="${FPASO === k ? 'on' : ''}" onclick="FPASO=FPASO==='${k}'?'':'${k}';PINTA.lista()"><b>${t[k] || 0}</b>${PASOS[k]}${k === 'comprar' ? '' : 's'}</button>`).join('')}</div>`) } }
// Una venta nueva parte "Por comprar". En una anterior queda fijo el paso que ya mostraba.
{ const _g = guardarVenta; guardarVenta = function () { const V = Q.venta, antes = V.avance, p = V.orden && DB.r['cot/' + Q.num] ? pasoDe(DB.r['cot/' + Q.num]) : 'comprar'; if (!antes) V.avance = p; _g(); if (!antes && !V.orden) delete V.avance } }
