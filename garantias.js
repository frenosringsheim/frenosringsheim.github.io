'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Garantías y cambios (archivo agregado)
// - Cada caso se guarda en su venta: venta.casos = [{id, fecha, piezas, motivo, dice, est, estF, notas, salida, cierre, devuelto, gasto, recupera}].
// - La pantalla Garantías junta los casos de todas las ventas: primero los abiertos, del más antiguo al más nuevo.
// - Lo que costó un caso (devuelto + gastado - lo que devolvió el proveedor) baja la ganancia del mes en que se cerró.
// =====================================================================
const CASOS = { revisar: 'Por revisar', proveedor: 'Con el proveedor', listo: 'Resuelto' };
const MOTIVOS = ['No le calzó', 'Salió con falla', 'Llegó dañada', 'Se arrepintió', 'Otro'];
const SALIDAS = { cambio: 'Cambio de pieza', dinero: 'Devolución de dinero', nada: 'Sin cambio ni devolución' };
let GFIL = '', GBUS = '', GF = null; // GF: lo que se está escribiendo en la ventana abierta

const casosDe = c => (c.venta && c.venta.casos) || [];
const abiertosDe = c => casosDe(c).filter(k => k.est !== 'listo');
const costoCaso = k => k.est === 'listo' ? num(k.devuelto) + num(k.gasto) - num(k.recupera) : 0;
const todosCasos = () => COTS().filter(esVenta).flatMap(c => casosDe(c).map(k => ({ c, k })));
const casosMes = m => todosCasos().filter(x => x.k.est === 'listo' && String(x.k.cierre).slice(0, 7) === m);
// Una pieza que se devolvió ya no está en el auto: Clientes no avisa cambio por ella.
const piezaDevuelta = (c, titulo, nombre) => casosDe(c).some(k => k.est === 'listo' && k.salida === 'dinero' && k.piezas.some(p => p.t === titulo && p.n === nombre));
const piezaTxt = p => `${tituloCorto(p.t)} · ${p.n}`;
const diasCaso = k => Math.max(0, Math.round((new Date(hoyISO()) - new Date(k.fecha)) / 864e5));
const haceDias = d => d ? `hace ${d} día${d > 1 ? 's' : ''}` : 'hoy';

// ---------- Pantalla Garantías ----------
PINTA.casos = () => {
  titulo('GARANTÍAS', 'Cambios y devoluciones');
  $('view').innerHTML = `<div class="bd vancha"><div class="vcab"><input class="search" placeholder="Buscar orden, cliente, patente o código" value="${esc(GBUS)}" oninput="GBUS=this.value;pintaCasos()"><button class="btn red gnvo" onclick="casoElige()">ANOTAR UN CASO</button></div><div id="gl"></div></div>`;
  pintaCasos();
};
function pintaCasos() {
  const el = $('gl'); if (!el) return;
  const b = norm(GBUS.trim()), L = todosCasos().filter(({ c }) => !b || buscaVenta(c, b)), F = L.filter(x => !GFIL || x.k.est === GFIL);
  const ab = F.filter(x => x.k.est !== 'listo').sort((x, y) => x.k.fecha < y.k.fecha ? -1 : 1), li = F.filter(x => x.k.est === 'listo').sort((x, y) => x.k.cierre < y.k.cierre ? 1 : -1);
  const grupo = (t, G) => G.length ? `<p class="lab">${t}</p><div class="vgrid cgrid">${G.map(tarjetaCaso).join('')}</div>` : '';
  el.innerHTML = `<div class="pfil p3">${Object.keys(CASOS).map(e => `<button class="g-${e}${GFIL === e ? ' on' : ''}" onclick="GFIL=GFIL==='${e}'?'':'${e}';pintaCasos()"><b>${L.filter(x => x.k.est === e).length}</b>${CASOS[e]}${e === 'listo' ? 's' : ''}</button>`).join('')}</div>
  ${grupo('Abiertos', ab)}${grupo('Resueltos', li)}${F.length ? '' : `<p class="empty">${b ? 'No hay coincidencias' : GFIL ? 'No hay casos aquí' : 'Sin casos. Cuando un cliente cambie o devuelva algo, anótalo aquí.'}</p>`}`;
}
function tarjetaCaso({ c, k }) {
  const V = c.venta, n = c.num, a = `${n},'${k.id}'`, listo = k.est === 'listo', cs = costoCaso(k);
  return `<div class="vt g-${k.est}"><div class="vt1"><span class="est">${CASOS[k.est]}</span><small>${listo ? 'el ' + dmy(k.cierre) : 'Abierto ' + haceDias(diasCaso(k))}</small></div>
  <b class="vnom" style="margin-top:8px">${esc(V.nombre || c.cliente || 'Cliente')}</b>
  <small>${esc([`Orden ${V.orden}`, vehTxt(c.vehiculo), c.vehiculo.patente].map(x => String(x || '').trim()).filter(Boolean).join(' · '))}</small>
  <div class="vpz"><small><b>${esc(k.motivo)}</b>${k.dice ? ': ' + esc(k.dice) : ''}</small>
   ${k.piezas.map(p => `<small>${esc(piezaTxt(p))}${p.c ? ` · <b>${esc(p.c)}</b>` : ''}</small>`).join('')}
   ${(k.notas || []).map(x => `<small class="gnt"><b>${dmy(x.f).slice(0, 5)}</b> ${esc(x.t)}</small>`).join('')}</div>
  ${listo ? `<div class="gsal"><b>${SALIDAS[k.salida]}</b>${cs ? `<span>${cs > 0 ? 'Te costó' : 'A favor'} <b>${fmt(Math.abs(cs))}</b></span>` : ''}</div>`
    : `<button class="vgo" onclick="${k.est === 'revisar' ? `casoProv(${a})` : `casoCierra(${a})`}">${k.est === 'revisar' ? 'Lo vi con el proveedor' : 'Ya quedó resuelto'}</button>`}
  <div class="vln">${k.est === 'revisar' ? `<a onclick="casoCierra(${a})">Ya quedó resuelto</a>` : ''}<a onclick="casoNota(${a})">Agregar nota</a>${telCot(c) ? `<a onclick="casoWA(${n})">WhatsApp</a>` : ''}<a onclick="abrirNum(${n});ir('comprobante')">Ver venta</a>${listo ? `<a onclick="casoCierra(${a})">Corregir</a><a onclick="casoReabre(${a})">Reabrir</a>` : ''}<a onclick="casoBorra(${a})">Eliminar</a></div></div>`;
}

// ---------- Guardar ----------
// Siempre sobre la venta recién leída, para no pisar un cambio hecho mientras la ventana estaba abierta.
function casoGuarda(n, id, fn) {
  const c = buscar(n), k = c && casosDe(c).find(x => x.id === id); if (!k) return toast('No encontré el caso');
  fn(k); casoSube(n, c);
}
function casoSube(n, c) { guardar('cot/' + n, c); if (Q && Q.num === n) Q = copia(c); PINTA[VISTA]() }
function casoProv(n, id) { casoGuarda(n, id, k => { k.est = 'proveedor'; k.notas = [...(k.notas || []), { f: hoyISO(), t: 'Visto con el proveedor' }] }); toast('Quedó con el proveedor') }
function casoReabre(n, id) { casoGuarda(n, id, k => { k.est = 'revisar'; delete k.cierre }); toast('Caso abierto de nuevo') }
function casoBorra(n, id) {
  if (!confirm('¿Eliminar este caso? La venta no cambia.')) return;
  const c = buscar(n); c.venta.casos = casosDe(c).filter(k => k.id !== id); casoSube(n, c); toast('Caso eliminado');
}
function casoWA(n) { const c = buscar(n), nom = (c.venta.nombre || c.cliente || '').trim().split(' ')[0]; enviarTexto(telCot(c), `Hola${nom ? ' ' + nom : ''}, te escribe Frenos Ringsheim por tu orden N° ${c.venta.orden}. `, true) }

// ---------- Ventanas ----------
function ventana(h) { let m = $('etqm'); if (!m) { m = document.createElement('div'); m.id = 'etqm'; document.body.appendChild(m) } m.innerHTML = `<div class="etqb gcas">${h}</div>` }
const cierraV = () => { const m = $('etqm'); if (m) m.remove(); GF = null };
const cabV = c => `<p class="lab" style="margin-top:0">Orden ${esc(c.venta.orden)} · ${esc(c.venta.nombre || c.cliente || 'Cliente')}</p>`;
const CANCELA = '<button class="btn sl" style="color:var(--gris)" onclick="cierraV()">Cancelar</button>';
const opcV = (k, L) => `<div class="opt">${L.map(([v, t]) => `<button class="${GF[k] === v ? 'on' : ''}" onclick="GF.${k}='${v}';GF.pinta()">${t}</button>`).join('')}</div>`;

// Desde Garantías: primero se elige la venta.
function casoElige() {
  ventana(`<p class="lab" style="margin-top:0">¿De qué venta es?</p><input class="search" id="gvb" placeholder="Orden, cliente, patente o código" oninput="casoVentas()"><div id="gvl"></div>${CANCELA}`);
  casoVentas(); $('gvb').focus();
}
function casoVentas() {
  const b = norm($('gvb').value.trim()), L = COTS().filter(c => esVenta(c) && (!b || buscaVenta(c, b))).sort((x, y) => y.venta.orden - x.venta.orden);
  $('gvl').innerHTML = L.slice(0, 6).map(c => `<button class="gven" onclick="casoNuevo(${c.num})"><b>${esc(c.venta.nombre || c.cliente || 'Cliente')}</b><small>Orden ${esc(c.venta.orden)} · ${dmy(c.venta.fecha)} · ${esc(vehTxt(c.vehiculo))}</small></button>`).join('') + (L.length > 6 ? '<p class="hint">Escribe para buscar las demás.</p>' : L.length ? '' : '<p class="empty">No encontré esa venta</p>');
}
function casoNuevo(n) {
  const c = buscar(n), P = lineasVenta(c).map(l => ({ t: l.titulo, n: l.nombre, c: l.codigo || '', on: false }));
  if (P.length === 1) P[0].on = true;
  GF = { P, motivo: '', dice: '', pinta() {
    ventana(`${cabV(c)}<p class="lab">Qué pieza</p>${P.map((p, i) => `<label class="rad"><input type="checkbox" ${p.on ? 'checked' : ''} onchange="GF.P[${i}].on=this.checked"><span>${esc(piezaTxt(p))}</span></label>`).join('')}
    <p class="lab">Qué pasó</p>${opcV('motivo', MOTIVOS.map(m => [m, m]))}
    <div class="f" style="margin-top:8px"><small>Qué dice el cliente (opcional)</small><input value="${esc(GF.dice)}" placeholder="Ej: suena al frenar" oninput="GF.dice=this.value"></div>
    <button class="btn red" onclick="casoCrea(${n})">GUARDAR CASO</button>${CANCELA}`);
  } }; GF.pinta();
}
function casoCrea(n) {
  const piezas = GF.P.filter(p => p.on).map(({ t, n, c }) => ({ t, n, c }));
  if (!piezas.length) return toast('Marca qué pieza es'); if (!GF.motivo) return toast('Marca qué pasó');
  const c = buscar(n), k = { id: Date.now().toString(36), fecha: hoyISO(), piezas, motivo: GF.motivo, dice: GF.dice.trim(), est: 'revisar', notas: [] };
  c.venta.casos = [...casosDe(c), k]; cierraV(); casoSube(n, c); toast('Caso anotado. Queda en Garantías hasta que lo resuelvas.', 4000);
}
function casoNota(n, id) {
  ventana(`${cabV(buscar(n))}<div class="f"><small>Nota</small><input id="gnota" placeholder="Ej: el proveedor manda otra el lunes"></div><button class="btn red" onclick="casoAnota(${n},'${id}')">GUARDAR NOTA</button>${CANCELA}`); $('gnota').focus();
}
function casoAnota(n, id) { const t = $('gnota').value.trim(); if (!t) return toast('Escribe la nota'); cierraV(); casoGuarda(n, id, k => { k.notas = [...(k.notas || []), { f: hoyISO(), t }] }) }
function casoCierra(n, id) {
  const c = buscar(n), k = casosDe(c).find(x => x.id === id);
  const plata = (t, f) => `<div class="f"><small>${t}</small><input inputmode="numeric" placeholder="$0" value="${num(GF[f]) ? fmt(GF[f]) : ''}" oninput="GF.${f}=num(this.value);casoSuma()" onchange="this.value=GF.${f}?fmt(GF.${f}):''"></div>`;
  GF = { salida: k.salida || '', devuelto: num(k.devuelto), gasto: num(k.gasto), recupera: num(k.recupera), cierre: k.cierre || hoyISO(), pinta() {
    ventana(`${cabV(c)}<p class="lab">En qué quedó</p>${opcV('salida', Object.entries(SALIDAS))}
    ${GF.salida ? `<p class="lab">Plata · solo para ti</p>${GF.salida === 'dinero' ? plata('Le devolviste al cliente', 'devuelto') : ''}${plata(GF.salida === 'cambio' ? 'Gastaste (pieza nueva, envíos)' : 'Gastaste (envíos u otros)', 'gasto')}${plata('Te devolvió el proveedor', 'recupera')}
    <div class="f"><small>Fecha</small><input type="date" value="${GF.cierre}" onchange="GF.cierre=this.value"></div><p class="gcos" id="gcos"></p>` : ''}
    <button class="btn red" onclick="casoListo(${n},'${id}')">GUARDAR</button>${CANCELA}`); casoSuma();
  } }; GF.pinta();
}
const sumaGF = () => (GF.salida === 'dinero' ? GF.devuelto : 0) + GF.gasto - GF.recupera;
function casoSuma() { const e = $('gcos'), s = e && sumaGF(); if (e) e.innerHTML = s ? `${s > 0 ? 'Este caso te costó' : 'A tu favor'} <b>${fmt(Math.abs(s))}</b>` : 'Este caso no te costó nada' }
function casoListo(n, id) {
  const { salida, devuelto, gasto, recupera, cierre } = GF;
  if (!salida) return toast('Marca en qué quedó'); if (salida === 'dinero' && !devuelto) return toast('Escribe cuánto le devolviste');
  cierraV(); casoGuarda(n, id, k => Object.assign(k, { est: 'listo', salida, devuelto: salida === 'dinero' ? devuelto : 0, gasto, recupera, cierre: cierre || hoyISO() })); toast('Caso resuelto');
}

// ---------- En la venta y en la ficha del cliente ----------
function casoVentaHTML(c) {
  return casosDe(c).map(k => `<a class="gchip g-${k.est}" onclick="verCaso(${c.num})">${k.est === 'listo' ? SALIDAS[k.salida] : 'Garantía: ' + CASOS[k.est].toLowerCase()}</a>`).join('');
}
function verCaso(n) { GFIL = ''; GBUS = String(buscar(n).venta.orden); ir('casos') }
menus();
