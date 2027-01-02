'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Envíos detenidos en Blue (archivo agregado)
// - La página de Blue tiene protección contra robots: la app no la consulta sola. Abre el seguimiento con el N° puesto y Charlie anota lo que dice.
// - Se guarda en venta.blue = { n, e, m, f, rec }. n: N° revisado; e: camino, retiro, entregado o cliente (lo confirmó el cliente);
//   m: fecha del último movimiento en Blue; f: día en que se revisó; rec: día del reclamo a Blue.
// - Detenido = al revisarlo llevaba BLUE_QUIETO días hábiles o más sin moverse. No cuenta sábados ni domingos.
// - "Entregada" en un envío con N° de Blue pide confirmarlo antes. Las ya marcadas sin confirmar también se piden revisar.
// - La misma cuenta la hace pendientes_() en Tienda.gs para el aviso de la mañana: si cambia una regla aquí, cambia allá.
// =====================================================================
const BLUE_REVISA = 2;   // días desde que se envió, o desde la última revisión, para volver a mirar
const BLUE_QUIETO = 3;   // días hábiles sin movimiento
const BLUE_VIEJA = 45;   // una venta entregada más antigua que esto ya no se pide confirmar
const BLUE_LISTO = ['entregado', 'cliente'];

const blueUrl = s => 'https://www.blue.cl/enviar/seguimiento?n_seguimiento=' + encodeURIComponent(s);
const enBlue = c => llevaNum(c) && !!segDe(c.venta);
// Si cambia el N° de seguimiento, lo anotado del anterior ya no vale.
const blueDe = c => { const B = c.venta.blue; return B && B.n === segDe(c.venta) ? B : {} };
function habiles(a, b) {
  let n = 0; const d = new Date(String(a).slice(0, 10) + 'T12:00:00Z'), h = new Date(String(b).slice(0, 10) + 'T12:00:00Z');
  while (d < h) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() % 6) n++ }
  return n;
}
const blueQuieto = c => { const B = blueDe(c); return B.e === 'camino' && pasoDe(c) === 'enviada' && habiles(B.m, B.f) >= BLUE_QUIETO };
function blueToca(c) {
  const B = blueDe(c), p = pasoDe(c);
  if (p === 'entregada') return !BLUE_LISTO.includes(B.e) && diasA(c.venta.fecha) <= BLUE_VIEJA;
  return p === 'enviada' && (BLUE_LISTO.includes(B.e) || diasA(B.f || pasoF(c)) >= BLUE_REVISA);
}
// En qué grupo de Inicio va: detenido, revisar, espera o ninguno.
function blueGrupo(c) {
  if (!enBlue(c)) return '';
  if (blueQuieto(c) && !blueDe(c).rec) return 'detenido';
  if (blueToca(c)) return 'revisar';
  return pasoDe(c) === 'enviada' && (blueDe(c).rec || blueDe(c).e === 'retiro') ? 'espera' : '';
}
const dm = f => dmy(f).slice(0, 5);
function blueTxt(c) {
  const B = blueDe(c);
  return B.e === 'camino' ? (blueQuieto(c) ? 'sin moverse desde el ' : 'último movimiento el ') + dm(B.m) + (B.rec ? ', reclamado el ' + dm(B.rec) : '')
    : B.e === 'retiro' ? 'disponible para retiro' : B.e === 'entregado' ? 'entregado, confirmado en Blue' : B.e === 'cliente' ? 'recibido, lo confirmó el cliente' : '';
}

// ---------- Ventana: mirar en Blue y anotar ----------
function revisaBlue(n) {
  const c = buscar(n); if (!c || !c.venta) return toast('No encontré la venta');
  const V = c.venta, B = blueDe(c), s = segDe(V), mal = pasoDe(c) === 'entregada' && !BLUE_LISTO.includes(B.e);
  ventanaPed(`<div class="etqb ped blq"><p class="lab" style="margin-top:0">Orden ${esc(V.orden)} · ${esc(nomLindo(limpio(V.nombre || c.cliente) || 'Cliente'))}</p>
   ${mal ? '<p class="blp">Está marcada como entregada, pero falta confirmarlo en Blue.</p>' : ''}
   <a class="btn red" href="${esc(blueUrl(s))}" target="_blank" rel="noopener">Ver ${esc(s)} en Blue ↗</a>
   <p class="lab">¿Qué dice Blue?</p>
   ${B.e === 'camino' ? `<button class="btn sl" onclick="ponBlue(${n},'camino','${esc(B.m)}')">Sigue igual desde el ${dm(B.m)}</button>` : ''}
   <div class="blc"><label for="blF"><b>Va en camino</b><small>Fecha del último movimiento, la primera de la lista</small></label><input type="date" id="blF" max="${hoyISO()}"><button class="btn sl" onclick="ponBlue(${n},'camino',$('blF').value)">Guardar</button></div>
   <button class="btn sl" onclick="ponBlue(${n},'retiro')">Disponible para retiro</button>
   <button class="btn gr" onclick="ponBlue(${n},'entregado')">Entregado</button>
   <button class="btn sl" onclick="ponBlue(${n},'cliente')">El cliente me dijo que lo recibió</button>
   <button class="btn sl" style="color:var(--gris)" onclick="$('etqm').remove()">Cancelar</button></div>`);
}
function ponBlue(n, e, m) {
  if (e === 'camino' && (!/^\d{4}-\d\d-\d\d$/.test(m || '') || m > hoyISO())) return toast('Elige la fecha del último movimiento');
  abrirNum(n); if (!Q || !Q.venta) return toast('No encontré la venta');
  const V = Q.venta, A = blueDe(Q), antes = pasoDe(Q), B = { n: segDe(V), e, f: hoyISO() };
  if (e === 'camino') { B.m = m; if (A.rec && A.m === m) B.rec = A.rec } // si se movió, el reclamo ya cumplió
  V.blue = B;
  if (BLUE_LISTO.includes(e)) { if (antes !== 'entregada') anotaPaso(V, 'entregada') }
  else if (antes === 'entregada') { V.avance = 'enviada'; V.avanceF = Object.assign({}, V.avanceF); delete V.avanceF.entregada } // no había llegado: vuelve a "Enviada" con su fecha
  const quieto = blueQuieto(Q), o = 'Orden ' + V.orden + ': ';
  guardarQ(); const w = $('etqm'); if (w) w.remove(); repintaPaso();
  toast(o + (BLUE_LISTO.includes(e) ? 'entregada' : e === 'retiro' ? 'esperando que la retire' : quieto ? 'detenida. Reclama en Blue' : 'en camino') + (antes === 'entregada' && !BLUE_LISTO.includes(e) ? '. Volvió a "Enviada"' : ''), 4500);
}
function blueReclamo(n) {
  abrirNum(n); if (!Q || !Q.venta) return toast('No encontré la venta');
  Q.venta.blue = Object.assign({}, blueDe(Q), { rec: hoyISO() }); guardarQ(); repintaPaso();
  toast(`Reclamo anotado. En ${BLUE_REVISA} días te pido revisarlo de nuevo.`, 4500);
}
function avisaRetiro(n) {
  const c = buscar(n), s = segDe(c.venta);
  enviarTexto(telCot(c), `${holaC(c)} Tu pedido ya está disponible para retiro en el Punto Blue Express.\n*N° de seguimiento:* ${s}\nPuedes ver la dirección y el horario aquí: ${blueUrl(s)}`, true);
}

// ---------- "Entregada" se confirma antes en Blue ----------
{ const _p = ponPaso; ponPaso = function (n, p) {
  const c = buscar(n);
  if (p === 'entregada' && c && c.venta && pasoDe(c) !== p && enBlue(c) && !BLUE_LISTO.includes(blueDe(c).e)) return revisaBlue(n);
  _p(n, p) } }

// ---------- Inicio ----------
{ const _p = pendientes; pendientes = function () {
  const G = _p(), V = COTS().filter(c => esVenta(c) && blueGrupo(c)).sort((a, b) => a.venta.orden - b.venta.orden), de = g => V.filter(c => blueGrupo(c) === g);
  const bt = (t, fn, k = '') => `<button class="${k}" onclick="${fn}">${t}</button>`, fila = (c, s, b) => ({ t: nomLindo(limpio(c.venta.nombre || c.cliente) || 'Cliente'), s: ['Orden ' + c.venta.orden, ...s, 'N° ' + segDe(c.venta)].filter(Boolean).join(' · '), b });
  // "Ya lo recibió" anota lo mismo que "El cliente me dijo que lo recibió", sin abrir la ventana.
  const rev = c => bt('Revisar en Blue', `revisaBlue(${c.num})`, 'pgo') + bt('Ya lo recibió', `ponBlue(${c.num},'cliente')`);
  const D = de('detenido').map(c => fila(c, [blueTxt(c), habiles(blueDe(c).m, blueDe(c).f) + ' días hábiles'], rev(c) + bt('Ya reclamé', `blueReclamo(${c.num})`)));
  const R = de('revisar').map(c => fila(c, [pasoDe(c) === 'entregada' ? 'marcada entregada sin confirmar' : 'enviada ' + haceDias(diasA(pasoF(c))), blueTxt(c)], rev(c)));
  const E = de('espera').map(c => fila(c, [blueTxt(c)], rev(c) + (blueDe(c).e === 'retiro' && telCot(c) ? bt('Avisar que lo retire', `avisaRetiro(${c.num})`, 'cwwa') : '')));
  const g = (c, t, L) => L.length ? [{ c, t, ver: "verPaso('enviada')", L, x: '' }] : [];
  G.splice(0, 0, ...g('r', 'Envíos detenidos en Blue', D));
  const i = G.findIndex(x => x.c === 'a'); G.splice(i < 0 ? G.length : i, 0, ...g('n', 'Revisar envíos en Blue', R), ...g('a', 'Esperando a Blue o al cliente', E));
  return G } }

// ---------- Ventas y comprobante ----------
const blueLinea = c => { if (!enBlue(c)) return ''; const t = blueTxt(c), q = blueQuieto(c); return t || blueToca(c) ? `<small class="blt${q ? ' q' : ''}">${q ? 'Detenido: ' : 'Blue: '}${t || 'sin confirmar'}</small>` : '' };
{ const _f = filaVenta; filaVenta = function (x) { const l = blueLinea(x.c); return l ? _f(x).replace(/(<div class="vfe">.*?)<\/div>/, (m, a) => a + l + '</div>') : _f(x) } }
// Toda orden enviada con N° de Blue lleva siempre su acceso directo al seguimiento; "Revisar en Blue" (anotar lo que dice) sale cuando toca.
const verBlue = c => enBlue(c) && ['enviada', 'entregada'].includes(pasoDe(c)) ? `<a class="bvs" href="${esc(blueUrl(segDe(c.venta)))}" target="_blank" rel="noopener">Ver seguimiento en Blue ↗</a>` : '';
{ const _d = detalleVenta; detalleVenta = function (c, ...r) { const h = _d(c, ...r); return enBlue(c) && ['enviada', 'entregada'].includes(pasoDe(c)) ? h.replace('<p class="lab">Venta</p><div class="acts">', x => x + verBlue(c) + `<button onclick="revisaBlue(${c.num})">Revisar en Blue</button>`) : h } }
{ const _h = pasoHTML; pasoHTML = function (q) { const v = verBlue(q), h0 = _h(q), h = !v ? h0 : h0.includes('<div class="acts">') ? h0.replace('<div class="acts">', x => x + v) : h0.replace(/<\/div>$/, `<div class="acts">${v}</div></div>`), l = blueLinea(q); return l && ['enviada', 'entregada'].includes(pasoDe(q)) ? h.replace(/<\/div>$/, `<p class="pinf">${l} <a class="vwa" onclick="revisaBlue(${q.num})">Revisar en Blue</a></p></div>`) : h } }

if (VISTA === 'inicio' || VISTA === 'ventas') PINTA[VISTA]();
