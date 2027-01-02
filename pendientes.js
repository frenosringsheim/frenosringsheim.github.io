'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Pendientes de hoy (archivo agregado)
// - Inicio junta en una lista lo que espera algo de Charlie, con lo más urgente arriba y su botón para resolverlo ahí mismo.
// - No guarda una lista aparte: sale de los pedidos web, ventas, cotizaciones, garantías y carros de siempre.
// - Al cobrar o recordar por WhatsApp se anota la fecha (venta.cobroF, cot.seguidoF) y la línea vuelve si no hay respuesta.
// - La misma cuenta la hace pendientes_() en Tienda.gs para el aviso de la mañana: si cambia una regla aquí, cambia allá.
// =====================================================================
const PEND_VER = 5; // líneas a la vista por grupo
const DIAS_LLEGA = 4, DIAS_LLEGA_RM = 1; // enviada sin marcar "Entregada": Blue Express, y express o contra entrega
const T_ESCRIBIR = 'Escribir a cotizaciones sin respuesta';
let PABRE = {};

const diasA = f => Math.max(0, Math.round((new Date(hoyISO()) - new Date(String(f || hoyISO()).slice(0, 10))) / 864e5));
const pasoF = c => (c.venta.avanceF && c.venta.avanceF[pasoDe(c)]) || c.venta.fecha;
const contraEnt = c => !!c.despacho && c.despacho.tipo === 'Contra entrega' && conEnvio(c);
// Contra entrega se cobra al entregar: antes de eso no es una deuda.
const porCobrarHoy = c => !pagado(c) && !(contraEnt(c) && pasoDe(c) !== 'entregada') && c.venta.cobroF !== hoyISO();
const sinMarcar = c => pasoDe(c) === 'enviada' && !(llevaNum(c) && segDe(c.venta)) && /* con N° de Blue van en envios.js */ diasA(pasoF(c)) >= (llevaNum(c) ? DIAS_LLEGA : DIAS_LLEGA_RM);
const venceYa = c => !!c.valida && c.valida <= masDias(hoyISO(), 1);
const porSeguir = c => estadoDe(c) === 'Abierta' && (sinResp(c) || venceYa(c)) && !(c.seguidoF && diasA(c.seguidoF) < DIAS_SEG);

// Pedidos de la tienda: los pagados van primero. El monto lleva el envío; si ya pagó, es lo que pagó.
const pedOrden = () => { const L = PWNUEVOS(), pg = p => !!pagoPed(p); return [...L.filter(pg), ...L.filter(p => !pg(p))] };
const waPed = p => String(p.wa || '').replace(/\D/g, '').slice(-9);
function pedPago(p) {
  const pg = pagoPed(p), envio = envioWeb(p.comuna), rep = repetidos(p), otros = PWNUEVOS().filter(x => x.id !== p.id && waPed(p) && waPed(x) === waPed(p));
  const ids = L => listaY(L.map(x => x.id)), pagados = otros.filter(x => pagoPed(x)), sin = otros.filter(x => !pagoPed(x)), igual = L => L.some(x => rep.includes(x));
  const nota = pg ? (pagados.length ? `<b>Ojo: también pagó ${ids(pagados)}.</b> Confirma si quiere los dos.` : sin.length ? `<b>Tiene otro pedido sin pagar: ${ids(sin)}.</b> ${igual(sin) ? 'Parece repetido: despacha solo este.' : 'Pregúntale si también lo quiere.'}` : '')
    : pagados.length ? `<b>Este cliente ya pagó el ${ids(pagados)}.</b> ${igual(pagados) ? 'Este parece repetido: no lo despaches sin confirmar.' : 'Este no está pagado.'}` : otros.length ? `<b>Tiene otro pedido sin pagar: ${ids(otros)}.</b>` : '';
  return { m: fmt(pg ? pg.monto : p.total + envio.valor), pg: !!pg, k: pg ? '<i class="chip cV">PAGADO</i>' : `<i class="chip cP">${envio.tipo === 'Contra entrega' ? 'Paga al recibir' : 'Sin pagar'}</i>`, n: nota,
    mt: envio.valor ? 'con envío' : '' };
}

function pendientes() {
  const C = COTS(), V = C.filter(esVenta).sort((a, b) => a.venta.orden - b.venta.orden);
  const bt = (t, fn, c = '') => `<button class="${c}" onclick="${fn}">${t}</button>`;
  const nom = c => c.venta && c.venta.nombre || c.cliente || 'Cliente', tot = c => fmt(totVenta(c).total);
  const sub = (...x) => x.map(y => String(y || '').trim()).filter(Boolean).join(' · ');
  const piezas = c => lineasVenta(c).map(l => sub(tituloCorto(l.titulo), l.codigo)).join(', ');
  const G = [
    ['r', 'Pedidos nuevos de la tienda', "ir('web')", pedOrden().map(p => ({ ...pedPago(p), t: p.nombre || p.id, s: sub(p.id, p.vehiculo, (p.comuna || '').split('·')[0]),
      b: bt('Pasar a cotización', `pwACot('${esc(p.id)}')`, 'pgo') + (p.wa ? bt('WhatsApp', `pwEscribir('${esc(p.id)}')`, 'cwwa') : '') }))],
    ['r', 'Por cobrar', 'verPorCobrar()', V.filter(porCobrarHoy).map(c => ({ t: nom(c), m: tot(c), s: sub('Orden ' + c.venta.orden, 'vendida ' + haceDias(diasA(c.venta.fecha)), c.venta.cobroF ? 'le cobraste ' + haceDias(diasA(c.venta.cobroF)) : ''),
      b: (telCot(c) ? bt('Cobrar por WhatsApp', `cobrarWA(${c.num})`, 'cwwa') : '') + bt('Ya me pagó', `marcarPagado(${c.num})`, 'pgo') }))],
    ['n', 'Por comprar al proveedor', "verPaso('comprar')", V.filter(c => pasoDe(c) === 'comprar').map(c => ({ t: nom(c), s: sub('Orden ' + c.venta.orden, piezas(c), faltaTxt(c)), b: bt('Ya la compré', `ponPaso(${c.num},'comprada')`, 'pgo') })), bt('Armar pedido', 'abrePedido()', 'pgr')],
    ['n', 'Compradas sin entregar', "verPaso('comprada')", V.filter(c => pasoDe(c) === 'comprada').map(c => ({ t: nom(c), s: sub('Orden ' + c.venta.orden, conEnvio(c) ? verTipo(c.despacho && c.despacho.tipo) || 'Envío' : 'Retiro', 'comprada ' + haceDias(diasA(pasoF(c))), faltaTxt(c)),
      b: conEnvio(c) ? bt(llevaNum(c) ? 'Ya la envié' : 'Va en camino', `pideEnvio(${c.num})`, 'pgo') + bt('Etiqueta', `etiqueta(${c.num})`) : bt('Ya la retiró', `ponPaso(${c.num},'entregada')`, 'pgo') }))],
    ['a', 'Enviadas sin confirmar que llegaron', "verPaso('enviada')", V.filter(sinMarcar).map(c => ({ t: nom(c), s: sub('Orden ' + c.venta.orden, 'enviada ' + haceDias(diasA(pasoF(c))), llevaNum(c) && segDe(c.venta) ? 'N° ' + segDe(c.venta) : ''),
      b: bt('Ya la recibió', `ponPaso(${c.num},'entregada')`, 'pgo') + (telCot(c) ? bt('Preguntar por WhatsApp', `preguntaLlego(${c.num})`, 'cwwa') : '') }))],
    ['n', T_ESCRIBIR, "FILTRO='Pendientes';ir('lista')", C.filter(porSeguir).sort((a, b) => a.valida < b.valida ? -1 : 1).map(c => { const T = totales(c); return { t: c.cliente || 'N° ' + c.num, m: T.hay ? (T.unico ? '' : 'desde ') + fmt(T.total) : '', s: sub(c.cliente ? 'N° ' + c.num : '', vehTxt(c.vehiculo), c.valida === hoyISO() ? 'vence hoy' : venceYa(c) ? 'vence mañana' : 'enviada ' + haceDias(diasA(c.fecha)), c.telefono ? '' : 'sin teléfono'),
      b: (c.telefono ? bt('Escribir', `recordar(${c.num})`, 'cwwa') : '') + bt('Ya le escribí', `waMano(${c.num})`) + bt('Abrir', `abrir(${c.num})`) + bt('Perdida', `marcar(${c.num},'Perdida')`) } })],
    ['a', 'Garantías abiertas', "GFIL=GBUS='';ir('casos')", todosCasos().filter(x => x.k.est !== 'listo').sort((x, y) => x.k.fecha < y.k.fecha ? -1 : 1).map(({ c, k }) => ({ t: nom(c), s: sub('Orden ' + c.venta.orden, k.motivo, CASOS[k.est].toLowerCase(), 'abierta ' + haceDias(diasCaso(k))),
      b: k.est === 'revisar' ? bt('Lo vi con el proveedor', `casoProv(${c.num},'${esc(k.id)}')`, 'pgo') : bt('Ya quedó resuelto', `casoCierra(${c.num},'${esc(k.id)}')`, 'pgo') }))],
    ['a', 'Carros abandonados', "ir('web')", CWNUEVOS().map(c => ({ t: c.nombre || waBonito(c.wa), m: fmt(c.total), s: sub(c.vehiculo, verTipo(c.comuna)), b: bt('Escribir por WhatsApp', `cwEscribir('${esc(c.wa)}')`, 'cwwa') + bt('Descartar', `cwMarcar('${esc(c.wa)}','Descartado')`) }))]
  ];
  return G.map(([c, t, ver, L, x]) => ({ c, t, ver, L, x: x || '' })).filter(g => g.L.length);
}
// Cotizaciones abiertas a las que ya se les escribió hace poco: no suman, pero la línea de escribir no desaparece.
const yaEscritas = () => COTS().filter(c => estadoDe(c) === 'Abierta' && !porSeguir(c) && c.seguidoF && diasA(c.seguidoF) < DIAS_SEG).sort((a, b) => a.valida < b.valida ? -1 : 1);
function gruposInicio() {
  const G = pendientes(), W = yaEscritas(); if (!W.length) return G;
  let g = G.find(x => x.t === T_ESCRIBIR); if (!g) G.push(g = { c: 'n', t: T_ESCRIBIR, ver: "FILTRO='Pendientes';ir('lista')", L: [], x: '' });
  g.W = W; return G;
}
const filasYa = W => `<p class="pdy">Ya les escribiste: si no responden, vuelven a los ${DIAS_SEG} días, salvo que venzan antes</p>` + W.map(c => filaPend({ t: c.cliente || 'N° ' + c.num, s: [c.cliente ? 'N° ' + c.num : '', vehTxt(c.vehiculo), waTxt(c).toLowerCase(), c.valida === hoyISO() ? 'vence hoy' : 'vence el ' + dmy(c.valida).slice(0, 5)].filter(Boolean).join(' · '),
  b: `<button onclick="abrir(${c.num})">Abrir</button><button onclick="marcar(${c.num},'Perdida')">Perdida</button>` })).join('');
// Dos bloques: "Hacer hoy" (rojo, verde y naranjo) y "Para seguir" (amarillo). Cada tema es una línea que se abre y se cierra al tocarla.
// Lo que queda abierto se recuerda en este equipo.
let SEGAB = LS.get('rs-inicio', {});
const guardaSeg = () => { LS.set('rs-inicio', SEGAB); repintaInicio() };
function abreSeg(t) { SEGAB[t] = !SEGAB[t]; guardaSeg() }
function abreTodo(si) { SEGAB = {}; if (si) gruposInicio().forEach(g => { if (!g.h) SEGAB[g.t] = true }); guardaSeg() }
const filaPend = x => `<div class="pdl${x.pg ? ' pdp' : ''}"><div class="pdt"><b>${esc(x.t)}${x.k || ''}</b>${x.m ? `<b>${x.m}${x.mt ? `<small>${x.mt}</small>` : ''}</b>` : ''}</div><small>${esc(x.s)}</small>${x.n ? `<div class="vwrep pdn">${x.n}</div>` : ''}<div class="acts">${x.b}</div></div>`;
function filasPend(g) {
  const ab = PABRE[g.t], L = ab ? g.L : g.L.slice(0, PEND_VER), r = g.L.length - L.length;
  return L.map(filaPend).join('') + (r > 0 || ab ? `<button class="pdm" onclick="PABRE['${g.t}']=${!ab};repintaInicio()">${ab ? 'Ver menos' : `Ver ${r} más`}</button>` : '');
}
const cabSeg = (t, n, res, ab, fn, ver = 'Ver') => `<button class="sgh${ver === 'Ver' ? ' sgf' : ''}"${ver === 'Ver' ? ` aria-expanded="${!!ab}"` : ''} onclick="${fn}"><b>${t}${n ? ` <i>${n}</i>` : ''}</b><span>${res}</span><u>${ab ? 'Cerrar' : ver}</u></button>`;
function resumenSeg(g) {
  if (!g.L.length) return `Al día: ya les escribiste a ${g.W.length === 1 ? 'la única abierta' : 'las ' + g.W.length}`;
  const N = g.L.map(x => esc(x.t)), v = g.L.filter(x => /vence (hoy|mañana)/.test(x.s)).length, pg = g.c === 'r' ? g.L.filter(x => x.pg).length : 0;
  return (pg ? `<em>${pg} pagado${pg > 1 ? 's' : ''}</em> · ` : '') + (v ? `<em>${v} vence${v > 1 ? 'n' : ''} hoy o mañana</em> · ` : '') + N.slice(0, 2).join(', ') + (N.length > 2 ? ` y ${N.length - 2} más` : '');
}
function pendHTML() {
  const G = gruposInicio(), U = G.filter(g => g.c !== 'a').sort((a, b) => (a.t === T_ESCRIBIR) - (b.t === T_ESCRIBIR)), /* escribir va al final de lo de hoy */ S = G.filter(g => g.c === 'a'), suma = L => L.reduce((s, g) => s + (g.h ? 0 : g.L.length), 0), nu = suma(U), ns = suma(S); // g.h: reseñas, con su propio dibujo; no suma
  const cab = (t, n, x = '') => `<div class="pdc"><b>${t}</b>${n ? `<span class="nb">${n}</span>` : ''}${x}</div>`;
  const tema = g => g.h || `<section class="pd pd-${g.c}">${cabSeg(g.t, g.L.length, resumenSeg(g), SEGAB[g.t], `abreSeg('${g.t}')`)}${SEGAB[g.t] ? `<div class="pdr">${filasPend(g)}${g.W ? filasYa(g.W) : ''}<div class="pdx">${g.x}<a onclick="${g.ver}">Ir a la lista completa</a></div></div>` : ''}</section>`;
  const T = G.filter(g => !g.h), todo = T.length && T.every(g => SEGAB[g.t]), bot = T.length > 1 ? `<button class="pda" onclick="abreTodo(${!todo})">${todo ? 'Cerrar todo' : 'Abrir todo'}</button>` : '';
  const hoy = nu ? cab('Hacer hoy', nu, bot) + `<div class="pdj">${U.map(tema).join('')}</div>`
    : `<div class="pdok"><b>${ns ? 'Nada urgente ✅' : 'Estás al día ✅'}</b><small>${ns ? 'No hay ventas por cobrar, comprar ni entregar.' : 'No tienes nada pendiente por ahora.'}</small></div>`;
  const solo = !nu && U.length ? `<div class="pdj" style="margin-top:12px">${U.map(tema).join('')}</div>` : '';
  return hoy + solo + (S.length ? cab('Para seguir', ns, nu ? '' : bot) + `<div class="pdj">${S.map(tema).join('')}</div>` : '');
}
function repintaInicio() { if (VISTA !== 'inicio') return; const y = scrollY; PINTA.inicio(); scrollTo(0, y) }
function verPaso(p) { FPASO = p; VBUS = ''; ir('ventas') }

// ---------- WhatsApp ----------
const holaC = c => { const n = (c.venta.nombre || c.cliente || '').trim().split(' ')[0]; return `Hola${n ? ' ' + n : ''}, te escribe Frenos Ringsheim por tu compra de ${queCot(c).que}${queCot(c).autoT} (orden N° ${c.venta.orden}).` };
function cobrarWA(n) {
  const c = buscar(n), V = c.venta, t = totVenta(c).total, link = V.pago === 'Link de pago' && V.mpLink && num(V.mpTotal) === t;
  V.cobroF = hoyISO(); guardar('cot/' + n, c);
  enviarTexto(telCot(c), `${holaC(c)} Queda pendiente el pago de ${fmt(t)}.${link ? `\nPuedes pagarlo aquí: ${V.mpLink}` : ' ¿Te mando los datos para la transferencia?'}\n¡Gracias!`, true);
  toast('Anotado: si no te paga, mañana vuelve a aparecer', 4500);
}
function preguntaLlego(n) { const c = buscar(n); enviarTexto(telCot(c), `${holaC(c)} ¿Te llegó todo bien?`, true) }
{ const _r = recordar; recordar = function (n) { const c = buscar(n); c.seguidoF = hoyISO(); guardar('cot/' + n, c); _r(n); if (VISTA === 'inicio') toast(`Anotado: si no responde, vuelve a aparecer en ${DIAS_SEG} días`, 4500) } }

// ---------- Inicio ----------
// Cualquier cambio guardado desde Inicio (compré, envié, me pagó...) actualiza la lista al momento.
{ const _g = guardar; guardar = function (k, v) { _g(k, v); if (VISTA === 'inicio') setTimeout(repintaInicio) } }
// En el computador va a dos columnas: pendientes y últimas cotizaciones a la izquierda, el mes a la derecha. En el celular, una sola columna.
function ultimasHTML() {
  const L = COTS().slice(0, 6); if (!L.length) return '';
  return `<div class="ult"><div class="pdc"><b>Últimas cotizaciones</b><a onclick="FILTRO='Todas';ir('lista')">Ver todas</a></div><div class="card">${L.map(c => { const T = totales(c), v = esVenta(c), e = estadoDe(c), n = c.num;
    return `<a class="ulf" onclick="${v ? `abrirNum(${n});ir('comprobante')` : `abrir(${n})`}"><b>N° ${n}</b><span>${esc(vehTxt(c.vehiculo) || 'Sin vehículo')}</span><span>${esc(c.cliente || '')}</span><small>${dmy(c.fecha).slice(0, 5)}</small><b>${v ? fmt(totVenta(c).total) : T.hay ? (T.unico ? '' : 'desde ') + fmt(T.total) : ''}</b><i class="chip ${CHIP[e]}">${e}</i></a>` }).join('')}</div></div>`;
}
{ const _i = PINTA.inicio; PINTA.inicio = () => { _i(); const bd = document.querySelector('#view .bd'), kp = bd && bd.querySelector('.kp'); if (!kp) return;
  bd.classList.add('ini'); const m = document.createElement('div'), l = document.createElement('div'); m.className = 'inim'; l.className = 'inil';
  m.innerHTML = `<div id="pend">${pendHTML()}</div>${ultimasHTML()}`; kp.before(m, l); l.append(kp, ...bd.querySelectorAll(':scope > .tbox')) } }
if (VISTA === 'inicio') PINTA.inicio();
