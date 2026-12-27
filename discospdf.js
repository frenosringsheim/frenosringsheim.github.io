'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Leer catálogo PDF de discos y tambores (archivo agregado)
// - Se usa desde "Leer catálogo PDF": si el PDF trae la tabla de discos (CODIGO · Aplicación · Año Desde · Diametro…), se lee aquí.
// - El catálogo pone autos, años y medidas; el carro del proveedor pone SKU, marca y precio. Se unen por el código de catálogo (D823).
// - Los códigos se comparan con su letra: D823 nunca es P0823.
// - Tambores: se toman las columnas de medidas que traiga su tabla, con el nombre que les pone el catálogo.
// =====================================================================
const claveDisco = c => String(c || '').toUpperCase().replace(/[\s*-]/g, '').replace(/^([A-Z]+)0+(?=\d)/, '$1');
const COD_DISCO = /^\*?[A-Z]{1,2}\d{3,4}[A-Z]?$/;
const TIT_DISCO = /^(DISCOS|TAMBORES)(?:\b|DE)/;
// Cada catálogo escribe sus encabezados a su manera ("CODIGO"/"CÓDIGO", "Sólido/…"/"Sól/Vent"). Aquí quedan todos con un solo nombre.
const sinTilde = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const ENCAB = [[/^cod(igo)?s?\.?$/, 'CODIGO'], [/^aplicacion(es)?$/, 'Aplicación'], [/^ano desde$/, 'Año Desde'], [/^ano hasta$/, 'Año Hasta'], [/^diametro$/, 'Diametro'], [/^eje$/, 'Eje'], [/^altura$/, 'Altura'], [/^espesor$/, 'Espesor'], [/^espesor minimo$/, 'Espesor Mínimo'],
  [/^minimo$/, 'Mínimo'], [/^maximo$/, 'Máximo'], [/^n[º°o.]* ?(de )?pernos$/, 'Nº Pernos'], [/^notas?$/, 'Notas'], [/^sol(ido)?\.? ?\/ ?vent(ilado)?\.?$/, 'Sólido/Ventilado']];
const nomEncab = t => { const n = sinTilde(t), e = ENCAB.find(([r]) => r.test(n)); return e ? e[1] : t.trim() };
const igualaEncab = items => items.map(i => i.r ? Object.assign({}, i, { s: nomEncab(i.s) }) : i);
const esCatalogoDiscos = pags0 => esTablaDiscos(pags0.map(igualaEncab));
const esTablaDiscos = pags => pags.some(p => p.some(t => t.r && t.s.trim() === 'CODIGO') && (p.some(t => t.r && /^Di[aá]metro/i.test(t.s.trim())) || p.some(t => !t.r && TIT_DISCO.test(t.s.trim()))));
// Columnas del catálogo que no son medidas.
const NO_MEDIDA = /^(CODIGO|Aplicaci|A[nñ]o |Notas|Pastilla|Disco|Patin|Pat[ií]n|Zapata|Tambor|S[oó]lido|Marca|$)/i;

// Hay catálogos que traen el texto letra por letra ("D","0","0","3") y textos repetidos encima. Aquí se juntan en palabras.
// Los que ya vienen con el texto entero (Audi) quedan tal cual.
function uneLetras(items) {
  const v = items.filter(i => i.s.trim()); if (v.filter(i => i.s.trim().length === 1).length < v.length * .4) return items;
  const u = v.filter((i, k) => !v.slice(0, k).some(j => j.s === i.s && j.r === i.r && Math.abs(j.x - i.x) < .6 && Math.abs(j.y - i.y) < .6)
    // letras sueltas encima de la misma palabra entera ("2","0","1","6" sobre "2016")
    && !v.some(j => j !== i && j.s.length > i.s.length && j.r === i.r && j.s.includes(i.s) && (i.r ? Math.abs(j.x - i.x) < 1 && i.y > j.y - 1 && i.y < j.y + j.w : Math.abs(j.y - i.y) < 1 && i.x > j.x - 1 && i.x < j.x + j.w))), out = [];
  // a = avance del texto, b = línea. Los encabezados girados avanzan hacia arriba.
  [0, 1].forEach(giro => { const a = i => giro ? i.y : i.x, b = i => giro ? i.x : i.y, lin = [];
    u.filter(i => (i.r ? 1 : 0) === giro).sort((i, j) => b(i) - b(j)).forEach(i => { const l = lin[lin.length - 1]; if (l && Math.abs(b(l[0]) - b(i)) < 1) l.push(i); else lin.push([i]) });
    lin.forEach(l => { let c = null, fin = 0; l.sort((i, j) => a(i) - a(j)).forEach(i => { const h = i.h || 7, hueco = a(i) - fin;
      if (c && hueco < h * .4 && Math.abs((c.h || 7) - h) < .6) c.s += (hueco > h * .13 && !/\s$/.test(c.s) ? ' ' : '') + i.s; else out.push(c = Object.assign({}, i));
      fin = a(i) + (i.w || h * .5) }) }) });
  return out;
}
// items por página [{s,x,y,h,w,r}] (r = texto girado) -> [{cod, pag, tipo, pos, med:{diam,eje,alto,esp,min,pernos}, sol:{x,y}, notas:[], apps:[{modelo,desde,hasta,past:{del,tras}}]}]
function leerBloquesDiscos(paginas) {
  const out = [];
  paginas.forEach((items, ip) => {
    items = igualaEncab(items).filter(i => i.s.trim()).map(i => Object.assign({}, i, { s: i.s.trim() }));
    const titulos = items.filter(i => !i.r && TIT_DISCO.test(i.s)).sort((a, b) => b.y - a.y);
    items.filter(i => i.r && i.s === 'CODIGO').sort((a, b) => b.y - a.y).forEach(H => {
      const tit = titulos.filter(t => t.y > H.y).pop(), prox = titulos.find(t => t.y < H.y);
      const piso = prox ? prox.y + 15 : 40;
      // Encabezados girados: los de dos líneas ("Espesor" + "Mínimo") van juntos. El dato está a la izquierda de su encabezado.
      const cols = [];
      items.filter(i => i.r && Math.abs(i.y - H.y) < 45).sort((a, b) => a.x - b.x).forEach(i => { const u = cols[cols.length - 1]; if (u && i.x - u.x < 10) { u.n += ' ' + i.s; u.x = i.x } else cols.push({ n: i.s, x: i.x, x0: i.x }) });
      const colDe = x => (cols.find(c => c.x >= x) || { n: '' }).n;
      const cel = items.filter(i => !i.r && i.y < H.y - 5 && i.y > piso).map(i => Object.assign({}, i, { c: colDe(i.x) }));
      const filas = [];
      cel.filter(i => /^A[nñ]o /.test(i.c)).sort((a, b) => b.y - a.y).forEach(i => { if (!filas.some(f => Math.abs(f.y - i.y) < 3)) filas.push({ y: i.y, v: {} }) });
      if (!filas.length) return;
      cel.filter(i => i.c !== 'CODIGO').forEach(i => { const f = filas.reduce((a, b) => Math.abs(b.y - i.y) < Math.abs(a.y - i.y) ? b : a); if (Math.abs(f.y - i.y) < 16) (f.v[i.c] = f.v[i.c] || []).push(i) });
      const val = (f, c) => (f.v[c] || []).sort((a, b) => b.y - a.y || a.x - b.x).map(i => i.s);
      // Una medida de diámetro abre cada código. El número del código va centrado en su bloque.
      const bloques = [], mide = cols.map(c => c.n).filter(n => !NO_MEDIDA.test(n) && !/Fr\.? Mano|Maza/i.test(n)), abre = mide.find(n => /^(Di[aá]metro|[⌀Øø])/i.test(n)) || mide[0];
      filas.forEach(f => { if (val(f, abre).length || !bloques.length) bloques.push([]); bloques[bloques.length - 1].push(f) });
      const cods = cel.filter(i => i.c === 'CODIGO' && COD_DISCO.test(i.s));
      const mano = (cols.find(c => /Fr\.? Mano/i.test(c.n)) || {}).n, patin = (cols.find(c => /^Pat[ií]n/i.test(c.n)) || {}).n, maza = (cols.find(c => /Maza/i.test(c.n)) || {}).n;
      const sol = cols.find(c => /^S[oó]lido/.test(c.n));
      bloques.forEach(fs => {
        const code = cods.filter(c => c.y < fs[0].y + 9 && c.y > fs[fs.length - 1].y - 9), f0 = fs[0], n = c => (val(f0, c)[0] || '').replace('.', ',');
        out.push({
          cod: code.length === 1 ? claveDisco(code[0].s) : '?', txt: code.length === 1 ? code[0].s : '', pag: ip + 1, tipo: (tit ? /^TAMBOR/.test(tit.s) : code.length === 1 && /^\*?T/.test(code[0].s)) ? 'tambores' : 'discos', pos: tit && !/DELANTER/.test(tit.s) && /TRASER|^TAMBOR/.test(tit.s) ? 'Trasera' : 'Delantera',
          med: { diam: n('Diametro') || n('Diámetro'), eje: n('Eje'), alto: n('Altura'), esp: n('Espesor'), min: n('Espesor Mínimo'), pernos: n('Nº Pernos'), mano: mano ? n(mano) : '' },
          todas: mide.map(c => [nomMed(c), n(c)]).filter(x => x[1] && !/\s|,\d{3}/.test(x[1])).concat(maza && /^(SIN|CON)\b/i.test(n(maza)) ? [['maza', /^SIN/i.test(n(maza)) ? 'sin maza' : 'con maza']] : []), // dos números juntos: columnas pegadas, no se guarda
          sol: sol && { x: sol.x0 - 5.5, y: f0.y + 2.8 }, notas: [...new Set(fs.map(f => uneLineas(f.v['Notas'])).filter(Boolean))],
          apps: fs.map(f => { const a = y => (/\d{4}/.exec(val(f, y).join(' ')) || [''])[0]; const P = c => val(f, c).join(' ').match(/P\d{3,4}/g) || [];
            return { modelo: uneLineas(f.v['Aplicación']), desde: +a('Año Desde') || '', hasta: +a('Año Hasta') || '', past: { del: P('Pastilla Delantera'), tras: P('Pastilla Trasera'), pat: patin ? val(f, patin).join(' ').match(/S\d{3,4}/g) || [] : [] } } }).filter(a => a.modelo)
        });
      });
    });
  });
  return out;
}
// "Diametro Interior" -> "diámetro interior", "Nº Pernos" -> "pernos", "⌀ Tambor" -> "diámetro tambor".
const nomMed = c => c.replace(/[⌀Øø]/g, 'Diámetro').replace(/^N[º°o.]*\s*(de\s+)?/i, '').toLowerCase().replace(/diametro/g, 'diámetro').replace(/minimo/g, 'mínimo').replace(/maximo/g, 'máximo').replace(/\s+/g, ' ').trim()
  .replace(/^ancho$|^(ancho )?(de )?(la )?pista( de frenado)?$/, 'pista de frenado'); // así la llama Charlie en la ficha del tambor
const mmDe = (n, v) => /^(pernos|agujeros|orificios|hoyos)/.test(n) || !/^[\d,]+(X[\d,]+)?$/i.test(v) ? '' : ' mm';
// Junta las líneas de una celda: "QUAT-" + "TRO" = "QUATTRO", "1.8-" + "1.8T" = "1.8-1.8T".
function uneLineas(its) {
  const L = []; (its || []).slice().sort((a, b) => b.y - a.y || a.x - b.x).forEach(i => { const u = L[L.length - 1]; if (u && Math.abs(u.y - i.y) < 3) u.s += (/^[-.,]/.test(i.s) ? '' : ' ') + i.s; else L.push({ y: i.y, s: i.s }) });
  return L.reduce((t, l) => !t ? l.s : /[A-Za-z]-$/.test(t) && /^[A-Za-z]/.test(l.s) ? t.slice(0, -1) + l.s : /-$/.test(t) ? t + l.s : t + ' ' + l.s, '').replace(/\s+/g, ' ').trim();
}
// "A6 (4G2. C7. 4GC)1.8 TFSI" -> [["A6 C7 1.8 TFSI", "Chasis 4G2, 4GC"]]. "A6 AVANT 2.5 - 2.8" son dos motores: dos autos.
function autosCatalogo(texto, marca) {
  let s = ' ' + texto + ' ', gen = [], cha = [];
  if (!s.includes('(')) s = s.replace(/\s(\S+)\)/, ' ($1)');            // le falta abrir el paréntesis
  s = s.replace(/\bCDRI\b/g, 'CRDI').replace(/\s\d\d…\s*$/, ' ').replace(/(\d[.,]\d)([A-Z]{2,4})(quattro)?/i, '$1 $2 $3 ').replace(/^\s*D\.\s*FR\.?/i, ' ').replace(new RegExp('^\\s*' + String(marca || '-').replace(/\W/g, '.') + '\\s', 'i'), ' ')
    .replace(/\((.*?)\)/g, (_, x) => { x.split(/[.,\/\s-]+/).filter(Boolean).forEach(k => (/^[A-Z]\d$/.test(k) ? gen : cha).push(k)); return ' ' })
    .replace(/\s\.(\d)0(?=\s)/, ' $1.0')                                // "S6 .20" es 2.0 mal escrito
    .replace(/\s\d\d\/\d\d\s*$/, ' ')                                   // "03/12" repite los años
    .replace(/\s(\d)-(\d)-(\d)-(\d)(?=\s)/, ' $1.$2-$3.$4');            // "1-8-2-0" es 1.8-2.0
  const M = /\d[.,]\d(?!\d)/g, pos = []; let m; while ((m = M.exec(s))) pos.push(m.index);
  const limpia = t => t.replace(/^[\s\/-]+|[\s\/-]+$/g, '').replace(/\s+/g, ' ');
  const base = limpia(pos.length ? s.slice(0, pos[0]) : s), g = gen.filter(x => !new RegExp('\\b' + x + '\\b').test(base)).join(' ');
  const w = base.split(' '), nom = [w[0], g, ...w.slice(1)].filter(Boolean).join(' ');
  const mot = pos.length ? pos.map((p, i) => limpia(s.slice(p, pos[i + 1] || s.length)).replace(',', '.')) : [''];
  // "1.5 GLI 1.5" es el mismo motor dicho dos veces: queda el que trae la versión.
  const uni = mot.filter((x, i) => !(/^\d\.\d$/.test(x) && mot.slice(0, i).some(y => y.startsWith(x))));
  return uni.map(x => [bonitoAuto(nom + ' ' + x), cha.length ? 'Chasis ' + cha.join(', ') : '']);
}
const bonitoAuto = s => s.trim().split(/\s+/).map(w => /\d/.test(w) || /^(III|IV|VI|VII|VIII)$/i.test(w) || /^[^AEIOU\d]{3}$/i.test(w) || /^(GLI|XDI|CRDI|TFSI|FSI|TSI|TDI|GLE|GTE|GT|TT|RS|GTI|SQ\d)$/i.test(w) || w.length <= 2 ? w.toUpperCase().replace(/^(\d\.\d)([IT])$/, (_, a, b) => a + (b === 'I' ? 'i' : 'T')) : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
// Notas del catálogo, como las explicó Charlie: C/MAZA = con maza, C/ROD = maza con rodamiento, S/ABS-ROD = sin rodamiento ni ABS.
// Si la nota no habla de la maza, dos números en "Eje" ("62X55") también indican maza: queda marcado en "por" para que se revise.
function mazaDe(b) {
  const t = b.notas.join(' ').toUpperCase().replace(/\s+/g, ''), col = (b.todas.find(x => x[0] === 'maza') || [])[1];
  const hay = (k, q) => new RegExp(k + '\\/(?:[A-Z]+[+.,-])*' + q).test(t), sc = q => hay('C', q) ? 'con' : hay('S', q) ? 'sin' : '';
  const nota = hay('C', '(?:MAZA|ROD)'), eje = /\dX\d/i.test(b.med.eje.replace(/\s/g, ''));
  const maza = col || (nota ? 'con maza' : hay('S', 'MAZA') ? 'sin maza' : eje ? 'con maza' : ''), rod = sc('ROD'), abs = sc('ABS');
  return { maza, por: !maza ? '' : col ? 'columna' : nota || !eje ? 'nota' : 'eje', rod: rod && rod + ' rodamiento', abs: abs && abs + ' ABS' };
}
// Medidas cortas (máx. 60 letras en la planilla) y detalle para la ficha de la tienda.
const medDisco = m => m.diam ? [`Ø ${m.diam}${m.esp ? ' x ' + m.esp : ''} mm`, m.alto && `alto ${m.alto} mm`, m.pernos && `${m.pernos} pernos`].filter(Boolean).join(' · ') : '';
const medTambor = t => { const q = r => (t.find(x => r.test(x[0]) && mmDe(...x)) || [])[1], d = q(/^diámetro/), a = t.find(x => /^(pista|ancho)/.test(x[0])) || t.find(x => /^(altura|alto)/.test(x[0])), p = (t.find(x => x[0] === 'pernos') || [])[1];
  return d ? [`Ø ${d} mm`, a && `${a[0]} ${a[1]} mm`, p && `${p} pernos`].filter(Boolean).join(' · ').slice(0, 60) : '' };
// En una sola frase: la planilla junta los saltos de línea. La tienda la separa en filas (medDisco en tienda/fuente/plantillas.js): si cambia aquí, cambia allá.
const detTambor = (t, z = {}) => t.length ? `Tambor: ${t.flatMap(x => x[0] === 'maza' ? [...[z.rod, z.abs].filter(Boolean).map(v => ['maza', v]), x] : [x]).map(([n, v]) => n === 'maza' ? v : n === 'pernos' ? `${v} pernos` : `${n} ${v}${mmDe(n, v)}`).join(', ')}. Antes de confirmar revisamos con tu patente que le quede a tu auto.` : '';
const detDisco = (m, sv, z = {}) => { if (!m.diam) return ''; const L = [`diámetro ${m.diam} mm`, m.eje && `eje ${m.eje} mm`, z.maza, z.rod, z.abs, m.alto && `altura ${m.alto} mm`, m.esp && `espesor ${m.esp} mm`, m.min && `espesor mínimo ${m.min} mm`, m.pernos && `${m.pernos} pernos`, m.mano && `tambor de freno de mano ${m.mano} mm`].filter(Boolean);
  return `Disco${sv ? ' ' + sv.toLowerCase() : ''}: ${L.join(', ')}. Antes de confirmar revisamos con tu patente que le quede a tu auto.` };
// Sólido o ventilado viene como dibujo: cuadrado lleno u ondas. Se mide cuánta tinta hay en esa celda.
async function tipoDisco(doc, b, cache) {
  if (!b.sol) return '';
  const E = 3; let cx = cache[b.pag];
  if (!cx) { const pg = await doc.getPage(b.pag), vp = pg.getViewport({ scale: E }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; cx = cache[b.pag] = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: cx, viewport: vp }).promise; cx._vp = vp }
  const [x, y] = cx._vp.convertToViewportPoint(b.sol.x, b.sol.y), L = 7 * E, d = cx.getImageData(Math.round(x - L), Math.round(y - L), 2 * L, 2 * L).data;
  // Caja que ocupa el dibujo, y qué parte de ella está pintada.
  let n = 0, x0 = 99, x1 = -1, y0 = 99, y1 = -1; for (let i = 0; i < d.length; i += 4) if (d[i] < 150) { const k = i / 4, a = k % (2 * L), c = (k - a) / (2 * L); n++; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, c); y1 = Math.max(y1, c) }
  const f = n / Math.max(1, (x1 - x0 + 1) * (y1 - y0 + 1)); b.tinta = [n, +f.toFixed(2)];
  return n < 40 ? '' : f > .85 ? 'Sólido' : f < .75 ? 'Ventilado' : '';
}
const mayus = v => v.charAt(0).toUpperCase() + v.slice(1);
// Une el catálogo con los discos y tambores del inventario.
async function armaDiscos(bloques, doc) {
  const porCod = {}; bloques.filter(b => b.cod !== '?').forEach(b => (porCod[b.cod] = porCod[b.cod] || []).push(b));
  const mios = INVU().filter(c => c.cod !== 'SIN CÓDIGO' && (/^(discos|tambores)$/.test(tipoInv(c)) || (!c.tipo && /^[DT]\d/i.test(c.cod)))), tengo = new Set(INVU().map(c => claveDisco(c.cod)));
  const res = [], sin = [], cache = {};
  for (const c of mios) {
    const bs = porCod[claveDisco(c.cod)]; if (!bs) { sin.push(c.cod); continue }
    const b0 = bs.find(b => b.pos === posInv(c)) || bs[0], sv = b0.tipo === 'tambores' ? '' : await tipoDisco(doc, b0, cache), vistos = new Set(), compat = [];
    const past = { del: new Set(), tras: new Set(), pat: new Set() }, tam = b0.tipo === 'tambores', z = mazaDe(b0);
    bs.forEach(b => b.apps.forEach(a => { a.past.del.forEach(x => past.del.add(x)); a.past.tras.forEach(x => past.tras.add(x)); a.past.pat.forEach(x => past.pat.add(x));
      autosCatalogo(a.modelo, CPDF.marca).forEach(([mod, nota]) => { const k = mod + '|' + a.desde + '|' + a.hasta; if (vistos.has(k)) return; vistos.add(k); compat.push([mod, a.desde, a.hasta, nota]) }) }));
    // Autos de esta marca que ya tenías (del carro) y que el catálogo no trae: se mantienen. Se comparan por modelo y motor.
    const mm = t => [norm(t).split(/[\s(]/)[0], (/\d\.\d/.exec(t) || [''])[0]], enPdf = compat.map(a => mm(a[0]));
    const quedan = c.comp.filter(x => norm(marcaBien(x[0])) === norm(marcaBien(CPDF.marca))).filter(x => { const [m, e] = mm(x[1]); return !enPdf.some(([m2, e2]) => m === m2 && (!e || !e2 || e === e2)) }).map(x => [marcaBien(x[0]), ...x.slice(1, 5)]);
    // La descripción solo se escribe si está vacía o si la escribió este mismo lector.
    const desc = !c.desc || /^(Disco[a-zó ]*: diámetro |Tambor: )/.test(c.desc) ? (tam ? detTambor(b0.todas, z) : detDisco(b0.med, sv, z)) || c.desc : c.desc;
    const lst = (n, S) => S.size ? `${n}: ${[...S].map(x => x + (tengo.has(claveDisco(x)) ? '' : ' (no la tienes)')).join(', ')}` : '';
    res.push({ b0, cod: c.cod, cat: b0.txt, pags: [...new Set(bs.map(b => b.pag))], c, tipo: b0.tipo, pos: b0.pos, medidas: tam ? medTambor(b0.todas) : medDisco(b0.med), desc, img: '', conDib: false, compat, quedan, antes: c.comp.length, ok: true,
      filas: (tam ? b0.todas.map(([n, v]) => n === 'maza' ? ['Con maza / Sin maza', v.charAt(0).toUpperCase() + v.slice(1)] : [n === 'pernos' ? 'N° de pernos' : n.charAt(0).toUpperCase() + n.slice(1), v + mmDe(n, v)]) : [['Diámetro', b0.med.diam, ' mm'], ['Eje', b0.med.eje, ' mm'], ['Altura', b0.med.alto, ' mm'], ['Espesor', b0.med.esp, ' mm'], ['Espesor mínimo', b0.med.min, ' mm'], ['N° de pernos', b0.med.pernos, ''], ['Sólido / Ventilado', sv, ''], ...(z.maza ? [['Con maza / Sin maza', mayus(z.maza), '']] : []), ...(b0.med.mano ? [['Tambor freno de mano', b0.med.mano, ' mm']] : [])].map(([n, v, u]) => [n, v ? v + u : '—'])).concat([['Rodamiento', z.rod], ['ABS', z.abs]].filter(x => x[1]).map(([n, v]) => [n, mayus(v)])),
      det: [b0.notas.length && 'Nota: ' + b0.notas.join(', '), z.por === 'eje' && 'Con maza por los dos números del Eje: revísalo'].filter(Boolean).join(' · '),
      past: [lst('Pastillas delanteras que calzan', past.del), lst('Pastillas traseras', past.tras), lst('Patines', past.pat)].filter(Boolean).join(' · '),
      comp0: c.comp.filter(x => norm(marcaBien(x[0])) === norm(marcaBien(CPDF.marca))).map(x => x[1] + (x[2] ? ' ' + x[2] + (x[3] ? '-' + x[3] : '+') : x[3] ? ' hasta ' + x[3] : '')) });
  }
  const usados = new Set(res.map(r => r.b0.cod));
  CPDF.res = res; CPDF.sin = sin; CPDF.fuera = Object.keys(porCod).filter(k => !usados.has(k)).length; CPDF.ilegibles = bloques.filter(b => b.cod === '?').length;
}
