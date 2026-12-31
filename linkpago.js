'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Link de pago en la cotización (archivo agregado)
// - Interruptor "Incluir link de pago" (apagado; se enciende cuando se necesita) al armar la cotización y antes de enviarla.
// - "Enviar cotización por WhatsApp": un solo mensaje. La vista previa del link es la imagen de la cotización.
//   Sin link (contra entrega o desactivado) van la imagen y el texto, como antes.
// - El link va al final del mensaje de WhatsApp. Abre /pagar: el cliente elige calidad, comuna y dirección, y paga en Mercado Pago.
// - Cuando paga, la planilla deja la cotización como venta pagada (Tienda.gs, cotVendida_). Aquí se cuida de no pisarla.
// =====================================================================
const LINK_BASE = 'https://ringsheim-cotizador.pages.dev/pagar/';
const claveLink = () => [...crypto.getRandomValues(new Uint8Array(14))].map(x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');
const pagadaWeb = q => !!(q.pedidoWeb && typeof pagoRef === 'function' && pagoRef(q.pedidoWeb));
const linkPuede = q => !(q.venta && q.venta.orden) && !(q.despacho && q.despacho.tipo === 'Contra entrega') && !pagadaWeb(q);
// Parte apagado. Una cotización antigua que ya tiene su clave (q.tk) sigue con su link: pudo haberse enviado al cliente.
const linkOn = q => (q.linkPago === true || (q.linkPago == null && !!q.tk)) && linkPuede(q);
const linkDe = q => q.num && q.tk && linkOn(q) && totales(q).hay && !(q.valida && q.valida < hoyISO()) ? LINK_BASE + q.num + '-' + q.tk + '?v=' + verCot(q) : '';

// La clave del link se crea al guardar la cotización (una sola vez).
{ const _l = listo; listo = function () { if (!Q.tk && linkOn(Q)) Q.tk = claveLink(); _l() } }
// Una copia es otra cotización: lleva su propio link.
{ const _d = duplicar; duplicar = function (q) { q = copia(q); delete q.tk; delete q.linkPago; delete q.anuladaMp; delete q.enPlanilla; _d(q) } }
{ const _t = textoWA; textoWA = function (q) { const u = linkDe(q); return _t(q) + (u ? `\n\n*${totales(q).unico ? 'Paga aquí con Mercado Pago' : 'Elige tu calidad y paga aquí'}:*\n${u}` : '') } }
{ const _w = waCot; waCot = function (abrir) { _w(abrir); if (linkDe(Q) && PEND['cot/' + Q.num]) toast('Ojo: la cotización aún no se guarda en la planilla. El link funciona cuando diga "Guardado en tu planilla".', 7000) } }

function linkCaja(donde) {
  const p = linkPuede(Q), on = donde === 'vista' ? !!linkDe(Q) : linkOn(Q), u = donde === 'vista' ? linkDe(Q) : '';
  // Lo único que necesita el link es el precio de venta. El costo del proveedor se anota cuando llegue.
  const sinPrecio = donde === 'vista' && !totales(Q).hay;
  const nota = p && sinPrecio ? 'Falta el precio de venta: toca Editar y escríbelo. El costo del proveedor no es necesario.' : !p ? (pagadaWeb(Q) ? 'El cliente ya pagó este pedido en la tienda.' : 'No va en contra entrega: el cliente paga al recibir.')
    : on ? 'Va al final del WhatsApp. El cliente elige, pone su dirección y paga con Mercado Pago.' : 'Apagado: el WhatsApp sale sin link. Enciéndelo si el cliente va a pagar por Mercado Pago.';
  return `<div class="dtsw" id="lkbox"><div><b>Incluir link de pago</b><small style="display:block">${nota}${u ? ` <a href="${esc(u)}" target="_blank" rel="noopener" style="color:var(--rojo);font-weight:700">Ver la página del cliente</a>` : ''}</small></div>${p ? `<button type="button" class="tog ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="Incluir link de pago" onclick="linkCambia('${donde}')"></button>` : ''}</div>`;
}
function linkCambia(donde) {
  if (donde !== 'vista') { Q.linkPago = !linkOn(Q); $('lkbox').outerHTML = linkCaja(donde); return }
  if (linkDe(Q)) Q.linkPago = false;
  else { if (!totales(Q).hay) return toast('Para crear el link falta el precio de venta. El costo del proveedor lo puedes anotar después.', 6000);
    if (Q.valida && Q.valida < hoyISO()) return toast('Esta cotización está vencida. Duplícala para mandar una vigente.', 5000); Q.linkPago = true; if (!Q.tk) Q.tk = claveLink() }
  guardarQ(); $('lkbox').outerHTML = linkCaja(donde); prepLink();
}
{ const _e = PINTA.editar; PINTA.editar = () => { _e(); if (Q.venta && Q.venta.orden) return; const t = $('tbox'); if (t) t.insertAdjacentHTML('beforebegin', linkCaja('editar')) } }
// Al elegir o quitar "Contra entrega" se repinta toda la pantalla, y con ella este interruptor.
{ const _v = PINTA.vista; PINTA.vista = () => { const r = _v(); const d = document.querySelector('#view .side');
  if (d) d.insertAdjacentHTML('afterbegin', `<p class="lab" style="margin-top:0">Enviar al cliente</p>${Q.venta && Q.venta.orden ? '' : '<div style="margin-bottom:8px">' + linkCaja('vista') + '</div>'}
   <button class="btn gr" style="margin-top:0" id="envT" onclick="enviarTodo()">Enviar imagen y texto por WhatsApp</button>
   <p class="hint" id="envN" style="text-align:left;margin:6px 0 14px"></p>`);
  pintaEnviar(); const q = Q; r.then(() => { if (Q === q && VISTA === 'vista') prepLink() });
  return r } }

// ---------- Imagen y texto en un solo envío ----------
// Celular: menú Compartir con la imagen y el mensaje. Algunas versiones de WhatsApp botan el mensaje, por eso también queda copiado.
// Computador: copia la imagen y abre el chat con el mensaje escrito (el navegador no puede adjuntar archivos en WhatsApp).
const esMovil = () => /iPhone|iPad|Android/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const teclaPegar = () => /Mac/.test(navigator.userAgent) ? 'Cmd + V' : 'Ctrl + V';
// Con la cotización como vista previa del link, el texto no repite lo que ya sale en la imagen: una línea y el link.
function textoLink(q) {
  const T = totales(q);
  return `${['Cotización N° ' + q.num, T.unico ? 'Total ' + fmt(T.total) : '', 'Válida hasta ' + dmy(q.valida).slice(0, 5)].filter(Boolean).join(' · ')}\n\n*${T.unico ? 'Paga aquí con Mercado Pago' : 'Elige tu calidad y paga aquí'}:*\n${linkDe(q)}`;
}
// Bajo una imagen WhatsApp acepta cerca de 1.000 caracteres: si el mensaje es más largo va resumido, para que nunca se corte el link.
function textoPie(q) {
  const t = textoWA(q); if (t.length <= 1000) return t;
  const T = totales(q), u = linkDe(q), v = q.vehiculo || {};
  return `*FRENOS RINGSHEIM*\nCotización N° ${q.num}\n${[vehTxt(v), v.patente].filter(Boolean).join(' · ').slice(0, 120)}\n\n${T.unico ? `*TOTAL: ${fmt(T.total)}*\n` : ''}El detalle va en la imagen. Válida hasta ${dmy(q.valida)}.${u ? `\n\n*${T.unico ? 'Paga aquí con Mercado Pago' : 'Elige tu calidad y paga aquí'}:*\n${u}` : ''}`;
}
// ---------- La cotización como vista previa del link ----------
// Un solo mensaje: WhatsApp muestra arriba la imagen de la cotización (vista previa del link) y debajo el texto corto con el link.
// La imagen va en un cuadrado para que WhatsApp la muestre completa, sin cortarla. IMGOK: versión ya subida de cada cotización.
let IMGOK = LS.get('rs-imglink', {}), IMGEST = '';
const verCot = q => { let h = 5381; for (const c of cotHTML(q)) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36).padStart(6, '0') };
async function cuadrado(png) {
  const url = URL.createObjectURL(png), im = new Image(); await new Promise((ok, ko) => { im.onload = ok; im.onerror = ko; im.src = url });
  const L = 1080, M = 20, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = L; x.fillStyle = '#dfe2e6'; x.fillRect(0, 0, L, L);
  const e = Math.min((L - 2 * M) / im.width, (L - 2 * M) / im.height), w = im.width * e, h = im.height * e; x.imageSmoothingQuality = 'high'; x.drawImage(im, (L - w) / 2, (L - h) / 2, w, h); URL.revokeObjectURL(url);
  return c.toDataURL('image/jpeg', 0.86).split(',')[1];
}
const linkListo = q => !!linkDe(q) && IMGOK[q.num] === q.tk + verCot(q);
function pintaEnviar() {
  const b = $('envT'), n = $('envN'); if (!b) return; const link = !!linkDe(Q), espera = link && !linkListo(Q) && IMGEST !== 'error';
  b.disabled = espera; b.style.opacity = espera ? .6 : 1; b.textContent = espera ? 'Preparando la imagen del link…' : linkListo(Q) ? 'Enviar cotización por WhatsApp' : 'Enviar imagen y texto por WhatsApp';
  n.innerHTML = espera ? 'Tarda unos segundos.' : linkListo(Q) ? 'Se abre el chat con el mensaje listo. Espera a que aparezca la imagen de la cotización y envía.'
    : (link ? 'No se pudo preparar la imagen del link. <a href="#" onclick="prepLink();return false" style="color:var(--rojo);font-weight:700">Reintentar</a>. ' : '') + (esMovil() ? 'Elige WhatsApp y al cliente. La imagen va con el mensaje debajo.' : 'Se abre el chat con el mensaje escrito. Pega la imagen con ' + teclaPegar() + ' y envía.');
}
async function prepLink() {
  IMGEST = ''; pintaEnviar(); if (!linkDe(Q) || linkListo(Q) || !ARCH.png) return;
  const q = Q, num = q.num, tk = q.tk, v = verCot(q), url = 'cotizacion/' + num + '-' + tk + '-' + v + '.jpg';
  try {
    await apiT('guardarImagenCot', tk, v, await cuadrado(ARCH.png));
    // Se pide una vez para que quede guardada en Cloudflare: así WhatsApp la recibe al instante.
    const r = await fetch(url); if (!/jpeg/.test(r.headers.get('content-type') || '')) throw new Error('Sin imagen');
    IMGOK[num] = tk + v; LS.set('rs-imglink', IMGOK);
  } catch (e) { if (Q === q) IMGEST = 'error' }
  if (Q === q) pintaEnviar();
}
async function enviarTodo() {
  if (linkListo(Q)) {
    enviarTexto(Q.telefono, textoLink(Q), true);
    toast('Espera a que aparezca la imagen de la cotización en el chat y envía.' + (PEND['cot/' + Q.num] ? ' Ojo: el link funciona cuando arriba diga "Guardado en tu planilla".' : ''), 7000); return;
  }
  if (!listoArch()) return;
  const t = textoPie(Q), f = ARCH.png, tel = Q.telefono, q0 = Q.num;
  const falta = linkDe(Q) && PEND['cot/' + Q.num] ? ' Ojo: el link funciona cuando arriba diga "Guardado en tu planilla".' : '';
  if (esMovil() && navigator.canShare && navigator.canShare({ files: [f], text: t })) {
    // Copiar y compartir en el mismo toque, sin esperar: el iPhone rechaza el menú si pasa tiempo entre medio.
    let copiado = Promise.resolve(false); try { copiado = navigator.clipboard.writeText(t).then(() => true, () => false) } catch (e) {}
    let fallo = false;
    try { const c = navigator.share({ files: [f], text: t }); copiado.then(ok => fallo || toast((ok ? 'Si el mensaje no aparece bajo la imagen, pégalo ahí: ya está copiado.' : 'Revisa que el mensaje aparezca bajo la imagen.') + falta, 9000)); await c; waAnota(q0, 'Le enviaste la cotización') }
    catch (e) { fallo = true; if (e && e.name === 'AbortError') $('toast').classList.remove('on'); else toast('No se pudo abrir Compartir. Usa los botones de abajo: imagen y texto por separado.', 7000) }
    return;
  }
  let ok = false; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': f })]); ok = true } catch (e) {}
  if (!ok) descargar('png');
  enviarTexto(tel, t, true);
  toast((ok ? 'Imagen copiada. En el chat, pégala con ' + teclaPegar() + ' y envía.' : 'Este navegador no deja copiar la imagen: quedó en tus descargas. Adjúntala en el chat.') + falta, 9000);
}

// Si el cliente pagó mientras este equipo tenía una copia antigua, manda la venta de la planilla: nunca se pisa.
{ const _s = subirUno; subirUno = async function (k, v) {
  if (k.startsWith('cot/') && v.tk && (v.enPlanilla || v.srvAct)) {
    let s = null; try { s = await api('abrirCotizacion', v.num) } catch (e) { if (!/No encontr/.test(e.message)) throw e }
    const V = s && s.tk === v.tk && s.venta;
    if (V && V.auto && !(v.venta && String(v.venta.mpId) === String(V.mpId)) && v.anuladaMp !== String(V.mpId)) {
      s.num = v.num; s.upd = v.upd; s.enPlanilla = true; if (PEND[k]) PEND[k] = Object.assign(s, { upd: PEND[k].upd }); v.upd = s.upd; DB.r[k] = s; LS.set('rs-datos', DB.r);
      if (Q && Q.num === v.num) { Q = null; if (['vista', 'editar', 'venta', 'comprobante'].includes(VISTA)) ir('ventas') }
      toast(`El cliente ya pagó la N° ${v.num}: quedó como orden ${V.orden}. Tu cambio no se aplicó.`, 9000); return;
    }
  }
  await _s(k, v);
  if (k.startsWith('cot/')) { if (DB.r[k]) DB.r[k].enPlanilla = true; if (Q && Q.num === v.num) Q.enPlanilla = true }
} }
// Anular una venta que creó un pago: se anota para que ese mismo pago no la vuelva a crear.
{ const _a = anularVenta; anularVenta = function () { const V = Q.venta || {}; if (V.mpId) Q.anuladaMp = String(V.mpId); _a() } }

// ---------- Ajustes: datos para transferencia ----------
// Los ve el cliente en la página de pago al tocar "Prefiero pagar por transferencia". Se guardan en la planilla (Ajustes), nunca en el código.
const TRF = [['banco', 'Banco'], ['tipo', 'Tipo de cuenta'], ['numero', 'N° de cuenta', 'numeric'], ['nombre', 'Nombre del titular'], ['rut', 'RUT'], ['correo', 'Correo para el comprobante (opcional)', 'email']];
const trfDatos = () => { try { return JSON.parse(AJ().transferencia || '{}') || {} } catch (e) { return {} } };
{ const _a = PINTA.ajustes; PINTA.ajustes = () => { _a(); const b = document.querySelector('#view .btn.red'); if (!b) return; const t = trfDatos();
  b.insertAdjacentHTML('afterend', `<div style="margin-top:14px"><p class="lab">Datos para transferencia</p><p class="hint" style="text-align:left;margin-top:0">El cliente los ve en la página de pago al tocar "Prefiero pagar por transferencia". Si los dejas vacíos, ese botón le abre tu WhatsApp.</p>
   ${TRF.map(([k, n, m]) => `<div class="f" style="margin-top:8px"><small>${n}</small><input id="trf_${k}" value="${esc(t[k] || '')}" autocomplete="off" maxlength="80" ${m ? `inputmode="${m}"` : ''}></div>`).join('')}
   <button class="btn red" id="trf_g" onclick="guardaTrf()">GUARDAR DATOS DE TRANSFERENCIA</button></div>`) } }
async function guardaTrf() {
  const t = {}; for (const [k] of TRF) t[k] = $('trf_' + k).value.trim();
  const vacio = Object.values(t).every(x => !x), falta = TRF.slice(0, 5).find(([k]) => !t[k]);
  if (!vacio && falta) return toast('Falta: ' + falta[1]);
  const b = $('trf_g'); b.disabled = true; b.textContent = 'Guardando…';
  try { DB.r.aj = limpiaAj(await api('guardarAjustes', { transferencia: vacio ? '' : JSON.stringify(t) })); LS.set('rs-datos', DB.r); toast(vacio ? 'Datos borrados. El botón vuelve a abrir WhatsApp.' : 'Datos guardados. Ya salen en la página de pago.', 5000) }
  catch (e) { toast('No se pudo guardar: ' + (e.message === 'RED' ? 'sin conexión' : e.message), 6000) }
  b.disabled = false; b.textContent = 'GUARDAR DATOS DE TRANSFERENCIA';
}
