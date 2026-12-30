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
// "JAIME" o "virtus" se escriben Jaime y Virtus; los nombres ya bien escritos no cambian.
const nomTit = t => limpio(t).split(' ').map(w => w === w.toUpperCase() || w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w).join(' ');
const nomRes = c => { const n = nomTit(c.venta.nombre || c.cliente).split(' ')[0]; return n ? ' ' + n : '' };
function compraRes(c) { // solo lo que compró, no todo lo cotizado
  const s = c.venta.sel || [], g = c.grupos.filter((x, i) => s[i] != null && s[i] !== -1), { que, autoT } = queCot(Object.assign({}, c, { grupos: g.length ? g : c.grupos, vehiculo: Object.assign({}, c.vehiculo, { modelo: c.vehiculo.modelo ? limpio(c.vehiculo.modelo).replace(/^./, x => x.toUpperCase()) : '' }) }));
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
function resPregunta(n) { const c = resPon(n, 'consulta'); if (!c) return; enviarTexto(telCot(c), textoConsulta(c), true); toast('Quedó en "Esperando". Cuando te responda, marca ahí cómo le fue.', 4500) }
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
  ${fin || ab ? '' : (R.p === 'consulta' || R.p === 'problema' ? '' : b('Preguntar cómo le fue', `resPregunta(${n})`, 'gr')) + (R.p ? b(R.p === 'consulta' ? 'Está todo bien: pedir la reseña' : 'Pedir la reseña', `resPide(${n},'${pide}')`, 'gr') : '')}
  ${R.p === 'consulta' ? b('No contestó: pedirla igual', `resPide(${n},'igual')`) + b('Aún no los instala', `resMarca(${n},'instala','Anotado: te lo recuerdo en ${RES_INSTALA} días')`) + b('Tuvo un problema', `resProblema(${n})`) : ''}
  ${fin ? '' : b('Ya dejó su reseña', `resMarca(${n},'opino','Anotado: no se le vuelve a pedir')`) + b('No pedirle', `resMarca(${n},'no','Listo, no se le pedirá')`)}
  ${R.p ? b('Empezar de nuevo', `resMarca(${n},'','Quedó como al principio')`) : ''}
  <button class="btn sl" style="color:var(--gris)" onclick="cierraV()">Cerrar</button>`);
}

// ---------- Inicio ----------
// Una sola línea con el resumen; al tocarla se abre, con una fila por cliente en tres pestañas.
// No suma al número rojo de "Pendientes de hoy": ese queda para lo urgente (y calza con el aviso de las 9:00).
const RES_FILAS = 6, RES_TAB = { hacer: 'Por escribir', espera: 'Esperando', lista: 'Listas' };
const RES_VA = { resuelto: 'hacer', preguntar: 'hacer', sinresp: 'espera', problema: 'espera', espera: 'espera', lista: 'lista' };
let RESAB = false, RESTAB = '', RESTODO = false;
function resFilas() {
  const V = COTS().filter(esVenta), orden = Object.keys(RES_VA);
  return V.map(c => ({ c, q: resToca(c, V) || (['pedida', 'opino', 'no'].includes(resDe(c).p) && diasA(resDe(c).f) <= RES_VIEJA ? 'lista' : '') })).filter(x => x.q)
    .sort((a, b) => orden.indexOf(a.q) - orden.indexOf(b.q) || (a.q === 'lista' ? (resDe(a.c).f < resDe(b.c).f ? 1 : -1) : a.c.venta.orden - b.c.venta.orden));
}
function resFila({ c, q }) {
  const n = c.num, R = resDe(c), h = f => haceDias(diasA(f)), bt = (t, fn, k = '') => `<button class="${k}" onclick="${fn}">${t}</button>`;
  const T = { preguntar: () => 'recibió ' + h(pasoF(c)), espera: () => 'preguntaste ' + h(R.f), sinresp: () => 'le escribiste ' + h(R.f) + ' y no responde', problema: () => 'tuvo un problema, falta anotarlo', resuelto: () => 'su problema se resolvió', lista: () => RES_EST[R.p].toLowerCase() + ' ' + h(R.f) }[q]();
  const B = { preguntar: () => bt('Preguntar', `resPregunta(${n})`, 'cwwa'), espera: () => bt('Todo bien', `resPide(${n},'bien')`, 'cwwa') + bt('Problema', `resProblema(${n})`), problema: () => bt('Anotar el caso', `casoNuevo(${n})`, 'pgo'), resuelto: () => bt('Pedir reseña', `resPide(${n},'resuelto')`, 'cwwa'), lista: () => '' };
  B.sinresp = B.espera;
  return `<div class="rsf${q === 'espera' || q === 'sinresp' ? ' dos' : ''}"><div><b>${esc(nomTit(c.venta.nombre || c.cliente || 'Cliente'))}</b><small>${esc(compraRes(c).replace('tu compra de ', '').replace(' para tu ', ' · '))} · <span${q === 'sinresp' || q === 'problema' ? ' class="al"' : ''}>${T}</span></small></div><div class="acts">${B[q]()}<button class="rsm" onclick="resMas(${n})" aria-label="Más opciones" title="Más opciones">⋯</button></div></div>`;
}
function resHTML(F) {
  const de = k => F.filter(x => RES_VA[x.q] === k), nh = de('hacer').length, ne = de('espera').length, ks = Object.keys(RES_TAB);
  const res = [nh && `${nh} por escribir`, ne && `${ne} esperando respuesta`].filter(Boolean).join(' · ') || 'Al día';
  let h = cabSeg('Reseñas de Google', 0, res, RESAB, 'resAbre()');
  if (RESAB) {
    const t = RESTAB || (nh ? 'hacer' : ne ? 'espera' : 'lista'), L = de(t), M = RESTODO ? L : L.slice(0, RES_FILAS);
    h += `<div class="rst">${ks.map(k => `<button class="${k === t ? 'on' : ''}" onclick="resTab('${k}')">${RES_TAB[k]} <b>${de(k).length}</b></button>`).join('')}</div>
    ${t === 'espera' && L.length ? '<p class="rsa">Cuando te respondan, toca "Todo bien" para mandar el link de Google.</p>' : ''}
    ${M.map(resFila).join('') || `<p class="rsa">${{ hacer: 'Nadie por escribir hoy.', espera: 'Nadie te debe respuesta.', lista: 'Aquí quedan las de los últimos 30 días.' }[t]}</p>`}
    ${L.length > M.length ? `<button class="pdm" onclick="RESTODO=true;repintaInicio()">Ver ${L.length - M.length} más</button>` : ''}`;
  }
  return `<section class="pd pd-a pd-res">${h}</section>`;
}
function resAbre() { RESAB = !RESAB; RESTAB = ''; RESTODO = false; repintaInicio() }
function resTab(k) { RESTAB = k; RESTODO = false; repintaInicio() }
{ const _p = pendientes; pendientes = function () { const G = _p(), F = resFilas(); return F.length ? [...G, { c: 'a', t: 'Reseñas de Google', k: 'res', n: 0, L: F, x: '', h: resHTML(F) }] : G } }

// ---------- Ventas ----------
{ const _t = tarjetaChica; tarjetaChica = function (x) { const h = _t(x), c = x.c; if (pasoDe(c) !== 'entregada' || telRes(c).length < 11) return h;
  const i = h.lastIndexOf('</div></div>'), R = resDe(c); return i < 0 ? h : h.slice(0, i) + `<a onclick="resMas(${c.num})">${R.p ? 'Reseña: ' + RES_EST[R.p].toLowerCase() : 'Reseña'}</a>` + h.slice(i) } }
if (VISTA === 'inicio' || VISTA === 'ventas') PINTA[VISTA]();
