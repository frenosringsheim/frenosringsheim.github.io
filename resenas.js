'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Reseñas de Google (archivo agregado)
// - Inicio recuerda a quién preguntarle cómo le fue, unos días después de recibir su pedido, y después pedirle la reseña.
// - La app no lee WhatsApp: Charlie marca lo que respondió el cliente. Se guarda en venta.resena = {p, f, ini}.
//   p: consulta (se le preguntó), instala (aún no los pone), problema, pedida (se mandó el link), opino, no (no pedir).
// - Se le pide a todos, también a quien tuvo un problema, cuando ya se resolvió: Google no permite pedir solo a los contentos.
// - A cada cliente se le pregunta una vez y se le pide una vez. No se insiste.
// =====================================================================
const RES_LINK = 'https://search.google.com/local/writereview?placeid=ChIJ1-Yba4vRYpYRtolRI7S4q2s';
const RES_ESPERA = 3;      // días desde que recibió el pedido hasta preguntarle
const RES_SINRESP = 4;     // días sin respuesta para decidir si se pide igual
const RES_INSTALA = 7;     // si aún no los instala, cuándo volver a preguntar
const RES_RESUELTO = 2;    // días desde que se cerró la garantía
const RES_VIEJA = 30;      // una entrega más antigua ya no se recuerda
const RES_REPITE = 365;    // al mismo cliente no se le vuelve a pedir antes de esto

const resDe = c => c.venta.resena || {};
const telRes = c => telWA(telCot(c));
// Lo que ya pasó con este cliente en sus otras compras: si opinó o no quiere, nunca más; si ya se le pidió, no antes de un año.
const resOtra = (c, V) => V.some(x => { const R = resDe(x); return x.num !== c.num && R.p && telRes(x) === telRes(c) && (R.p === 'opino' || R.p === 'no' || diasA(R.f) < RES_REPITE) });

// Qué toca hacer: preguntar, espera, sinresp, problema, resuelto, o nada ('').
function resToca(c, V) {
  const R = resDe(c);
  if (telRes(c).length < 11 || pasoDe(c) !== 'entregada' || abiertosDe(c).length) return '';
  if (!R.p) {
    const d = diasA(pasoF(c)); if (d < RES_ESPERA || d > RES_VIEJA || resOtra(c, V)) return '';
    return V.some(x => x.num !== c.num && x.venta.orden > c.venta.orden && telRes(x) === telRes(c) && pasoDe(x) === 'entregada' && !resDe(x).p) ? '' : 'preguntar'; // dos compras: solo la última
  }
  if (R.p === 'instala') return diasA(R.f) >= RES_INSTALA ? 'preguntar' : '';
  if (R.p === 'consulta') return diasA(R.f) > RES_VIEJA ? '' : diasA(R.f) >= RES_SINRESP ? 'sinresp' : 'espera';
  if (R.p === 'problema') {
    const cerr = casosDe(c).map(k => String(k.cierre || '')).filter(f => f >= R.f).sort().pop();
    return !cerr ? 'problema' : diasA(cerr) >= RES_RESUELTO ? 'resuelto' : '';
  }
  return '';
}

// ---------- Mensajes ----------
const nomRes = c => { const n = limpio(c.venta.nombre || c.cliente).split(' ')[0]; return n ? ' ' + n : '' };
function compraRes(c) { // solo lo que compró, no todo lo cotizado
  const s = c.venta.sel || [], g = c.grupos.filter((x, i) => s[i] != null && s[i] !== -1), { que, autoT } = queCot(Object.assign({}, c, { grupos: g.length ? g : c.grupos }));
  return `tu compra de ${que}${autoT}`;
}
const textoConsulta = c => `Hola${nomRes(c)}, te escribe Frenos Ringsheim. ¿Cómo te fue con ${compraRes(c)}? ¿Te quedó todo bien?\n\nSi tienes alguna duda o algo no calzó, respóndeme por aquí y lo vemos.`;
function textoResena(c, tipo) {
  const pide = `nos ayudaría mucho tu opinión en Google. Es un minuto y le sirve a otras personas que buscan repuestos de freno:\n${RES_LINK}\n\n¡Muchas gracias!`;
  return tipo === 'bien' ? `¡Qué bueno${nomRes(c).replace(" ", ", ")}! Gracias por contarme. Si tienes un momento, ${pide}`
    : tipo === 'resuelto' ? `Hola${nomRes(c)}, te escribe Frenos Ringsheim. Gracias por tu paciencia mientras resolvíamos lo de ${compraRes(c)}. Si tienes un momento, ${pide}`
    : `Hola${nomRes(c)}, te escribe Frenos Ringsheim por ${compraRes(c)}. Si tienes un momento, ${pide}`;
}

// ---------- Marcar y mandar ----------
function resPon(n, p) {
  const c = buscar(n); if (!c || !c.venta) return null;
  if (p) c.venta.resena = { p, f: hoyISO() }; else delete c.venta.resena;
  guardar('cot/' + n, c); if (Q && Q.num === n) Q = copia(c);
  cierraV(); if (VISTA === 'ventas') pintaVentas(); return c;
}
function resPregunta(n) { const c = resPon(n, 'consulta'); if (!c) return; enviarTexto(telCot(c), textoConsulta(c), true); toast('Cuando te responda, marca aquí cómo le fue', 4500) }
function resPide(n, tipo) { const c = resPon(n, 'pedida'); if (!c) return; enviarTexto(telCot(c), textoResena(c, tipo), true); toast('Reseña pedida. No se le vuelve a insistir.', 4500) }
function resProblema(n) { resPon(n, 'problema'); casoNuevo(n) }
function resMarca(n, p, t) { resPon(n, p); toast(t, 4500) }

const RES_EST = { consulta: 'Le preguntaste cómo le fue', instala: 'Aún no los instala', problema: 'Tuvo un problema', pedida: 'Reseña pedida', opino: 'Ya dejó su reseña', no: 'No pedir reseña' };
// Todas las opciones de una venta. También sirve para corregir si se tocó algo por error.
function resMas(n) {
  const c = buscar(n), R = resDe(c), ab = abiertosDe(c).length, b = (t, fn, k = 'sl') => `<button class="btn ${k}" onclick="${fn}">${t}</button>`;
  const pide = R.p === 'consulta' ? 'bien' : R.p === 'problema' ? 'resuelto' : 'igual', fin = ['pedida', 'opino', 'no'].includes(R.p);
  ventana(`${cabV(c)}<p style="margin:0 0 4px"><b>Reseña de Google.</b> ${R.p ? `${RES_EST[R.p]} · ${dmy(R.f)}` : 'Todavía no le preguntas.'}</p>
  ${ab ? '<p class="hint" style="text-align:left">Tiene una garantía abierta. Resuélvela antes de pedirle la reseña.</p>' : ''}
  ${fin || ab ? '' : (R.p === 'consulta' || R.p === 'problema' ? '' : b('Preguntar cómo le fue', `resPregunta(${n})`, 'gr')) + (R.p ? b('Pedir la reseña', `resPide(${n},'${pide}')`, 'gr') : '')}
  ${R.p === 'consulta' ? b('Aún no los instala', `resMarca(${n},'instala','Anotado: te lo recuerdo en ${RES_INSTALA} días')`) + b('Tuvo un problema', `resProblema(${n})`) : ''}
  ${fin ? '' : b('Ya dejó su reseña', `resMarca(${n},'opino','Anotado: no se le vuelve a pedir')`) + b('No pedirle', `resMarca(${n},'no','Listo, no se le pedirá')`)}
  ${R.p ? b('Empezar de nuevo', `resMarca(${n},'','Quedó como al principio')`) : ''}
  <button class="btn sl" style="color:var(--gris)" onclick="cierraV()">Cerrar</button>`);
}

// ---------- Inicio ----------
function resGrupo() {
  const V = COTS().filter(esVenta), bt = (t, fn, c = '') => `<button class="${c}" onclick="${fn}">${t}</button>`;
  const orden = ['resuelto', 'preguntar', 'sinresp', 'problema', 'espera'];
  const L = V.map(c => ({ c, q: resToca(c, V) })).filter(x => x.q).sort((a, b) => orden.indexOf(a.q) - orden.indexOf(b.q) || a.c.venta.orden - b.c.venta.orden);
  const T = { preguntar: c => 'recibió ' + haceDias(diasA(pasoF(c))), espera: c => 'le preguntaste ' + haceDias(diasA(resDe(c).f)) + ' · ¿qué te respondió?', sinresp: c => 'le preguntaste ' + haceDias(diasA(resDe(c).f)) + ' y no has marcado respuesta', problema: () => 'tuvo un problema · falta anotar el caso', resuelto: () => 'su problema ya se resolvió' };
  const B = {
    preguntar: n => bt('Preguntar cómo le fue', `resPregunta(${n})`, 'cwwa'),
    espera: n => bt('Todo bien: pedir reseña', `resPide(${n},'bien')`, 'cwwa') + bt('Tuvo un problema', `resProblema(${n})`),
    sinresp: n => bt('Todo bien: pedir reseña', `resPide(${n},'bien')`, 'cwwa') + bt('No contestó: pedir igual', `resPide(${n},'igual')`) + bt('Tuvo un problema', `resProblema(${n})`),
    problema: n => bt('Anotar el caso', `casoNuevo(${n})`, 'pgo') + bt('Ya se resolvió: pedir reseña', `resPide(${n},'resuelto')`, 'cwwa'),
    resuelto: n => bt('Pedir reseña', `resPide(${n},'resuelto')`, 'cwwa') };
  // Las que esperan respuesta se ven, pero no suman al número: ahí no hay nada que hacer todavía.
  return { c: 'a', t: 'Reseñas de Google', ver: "FPASO='entregada';VBUS='';ir('ventas')", x: '', k: 'res', n: L.filter(x => x.q !== 'espera').length,
    L: L.map(({ c, q }) => ({ t: c.venta.nombre || c.cliente || 'Cliente', s: ['Orden ' + c.venta.orden, compraRes(c).replace('tu compra de ', '').replace(' para tu ', ' · '), T[q](c)].join(' · '), b: B[q](c.num) + bt('Más', `resMas(${c.num})`) })) };
}
{ const _p = pendientes; pendientes = function () { const G = _p(), g = resGrupo(); return g.L.length ? [...G, g] : G } }

// ---------- Ventas ----------
{ const _t = tarjetaChica; tarjetaChica = function (x) { const h = _t(x), c = x.c; if (pasoDe(c) !== 'entregada' || telRes(c).length < 11) return h;
  const i = h.lastIndexOf('</div></div>'), R = resDe(c); return i < 0 ? h : h.slice(0, i) + `<a onclick="resMas(${c.num})">${R.p ? 'Reseña: ' + RES_EST[R.p].toLowerCase() : 'Reseña'}</a>` + h.slice(i) } }
if (VISTA === 'inicio' || VISTA === 'ventas') PINTA[VISTA]();
