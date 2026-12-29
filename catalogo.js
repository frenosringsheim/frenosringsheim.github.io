'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Catálogo (archivo agregado)
// - Buscar un código (o un auto, o una medida) y ver la forma de la pieza, sus medidas, calidades, precios y autos.
// - Solo consulta: no cambia precios, autos ni medidas. Eso se sigue haciendo en Inventario.
// - Usa los datos que ya baja Inventario (TW), por eso también abre sin internet, salvo los dibujos de pastillas.
// El dibujo y las medidas salen de planos.js, igual que en la ficha de la tienda.
// =====================================================================
document.head.insertAdjacentHTML('beforeend', `<style>
.ktg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:10px}
.kt{border:1px solid var(--borde);border-radius:12px;background:#fff;padding:8px 10px 10px;text-align:left;cursor:pointer;min-width:0;overflow-wrap:anywhere;font:inherit;color:inherit}
.kt .im{display:block;height:118px;margin-bottom:6px}.kt .im img,.kt .im svg{width:100%;height:100%;object-fit:contain;display:block}
.kt .im.no{display:grid;place-items:center;background:#f4f5f6;border-radius:8px;color:#6d7177;font-size:12.5px}
.kt b{display:block;font:800 19px/1.1 'Barlow Condensed';color:var(--rojo);letter-spacing:.03em}.kt span,.kt small{display:block;font-size:13px;line-height:1.35}.kt small{color:#55595f}
.dib{background:#fff}.dib img,.dib svg{width:100%;display:block}.dref{color:#6d7177;font-size:12px;margin:8px 0 0}
.med{display:grid;gap:8px;margin-top:10px}.mrow{display:flex;gap:8px;align-items:stretch}
.mp{display:grid;place-items:center;background:var(--rojo);color:#fff;font:800 14px/1 'Barlow Condensed';border-radius:4px;padding:0 8px}
.mb{flex:1;position:relative;background:#f4f4f5;border-radius:6px;padding:8px 10px;display:flex;flex-direction:column;justify-content:space-between;gap:2px;min-width:0}
.mb i{position:absolute;top:7px;right:9px;font:800 20px/1 'Barlow Condensed';color:var(--rojo);font-style:normal}.mb em{font-style:normal;font-size:12px;color:#55595f}.mb i+em{padding-right:16px}.mb b{font:800 21px/1.05 'Barlow Condensed'}
.ktf{margin:0;padding:12px}.ktq{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:9px 0;border-top:1px solid #eef0f2}.ktq:first-child{border-top:0}.ktq small{display:block;font-size:12.5px;color:#55595f}.ktq>b{font:800 21px 'Barlow Condensed';white-space:nowrap;text-align:right}.ktq s{display:block;font:600 14px 'Barlow Condensed';color:#6d7177}
.kta{width:100%;border-collapse:collapse;font-size:14px}.kta td{padding:7px 0;border-top:1px solid #eef0f2;vertical-align:top}.kta tr:first-child td{border-top:0}.kta td+td{text-align:right;white-space:nowrap;padding-left:10px;color:#55595f}.kta small{display:block;color:#55595f}
.kq{font:800 22px 'Barlow Condensed';margin:18px 0 10px}
.ktt{display:grid;grid-template-columns:1fr 1fr;gap:10px}.ktt button{border:1px solid var(--borde);border-radius:14px;background:#fff;padding:18px 10px 14px;text-align:center;cursor:pointer;font:inherit;color:inherit}.ktt svg{width:84px;height:84px;color:var(--rojo);display:block;margin:0 auto 8px}
.ktt b{display:block;font:800 24px/1.1 'Barlow Condensed'}.ktt small{display:block;color:#55595f;font-size:13px;margin-top:3px}.ktt button:disabled{cursor:default;background:#f7f7f8}.ktt button:disabled svg,.ktt button:disabled b{color:#8a8e94}
.kmg{display:grid;grid-template-columns:1fr 1fr;gap:8px}.kmg button{display:flex;justify-content:space-between;align-items:center;gap:8px;border:1px solid var(--borde);border-radius:10px;background:#fff;padding:13px 12px;cursor:pointer;font:inherit;color:inherit;text-align:left;min-width:0}.kmg b{font-size:16px;min-width:0;overflow-wrap:anywhere}.kmg small{color:#55595f;font-size:13px}
.krt{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-top:12px;font-size:15px}.krt i{font-style:normal;color:#8a8e94}.krt button{border:0;background:none;color:var(--rojo);font:700 15px Barlow;padding:6px 4px;cursor:pointer}.krt b{padding:6px 4px}
.kfl{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.kfl select,.chk{border:1.5px solid #d5d8dc;border-radius:99px;background:#fff;padding:8px 14px;font:600 14px Barlow;color:#1b1d20;cursor:pointer}.kfl select{max-width:100%}.kfl .on{border-color:var(--rojo);color:var(--rojo);background:#fdf1f3}
.kap{border:0;background:none;color:var(--rojo);font:700 14px Barlow;padding:10px 2px 0;cursor:pointer}
@media(hover:hover){.ktt button:not(:disabled):hover,.kmg button:hover,.kt:hover{border-color:var(--rojo)}}
@media(max-width:899px){.atj{grid-template-columns:repeat(6,1fr)}.atj button{grid-column:span 2}.atj button:nth-child(-n+2){grid-column:span 3}}
@media(max-width:400px){.mb b{font-size:19px}.mb{padding:7px 8px}}
@media(min-width:900px){.ktt{grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}.ktt button{padding:28px 12px 22px}.ktt svg{width:110px;height:110px}.kmg{grid-template-columns:repeat(auto-fill,minmax(170px,1fr))}.ktg{grid-template-columns:repeat(auto-fill,minmax(190px,1fr))}.kt .im{height:140px}}
</style>`);

const CATPAG = 30;
let CATB = '', CATT = '', CATP = '', CATM = '', CATA = '', CATY = 0, CATC = null, CATN = CATPAG, CATR = 0, CATL = [];
// "125.5" y "125,5" son la misma medida.
const catTxt = s => norm(s).replace(/(\d)\.(?=\d)/g, '$1,');
// La primera parte de la descripción trae las medidas de discos y tambores; planoFicha devuelve '' si falta alguna.
// En los pares, la frase viene después de "Par: 1 disco derecho (…) y 1 disco izquierdo (…)."
const catMed = c => FORMA.medDisco({ descripcion: String(c.desc || '').replace(/^Par: [^.]*\.\s*/, '') });
const catPlano = (c, md) => md ? FORMA.planoFicha({ categoria: tipoInv(c) }, md, '', 'datos') : null;
const catImg = (u, n) => String(u).replace(/=s\d+$/, '=s' + n);

function armaCat() {
  armaIL();
  CATL = ILISTA.filter(x => x.c.cod !== 'SIN CÓDIGO').map(x => ({ c: x.c, tipo: x.tipo, autos: x.autos, pos: /^del.*tras/i.test(x.c.pos) ? 'Ambas' : x.pos, txt: catTxt(x.txt + ' ' + codVer(x.c.cod) + ' ' + (x.c.medidas || '')), k: bqCK(x.c.cod), k2: x.c.par ? bqCK(x.c.par.otro) : '' }));
}
PINTA.catalogo = () => {
  armaCat();
  titulo('CATÁLOGO', 'Forma y medidas');
  $('view').innerHTML = `<div class="bd vancha"><input class="search" id="catb" autocomplete="off" autocapitalize="characters" placeholder="Código, auto o medida" value="${esc(CATB)}" oninput="catEscribe(this.value)" onkeydown="if(event.key==='Enter'){clearTimeout(CATR);catEnter()}">${enPC() && !SOLO ? '<button class="kap" onclick="aparteCat()">Abrir en ventana aparte ↗</button>' : ''}<div id="catl"></div></div>`;
  pintaCat();
  if (!CATB && matchMedia('(pointer:fine)').matches) $('catb').focus();
};
// Primero el código exacto, después los que empiezan igual y al final los que solo lo mencionan.
function catBusca() {
  const b = catTxt(CATB).trim(), W = b.split(/\s+/).filter(Boolean), k = bqCK(b), cl = b.replace(/[\s-]/g, '');
  const nivel = x => x.k === k || x.k2 === k ? 0 : norm(x.c.cod).startsWith(cl) ? 1 : 2;
  const L = CATL.filter(x => !b || nivel(x) < 2 || W.every(w => x.txt.includes(w)));
  return b ? L.map(x => [nivel(x), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]) : L;
}
const catFil = L => L.filter(x => (!CATT || catTipo(x) === CATT) && (!CATP || x.pos === CATP || x.pos === 'Ambas'));

// ---------- Por pasos: tipo, marca del auto y recién ahí los productos ----------
// Al escribir en el buscador se busca en todo el catálogo, sin importar el paso.
const CTIPOS = [
  ['discos', 'Discos', '<circle cx="32" cy="32" r="26"/><circle cx="32" cy="32" r="12"/><circle cx="32" cy="32" r="5"/><path d="M32 9v7M32 48v7M9 32h7M48 32h7M15.7 15.7l5 5M43.3 43.3l5 5M48.3 15.7l-5 5M20.7 43.3l-5 5"/>'],
  ['pastillas', 'Pastillas', '<path d="M8 24c0-4 3-6 6-6h5l3-5h20l3 5h5c3 0 6 2 6 6v18c0 5-3 8-8 8H16c-5 0-8-3-8-8z"/><path d="M15 27h15v16H18c-2 0-3-1-3-3zM34 27h15v13c0 2-1 3-3 3H34z"/>'],
  ['tambores', 'Tambores', '<ellipse cx="22" cy="32" rx="12" ry="24"/><path d="M22 8h20c7 0 12 11 12 24s-5 24-12 24H22"/><ellipse cx="22" cy="32" rx="5" ry="10"/><path d="M38 8c6 3 9 13 9 24s-3 21-9 24"/>'],
  ['patines', 'Patines', '<path d="M27 8C15 10 7 20 7 32s8 22 20 24l2-8c-8-2-13-8-13-16s5-14 13-16z"/><path d="M37 8c12 2 20 12 20 24s-8 22-20 24l-2-8c8-2 13-8 13-16s-5-14-13-16z"/>'],
  ['otros', 'Otros', '<path d="M12 22l20-10 20 10v22L32 54 12 44z"/><path d="M12 22l20 10 20-10M32 32v22"/>']];
const CNOM = Object.fromEntries(CTIPOS.map(t => [t[0], t[1]])), catTipo = x => CNOM[x.tipo] ? x.tipo : 'otros';
const SINM = '(sin marca)', catMarca = m => { const n = norm(m).trim(); return n === 'MERCEDES BENZ' || n === 'MERCEDES-BENZ' ? 'MERCEDES' : n };
const catMarcas = x => { const L = [...new Set(x.autos.map(catMarca).filter(Boolean))]; return L.length ? L : [SINM] };
const marcaTxt = m => m === SINM ? 'Sin auto anotado' : m.length <= 3 ? m : bqTc(m);
// Modelo sin motor ni versión: "New Swift 1.2" es Swift, "Santa Fe 2.4" es Santa Fe.
function catModelo(t) {
  let w = String(t || '').replace(/[()/,]/g, ' ').split(/\s+/).filter(Boolean); while (w.length > 1 && /^(new|all|the)$/i.test(w[0])) w.shift();
  const n = w.length > 1 && (/^(santa|land|grand?|great|range|urban|fun|h|.)$/i.test(w[0]) || /^(rav|serie|clase|hi)$/i.test(w[0]) && !/^\d[.,]\d/.test(w[1])) ? 2 : 1;
  const x = w.slice(0, n).join(' '); return { k: norm(x).replace(/[^A-Z0-9+]/g, ''), t: bqTc(x) };
}
const catMods = x => x.c.comp.filter(y => catMarca(y[0]) === CATM).map(y => catModelo(y[1])).filter(y => y.k);
const catPaso = () => !!(CATB.trim() || CATT);
function catPon(t, m) { CATT = t || ''; CATM = m || ''; CATP = CATA = CATB = ''; CATN = CATPAG; if ($('catb')) $('catb').value = ''; pintaCat(); scrollTo(0, 0) }
// "← Volver" retrocede un paso antes de salir del catálogo.
function catAtras() { if (!catPaso()) return false; catPon(!CATB.trim() && CATM ? CATT : ''); return true }
function catEscribe(v) { if (!CATB.trim()) CATT = CATM = CATP = CATA = ''; CATB = v; CATN = CATPAG; clearTimeout(CATR); CATR = setTimeout(pintaCat, 200) }
const catRuta = () => `<div class="krt"><button onclick="catPon()">Catálogo</button><i>›</i>${CATM ? `<button onclick="catPon(CATT)">${CNOM[CATT]}</button><i>›</i><b>${esc(marcaTxt(CATM))}</b>` : `<b>${CNOM[CATT]}</b>`}</div>`;
const cods = n => n + ' código' + (n === 1 ? '' : 's');
function pintaCat() {
  const el = $('catl'); if (!el) return;
  const b = $('tback'); if (b && VISTA === 'catalogo' && document.body.classList.contains('solocat')) b.style.display = catPaso() ? '' : 'none';
  if (!CATL.length) { el.innerHTML = '<p class="empty">Tu inventario todavía no se descarga en este equipo. Toca Refrescar arriba.</p>'; return }
  if (CATB.trim()) return pintaBusca(el);
  if (!CATT) return pintaTipos(el);
  const T = CATL.filter(x => catTipo(x) === CATT), M = {}; T.forEach(x => catMarcas(x).forEach(m => { M[m] = (M[m] || 0) + 1 }));
  const L = Object.keys(M).sort((p, q) => (p === SINM) - (q === SINM) || p.localeCompare(q));
  if (!T.length) return catPon();
  // Un tipo sin autos (líquido de frenos) va directo a sus productos.
  if (!CATM && L.length === 1 && L[0] === SINM) { el.innerHTML = catRuta() + `<div class="ktg">${T.map(x => tarjetaCat(x.c)).join('')}</div>`; return }
  if (!CATM || !M[CATM]) { CATM = ''; el.innerHTML = catRuta() + `<p class="kq">¿De qué marca es el auto?</p><div class="kmg">${L.map(m => `<button data-m="${esc(m)}" onclick="catPon(CATT,this.dataset.m)"><b>${esc(marcaTxt(m))}</b><small>${M[m]}</small></button>`).join('')}</div>`; return }
  pintaProd(el, T.filter(x => catMarcas(x).includes(CATM)));
}
function pintaTipos(el) {
  const N = {}; CATL.forEach(x => { N[catTipo(x)] = (N[catTipo(x)] || 0) + 1 });
  el.innerHTML = `<p class="kq">¿Qué buscas?</p><div class="ktt">${CTIPOS.filter(t => t[0] !== 'otros' || N.otros).map(([k, t, d]) => `<button ${N[k] ? `onclick="catPon('${k}')"` : 'disabled'}><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${d}</svg><b>${t}</b><small>${N[k] ? cods(N[k]) : 'Aún no hay en tu inventario'}</small></button>`).join('')}</div>`;
}
function pintaProd(el, T) {
  const mo = {}; T.forEach(x => catMods(x).forEach(m => { mo[m.k] = mo[m.k] || m.t })); const O = Object.entries(mo).sort((p, q) => p[1].localeCompare(q[1], 'es', { numeric: true }));
  if (CATA && !mo[CATA]) CATA = '';
  const A = T.filter(x => !CATA || catMods(x).some(m => m.k === CATA)), L = catFil(A), m = CATT !== 'pastillas', hay = p => T.some(x => x.pos === p);
  const G = [['Delantera', m ? 'Delanteros' : 'Delanteras'], ['Trasera', m ? 'Traseros' : 'Traseras'], ['Ambas', 'Delante y atrás'], ['', 'Sin posición anotada']];
  el.innerHTML = catRuta() + `<div class="kfl">${O.length > 1 ? `<select aria-label="Modelo" class="${CATA ? 'on' : ''}" onchange="CATA=this.value;pintaCat()"><option value="">Todos los modelos</option>${O.map(([k, t]) => `<option value="${esc(k)}"${k === CATA ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}${hay('Delantera') && hay('Trasera') ? catBot('Delantera', 'Delante', 'p') + catBot('Trasera', 'Atrás', 'p') : ''}</div>`
    + (L.length ? '' : `<p class="empty">No hay con este filtro. <a onclick="CATP=CATA='';pintaCat()">Quitar filtro</a></p>`)
    + G.map(([p, t]) => { const S = L.filter(x => (x.pos || '') === p); return S.length ? `<p class="lab">${t} (${S.length})</p><div class="ktg">${S.map(x => tarjetaCat(x.c)).join('')}</div>` : '' }).join('');
}
const catBot = (v, t, k) => `<button class="chk ${(k === 't' ? CATT : CATP) === v ? 'on' : ''}" onclick="${k === 't' ? 'CATT' : 'CATP'}=${k === 't' ? 'CATT' : 'CATP'}==='${v}'?'':'${v}';CATN=CATPAG;pintaCat()">${t}</button>`;
function pintaBusca(el) {
  const T = catBusca(), L = catFil(T);
  el.innerHTML = `<div class="kfl">${CTIPOS.filter(t => T.some(x => catTipo(x) === t[0])).map(t => catBot(t[0], t[1], 't')).join('')}${T.length ? catBot('Delantera', 'Delante', 'p') + catBot('Trasera', 'Atrás', 'p') : ''}</div>`
    + (L.length ? `<p class="cta">${cods(L.length)}</p><div class="ktg">${L.slice(0, CATN).map(x => tarjetaCat(x.c)).join('')}</div>${L.length > CATN ? `<button class="btn sl" onclick="CATN+=CATPAG;pintaCat()">Ver más (quedan ${L.length - CATN})</button>` : ''}`
      : `<p class="empty">${T.length ? `Hay ${T.length} resultado${T.length === 1 ? '' : 's'}, pero no con este filtro. <a onclick="CATT=CATP='';pintaCat()">Quitar filtro</a>` : 'No está en tu inventario. Revisa el código o busca por auto.'}</p>`);
}
function miniCat(c) {
  if (c.dibujo) return `<span class="im"><img src="${esc(catImg(c.dibujo, 400))}" alt="" loading="lazy"></span>`;
  const p = catPlano(c, catMed(c));
  // Solo la vista de frente del plano, sin cotas: en chico no se leen. Cada plano lleva su propio id de trama.
  return p ? `<span class="im">${p.svg.replace(/viewBox="[^"]*"/, 'viewBox="24 156 288 288"').replace(/<image [^>]*\/>|<line [^>]*opacity=".55"\/>/g, '').replace(/\b(ra|cu)g\b/g, '$1' + c.cod)}</span>` : '<span class="im no">Sin dibujo</span>';
}
const tarjetaCat = c => `<button class="kt" data-cod="${esc(c.cod)}" onclick="verCat(this.dataset.cod)">${miniCat(c)}<b>${esc(codVer(c.cod))}</b><span>${esc(tipoCat(c))}</span><small>${esc(c.medidas || 'Sin medidas')}</small></button>`;
const tipoCat = c => /^del.*tras/i.test(c.pos) ? tipoTxt(c.tipo) + ' delanteras y traseras' : tipoTxt(c.tipo, c.pos);
function verCat(cod) { if (VISTA === 'catalogo') CATY = scrollY; CATC = cod; ir('catficha') }
function catEnter() { pintaCat(); if (!CATB.trim()) return; const L = catFil(catBusca()), k = bqCK(CATB); if (L.length && (L.length === 1 || L[0].k === k || L[0].k2 === k)) verCat(L[0].c.cod) }

// ---------- Ficha ----------
PINTA.catficha = () => {
  armaCat(); const x = CATL.find(y => y.c.cod === CATC), c = x && x.c;
  if (!c) { titulo('CATÁLOGO', ''); $('view').innerHTML = '<div class="bd"><p class="empty">No encontré este código</p></div>'; return }
  titulo(codVer(c.cod), tipoCat(c) + (c.par ? ' · 1 derecho + 1 izquierdo' : ''));
  const K = bqCatalogo().cods[bqCK(c.cod)], cal = K ? K.cal : [];
  $('view').innerHTML = `<div class="bd vancha"><div class="vdos"><div><p class="lab" style="margin-top:0">Forma y medidas</p><div class="card ktf">${formaCat(c)}</div></div>
  <div><p class="lab" style="margin-top:0">Calidades y precios${PAR(c.tipo) ? ' del par' : ''}</p><div class="card ktf">${cal.map(q => `<div class="ktq"><div><b>${esc(q.marca || q.sku)}</b><small>SKU ${esc(q.sku)}${q.en ? '' : ' · Oculto en la web'}</small></div><b>${q.pct ? `<s>${fmt(q.normal)}</s>` : ''}${q.precio ? fmt(q.precio) : 'Sin precio'}</b></div>`).join('') || '<p class="hint" style="margin:0">Sin calidades cargadas</p>'}
   ${cal.some(q => q.precio) ? botCot() : ''}<button class="btn sl sincat" onclick="ICOD=CATC;ir('tprod')">Editar en Inventario</button></div>
  <p class="lab">Autos compatibles${c.comp.length ? ' (' + c.comp.length + ')' : ''}</p><div class="card ktf">${autosCat(c)}</div></div></div></div>`;
};
function formaCat(c) {
  const falta = t => `<div class="ban" style="margin-top:10px">${t}</div>`;
  if (c.dibujo) return `<div class="dib"><a href="${esc(c.dibujo)}" target="_blank" rel="noopener"><img src="${esc(c.dibujo)}" alt="Dibujo con medidas de ${esc(c.cod)}"></a>${FORMA.medHtml(c.medidas)}</div>${c.medidas ? '' : falta('Este código tiene dibujo, pero no medidas.')}`;
  const md = catMed(c), pl = md ? FORMA.planoFicha({ categoria: tipoInv(c) }, md, '', false) : '';
  if (pl) return pl.replace('img/logo.webp', 'img/logo.png');
  if (md) return `<table class="kta"><tbody>${md.filas.map(([a, b]) => `<tr><td>${esc(a)}</td><td><b>${esc(b)}</b></td></tr>`).join('')}</tbody></table>${falta('Sin dibujo: no se puede armar con las medidas que tiene este código.')}`;
  return c.medidas ? FORMA.medHtml(c.medidas) + falta('Este código no tiene dibujo.') : falta('Este código todavía no tiene dibujo ni medidas.');
}
function autosCat(c) {
  const A = c.comp.map(x => [bqTc(x[0]) + ' ' + x[1], bqAnios(x) || (x[3] ? 'hasta ' + x[3] : ''), x[4] || '']).sort((a, b) => a[0].localeCompare(b[0]));
  if (A.length) return `<table class="kta"><tbody>${A.map(a => `<tr><td>${esc(a[0])}${a[2] ? `<small>${esc(a[2])}</small>` : ''}</td><td>${esc(a[1])}</td></tr>`).join('')}</tbody></table>`;
  return c.vehCot.size ? `<p style="margin:0">Cotizado antes para: ${esc([...c.vehCot].join(' · '))}</p>` : '<p class="hint" style="margin:0">Sin autos anotados</p>';
}
// Con una cotización sin terminar en esta ventana, el código se puede sumar a esa.
function botCot() { const d = borrCat(); return (d ? `<button class="btn red" onclick="agregaB('${d.id}',CATC)">AGREGAR A TU COTIZACIÓN SIN TERMINAR<small style="display:block;font-weight:600">${esc(textoB(d))}</small></button>` : '') + `<button class="btn ${d ? 'sl' : 'red'}" onclick="cotizarCod(CATC)">${d ? 'Hacer otra cotización con este código' : 'COTIZAR ESTE CÓDIGO'}</button>` }
// Abre Nueva cotización con el código ya buscado y sus calidades marcadas.
function cotizarCod(cod) { ir('cotizar'); $('pCod').value = cod; bqCambio(1) }

// Si la planilla llega con el catálogo abierto (la llama bajarTienda), se actualiza sin perder lo escrito.
function refrescaCat() {
  if (VISTA === 'catalogo') { armaCat(); pintaCat() }
  else if (VISTA === 'catficha') { const y = scrollY; PINTA.catficha(); scrollTo(0, y) }
}
