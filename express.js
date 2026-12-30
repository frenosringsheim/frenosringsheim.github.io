'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Etiqueta del domicilio express (archivo agregado)
// - Es la etiqueta 10 x 15 cm para el repartidor: dirección, comuna y teléfono grandes, un QR que abre
//   la dirección en Google Maps y otro que abre el WhatsApp de la tienda.
// - Se imprime en una térmica, que solo hace negro o nada: por eso todo va en negro puro, con img/logo-termico.png.
// - Las demás etiquetas siguen en docs.js. etqGenerar (docs.js) llama a etqExpress cuando la venta es express.
// =====================================================================

// Separa "calle" y "comuna" de la dirección escrita. La comuna escrita manda; si no hay, vale la del despacho.
function partesDir(txt, d) {
  d = d || {};
  const s = String(txt || '').replace(/^(Domicilio express|Contra entrega|A domicilio) · /, '').split(',').map(x => x.trim()).filter(Boolean);
  const ult = () => s[s.length - 1] || '', com = t => comunaDe(t);
  let c = null;
  while (s.length > 1 && /^(chile|(región|region|r\.?\s?m\.?$).*)$/i.test(ult())) s.pop();
  if (s.length > 1 && ckey(ult()) === ckey('Santiago') && com(s[s.length - 2])) s.pop();
  while (s.length > 1 && com(ult()) && (!c || c.k === com(ult()).k)) c = com(s.pop());
  if (s.length === 1 && com(ult())) c = com(s.pop()); // solo la comuna: así llegan los pedidos de la tienda
  if (!c && s.length) { // "El Roble 551 Quilicura", sin coma
    const p = ult().split(/\s+/);
    for (let i = Math.max(1, p.length - 4); i < p.length && !c; i++) {
      const x = com(p.slice(i).join(' ')); if (x && /\d/.test(p.slice(0, i).join(' '))) { c = x; s[s.length - 1] = p.slice(0, i).join(' ') }
    }
  }
  return { calle: s.join(', '), comuna: c ? c.n : String(d.comuna || '').trim() };
}
// Para el mapa va solo calle y número: el depto o la torre confunden a Google Maps.
function urlMapa(p) {
  const calle = p.calle.replace(/^(.*?\d.*?)[\s,]+(?:edificio\s|(?:depto|dpto|departamento|dept|torre|block|bloque|casa|oficina|of|local|piso|#)[\s.°]*(?:[a-z](?![a-záéíóúñ])|\w*\d)).*$/i, '$1');
  const q = [calle, p.comuna].filter(Boolean).join(', ').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q).replace(/%20/g, '+');
}
// QR como imagen. ancho = lado máximo en la etiqueta; cada cuadrito mide medios puntos exactos para que salga nítido.
function qrImg(txt, ancho) {
  const q = qrcode(0, 'M'); q.addData(txt); q.make();
  const n = q.getModuleCount(), m = Math.max(1.5, Math.floor(ancho / n * 2) / 2), z = m * 4;
  const cv = document.createElement('canvas'); cv.width = cv.height = n * z;
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, n * z, n * z); x.fillStyle = '#000';
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(j * z, i * z, z, z);
  return `<img src="${cv.toDataURL('image/png')}" style="width:${n * m}px">`;
}
let QRLIB = null;
const cargarQR = () => window.qrcode ? Promise.resolve() : QRLIB || (QRLIB = new Promise((ok, mal) => {
  const s = document.createElement('script'); s.src = 'lib/qrcode.js'; s.onload = ok; s.onerror = () => { QRLIB = null; s.remove(); mal(new Error('sin internet para el QR')) }; document.head.appendChild(s) }));

// Estilos dentro de la misma etiqueta: html2canvas vuelve a pedir app.css al dibujar y, recién publicada una versión, podía recibir la anterior.
// Negro puro para la térmica y 2,5 mm libres al borde. --k achica los textos si no caben.
const CSS_EXPRESS = `
.etx{width:400px;height:600px;box-sizing:border-box;padding:10px;background:#fff}
.etx .et{width:380px;height:580px;color:#000;border-color:#000}
.etx .et small,.etx .et .eth div small,.etx .et .etr span,.etx .et .etco{color:#000}
.etx .et small{font-size:11.5px}.etx .et .eth div small{font:600 12px Barlow}
.etx .et .etr span{font-size:12.5px;font-weight:600}.etx .et .etco{font-weight:600;font-size:13px}
.etx .et .eth{padding:10px 12px}.etx .et .eth img{width:204px}
.etx .et .etp{background:#000}
.etx .etd{--k:1;padding:9px 12px 8px;overflow:hidden}
.etx .etn{font-size:calc(27px*var(--k));margin-top:2px}
.etx .edir{font-size:calc(31px*var(--k));line-height:1.05;margin-top:0;font-weight:800}
.etx .fila{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-top:calc(6px*var(--k))}
.etx .com{display:block;font:800 calc(42px*var(--k))/1 'Barlow Condensed';text-transform:uppercase}
.etx .etel{font:800 calc(31px*var(--k))/1 'Barlow Condensed';margin:calc(11px*var(--k)) 0 0;white-space:nowrap}
.etx .etno{margin-top:calc(8px*var(--k));padding:4px 8px;font-size:max(13px,calc(15px*var(--k)))}
.etx .etco{margin-top:5px}
.etx .qm{text-align:center;flex:none}.etx .qm img,.etx .qo img{display:block;image-rendering:pixelated}
.etx .qm b{display:block;font:700 12.5px/1.1 'Barlow Condensed';letter-spacing:.03em;margin-bottom:5px}
.etx .etg div{padding:5px 10px}
.etx .qo{display:flex;align-items:center;gap:16px;padding:9px 12px;border-bottom:2px solid #000}
.etx .qo b{display:block;font:800 23px/1.1 'Barlow Condensed'}.etx .qo span{display:block;font:600 14px/1.3 Barlow;margin-top:4px}
.etx .etr{padding:6px 12px 7px}
.etx .lc{margin-top:calc(9px*var(--k))}
.etx .qo b.wa{font-size:35px;line-height:1;margin-top:5px;white-space:nowrap}.etx .qo span{font-size:15px}
.etx .fila>div:first-child{min-width:0;flex:1}.etx .qm img{margin:auto}.etx .edir,.etx .etn,.etx .etno{overflow-wrap:break-word}.etx .etr .ref{white-space:nowrap;overflow:hidden}
`;
function etqExpressHTML(q) {
  const V = q.venta || {}, v = q.vehiculo || {}, d = etqDatos(q), p = partesDir(d.dir, q.despacho);
  const comp = V.nombre || q.cliente || '', otro = comp && norm(comp) !== norm(d.nombre);
  const ref = [vehTxt(v), v.patente].filter(Boolean).join(' · ');
  // Con nota u otro comprador hay menos alto: el QR del mapa sube al lado del nombre.
  const nom = `<small>ENTREGAR A</small><b class="etn">${esc(d.nombre || 'Cliente')}</b>`, alto = d.nota || otro;
  return `<div class="etx" id="qq"><style>${CSS_EXPRESS}</style><div class="et">
  <div class="eth"><img src="img/logo-termico.png"><div><b>ORDEN N° ${esc(V.orden)}</b><small>${dmy(V.fecha)}</small></div></div>
  <div class="etp">DOMICILIO EXPRESS</div>
  <div class="etd">${alto ? '' : nom}
   <div class="fila"><div>${alto ? nom : ''}<p class="edir">${esc(p.calle || '—')}</p>${p.comuna ? `<small class="lc">COMUNA</small><b class="com">${esc(p.comuna)}</b>` : ''}<p class="etel">${esc(waBonito(d.tel) || '—')}</p></div>
   ${p.calle ? `<div class="qm"><b>REPARTIDOR:<br>ABRIR EN EL MAPA</b>${qrImg(urlMapa(p), 104)}</div>` : ''}</div>
   ${d.nota ? `<p class="etno">${esc(d.nota)}</p>` : ''}${otro ? `<p class="etco">Compró: ${esc(comp)}</p>` : ''}</div>
  <div class="etg"><div><small>CONTENIDO</small><b>Repuestos de freno</b></div><div><small>BULTOS</small><b>${esc(d.bultos)}</b></div><div><small>PAGO</small><b>${pagado(q) ? 'PAGADO' : 'Por confirmar'}</b></div></div>
  <div class="qo">${qrImg('https://wa.me/' + TIENDA_WA.replace(/\D/g, ''), 88)}<div><b>¿Dudas con tu pedido?</b><span>Escríbenos por WhatsApp:</span><b class="wa">${TIENDA_WA}</b></div></div>
  <div class="etr"><small>REMITENTE</small><b>FRENOS RINGSHEIM</b><span>www.frenosringsheim.cl${q.pedidoWeb ? ' · Pedido ' + esc(q.pedidoWeb) : ''}</span>${ref ? `<span class="ref">Ref.: ${esc(ref)}</span>` : ''}</div>
 </div></div>`;
}
// Achica los textos del destinatario hasta que todo quepa en el marco.
function cabeExpress() {
  const t = document.querySelector('#qq .et'), d = t.querySelector('.etd'), i = d.querySelector('.fila>div');
  const mal = () => t.scrollHeight > t.clientHeight || d.scrollHeight > d.clientHeight || i.scrollWidth > i.clientWidth || d.scrollWidth > d.clientWidth;
  let k = 1; while (mal() && k > .4) { k -= .02; d.style.setProperty('--k', k.toFixed(2)) }
  return !mal();
}
// Deja la etiqueta en negro y blanco puros y arma el PDF.
async function etqExpress(c) {
  await cargarQR();
  $('qbox').innerHTML = etqExpressHTML(c);
  await Promise.all([cargarLibs(), ...[...$('qbox').querySelectorAll('img')].map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r }))]);
  if (document.fonts) await Promise.all(["800 30px 'Barlow Condensed'", "700 20px 'Barlow Condensed'", "600 16px Barlow", "700 15px Barlow"].map(f => document.fonts.load(f).catch(() => {})));
  if (!cabeExpress()) toast('El texto es muy largo: revisa la etiqueta antes de imprimir', 5000);
  const cv = await html2canvas($('qq'), { scale: 4, backgroundColor: '#ffffff', logging: false });
  $('qbox').innerHTML = '';
  const x = cv.getContext('2d'), D = x.getImageData(0, 0, cv.width, cv.height), a = D.data;
  for (let i = 0; i < a.length; i += 4) a[i] = a[i + 1] = a[i + 2] = a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11 < 150 ? 0 : 255;
  x.putImageData(D, 0, 0);
  const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: [100, 150], orientation: 'portrait' }), png = cv.toDataURL('image/png');
  pdf.addImage(png, 'PNG', 0, 0, 100, 150, undefined, 'FAST');
  return { pdf, img: png };
}

// ---------- Revisar la dirección antes de imprimir ----------
// Qué le falta a la dirección para que llegue el repartidor. "Calle 5" o "Pasaje 14" solos no cuentan como número de casa.
function faltaDir(p) {
  const c = p.calle.trim(), f = [], via = /^(?:calle|pasaje|pje|psje|avenida|avda|av|camino|ruta)\.?\s+\d+\w*$/i.test(c);
  if (!/[a-záéíóúñ]{3}/i.test(c)) f.push('la calle');
  if ((!/\d/.test(c) || via) && !/\bs\/?n\b/i.test(c)) f.push('el número');
  if (!p.comuna) f.push('la comuna');
  return f;
}
const sinTipo = t => String(t || '').replace(/^(Domicilio express|Contra entrega|A domicilio) · /, '');
function pintaRevDir() {
  const b = $('etRev'); if (!b) return;
  const p = partesDir($('etD').value, Q.despacho), f = faltaDir(p), lista = f.join(', ').replace(/, ([^,]*)$/, ' y $1');
  b.className = 'etrev' + (f.length ? ' mal' : '');
  b.innerHTML = `<small>${f.length ? '⚠️ Parece que falta ' + lista : 'Revisa la dirección antes de imprimir'}</small>
   <b>${esc(p.calle || 'Sin calle')}</b><b class="c">${esc(p.comuna || 'Sin comuna')}</b>
   ${f.length ? `<a onclick="$('etD').focus()">Corregir dirección</a>` : ''}${p.calle ? `<a href="${esc(urlMapa(p))}" target="_blank" rel="noopener">Ver en el mapa</a>` : ''}`;
  $('etVer').textContent = f.length ? 'Ver etiqueta igual' : 'Está bien, ver etiqueta';
  $('etVer').className = 'btn ' + (f.length ? 'sl' : 'red');
}
{ const _e = etiqueta; etiqueta = function (n) {
  _e(n); const m = $('etqm'); if (!m || !$('etD') || !Q || !esExpress(Q)) return;
  const d = $('etD'), orig = d.value; d.value = sinTipo(orig);
  const b = m.querySelector('.btn.red'); b.id = 'etVer';
  // Si no la cambió, se guarda tal como estaba: "Anotar datos" (ventaweb.js) la compara con la de la venta.
  b.onclick = () => { if (d.value === sinTipo(orig)) d.value = orig; etqGenerar(Q.num) };
  const r = document.createElement('div'); r.id = 'etRev'; b.before(r); d.oninput = pintaRevDir; pintaRevDir();
} }
