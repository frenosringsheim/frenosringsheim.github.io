'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Documentos (archivo agregado)
// - pagado(q): la venta está pagada (transferencia/efectivo, o link de pago con el pago de Mercado Pago recibido).
// - selloHTML(q): timbre "PAGADO" tipo marca de agua en la orden de venta.
// - etiqueta(n): etiqueta de despacho 10 x 15 cm (la medida de Blue Express) en PDF, para imprimir y pegar en la caja.
// =====================================================================
const TIENDA_WA = '+56 9 8746 2153';

function pagoMPDe(q) { return typeof pagoRef === 'function' && typeof refVenta === 'function' ? pagoRef(refVenta(q)) : null }
function pagado(q) {
  const V = q && q.venta; if (!V || !V.orden || !V.pago || V.pago === 'Pendiente') return false;
  if (V.pago === 'Link de pago') return num(V.recibido) > 0 || !!pagoMPDe(q);
  return true;
}
function selloHTML(q) {
  if (!pagado(q)) return '';
  const V = q.venta, mp = pagoMPDe(q);
  const f = mp && mp.fecha ? dmy(String(mp.fecha).slice(0, 10)) : dmy(V.fecha);
  const como = V.pago === 'Link de pago' ? 'Mercado Pago' : V.pago;
  return `<div class="sello"><b>PAGADO</b><small>${esc(f)} · ${esc(como)}</small></div>`;
}

// ---------- Código de barras Code 128 (B) para el N° de seguimiento ----------
const C128 = '212222,222122,222221,121223,121322,131222,122213,122312,132212,221213,221312,231212,112232,122132,122231,113222,123122,123221,223211,221132,221231,213212,223112,312131,311222,321122,321221,312212,322112,322211,212123,212321,232121,111323,131123,131321,112313,132113,132311,211313,231113,231311,112133,112331,132131,113123,113321,133121,313121,211331,231131,213113,213311,213131,311123,311321,331121,312113,312311,332111,314111,221411,431111,111224,111422,121124,121421,141122,141221,112214,112412,122114,122411,142112,142211,241211,221114,413111,241112,134111,111242,121142,121241,114212,124112,124211,411212,421112,421211,212141,214121,412121,111143,111341,131141,114113,114311,411113,411311,113141,114131,311141,411131,211412,211214,211232,2331112'.split(',');
function barrasSVG(txt, alto) {
  const t = String(txt).replace(/[^\x20-\x7e]/g, ''); if (!t) return '';
  const cod = [104]; for (const ch of t) cod.push(ch.charCodeAt(0) - 32);
  let suma = 104; for (let i = 1; i < cod.length; i++) suma += cod[i] * i; cod.push(suma % 103, 106);
  let x = 10, r = ''; // 10 módulos de margen
  for (const c of cod) { const p = C128[c]; for (let i = 0; i < p.length; i++) { const w = +p[i]; if (i % 2 === 0) r += `<rect x="${x}" y="0" width="${w}" height="${alto}"/>`; x += w } }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x + 10} ${alto}" preserveAspectRatio="none" style="width:100%;height:${alto}px;display:block">${r}</svg>`;
}

function etiquetaHTML(q) {
  const V = q.venta || {}, v = q.vehiculo || {};
  const tipo = q.despacho && q.despacho.tipo === 'Punto Blue Express' ? 'RETIRO EN PUNTO BLUE EXPRESS' : q.despacho && q.despacho.tipo === 'Contra entrega' ? 'CONTRA ENTREGA' : 'DESPACHO A DOMICILIO';
  const cobrar = q.despacho && q.despacho.tipo === 'Contra entrega' && !pagado(q);
  const seg = String(V.seguimiento || '').trim();
  return `<div class="et" id="qq">
  <div class="eth"><img src="img/logo.png"><div><b>ORDEN N° ${esc(V.orden)}</b><small>${dmy(V.fecha)}${q.pedidoWeb ? ' · Pedido ' + esc(q.pedidoWeb) : ''}</small></div></div>
  <div class="etp">${tipo}</div>
  <div class="etd"><small>DESTINATARIO</small>
   <b class="etn">${esc(V.nombre || q.cliente || 'Cliente')}</b>
   <p class="edir">${esc(V.direccion || (q.despacho && q.despacho.direccion) || '')}</p>
   <p class="etel">Tel. ${esc(V.tel || q.telefono || '—')}${V.rut ? ' · RUT ' + esc(V.rut) : ''}</p></div>
  <div class="etg"><div><small>CONTENIDO</small><b>Repuestos de freno</b></div><div><small>BULTOS</small><b>1</b></div><div><small>${cobrar ? 'COBRAR AL ENTREGAR' : 'PAGO'}</small><b${cobrar ? ' style="color:#c8102e"' : ''}>${cobrar ? fmt(totVenta(q).total) : pagado(q) ? 'PAGADO' : 'Por confirmar'}</b></div></div>
  ${seg ? `<div class="etb"><small>N° DE SEGUIMIENTO BLUE EXPRESS</small>${barrasSVG(seg, 62)}<b>${esc(seg)}</b></div>` : `<div class="etb"><small>ORDEN</small>${barrasSVG('RS' + V.orden, 52)}<b>RS${esc(V.orden)}</b></div>`}
  <div class="etr"><small>REMITENTE</small><b>FRENOS RINGSHEIM</b><span>WhatsApp ${TIENDA_WA} · www.frenosringsheim.cl</span>${v.patente || vehTxt(v) ? `<span>Ref.: ${esc([vehTxt(v), v.patente].filter(Boolean).join(' · '))}</span>` : ''}</div>
 </div>`;
}

let ETQ = null;
async function etiqueta(n) {
  const c = typeof abrirNum === 'function' ? (abrirNum(n), Q) : null; if (!c || !c.venta) return toast('No encontré la venta');
  toast('Preparando etiqueta…');
  try {
    $('qbox').innerHTML = etiquetaHTML(c);
    await Promise.all([cargarLibs(), ...[...$('qbox').querySelectorAll('img')].map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r }))]);
    if (document.fonts) await Promise.all(["800 30px 'Barlow Condensed'", "700 20px 'Barlow Condensed'", "600 16px Barlow", "400 13px Barlow"].map(f => document.fonts.load(f).catch(() => {})));
    const cv = await html2canvas($('qq'), { scale: 3, backgroundColor: '#ffffff', logging: false });
    $('qbox').innerHTML = '';
    const { jsPDF } = window.jspdf; const pdf = new jsPDF({ unit: 'mm', format: [100, 150], orientation: 'portrait' });
    pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 100, 150);
    const nom = 'Etiqueta-Orden-' + c.venta.orden + '.pdf';
    ETQ = { file: new File([pdf.output('blob')], nom, { type: 'application/pdf' }), img: cv.toDataURL('image/jpeg', 0.9) };
    verEtiqueta(c.venta.orden);
  } catch (e) { $('qbox').innerHTML = ''; toast('No pude armar la etiqueta: ' + (e.message || e), 6000) }
}
function verEtiqueta(orden) {
  let m = $('etqm'); if (!m) { m = document.createElement('div'); m.id = 'etqm'; document.body.appendChild(m) }
  m.innerHTML = `<div class="etqb"><p class="lab" style="margin-top:0">Etiqueta 10 x 15 cm · Orden ${esc(orden)}</p><img src="${ETQ.img}" alt="Etiqueta">
   <div class="g2"><button class="btn red" onclick="etqAccion('compartir')">Compartir / Imprimir</button><button class="btn sl" onclick="etqAccion('bajar')">Descargar PDF</button></div>
   <p class="hint" style="text-align:left">Al imprimir, elige tamaño de papel 10 x 15 cm (4 x 6") y escala 100 %.</p>
   <button class="btn sl" onclick="$('etqm').remove()">Cerrar</button></div>`;
}
async function etqAccion(a) {
  if (!ETQ) return;
  if (a === 'compartir' && navigator.canShare && navigator.canShare({ files: [ETQ.file] })) { try { await navigator.share({ files: [ETQ.file], title: ETQ.file.name }); return } catch (e) { if (e.name === 'AbortError') return } }
  const u = URL.createObjectURL(ETQ.file);
  if (a === 'compartir') { window.open(u, '_blank'); return }
  const x = document.createElement('a'); x.href = u; x.download = ETQ.file.name; document.body.appendChild(x); x.click(); x.remove();
}
