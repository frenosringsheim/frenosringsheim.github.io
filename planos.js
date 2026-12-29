'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Dibujo y medidas de cada pieza (archivo agregado)
// Copia de tienda/fuente/plantillas.js (planoMedidas, medHtml, medDisco y planoFicha), para que el Catálogo del cotizador
// muestre lo mismo que la ficha de la tienda. Si cambia allá, cambia aquí.
// =====================================================================
(function (g) {
// Medidas -> perfiles de revolución (mm). y = eje de giro; y=0 boca / cara de la pista; crece hacia la cara de afuera.
function modelo(m) {
  const pz = []; let info;
  const add = (pts, mat, o = {}) => pz.push({ pts, mat, ...o });
  if (m.tipo === 'disco') {
    // Disco con maza: el catálogo trae dos números en Eje ("62X55"). Cubo al centro, plato y campana alrededor.
    const dj = String(m.eje).split(/x/i).map(num).sort((a, b) => a - b);
    if (dj.length > 1 || m.maza) {
      const R = num(m.diametro) / 2, A = num(m.altura), E = num(m.espesor), c = 7, b = 1.2, r1 = dj[0] / 2, r2 = dj[dj.length - 1] / 2, rm = r2 + 9, pr = rm + 13, rh = pr + 15, yf = Math.min(A - 8, E + .45 * A), g = m.ventilado ? E * .31 : 0, yi = m.ventilado ? E - g : 0;
      add([[rh - c, yi], [R - b, yi], [R, yi + b], [R, E - b], [R - b, E], [rh + 5, E], [rh + 2, E + 1], [rh, E + 3], [rh, yf - 4], [rh - 1.2, yf - 1.2], [rh - 4, yf], [pr + 9, yf], [pr + 9, yf - c], [rh - c - 2, yf - c], [rh - c, yf - c - 2]], 'mix', { rf: rh + 6 });
      add([[rm - 1, yf - c], [pr + 9.1, yf - c], [pr + 9.1, yf], [rm - 1, yf]], 'pint', { cara: 1, pr, rb: 5.6 });
      if (m.ventilado) add([[rh + 4, 0], [R, 0], [R, g], [rh + 4, g]], 'pista');
      const y0 = 5, L = A - y0, rs = r1 - 5;
      add([[r2, y0 + 1.5], [r2 + 1.5, y0], [rm - 2, y0], [rm, y0 + 2], [rm, A - 2], [rm - 2, A], [r1 + 1.5, A], [r1, A - 1.5], [r1, A - L * .27], [rs, A - L * .27], [rs, y0 + L * .3], [r2, y0 + L * .3]], 'maq');
      return { pz, R, A, pr, rb: 5.6, rh, r1, r2, rm, yf, dos: dj.length > 1, rod: [[r2, y0 + 1, y0 + L * .3], [r1, A - L * .27, A - 1]] };
    }
    const R = num(m.diametro) / 2, re = num(m.eje) / 2, A = num(m.altura), E = num(m.espesor), c = 7, pr = re + 24, rh = pr + 21, b = 1.2;
    const g = m.ventilado ? E * .31 : 0;
    // anillo interior unido a la campana
    const yo = E, yi = m.ventilado ? E - g : 0;
    add([[rh - c, yi], [R - b, yi], [R, yi + b], [R, yo - b], [R - b, yo], [rh + 5, yo], [rh + 2, yo + 1], [rh, yo + 3], [rh, A - 4], [rh - 1.2, A - 1.2], [rh - 4, A], [rh - 9, A], [rh - 9, A - c], [rh - c - 2, A - c], [rh - c, A - c - 2]], 'mix', { rf: rh + 6 });
    add([[re, A - c], [rh - 8.9, A - c], [rh - 8.9, A], [re + 1, A], [re, A - 1]], 'pint', { cara: 1, pr, rb: 6.6 });
    if (m.ventilado) { add([[rh + 4, 0], [R - b, 0], [R, b], [R, g - b], [R - b, g], [rh + 4, g]], 'pista'); info = { vanos: [rh + 8, R - 2, g, E - g] } }
    return { pz, R, A, info, pr, rh, rb: 6.6 };
  }
  const D = num(m.diametro), ri = D / 2, R = ri + 13, A = num(m.altura), P = num(m.pista), ej = String(m.eje).split(/x/i).map(num).sort((a, b) => a - b), r1 = ej[0] / 2, r2 = ej[ej.length - 1] / 2, dos = !!m.maza && ej.length > 1, mz = !!m.maza;
  const rm = r2 + 9, pr = mz ? rm + 13 : r1 + 24, c = mz ? 7 : Math.min(7, Math.max(3, A - P - 2)), yf = mz ? Math.min(P + 13, A - 6) : A, ra = mz ? rm - 1 : r1, rc = pr + 11;
  add([[rc, yf - c], [ri - 7, yf - c], [ri - 4, yf - c - 1.5], [ri - 4, P + .4], [ri, P], [ri, 1.5], [ri + 1.5, 0], [R - 1.5, 0], [R, 1.5], [R, 10], [R - 1, 11.5], [R - 5, 12], [R - 5, yf - 9], [R - 7, yf - 4], [R - 13, yf], [rc, yf]], 'pint', { rp: ri, yp: P });
  add([[ra, yf - c], [rc + .1, yf - c], [rc + .1, yf], [ra, yf]], 'pint', { cara: 1, pr, rb: 6.6 });
  if (mz) {
    const y0 = 5, L = A - y0, rs = r1 - 5, a = dos ? .3 : .62, p = [[r2, y0 + 1.5], [r2 + 1.5, y0], [rm - 2, y0], [rm, y0 + 2], [rm, A - 2], [rm - 2, A]];
    if (dos) p.push([r1 + 1.5, A], [r1, A - 1.5], [r1, A - L * .27], [rs, A - L * .27]); else p.push([rs + 1, A], [rs, A - 1]);
    p.push([rs, y0 + L * a], [r2, y0 + L * a]); add(p, 'maq');
  }
  return { pz, R, A, pr, rb: 6.6, ri, P, r1, r2, rm, dos, yf, rod: !mz ? [] : dos ? [[r2, 6, 5 + (A - 5) * .3], [r1, A - (A - 5) * .27, A - 1]] : [[r2, 6, 5 + (A - 5) * .62]] };
}

  const RO = '#d8202a', TX = '#1b1d21', GR = '#5b5f66', n = x => +x.toFixed(2), num = v => parseFloat(String(v).replace(',', '.'));
  const lin = (x1, y1, x2, y2, a) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" ${a}/>`;
  const cir = (x, y, r, a) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${a}/>`;
  const FN = `font-family="Barlow,Arial,sans-serif" font-weight="600"`, FV = `font-family="'Barlow Condensed',Arial,sans-serif" font-weight="800"`;
  const f = `stroke="${RO}" stroke-width="1.6"`, e = `stroke="${RO}" stroke-width="1" opacity=".55"`;
  const tri = (x, y, dx, dy) => `<path d="M${n(x)} ${n(y)}L${n(x - dx * 13 - dy * 3.8)} ${n(y - dy * 13 - dx * 3.8)}L${n(x - dx * 13 + dy * 3.8)} ${n(y - dy * 13 + dx * 3.8)}Z" fill="${RO}"/>`;
  const cH = (a, b, y) => b - a > 40 ? lin(a + 9, y, b - 9, y, f) + tri(a, y, -1, 0) + tri(b, y, 1, 0) : lin(a - 28, y, a - 9, y, f) + lin(b + 9, y, b + 28, y, f) + lin(a, y, b, y, f) + tri(a, y, 1, 0) + tri(b, y, -1, 0);
  const cV = (x, a, b) => b - a > 40 ? lin(x, a + 9, x, b - 9, f) + tri(x, a, 0, -1) + tri(x, b, 0, 1) : lin(x, a - 28, x, a - 9, f) + lin(x, b + 9, x, b + 28, f) + lin(x, a, x, b, f) + tri(x, a, 0, 1) + tri(x, b, 0, -1);
  const bola = (x, y, l) => cir(x, y, 14.5, `fill="${RO}"`) + `<text x="${n(x)}" y="${n(y + 7.6)}" text-anchor="middle" font-size="22" fill="#fff" ${FV}>${l}</text>`;
  // Ancho de los números en Barlow Condensed 800 (medido), para no depender del navegador
  const AN = { ',': .223, 'Ø': .516, ' ': .2, 1: .294, 4: .506, 7: .423 }, ancho = (s, z) => [...String(s)].reduce((t, c) => t + (AN[c] || .451) * z, 0);
  // Letra en círculo + texto, centrado o hacia un lado
  function rot(x, y, l, s, o = {}) { const z = o.v ? 31 : 24, w = 37 + ancho(s, z, o.v), x0 = o.a === 'i' ? x : o.a === 'f' ? x - w : x - w / 2; return (o.fondo ? `<rect x="${n(x0 - 8)}" y="${n(y - 17)}" width="${n(w + 16)}" height="34" fill="#fff"/>` : '') + bola(x0 + 14.5, y, l) + `<text x="${n(x0 + 37)}" y="${n(y + (o.v ? 10.5 : 8.3))}" font-size="${z}" fill="${TX}" ${o.v ? FV : FN}>${s}</text>` }
  const nom = (x, y, s, a = 'middle') => `<text x="${n(x)}" y="${n(y)}" text-anchor="${a}" font-size="22" fill="${GR}" ${FN}>${s}</text>`;
  const svg = (W, H, s) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Math.round(H)}">${s}</svg>`;
  const ejes = m => String(m.eje).split(/x/i).sort((a, b) => num(a) - num(b));

  function B(m, logo, id = '') {
    const md = modelo(m), R = 138, CX = 168, CY = 300, k = R / md.R, L = `stroke="${TX}"`, disco = m.tipo === 'disco', ej = ejes(m), K = +m.pernos, Al = md.A * k;
    // Con maza larga (T040) las dos medidas del eje no caben: el corte se corre a la derecha y el plano se ensancha.
    const lad = md.dos ? Math.max(...ej.map(t => 37 + ancho('Ø ' + t, 31))) + 36 : 0, xc = Math.max(505, lad && Al > 150 ? CX + R + 16 + lad + Al / 2 : 0), W = Math.max(710, xc > 505 ? Math.ceil(xc + Al / 2 + lad + 14) : 0);
    const gr = `fill="none" ${L} stroke-width="2.4" stroke-linejoin="round"`, d = `fill="none" ${L} stroke-width="1"`, ce = `stroke="#7a7e86" stroke-width="1" stroke-dasharray="16 4 3 4"`;
    let s = `<defs><pattern id="ra${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fff"/><line x1="0" y1="0" x2="0" y2="6" ${L} stroke-width="1"/></pattern><pattern id="cu${id}" width="17" height="17" patternUnits="userSpaceOnUse"><path d="M17 0H0V17" fill="none" stroke="#eceef1" stroke-width="1"/></pattern></defs>`;
    const H = 560;
    s += `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="#fff" stroke="#c9ccd2" stroke-width="1.5"/><rect x="2" y="62" width="${W - 4}" height="${H - 64}" fill="url(#cu${id})"/>` + lin(1, 62, W - 1, 62, `stroke="${RO}" stroke-width="3"`) + `<image href="${logo}" x="14" y="11" width="176" height="41"/>` + nom(W - 16, 39, 'Medidas en milímetros', 'end');
    // Frente
    const c = (r, a) => cir(CX, CY, r * k, a), rr = disco ? (md.dos ? md.r1 : num(m.eje) / 2) : md.r1, mz = m.maza || md.dos;
    s += c(md.R, `fill="#fff" ${L} stroke-width="2.4"`);
    if (disco) {
      const rh = md.rh; s += c(md.R - 2.5, d) + c(rh + 6, d) + c(rh, gr) + c(rh - 4, d);
      if (m.ventilado) for (let i = 0; i < 44; i++) { const a = i * Math.PI / 22, b = a + .09, r0 = (rh + 12) * k, r1 = (md.R - 8) * k; s += lin(CX + r0 * Math.cos(a), CY + r0 * Math.sin(a), CX + r1 * Math.cos(b), CY + r1 * Math.sin(b), `stroke="#8b8f97" stroke-width="1" stroke-dasharray="6 4"`) }
    } else s += c(md.R - 1.8, d) + c(md.ri, `fill="none" stroke="${RO}" stroke-width="3.6"`) + c(md.ri - 4, d) + c(md.ri - 8, d);
    if (mz) s += c(md.rm, gr) + c(md.rm - 2, d) + c(md.r2, gr);
    s += c(md.pr, `fill="none" ${ce}`);
    for (let i = 0; i < K; i++) { const a = -Math.PI / 2 + (i + (K % 2 ? 0 : .5)) * 2 * Math.PI / K, x = CX + md.pr * k * Math.cos(a), y = CY + md.pr * k * Math.sin(a), u = 12, q = `stroke="#7a7e86" stroke-width="1"`; s += cir(x, y, md.rb * k, `fill="#fff" ${L} stroke-width="2"`) + lin(x - u * Math.cos(a), y - u * Math.sin(a), x + u * Math.cos(a), y + u * Math.sin(a), q) }
    s += c(mz ? rr - 5 : rr, `fill="#fff" ${L} stroke-width="2.4"`) + (mz ? '' : c(rr + 2, d));
    // Con rodamiento: pistas y bolas a la vista. Sin rodamiento (o sin el dato), el alojamiento queda vacío.
    if (mz && m.rodamiento) { s += c(rr, `fill="#e3e5e9" ${L} stroke-width="2.2"`) + c(rr * .86, `fill="#fff" ${L} stroke-width="1"`); for (let i = 0; i < 12; i++) s += cir(CX + rr * .74 * k * Math.cos(i * Math.PI / 6), CY + rr * .74 * k * Math.sin(i * Math.PI / 6), rr * .125 * k, `fill="#b9bdc5" ${L} stroke-width=".9"`); s += c(rr * .62, `fill="#e3e5e9" ${L} stroke-width="1"`) + c(rr * .48, `fill="#fff" ${L} stroke-width="2.2"`) }
    s += lin(CX - R - 12, CY, CX + R + 12, CY, ce) + lin(CX, CY - R - 12, CX, CY + R + 12, ce);
    // Corte, boca a la derecha
    const xr = (mz ? xc : 525) + Al / 2, xl = xr - Al, X = y => n(xr - y * k), Y = r => n(CY + r * k), sil = (r, a, b) => `<rect x="${X(b)}" y="${Y(-r)}" width="${n((b - a) * k)}" height="${n(2 * r * k)}" fill="#fff" ${L} stroke-width="1"/>`;
    if (disco) { s += sil(md.R, 0, num(m.espesor)) + sil(md.rh, 0, md.yf || md.A) }
    else { s += sil(md.R - 5, 0, md.yf) + `<rect x="${X(md.P)}" y="${Y(-md.ri)}" width="${n(md.P * k)}" height="${n(2 * md.ri * k)}" fill="${RO}" fill-opacity=".13"/>`; }
    if (mz) s += sil(md.rm, 5, md.A);
    const cap = pts => [-1, 1].forEach(q => s += `<path d="M${pts.map(p => X(p[1]) + ' ' + Y(q * p[0])).join('L')}Z" fill="url(#ra${id})" ${L} stroke-width="2.2" stroke-linejoin="round"/>`);
    md.pz.forEach(p => { if (p.cara) { const r = p.pts.map(q => q[0]), y = p.pts.map(q => q[1]), a = Math.min(...r), b = Math.max(...r), o = Math.min(...y), u = Math.max(...y); cap([[a, o], [p.pr - p.rb, o], [p.pr - p.rb, u], [a, u]]); if (b > p.pr + p.rb + .5) cap([[p.pr + p.rb, o], [b, o], [b, u], [p.pr + p.rb, u]]) } else cap(p.pts) });
    if (!disco) [-1, 1].forEach(q => s += lin(X(0), Y(q * md.ri), X(md.P), Y(q * md.ri), `stroke="${RO}" stroke-width="6"`));
    if (mz && m.rodamiento) md.rod.forEach(([ro, a, b]) => [-1, 1].forEach(q => { const an = [[ro, ro * .84], [ro * .64, ro * .48]], w = (b - a) * k;
      an.forEach(([o, i]) => s += `<rect x="${X(b)}" y="${n(Math.min(CY + q * o * k, CY + q * i * k))}" width="${n(w)}" height="${n((o - i) * k)}" fill="#e3e5e9" ${L} stroke-width="1.6"/>`);
      const rb = Math.min(ro * .13 * k, w * .42), nb = w > rb * 5 ? 2 : 1; for (let j = 0; j < nb; j++) s += cir(xr - a * k - w * (j + .5) / nb, CY + q * ro * .74 * k, rb, `fill="#b9bdc5" ${L} stroke-width="1.4"`) }));
    [-1, 1].forEach(q => s += lin(xl - 9, Y(q * md.pr), xl + 24, Y(q * md.pr), ce)); s += lin(xl - 14, CY, xr + 14, CY, ce);
    // Cotas
    const yt = 140, ra = disco ? md.R : md.ri, w = { v: 1 }, xm = (xl + xr) / 2;
    s += lin(CX - ra * k, yt - 7, CX - ra * k, CY, e) + lin(CX + ra * k, yt - 7, CX + ra * k, CY, e) + cH(CX - ra * k, CX + ra * k, yt) + nom(CX, 87, 'Diámetro') + rot(CX, 111, 'A', 'Ø ' + m.diametro, w);
    s += lin(xl, yt - 7, xl, Y(-(mz ? md.rm : disco ? md.rh : md.R - 13)) - 4, e) + lin(xr, yt - 7, xr, CY - R - 4, e) + cH(xl, xr, yt) + nom(xm, 87, 'Altura') + rot(xm, 111, 'B', m.altura, w);
    const yb = CY + R + 24, xe = X(disco ? num(m.espesor) : md.P), xk = (xe + xr) / 2;
    s += lin(xe, Y(disco ? md.R : md.ri) + 4, xe, yb + 7, e) + lin(xr, CY + R + 4, xr, yb + 7, e) + cH(xe, xr, yb) + rot(xk, yb + 32, 'C', disco ? m.espesor : m.pista, w) + nom(xk, yb + 70, disco ? 'Espesor' : 'Pista de frenado');
    const lado = (r, t, q) => { const x = q < 0 ? xl - 24 : xr + 24, b = q < 0 ? xl : X(5), h = r * k, tx = x + q * 12, wd = 37 + ancho('Ø ' + t, 31, 1); return lin(x + q * 6, CY - h, b + q * 4, CY - h, e) + lin(x + q * 6, CY + h, b + q * 4, CY + h, e) + cV(x, CY - h, CY + h) + `<rect x="${n(q < 0 ? tx - wd - 3 : tx)}" y="${CY - 38}" width="${n(wd + 5)}" height="58" fill="#fff"/>` + nom(tx + q * wd / 2, CY - 21, md.dos && !disco ? 'Rodam.' : 'Eje') + rot(tx, CY + 2, 'D', 'Ø ' + t, { v: 1, a: q < 0 ? 'f' : 'i' }) };
    if (md.dos) s += lado(md.r1, ej[0], -1) + lado(md.r2, ej[1], 1); else s += m.maza ? lado(md.r1, m.eje, 1) : lado(rr, m.eje, -1);
    return svg(W, H, s);
  }
  g.planoMedidas = B;
})(globalThis);
(function (G) {
const titulo = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
function medHtml(t) {
  const sets = String(t || '').replace(/mm/gi, '').split('/').map(s => s.trim().match(/^([\d.,]+)\s*x\s*([\d.,]+)(?:\s*x\s*([\d.,]+))?$/i));
  if (!t || !sets.length || sets.some(m => !m)) return t ? `<div class="med"><div class="mrow"><span class="mb"><em>Medidas</em><b>${esc(t)}</b></span></div></div>` : '';
  const caja = (l, n, v) => v ? `<span class="mb">${l ? `<i>${l}</i>` : ''}<em>${n}</em><b>${esc(v)} mm</b></span>` : '';
  return `<div class="med">${sets.map((m, i) => `<div class="mrow">${sets.length > 1 ? `<span class="mp">P${i + 1}</span>` : ''}${caja('A', 'Largo', m[1])}${caja('B', 'Alto', m[2])}${caja('', 'Espesor', m[3])}</div>`).join('')}</div>`;
}
function medDisco(p) {
  const d = p.descripcion || '', t = /^Tambor: ([^.]*(?:\d(?: mm| pernos)?|(?:sin|con) maza))\.\s*/.exec(d);
  // Tambores: las medidas que traiga su catálogo, con sus nombres.
  if (t) { const filas = t[1].split(', ').map(x => /^(\d+) pernos$/.test(x) ? ['N° de pernos', parseInt(x)] : /^(con|sin) (maza|rodamiento|ABS)$/.test(x) ? [{ maza: 'Con maza / Sin maza', rodamiento: 'Rodamiento', ABS: 'ABS' }[x.slice(4)], x.charAt(0).toUpperCase() + x.slice(1)] : (/^(\D+?) (\S*\d\S*(?: mm)?)$/.exec(x) || []).slice(1)).filter(f => f[0]).map(([a, b]) => [a.charAt(0).toUpperCase() + a.slice(1), String(b)]); return filas.length ? { resto: d.slice(t[0].length), filas } : null }
  const m = /^Disco( ventilado| sólido)?: (diámetro .*?\d(?: mm| pernos))\.\s*/.exec(d); if (!m) return null;
  const v = (re) => (re.exec(m[2]) || [])[1] || '';
  return { resto: d.slice(m[0].length), filas: [['Diámetro', v(/diámetro ([\d,]+ mm)/)], ['Eje', v(/eje ([\d,]+(?:X[\d,]+)? mm)/i).replace(/x/i, ' x ')], ['Altura', v(/altura ([\d,]+ mm)/)], ['Espesor', v(/espesor ([\d,]+ mm)/)], ['Espesor mínimo', v(/espesor mínimo ([\d,]+ mm)/)], ['N° de pernos', v(/(\d+) pernos/)], ['Sólido / Ventilado', m[1] ? titulo(m[1].trim()) : ''], ['Con maza / Sin maza', titulo(v(/((?:con|sin) maza)/))], ['Rodamiento', titulo(v(/((?:con|sin) rodamiento)/))], ['ABS', v(/((?:con|sin) ABS)/).replace(/^./, c => c.toUpperCase())], ['Tambor freno de mano', v(/tambor de freno de mano ([\d,]+ mm)/)]].filter(f => f[1]) };
}
function planoFicha(p, md, R, tit) {
  const F = Object.fromEntries(md.filas), n = k => String(F[k] || '').replace(/ mm$/, ''), x = v => parseFloat(String(v).replace(',', '.')), tam = p.categoria === 'tambores';
  const m = { tipo: tam ? 'tambor' : 'disco', diametro: n('Diámetro'), eje: n('Eje').replace(/\s/g, ''), altura: n('Altura'), espesor: n('Espesor'), pista: n('Pista de frenado'), pernos: +F['N° de pernos'], ventilado: F['Sólido / Ventilado'] === 'Ventilado',
    maza: F['Con maza / Sin maza'] === 'Con maza', rodamiento: F['Rodamiento'] === 'Con rodamiento' };
  const c = tam ? m.pista : m.espesor; if (![m.diametro, m.eje, m.altura, c].every(v => x(v) > 0) || !m.pernos || x(m.altura) < x(c) + (tam ? 2 : 10)) return '';
  const si = k => F[k] ? (/^Con/.test(F[k]) ? 'Sí' : 'No') : '', caja = ([l, a, v]) => `<span class="mb">${l ? `<i>${l}</i>` : ''}<em>${a}</em><b>${esc(v)}</b></span>`;
  const L = [['A', 'Diámetro', F['Diámetro']], ['B', 'Altura', F['Altura']], tam ? ['C', 'Pista de frenado', F['Pista de frenado']] : ['C', 'Espesor', F['Espesor']], ['D', tam && / x /i.test(F['Eje'].replace(/x/i, ' x ')) ? 'Rodamientos' : 'Eje', F['Eje'].replace(/\s*x\s*/i, ' x ')],
    ['', tam ? 'Diámetro máximo' : 'Espesor mínimo', F[tam ? 'Diámetro máximo' : 'Espesor mínimo']], ['', 'Pernos', String(m.pernos)]].filter(f => f[2]);
  const E = [['', 'Tipo', F['Sólido / Ventilado']], ['', 'Maza', F['Con maza / Sin maza']], ['', 'Rodamiento', si('Rodamiento')], ['', 'ABS', si('ABS')], ['', 'Freno de mano', F['Tambor freno de mano']]].filter(f => f[2]);
  // Para la imagen de Google: el dibujo y sus medidas por separado.
  if (tit === 'datos') return { svg: G.planoMedidas(m, '', 'g'), filas: [...L, ...E] };
  const fil = (a, k) => a.length ? `<div class="mrow">${a.slice(0, k).map(caja).join('')}</div>` + fil(a.slice(k), k) : '';
  return `<div class="dib">${tit ? '<small>Forma y medidas</small>' : ''}${G.planoMedidas(m, R + 'img/logo.webp', tit ? 'a' : 'b')}<div class="med">${fil(L, 3)}${fil(E, E.length === 4 ? 2 : 3)}</div><p class="dref">Dibujo referencial. La forma puede variar según el modelo.</p></div>`;
}
G.FORMA = { medHtml, medDisco, planoFicha };
})(globalThis);
