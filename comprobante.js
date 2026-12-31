'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Enviar comprobante (archivo agregado)
// - Inicio muestra las ventas pagadas a las que todavía no se les manda el comprobante, con el botón para enviarlo.
// - Nada sale solo: el botón arma la imagen y el mensaje, Charlie lo envía y después marca "Ya lo envié". Queda en venta.compEnv (fecha).
// - Cuentan solo los pagos desde COMP_DESDE: las ventas anteriores no aparecen.
// - Un pedido web pagado todavía no tiene orden ni comprobante: "Pasar a venta" crea la cotización y abre la venta ya llena.
// =====================================================================
const COMP_DESDE = '2026-12-30';
const pagoFe = c => String((pagoCot(c) || {}).fecha || c.venta && (c.venta.pagadoFecha || c.venta.fecha) || '').slice(0, 10);
// Contra entrega se paga al recibir: aunque la venta ya diga "Efectivo", el comprobante espera a que se entregue.
const faltaComp = c => pagado(c) && !c.venta.compEnv && pagoFe(c) >= COMP_DESDE && !(contraEnt(c) && pasoDe(c) !== 'entregada' && c.venta.pagado !== true && !pagoCot(c));
const pagadaSinVenta = c => !esVenta(c) && estadoDe(c) !== 'Perdida' && !!pagoCot(c) && pagoFe(c) >= COMP_DESDE;

// ---------- Mensaje ----------
function textoComp(c) {
  const V = c.venta, n = nomRes(c), p = pasoDe(c), seg = llevaNum(c) ? segDe(V) : '', co = correoPropio(c);
  const sigue = p === 'entregada' ? '' : p === 'enviada' ? `Tu pedido ya va en camino${seg ? `. N° de seguimiento Blue Express: ${seg}` : ''}.`
    : !conEnvio(c) ? 'Te aviso apenas esté listo para retirar.' : llevaNum(c) ? 'Te aviso apenas despachemos, con el número de seguimiento.' : 'Te aviso cuando vaya en camino.';
  const fac = V.factura ? (co ? `La factura te la envío aparte, a tu correo ${co}.` : 'La factura te la envío aparte. ¿A qué correo te la mando?') : '';
  return [`Hola${n}, recibimos tu pago de ${fmt(totVenta(c).total)}. ¡Gracias por tu compra! ✅\nAquí va el comprobante de tu orden N° ${V.orden}.`, [sigue, fac].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
}

// ---------- Ventana para enviarlo ----------
let CMP = null; // {n, png} de la ventana abierta
const compNom = c => nomLindo(limpio(c.venta.nombre || c.cliente) || 'Cliente');
async function compEnviar(n) {
  const c = buscar(n); if (!c || !esVenta(c)) return toast('No encontré la venta');
  if (!pagado(c)) return toast('Esta venta todavía no está pagada');
  const yo = CMP = { n, png: null }, pg = pagoCot(c), T = totVenta(c).total, tel = telWA(telCot(c)), quien = esc(nomRes(c).trim() || 'el cliente');
  ventana(`<div class="cmp">${cabV(c)}${c.venta.compEnv ? `<p class="cmpok">Enviado el ${dmy(c.venta.compEnv)} <a onclick="compPon(${n},'')">Quitar la marca</a></p>` : ''}
  <div id="cmpI" class="cmpi"><p>Preparando el comprobante…</p></div>
  ${pg && Number(pg.monto) !== T ? `<div class="vwrep"><b>Revisa el monto:</b> en Mercado Pago pagó ${fmt(pg.monto)} y la orden dice ${fmt(T)}.</div>` : ''}${faltaHTML(faltaCot(c))}
  <div class="f"><small>Mensaje para ${quien}</small><textarea id="cmpT" rows="7">${esc(textoComp(c))}</textarea></div>
  <button class="btn gr" id="cmpB" disabled onclick="compManda()">Enviar por WhatsApp</button>
  <p class="hint" style="text-align:left;margin:6px 0 0">${esMovil() ? `Se abre Compartir: elige WhatsApp y después a ${quien}. La imagen va con el mensaje.` : `Se abre ${tel ? 'su chat' : 'WhatsApp'} con el mensaje escrito y la imagen queda copiada: pégala con ${teclaPegar()}.`}${tel ? '' : ' Esta venta no tiene WhatsApp anotado.'}</p>
  <p class="hint" style="text-align:left;margin:4px 0 0">No reemplaza la boleta ni la factura del SII.</p>
  <button class="btn sl" onclick="abrirNum(${n});cierraV();ir('comprobante')">Ver comprobante completo o PDF</button>
  <button class="btn sl" style="color:var(--gris)" onclick="cierraV()">Cerrar</button></div>`);
  try {
    // En la pantalla del comprobante la imagen ya está hecha.
    if (!(VISTA === 'comprobante' && Q && Q.num === n && ARCH.png)) await dibujar(cbHTML(c), 'Orden-' + c.venta.orden + '-Cotizacion-' + n);
    if (CMP !== yo || !$('cmpI')) return;
    yo.png = ARCH.png; $('cmpI').innerHTML = `<img src="${ARCH.url}" alt="Comprobante de la orden ${esc(c.venta.orden)}">`; $('cmpB').disabled = false;
  } catch (e) { if (CMP === yo && $('cmpI')) $('cmpI').innerHTML = '<p>No pude dibujar el comprobante: ' + esc(e.message || e) + '</p>' }
}
async function compManda() {
  const m = CMP, c = m && buscar(m.n), t = $('cmpT') ? $('cmpT').value.trim() : ''; if (!c || !m.png) return;
  if (esMovil() && navigator.canShare && navigator.canShare({ files: [m.png], text: t })) {
    // Copiar y compartir en el mismo toque: el iPhone rechaza el menú si pasa tiempo entre medio.
    try { navigator.clipboard.writeText(t).catch(() => {}) } catch (e) {}
    try { await navigator.share({ files: [m.png], text: t }) } catch (e) { if (!e || e.name !== 'AbortError') toast('No se pudo abrir Compartir. Usa "Ver comprobante completo".', 6000); return }
    return compPregunta(m.n, 'Si el mensaje no salió bajo la imagen, pégalo en el chat: ya está copiado.');
  }
  let ok = false; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': m.png })]); ok = true } catch (e) {}
  if (!ok) { const a = document.createElement('a'); a.href = URL.createObjectURL(m.png); a.download = m.png.name; document.body.appendChild(a); a.click(); a.remove() }
  enviarTexto(telCot(c), t, true);
  compPregunta(m.n, ok ? `La imagen ya está copiada: en el chat, pégala con ${teclaPegar()} y envía.` : 'Este navegador no deja copiar la imagen: quedó en tus descargas. Adjúntala en el chat.');
}
function compPregunta(n, nota) {
  const c = buscar(n); if (!c) return;
  ventana(`${cabV(c)}<p style="margin:0 0 6px;font-weight:700;font-size:18px">¿Ya enviaste el comprobante?</p><p style="margin:0 0 6px">${nota}</p>
  <button class="btn gr" onclick="compPon(${n},hoyISO())">Sí, ya lo envié</button><button class="btn sl" onclick="compEnviar(${n})">Abrirlo de nuevo</button>
  <button class="btn sl" style="color:var(--gris)" onclick="cierraV()">Todavía no</button>`);
}
function compPon(n, f) {
  const c = buscar(n); if (!c || !c.venta) return;
  if (f) c.venta.compEnv = f; else delete c.venta.compEnv;
  guardar('cot/' + n, c); if (Q && Q.num === n) Q = copia(c);
  cierraV(); if (VISTA === 'ventas') pintaVentas(); else if (VISTA === 'comprobante') PINTA.comprobante();
  toast(`Orden ${c.venta.orden}: ${f ? 'comprobante enviado' : 'comprobante por enviar'}`);
}

// ---------- Pedido web pagado: a venta en un paso ----------
// Hace lo mismo que "Pasar a cotización" y LISTO, y abre la venta con cliente, pago y envío ya puestos. Charlie revisa y confirma.
function pwAVenta(id) {
  const p = PW.find(x => x.id === id); if (!p || p.estado !== 'Nuevo') return;
  pedidoACot(p, { pedidoWeb: p.id });
  if (!Q.grupos.length) { ir('editar'); return toast('El pedido llegó sin productos: agrégalos y presiona LISTO.', 5000) }
  prepDC(Q); Q.num = sigCot(); Q.fecha = hoyISO(); Q.valida = masDias(Q.fecha, AJ().validez);
  guardarQ(); abrirVenta(); toast(`Pedido ${p.id}: revisa los datos y confirma la venta. Después envías el comprobante.`, 6000);
}

// ---------- Inicio ----------
{ const _p = pendientes; pendientes = function () {
  const G = _p(), C = COTS(), bt = (t, fn, k = '') => `<button class="${k}" onclick="${fn}">${t}</button>`, sub = (...x) => x.map(limpio).filter(Boolean).join(' · '), cuando = c => 'pagó ' + haceDias(diasA(pagoFe(c)));
  // Los pedidos pagados van directo a venta; los demás siguen igual.
  const web = G.find(g => g.t === 'Pedidos nuevos de la tienda');
  if (web) web.L.forEach(x => { if (x.pg) x.b = x.b.replace(/pwACot\(/, 'pwAVenta(').replace('Pasar a cotización', 'Pasar a venta') });
  const L = [...C.filter(pagadaSinVenta).map(c => ({ t: nomCot(c) || 'N° ' + c.num, m: fmt(pagoCot(c).monto), s: sub('Cotización N° ' + c.num, vehTxt(c.vehiculo), cuando(c)), n: '<b>Ya pagó y falta pasarla a venta.</b> Al confirmarla se crea la orden y su comprobante.', pg: true, b: bt('Pasar a venta', `abrirNum(${c.num});abrirVenta()`, 'pgo') })),
    ...C.filter(c => esVenta(c) && faltaComp(c)).sort((a, b) => a.venta.orden - b.venta.orden).map(c => ({ t: compNom(c), m: fmt(totVenta(c).total), s: sub('Orden ' + c.venta.orden, vehTxt(c.vehiculo), cuando(c), c.venta.factura ? 'pide factura' : ''),
      b: bt('Enviar comprobante', `compEnviar(${c.num})`, 'cwwa') + bt('Ya lo envié', `compPon(${c.num},hoyISO())`) }))];
  if (L.length) G.splice(web ? 1 : 0, 0, { c: 'v', t: 'Enviar comprobante', ver: "ir('ventas')", L, x: '' });
  return G } }

// ---------- Ventas y comprobante ----------
const compBtn = c => pagado(c) ? `<button class="cwwa" onclick="compEnviar(${c.num})">${c.venta.compEnv ? 'Comprobante enviado ✓ ' + dmy(c.venta.compEnv).slice(0, 5) : 'Enviar comprobante'}</button>` : '';
{ const _d = detalleVenta; detalleVenta = function (c, ...r) { return _d(c, ...r).replace('<p class="lab">Documentos</p><div class="acts">', x => x + compBtn(c)) } }
{ const _c = PINTA.comprobante; PINTA.comprobante = async () => { const n = Q.num; await _c(); const b = document.querySelector('#view .side .ban.ok'); if (VISTA !== 'comprobante' || !Q || Q.num !== n || !b || !pagado(Q) || $('cmpP')) return;
  b.insertAdjacentHTML('afterend', `<button class="btn ${Q.venta.compEnv ? 'sl' : 'gr'}" id="cmpP" style="margin:0 0 10px" onclick="compEnviar(${n})">${Q.venta.compEnv ? 'Comprobante enviado el ' + dmy(Q.venta.compEnv) : 'Enviar comprobante por WhatsApp'}</button>`) } }

if (VISTA === 'inicio' || VISTA === 'ventas') PINTA[VISTA]();
