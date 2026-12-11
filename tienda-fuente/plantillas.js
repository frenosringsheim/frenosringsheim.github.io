// Frenos Ringsheim · tienda. Plantillas compartidas: las usa el armado (build.js) y el navegador (tienda.js).
(function (G) {
const WA = '56987462153';
const ANIO = 2026;
const CATS = { pastillas: 'Pastillas de freno', discos: 'Discos de freno', tambores: 'Tambores de freno', patines: 'Patines de freno', liquido: 'Líquido de frenos' };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clp = n => '$' + Math.round(n).toLocaleString('es-CL').replace(/,/g, '.');
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const pic = k => `<svg viewBox="0 0 200 200" aria-hidden="true"><use href="#${k}"/></svg>`;
const waIco = s => `<svg width="${s}" height="${s}" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3C9 3 3.3 8.6 3.3 15.6c0 2.4.7 4.7 1.9 6.7L3 29l6.9-2.2c1.9 1 4 1.6 6.1 1.6 7 0 12.7-5.6 12.7-12.6S23 3 16 3zm0 23c-2 0-3.9-.6-5.5-1.6l-.4-.2-4.1 1.3 1.3-4-.3-.4a10.3 10.3 0 0 1-1.6-5.5C5.4 9.9 10.2 5.2 16 5.2s10.6 4.7 10.6 10.4S21.8 26 16 26zm5.8-7.8c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1-.3-.2-1.3-.5-2.6-1.6-1-.8-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6.3-.5c.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.4c.2.2 2.4 3.6 5.7 5 2.8 1.1 3.4.9 4 .8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.1-.3-.2-.6-.4z"/></svg>`;
const waUrl = t => `https://wa.me/${WA}` + (t ? `?text=${encodeURIComponent(t)}` : '');

const asesor = (t, tit) => `<div class="ask"><div><b>${tit || '¿No encuentras lo que buscas?'}</b><span>Envíanos la patente de tu vehículo por WhatsApp y te ayudamos a encontrar el repuesto correcto. Si no está en la tienda, lo conseguimos.</span></div><a class="btn wa" href="${waUrl(t || 'Hola, busco un repuesto de frenos. Mi patente es: ')}" target="_blank" rel="noopener">${waIco(20)} Hablar con un asesor</a></div>`;
// Imagen de portada según marca + tipo (si el producto no trae foto propia).
const FOTOS = {
  'gtx gold ceramic|pastillas': 'gtx-gold-ceramic-pastillas', 'ital-brakes gtx|pastillas': 'ital-brakes-gtx-pastillas', 'ital-brakes|pastillas': 'ital-brakes-gtx-pastillas',
  'gtx|pastillas': 'ital-brakes-gtx-pastillas', 'gtx classic|pastillas': 'ital-brakes-gtx-pastillas', 'gtx silver ceramic|pastillas': 'ital-brakes-gtx-pastillas', 'gtx|discos': 'gtx-discos', 'gtx|tambores': 'gtx-discos', 'gtx|patines': 'gtx-patines',
  'brembo|pastillas': 'brembo-pastillas', 'brembo|discos': 'brembo-discos',
  'pm|pastillas': 'pm-pastillas', 'pm|discos': 'pm-discos', 'pm|tambores': 'pm-discos',
  'ap|pastillas': 'ap-pastillas'
};
// Ital-Brakes es el proveedor: "Ital brake GTX" = GTX, "Ital brake PM" = PM.
const marcaReal = m => { const n = norm(m).replace(/ital[- ]?brakes?\s*/, '').trim(); return n || norm(m) };
const fotoPor = p => { const k = FOTOS[marcaReal(p.marca) + '|' + p.categoria]; return k ? `img/productos/${k}.webp` : '' };
// El catálogo viene por código (la forma de la pastilla). Cada código trae sus calidades (marcas) con su precio.
// Nunca trae SKU, neto ni costo.
const conFoto = (p, c) => c.foto || fotoPor({ marca: c.marca, categoria: p.categoria });
const CONT = { pastillas: 'Juego para las 2 ruedas', discos: 'Par (2 discos)', tambores: 'Par (2 tambores)', patines: 'Juego para las 2 ruedas' };
// Una página por código y por auto: "Pastillas de freno traseras para Suzuki Swift 2015 en adelante".
// El código se guarda una sola vez; aquí se arma una versión por cada modelo de auto compatible (nunca se mezclan autos).
const sinPar = n => String(n || '').replace(/\s*\(.*?\)/g, '').trim();
const aniosTxt = x => x.d ? (x.ab ? `${x.d} en adelante` : `${x.d} a ${x.h}`) : '';
// ---------- Autos: limpieza de la compatibilidad que viene de la planilla ----------
// Algunas filas llegan mal leídas (marca "Pastilla", "Corolla", "22-"...). Aquí se arreglan o se descartan,
// para que el buscador muestre solo marcas reales y modelos agrupados.
const MARCAS = ['Acura', 'Baic', 'Chery', 'Chevrolet', 'Daihatsu', 'Dodge', 'Fiat', 'Ford', 'Honda', 'Hyundai', 'Jac', 'Jaguar', 'Jeep', 'Kia', 'Lexus', 'Mazda', 'Mercedes-Benz', 'Mitsubishi', 'Nissan', 'Peugeot', 'Proton', 'Renault', 'Ssangyong', 'Subaru', 'Suzuki', 'Toyota', 'Volkswagen', 'Volvo'];
const MARCA_AL = { mitsubushi: 'Mitsubishi', mhyundai: 'Hyundai', mercedes: 'Mercedes-Benz', 'mercedes-benz': 'Mercedes-Benz', vw: 'Volkswagen' };
// Filas donde en "marca" quedó el modelo: [marca real, modelo].
const MODELO_AL = { corolla: ['Toyota', 'Corolla'], 'hi-lux': ['Toyota', 'Hilux'], hilux: ['Toyota', 'Hilux'], 'toyota-chery': ['Chery', ''], tucson: ['Hyundai', 'Tucson'], veloster: ['Hyundai', 'Veloster'],
  pamax: ['Kia', 'Pamax'], grand: ['Suzuki', 'Grand'], terrano: ['Nissan', 'Terrano'], xf: ['Jaguar', 'XF'], 'bt-50': ['Mazda', 'BT-50'] };
// Errores de tipeo frecuentes en los modelos.
const TIPEO = [[/^pirus\b/i, 'Prius'], [/^hi-?lux\b/i, 'Hilux'], [/^fun ?cargo\b/i, 'Fun Cargo'], [/^200sx/i, '200SX'], [/^furgon apv\b/i, 'APV'], [/^tranist\b/i, 'Transit'], [/^hulix\b/i, 'Hilux'], [/^hilux4wd\b/i, 'Hilux 4WD'], [/cruisser/i, 'Cruiser'], [/^pahtfinder\b/i, 'Pathfinder'], [/^pathfind\b/i, 'Pathfinder'],
  [/^priarie\b/i, 'Prairie'], [/^gran vitara\b/i, 'Grand Vitara'], [/^funcargo\b/i, 'Fun Cargo'], [/^sante fe\b/i, 'Santa Fe'], [/^terranod22\b/i, 'Terrano D22'], [/^terranocdi\b/i, 'Terrano Cdi'], [/^terrano d22(\d)/i, 'Terrano D22 $1'], [/^terrano d223/i, 'Terrano D22 3'],
  [/^sentrab15\b/i, 'Sentra B15'], [/^qashqaiturbo\b/i, 'Qashqai Turbo'], [/^qashqai\+2\b/i, 'Qashqai'], [/^200sxturbo\b/i, '200SX Turbo'], [/^d212wd\b/i, 'D21 2WD'], [/^d21 mex/i, 'D21 '], [/^rav[- ]?4\b/i, 'RAV4'], [/^sx-?4\b/i, 'SX4'], [/^xl-?7\b/i, 'XL7'],
  [/^v-?16\b/i, 'V16'], [/^d-?21\b/i, 'D21'], [/^l-?200\b/i, 'L200'], [/^4[- ]runner\b/i, '4Runner'], [/^xtrail\b/i, 'X-Trail'], [/^x-trail\b/i, 'X-Trail'], [/^m t$/i, '']];
const RUIDO = /\s+(-[a-z]+|d|t|del\.?|tras\.?|del-|t\d{2}|d\d{2,4}|\d{2}-*|gr \d{2}|\d{4}--?)$/i;
function limpiaModelo(mo) {
  let s = String(mo == null ? '' : mo).replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 4; i++) s = s.replace(RUIDO, '').trim();
  s = s.replace(/^(all new|new)\s+/i, '');
  TIPEO.forEach(([re, v]) => { s = s.replace(re, v) });
  if (/^(0|d|t|\d{1,4}-?|del\.?|tras\.?)$/i.test(s)) s = '';
  return s.replace(/\bFE\b/g, 'Fe').replace(/\bRIO\b/g, 'Rio').trim();
}
const titulo = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
function limpiaFila(row) {
  let [ma, mo, d, h, nota] = row; ma = String(ma || '').trim(); mo = String(mo == null ? '' : mo).trim();
  const k = norm(ma);
  // "Pastilla" + "De Freno Toyota Yaris" o "Past.fr." + "Mitsubishi Outlander 23-"
  if (/^(pastilla|past\.?\s*fr\.?|pas\.?\s*fr\.?)/.test(k)) {
    const resto = (k.replace(/^(pastilla|past\.?\s*fr\.?|pas\.?\s*fr\.?)/, '') + ' ' + mo).replace(/^\s*(de\s+)?freno\s+/i, '').trim();
    const [m0, ...r] = resto.split(' ');
    if (!m0 || m0.includes('-')) return null; // varias marcas juntas: no se puede saber a cuál
    ma = MARCA_AL[m0.toLowerCase()] || titulo(m0); mo = r.join(' ');
  } else if (MODELO_AL[k]) { const [m2, pre] = MODELO_AL[k]; ma = m2; mo = (pre + ' ' + mo).trim() }
  else ma = MARCA_AL[k] || ma;
  if (ma === 'Mercedes-Benz') mo = mo.replace(/^benz\s+/i, '');
  if (!MARCAS.includes(ma)) return null;
  mo = limpiaModelo(mo);
  if (!mo) return null;
  d = +d || 0; h = +h || 0;
  if (d && h && d > h) [d, h] = [h, d];
  if (h > ANIO + 1) h = 0;
  // "Celerio-ignis-furgon": un mismo repuesto para varios modelos → una fila por modelo.
  const [w0, ...wr] = mo.split(' ');
  const mods = /^[a-z]{3,}(-[a-z]{3,})+$/i.test(w0) ? w0.split('-').map(titulo) : [mo];
  return mods.map(m => [ma, mods.length > 1 ? [m, ...wr].join(' ') : m, d || null, h || null, nota || '']);
}
// Filas sin año ni cilindrada que repiten un modelo que ya está con años (ej. "Hyundai Accent" suelto) se descartan.
function limpiaCompat(L) {
  const R0 = (L || []).flatMap(r => limpiaFila(r) || []);
  return R0.filter(r => r[2] || r[3] || motorDe(r[1]) || !R0.some(o => o !== r && o[0] === r[0] && modeloBase(o[1]) === modeloBase(r[1]) && (o[2] || o[3])));
}
// "Accent II Crdi 1.5" → modelo "Accent", cilindrada "1.5 Crdi".
const DOS = /^(grand \S+|santa fe|land cruiser|corolla cross|eclipse cross|trail blazer|urban cruiser|montero sport|fun cargo|super carry|ioniq 5|grand santa)/i;
function modeloBase(mo) {
  const s = String(mo).replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim();
  const m = s.match(DOS); let b = m ? m[0] : s.split(' ')[0];
  if (/^grand santa$/i.test(b)) b = 'Grand Santa Fe';
  return b.split(' ').map(w => /\d/.test(w) || /^[A-Z0-9-]{2,4}$/.test(w) && w !== 'RIO' ? w : titulo(w)).join(' ');
}
function motorDe(mo) {
  const s = String(mo);
  const n = s.match(/(\d)[.,](\d)\s*[LI]?\b/i);
  const tipo = /\bcrdi\b/i.test(s) ? ' Crdi' : /\btdci\b/i.test(s) ? ' TDCi' : /\b(tdi|did|td|diesel|dsl)\b/i.test(s) ? ' Diésel' : /\b(hybrid|hibrido|hev)\b/i.test(s) ? ' Híbrido' : '';
  if (n) return `${n[1]}.${n[2]}${tipo}`;
  if (/\bev\b|electrico/i.test(s)) return 'Eléctrico';
  return '';
}
function prepara(lista) {
  const out = [];
  lista.filter(p => p && p.cod && (p.calidades || []).length).forEach(p => {
    const cal = [...p.calidades].map(x => Object.assign({}, x, { foto: conFoto(p, x) })).sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0) || a.precio - b.precio);
    const precios = cal.map(x => x.precio);
    // Agrupa las filas de compatibilidad por marca + modelo.
    const G = {}, orden = [];
    limpiaCompat(p.compat).forEach(row => { const [ma, mo, d, h, nota] = row; const k = ma + '|' + mo;
      if (!G[k]) { G[k] = { ma, mo, d: 0, h: 0, ab: false, rows: [], nota: nota || '' }; orden.push(k) }
      const g = G[k]; g.rows.push(row); if (d && (!g.d || d < g.d)) g.d = d; if (h && h > g.h) g.h = h; if (!h) g.ab = true });
    const autosCod = orden.map(k => G[k]);
    (autosCod.length ? autosCod : [null]).forEach(v => {
      const base = sinPar(p.nombre), una = cal.length === 1 && !norm(base).includes(norm(cal[0].marca)) ? ' ' + bonita(cal[0].marca) : '';
      const vn = v ? `${v.ma} ${v.mo}` : '';
      out.push(Object.assign({}, p, {
        calidades: cal, cal1: cal[0], foto: cal[0].foto,
        precio: Math.min(...precios), hasta: Math.max(...precios),
        marca: cal.map(x => x.marca).join(' · '),
        destacado: cal.some(x => x.destacado),
        compat: v ? v.rows : [], auto: v, autos: autosCod,
        id: String(p.cod).toLowerCase() + (v ? '~' + slug(vn) : ''),
        url: 'producto/' + slug(`${base} ${vn} ${p.cod}`),
        img: p.categoria === 'discos' || p.categoria === 'tambores' ? 'disc' : p.categoria === 'liquido' ? 'fluid' : 'pad',
        veh: v ? `${vn} ${aniosTxt(v)}`.trim() : 'Universal', vehNom: vn,
        titulo: `${base}${una}${v ? ' para ' + vn + (aniosTxt(v) ? ' ' + aniosTxt(v) : '') : ''}`
      }));
    });
  });
  return out;
}
// Título para Google, como el ejemplo: "Pastillas de Freno Suzuki Swift Traseras | GTX Gold Ceramic".
const mayus = t => String(t).split(' ').map(w => /^(de|para|y|a|en)$/i.test(w) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
function tituloGoogle(p) {
  const m = /discos|tambores|patines/.test(p.categoria), pos = p.posicion ? (/^tras/i.test(p.posicion) ? (m ? 'Traseros' : 'Traseras') : (m ? 'Delanteros' : 'Delanteras')) : '';
  return `${mayus(CATS[p.categoria] || sinPar(p.nombre))}${p.vehNom ? ' ' + p.vehNom : ''}${pos ? ' ' + pos : ''} | ${yLista(p.calidades.map(c => bonita(c.marca)))}`;
}
function descGoogle(p) {
  const v = p.auto;
  return `Compra ${sinPar(p.nombre).toLowerCase()} ${yLista(p.calidades.map(c => bonita(c.marca)))}${v ? ` para ${p.vehNom}${v.d ? ' desde ' + v.d : ''}` : ''}. Verifica compatibilidad por patente y recibe en todo Chile.`;
}
// "Kia Morning 2011-2017, Hyundai i10 desde 2008": autos con años, para títulos y Google.
function vehTxt(c, max) {
  const g = {};
  (c || []).forEach(([ma, mo, d, h]) => { const k = ma + ' ' + mo; const x = g[k] = g[k] || { d: 0, h: 0, ab: false };
    if (d && (!x.d || d < x.d)) x.d = d; if (h && h > x.h) x.h = h; if (!h) x.ab = true });
  const L = Object.keys(g).map(k => { const x = g[k]; return k + (x.d ? (x.ab ? ` desde ${x.d}` : ` ${x.d}-${x.h}`) : '') });
  const v = max ? L.slice(0, max) : L; return v.join(', ') + (max && L.length > max ? ' y más' : '');
}
const CORTO = { pastillas: 'Pastillas', discos: 'Discos', tambores: 'Tambores', patines: 'Patines', liquido: 'Líquido' };
const CATSLUG = { pastillas: 'pastillas-de-freno', discos: 'discos-de-freno', tambores: 'tambores-de-freno', patines: 'patines-de-freno', liquido: 'liquido-de-frenos' };
// Una página por modelo de auto (para que Google la encuentre: "pastillas de freno kia morning").
function autos(P) {
  const A = {};
  P.forEach(p => (p.compat || []).forEach(([ma, mo, d, h]) => { const k = ma + '|' + mo; const a = A[k] = A[k] || { ma, mo, d: d || 0, h: h || 0, abierto: !h, url: 'autos/' + slug(ma + ' ' + mo), P: [] };
    if (d && (!a.d || d < a.d)) a.d = d; if (h > a.h) a.h = h; if (!h) a.abierto = true; if (!a.P.includes(p)) a.P.push(p) }));
  return Object.values(A).sort((a, b) => (a.ma + a.mo).localeCompare(b.ma + b.mo));
}
const anios = a => a.d ? (a.abierto || a.ab || !a.h ? `${a.d} en adelante` : a.d === a.h ? `${a.d}` : `${a.d} a ${a.h}`) : '';
// "GTX GOLD CERAMIC" → "GTX Gold Ceramic" (para títulos).
const bonita = m => String(m).split(/\s+/).map(w => w.length <= 3 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
const yLista = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : L[0] || '';
// Clave del carro: código + calidad.
const clave = (p, c) => p.id + '|' + norm(c.marca);
function busca(P, k) { const [id, m] = String(k).split('|'); const p = P.find(x => x.id === id); const c = p && p.calidades.find(x => norm(x.marca) === m); return p && c ? { p, c } : null }

// Marcas y modelos para el buscador por vehículo.
// Autos para el buscador: marca → modelo agrupado ("Accent") → cilindradas, con sus años.
function vehiculos(P) {
  const V = {}, rango = (o, d, h) => { o.d = Math.min(o.d, d || ANIO); o.h = Math.max(o.h, h || ANIO) };
  P.forEach(p => (p.compat || []).forEach(([ma, mo, d, h]) => {
    const b = modeloBase(mo), ci = motorDe(mo);
    V[ma] = V[ma] || {};
    const x = V[ma][b] = V[ma][b] || { d: ANIO, h: 0, ci: {} };
    rango(x, d, h);
    if (ci) rango(x.ci[ci] = x.ci[ci] || { d: ANIO, h: 0 }, d, h);
  }));
  return V;
}
const ordenCi = (a, b) => parseFloat(a) - parseFloat(b) || a.localeCompare(b);
// f = { ma, mo (modelo agrupado), ci (cilindrada, opcional), an (opcional) }. Si la fila no trae cilindrada, igual sirve.
const calza = (p, f) => !f || (p.compat || []).some(([ma, mo, d, h]) => ma === f.ma && modeloBase(mo) === f.mo && (!f.ci || !motorDe(mo) || motorDe(mo) === f.ci) && (!f.an || (+f.an >= (d || 0) && +f.an <= (h || ANIO))));
function foto(p, R, cls, src, alt, ya) {
  const f = src || p.foto, a = esc(alt || p.titulo), carga = ya ? 'eager" fetchpriority="high' : 'lazy';
  return f ? `<img src="${esc(/^https?:/.test(f) ? f : R + f)}" alt="${a}" width="800" height="800" loading="${carga}" decoding="async"${cls ? ` class="${cls}"` : ''}>`
    : (ICO[p.categoria] ? `<img src="${R}img/iconos/${p.categoria}.webp" alt="${a}" width="140" height="140" class="ico" loading="lazy">` : pic(p.img));
}
const ICO = { pastillas: 1, discos: 1, tambores: 1, patines: 1, liquido: 1 };
const esPar = p => p.categoria === 'discos' || p.categoria === 'tambores';
const desde = p => p.calidades.length > 1 && p.hasta > p.precio ? `<small class="dd">desde</small>` : '';

// Tarjeta con varias calidades: las cajas de cada marca apiladas como un mazo de cartas.
// La de adelante se ve completa; cada ~3 s (o al tocarla) sale volando y pasa al fondo (tienda.js).
const MAZO = 4;
function mazo(p, R, url) {
  const L = p.calidades.slice(0, MAZO), n = p.calidades.length;
  return `<a class="ph mz" href="${url}" data-mazo style="--n:${L.length};--dx:${[0, 0, 30, 25, 19][L.length]}%;--x0:${[0, 0, 12, 5, 3][L.length]}%" aria-label="${esc(p.titulo)}: ${n} calidades">
 <span class="nc">${n} calidades</span>
 ${L.map((x, i) => `<span class="cr" data-p="${i}"${i ? ' aria-hidden="true"' : ''}>${foto(p, R, '', x.foto, `${p.nombre} ${bonita(x.marca)}`, false)}<b>${esc(x.marca)}</b></span>`).join('')}</a>`;
}
// pref = calidad por la que llegó el cliente (ej. entró por Brembo): esa se muestra primero.
// Líquido de frenos: 10% de descuento si se lleva junto con pastillas (solo en el líquido).
const DESC_LIQ = 0.10, conDesc = v => Math.round(v * (1 - DESC_LIQ));
function card(p, R, pref, promo) {
  const n = p.calidades.length;
  const c = pref && p.calidades.find(x => norm(x.marca) === norm(pref));
  const url = R + p.url + (c && n > 1 ? '#c=' + slug(c.marca) : '');
  const f = c ? c.foto : p.foto;
  const ph = n > 1 && !c ? mazo(p, R, url) : `<a class="ph" href="${url}">${foto(p, R, '', f, c ? `${p.nombre} ${bonita(c.marca)} para ${p.veh}` : '')}</a>`;
  const v = p.auto;
  // Años en grande: lo primero que el cliente mira para saber si le sirve.
  const an = !v ? '' : v.d ? (v.ab ? `${v.d} <small>en adelante</small>` : v.d === v.h ? `${v.d}` : `${v.d} – ${v.h}`) : '<small>Ver años en la ficha</small>';
  const chips = n > 1 && !c ? `<span class="chips">${p.calidades.slice(0, 2).map(x => `<i>${esc(x.marca)}</i>`).join('')}${n > 2 ? `<i class="mas">+${n - 2}</i>` : ''}</span>` : '';
  return `<article class="card">${ph}
 ${v ? `<a class="yr veh" href="${url}"><b>${esc(p.vehNom)}</b></a>` : ''}
 <div class="cb">${n > 1 && !c ? '' : `<span class="br">${c ? esc(c.marca) + (n > 1 ? ` <small class="mas">+${n - 1} calidad${n > 2 ? 'es' : ''}</small>` : '') : esc(p.cal1.marca)}</span>`}${v ? `<a class="ttl anio" href="${url}"><span>Años</span>${an}</a>` : `<a class="ttl" href="${url}">${esc(p.nombre)}</a>`}<span class="cod">${esc(p.vehNom ? p.nombre + ' · ' : '')}Cód. ${esc(p.cod)}</span>
 ${chips}
 ${!p.precio ? `<div class="pr pc">Consultar precio</div><a class="btn wa" href="${waUrl(`Hola, quiero el precio de ${p.nombre} (código ${p.cod}).`)}" target="_blank" rel="noopener">${waIco(18)} Consultar precio</a>`
  : promo && p.categoria === 'liquido' && !c && n === 1 ? `<div class="promo">-10% llevando pastillas</div><div class="pr"><s>${clp(p.precio)}</s>${clp(conDesc(p.precio))}<small>IVA incluido</small></div><button class="btn" data-add="${esc(clave(p, p.cal1))}" type="button">Agregar al carro</button>`
  : `<div class="pr">${c ? '' : desde(p)}${clp(c ? c.precio : p.precio)}<small>${esPar(p) ? 'el par, ' : ''}IVA incluido</small></div>${c ? `<button class="btn" data-add="${esc(clave(p, c))}" type="button">Agregar al carro</button>` : n > 1 ? `<a class="btn" href="${url}">Elegir calidad</a>` : `<button class="btn" data-add="${esc(clave(p, p.cal1))}" type="button">Agregar al carro</button>`}`}</div></article>`;
}
// Botón "Volver" visible (en el celular dentro de apps no siempre hay botón atrás).
const volver = (href, txt) => `<a class="volver" href="${href}" data-volver>← ${txt}</a>`;

// Foto de la ficha: las cajas de cada calidad apiladas; la elegida pasa adelante.
// Medidas escritas bajo el dibujo: "110 x 47,6 x 16 mm" = A largo, B alto y espesor. Con "/" son dos pastillas (P1 y P2).
function medHtml(t) {
  const sets = String(t || '').replace(/mm/gi, '').split('/').map(s => s.trim().match(/^([\d.,]+)\s*x\s*([\d.,]+)(?:\s*x\s*([\d.,]+))?$/i));
  if (!t || !sets.length || sets.some(m => !m)) return t ? `<div class="med"><div class="mrow"><span class="mb"><em>Medidas</em><b>${esc(t)}</b></span></div></div>` : '';
  const caja = (l, n, v) => v ? `<span class="mb">${l ? `<i>${l}</i>` : ''}<em>${n}</em><b>${esc(v)} mm</b></span>` : '';
  return `<div class="med">${sets.map((m, i) => `<div class="mrow">${sets.length > 1 ? `<span class="mp">P${i + 1}</span>` : ''}${caja('A', 'Largo', m[1])}${caja('B', 'Alto', m[2])}${caja('', 'Espesor', m[3])}</div>`).join('')}</div>`;
}
const dibHtml = (p, R, tit) => `<div class="dib">${tit ? '<small>Forma y medidas</small>' : ''}<img src="${esc(/^https?:/.test(p.dibujo) ? p.dibujo : R + p.dibujo)}" alt="Dibujo con medidas del código ${esc(p.cod)}" loading="lazy">${medHtml(p.medidas)}</div>`;
function mazoFicha(p, R) {
  const L = p.calidades.slice(0, MAZO);
  return `<div class="main mz mzf" id="gm" data-mazof style="--n:${L.length};--dx:${[0, 0, 30, 25, 19][L.length]}%;--x0:${[0, 0, 12, 5, 3][L.length]}%">
 ${L.map((x, i) => `<span class="cr" data-p="${i}" data-i="${i}"${i ? ' aria-hidden="true"' : ''}>${foto(p, R, '', x.foto, `${p.nombre} ${bonita(x.marca)}`, !i)}<b>${esc(x.marca)}</b></span>`).join('')}</div>
 <div class="mzd" aria-hidden="true">${L.map((x, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}<span>Desliza para ver las ${L.length} calidades</span></div>`;
}
// "También sirve para", agrupado por modelo: "Hyundai Accent 2005 – 2011 · 9 versiones" y al tocar se ven todas.
function tambien(otros, R) {
  const G = {}, orden = [];
  otros.forEach(x => { const a = x.auto; if (!a) return; const k = a.ma + ' ' + modeloBase(a.mo);
    if (!G[k]) { G[k] = { k, d: 0, h: 0, ab: false, L: [] }; orden.push(k) }
    const g = G[k]; g.L.push(x); if (a.d && (!g.d || a.d < g.d)) g.d = a.d; if (a.h > g.h) g.h = a.h; if (a.ab) g.ab = true });
  const yrs = g => g.d ? (g.ab ? `${g.d} en adelante` : g.d === g.h ? `${g.d}` : `${g.d} – ${g.h}`) : '';
  return `<h2 class="sub">Este mismo repuesto también sirve para</h2><div class="tb">${orden.map(k => { const g = G[k];
    return g.L.length === 1 ? `<a class="tbi" href="${R}${g.L[0].url}"><b>${esc(g.L[0].vehNom)}</b><span>${yrs(g)}</span></a>`
      : `<details class="tbi"><summary><b>${esc(k)}</b><span>${yrs(g)}</span><small>${g.L.length} versiones</small></summary><p class="mlinks">${g.L.map(x => `<a href="${R}${x.url}">${esc(x.veh)}</a>`).join('')}</p></details>` }).join('')}</div>`;
}
// "Completa tu frenado": lo que le sirve al mismo auto (misma marca y modelo, años que se cruzan).
// Primero la pastilla de la otra posición, luego discos, tambores y patines; el líquido sirve para cualquier auto.
function interesa(p, P) {
  const v = p.auto; if (!v) return [];
  const base = modeloBase(v.mo), cruza = a => !v.d || !a.d || (a.d <= (v.h || ANIO) && (a.h || ANIO) >= v.d);
  const otra = { Delantera: 'Trasera', Trasera: 'Delantera' }[p.posicion];
  const peso = x => x.categoria === 'pastillas' ? (x.posicion === otra ? 0 : 9) : { discos: 1, tambores: 2, patines: 3 }[x.categoria] ?? 9;
  const ya = new Set([p.cod]), out = [];
  P.filter(x => x.auto && x.auto.ma === v.ma && modeloBase(x.auto.mo) === base && cruza(x.auto) && peso(x) < 9)
    .sort((a, b) => peso(a) - peso(b) || (modeloBase(a.auto.mo) === v.mo ? 0 : 1) - (modeloBase(b.auto.mo) === v.mo ? 0 : 1))
    .forEach(x => { if (!ya.has(x.cod) && out.length < 4) { ya.add(x.cod); out.push(x) } });
  // Líquido de frenos (sirve para todos): uno, si ya está cargado en la tienda.
  P.filter(x => x.categoria === 'liquido').sort((a, b) => /sl\.?6/i.test(b.nombre) - /sl\.?6/i.test(a.nombre)).forEach(x => { if (out.length < 4 && !ya.has(x.cod)) { ya.add(x.cod); out.push(x) } });
  return out;
}
// Descripción de la planilla: la primera línea como texto y las que empiezan con "*" o "-" como lista.
function descHtml(t) {
  const L = String(t).split(/\n+/).map(x => x.trim()).filter(Boolean), li = L.filter(x => /^[*•-]\s*/.test(x)), tx = L.filter(x => !/^[*•-]\s*/.test(x));
  return `${tx.length ? `<p class="desc corto">${esc(tx.join(' '))}</p>` : ''}${li.length ? `<ul class="esp">${li.map(x => `<li>${esc(x.replace(/^[*•-]\s*/, ''))}</li>`).join('')}</ul>` : ''}`;
}
function ficha(p, P, R) {
  const v = p.auto, c0 = p.cal1;
  const marcasTxt = yLista(p.calidades.map(c => bonita(c.marca)));
  const datos = [[p.calidades.length > 1 ? 'Calidades' : 'Marca', marcasTxt], ['Vehículo compatible', p.vehNom], ['Año', v && v.d ? (v.ab ? `Desde ${v.d}` : aniosTxt(v)) : ''], ['Posición', p.posicion],
    ['Medidas', p.medidas], ['Contenido', CONT[p.categoria]], ['Código interno', p.cod], ['Precio', p.precio ? `${p.calidades.length > 1 ? 'Desde ' : ''}${clp(p.precio)} CLP (IVA incluido)` : 'Consultar por WhatsApp']].filter(r => r[1]);
  const notas = v ? v.rows.filter(r => r[4] && r[4] !== p.posicion).map(r => r[4]) : [];
  // Los otros autos de este mismo código: cada uno tiene su página (no se mezclan aquí).
  const otros = P.filter(x => x.cod === p.cod && x.id !== p.id);
  const rel = interesa(p, P);
  const desc = `Compra ${sinPar(p.nombre).toLowerCase()} ${marcasTxt}${v ? ` para ${p.vehNom}${v.d ? ' desde ' + v.d : ''}` : ''}. Encuentra repuestos de frenos para tu vehículo en Frenos Ringsheim. Verificamos la compatibilidad mediante la patente antes de confirmar tu pedido.`;
  return `<div class="w">${volver(R + (CATSLUG[p.categoria] || ''), 'Volver')}<nav class="crumb" aria-label="Ruta"><a href="${R}">Inicio</a> / <a href="${R}${CATSLUG[p.categoria] || ''}">${esc(CATS[p.categoria] || 'Productos')}</a>${v ? ` / <a href="${R}autos/${slug(p.vehNom)}">${esc(p.vehNom)}</a>` : ''}</nav>
 <div class="pd" id="pd" data-id="${esc(p.id)}"><div class="gal">${p.calidades.length > 1 ? mazoFicha(p, R) : `<div class="main" id="gm">${foto(p, R, '', '', '', true)}</div>`}${p.dibujo ? dibHtml(p, R, true) : ''}${otros.length ? `<div class="cmp-pc">${tambien(otros, R)}</div>` : ''}</div>
 <div class="pi"><span class="br" id="pb">${esc(c0.marca)}</span><h1>${esc(p.titulo)}</h1>
  ${v ? `<div class="yr yrf"><span>Años</span><b>${v.d ? (v.ab ? `${v.d} <small>en adelante</small>` : v.d === v.h ? v.d : `${v.d} – ${v.h}`) : '<small>Consúltanos el año por WhatsApp</small>'}</b></div>` : ''}
  ${p.descripcion ? descHtml(p.descripcion) : `<p class="desc corto">${p.calidades.length > 1 ? `${p.calidades.length} calidades disponibles. ` : ''}Antes de confirmar revisamos con tu patente que le quede a tu auto.</p>`}
  ${p.calidades.length > 1 ? `<h2 class="sub elc" style="margin-top:6px">Elige la calidad</h2><div class="cals" role="radiogroup" aria-label="Calidad">${p.calidades.map((c, i) => `<label class="cal${i ? '' : ' on'}"><input type="radio" name="cal" value="${esc(clave(p, c))}" data-foto="${esc(c.foto ? (/^https?:/.test(c.foto) ? c.foto : R + c.foto) : '')}" data-precio="${c.precio}" data-marca="${esc(c.marca)}"${i ? '' : ' checked'}><span>${esc(c.marca)}${c.destacado ? ' <em>Recomendada</em>' : ''}</span><b>${clp(c.precio)}</b></label>`).join('')}</div>` : `<input type="hidden" name="cal" value="${esc(clave(p, c0))}">`}
  ${!p.precio ? `<div class="pbox"><div class="pbig" id="pp">Consultar precio</div><p>Escríbenos por WhatsApp y te damos el precio al tiro. Despacho a todo Chile.</p></div>` : `<div class="pbox"><div class="pbig" id="pp">${clp(c0.precio)}</div><p>${esPar(p) ? 'Precio del par (2 unidades)' : 'Precio'} con IVA incluido. Despacho a todo Chile, se cotiza según tu comuna.</p>${p.categoria === 'liquido' ? `<div class="promo">-10% si lo llevas con pastillas: ${clp(conDesc(c0.precio))}</div>` : ''}<span class="av">Confirmamos stock por WhatsApp</span><p class="conf">Antes de pagar confirmamos con tu patente que le quede a tu auto.</p></div>
  <div class="buy"><div class="qty"><button type="button" id="qm" aria-label="Menos">−</button><span id="qn">1</span><button type="button" id="qp" aria-label="Más">+</button></div>
   <button class="btn" type="button" id="pya">Comprar ahora</button></div>
  <button class="btn sec2" type="button" id="padd">Agregar al carro</button>`}
  <a class="btn wa" style="width:100%;margin-top:10px" href="${waUrl(`Hola, quiero consultar por ${p.titulo} (código ${p.cod}).`)}" target="_blank" rel="noopener">${waIco(20)} Consultar por WhatsApp</a>
  ${envioLinea()}
  ${p.dibujo ? `<details class="plg dibmo"><summary>Forma y medidas</summary>${dibHtml(p, R, false)}</details>` : ''}
  <h2 class="sub">Detalles</h2><table class="spec"><tbody>${datos.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table>
  ${notas.length ? `<p class="desc">Nota: ${esc(notas.join(' · '))}</p>` : ''}
  ${v ? `<div class="warn">¿Dudas si le queda a tu auto? Mándanos tu patente por <a href="${waUrl('Hola, quiero confirmar si ' + p.titulo + ' le queda a mi auto. Mi patente es: ')}" target="_blank" rel="noopener">WhatsApp</a> y lo revisamos antes de que compres.</div>` : ''}
  ${otros.length ? `<details class="plg cmp-mo"><summary>También sirve para otros autos</summary>${tambien(otros, R)}</details>` : ''}
 </div></div>
 ${rel.length ? `<div class="sh" style="margin-top:10px"><h2>Completa tu frenado${v ? ' · ' + esc(v.ma + ' ' + modeloBase(v.mo)) : ''}</h2></div><p class="cnt" style="margin-top:-8px">Otros repuestos que le sirven a tu auto.</p><div class="grid">${rel.map(x => card(x, R, '', p.categoria === 'pastillas')).join('')}</div>` : ''}<div style="margin-bottom:40px">${asesor('Hola, tengo una consulta sobre el código ' + p.cod + '. Mi patente es: ', '¿Necesitas otro repuesto para tu auto?')}</div></div>`;
}

// Despacho y pago (texto de Charlie). Línea corta para la barra de arriba, la ficha y el carro.
const ENVIO_CORTO = '<span>🚚 Envíos a todo Chile</span><span>📍 Contra entrega en Santiago</span><span>💳 Transferencia o link de pago</span>';
const envioLinea = () => `<div class="envl">${ENVIO_CORTO}</div>`;
const ENVIO_LARGO = `<div class="envio"><h3>🚚 Despachos a todo Chile</h3><ul><li>📦 <b>Regiones:</b> enviamos por Blue Express a cualquier ciudad.</li><li>📍 <b>Santiago:</b> pago contra entrega en comunas seleccionadas. Pregúntanos si llegamos a la tuya.</li></ul>
 <h3>💳 Formas de pago</h3><ul><li>🏦 Transferencia bancaria</li><li>🔗 Link de pago (Mercado Pago), con tarjeta de crédito o débito</li></ul><p class="note">Compra fácil y seguro en Frenos Ringsheim.</p></div>`;
function inicio(P, R) {
  const V = vehiculos(P);
  // Logos de marcas (AP va en texto hasta tener su logo).
  const marcas = [['GTX Gold Ceramic', 'gtx-gold-ceramic', ''], ['GTX', 'gtx', ''], ['Brembo', 'brembo', 'br'], ['PM', 'pm', 'dk']];
  const orden = destacados(P);
  return `<section class="hero"><div class="w">
 <div><h1>Repuestos de frenos para autos en Chile</h1><p class="l">Compra online pastillas de freno, discos, tambores y patines para tu vehículo. Encuentra repuestos de las marcas GTX Gold Ceramic, GTX, Brembo y PM. Busca por marca, modelo, cilindrada y año de tu auto, agrega tus productos al carrito y confirma tu pedido por WhatsApp. Verificamos la compatibilidad y coordinamos el despacho a todo Chile.</p>
 <form class="finder" id="finder"><h2>Busca repuestos para tu vehículo</h2><div class="fr">
  <select id="fma" aria-label="Marca"><option value="">Marca</option>${Object.keys(V).sort().map(m => `<option>${esc(m)}</option>`).join('')}</select>
  <select id="fmo" aria-label="Modelo" disabled><option value="">Modelo</option></select>
  <select id="fci" aria-label="Cilindrada" disabled><option value="">Cilindrada</option></select>
  <select id="fan" aria-label="Año" disabled><option value="">Año</option></select>
  <button class="btn" type="submit">Buscar</button></div>
  <p class="fn">¿No aparece tu auto? <a href="${waUrl('Hola, busco repuestos de freno para mi auto (marca, modelo y año): ')}" target="_blank" rel="noopener">Escríbenos por WhatsApp</a> con marca, modelo y año.</p></form></div>
 <div class="art"><img src="${R}img/hero-productos.webp" alt="Pastillas, discos y líquido de frenos Brembo, GTX, GTX Gold Ceramic y PM" width="860" height="338" fetchpriority="high"></div></div></section>
 <section class="brands" id="marcas"><div class="w"><small>Trabajamos con</small>${marcas.map(([m, f, c]) => `<a class="lg ${c}" href="#buscar-${encodeURIComponent(m)}" data-q="${esc(m)}" aria-label="${esc(m)}">${f ? `<img src="${R}img/marcas/${f}.webp" alt="Logo ${esc(m)}" height="44" loading="lazy">` : esc(m)}</a>`).join('')}</div></section>
 <section class="sec" id="categorias"><div class="w"><div class="sh"><h2>Categorías</h2></div><div class="ct">${Object.keys(CATSLUG).map(c => { const n = new Set(P.filter(p => p.categoria === c).map(p => p.cod)).size; return `<a href="${R}${CATSLUG[c]}"><img src="${R}img/iconos/${c}.webp" alt="" aria-hidden="true" width="70" height="46" loading="lazy">${esc(CORTO[c])}<small data-cnt="${c}">${n ? n + ' producto' + (n === 1 ? '' : 's') : 'Pronto'}</small></a>` }).join('')}</div></div></section>
 <section class="sec" id="productos" style="padding-top:0"><div class="w"><div class="sh"><h2 id="gt">Productos destacados</h2></div>
 <p class="filt" id="filt" hidden></p>
 <div class="grid" id="grid">${orden.map(p => card(p, R)).join('')}</div><div id="pag"></div>
 <a class="btn gh more" id="vertodo" href="${R}pastillas-de-freno">Ver todas las pastillas (<span data-cnt-n="pastillas">${new Set(P.filter(p => p.categoria === 'pastillas').map(p => p.cod)).size}</span>)</a>
 ${asesor()}</div></section>
 <section class="how" id="como-comprar"><div class="w"><h2>Cómo comprar</h2><div><ol>
 <li>Busca tu repuesto por vehículo, código o marca y agrégalo al carro.</li>
 <li>Presiona "Confirmar pedido por WhatsApp". Se abre WhatsApp con tu pedido escrito.</li>
 <li>Revisamos que el repuesto le quede a tu auto (con tu patente, si nos la diste) y te enviamos por WhatsApp la cotización formal con despacho y el pago: transferencia o link de pago.</li>
 <li>Despachamos a todo Chile y te mandamos el número de seguimiento.</li></ol>
 <p class="note">No tenemos tienda física. Todas las ventas son online.</p>${ENVIO_LARGO}</div></div></section>`;
}

// Los 8 de la portada: primero los que marcas "Destacado" en el cotizador.
function destacados(P) { const ya = new Set(); return [...P].sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0)).filter(p => !ya.has(p.cod) && ya.add(p.cod)).slice(0, 8) }
const POR = 24;
function filtrosHtml(L) {
  const V = vehiculos(L); const cals = [...new Set(L.flatMap(p => p.calidades.map(c => c.marca)))].sort();
  const pos = [...new Set(L.map(p => p.posicion).filter(Boolean))].sort();
  return `<div class="flt" id="flt">
  <select id="lma" aria-label="Marca del auto"><option value="">Marca del auto</option>${Object.keys(V).sort().map(m => `<option>${esc(m)}</option>`).join('')}</select>
  <select id="lmo" aria-label="Modelo" disabled><option value="">Modelo</option></select>
  <select id="lci" aria-label="Cilindrada" disabled><option value="">Cilindrada</option></select>
  <select id="lan" aria-label="Año" disabled><option value="">Año</option></select>
  ${pos.length > 1 ? `<select id="lpo" aria-label="Posición"><option value="">Posición: todas</option>${pos.map(x => `<option>${esc(x)}</option>`).join('')}</select>` : ''}
  ${cals.length > 1 ? `<select id="lca" aria-label="Calidad"><option value="">Calidad: todas</option>${cals.map(x => `<option>${esc(x)}</option>`).join('')}</select>` : ''}
  <select id="lor" aria-label="Ordenar"><option value="">Ordenar: destacados</option><option value="menor">Menor precio</option><option value="mayor">Mayor precio</option></select></div>`;
}
// Página de una categoría: filtros y de a 24 con "Ver más".
function listado(c, P, R, porMarca) {
  const L = destacados(P.filter(p => p.categoria === c)).concat(P.filter(p => p.categoria === c).sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0)).slice(8));
  const t = CATS[c];
  return `<div class="w sec" style="padding-top:18px">${volver(R || './', 'Volver al inicio')}<nav class="crumb" aria-label="Ruta"><a href="${R}">Inicio</a> / ${esc(t)}</nav>
 <h1 class="cond lh">${esc(t)}</h1><p class="l">${esc(t)} para autos y camionetas, con precios IVA incluido y despacho a todo Chile. Filtra por tu auto o escríbenos tu patente por WhatsApp.</p>
 <div id="lst" data-cat="${c}">${L.length ? filtrosHtml(L) : ''}
 <p class="cnt" id="cnt">${L.length ? `Mostrando ${Math.min(POR, L.length)} de ${L.length}` : ''}</p>
 <div class="grid" id="grid">${L.length ? L.slice(0, POR).map(p => card(p, R)).join('') : '<p class="empty" style="grid-column:1/-1">Pronto tendremos productos en esta categoría. Escríbenos y te lo conseguimos.</p>'}</div>
 <div id="pag">${L.length > POR ? `<button class="btn gh more" type="button" id="vmas">Ver ${Math.min(POR, L.length - POR)} más</button>` : ''}</div></div>
 ${(porMarca || []).length ? `<h2 class="sub">${esc(t)} por marca de auto</h2><p class="mlinks">${porMarca.map(m => `<a href="${R}${m.url}">${esc(t.split(' ')[0])} ${esc(m.ma)}</a>`).join('')}</p>` : ''}
 ${asesor('Hola, busco ' + t.toLowerCase() + '. Mi patente es: ')}</div>`;
}
// Página "Pastillas de freno Kia": una categoría para una marca de auto (solo si hay 2 o más productos).
function marcasAuto(c, P) {
  const M = {};
  P.filter(p => p.categoria === c).forEach(p => (p.compat || []).forEach(([ma]) => { (M[ma] = M[ma] || new Set()).add(p) }));
  return Object.keys(M).filter(ma => M[ma].size >= 2).sort().map(ma => ({ ma, c, P: [...M[ma]], url: CATSLUG[c] + '-' + slug(ma) }));
}
function catMarcaPag(m, R) {
  const t = CATS[m.c], mods = {};
  m.P.forEach(p => p.compat.forEach(([ma, mo, d, h]) => { if (ma !== m.ma) return; const x = mods[mo] = mods[mo] || { ma, mo, d: 0, h: 0, abierto: false }; if (d && (!x.d || d < x.d)) x.d = d; if (h > x.h) x.h = h; if (!h) x.abierto = true }));
  const ms = Object.values(mods).sort((a, b) => a.mo.localeCompare(b.mo));
  return `<div class="w sec" style="padding-top:18px">${volver(R + CATSLUG[m.c], 'Volver a ' + CORTO[m.c].toLowerCase())}<nav class="crumb" aria-label="Ruta"><a href="${R}">Inicio</a> / <a href="${R}${CATSLUG[m.c]}">${esc(t)}</a> / ${esc(m.ma)}</nav>
 <h1 class="cond lh">${esc(t)} para ${esc(m.ma)}</h1>
 <p class="l">${esc(t)} para ${esc(m.ma)} ${esc(yLista(ms.map(x => x.mo)))}, con precio IVA incluido y despacho a todo Chile. Revisa los años y la posición en cada producto o mándanos tu patente por WhatsApp y te confirmamos cuál le queda a tu auto.</p>
 <p class="mlinks">${ms.map(x => `<a href="${R}autos/${slug(x.ma + ' ' + x.mo)}">${esc(x.ma)} ${esc(x.mo)} <small>${anios(x)}</small></a>`).join('')}</p>
 <p class="cnt">${m.P.length} productos</p>
 <div class="grid">${m.P.map(p => card(p, R)).join('')}</div>
 ${asesor(`Hola, busco ${t.toLowerCase()} para mi ${m.ma}. Mi patente es: `, '¿No encuentras el de tu ' + esc(m.ma) + '?')}</div>`;
}
// Página de un modelo de auto.
function autoPag(a, R) {
  const cs = [...new Set(a.P.map(p => p.categoria))].map(c => (CATS[c] || '').split(' ')[0].toLowerCase());
  const que = cs.length > 1 ? cs.slice(0, -1).join(', ') + ' y ' + cs[cs.length - 1] : cs[0] || 'repuestos';
  return `<div class="w sec" style="padding-top:18px">${volver(R || './', 'Volver al inicio')}<nav class="crumb" aria-label="Ruta"><a href="${R}">Inicio</a> / ${esc(a.ma)} ${esc(a.mo)}</nav>
 <h1 class="cond lh">Frenos para ${esc(a.ma)} ${esc(a.mo)}</h1>
 <p class="l">${que.charAt(0).toUpperCase() + que.slice(1)} de freno para ${esc(a.ma)} ${esc(a.mo)} ${anios(a)}. Revisa la posición y los años en cada producto, o mándanos tu patente por WhatsApp y te confirmamos cuál le queda a tu auto.</p>
 <p class="cnt">${a.P.length} producto${a.P.length === 1 ? '' : 's'}</p>
 <div class="grid">${a.P.map(p => card(p, R)).join('')}</div>
 ${asesor(`Hola, busco repuestos de freno para ${a.ma} ${a.mo}. Mi patente es: `, '¿Es tu auto? Confírmalo con tu patente')}</div>`;
}

function arte() {
  return `<svg viewBox="0 0 420 360" role="img" aria-label="Disco de freno perforado con caliper rojo">
 <ellipse cx="200" cy="336" rx="170" ry="14" fill="#000" opacity=".6"/>
 <g transform="translate(40 20)"><use href="#disc" width="320" height="320"/></g>
 <g transform="translate(262 52) rotate(18)"><path d="M0 18 Q0 0 20 0 H74 Q96 0 100 22 L118 160 Q122 196 92 200 H34 Q4 200 2 170 Z" fill="url(#gr)"/>
  <path d="M10 26 Q12 10 26 10 H70 Q86 10 88 26 L104 156 Q106 186 84 188 H40 Q16 188 14 164 Z" fill="none" stroke="#ff4a63" stroke-opacity=".35" stroke-width="2"/>
  <text x="58" y="100" transform="rotate(84 58 100)" text-anchor="middle" font-family="Barlow Condensed" font-weight="800" font-size="30" fill="#f3e6c8" letter-spacing="1">RINGSHEIM</text>
  <circle cx="24" cy="22" r="7" fill="#2a2c30"/><circle cx="96" cy="178" r="7" fill="#2a2c30"/></g></svg>`;
}

G.RS = { ENVIO_CORTO, envioLinea, DESC_LIQ, conDesc, limpiaCompat, modeloBase, motorDe, ordenCi, esPar, tituloGoogle, descGoogle, sinPar, bonita, yLista, marcasAuto, catMarcaPag, CORTO, vehTxt, CATSLUG, autos, anios, destacados, POR, listado, autoPag, clave, busca, CONT, foto, fotoPor, asesor, WA, ANIO, CATS, esc, clp, norm, slug, pic, waIco, waUrl, prepara, vehiculos, calza, card, ficha, inicio, filtrosHtml };
})(typeof window !== 'undefined' ? window : globalThis);
