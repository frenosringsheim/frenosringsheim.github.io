'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Pedido al proveedor (archivo agregado)
// - Junta las piezas de las ventas "Por comprar" en un solo mensaje: cantidad, código de catálogo y calidad.
// - Nunca lleva clientes, autos, SKU ni precios. Charlie lo revisa, lo puede corregir y elige a quién mandarlo.
// - Mandarlo no cambia nada: las ventas pasan a "Comprada" solo con su botón.
// - "Pedir al proveedor" hace lo mismo con una sola cotización o venta, antes o después de cerrarla.
// - El costo se sabe recién cuando el proveedor responde: la venta queda con "Costo pendiente" y se anota después.
// =====================================================================
let PEDSEL = {}; // ventas marcadas en la ventana, por N° de cotización

const porComprar = () => COTS().filter(c => esVenta(c) && pasoDe(c) === 'comprar').sort((a, b) => a.venta.orden - b.venta.orden);
const pedidas = () => porComprar().filter(c => PEDSEL[c.num]);
// "GTX CLASSIC (X2)" son 2 de GTX CLASSIC.
const calidadDe = l => String(l.nombre || '').replace(/\s*\(\s*x\s*\d+\s*\)/ig, '').trim();
function unidadDe(titulo, n) {
  const t = norm(titulo), u = /DISCO|TAMBOR/.test(t) ? ['par', 'pares'] : /PASTILLA|PATIN|BALATA/.test(t) ? ['juego', 'juegos'] : ['unidad', 'unidades'];
  return n + ' ' + u[n === 1 ? 0 : 1];
}
// La misma pieza en varias ventas va en una sola línea, con la cantidad sumada. Sin código, va el nombre del producto.
const piezasPedido = cs => juntaPiezas(cs.flatMap(lineasVenta));
function juntaPiezas(L) {
  const M = new Map();
  for (const l of L) {
    const cod = String(l.codigo || '').trim(), cal = calidadDe(l), k = norm([cod || l.titulo, cal].join('|'));
    if (!M.has(k)) M.set(k, { cod, cal, titulo: l.titulo, n: 0 });
    M.get(k).n += cantDe(l);
  }
  return [...M.values()];
}
// El precio neto se pregunta cuando falta anotarlo en alguna venta.
const textoPedido = cs => textoPiezas(piezasPedido(cs), cs.some(sinCosto));
const textoPiezas = (X, precio) => `Hola, necesito por favor:\n${X.map(x => `• ${unidadDe(x.titulo, x.n)} ${codVer(x.cod) || tituloCorto(x.titulo)} · ${x.cal}`).join('\n')}\n¿Me confirmas si ${X.length === 1 && X[0].n === 1 ? 'lo' : 'los'} tienes${precio ? ' y el precio neto' : ''}?`;

function botonPedido() {
  const n = porComprar().length;
  return n ? `<button class="btn red pedb" onclick="abrePedido()">Armar pedido al proveedor · ${n} ${n === 1 ? 'venta' : 'ventas'}</button>` : '';
}
function abrePedido() {
  const L = porComprar(); if (!L.length) return toast('No hay ventas por comprar');
  PEDSEL = {}; L.forEach(c => PEDSEL[c.num] = true);
  let m = $('etqm'); if (!m) { m = document.createElement('div'); m.id = 'etqm'; document.body.appendChild(m) }
  m.innerHTML = `<div class="etqb ped"><p class="lab" style="margin-top:0">Ventas por comprar</p>
   ${L.map(c => `<label class="pedv"><input type="checkbox" checked onchange="PEDSEL[${c.num}]=this.checked;pintaPedido()"><span><b>${esc(c.venta.nombre || c.cliente || 'Cliente')}</b> · Orden ${esc(c.venta.orden)}${pagado(c) ? '' : ' <em>Por cobrar</em>'}${lineasVenta(c).map(l => `<small>${esc(tituloCorto(l.titulo))} · ${l.codigo ? esc(l.codigo) : '<em>Sin código</em>'} · ${esc(l.nombre)}</small>`).join('')}</span></label>`).join('')}
   <p class="lab">Mensaje para el proveedor</p><textarea id="pedT" class="ta" aria-label="Mensaje para el proveedor"></textarea>
   <p class="hint" id="pedN"></p>
   <button class="btn gr" id="pedW" onclick="mandaPedido(true)">Enviar por WhatsApp</button>
   <button class="btn sl" id="pedC" onclick="mandaPedido(false)">Copiar mensaje</button>
   <button class="btn sl" id="pedM" onclick="marcaPedido()"></button>
   <button class="btn sl" style="color:var(--gris)" onclick="$('etqm').remove()">Cerrar</button></div>`;
  pintaPedido();
}
function pintaPedido() {
  const cs = pedidas(), n = cs.length, sin = piezasPedido(cs).filter(x => !x.cod).length, t = $('pedT');
  t.value = n ? textoPedido(cs) : ''; t.rows = Math.min(12, t.value.split('\n').length + 2);
  $('pedN').innerHTML = avisoSinCod(sin) + avisoPed();
  $('pedM').textContent = n === 1 ? 'Ya la compré: marcar como Comprada' : `Ya las compré: marcar ${n} como Compradas`;
  ['pedW', 'pedC', 'pedM'].forEach(i => $(i).disabled = !n);
}
const avisoSinCod = n => n ? `<b style="color:#b30d29">${n === 1 ? 'Una pieza no tiene código guardado' : n + ' piezas no tienen código guardado'}: revisa el mensaje.</b> ` : '';
const avisoPed = () => 'Puedes corregirlo antes de enviar. No lleva clientes ni precios.' + (telWA(AJ().provWa) ? '' : ' Guarda el WhatsApp del proveedor en Ajustes y se abrirá directo en su chat.');
function mandaPedido(abrir) { const t = $('pedT').value.trim(); if (!t) return toast('El mensaje está vacío'); enviarTexto(AJ().provWa, t, abrir) }
function marcaPedido() {
  const L = pedidas().map(c => c.num);
  for (const n of L) { abrirNum(n); if (Q && Q.venta && pasoDe(Q) === 'comprar') { anotaPaso(Q.venta, 'comprada'); guardarQ() } }
  $('etqm').remove(); if (VISTA === 'ventas') pintaVentas();
  toast(L.length === 1 ? 'Venta marcada como comprada' : L.length + ' ventas marcadas como compradas');
}

// ---------- Pedir al proveedor desde una cotización o una venta ----------
let PROV = []; // piezas a la vista en la ventana: una por calidad, con su marca
const ventanaPed = html => { let m = $('etqm'); if (!m) { m = document.createElement('div'); m.id = 'etqm'; document.body.appendChild(m) } m.innerHTML = html };
// Con la venta hecha van sus piezas. Antes, todas las calidades cotizadas: parte marcada la elegida, o la única que hay.
function piezasProv(q) {
  const V = q.venta;
  if (V && V.orden) return lineasVenta(q).map(l => ({ ...l, on: true }));
  return q.grupos.flatMap((g, i) => g.opciones.map((o, oi) => ({ titulo: g.titulo, nombre: o.nombre, codigo: o.codigo, sku: o.sku, cant: g.cant, on: V && V.sel && V.sel[i] != null ? V.sel[i] === oi : g.opciones.length === 1 })).filter(l => String(l.nombre || l.codigo || '').trim()));
}
function pedirProv() {
  PROV = piezasProv(Q); if (!PROV.length) return toast('No hay productos para pedir');
  ventanaPed(`<div class="etqb ped"><p class="lab" style="margin-top:0">Pedir al proveedor</p>
   ${PROV.map((l, i) => `<label class="pedv"><input type="checkbox" ${l.on ? 'checked' : ''} onchange="PROV[${i}].on=this.checked;pintaProv()"><span><b>${esc(l.nombre)}</b><small>${esc(tituloCorto(l.titulo))} · ${l.codigo ? esc(codVer(l.codigo)) : '<em>Sin código</em>'}</small></span></label>`).join('')}
   <p class="lab">Mensaje para el proveedor</p><textarea id="pedT" class="ta" aria-label="Mensaje para el proveedor"></textarea>
   <p class="hint" id="pedN"></p>
   <button class="btn gr" id="pedW" onclick="mandaPedido(true)">Enviar por WhatsApp</button>
   <button class="btn sl" id="pedC" onclick="mandaPedido(false)">Copiar mensaje</button>
   <button class="btn sl" style="color:var(--gris)" onclick="$('etqm').remove()">Cerrar</button></div>`);
  pintaProv();
}
function pintaProv() {
  const X = juntaPiezas(PROV.filter(l => l.on)), t = $('pedT');
  t.value = X.length ? textoPiezas(X, true) : ''; t.rows = Math.min(12, t.value.split('\n').length + 1);
  $('pedN').innerHTML = X.length ? avisoSinCod(X.filter(x => !x.cod).length) + avisoPed() : 'Marca arriba qué calidad quieres pedir.';
  ['pedW', 'pedC'].forEach(i => $(i).disabled = !X.length);
}

// ---------- Costo pendiente ----------
const sinCosto = c => lineasVenta(c).some(l => !l.costo);
const porCostear = () => COTS().filter(c => esVenta(c) && sinCosto(c));
// Lo que se le escribe al anotar: los índices son los de Q.grupos, porque venta.costos va por grupo.
function anotaCosto(n) {
  const c = buscar(n); if (!c || !c.venta) return toast('No encontré la venta');
  const V = c.venta, F = c.grupos.map((g, i) => ({ g, i, o: g.opciones[V.sel[i]] })).filter(x => x.o), env = conEnvio(c) && (V.envioCosto === '' || V.envioCosto == null);
  ventanaPed(`<div class="etqb ped"><p class="lab" style="margin-top:0">Anotar costo · Orden ${esc(V.orden)} · ${esc(V.nombre || c.cliente || 'Cliente')}</p>
   ${F.map(({ g, i, o }) => { const u = cantDe(o), par = /par/i.test(g.titulo); return `<div class="f"><small>${esc(tituloCorto(g.titulo))} · ${esc(o.nombre)} · ${esc(codVer(o.codigo) || 'sin código')}<br>Costo neto, sin IVA${u > 1 ? `, total de ${par ? 'los ' + u + ' pares' : 'los ' + u}` : par ? ', total del par' : ''}</small><input data-costo="${i}" inputmode="numeric" autocomplete="off" placeholder="Costo pendiente" value="${num(V.costos[i]) ? fmt(V.costos[i]) : ''}" onblur="this.value=num(this.value)?fmt(num(this.value)):''"></div>` }).join('')}
   ${env ? `<div class="f"><small>${esRep(c) ? 'Costo del repartidor' : 'Costo de Blue Express'}, si ya lo sabes</small><input id="cosE" inputmode="numeric" autocomplete="off" placeholder="Lo puedes anotar después" onblur="this.value=this.value.trim()?fmt(num(this.value)):''"></div>` : ''}
   <button class="btn red" onclick="guardaCosto(${n})">Guardar costo</button>
   <button class="btn sl" style="color:var(--gris)" onclick="$('etqm').remove()">Después</button></div>`);
  const e = [...document.querySelectorAll('#etqm [data-costo]')].find(x => !x.value); if (e) e.focus();
}
function guardaCosto(n) {
  const L = [...document.querySelectorAll('#etqm [data-costo]')].map(e => [Number(e.dataset.costo), num(e.value)]), e = $('cosE'), env = e ? e.value.trim() : '';
  if (!L.some(x => x[1]) && !env) return toast('Escribe el costo neto');
  abrirNum(n); L.forEach(([i, v]) => Q.venta.costos[i] = v || ''); if (env) Q.venta.envioCosto = num(env);
  guardarQ(); $('etqm').remove();
  if (VISTA === 'comprobante') PINTA.comprobante(); else if (VISTA === 'ventas') pintaVentas();
  const T = totVenta(Q); toast(sinCosto(Q) ? 'Guardado. Todavía falta el costo de un producto' : T.listo ? `Costo anotado. ${pagado(Q) ? 'Ganancia' : 'Ganarás'}: ${fmt(T.caja)}` : 'Costo anotado. Falta el costo del envío', 4500);
}
// Al marcar "Ya la compré" el costo ya se sabe: se pide ahí mismo, y se puede dejar para después.
{ const _p = ponPaso; ponPaso = function (n, p) { const antes = pasoDe(buscar(n)); _p(n, p); if (p === 'comprada' && antes === 'comprar' && sinCosto(buscar(n))) anotaCosto(n) } }
// Botones para una venta hecha: en el comprobante y en el detalle de Ventas.
const botonesProv = c => `${pasoDe(c) === 'comprar' ? `<button onclick="abrirNum(${c.num});pedirProv()">Pedir al proveedor</button>` : ''}${sinCosto(c) ? `<button onclick="anotaCosto(${c.num})">Anotar costo</button>` : ''}`;
