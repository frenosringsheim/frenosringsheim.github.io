'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Tienda online (archivo agregado)
// - Inventario único: lo de siempre (cotizaciones y ventas) + lista de precios + datos de la web.
// - Pedidos web: aviso en Inicio, filtro "Web" en Cotizaciones y "Pasar a cotización".
// - Carros abandonados: clientes que dejaron su WhatsApp y no confirmaron en 30 minutos (filtro "Carros").
// No cambia ninguna función existente: las envuelve y agrega pantallas.
// Habla con el puente "Frenos Ringsheim – Tienda" (Apps Script aparte) con tu mismo PIN.
// =====================================================================
const TIENDA_URL = 'https://script.google.com/macros/s/AKfycbziqdZ4u_LEWRFHC4aUmIlQ-7cTntS5Fi8VFk29_wTizFRyyO_5jKgW3LkKOycGsqKF9g/exec';

document.head.insertAdjacentHTML('beforeend', `<style>
.cW{background:#e3f4e9;color:#14643a}
.sw{display:inline-block;font-size:11px;font-weight:700;border-radius:99px;padding:1px 7px;cursor:pointer;border:0;font-family:inherit}.sw.si{background:#e3f4e9;color:#1d6b3c}.sw.no{background:#eceef0;color:#55595f}
.tb{width:100%;border-collapse:collapse;font-size:13.5px}.tb td,.tb th{padding:6px 5px;border-bottom:1px solid #eceef0;text-align:left;vertical-align:middle}.tb th{font-size:11.5px;color:#7a7e84;font-weight:600}
.tb input{width:100%;border:1.5px solid #d5d8dc;border-radius:7px;padding:6px 7px;font:600 15px Barlow,sans-serif;background:#fff;min-width:0}.tb .xx{border:0;background:none;color:#9a9ea4;font-size:18px;cursor:pointer;padding:4px}
.ph2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ph2>div{border:1.5px dashed #cfd2d6;border-radius:10px;padding:8px;text-align:center;font-size:12.5px;color:#55595f;background:#fff}
.ph2 img,.ph2 .up{width:100%;aspect-ratio:1;object-fit:cover;border-radius:7px;display:block;margin-bottom:6px;background:#f4f5f6}.ph2 .up{display:grid;place-items:center;color:#9a9ea4;font-weight:700}
.ph2 label{display:block;border:1px solid #d5d8dc;border-radius:9px;padding:7px;margin-top:6px;font-weight:700;color:#1c1e21;cursor:pointer;background:linear-gradient(180deg,#fff,#eceef0)}.ph2 input{display:none}
.sw.dt{background:#fde3e5;color:#b3121f}.dtsw{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1.5px solid #d5d8dc;border-radius:12px;padding:12px;background:#fff;margin-top:8px}.dtsw b{font-size:16px}.dtsw small{display:block;color:#55595f;font-size:12.5px;font-weight:400}.tog{width:54px;height:30px;border-radius:99px;border:0;background:#cfd2d6;position:relative;cursor:pointer;flex:none}.tog::after{content:'';position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:left .15s}.tog.on{background:#1f8f4e}.tog.on::after{left:27px}.chs{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.chs button{border:1.5px solid #d5d8dc;background:#fff;border-radius:99px;padding:6px 11px;font:600 13.5px Barlow,sans-serif;cursor:pointer}.chs button.on{border-color:var(--rojo);background:rgba(200,16,46,.07);color:var(--rojo)}
.pbx{display:inline-block;margin-top:6px;border:1.5px solid #d5d8dc;background:#fff;color:#55595f;border-radius:9px;padding:7px 12px;font:700 13px Barlow,sans-serif;cursor:pointer;white-space:nowrap}.pbx.on{border-color:var(--rojo);background:var(--rojo);color:#fff}.pbx:disabled{opacity:.5}
.pubar{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1.5px solid #d5d8dc;border-radius:12px;background:#fff;padding:9px 12px;margin-top:8px;font-size:15px}.pubar small{display:block;color:#55595f;font-size:12.5px}.pubar .pbx{margin:0;padding:10px 14px;font-size:14px}.pubar.ok{background:#e3f4e9;border-color:#b9e0c7}
.pubs{max-height:46vh;overflow:auto}.pubs small{display:block;color:#7a7e84;font-size:12px;font-weight:400}.pubs .mal{color:#b3121f;font-weight:600}
.cwwa{background:#1faa59!important;color:#fff!important;border-color:#1a9a50!important}
.calf{display:grid;grid-template-columns:52px 1fr;gap:8px;align-items:center}.calf img{width:52px;height:52px;border-radius:7px;object-fit:cover;background:#eee}
</style>`);

// ---------- Conexión con el puente de la tienda ----------
async function apiT(fn, ...args) {
  if (!/^https:\/\/script\.google\.com\//.test(TIENDA_URL)) throw new Error('Falta conectar la tienda (enlace del puente)');
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 45000);
  let txt;
  try { const r = await fetch(TIENDA_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ pin: PIN, fn, args }), credentials: 'omit', redirect: 'follow', cache: 'no-store', signal: ctl.signal }); txt = await r.text() }
  catch (e) { throw new Error('Sin conexión con la tienda') } finally { clearTimeout(to) }
  let j; try { j = JSON.parse(txt) } catch (e) { throw new Error('La tienda respondió algo raro') }
  if (!j.ok) throw new Error(j.error || 'Error');
  return j.data;
}

// ---------- Datos de la tienda (guardados también en el equipo) ----------
let TW = LS.get('rs-tw', { inventario: [], tienda: [], codigos: [], compat: [] });
let PW = LS.get('rs-pw', []);
// Pedidos eliminados: la lista se guarda en Ajustes de la planilla (pwEliminados) y en este equipo.
const PWDEL = new Set(LS.get('rs-pw-del', []));
const pwDelSrv = () => { try { return JSON.parse((DB.r.aj && DB.r.aj.pwEliminados) || '[]') } catch (e) { return [] } };
const PWV = () => { const srv = new Set(pwDelSrv()); return PW.filter(p => !PWDEL.has(p.id) && !srv.has(p.id)) };
const PWNUEVOS = () => PWV().filter(p => p.estado === 'Nuevo');
// Carros abandonados (pestaña "Carros" de la planilla). Los descartados no se muestran.
let CW = LS.get('rs-cw', []);
const CWV = () => CW.filter(c => c.estado !== 'Descartado');
const CWNUEVOS = () => CW.filter(c => c.estado === 'Abierto');
// La planilla convierte la fecha del pedido y a veces llega como "Tue Dec 29" + "2026 ": se deja como 2026-12-29 (esa forma no trae la hora).
function fechaPed(p) { if (/^\d{4}-/.test(p.fecha)) return Object.assign(p, { hora: String(p.hora || '').trim().replace(/^\d:/, '0$&') }); const d = new Date(p.fecha + ' ' + p.hora); return isNaN(d) ? p : Object.assign(p, { fecha: new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), hora: '' }) }
// Líquido con pastillas: el cliente ve y paga 10% menos, pero la planilla guarda el precio lleno del líquido que está en Inventario. Se deja como lo vio el cliente.
// Los pedidos antiguos traen el ATE sin categoría y ya con su descuento: no se tocan.
function liqWeb(p) {
  if (!(p.items || []).some(i => i.categoria === 'pastillas')) return p;
  p.items.forEach(i => { if (i.categoria !== 'liquido' || !(i.precio > 0)) return; const n = Math.round(i.precio * .9); p.total = Number(p.total) - (i.precio - n) * i.cant; i.precio = n });
  return p;
}
async function bajarTienda() {
  if (!PIN || !/^https:/.test(TIENDA_URL)) return;
  try {
    const [inv, ped] = await Promise.all([apiT('inventarioWeb'), apiT('pedidosWeb')]);
    TW = inv; PW = ped.map(fechaPed).map(liqWeb); LS.set('rs-tw', TW); LS.set('rs-pw', PW);
    // Si el puente todavía no tiene carros (versión anterior), se sigue igual.
    try { CW = (await apiT('carrosWeb', 30)).map(liqWeb); LS.set('rs-cw', CW) } catch (e) { console.warn('Carros:', e.message) }
    menus(); if (['inicio', 'tablero', 'web', 'inventario'].includes(VISTA)) PINTA[VISTA](); refrescaCat();
  } catch (e) { console.warn('Tienda:', e.message) }
}
// Se descarga junto con tus datos de siempre.
{ const _bajar = bajar; bajar = async function () { await _bajar(); bajarTienda() } }

// ---------- Portadas automáticas según marca + tipo ----------
const URL_PORTADAS = 'img/productos/';
const PORTADA = { 'gtx gold ceramic|pastillas': 'gtx-gold-ceramic-pastillas', 'gtx|pastillas': 'ital-brakes-gtx-pastillas', 'gtx classic|pastillas': 'ital-brakes-gtx-pastillas', 'gtx silver ceramic|pastillas': 'ital-brakes-gtx-pastillas', 'gtx|discos': 'gtx-discos', 'gtx high carbon|discos': 'gtx-high-carbon-discos', 'gtx|tambores': 'gtx-discos', 'gtx|patines': 'gtx-patines', 'pm|pastillas': 'pm-pastillas', 'pm|discos': 'pm-discos', 'pm|tambores': 'pm-discos', 'brembo|pastillas': 'brembo-pastillas', 'brembo|discos': 'brembo-discos', 'ap|pastillas': 'ap-pastillas' };
const marcaReal = m => { const n = String(m || '').toLowerCase().replace(/ital[- ]?brakes?\s*/, '').trim(); return n || String(m || '').toLowerCase() };
const portada = (marca, tipo) => { const k = PORTADA[marcaReal(marca) + '|' + String(tipo || '').toLowerCase()]; return k ? URL_PORTADAS + k + '.jpg' : '' };
const tipoTxt = (t, pos) => { const b = { pastillas: 'Pastillas', discos: 'Discos', tambores: 'Tambores', patines: 'Patines', liquido: 'Líquido' }[String(t).toLowerCase()] || (t || 'Producto'); if (!pos) return b; const m = /discos|tambores|patines/i.test(t); return b + ' ' + (/^tras/i.test(pos) ? (m ? 'traseros' : 'traseras') : (m ? 'delanteros' : 'delanteras')) };

// ---------- Inventario único ----------
// Junta: filas de la planilla (lista de precios y cotizaciones) + lo calculado de tus cotizaciones/ventas (último costo).
function INVU() {
  const loc = {}; INV().forEach(r => loc[r.sku] = r);
  const ti = {}; (TW.tienda || []).forEach(t => ti[t.sku] = t);
  const filas = {};
  (TW.inventario || []).forEach(r => { filas[r.sku] = Object.assign({}, r); if (!r.marca) { const s = /-([A-Z]{2,})$/.exec(String(r.sku).toUpperCase()); if (s) filas[r.sku].marca = s[1] } });
  // El precio y el neto son siempre los de la planilla: lo que cambies en una cotización queda solo en esa cotización.
  Object.values(loc).forEach(r => { const nuevo = !filas[r.sku]; const f = filas[r.sku] = filas[r.sku] || { sku: r.sku, codigo: r.codigo, marca: r.marca, descripcion: r.descripcion, tipo: '', neto: 0, precio: 0, costo: 0, fechaCosto: '', compat: '' };
    if (nuevo && r.neto) { f.neto = r.neto; f.precio = precioVenta(r.neto) } if (r.codigo) f.codigo = r.codigo; if (r.costo) { f.costo = r.costo; f.fechaCosto = r.fechaCosto } f.vehCot = [...r.compat] });
  const cods = {}; (TW.codigos || []).forEach(c => cods[c.cod] = c);
  const comp = {}; (TW.compat || []).forEach(c => (comp[c[0]] = comp[c[0]] || []).push(c.slice(1)));
  const g = {};
  Object.values(filas).forEach(f => { const k = String(f.codigo || 'SIN CÓDIGO').toUpperCase(); const t = ti[f.sku] || { en: false, dest: false, foto: '', dto: false };
    const c = g[k] = g[k] || Object.assign({ cod: String(f.codigo || 'SIN CÓDIGO').trim(), tipo: '', pos: '', medidas: '', dibujo: '', nombre: '', desc: '' }, cods[k] || {}, { cod: String(f.codigo || 'SIN CÓDIGO').trim(), cal: [], comp: comp[k] || [], vehCot: new Set() });
    if (!c.tipo && f.tipo) c.tipo = f.tipo; if (!c.pos) c.pos = /TRAS/i.test(f.descripcion) ? 'Trasera' : /DELANT/i.test(f.descripcion) ? 'Delantera' : '';
    (f.vehCot || []).forEach(v => c.vehCot.add(v));
    c.cal.push(Object.assign({}, f, { en: !!t.en, dest: !!t.dest, foto: t.foto || '', dto: !!t.dto })) });
  return Object.values(g).sort((a, b) => a.cod.localeCompare(b.cod));
}
// Discos que el proveedor vende por lado. En Códigos, el nombre del que se publica dice los dos: "... D1128 derecho + D1129 izquierdo".
// Se muestran, cotizan y piden como un solo par: suelto, el otro lado no se vende (serían dos discos iguales).
const RE_PAR = /\b([DT]\d+) derech[oa] \+ ([DT]\d+) izquierd[oa]/i;
function parDe(cod) {
  const k = String(cod || '').trim().toUpperCase(); if (!k) return null;
  for (const c of TW.codigos || []) { const m = RE_PAR.exec(c.nombre || ''); if (!m) continue;
    const der = m[1].toUpperCase(), izq = m[2].toUpperCase(), main = String(c.cod).toUpperCase();
    if ((k === der || k === izq) && (main === der || main === izq)) return { main, der, izq, otro: main === der ? izq : der, txt: der + ' + ' + izq } }
  return null;
}
const esLadoOculto = cod => { const p = parDe(cod); return !!p && p.main !== String(cod).trim().toUpperCase() };
const codVer = cod => { const p = parDe(cod); return p ? p.txt : String(cod || '') };
let IBUS2 = '', ICOD = null;
// Filtros de la lista y cuántos códigos se dibujan (de a INVPAG, para que abra rápido en el celular).
const INVPAG = 30; let IFIL = { tipo: '', pos: '', auto: '' }, IMAX = INVPAG, ILISTA = [], ISEL = [], IRELOJ = 0;
const tipoInv = c => ['pastillas', 'discos', 'tambores', 'patines', 'liquido'].find(v => norm(c.tipo).toLowerCase().startsWith(v.slice(0, 5))) || '';
const posInv = c => /^tras/i.test(c.pos) ? 'Trasera' : /^del/i.test(c.pos) ? 'Delantera' : '';
const marcasInv = c => c.comp.length ? c.comp.map(x => norm(x[0]).trim()) : [...c.vehCot].map(v => norm(v).split(' ')[0]);
TAB.tprod = 'inventario'; TAB.tcargar = 'inventario'; TAB.tprecios = 'inventario';
PINTA.inventario = () => {
  titulo('INVENTARIO', 'Cotizaciones, ventas y tu lista de precios');
  armaIL();
  $('view').innerHTML = `<div class="bd"><div class="g2"><button class="btn red" onclick="ir('tcargar')">CARGAR LISTA DE PRECIOS</button><button class="btn sl" onclick="ICOD=null;ir('tprod')">+ Producto a mano</button></div>
  <div class="g2" style="margin-top:8px"><button class="btn sl" onclick="ir('tprecios')">Cambiar precios por SKU</button><button class="btn sl" onclick="ir('tpdf')">Leer catálogo PDF</button></div>
  <input class="search" style="margin-top:10px" placeholder="Código, SKU, marca o vehículo" value="${esc(IBUS2)}" oninput="IBUS2=this.value;clearTimeout(IRELOJ);IRELOJ=setTimeout(()=>{IMAX=INVPAG;pintaInvU()},200)">
  <div class="fils">${selInv('tipo', 'Todo tipo', [...new Set(ILISTA.map(x => x.tipo))].filter(Boolean).map(t => [t, tipoTxt(t)]))}${selInv('pos', 'Delantera y trasera', [['Delantera', 'Delantera'], ['Trasera', 'Trasera']])}${selInv('auto', 'Todas las marcas', [...new Set(ILISTA.flatMap(x => x.autos))].filter(Boolean).sort().map(m => [m, m]))}</div><div id="ilst"></div></div>`;
  pintaInvU();
};
function armaIL() { const I = INVU(); ILISTA = I.filter(c => !esLadoOculto(c.cod)).map(c => { const p = parDe(c.cod); c.par = p; c.lado = p && I.find(x => String(x.cod).toUpperCase() === p.otro) || null; return c }).map(c => ({ c, tipo: tipoInv(c), pos: posInv(c), autos: marcasInv(c), txt: norm([c.cod, c.nombre, ...(c.lado ? c.lado.cal.map(x => c.lado.cod + ' ' + x.sku + ' ' + x.descripcion) : []), ...c.cal.map(x => x.sku + ' ' + x.marca + ' ' + x.descripcion), ...c.comp.map(x => x[0] + ' ' + x[1]), ...c.vehCot].join(' ')) })) }
// En un par van los dos SKU, porque al proveedor se le piden los dos.
function skuPar(c, x) { const y = c.lado && c.lado.cal.find(z => norm(z.marca).trim() === norm(x.marca).trim()); return !y ? x.sku : c.par.main === c.par.der ? x.sku + ' + ' + y.sku : y.sku + ' + ' + x.sku }
function selInv(k, todos, ops) { return `<select aria-label="${todos}" class="${IFIL[k] ? 'on' : ''}" onchange="IFIL.${k}=this.value;this.className=this.value?'on':'';IMAX=INVPAG;pintaInvU()"><option value="">${todos}</option>${ops.map(([v, t]) => `<option value="${esc(v)}"${IFIL[k] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>` }
function limpiaInv() { IBUS2 = ''; IFIL = { tipo: '', pos: '', auto: '' }; IMAX = INVPAG; PINTA.inventario() }
function pintaInvU() {
  if (!$('ilst')) return;
  const b = norm(IBUS2).trim(), F = IFIL, hay = b || F.tipo || F.pos || F.auto;
  const L = ISEL = ILISTA.filter(x => (!b || x.txt.includes(b)) && (!F.tipo || x.tipo === F.tipo) && (!F.pos || x.pos === F.pos) && (!F.auto || x.autos.includes(F.auto))).map(x => x.c);
  $('ilst').innerHTML = (L.length ? `<p class="cta">${L.length} código${L.length === 1 ? '' : 's'}${hay ? ' · <a onclick="limpiaInv()">Limpiar filtros</a>' : ''}</p>` : '') + barraPub(L) + (L.length ? L.slice(0, IMAX).map(c => { const f0 = c.cal.find(x => x.foto) || c.cal[0]; const img = (f0 && f0.foto) || portada(f0 && f0.marca, c.tipo);
    const autos = c.comp.length ? c.comp.map(x => `${x[0]} ${x[1]}${x[2] ? ' ' + x[2] + (x[3] ? '-' + x[3] : '+') : ''}`) : [...c.vehCot];
    return `<div class="card inv" onclick="ICOD='${esc(c.cod)}';ir('tprod')" style="cursor:pointer"><div class="ch" style="display:flex;gap:10px;align-items:center">${img ? `<img src="${esc(img)}" alt="" style="width:46px;height:46px;border-radius:7px;object-fit:cover">` : ''}<div style="flex:1"><b style="font:800 16px 'Barlow Condensed';color:var(--rojo);letter-spacing:.04em">${esc(codVer(c.cod))}</b><small style="display:block;color:#55595f;font-size:12px">${esc(c.par ? tipoTxt(c.tipo, c.pos) + ' · 1 derecho + 1 izquierdo' : c.nombre || tipoTxt(c.tipo, c.pos))}${c.medidas ? ' · ' + esc(c.medidas) : ''}</small></div><span style="color:var(--rojo);font-weight:700;font-size:13px">Editar ›</span></div>
    <div class="sr"><div class="hd">MARCA · SKU</div><span class="hd">NETO PROV.</span><span class="hd">VENTA</span><span class="hd">ÚLT. COSTO</span></div>
    ${c.cal.map(x => `<div class="sr"><div><b>${esc(x.marca)}</b><small>${esc(skuPar(c, x))} · <span class="sw ${x.en ? 'si' : 'no'}">${x.en ? 'En tienda' : 'Oculto en web'}</span>${dtoAplica(x, c.tipo) ? ` <span class="sw dt">-${DTO().pct}%</span>` : ''}</small>${botonPub(c, x)}</div><span>${x.neto ? fmt(x.neto) : '—'}</span><span>${x.precio ? fmt(x.precio) : '—'}</span><span>${x.costo ? fmt(x.costo) + `<small>${dmy(x.fechaCosto)}</small>` : '—'}</span></div>`).join('')}
    ${autos.length ? `<div class="cp">Compatible: ${esc(autos.join(' · '))}</div>` : ''}</div>` }).join('') + (L.length > IMAX ? `<button class="btn sl" onclick="IMAX+=INVPAG;pintaInvU()">Ver más (quedan ${L.length - IMAX})</button>` : '')
    : `<p class="empty">${hay ? 'Sin coincidencias. <a onclick="limpiaInv()">Limpiar filtros</a>' : 'Aún no hay productos. Carga tu lista de precios o guarda cotizaciones.'}</p>`);
}

// ---------- Publicar en la web desde la lista ----------
// Solo cambia "En tienda" (pestaña Tienda de la planilla): no toca precios, autos ni fotos.
// "Publicar" es por SKU. "Publicar todo" toma solo lo que está filtrado en pantalla y siempre muestra la lista antes.
let PUB = null, PUBN = [], PUBT = 0, PUBOC = false; // PUB: ventana abierta · PUBN: lo último publicado (para deshacer) · PUBOC: guardando
// Por qué no se puede mostrar en la web (el puente exige código y precio, y que esté en la planilla).
const pubFalta = (c, x) => !(TW.inventario || []).some(r => r.sku === x.sku) ? 'todavía no está en la planilla' : !x.precio ? 'le falta el precio' : c.cod === 'SIN CÓDIGO' ? 'le falta el código' : esLadoOculto(c.cod) ? 'se vende solo dentro del par ' + codVer(c.cod) : '';
// Misma marca y código ya a la venta con otro SKU: el cliente vería dos precios con el mismo nombre.
const pubRep = (c, x) => c.cal.find(y => y.en && y.sku !== x.sku && norm(y.marca).trim() === norm(x.marca).trim());
const pubPrecio = (c, x) => precioWeb(x, x.dto, c.tipo || x.tipo).precio;
function botonPub(c, x) {
  return x.en ? `<button class="pbx" ${PUBOC ? 'disabled' : ''} data-sku="${esc(x.sku)}" onclick="event.stopPropagation();ocultaUno(this.dataset.sku)">Ocultar</button>`
    : `<button class="pbx on" ${PUBOC ? 'disabled' : ''} data-sku="${esc(x.sku)}" onclick="event.stopPropagation();publicaUno(this.dataset.sku)">Publicar en web</button>`;
}
function barraPub(L) {
  const n = L.reduce((s, c) => s + c.cal.filter(x => !x.en).length, 0);
  return (PUBN.length && Date.now() - PUBT < 6e5 ? `<div class="pubar ok"><span><b>${PUBN.length === 1 ? 'Publicaste 1 producto' : `Publicaste ${PUBN.length} productos`}</b><small>Se ve en la tienda en unos minutos</small></span><button class="pbx" ${PUBOC ? 'disabled' : ''} onclick="enviaPub(PUBN, false)">Deshacer</button></div>` : '')
    + (n ? `<div class="pubar"><span><b>${n === 1 ? '1 oculto en web' : `${n} ocultos en web`}</b><small>de lo que ves en esta lista</small></span><button class="pbx on" ${PUBOC ? 'disabled' : ''} onclick="abrePub()">${n === 1 ? 'Publicar' : 'Publicar todo'}</button></div>` : '');
}
const buscaSku = sku => { for (const c of INVU()) { const x = c.cal.find(y => y.sku === sku); if (x) return { c, x } } return null };
function publicaUno(sku) {
  const r = buscaSku(sku); if (!r) return;
  const f = pubFalta(r.c, r.x); if (f) return toast('No se puede publicar: ' + f, 4500);
  const y = pubRep(r.c, r.x); if (y && !confirm(`Ya vendes ${r.c.cod} ${r.x.marca} a ${fmt(pubPrecio(r.c, y))}. Si publicas esta también, el cliente verá dos precios con el mismo nombre. ¿Publicar igual?`)) return;
  enviaPub([sku], true);
}
function ocultaUno(sku) {
  const r = buscaSku(sku); if (r && confirm(`¿Ocultar ${r.c.cod} ${r.x.marca} de la web? Sigue en tu inventario.`)) enviaPub([sku], false);
}
// Las repetidas parten sin marcar: se pueden marcar a mano.
function abrePub() {
  const van = new Set(); PUB = [];
  ISEL.forEach(c => [...c.cal].filter(x => !x.en).sort((a, b) => a.precio - b.precio).forEach(x => {
    const falta = pubFalta(c, x), k = c.cod + '|' + norm(x.marca).trim(), rep = !falta && (!!pubRep(c, x) || van.has(k)); if (!falta) van.add(k);
    PUB.push({ sku: x.sku, cod: c.cod, marca: x.marca, precio: pubPrecio(c, x), falta, rep, autos: c.comp.length, on: !falta && !rep }) }));
  ventana(`<p class="lab" style="margin-top:0">Publicar en la web</p><div class="pubs">${PUB.map((p, i) => `<label class="rad"><input type="checkbox" ${p.on ? 'checked' : ''} ${p.falta ? 'disabled' : ''} onchange="PUB[${i}].on=this.checked;cuentaPub()"><span><b>${esc(p.cod)}</b> ${esc(p.marca)}${p.falta ? '' : ' · ' + fmt(p.precio)}<small>${esc(p.sku)}</small>${p.falta ? `<small class="mal">No se puede: ${p.falta}</small>` : p.rep ? '<small class="mal">Repetido: misma marca y código que otro</small>' : ''}${!p.falta && !p.autos ? '<small class="mal">Sin autos compatibles</small>' : ''}</span></label>`).join('')}</div>
  <button class="btn red" id="pubb" onclick="const L=PUB.filter(p=>p.on).map(p=>p.sku);cierraV();enviaPub(L,true)"></button><button class="btn sl" style="color:var(--gris)" onclick="cierraV()">Cancelar</button>`);
  cuentaPub();
}
function cuentaPub() { const n = PUB.filter(p => p.on).length, b = $('pubb'); b.disabled = !n; b.textContent = n ? `PUBLICAR ${n} PRODUCTO${n === 1 ? '' : 'S'}` : 'MARCA AL MENOS UNO' }
// Repinta solo la lista: no se pierden el filtro, lo escrito ni el lugar donde ibas.
function repintaPub() { if (VISTA !== 'inventario') return; const y = scrollY; armaIL(); pintaInvU(); scrollTo(0, y) }
async function enviaPub(skus, en) {
  if (PUBOC || !skus.length) return;
  PUBOC = true; repintaPub(); toast(en ? 'Publicando…' : 'Ocultando…', 45000);
  try {
    const r = await apiT('publicarWeb', skus, en);
    TW = r.web; LS.set('rs-tw', TW); PUBN = en ? r.skus : []; PUBT = Date.now();
    const n = r.skus.length;
    toast(en ? (n ? `Listo: ${n} publicado${n === 1 ? '' : 's'}. Se ve en la tienda en unos minutos.` : 'No se publicó ninguno') : `Listo: ${n} oculto${n === 1 ? '' : 's'} en la web`, 5000);
  } catch (e) { toast('No se pudo: ' + e.message, 6000) }
  PUBOC = false; repintaPub();
}

// ---------- Ficha de un código ----------
let FC = null;
PINTA.tprod = () => {
  if (ICOD && esLadoOculto(ICOD)) ICOD = parDe(ICOD).main;
  if (!FC || FC._cod !== ICOD) { const c = ICOD && INVU().find(x => x.cod === ICOD);
    FC = c ? { _cod: ICOD, cod: c.cod, tipo: (['pastillas','discos','tambores','patines','liquido'].find(v => String(c.tipo || '').toLowerCase().startsWith(v.slice(0, 5))) || 'pastillas'), pos: c.pos, medidas: c.medidas, dibujo: c.dibujo, nombre: c.nombre, desc: c.desc,
      calidades: c.cal.map(x => ({ sku: x.sku, marca: x.marca, neto: x.neto, precio: x.precio, costo: x.costo, fechaCosto: x.fechaCosto, en: x.en, dest: x.dest, foto: x.foto, dto: x.dto })),
      compat: c.comp.length ? c.comp.map(x => x.slice()) : [...c.vehCot].map(v => { const p = v.split(' '); return [p[0] || '', p.slice(1, -1).join(' ') || p[1] || '', /^\d{4}$/.test(p[p.length - 1]) ? p[p.length - 1] : '', '', ''] }) }
      : { _cod: null, cod: '', tipo: 'pastillas', pos: 'Delantera', medidas: '', dibujo: '', nombre: '', desc: '', calidades: [{ sku: '', marca: '', neto: 0, precio: 0, en: true, dest: false, foto: '' }], compat: [['', '', '', '', '']] } }
  const p = FC;
  titulo(p._cod ? 'PRODUCTO ' + codVer(p.cod) : 'NUEVO PRODUCTO', 'Lo marcado "En tienda" se ve en la web');
  const fotoCal = p.calidades.find(x => x.foto) || p.calidades[0] || {};
  $('view').innerHTML = `<div class="bd">
  <p class="lab" style="margin-top:0">La pieza (forma)</p>
  <div class="vg"><div class="f"><small>Código</small><input value="${esc(p.cod)}" ${p._cod ? 'readonly' : ''} oninput="FC.cod=this.value.trim()"></div>
  <div class="f"><small>Tipo</small><select onchange="FC.tipo=this.value;PINTA.tprod()">${[['pastillas','Pastillas'],['discos','Discos'],['tambores','Tambores'],['patines','Patines'],['liquido','Líquido de frenos']].map(([v,t])=>`<option value="${v}"${String(p.tipo).toLowerCase().startsWith(v.slice(0,5))?' selected':''}>${t}</option>`).join('')}</select></div>
  <div class="f"><small>Posición (Delantera / Trasera)</small><input value="${esc(p.pos)}" oninput="FC.pos=this.value"></div>
  <div class="f"><small>Medidas (mm)</small><input value="${esc(p.medidas)}" placeholder="largo x alto x espesor" oninput="FC.medidas=this.value"></div></div>
  <div class="f" style="margin-top:6px"><small>Nombre en la tienda (vacío = automático)</small><input value="${esc(p.nombre)}" placeholder="${esc(tipoTxt(p.tipo, p.pos))}" oninput="FC.nombre=this.value"></div>
  <p class="lab">Fotos</p>
  <div class="ph2"><div>${fotoCal.foto ? `<img src="${esc(fotoCal.foto)}">` : portada(fotoCal.marca, p.tipo) ? `<img src="${esc(portada(fotoCal.marca, p.tipo))}">` : '<span class="up">Sin foto</span>'}<b>${fotoCal.foto ? 'Foto real' : 'Portada automática'}</b><br>${fotoCal.foto ? esc(fotoCal.marca) : 'según marca y tipo'}
   <label>Subir foto real<input type="file" accept="image/*" onchange="subeFoto(this,'cal')"></label></div>
   <div>${p.dibujo ? `<img src="${esc(p.dibujo)}">` : '<span class="up">Sin dibujo</span>'}<b>Dibujo con medidas</b><br>forma de la pieza
   <label>Subir dibujo<input type="file" accept="image/*" onchange="subeFoto(this,'dib')"></label></div></div>
  <p class="lab">Calidades · neto y costo solo para ti</p>
  <div class="card" style="margin-top:0;padding:4px 10px 8px">
  ${p.calidades.map((c, i) => `<div style="border-bottom:1px solid #eceef0;padding:8px 0">
   <div class="vg"><div class="f"><small>Marca / calidad</small><input value="${esc(c.marca)}" oninput="FC.calidades[${i}].marca=this.value"></div><div class="f"><small>SKU (solo tú)</small><input value="${esc(c.sku)}" ${c.sku && p._cod ? 'readonly' : ''} oninput="FC.calidades[${i}].sku=this.value.trim()"></div>
   <div class="f"><small>${PAR(p.tipo) ? 'Neto proveedor por unidad' : 'Neto proveedor'}</small><input inputmode="numeric" value="${c.neto ? fmt(PAR(p.tipo) ? c.neto / 2 : c.neto) : ''}" onchange="setNeto(${i},this)"></div><div class="f"><small>${PAR(p.tipo) ? 'Venta del par, IVA incl.' : 'Venta IVA incl.'}</small><input inputmode="numeric" id="pv${i}" value="${c.precio ? fmt(c.precio) : ''}" onchange="FC.calidades[${i}].precio=num(this.value);this.value=FC.calidades[${i}].precio?fmt(FC.calidades[${i}].precio):''"></div></div>
   <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px;font-size:13px">
    <button class="sw ${c.en ? 'si' : 'no'}" onclick="FC.calidades[${i}].en=!FC.calidades[${i}].en;PINTA.tprod()">${c.en ? 'En tienda: Sí' : 'En tienda: No'}</button>
    <button class="sw ${c.dest ? 'si' : 'no'}" onclick="FC.calidades[${i}].dest=!FC.calidades[${i}].dest;PINTA.tprod()">${c.dest ? 'Destacado: Sí' : 'Destacado: No'}</button>
    ${p.tipo === 'liquido' ? '' : `<button class="sw ${c.dto ? 'dt' : 'no'}" onclick="FC.calidades[${i}].dto=!FC.calidades[${i}].dto;PINTA.tprod()">${c.dto ? 'En descuento: Sí' : 'En descuento: No'}</button>`}
    <span style="color:#55595f">Últ. costo: <b>${c.costo ? fmt(c.costo) + ' (' + dmy(c.fechaCosto) + ')' : '—'}</b></span>
    ${c.foto ? `<button class="sw no" onclick="FC.calidades[${i}].foto='';PINTA.tprod()">Quitar foto real</button>` : ''}
    ${!c.sku || !p._cod ? `<button class="sw no" onclick="FC.calidades.splice(${i},1);PINTA.tprod()">Quitar</button>` : ''}</div></div>`).join('')}
  <button class="btn sl" style="padding:8px;font-size:14px" onclick="FC.calidades.push({sku:'',marca:'',neto:0,precio:0,en:true,dest:false,foto:''});PINTA.tprod()">+ Agregar otra calidad</button></div>
  <p class="lab">Autos compatibles</p>
  <div class="card" style="margin-top:0;padding:4px 8px 8px"><table class="tb"><tr><th>Marca</th><th>Modelo</th><th style="width:64px">Desde</th><th style="width:64px">Hasta</th><th style="width:26px"></th></tr>
  ${p.compat.map((c, i) => `<tr><td><input value="${esc(c[0])}" oninput="FC.compat[${i}][0]=this.value"></td><td><input value="${esc(c[1])}" oninput="FC.compat[${i}][1]=this.value"></td><td><input inputmode="numeric" value="${esc(c[2])}" oninput="FC.compat[${i}][2]=this.value"></td><td><input inputmode="numeric" placeholder="—" value="${esc(c[3])}" oninput="FC.compat[${i}][3]=this.value"></td><td><button class="xx" onclick="FC.compat.splice(${i},1);PINTA.tprod()">✕</button></td></tr>`).join('')}</table>
  <button class="btn sl" style="padding:8px;font-size:14px" onclick="FC.compat.push(['','','','','']);PINTA.tprod()">+ Agregar auto</button></div>
  <button class="btn red" id="gcod" onclick="guardaCod()">GUARDAR</button>
  <p class="hint">El último costo se sigue llenando solo cuando pasas una cotización a venta, como siempre. Lo que quede "En tienda: No" no se ve en la web, pero queda en tu inventario.</p></div>`;
};
// Discos y tambores: el proveedor da el precio por unidad y se vende por par (igual que el cotizador: neto x2).
const PAR = t => /^(discos|tambores)$/i.test(String(t || ''));
function setNeto(i, el) { const c = FC.calidades[i]; const u = num(el.value); c.neto = u * (PAR(FC.tipo) ? 2 : 1); el.value = u ? fmt(u) : ''; if (c.neto) { c.precio = precioVenta(c.neto); $('pv' + i).value = fmt(c.precio) } }
async function guardaCod() {
  const p = FC; if (!p.cod) return toast('Escribe el código');
  if (!p.calidades.some(c => c.sku)) return toast('Agrega al menos una calidad con su SKU');
  if (!(TW.inventario || []).length) return toast('Tu inventario aún no se descarga. Toca Refrescar y vuelve a intentar.', 5000);
  const b = $('gcod'); b.disabled = true; b.textContent = 'Guardando…';
  try {
    TW = await apiT('guardarCodigoWeb', { cod: p.cod, tipo: p.tipo, pos: p.pos, medidas: p.medidas, dibujo: p.dibujo, nombre: p.nombre, desc: p.desc,
      calidades: p.calidades.filter(c => c.sku).map(c => ({ sku: c.sku, marca: c.marca, neto: c.neto, precio: c.precio, en: c.en, dest: c.dest, foto: c.foto, dto: !!c.dto })),
      compat: p.compat.filter(c => c[0] && c[1]) });
    LS.set('rs-tw', TW); FC = null; ICOD = p.cod; toast('Guardado. La tienda se actualiza en unos minutos.'); ir('inventario');
  } catch (e) { toast('No se pudo guardar: ' + e.message, 6000); b.disabled = false; b.textContent = 'GUARDAR' }
}
// Achica la foto en el celular antes de subirla (máx. 1200 px).
function achica(file) { return new Promise((ok, mal) => { const img = new Image(); img.onload = () => { const s = Math.min(1, 1200 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .85).split(',')[1]); URL.revokeObjectURL(img.src) }; img.onerror = () => mal(new Error('No pude leer la foto')); img.src = URL.createObjectURL(file) }) }
async function subeFoto(inp, que) {
  const f = inp.files && inp.files[0]; if (!f) return;
  toast('Subiendo foto…', 20000);
  try { const b64 = await achica(f); const r = await apiT('subirFotoWeb', (FC.cod || 'foto') + '-' + que + '.jpg', b64, 'image/jpeg');
    if (que === 'dib') FC.dibujo = r.url; else { const c = FC.calidades.find(x => x.sku) || FC.calidades[0]; c.foto = r.url }
    PINTA.tprod(); toast('Foto lista. Presiona GUARDAR para dejarla en la tienda.') }
  catch (e) { toast('No se pudo subir: ' + e.message, 6000) }
}

// ---------- Cargar lista de precios ----------
// Lee el mismo formato del carrito del proveedor. Los autos salen de la descripción.
// Entiende "DISCO DE FRENO DELANTERO AUDI A6 1.8 TFSI 14- / 2.0TDI 12-" y las formas cortas "D.FR.AUDI A3 05-13/ GOLF V -10/ ... DEL." y "TAMB.FR. ... TRAS..".
// Cada tramo entre "/" puede traer solo el modelo (la marca se busca en tu inventario) o solo el motor (mismo modelo del tramo anterior).
const AUTO_MARCAS = ['ACURA', 'ALFA ROMEO', 'AUDI', 'BAIC', 'BMW', 'BRILLIANCE', 'BYD', 'CADILLAC', 'CHANGAN', 'CHERY', 'CHEVROLET', 'CHRYSLER', 'CITROEN', 'CUPRA', 'DAEWOO', 'DAIHATSU', 'DFSK', 'DODGE', 'DONGFENG', 'DS', 'EXEED', 'FAW', 'FIAT', 'FORD', 'FOTON', 'GAC', 'GEELY', 'GREAT WALL', 'HAVAL', 'HONDA', 'HYUNDAI', 'INFINITI', 'ISUZU', 'IVECO', 'JAC', 'JAGUAR', 'JEEP', 'JETOUR', 'KIA', 'LAND ROVER', 'LEXUS', 'LIFAN', 'MAHINDRA', 'MAXUS', 'MAZDA', 'MERCEDES BENZ', 'MERCEDES', 'MG', 'MINI', 'MITSUBISHI', 'NISSAN', 'OMODA', 'OPEL', 'PEUGEOT', 'PORSCHE', 'RAM', 'RENAULT', 'SAMSUNG', 'SEAT', 'SKODA', 'SSANGYONG', 'SUBARU', 'SUZUKI', 'TOYOTA', 'VOLKSWAGEN', 'VOLVO', 'VW'];
// Marca de un modelo que viene suelto, según la Compatibilidad que ya tienes. Si calza con la marca anterior, se queda esa.
function marcaDeModelo(mod, antes) {
  const w = norm(mod).split(/[\s(]/)[0], ms = new Set();
  ((typeof TW !== 'undefined' && TW.compat) || []).forEach(c => { if (norm(c[2]).split(/[\s(]/)[0] === w) ms.add(norm(c[1])) });
  if (w === 'GOLF' || w === 'SCIROCCO') return 'VOLKSWAGEN';
  return !ms.size || ms.has(antes) ? antes : ms.size === 1 ? [...ms][0] : antes;
}
// "BORA -AUDI", "MONZA-OPEL", "00/07 - CITROEN" y "2011- GEELY" (en este último el guion es del año y se deja).
const MARCA_GUION = new RegExp('((?:[A-Z)]|\\d(?=\\s))\\s*-|\\d-\\s)\\s*(?=(?:' + AUTO_MARCAS.join('|') + ')(?:[\\s/]|$))', 'g');
function autosDe(desc) {
  const anio = y => !y ? '' : y.length === 2 ? (Number(y) > 50 ? 1900 : 2000) + Number(y) : Number(y);
  const tc = w => /^[IVX]+$/.test(w) || /^(TFSI|TSI|TDI|FSI|GTI|SW|HB)$/.test(w) || (w.length <= 3 && /\d/.test(w)) || /^\(/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase();
  let s = String(desc || '').toUpperCase()
    .replace(/&(?:AMP;)*GT;/g, '>').replace(/(\d)\s*-*>+/g, '$1- ').replace(/>+/g, ' ').replace(/-{2,}/g, '-') // "98-->" y "08>" son "98-" y "08-"
    // Marcas abreviadas y datos del repuesto que no son del auto (maza, rodamiento, anillo ABS, aro, eje, torre, doble rueda).
    .replace(/MM(?=DEL|TRAS)/g, 'MM ').replace(/\bCHEVR\b\.?\s*/g, 'CHEVROLET ').replace(/\bPEUG\b\.?\s*/g, 'PEUGEOT ').replace(/\bCIT\.\s*/g, 'CITROEN ').replace(/\bVW\.\s*/g, 'VW ').replace(/\bDAHIATSU\b/g, 'DAIHATSU').replace(/\bSSAN(?:G[\s-])?YONG\b/g, 'SSANGYONG').replace(/\bMITSUBIHI\b/g, 'MITSUBISHI')
    .replace(/\s[CS]\/\s?(?:MAZA|ANILLO|ABS|ROD)\b(?:\s*\+?\s*(?:ABS|ROD)\b)*/g, ' ').replace(/\/?\s*\bRODAMIENTOS?\b/g, ' ').replace(/\bDOBLE RUEDA\b|\bARO\s*\d{2}\s*(?:PULG)?\b\.?|\bEJE\s*\d+(?:X\d+)?(?:\s*MM)?\b|\bTORRE\s*\d+\s*MM\b|\b\d\s?PER\b\.?|\bSOL\s*$|\b\d{6}\b/g, ' ')
    .replace(/([A-Z]{3,}) ([1-5]500)\/([1-5]500)\b/g, '$1 $2/$1 $3').replace(/(\d\.\d)-\.(?=\d\.\d)/g, '$1 ').replace(/(\d\.\d)I\b/g, '$1').replace(/(\d\.\d)\s+-\s+(?=\d\.\d)/g, '$1 ').replace(/\b\d\.(\d{2}\/\d{2})(?=\s|\/|$)/g, '$1').replace(/\b\d\s*PERNOS?\b/g, ' ').replace(/(\s\d{2})(\d{3}\s*MM)\b/g, '$1 $2').replace(/(\/\s*\d{3})(\d{2})(?=\s|-|$)/g, '$1 $2').replace(/([A-Z])\(/g, '$1 (').replace(/\)(?=\d)/g, ') ')
    .replace(/^\s*(?:(?:PASTILLAS?|DISCOS?|TAMBOR(?:ES)?|PATIN(?:ES)?|BALATAS?)(?:\s+(?:DE\s+)?FRENOS?)?|(?:PAST?|D(?:ISC)?|TAMB?)\.\s*FR\.?)\s*/, '')
    .replace(/^.*?\b(DELANTER[OA]S?|TRASER[OA]S?|POSTERIOR(ES)?)\b(?=.*[A-Z])/, ' ')
    .replace(/\b(DEL|TRAS?|POST|DELANTER[OA]S?|TRASER[OA]S?)\b\.*/g, ' ').replace(/\b\d{2,3}(?:[.,]\d+)?(?:\s*X\s*\d{1,3}(?:[.,]\d+)?)?\s*MM\b\.*/g, ' ').replace(/\bT\/A\b/g, ' ')
    .replace(MARCA_GUION, (_, x) => /\d-\s$/.test(x) ? x + '/' : x.replace(/\s*-$/, ' /')) // "BORA -AUDI/SEAT"
    .replace(/(^|[\s\/])[.,;:]+(?=[\s\/]|$)/g, '$1')      // puntos sueltos
    .replace(/([A-Z]{4,})(\d{2}-)/g, '$1 $2')            // SCIROCCO08-17
    .replace(/(^|\s)(\d{2})\/(\d{2})(?=\s|$)/g, '$1$2-$3') // 16/23 son años
    .replace(/(\d\.\d)\s*L?(?=[A-Z\s]|$)/g, '$1 ');       // 2.0TDI
  const out = []; let marca = '', modelo = '';
  s.split('/').forEach(seg => {
    seg = seg.replace(/\s+/g, ' ').trim(); if (!seg) return;
    const mk = AUTO_MARCAS.find(m => seg === m || seg.startsWith(m + ' '));
    if (mk) { marca = mk === 'VW' ? 'VOLKSWAGEN' : mk; seg = seg.slice(mk.length).trim(); modelo = '' }
    // "V6" es motor, salvo que sea el modelo mismo: "BRILLIANCE V3".
    seg = seg.replace(/\bV\d\b/g, (x, i) => i || (!mk && /V[68]/.test(x)) ? ' ' : x).replace(/\s+/g, ' ').trim();
    if (marca === 'AUDI' || marca === 'CITROEN') seg = seg.replace(/^([AC])-(?=\d\b)/, '$1');
    // Años: "05-13", "14-", "-10", "2016" o "16" al final.
    const AN = /(?:^|\s)(?:(\d{4}|\d{2})\s?-\s?(\d{4}|\d{2})?|-\s?(\d{4}|\d{2})|((?:19|20)\d{2}|\d{2}(?=$)))(?=\s|$)/g;
    const grupos = []; let fin = 0, m;
    while ((m = AN.exec(seg))) { grupos.push([seg.slice(fin, m.index).trim(), anio(m[1] || m[4]), anio(m[2] || m[3])]); fin = AN.lastIndex }
    if (!grupos.length) grupos.push([seg, '', '']);
    grupos.forEach(([txt, d, h], i) => {
      const k = txt.search(/(^|\s)\d\.\d(\s|$)/), nom0 = (k < 0 ? txt : txt.slice(0, k)).trim(), w0 = modelo.split(' '),
        // "SPARK LT 1.0 / GT 1.2" y "TRANSIT 330 / 350" son versiones del mismo modelo, no otra marca.
        nom = !i && !mk && w0.length > 1 && (/^(GT|LT|LS|LTZ|SS)$/.test(nom0) || (/^\d{3}$/.test(nom0) && /^\d{3}$/.test(w0[w0.length - 1]))) ? [...w0.slice(0, -1), nom0].join(' ') : nom0, mot = k < 0 ? '' : txt.slice(k).trim();
      if (nom) { if (!i && !mk && nom === nom0) marca = marca ? marcaDeModelo(nom, marca) : ''; modelo = nom }
      if (!marca && !mk && modelo) { const p = modelo.split(' '); if (p.length < 2) return; marca = p[0]; modelo = p.slice(1).join(' ') }
      if (!marca || !modelo) return;
      // "2.0 3.0" son dos motores: una fila para cada uno.
      const motores = mot ? mot.split(/\s+(?=\d\.\d)/) : [''];
      motores.forEach(x => out.push([marca, (modelo + ' ' + x).trim()].map(t => t.split(' ').map(tc).join(' ')).concat(d, h, '')));
    });
  });
  return out;
}
let LISTA = [];
PINTA.tcargar = () => {
  titulo('CARGAR LISTA DE PRECIOS', 'Pega el listado o carrito del proveedor');
  $('view').innerHTML = `<div class="bd"><p class="lab" style="margin-top:0">Pega aquí el carrito o listado</p>
  <textarea id="lTxt" class="ta" placeholder="Copia el carrito o listado de la página del proveedor y pégalo aquí"></textarea>
  <button class="btn red" onclick="revisaLista()">REVISAR ANTES DE CARGAR</button><div id="lres"></div>
  <p class="hint">Suma el IVA y redondea igual que el cotizador. Discos y tambores quedan por par. Los productos nuevos quedan en tu inventario <b>ocultos en la web</b> hasta que los marques "En tienda".</p></div>`;
};
function revisaLista() {
  const r = leerCarrito($('lTxt').value);
  if (!r.items) return toast('No encontré productos. Revisa que el texto tenga las líneas "SKU:"', 4500);
  LISTA = []; r.grupos.forEach(g => g.opciones.forEach(o => LISTA.push({ codigo: o.codigo, sku: o.sku, marca: o.nombre, descripcion: o.descripcion, tipo: g.tipo, pos: /tras/i.test(g.titulo) ? 'Trasera' : /delant/i.test(g.titulo) ? 'Delantera' : '', neto: o.neto, precio: o.precio, compat: autosDe(o.descripcion) })));
  const ya = new Set(INVU().flatMap(c => c.cal.map(x => x.sku)));
  // Mismo código y marca con otro SKU (en tu inventario o en este listado): el cliente vería dos precios con el mismo nombre.
  const otroSku = x => { const k = norm(x.codigo + '|' + x.marca); return x.codigo ? [...INVU().flatMap(c => c.cal.map(y => ({ sku: y.sku, k: norm(c.cod + '|' + y.marca) }))), ...LISTA.map(y => ({ sku: y.sku, k: norm(y.codigo + '|' + y.marca) }))].filter(y => y.k === k && y.sku !== x.sku).map(y => y.sku)[0] : '' };
  $('lres').innerHTML = `<p class="lab">Así lo leí (revisa)</p><div class="card" style="margin-top:0;padding:4px 10px 8px"><table class="tb"><tr><th>Código · SKU</th><th>Calidad</th><th>Neto</th><th>Venta</th><th>Autos</th></tr>
  ${LISTA.map(x => `<tr><td><b>${esc(x.codigo || '—')}</b><br><small style="color:#7a7e84">${esc(x.sku)}</small>${ya.has(x.sku) ? '<br><small style="color:#8a6100">ya está: actualiza precio</small>' : ''}${otroSku(x) ? `<br><small style="color:#b3121f">repetido: misma marca que ${esc(otroSku(x))}</small>` : ''}</td><td>${esc(x.marca)}</td><td>${fmt(x.neto)}${PAR(x.tipo) ? '<br><small style="color:#8a6100">par (2 x ' + fmt(x.neto / 2) + ')</small>' : ''}</td><td><b>${fmt(x.precio)}</b></td><td style="font-size:12.5px">${esc(x.compat.map(c => c[0] + ' ' + c[1] + (c[2] ? ' ' + c[2] + (c[3] ? '-' + c[3] : '+') : c[3] ? ' hasta ' + c[3] : '')).join(' · ') || '—')}</td></tr>`).join('')}</table></div>
  <button class="btn red" id="lbtn" onclick="cargaLista()">CARGAR ${LISTA.length} PRODUCTO${LISTA.length === 1 ? '' : 'S'} AL INVENTARIO</button>`;
}
async function cargaLista() {
  const b = $('lbtn'); b.disabled = true; b.textContent = 'Cargando…';
  try { const r = await apiT('cargarLista', LISTA); toast(`Listo: ${r.nuevos} nuevo(s), ${r.actualizados} actualizado(s)${r.nuevos ? '. Los nuevos están ocultos en la web hasta que los marques "En tienda".' : ''}`, 6000); await bajarTienda(); ir('inventario') }
  catch (e) { toast('No se pudo cargar: ' + e.message, 6000); b.disabled = false; b.textContent = 'CARGAR AL INVENTARIO' }
}

// ---------- Cambiar precios en grupo ----------
// Filtras solo por texto del SKU (ej. "PF-C-0503", "0503", "-GTX"), eliges % o monto, ves antes y después, y aplicas.
let CP = { f: '', modo: 'pct', v: '', base: 'neto' };
function cpLista() {
  const b = norm(CP.f.trim()); if (!b) return [];
  const out = []; INVU().forEach(c => c.cal.forEach(x => { if (norm(x.sku).includes(b)) out.push(Object.assign({ cod: c.cod }, x)) }));
  const v = num(CP.v) * (/^\s*-/.test(CP.v) ? -1 : 1);
  return out.map(x => { let neto = x.neto, precio = x.precio;
    if (v) { if (CP.base === 'neto' && x.neto) { neto = Math.round(CP.modo === 'pct' ? x.neto * (1 + v / 100) : x.neto + v * (PAR(x.tipo) ? 2 : 1)); precio = precioVenta(neto) }
      else { const r = Number(AJ().redondeo) || 100; precio = Math.ceil((CP.modo === 'pct' ? x.precio * (1 + v / 100) : x.precio + v) / r) * r } }
    return Object.assign(x, { nNeto: neto, nPrecio: precio }) });
}
PINTA.tprecios = () => {
  titulo('CAMBIAR PRECIOS POR SKU', 'El precio es por SKU: sirve para todos los autos de esa pastilla');
  $('view').innerHTML = `<div class="bd">
  <div class="f"><small>SKU o parte del SKU</small><input id="cpf" value="${esc(CP.f)}" placeholder="Ej: PF-C-0503-GTX, 0503, -GTX" oninput="CP.f=this.value;pintaCP()" style="text-transform:uppercase"></div>
  <p class="lab">Cambiar</p><div class="opt"><button class="${CP.base === 'neto' ? 'on' : ''}" onclick="CP.base='neto';PINTA.tprecios()">Neto proveedor<br><small style="font-weight:400">recalcula venta con IVA</small></button><button class="${CP.base === 'venta' ? 'on' : ''}" onclick="CP.base='venta';PINTA.tprecios()">Precio venta<br><small style="font-weight:400">directo, con IVA</small></button></div>
  <div class="opt" style="margin-top:8px"><button class="${CP.modo === 'pct' ? 'on' : ''}" onclick="CP.modo='pct';PINTA.tprecios()">En %</button><button class="${CP.modo === 'monto' ? 'on' : ''}" onclick="CP.modo='monto';PINTA.tprecios()">En pesos</button></div>
  <div class="f" style="margin-top:8px"><small>${CP.modo === 'pct' ? 'Porcentaje (usa - para bajar, ej: 5 o -3)' : 'Monto en pesos (usa - para bajar, ej: 1000 o -500)'}</small><input inputmode="decimal" value="${esc(CP.v)}" oninput="CP.v=this.value;pintaCP()"></div>
  <div id="cpres"></div></div>`;
  pintaCP();
};
function pintaCP() {
  const L = cpLista(); const el = $('cpres'); if (!el) return;
  if (!CP.f.trim()) { el.innerHTML = '<p class="hint">Escribe un filtro para ver qué productos cambian.</p>'; return }
  const cambia = L.filter(x => x.nPrecio !== x.precio || x.nNeto !== x.neto);
  el.innerHTML = `<p class="lab">${L.length} producto${L.length === 1 ? '' : 's'} con "${esc(CP.f.trim().toUpperCase())}"</p>
  <div class="card" style="margin-top:0;padding:4px 10px 8px"><table class="tb"><tr><th>Código · SKU</th><th>Neto</th><th>Venta</th></tr>
  ${L.map(x => `<tr><td><b>${esc(x.cod)}</b> ${esc(x.marca)}${PAR(x.tipo) ? ' <small style="color:#8a6100">(par)</small>' : ''}<br><small style="color:#7a7e84">${esc(x.sku)}</small></td>
   <td>${x.nNeto !== x.neto ? `<s style="color:#9a9ea4">${fmt(x.neto)}</s><br><b>${fmt(x.nNeto)}</b>` : (x.neto ? fmt(x.neto) : '—')}</td>
   <td>${x.nPrecio !== x.precio ? `<s style="color:#9a9ea4">${fmt(x.precio)}</s><br><b style="color:var(--rojo)">${fmt(x.nPrecio)}</b>` : fmt(x.precio)}</td></tr>`).join('') || '<tr><td colspan="3">Sin coincidencias</td></tr>'}</table></div>
  ${cambia.length ? `<button class="btn red" id="cpbtn" onclick="aplicaCP()">APLICAR A ${cambia.length} PRODUCTO${cambia.length === 1 ? '' : 'S'}</button>` : ''}
  <p class="hint">Neto + IVA, redondeado hacia arriba a la centena, igual que el cotizador. Discos y tambores van por par: un monto en pesos sobre el neto se aplica por unidad (x2 en el par). Las cotizaciones ya enviadas no cambian.</p>`;
}
async function aplicaCP() {
  const L = cpLista().filter(x => x.nPrecio !== x.precio || x.nNeto !== x.neto);
  if (!confirm('¿Cambiar el precio de ' + L.length + ' producto(s)?')) return;
  const b = $('cpbtn'); b.disabled = true; b.textContent = 'Aplicando…';
  try { const r = await apiT('cambiarPrecios', L.map(x => ({ sku: x.sku, neto: x.nNeto, precio: x.nPrecio }))); toast(`Listo: ${r.cambiados} precio(s) cambiados`, 5000); CP.v = ''; await bajarTienda(); ir('inventario') }
  catch (e) { toast('No se pudo: ' + e.message, 6000); b.disabled = false }
}

// ---------- Leer catálogo PDF del proveedor ----------
// Lee el PDF en el equipo (no se sube a ningún lado), toma solo los códigos que YA tienes en tu inventario
// y les agrega autos compatibles, posición y medidas. No crea productos nuevos.
TAB.tpdf = 'inventario';
let CPDF = null;
// No llamarla pdfjsLib: la librería usa ese nombre y la pisaría al abrir un segundo PDF.
async function abrePdfjs() {
  if (window._pdfjs) return window._pdfjs;
  const m = await import('./lib/pdfjs/pdf.min.mjs');
  m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs/pdf.worker.min.mjs', location.href).href;
  return (window._pdfjs = m);
}
// items por página [{s,x,y,h}] -> [{cod, pos, med:{p1:{a,b,c},p2}, apps:[{modelo,desde,hasta,discos,pos}]}]
function leerBloquesCatalogo(paginas) {
  const out = []; const num = s => parseFloat(String(s).replace(',', '.'));
  paginas.forEach((items, ip) => {
    items = items.filter(i => i.s.trim()).map(i => ({ s: i.s.trim(), x: i.x, y: i.y, h: i.h }));
    const codes = items.filter(i => i.h >= 22 && /^\d{1,4}[A-Z]?$/.test(i.s));
    const heads = items.filter(i => i.s === 'Modelo').sort((a, b) => b.y - a.y);
    const sec = /TRASERA/i.test(items.filter(i => i.y > 820).map(i => i.s).join(' ')) ? 'Trasera' : 'Delantera';
    const bloques = [];
    heads.forEach((h, k) => {
      const cols = {};
      ['Desde', 'Hasta', 'Discos', 'Posición'].forEach(n => { const c = items.find(i => i.s === n && Math.abs(i.y - h.y) < 4); if (c) cols[n] = c.x });
      const techo = k > 0 ? heads[k - 1].y : 1e9;
      const code = codes.filter(c => c.y > h.y && c.y < techo).sort((a, b) => a.y - b.y)[0] || { s: '?', y: h.y + 150 };
      const bajo = items.filter(i => i.y < h.y - 3 && i.x < (cols['Posición'] || 400) + 70).sort((a, b) => b.y - a.y);
      const filas = []; let prevY = h.y;
      for (const it of bajo) {
        let f = filas.find(f => Math.abs(f.y - it.y) < 4);
        if (!f) { if (prevY - it.y > 24) break; f = { y: it.y, items: [] }; filas.push(f); prevY = it.y }
        f.items.push(it);
      }
      const apps = [];
      for (const f of filas) {
        const col = n => f.items.filter(i => cols[n] != null && Math.abs(i.x - cols[n]) < 30).map(i => i.s).join(' ');
        const modelo = f.items.filter(i => i.x < (cols.Desde || 180) - 20).sort((a, b) => a.x - b.x).map(i => i.s).join(' ');
        if (!modelo || /^\d+([,.]\d+)?$/.test(modelo)) continue;
        const d = col('Desde'), ha = col('Hasta'), y4 = t => (t.match(/\d{4}/) || [''])[0];
        apps.push({ modelo, desde: y4(d) ? +y4(d) : '', hasta: y4(ha) ? +y4(ha) : '', discos: col('Discos'), pos: col('Posición') });
      }
      const minY = filas.length ? Math.min(...filas.map(f => f.y)) : h.y;
      const marcas = items.filter(i => (i.s === 'A' || i.s === 'B' || i.s === code.s) && i.y > h.y && i.y < techo);
      const arriba = Math.min(techo - 16, Math.max(code.y + 40, ...marcas.map(i => i.y + i.h)) + 18);
      bloques.push({ code, apps, top: code.y + 60, bot: minY - 20, med: {}, hy: h.y, arriba, lx: 1e9 });
    });
    const dist = (b, y) => y > b.top ? y - b.top : y < b.bot ? b.bot - y : 0;
    items.filter(i => /^Largo/.test(i.s)).forEach(L => {
      const b = bloques.slice().sort((p, q) => dist(p, L.y) - dist(q, L.y))[0]; if (!b || dist(b, L.y) > 80) return;
      const cerca = lab => { const l = items.find(i => i.s.startsWith(lab) && Math.abs(i.x - L.x) < 12 && i.y <= L.y + 1 && i.y > L.y - 80); if (!l) return null;
        const v = items.filter(i => /^\d+([,.]\d+)?$/.test(i.s) && Math.abs(i.x - l.x) < 20 && i.y < l.y && i.y > l.y - (lab === 'Espesor' ? 40 : 22)).sort((a, c) => c.y - a.y)[0]; return v ? num(v.s) : null };
      const p = items.find(i => /^P\d$/.test(i.s) && Math.abs(i.x - L.x) < 20 && i.y > L.y && i.y < L.y + 25);
      b.med[p ? p.s.toLowerCase() : 'p1'] = { a: cerca('Largo'), b: cerca('Alto'), c: cerca('Espesor') }; b.lx = Math.min(b.lx, L.x);
    });
    bloques.forEach(({ code, apps, med, hy, arriba, lx }) => {
      const pos = apps.some(a => /TRAS/i.test(a.pos)) && !apps.some(a => /DEL/i.test(a.pos)) ? 'Trasera' : apps.some(a => /DEL/i.test(a.pos)) ? 'Delantera' : sec;
      out.push({ cod: code.s, pag: ip + 1, pos, med, apps, rect: [30, hy + 14, Math.min(lx < 1e9 ? lx - 10 : 430, 440), arriba] });
    });
  });
  return out;
}
// Recorta el dibujo de la pastilla (zona del bloque sin la tabla ni las medidas) y lo devuelve como JPG base64.
async function recortePDF(pag, rect) {
  const pg = await CPDF.doc.getPage(pag); const vp = pg.getViewport({ scale: 2.5 });
  const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
  const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
  await pg.render({ canvasContext: cx, viewport: vp }).promise;
  const [x0, y0] = vp.convertToViewportPoint(rect[0], rect[3]), [x1, y1] = vp.convertToViewportPoint(rect[2], rect[1]);
  const w = Math.round(x1 - x0), h = Math.round(y1 - y0);
  const o = document.createElement('canvas'); o.width = w; o.height = h; const ox = o.getContext('2d');
  ox.fillStyle = '#fff'; ox.fillRect(0, 0, w, h); ox.drawImage(cv, x0, y0, w, h, 0, 0, w, h);
  return o.toDataURL('image/jpeg', .88);
}
const clavePDF = c => String(c || '').toUpperCase().replace(/\s/g, '').replace(/^[A-Z]+-?/, '').replace(/^0+(?=\d)/, '');
const tcPDF = s => String(s).toLowerCase().split(/\s+/).map(w => /\d/.test(w) && w.length <= 4 || /^[ivx]+$/.test(w) || (w.length <= 3 && !['up', 'van', 'cab', 'de', 'el', 'new', 'joy'].includes(w)) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const mmPDF = m => m && m.a ? [m.a, m.b, m.c].map(v => v == null ? '?' : String(v).replace('.', ',')).join(' x ') : '';
const MARCAS_PDF = ['Chevrolet', 'Hyundai', 'Kia', 'Toyota', 'Nissan', 'Suzuki', 'Peugeot', 'Citroen', 'Renault', 'Ford', 'Mazda', 'Mitsubishi', 'Volkswagen', 'Fiat', 'Honda', 'Subaru', 'Chery', 'Great Wall', 'Jac', 'Mg', 'Ssangyong', 'Dodge', 'Jeep', 'Ram', 'Opel', 'Changan', 'Geely', 'Byd', 'Dfsk', 'Mahindra', 'Haval', 'Maxus', 'Baic', 'Jmc', 'Foton', 'Volvo', 'Bmw', 'Mercedes', 'Audi', 'Skoda', 'Seat', 'Cupra', 'Isuzu', 'Daewoo', 'Samsung', 'Lifan', 'Zotye', 'Brilliance', 'Faw', 'Dongfeng', 'Acura', 'Alfa Romeo', 'Cadillac', 'Chrysler', 'Daihatsu', 'Exeed', 'Gac', 'Infiniti', 'Iveco', 'Jaguar', 'Jetour', 'Land Rover', 'Lexus', 'Omoda', 'Porsche'];
// "ssang_yong", "Ssang Yong" y "SSANYONG" (así la escribe a veces el proveedor) son la misma marca.
const pegado = s => norm(s).replace(/[^A-Z0-9]/g, '');
const marcaBien = m => { const k = pegado(m).replace(/^SSANYONG$/, 'SSANGYONG').replace(/^MITSUBIHI$/, 'MITSUBISHI'); return MARCAS_PDF.find(x => pegado(x) === k) || String(m || '').trim() };
// Marca según el nombre del archivo o el texto del PDF. Las marcas largas se buscan también sin espacios ni guiones.
const marcaEnTexto = (t, re) => MARCAS_PDF.find(m => re ? new RegExp('\\b' + m + '\\b', 'i').test(t) : norm(t).includes(norm(m))) || MARCAS_PDF.find(m => pegado(m).length > 7 && pegado(t).includes(pegado(m))) || '';
PINTA.tpdf = () => {
  titulo('LEER CATÁLOGO PDF', 'Agrega autos y medidas a los códigos que ya tienes');
  const c = CPDF;
  $('view').innerHTML = `<div class="bd">
  <p class="lab" style="margin-top:0">1 · Elige el PDF del catálogo</p>
  <div class="ph2" style="grid-template-columns:1fr"><div><label style="margin-top:0">${c && c.archivo ? 'Cambiar PDF (' + esc(c.archivo) + ')' : 'Elegir PDF'}<input type="file" accept="application/pdf,.pdf" onchange="leePDF(this)"></label></div></div>
  <div class="f" style="margin-top:8px"><small>Marca de los autos del catálogo</small><input id="pmarca" value="${esc((c && c.marca) || '')}" placeholder="Ej: Chevrolet" oninput="this.dataset.mia=this.value.trim()?1:'';if(CPDF)CPDF.marca=this.value" onkeydown="if(event.key==='Enter')releePDF()"></div>
  <div id="pres">${c && c.res ? '' : '<p class="hint">El PDF se lee en este equipo. Solo se usan los códigos que ya tienes en tu inventario; el resto del catálogo se deja afuera. No se crean productos nuevos.</p>'}</div></div>`;
  if (c && c.res) pintaPDF();
};
// Copia del PDF del proveedor en Drive (carpeta "PDF proveedores"). Corre aparte: si falla, la lectura sigue igual.
// Con el mismo nombre no se guarda dos veces: el de discos lleva su apellido para no chocar con el de pastillas ("brilliance.pdf").
async function guardaPdfDrive(f, apellido) {
  try {
    if (!/^https:\/\/script\.google\.com\//.test(TIENDA_URL) || f.size > 35 * 1024 * 1024) return;
    const b64 = await new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = mal; r.readAsDataURL(f) });
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 180000);
    let j; try { const r = await fetch(TIENDA_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ pin: PIN, fn: 'subirPdfWeb', args: [apellido ? f.name.replace(/(\.pdf)?$/i, ` - ${apellido}.pdf`) : f.name, b64] }), credentials: 'omit', redirect: 'follow', cache: 'no-store', signal: ctl.signal }); j = await r.json() } finally { clearTimeout(to) }
    if (j && j.ok && j.data && !j.data.ya) toast('PDF guardado en Drive (PDF proveedores)', 4000);
  } catch (e) {}
}
async function leePDF(inp) {
  const f = inp.files && inp.files[0]; if (!f) return;
  const marcaArch = marcaEnTexto(f.name), releido = !!inp.releido;
  CPDF = { archivo: f.name, f, marca: marcaBien(($('pmarca').dataset.mia ? $('pmarca').value.trim() : '') || marcaArch || $('pmarca').value.trim()), res: null }; // si quedó la marca del PDF anterior, manda la del archivo nuevo
  $('pmarca').value = CPDF.marca; $('pmarca').dataset.mia = ''; // lo escrito vale para este PDF, no para el siguiente
  const el = $('pres'); el.innerHTML = '<p class="hint">Abriendo el PDF…</p>';
  try {
    const pdfjs = await abrePdfjs();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise; CPDF.doc = doc;
    const pags = [];
    for (let i = 1; i <= doc.numPages; i++) {
      el.innerHTML = `<p class="hint">Leyendo página ${i} de ${doc.numPages}…</p>`;
      const tc = await (await doc.getPage(i)).getTextContent();
      pags.push(tc.items.map(t => ({ s: t.str, x: t.transform[4], y: t.transform[5], h: t.height, w: t.width, r: t.transform[1] ? 1 : 0 })));
    }
    const pagsD = pags.map(uneLetras), esDiscos = esCatalogoDiscos(pagsD), bloques = esDiscos ? [] : leerBloquesCatalogo(pags);
    if (!releido) guardaPdfDrive(f, esDiscos ? 'discos y tambores' : bloques.length ? '' : 'sin leer'); // "sin leer": queda la copia para revisar por qué no se reconoció
    if (!CPDF.marca) { const t = pags.slice(0, 3).flat().map(i => i.s).join(' '); CPDF.marca = marcaEnTexto(t, 1); $('pmarca').value = CPDF.marca }
    // Catálogo de discos y tambores: otra tabla, se lee en discospdf.js.
    if (esDiscos) {
      const bd = leerBloquesDiscos(pagsD); if (!bd.length) { el.innerHTML = '<p class="empty">Es un catálogo de discos y tambores, pero no pude leer su tabla.</p>'; return }
      if (!CPDF.marca) { el.innerHTML = '<div class="card" style="padding:12px;border-left:4px solid #b3121f"><b>El PDF está bien, pero no sé de qué marca es.</b><br>Escríbela arriba (ej: Audi) y toca Continuar.</div><button class="btn red" onclick="releePDF()">CONTINUAR</button>'; $('pmarca').focus(); return }
      el.innerHTML = '<p class="hint">Buscando tus códigos…</p>'; await armaDiscos(bd, doc); pintaPDF(); return;
    }
    if (!bloques.length) { el.innerHTML = '<p class="empty">No encontré tablas de "Modelo / Desde / Hasta" en este PDF. Puede ser un catálogo escaneado (imagen) o con otro formato.</p>'; return }
    armaPDF(bloques);
    for (let i = 0; i < CPDF.res.length; i++) { const r = CPDF.res[i]; el.innerHTML = `<p class="hint">Recortando dibujos ${i + 1} de ${CPDF.res.length}…</p>`;
      try { r.img = await recortePDF(r.b0.pag, r.b0.rect) } catch (e) { r.img = '' } r.conDib = !!r.img && !r.c.dibujo }
    pintaPDF();
  } catch (e) { el.innerHTML = `<p class="empty">No pude leer el PDF: ${esc(e.message)}</p>` }
}
// Sigue con el mismo PDF después de escribir la marca, sin tener que elegirlo de nuevo.
function releePDF() {
  if (!CPDF || !CPDF.f || CPDF.res) return;
  if (!$('pmarca').value.trim()) { toast('Escribe la marca de los autos (ej: Audi)'); return $('pmarca').focus() }
  $('pmarca').dataset.mia = 1; leePDF({ files: [CPDF.f], releido: true });
}
function armaPDF(bloques) {
  const porCod = {}; bloques.filter(b => b.cod !== '?').forEach(b => (porCod[b.cod] = porCod[b.cod] || []).push(b));
  const mios = INVU().filter(c => c.cod !== 'SIN CÓDIGO' && (!c.tipo || /^pastil/i.test(c.tipo)));
  const res = [], sin = [];
  mios.forEach(c => {
    const bs = porCod[clavePDF(c.cod)]; if (!bs) { sin.push(c.cod); return }
    const poss = [...new Set(bs.map(b => b.pos))];
    const pos = poss.length === 1 ? poss[0] : (c.pos || poss[0]);
    const b0 = bs.find(b => b.pos === pos) || bs[0];
    const m1 = mmPDF(b0.med.p1), m2 = mmPDF(b0.med.p2);
    const medidas = m1 ? (m2 && m2 !== m1 ? m1 + ' / ' + m2 : m1) + ' mm' : '';
    const vistos = new Set(); const compat = [];
    bs.forEach(b => b.apps.forEach(a => { const mod = tcPDF(a.modelo); const k = mod + '|' + a.desde + '|' + a.hasta; if (vistos.has(k)) return; vistos.add(k);
      const pa = /TRAS/i.test(a.pos) ? 'Trasera' : /DEL/i.test(a.pos) ? 'Delantera' : b.pos;
      compat.push([mod, a.desde, a.hasta, pa !== pos ? pa : '']) }));
    res.push({ b0, cod: c.cod, cat: bs[0].cod, pags: [...new Set(bs.map(b => b.pag))], c, pos, medidas, compat, antes: c.comp.length, ok: true });
  });
  const usados = new Set(res.map(r => r.cat));
  CPDF.res = res; CPDF.sin = sin; CPDF.fuera = Object.keys(porCod).filter(k => !usados.has(k)).length; CPDF.ilegibles = bloques.filter(b => b.cod === '?').length;
}
// Los autos de otras marcas que ya tenía el código se mantienen; los de la marca del catálogo se reemplazan.
const otrasPDF = (r, marca) => r.c.comp.filter(x => norm(marcaBien(x[0])) !== norm(marcaBien(marca))).map(x => x.slice(0, 5)).concat(r.quedan || []);
function pintaPDF() {
  const c = CPDF, el = $('pres'); if (!el || !c || !c.res) return;
  const n = c.res.filter(r => r.ok).length;
  el.innerHTML = `<p class="lab">2 · Revisa lo que encontré</p>
  <div class="card" style="margin-top:0;padding:8px 10px;font-size:13.5px;line-height:1.45">
   <b>${c.res.length}</b> de tus códigos están en el catálogo.<br>
   <b>${c.fuera}</b> códigos del catálogo no los tienes: se dejan afuera.${c.ilegibles ? `<br>${c.ilegibles} tabla(s) sin número de código legible: se dejan afuera.` : ''}
   ${c.sin.length ? `<br>No están en este PDF: ${esc(c.sin.join(', '))}` : ''}</div>
  ${c.res.map((r, i) => `<div class="card" style="padding:8px 10px;${r.ok ? '' : 'opacity:.5'}">
   <div style="display:flex;gap:8px;align-items:center"><input type="checkbox" ${r.ok ? 'checked' : ''} onchange="CPDF.res[${i}].ok=this.checked;pintaPDF()" style="width:20px;height:20px">
   <b style="font:800 16px 'Barlow Condensed';color:var(--rojo);letter-spacing:.04em">${esc(r.cod)}</b><small style="color:#7a7e84">catálogo ${esc(r.cat)} · pág. ${r.pags.join(', ')}</small></div>
   ${r.img ? `<div style="display:flex;gap:10px;align-items:center;margin-top:6px"><img src="${r.img}" style="width:150px;max-height:110px;object-fit:contain;border:1px solid #eceef0;border-radius:7px;background:#fff">
    <label style="font-size:13px;display:flex;gap:6px;align-items:center"><input type="checkbox" ${r.conDib ? 'checked' : ''} onchange="CPDF.res[${i}].conDib=this.checked">${r.c.dibujo ? 'Reemplazar el dibujo que tiene' : 'Guardar como dibujo'}</label></div>` : ''}
   <div style="font-size:13px;margin-top:4px;color:#33363a">${esc(r.pos)}${r.medidas && !r.filas ? ' · ' + esc(r.medidas) : ''}${r.c.medidas && r.medidas && r.c.medidas !== r.medidas ? ` <small style="color:#8a6100">(antes: ${esc(r.c.medidas)})</small>` : ''}${r.c.pos && r.c.pos !== r.pos ? ` <small style="color:#8a6100">(antes: ${esc(r.c.pos)})</small>` : ''}</div>
   ${r.filas ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:6px;margin:6px 0">${r.filas.map(([n, v]) => `<div style="background:#f4f5f6;border-radius:7px;padding:5px 8px;font-size:14px;font-weight:700"><small style="display:block;font-weight:400;font-size:11.5px;color:#55595f">${esc(n)}</small>${esc(v)}</div>`).join('')}</div>` : ''}
   ${r.det ? `<div style="font-size:12.5px;color:#55595f">${esc(r.det)}</div>` : ''}
   <div class="cp">${esc(r.compat.map(a => a[0] + (a[1] ? ' ' + a[1] + (a[2] ? '-' + a[2] : '+') : '') + (a[3] ? ' (' + a[3].replace(/^(Delantera|Trasera|Chasis)/, t => t.toLowerCase()) + ')' : '')).join(' · '))}</div>
   ${r.comp0 && r.comp0.length ? `<div style="font-size:12.5px;color:#8a6100">Hoy en tu inventario: ${esc(r.comp0.join(' · '))}</div>` : ''}${r.past ? `<div style="font-size:12.5px;color:#55595f">${esc(r.past)}</div>` : ''}
   ${(() => { const o = otrasPDF(r, c.marca), q = r.antes - o.length; return (q ? `<small style="color:#8a6100">Reemplaza ${q} auto(s) ${esc(c.marca || '')} que tenía. </small>` : '') + (o.length ? `<small style="color:#1d6b3c">Mantiene: ${esc(o.map(x => x[0] + ' ' + x[1] + (r.quedan ? (x[2] ? ' ' + x[2] + (x[3] ? '-' + x[3] : '+') : x[3] ? ' hasta ' + x[3] : '') : '')).join(', '))}</small>` : '') })()}</div>`).join('')}
  ${n ? `<button class="btn red" id="pbtn" onclick="guardaPDF()">GUARDAR EN ${n} PRODUCTO${n === 1 ? '' : 'S'}</button>` : ''}
  <p class="hint">Se guardan los autos (marca ${esc(c.marca || '—')}), la posición, las medidas y el dibujo marcado. Precios, SKU, fotos y "En tienda" no se tocan.</p>`;
}
async function guardaPDF() {
  const c = CPDF; c.marca = marcaBien($('pmarca').value); if (!c.marca) return toast('Escribe la marca de los autos (ej: Chevrolet)');
  const L = c.res.filter(r => r.ok); const b = $('pbtn'); b.disabled = true;
  let ok = 0; const mal = [];
  for (const r of L) {
    b.textContent = `Guardando ${ok + mal.length + 1} de ${L.length}…`;
    const x = r.c;
    try {
      let dibujo = x.dibujo;
      if (r.conDib && r.img) dibujo = (await apiT('subirFotoWeb', x.cod + '-dib.jpg', r.img.split(',')[1], 'image/jpeg')).url;
      TW = await apiT('guardarCodigoWeb', { cod: x.cod, tipo: x.tipo || r.tipo || 'pastillas', pos: r.pos, medidas: r.medidas || x.medidas, dibujo, nombre: x.nombre, desc: r.desc != null ? r.desc : x.desc,
        calidades: [], compat: otrasPDF(r, c.marca).concat(r.compat.map(a => [c.marca, a[0], a[1], a[2], a[3]])) });
      ok++;
    } catch (e) { mal.push(r.cod) }
  }
  LS.set('rs-tw', TW);
  if (mal.length) { toast(`Guardé ${ok}. No se pudo: ${mal.join(', ')}. Intenta de nuevo con esos.`, 8000); c.res = c.res.filter(r => mal.includes(r.cod)); pintaPDF(); return }
  toast(`Listo: ${ok} producto(s) con autos y medidas. La tienda se actualiza en unos minutos.`, 6000); CPDF = null; ir('inventario');
}

// ---------- Pedidos web ----------
const TIT_PW = { pastillas: 'Pastillas de freno', discos: 'Discos de freno', tambores: 'Tambores de freno', patines: 'Patines de freno', liquido: 'Líquido de frenos' };
function pwTarjeta(p) {
  return `<div class="res" style="border-left:4px solid #1faa59"><b>${esc(p.id)} · Patente ${esc(p.patente)}</b><span class="chip cW">WEB · ${esc(p.estado)}</span>
  <small>${esc([p.nombre, p.wa ? waBonito(p.wa) : '', verTipo(p.comuna), p.vehiculo, dmy(p.fecha) + ' ' + (p.hora || ''), fmt(p.total)].filter(Boolean).join(' · '))}</small>
  <div style="font-size:13px;color:#33373c;margin-top:4px">${(p.items || []).map(i => `${i.cant} x ${esc(i.nombre)} ${esc(i.marca)} <span style="color:#7a7e84">(${esc(i.cod)})</span>`).join('<br>')}</div>
  <div class="acts">${p.estado === 'Nuevo' ? `<button class="rd" onclick="pwACot('${esc(p.id)}')">Pasar a cotización</button><button onclick="pwMarcar('${esc(p.id)}','Descartado')">Descartar</button>${p.wa ? `<button class="cwwa" onclick="pwEscribir('${esc(p.id)}')">WhatsApp</button>` : ''}` : p.cot ? `<button class="rd" onclick="abrir(${Number(p.cot)})">Ver cotización N° ${Number(p.cot)}</button>` : p.estado === 'Descartado' ? `<button onclick="pwMarcar('${esc(p.id)}','Nuevo')">Reabrir</button>` : ''}<button class="del" onclick="pwEliminar('${esc(p.id)}')">Eliminar</button></div></div>`;
}
function pwACot(id) {
  const p = PW.find(x => x.id === id); if (!p) return;
  pedidoACot(p, { pedidoWeb: p.id });
  ir('editar'); toast(`Pedido ${p.id} listo para revisar. Completa los datos de contacto y la dirección de despacho, y presiona LISTO.`, 6000);
}
// Arma la cotización con los productos de un pedido web o de un carro abandonado.
function pedidoACot(p, extra) {
  // Dos filas con el mismo código y marca: la planilla manda el SKU exacto (i.sku). Sin él, vale la visible en la tienda; si hay dos, la más barata.
  const skuDe = {}, porSku = {}; INVU().forEach(c => c.cal.forEach(x => { const k = c.cod + '|' + String(x.marca).toLowerCase(); porSku[x.sku] = x; const y = skuDe[k]; if (!y || (x.en && !y.en) || (x.en === y.en && x.precio < y.precio)) skuDe[k] = x }));
  const gs = {}; // cada producto del pedido es un producto aparte (no son calidades alternativas)
  for (const i0 of p.items || []) {
    // El líquido ATE está solo en la web y llega con su código como nombre.
    const i = /^ATE-SL/i.test(i0.cod) ? Object.assign({}, i0, { categoria: 'liquido' }) : i0;
    const pos = /tras/i.test(i.nombre) ? 'tras' : /delant/i.test(i.nombre) ? 'del' : ''; const m = /discos|tambores|patines/.test(i.categoria);
    const tit = (TIT_PW[i.categoria] || i.nombre) + (pos ? ' ' + (pos === 'tras' ? (m ? 'traseros' : 'traseras') : (m ? 'delanteros' : 'delanteras')) : '') + (i.categoria === 'discos' || i.categoria === 'tambores' ? ' · par' : '');
    const s = porSku[i.sku] || skuDe[i.cod + '|' + String(i.marca).toLowerCase()] || {}, kg = i.cod + '|' + i.marca + '|' + (i.v || '');
    (gs[kg] = gs[kg] || { titulo: tit, tipo: i.categoria || 'otros', opciones: [] }).opciones.push({ nombre: (i.marca + (i.cant > 1 ? ' (x' + i.cant + ')' : '')).toUpperCase(), sku: s.sku || '', codigo: i.cod, descripcion: i.nombre, neto: (s.neto || Math.round(i.precio / (1 + IVA() / 100))) * i.cant, precio: i.precio * i.cant });
  }
  const v = String(p.vehiculo || '').toUpperCase().split(' ');
  Q = Object.assign({ num: null, estado: 'Abierta', origen: 'web', vehiculo: { patente: p.patente, marca: v[0] || '', modelo: v.slice(1, -1).join(' ') || '', anio: /^\d{4}$/.test(v[v.length - 1]) ? v[v.length - 1] : '' }, grupos: Object.values(gs), cliente: p.nombre || '', telefono: p.wa || '', descuento: 0, despacho: envioWeb(p.comuna), carrito: '' }, extra);
  const ant = p.patente && norm(p.patente) !== norm('por confirmar') ? COTS().find(c => norm(c.vehiculo.patente) === norm(p.patente)) : null;
  if (ant) { if (correoDoc(ant.contacto)) Q.correoAnt = correoDoc(ant.contacto); Q.telefono = Q.telefono || ant.telefono || ''; Q.cliente = Q.cliente || ant.cliente || ''; ['marca', 'modelo', 'anio'].forEach(k => { if (!Q.vehiculo[k]) Q.vehiculo[k] = ant.vehiculo[k] || '' }) }
}
function pwEliminar(id) {
  const p = PW.find(x => x.id === id); if (!p) return;
  if (!confirm('¿Eliminar el pedido web ' + id + '?\n\nYa no aparecerá en la app.' + (p.cot ? ' La cotización N° ' + p.cot + ' no se borra.' : ''))) return;
  PWDEL.add(id); LS.set('rs-pw-del', [...PWDEL]); toast('Pedido ' + id + ' eliminado'); menus(); if (['inicio', 'web'].includes(VISTA)) PINTA[VISTA]();
  const todos = [...new Set([...pwDelSrv(), ...PWDEL])];
  api('guardarAjustes', { pwEliminados: JSON.stringify(todos) }).then(a => { DB.r.aj = limpiaAj(a); LS.set('rs-datos', DB.r) }).catch(err => { if (err.message !== 'PIN') toast('Eliminado en este equipo. No se pudo avisar a la planilla: ' + err.message.replace('SERV:', ''), 5000) });
}
function pwMarcar(id, e, cot) {
  const p = PW.find(x => x.id === id); if (!p) return; p.estado = e; if (cot) p.cot = cot; LS.set('rs-pw', PW);
  apiT('marcarPedidoWeb', id, e, cot || '').catch(err => toast('No se pudo marcar en la planilla: ' + err.message, 5000));
  menus(); if (['inicio', 'web'].includes(VISTA)) PINTA[VISTA]();
}

// ---------- Carros abandonados ----------
const waBonito = w => { const d = String(w || '').replace(/\D/g, '').replace(/^56/, ''); return d.length === 9 ? `+56 ${d[0]} ${d.slice(1, 5)} ${d.slice(5)}` : String(w || '') };
const abreWA = (tel, txt) => { const u = 'https://wa.me/' + String(tel).replace(/\D/g, '') + '?text=' + encodeURIComponent(txt); if (!window.open(u, '_blank')) location.href = u };
const nombreCorto = n => String(n || '').trim().split(/\s+/)[0] || '';
function msgCarro(c) {
  const its = (c.items || []).map(i => `• ${i.cant > 1 ? i.cant + ' x ' : ''}${i.nombre}${i.vehiculo && !String(i.nombre).includes(i.vehiculo) ? ' para ' + i.vehiculo : ''} (${i.marca})`).join('\n');
  return `Hola${c.nombre ? ' ' + nombreCorto(c.nombre) : ''}, te escribe Frenos Ringsheim. Vimos que dejaste esto en el carro de nuestra tienda:\n${its}\nTotal: ${fmt(c.total)} IVA incluido.\n¿Te ayudo a terminar el pedido o tienes alguna duda?`;
}
function cwTarjeta(c) {
  const id = esc(c.wa);
  return `<div class="res" style="border-left:4px solid #e08a00"><b>${esc(c.nombre || 'Cliente sin nombre')} · ${esc(waBonito(c.wa))}</b><span class="chip cA">CARRO · ${esc(c.estado === 'Escrito' ? 'Ya le escribiste' : c.estado === 'Cotizado' ? 'Cotizado' : 'Sin confirmar')}</span>
  <small>${esc([verTipo(c.comuna), c.patente ? 'Patente ' + c.patente : '', c.vehiculo, 'Última vez ' + dmy(c.fecha) + ' ' + (c.hora || ''), fmt(c.total)].filter(Boolean).join(' · '))}</small>
  <div style="font-size:13px;color:#33373c;margin-top:4px">${(c.items || []).map(i => `${i.cant} x ${esc(i.nombre)} ${esc(i.marca)} <span style="color:#7a7e84">(${esc(i.cod)})</span>`).join('<br>')}</div>
  <div class="acts"><button class="cwwa" onclick="cwEscribir('${id}')">Escribir por WhatsApp</button>${c.cot ? `<button class="rd" onclick="abrir(${Number(c.cot)})">Ver cotización N° ${Number(c.cot)}</button>` : `<button class="rd" onclick="cwACot('${id}')">Pasar a cotización</button>`}<button onclick="cwMarcar('${id}','Descartado')">Descartar</button></div></div>`;
}
function cwMarcar(wa, e, cot) {
  const c = CW.find(x => x.wa === wa); if (!c) return; c.estado = e; if (cot) c.cot = cot; LS.set('rs-cw', CW);
  apiT('marcarCarro', wa, e, cot || '').catch(err => toast('No se pudo marcar en la planilla: ' + err.message, 5000));
  if (e === 'Descartado') toast('Carro descartado');
  menus(); if (['inicio', 'web'].includes(VISTA)) PINTA[VISTA]();
}
function cwEscribir(wa) { const c = CW.find(x => x.wa === wa); if (!c) return; abreWA(c.wa, msgCarro(c)); if (c.estado === 'Abierto') cwMarcar(wa, 'Escrito') }
function pwEscribir(id) { const p = PW.find(x => x.id === id); if (!p || !p.wa) return; abreWA(p.wa, `Hola${p.nombre ? ' ' + nombreCorto(p.nombre) : ''}, te escribe Frenos Ringsheim por tu pedido ${p.id} de nuestra tienda. ¿Me confirmas tu patente y dirección para enviarte la cotización formal?`) }
function cwACot(wa) {
  const c = CW.find(x => x.wa === wa); if (!c) return;
  pedidoACot(c, { carroWeb: c.wa });
  ir('editar'); toast('Carro de ' + (c.nombre || waBonito(c.wa)) + ' listo para revisar. Completa los datos y presiona LISTO.', 6000);
}
// La tienda manda la comuna así: "Maipú · Punto Blue Express · envío $2.990". El valor pasa al despacho de la cotización.
function envioWeb(c) { c = String(c || ''); const m = c.match(/envío \$([\d.]+)/i); const p = c.replace(/\s*·\s*envío (?!express).*$/i, '').split('·').map(x => x.trim());
  const tipo = /punto/i.test(p[1] || '') ? 'Punto Blue Express' : /(domicilio|env[ií]o) express/i.test(p[1] || '') ? 'Domicilio express' : /contra/i.test(p[1] || '') ? 'Contra entrega' : p[1] ? 'A domicilio' : '';
  return { tipo, calle: '', comuna: p[0] || '', ciudad: '', direccion: p[0] || '', valor: m ? +m[1].replace(/\./g, '') : 0, ...(/llega \d\d-\d\d/.test(c) ? { promesa: /llega (\d\d-\d\d)/.exec(c)[1] } : {}) } }
// Pestaña "Tienda web": pedidos y carros abandonados juntos. Un pedido ya cotizado vive en Cotizaciones o Ventas: aquí no se repite.
PINTA.web = () => {
  titulo('TIENDA WEB', 'Pedidos y carros de www.frenosringsheim.cl');
  const ps = PWV().filter(p => p.estado !== 'Cotizado'), nc = PWV().length - ps.length, cs = CWV();
  $('view').innerHTML = `<div class="bd"><p class="lab" style="margin-top:0">Pedidos nuevos</p>${ps.length ? ps.map(pwTarjeta).join('') : '<p class="empty vac">No hay pedidos por revisar</p>'}
  ${nc ? `<p class="hint" style="text-align:left">${nc} pedido${nc > 1 ? 's' : ''} ya pasado${nc > 1 ? 's' : ''} a cotización: ${nc > 1 ? 'están' : 'está'} en Cotizaciones o en Ventas.</p>` : ''}
  <p class="lab" style="margin-top:24px">Carros abandonados</p><p class="hint" style="text-align:left;margin:0">Clientes que dejaron su WhatsApp y no confirmaron en 30 minutos. Escríbeles una sola vez. Si confirman, el carro se borra solo.</p>
  ${cs.length ? cs.map(cwTarjeta).join('') : '<p class="empty vac">No hay carros abandonados</p>'}</div>`;
};
// Al guardar una cotización que vino de la web, el pedido queda "Cotizado".
{ const _g = guardarQ; guardarQ = function () { _g(); if (Q && Q.pedidoWeb && Q.num) { const p = PW.find(x => x.id === Q.pedidoWeb); if (p && p.estado === 'Nuevo') pwMarcar(p.id, 'Cotizado', Q.num) }
  if (Q && Q.carroWeb && Q.num) { const c = CW.find(x => x.wa === Q.carroWeb); if (c && !c.cot) cwMarcar(c.wa, 'Cotizado', Q.num) } } }

// ---------- Descuento en la tienda (Ajustes) ----------
// Se guarda en la planilla (pestaña "Descuento" y columna "Descuento" de Tienda) y la web lo toma en unos minutos.
// Toda la tienda = todo menos el líquido de frenos (ya tiene su propio -10% llevando pastillas).
const DTO = () => Object.assign({ activo: false, pct: 10, modo: 'todo', cats: [], marcas: [], skus: [] }, TW.descuento || {});
const DTO_CATS = [['pastillas', 'Pastillas'], ['discos', 'Discos'], ['tambores', 'Tambores'], ['patines', 'Patines']];
function dtoAplica(x, tipo, D) {
  D = D || DTO(); const t = String(tipo || x.tipo || '').toLowerCase();
  if (!D.activo || !(D.pct > 0) || t.startsWith('liqu')) return false;
  if (D.modo === 'todo') return true;
  return !!x.dto || D.cats.includes(t) || D.marcas.includes(String(x.marca || '').toLowerCase());
}
let DE = null, DE0 = null, DTO_M = []; // borrador de Ajustes (DE0 = cómo estaba al abrir)
function pintaDto() {
  const el = $('dtobox'); if (!el) return;
  if (!DE) DE = JSON.parse(JSON.stringify(DTO()));
  const D = DE, inv = INVU();
  if (!DE0) DE0 = JSON.stringify(DE);
  const marcas = [...new Set(inv.filter(c => !String(c.tipo).toLowerCase().startsWith('liqu')).flatMap(c => c.cal.map(x => String(x.marca || '').trim())).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  DTO_M = marcas.map(m => m.toLowerCase());
  const n = inv.reduce((s, c) => s + c.cal.filter(x => x.en && x.precio && dtoAplica(x, c.tipo, Object.assign({}, D, { activo: true }))).length, 0);
  const marcados = inv.reduce((s, c) => s + c.cal.filter(x => x.dto).length, 0);
  const ej = inv.flatMap(c => c.cal.filter(x => x.en && x.precio && dtoAplica(x, c.tipo, Object.assign({}, D, { activo: true }))).map(x => x.precio))[0];
  el.innerHTML = `<div class="dtsw"><div><b>Descuento en tienda</b><small>${D.activo ? 'Activo: la web muestra el precio rebajado' : 'Apagado: la web muestra precios normales'}</small></div><button class="tog ${D.activo ? 'on' : ''}" aria-label="Activar descuento" onclick="DE.activo=!DE.activo;pintaDto()"></button></div>
  <div class="f" style="margin-top:8px"><small>Porcentaje de descuento (%)</small><input id="dto_pct" inputmode="numeric" value="${esc(D.pct || '')}" oninput="DE.pct=Math.round(num(this.value))||0;$('dto_ej').textContent=dtoEj()"></div>
  <p class="lab">Aplicar a</p><div class="opt"><button class="${D.modo === 'todo' ? 'on' : ''}" onclick="DE.modo='todo';pintaDto()">Toda la tienda<br><small style="font-weight:400">menos líquido de frenos</small></button><button class="${D.modo === 'sel' ? 'on' : ''}" onclick="DE.modo='sel';pintaDto()">Seleccionados<br><small style="font-weight:400">categoría, marca o producto</small></button></div>
  ${D.modo === 'sel' ? `<p class="lab">Categorías completas</p><div class="chs">${DTO_CATS.map(([k, t]) => `<button class="${D.cats.includes(k) ? 'on' : ''}" onclick="dtoTog('cats','${k}')">${t}</button>`).join('')}</div>
  <p class="lab">Marcas completas</p><div class="chs">${marcas.map((m, i) => `<button class="${D.marcas.includes(m.toLowerCase()) ? 'on' : ''}" onclick="dtoTog('marcas',DTO_M[${i}])">${esc(m)}</button>`).join('') || '<small>Sin marcas todavía</small>'}</div>
  <p class="hint" style="text-align:left">Productos sueltos: ${marcados ? `tienes <b>${marcados}</b> marcado(s).` : 'ninguno marcado.'} Para marcar uno, entra a Inventario, abre el producto y toca «En descuento».</p>` : ''}
  <p class="hint" style="text-align:left">Entran <b>${n}</b> producto(s) de la tienda. El líquido de frenos nunca entra. <span id="dto_ej">${dtoEj(ej)}</span></p>
  <button class="btn red" id="dto_g" onclick="guardaDto()">GUARDAR DESCUENTO</button>`;
}
function dtoEj(ej) { const p = DE && DE.pct; ej = ej || 25000; return p > 0 && p < 90 ? `Ejemplo: ${fmt(ej)} queda en ${fmt(Math.round(ej * (1 - p / 100) / 10) * 10)}.` : 'Escribe un porcentaje entre 1 y 89.' }
function dtoTog(k, v) { const a = DE[k]; const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); pintaDto() }
async function guardaDto() {
  const D = DE; if (D.activo && !(D.pct >= 1 && D.pct <= 89)) return toast('El porcentaje debe ser entre 1 y 89');
  if (D.activo && D.modo === 'sel' && !D.cats.length && !D.marcas.length && !INVU().some(c => c.cal.some(x => x.dto))) return toast('Elige una categoría, una marca o marca productos en Inventario');
  const b = $('dto_g'); b.disabled = true; b.textContent = 'Guardando…';
  try {
    TW.descuento = await apiT('guardarDescuentoWeb', { activo: D.activo, pct: D.pct, modo: D.modo, cats: D.cats, marcas: D.marcas });
    LS.set('rs-tw', TW); DE = DE0 = null; pintaDto(); toast(D.activo ? 'Descuento guardado. La web lo muestra en unos minutos.' : 'Descuento apagado. La web vuelve a precios normales en unos minutos.', 5000);
  } catch (e) { toast('No se pudo guardar: ' + e.message, 6000); b.disabled = false; b.textContent = 'GUARDAR DESCUENTO' }
}
{ const _aj = PINTA.ajustes; PINTA.ajustes = () => { _aj(); DE = DE0 = null; const lab = [...document.querySelectorAll('#view .lab')].find(x => x.textContent === 'Respaldo');
  if (lab) lab.insertAdjacentHTML('beforebegin', '<p class="lab">Tienda web</p><div id="dtobox"></div>'); pintaDto() } }
{ const _bt = bajarTienda; bajarTienda = async function () { await _bt(); if (VISTA === 'ajustes' && $('dtobox') && (!DE || JSON.stringify(DE) === DE0)) { DE = DE0 = null; pintaDto() } } }

// ---------- Envío (Ajustes) ----------
// Precios que el carro de la tienda usa para el envío: tarifas de Blue Express por región, embalaje por caja, contra entrega y domicilio express (los dos solo en las comunas marcadas).
// Se guardan en la planilla (pestaña "Envío") y la web los toma sola.
const ENV_RM = ["Santiago", "Cerrillos", "Cerro Navia", "Conchalí", "El Bosque", "Estación Central", "Huechuraba", "Independencia", "La Cisterna", "La Florida", "La Granja", "La Pintana", "La Reina", "Las Condes", "Lo Barnechea", "Lo Espejo", "Lo Prado", "Macul", "Maipú", "Ñuñoa", "Pedro Aguirre Cerda", "Peñalolén", "Providencia", "Pudahuel", "Quilicura", "Quinta Normal", "Recoleta", "Renca", "San Joaquín", "San Miguel", "San Ramón", "Vitacura", "Puente Alto", "Pirque", "San José de Maipo", "Colina", "Lampa", "Tiltil", "San Bernardo", "Buin", "Calera de Tango", "Paine", "Melipilla", "Alhué", "Curacaví", "María Pinto", "San Pedro", "Talagante", "El Monte", "Isla de Maipo", "Padre Hurtado", "Peñaflor"];
let EE = null, EE0 = null; // borrador de Ajustes
const ENVC = () => JSON.parse(JSON.stringify(Object.assign({}, TALLAS.BASE, TW.envio || {})));
let ETIPO = 'd'; // tabla que se ve en Ajustes: d = a domicilio, p = punto Blue Express
function pintaEnv() {
  const el = $('envbox'); if (!el) return;
  if (!EE) { EE = ENVC(); EE0 = JSON.stringify(EE) }
  const E = EE, cel = (v, on) => `<input inputmode="numeric" value="${esc(v)}" oninput="${on}" style="text-align:right">`;
  el.innerHTML = `<div class="dtsw" style="display:block"><b>Envío</b><small style="display:block">El cliente paga la tarifa de Blue Express más tu embalaje, por cada caja. Si Blue Express cambia sus tarifas, corrígelas aquí y toca Guardar.</small></div>
  <div class="f" style="margin-top:8px"><small>Embalaje y etiquetado, por caja ($)</small><input inputmode="numeric" value="${esc(fmt(E.embalaje))}" oninput="EE.embalaje=num(this.value)" onchange="pintaEnv()"></div>
  <p class="lab">Tarifas de Blue Express, sin tu embalaje</p>
  <div class="opt">${[['d', 'A domicilio'], ['p', 'Punto Blue Express']].map(([k, n]) => `<button class="${ETIPO === k ? 'on' : ''}" onclick="ETIPO='${k}';pintaEnv()">${n}</button>`).join('')}</div>
  <table class="tb envt3"><thead><tr><th>Región</th><th>S</th><th>M</th><th>L</th></tr></thead><tbody>${TALLAS.REGIONES.map(([r, n]) => `<tr><td>${esc(n)}</td>${[0, 1, 2].map(i => `<td>${cel(fmt(E.blue[r][ETIPO][i]), `EE.blue['${r}'].${ETIPO}[${i}]=num(this.value)`)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <p class="hint" style="text-align:left">Ejemplo: 1 juego de pastillas a Santiago ${ETIPO === 'd' ? 'a domicilio' : 'en punto Blue Express'} son ${fmt(E.blue['13'][ETIPO][0])} + ${fmt(E.embalaje)} = <b>${fmt(E.blue['13'][ETIPO][0] + E.embalaje)}</b>.</p>
  <p class="hint" style="text-align:left"><b>S:</b> 1 juego de pastillas o patines. <b>M:</b> 2 o 3 juegos. <b>L:</b> 4 a 7 juegos. Cada juego de discos o tambores va en su propia caja L, con hasta 2 de pastillas adentro. Si el pedido necesita más cajas, se suman. El primer litro de líquido que va con pastillas no suma; los demás cuentan como un juego de pastillas.</p>
  <p class="lab">Contra entrega (Santiago)</p>
  <p class="hint" style="text-align:left;margin-top:0">${E.contra.length ? `Marcadas: <b>${E.contra.length}</b>. En esas comunas el carro ofrece "Contra entrega".` : 'Ninguna comuna marcada: el carro no ofrece contra entrega.'} Toca una comuna para marcarla o quitarla.</p>
  <div class="chs">${ENV_RM.map((c, i) => `<button class="${E.contra.includes(c) ? 'on' : ''}" onclick="envTog(${i})">${esc(c)}</button>`).join('')}</div>
  <div class="f" style="margin-top:8px"><small>Valor del despacho contra entrega ($, 0 = gratis)</small><input inputmode="numeric" value="${esc(fmt(E.contraValor || 0))}" oninput="EE.contraValor=num(this.value)"></div>
  <p class="lab">Envío express</p>
  <p class="hint" style="text-align:left;margin-top:0">${E.express.length ? `Marcadas: <b>${E.express.length}</b> (${esc(E.express.join(', '))}).` : 'Ninguna comuna marcada: no se ofrece express.'} En esas comunas sale en el carro de la tienda y al cotizar, siempre pagado antes. La tienda promete entrega en menos de 24 horas hábiles desde que se confirma el pago y muestra la fecha: pagando antes de las 14:00 llega el siguiente día hábil.</p>
  <div class="chs">${ENV_RM.map((c, i) => `<button class="${E.express.includes(c) ? 'on' : ''}" onclick="envTog(${i},'express')">${esc(c)}</button>`).join('')}</div>
  <div class="f" style="margin-top:8px"><small>Valor del envío express ($)</small><input inputmode="numeric" value="${esc(fmt(E.expressValor || 0))}" oninput="EE.expressValor=num(this.value)"></div>
  ${TW.envio && TW.envio.actualizado ? `<p class="hint" style="text-align:left">Última vez guardado: ${esc(TW.envio.actualizado)}.</p>` : ''}
  <button class="btn red" id="env_g" onclick="guardaEnv()">GUARDAR PRECIOS DE ENVÍO</button>`;
}
function envTog(i, lista = 'contra') { const c = ENV_RM[i], a = EE[lista], k = a.indexOf(c); if (k >= 0) a.splice(k, 1); else a.push(c); pintaEnv() }
async function guardaEnv() {
  const E = EE;
  if (Object.values(E.blue).some(r => [...r.d, ...r.p].some(v => !(v > 0)))) return toast('Falta una tarifa de Blue Express');
  if (!(E.expressValor > 0)) return toast('Falta el valor del envío express');
  const b = $('env_g'); b.disabled = true; b.textContent = 'Guardando…';
  try {
    TW.envio = await apiT('guardarEnvioWeb', { blue: E.blue, embalaje: E.embalaje || 0, contra: E.contra, contraValor: E.contraValor || 0, express: E.express, expressValor: E.expressValor });
    LS.set('rs-tw', TW); EE = EE0 = null; pintaEnv(); toast('Precios de envío guardados. El carro de la tienda los usa en unos minutos.', 5000);
  } catch (e) { toast('No se pudo guardar: ' + e.message, 6000); b.disabled = false; b.textContent = 'GUARDAR PRECIOS DE ENVÍO' }
}
{ const _aj = PINTA.ajustes; PINTA.ajustes = () => { _aj(); EE = EE0 = null; const d = $('dtobox'); if (d) d.insertAdjacentHTML('afterend', '<div id="envbox" style="margin-top:14px"></div>'); pintaEnv() } }
{ const _bt = bajarTienda; bajarTienda = async function () { await _bt(); if (VISTA === 'ajustes' && $('envbox') && (!EE || JSON.stringify(EE) === EE0)) { EE = EE0 = null; pintaEnv() } } }

if (VISTA === 'inicio' || VISTA === 'inventario') PINTA[VISTA]();
if (PIN) bajarTienda();
