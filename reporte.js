'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Reporte del mes (archivo agregado)
// - Vive en Finanzas, junto a las cuentas: qué se vende más, qué deja más ganancia y qué se cotizó y no se vendió.
// - Se arma solo con las cotizaciones y ventas del mes elegido. No guarda nada.
// - La ganancia es la misma de Finanzas (en caja, solo ventas pagadas), pero por producto: sin envío ni comisión del link. El costo de una garantía se resta a su producto.
// =====================================================================
let FVER = 'cuentas', RTODO = false;
const REP_FILAS = 8; // cuántos "no vendidos" se muestran antes de "Ver todos"
const POCAS = 10;    // con menos ventas que esto, el reporte avisa que es solo una referencia

const NOM_TIPO = { pastillas: 'Pastillas', discos: 'Discos', tambores: 'Tambores', patines: 'Patines', liquido: 'Líquido' };
const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
function tipoDe(g) { const n = norm(g.titulo), T = TIPOS.find(t => t.re.test(n)) || TIPOS.find(t => t.k === g.tipo); return T ? T.k : 'otros' }
const marcaDe = nombre => limpio(String(nombre || '').replace(/\(\s*X\s*\d+\s*\)/i, ''));
// Discos y tambores se venden por par: "(X2)" es uno, salvo que la cantidad se haya puesto con el botón (cant): ahí ya son pares.
const unidadesDe = (tipo, nombre, cant) => !cant && (tipo === 'discos' || tipo === 'tambores') ? Math.max(1, Math.round(cantDe({ nombre }) / 2)) : cantDe({ nombre }) || 1;

// ---------- Cálculo ----------
const nomProd = l => limpio((NOM_TIPO[tipoDe(l)] || tituloCorto(l.titulo)) + ' ' + marcaDe(l.nombre));
// Lo vendido, junto por tipo y marca ("Pastillas GTX CLASSIC"), con sus códigos debajo.
function reporteVendido(m) {
  const P = {}; let unidades = 0, sinCosto = 0, porCobrar = 0;
  for (const { c, T } of resumen(m).V) {
    const pg = pagado(c); if (!pg) porCobrar++;
    for (const l of T.L) {
      const tipo = tipoDe(l), nom = nomProd(l), k = norm(nom), u = unidadesDe(tipo, l.nombre, l.cant);
      const p = P[k] = P[k] || { nom, n: 0, cobrado: 0, gan: 0, ganN: 0, dev: 0, cods: {} };
      p.n += u; unidades += u; const cod = l.codigo || l.sku; if (cod) p.cods[cod] = (p.cods[cod] || 0) + u;
      if (!pg) continue;
      if (!l.costo) { sinCosto++; continue }
      p.gan += l.precio - Math.round(l.costo * (1 + IVA() / 100)); p.ganN += u; p.cobrado += l.precio;
    }
  }
  // Garantías resueltas en el mes: su costo baja la ganancia de la pieza. Si no calza con un solo producto de la lista, va aparte.
  let casos = 0;
  for (const { k } of casosMes(m)) {
    const cs = costoCaso(k), p = k.piezas.length === 1 && P[norm(nomProd({ titulo: k.piezas[0].t, nombre: k.piezas[0].n }))];
    if (p && p.ganN) { p.gan -= cs; p.dev += cs } else casos += cs;
  }
  const L = Object.values(P);
  return { unidades, sinCosto, porCobrar, casos,
    masV: L.slice().sort((a, b) => b.n - a.n || b.gan - a.gan),
    masG: L.filter(p => p.ganN).sort((a, b) => b.gan - a.gan) };
}
// Lo cotizado en el mes que no terminó en venta. Lo pendiente se cuenta aparte: todavía se puede vender.
function reporteCotizado(m) {
  const T = COTS(), V = T.filter(c => c.venta && c.venta.orden), C = T.filter(c => String(c.fecha).slice(0, 7) === m);
  const codsG = g => [...new Set(g.opciones.map(o => o.codigo || o.sku).filter(Boolean))].sort();
  const pos = g => { const n = norm(g.titulo); return tipoDe(g) + (/DELANT/.test(n) ? 'D' : '') + (/TRASER/.test(n) ? 'T' : '') };
  // Si el mismo cliente o auto compró esa pieza en otra cotización, no es una venta perdida.
  const compro = (c, g) => V.some(v => v.num !== c.num && ((patDe(c) && patDe(v) === patDe(c)) || (telDe(c) && telDe(v) === telDe(c) && norm(autoTxt(v)) === norm(autoTxt(c))))
    && String(v.venta.fecha) >= String(c.fecha).slice(0, 10) && v.grupos.some((x, i) => v.venta.sel[i] != null && v.venta.sel[i] >= 0 && pos(x) === pos(g)));
  const r = { vend: 0, no: 0, pend: 0, filas: [] }, F = {};
  for (const c of C) {
    const v = c.venta && c.venta.orden, e = v ? 'Vendida' : estadoDe(c);
    if (e === 'Abierta') { r.pend++; continue }
    if (e === 'Vendida') r.vend++;
    let falta = 0;
    c.grupos.forEach((g, i) => {
      const s = v ? c.venta.sel[i] : null; if (v && s != null && s >= 0) return;
      if (e === 'Vendida' && !v) return; // vendida sin orden: no se sabe qué llevó
      const ops = g.opciones.filter(o => o.precio); if (!ops.length || compro(c, g)) return;
      falta++;
      const cods = codsG(g), k = cods.length ? pos(g) + '|' + cods.join() : c.num + '|' + i, d = dtoQ(c, g), ps = ops.map(o => conDto(o.precio, d));
      const f = F[k] = F[k] || { tit: tituloCorto(g.titulo), cods, veces: 0, min: Infinity, max: 0, num: c.num, fecha: String(c.fecha).slice(0, 10), auto: autoTxt(c), cli: nomDe(c), est: v ? 'Compró lo demás' : e, marcas: new Set() };
      f.veces++; f.min = Math.min(f.min, ...ps); f.max = Math.max(f.max, ...ps); ops.forEach(o => f.marcas.add(marcaDe(o.nombre)));
    });
    if (e !== 'Vendida' && falta) r.no++;
  }
  r.filas = Object.values(F).sort((a, b) => b.veces - a.veces || (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.num - a.num));
  return r;
}

// ---------- Pantalla ----------
const verTabs = () => `<div class="opt rtab"><button class="${FVER === 'cuentas' ? 'on' : ''}" onclick="verFin('cuentas')">Cuentas</button><button class="${FVER === 'mov' ? 'on' : ''}" onclick="verFin('mov')">Movimientos</button><button class="${FVER === 'reporte' ? 'on' : ''}" onclick="verFin('reporte')">Reporte del mes</button></div>`;
function verFin(v) { FVER = v; RTODO = false; PINTA.finanzas(); window.scrollTo(0, 0) }
const barra = (v, mx, c) => `<div class="rbar"><i class="${c}" style="width:${Math.max(2, Math.round(Math.max(0, v) / (mx || 1) * 100))}%"></i></div>`;
const codsRep = p => Object.entries(p.cods).sort((a, b) => b[1] - a[1]).map(([c, n]) => `<b>${esc(c)}</b>${n > 1 ? ' ×' + n : ''}`).join(' · ');
function pintaReporte() {
  RMES = RMES || hoyISO().slice(0, 7);
  const m = RMES, S = reporteVendido(m), K = reporteCotizado(m), tot = K.vend + K.no + K.pend;
  titulo('FINANZAS', 'Reporte del mes · solo para ti');
  const mxV = Math.max(1, ...S.masV.map(p => p.n)), mxG = Math.max(1, ...S.masG.map(p => p.gan));
  const vend = S.masV.map(p => `<div class="rf"><div><b>${esc(p.nom)}</b><span>${p.n}</span></div>${barra(p.n, mxV, 'v')}<small>${codsRep(p) || 'Sin código guardado'}</small></div>`).join('');
  const gana = S.masG.map(p => `<div class="rf"><div><b>${esc(p.nom)}</b><span${p.gan < 0 ? ' class="neg"' : ''}>${fmt(p.gan)}</span></div>${barra(p.gan, mxG, 'g')}<small>${p.gan < 0 ? 'Pierdes plata' : `De cada $1.000 te quedan <b>${fmt(p.gan / p.cobrado * 1000)}</b>`}${p.ganN > 1 ? ` · ${fmt(p.gan / p.ganN)} cada una` : ''}</small>${p.dev ? `<small>Garantías: <b>${fmt(-p.dev)}</b>, ya incluido</small>` : ''}</div>`).join('');
  const avG = [S.porCobrar ? plural(S.porCobrar, 'venta por cobrar todavía no suma', 'ventas por cobrar todavía no suman') + '.' : '', S.sinCosto ? `Falta tu costo en ${plural(S.sinCosto, 'producto', 'productos')}.` : '', S.casos ? `Otras garantías del mes: ${fmt(-S.casos)}, no están en esta lista.` : ''].filter(Boolean).join(' ');
  const filas = RTODO ? K.filas : K.filas.slice(0, REP_FILAS);
  const noV = filas.map(f => `<div class="rf rno" onclick="abrir(${f.num})"><div><b>${esc(f.tit)}</b><span>${f.min === f.max ? fmt(f.min) : fmt(f.min) + ' a ' + fmt(f.max)}</span></div>
   <small>${f.veces > 1 ? `<b class="rvz">Cotizada ${f.veces} veces</b> · la última: ` : ''}${esc([f.auto || 'Sin auto anotado', f.cli].filter(Boolean).join(' · '))}</small>
   <small>${[f.cods.length ? f.cods.slice(0, 3).map(c => `<b>${esc(c)}</b>`).join(' · ') : '', esc([...f.marcas].filter(Boolean).slice(0, 3).join(', ')) + (f.marcas.size > 3 ? ' y más' : '')].filter(Boolean).join(' · ')}</small>
   <small>N° ${f.num} · ${dmy(f.fecha).slice(0, 5)} · ${f.est} <a>Abrir ›</a></small></div>`).join('');
  const parte = (n, c, t) => n ? `<i class="${c}" style="flex:${n}" title="${n} ${t}"></i>` : '';
  $('view').innerHTML = `<div class="bd vancha">${mesHTML('finanzas')}${verTabs()}
  ${S.unidades && S.unidades < POCAS ? `<p class="hint rpoc">Llevas pocas ventas en ${mesTxt(m)}: tómalo como referencia, no como tendencia.</p>` : ''}
  <div class="rtres">
   <div class="card rcd"><h3>Lo que más vendes</h3><p class="rsub">${S.unidades ? plural(S.unidades, 'producto vendido', 'productos vendidos') : ''}</p>${vend || '<p class="empty">Sin ventas este mes</p>'}</div>
   <div class="card rcd"><h3>Lo que más ganancia te deja</h3><p class="rsub">${S.masG.length ? 'En caja, antes de apartar el IVA. No incluye envío ni comisión del link' : ''}</p>${gana || `<p class="empty">${S.unidades ? 'Aparece cuando la venta está pagada y con tu costo' : 'Sin ventas este mes'}</p>`}${avG ? `<p class="rav">${avG}</p>` : ''}</div>
   <div class="card rcd"><h3>Cotizado y no vendido</h3>${tot ? `<div class="rprop">${parte(K.vend, 'a', 'vendidas')}${parte(K.no, 'b', 'no vendidas')}${parte(K.pend, 'c', 'pendientes')}</div>
    <p class="rley"><span><i class="a"></i><b>${K.vend}</b> ${K.vend === 1 ? 'vendida' : 'vendidas'}</span><span><i class="b"></i><b>${K.no}</b> no ${K.no === 1 ? 'vendida' : 'vendidas'}</span><span><i class="c"></i><b>${K.pend}</b> ${K.pend === 1 ? 'pendiente' : 'pendientes'}</span></p>` : ''}
    ${noV || `<p class="empty">${tot ? 'Nada perdido este mes' : 'Sin cotizaciones este mes'}</p>`}${K.filas.length > filas.length ? `<button class="btn sl" onclick="RTODO=true;pintaReporte()">Ver todos (${K.filas.length})</button>` : ''}</div>
  </div></div>`;
}
{
  const _f = PINTA.finanzas;
  PINTA.finanzas = () => { if (FVER === 'reporte') return pintaReporte(); if (FVER === 'mov') return pintaMov(); _f(); const n = document.querySelector('#view .mesn'); if (n) n.insertAdjacentHTML('afterend', verTabs()) };
  // Desde el menú o el Inicio se parte en Cuentas; con "Volver" se regresa a lo que estaba abierto.
  const _ir = ir; ir = function (v, atras) { if (v === 'finanzas' && !atras) { FVER = 'cuentas'; RTODO = false } _ir(v, atras) };
}
