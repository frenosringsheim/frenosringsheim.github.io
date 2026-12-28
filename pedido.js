'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Pedido al proveedor (archivo agregado)
// - Junta las piezas de las ventas "Por comprar" en un solo mensaje: cantidad, código de catálogo y calidad.
// - Nunca lleva clientes, autos, SKU ni precios. Charlie lo revisa, lo puede corregir y elige a quién mandarlo.
// - Mandarlo no cambia nada: las ventas pasan a "Comprada" solo con su botón.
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
function piezasPedido(cs) {
  const M = new Map();
  for (const c of cs) for (const l of lineasVenta(c)) {
    const cod = String(l.codigo || '').trim(), cal = calidadDe(l), k = norm([cod || l.titulo, cal].join('|'));
    if (!M.has(k)) M.set(k, { cod, cal, titulo: l.titulo, n: 0 });
    M.get(k).n += cantDe(l);
  }
  return [...M.values()];
}
const textoPedido = cs => `Hola, necesito por favor:\n${piezasPedido(cs).map(x => `• ${unidadDe(x.titulo, x.n)} ${codVer(x.cod) || tituloCorto(x.titulo)} · ${x.cal}`).join('\n')}\n¿Me confirmas si los tienes?`;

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
  $('pedN').innerHTML = (sin ? `<b style="color:#b30d29">${sin === 1 ? 'Una pieza no tiene código guardado' : sin + ' piezas no tienen código guardado'}: revisa el mensaje.</b> ` : '') + 'Puedes corregirlo antes de enviar. No lleva clientes ni precios.' + (telWA(AJ().provWa) ? '' : ' Guarda el WhatsApp del proveedor en Ajustes y se abrirá directo en su chat.');
  $('pedM').textContent = n === 1 ? 'Ya la compré: marcar como Comprada' : `Ya las compré: marcar ${n} como Compradas`;
  ['pedW', 'pedC', 'pedM'].forEach(i => $(i).disabled = !n);
}
function mandaPedido(abrir) { const t = $('pedT').value.trim(); if (!t) return toast('El mensaje está vacío'); enviarTexto(AJ().provWa, t, abrir) }
function marcaPedido() {
  const L = pedidas().map(c => c.num);
  for (const n of L) { abrirNum(n); if (Q && Q.venta && pasoDe(Q) === 'comprar') { anotaPaso(Q.venta, 'comprada'); guardarQ() } }
  $('etqm').remove(); if (VISTA === 'ventas') pintaVentas();
  toast(L.length === 1 ? 'Venta marcada como comprada' : L.length + ' ventas marcadas como compradas');
}
