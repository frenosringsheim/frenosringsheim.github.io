'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Registro de contacto (archivo agregado)
// - Cada WhatsApp que se abre desde la app para una cotización o venta queda anotado con fecha y hora en su historial (cot.hist, k: 'wa').
// - En una cotización pendiente también cuenta como seguimiento (cot.seguidoF, la misma marca de "Recordar"): deja de salir por escribir DIAS_SEG días, aquí y en el aviso de la mañana.
// - "Ya le escribí" lo anota a mano, para cuando se escribe directo en WhatsApp. "Quitar" lo deshace si al final no se envió.
// =====================================================================
let WACTX = null;
function waAnota(n, t) {
  try {
    const c = buscar(n); if (!c || c.borrado) return;
    const f = hoyISO(), e = { f, h: horaAhora(), k: 'wa', t: t || 'Le escribiste por WhatsApp' }, mia = Q && Q.num === n && Number(Q.upd || 0) === Number(c.upd || 0);
    if (estadoDe(c) === 'Abierta') { if (c.seguidoF && c.seguidoF !== f) e.s = c.seguidoF; c.seguidoF = f }
    // El mismo mensaje el mismo día no se repite: queda la última hora.
    HCAMBIA = H => { const y = H.find(x => x.k === 'wa' && x.f === f && x.t === e.t); if (y && y.s) e.s = y.s; return [...H.filter(x => x !== y), e] };
    guardar('cot/' + n, c); waQ(n, c, mia); return true;
  } catch (e) { console.warn('Contacto:', e) } finally { HCAMBIA = null } // anotar nunca puede impedir que se abra WhatsApp
}
// Si esa misma cotización está abierta, sigue el registro sin avisar que "se guardó en otra ventana".
function waQ(n, c, mia) { if (Q && Q.num === n) { if (c.seguidoF) Q.seguidoF = c.seguidoF; else delete Q.seguidoF; if (mia) Q.upd = c.upd } }
const waHist = c => (c.hist || []).filter(x => x.k === 'wa').pop();
function waUlt(c) {
  const V = c.venta || {}, x = waHist(c), L = [c.seguidoF, V.cobroF, V.compEnv].filter(Boolean).map(f => ({ f: String(f).slice(0, 10), h: '' })); if (x) L.push(x);
  return L.sort((a, b) => a.f + a.h < b.f + b.h ? -1 : 1).pop();
}
function waTxt(c) { const u = waUlt(c); if (!u) return ''; const d = diasA(u.f); return 'Escrito ' + (d === 0 ? 'hoy' + (u.h ? ' ' + u.h : '') : d === 1 ? 'ayer' : d <= 30 ? 'hace ' + d + ' días' : 'el ' + dmy(u.f)) }
const waHoy = c => (waUlt(c) || {}).f === hoyISO();
function waMano(n) { if (waAnota(n, 'Le escribiste')) { waPinta(); toast('Anotado: le escribiste hoy') } }
function waQuita(n) {
  const c = buscar(n), x = c && waHist(c); if (!x) return; const mia = Q && Q.num === n && Number(Q.upd || 0) === Number(c.upd || 0);
  if (c.seguidoF === x.f) { if (x.s) c.seguidoF = x.s; else delete c.seguidoF }
  HCAMBIA = H => H.filter(y => !(y.k === 'wa' && y.f === x.f && y.h === x.h && y.t === x.t)); try { guardar('cot/' + n, c) } finally { HCAMBIA = null }
  waQ(n, c, mia); waPinta(); toast('Listo: ya no figura como escrito');
}
function waPinta() { if (VISTA === 'lista') PINTA.lista() }
// Fila y tarjeta: cuándo se le escribió, o el botón para anotarlo si está esperando que le escribas.
function waFila(c) {
  if (!c) return ''; const t = waTxt(c), v = esVenta(c);
  return (t && !(v && pasoDe(c) === 'entregada' && pagado(c)) ? `<small class="wae${waHoy(c) ? ' hoy' : ''}">${t}</small>` : '') + (!v && porSeguir(c) ? `<button class="wam" onclick="event.stopPropagation();waMano(${c.num})">Ya le escribí</button>` : '');
}
function waPanel(c) {
  const t = waTxt(c), x = waHist(c), u = waUlt(c);
  return t ? `<span class="wae${waHoy(c) ? ' hoy' : ''}">${t}${x && x === u && waHoy(c) ? ` <a onclick="waQuita(${c.num})">Quitar</a>` : ''}</span>` : '';
}

// ---------- Todo WhatsApp que se abre pasa por aquí ----------
const WAVISTA = { vista: 'Le enviaste la cotización', venta: 'Le mandaste el link de pago', comprobante: 'Le enviaste el comprobante' };
{ const _e = enviarTexto; enviarTexto = function (tel, t, abrir) {
  if (abrir) {
    if (WACTX) waAnota(WACTX.n, WACTX.t);
    else if (Q && Q.num && WAVISTA[VISTA] && !$('cmpT') && DB.r['cot/' + Q.num] && telWA(tel) === telWA(VISTA === 'vista' ? Q.telefono : Q.venta && Q.venta.tel || Q.telefono)) waAnota(Q.num, WAVISTA[VISTA]); // el comprobante con imagen se marca aparte (venta.compEnv)
  }
  return _e(tel, t, abrir) } }
const conWA = (f, t, cual) => function (...a) { const antes = WACTX, n = cual ? cual(...a) : a[0]; WACTX = n ? { n, t } : null; try { return f(...a) } finally { WACTX = antes } };
escribir = conWA(escribir, 'Le escribiste por WhatsApp');
recordar = conWA(recordar, 'Le recordaste la cotización');
cobrarWA = conWA(cobrarWA, 'Le cobraste');
preguntaLlego = conWA(preguntaLlego, 'Le preguntaste si le llegó');
mandaSeg = conWA(mandaSeg, 'Le avisaste el envío');
avisaRetiro = conWA(avisaRetiro, 'Le avisaste que puede retirarlo');
casoWA = conWA(casoWA, 'Le escribiste por la garantía');
resPregunta = conWA(resPregunta, 'Le preguntaste cómo le fue');
resPide = conWA(resPide, 'Le pediste una reseña');
// Desde la ficha del cliente queda en su cotización o venta más reciente.
const waUltCot = id => { const x = cliDe(id); return x && x.cots.length ? Math.max(...x.cots.map(c => c.num)) : 0 };
escribirCli = conWA(escribirCli, 'Le escribiste por WhatsApp', waUltCot);
avisarCambio = conWA(avisarCambio, 'Le avisaste el cambio de repuestos', waUltCot);
