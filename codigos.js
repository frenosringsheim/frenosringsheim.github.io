'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Cotizar por código o vehículo (archivo agregado)
// - Campo "Código" en Nueva cotización: P1406 muestra todas sus calidades con precio y tú marcas cuáles van.
// - La caja de texto también entiende mensajes de clientes ("pastillas delanteras kia mornin 14", "(código P0598)").
//   Busca por código, o por marca, modelo, año y posición en tu inventario (tolerante a errores de tipeo).
// - En Revisar cotización: "Agregar por código" para sumar productos a una cotización ya armada.
// El carrito del proveedor (líneas "SKU:") sigue funcionando igual que antes.
// No cambia ninguna función existente: las envuelve.
// =====================================================================

document.head.insertAdjacentHTML('beforeend', `<style>
.bqv{border:1.5px solid #d5d8dc;border-radius:10px;padding:8px 11px;background:#fff;margin-top:10px;font-size:13.5px;color:#33373c}.bqv b{color:var(--graf)}
.bqn{border-radius:10px;padding:8px 11px;margin-top:8px;font-size:13px;background:#fff6e0;border:1px solid #f0d58c;color:#7a5600}
.bqc .ch{display:block;padding:9px 12px 7px}.bqc .ch b{font:800 17px 'Barlow Condensed';color:var(--rojo);letter-spacing:.04em}.bqc .ch .t{font-weight:700;font-size:14px;margin-left:6px}
.bqc .ch small{display:block;color:#55595f;font-size:12px;margin-top:2px;line-height:1.35}
.bqt{display:inline-block;font-size:11px;font-weight:700;border-radius:99px;padding:1px 8px;margin-left:6px;vertical-align:2px}.bqt.k{background:#e3f4e9;color:#14643a}.bqt.p{background:#eceef0;color:#55595f}.bqt.w{background:#fde3e5;color:#b3121f}
.bqr{display:flex;align-items:center;gap:10px;padding:9px 12px;border-top:1px solid #eceef0;cursor:pointer;font-size:15px}.bqr input{width:20px;height:20px;accent-color:var(--rojo);flex:none}
.bqr span{flex:1;min-width:0;font-weight:600}.bqr span small{display:block;font-weight:400;font-size:11.5px;color:#8a8e94}.bqr b{font-size:15px}.bqr.off{opacity:.55;cursor:default}
.bqa{display:flex;gap:6px;padding:6px 12px 9px;border-top:1px solid #eceef0}.bqa button{border:1.5px solid #d5d8dc;background:#fff;border-radius:99px;padding:5px 12px;font:600 13px Barlow,sans-serif;cursor:pointer}
</style>`);

// ---------- Utilidades de texto ----------
const BQ_STOP = new Set(('HOLA BUENAS BUENOS TARDES DIAS NOCHES QUIERO QUISIERA CONSULTAR CONSULTA COTIZAR COTIZACION NECESITO BUSCO BUSCANDO TIENE TIENEN TIENES HAY ' +
  'PRECIO PRECIOS VALOR CUANTO CUANTA VALE SALE SALEN STOCK DISPONIBLE GRACIAS FAVOR PORFA PORFAVOR POR PARA DE DEL LA LAS LOS EL UN UNA UNO UNOS UNAS ' +
  'MI MIS TU SU AL A Y O U E EN CON SIN QUE ES SON ME SE LO LE LES HASTA DESDE CUAL CUALES COMO ESTE ESTA ESE ESA ADELANTE ATRAS DELANTE ' +
  'FRENO FRENOS PASTILLA PASTILLAS BALATA BALATAS DISCO DISCOS TAMBOR TAMBORES PATIN PATINES ZAPATA ZAPATAS LIQUIDO JUEGO KIT SET PAR ' +
  'DELANTERA DELANTERAS DELANTERO DELANTEROS TRASERA TRASERAS TRASERO TRASEROS POSTERIOR POSTERIORES ANO ANOS MODELO MARCA PATENTE CODIGO COD ' +
  'AUTO AUTOS VEHICULO CAMIONETA CAMION ORIGINAL CERAMICA CERAMICAS SI NO OK').split(' '));
const BQ_MOD = new Set(['NEW', 'ALL', 'GRAND', 'GRAN', 'THE']);
const BQ_ALIAS = { VW: 'VOLKSWAGEN', VOLKS: 'VOLKSWAGEN', CHEVY: 'CHEVROLET', CHEVI: 'CHEVROLET', BENZ: 'MERCEDES', MB: 'MERCEDES', SSANG: 'SSANGYONG', GREATWALL: 'GREAT WALL', GWM: 'GREAT WALL', MITSU: 'MITSUBISHI' };
// Distancia de edición (con letras cambiadas de lugar) para tolerar errores de tipeo.
function bqDist(a, b) {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9;
  const d = []; for (let i = 0; i <= m; i++) { d[i] = [i]; for (let j = 1; j <= n; j++) d[i][j] = i ? 0 : j }
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
// ¿Qué tanto se parece lo escrito (q) a una palabra del catálogo (w)? 1 = igual, 0 = nada.
function bqPar(q, w) {
  if (q === w) return 1;
  const qd = q.replace(/-/g, ''), wd = w.replace(/-/g, ''); if (qd === wd) return 1;
  if (/\d/.test(qd) || /\d/.test(wd)) return 0; // 350Z, CX5, 208: tienen que ser exactos
  if (qd.length < 4 || wd.length < 4) return 0;
  if (wd.startsWith(qd) && wd.length - qd.length <= 2) return .9; // "mornin" = Morning
  return bqDist(qd, wd) <= (wd.length >= 8 ? 2 : 1) ? .8 : 0;
}
const bqCK = s => { const t = norm(s).replace(/[\s-]/g, ''); const m = /^([A-Z]{1,3})0*(\d+)([A-Z]?)$/.exec(t); return m ? m[1] + '|' + m[2] + m[3] : t };
const bqPos = s => /^tras/i.test(s || '') ? 'Trasera' : /^del/i.test(s || '') ? 'Delantera' : '';
const bqTipo = t => (['pastillas', 'discos', 'tambores', 'patines', 'liquido'].find(v => String(t || '').toLowerCase().startsWith(v.slice(0, 5))) || String(t || '').toLowerCase());
const bqTc = s => String(s || '').split(/(\s+)/).map(w => /\d/.test(w) && !/^\d{4}(-\d{4})?$/.test(w) || /^[IVX]+$/i.test(w) ? w.toUpperCase() : w.toLowerCase().replace(/(^|[(\-])(\S)/g, (a, b, c) => b + c.toUpperCase())).join('');
const bqAnios = c => { const a = Number(c[2]) || 0, b = Number(c[3]) || 0; return a ? (b ? (a === b ? String(a) : a + '-' + b) : a + ' en adelante') : '' };

// ---------- Catálogo: tu inventario único (planilla + tienda + cotizaciones) ----------
let BQ_CAT = null, BQ_CATK = '';
function bqCatalogo() {
  const key = (TW && (TW.inventario || []).length) + '|' + (TW && (TW.compat || []).length) + '|' + Object.keys(DB.r).length + '|' + (DB.r.aj && DB.r.aj.upd || '');
  if (BQ_CAT && BQ_CATK === key && BQ_CAT._tw === TW) return BQ_CAT;
  const cods = {}, filas = [], marcas = {};
  for (const c of INVU()) {
    if (!c.cod || c.cod === 'SIN CÓDIGO' || esLadoOculto(c.cod)) continue; // un lado suelto no se cotiza: va en su par
    const cal = c.cal.filter(x => x.sku).map(x => { const w = x.en ? precioWeb(x, x.dto, c.tipo || x.tipo) : { precio: Number(x.precio) || 0, pct: 0 }; // en la tienda: con su descuento, igual que la web
        return { sku: x.sku, marca: String(x.marca || '').trim(), neto: Number(x.neto) || 0, precio: w.precio, normal: Number(x.precio) || 0, pct: w.pct, en: !!x.en } })
      // Dos filas con la misma marca: si una está oculta en la web y la otra no, solo se ofrece la visible.
      .filter((x, i, L) => x.en || !L.some(y => y.en && norm(y.marca) === norm(x.marca)))
      .sort((a, b) => (a.precio || 9e9) - (b.precio || 9e9));
    const tipo = bqTipo(c.tipo || (c.cal[0] && c.cal[0].tipo) || (/DISCO/i.test(c.cal[0] && c.cal[0].descripcion) ? 'discos' : 'pastillas'));
    const comp = c.comp.length ? c.comp.map(x => [x[0], x[1], Number(x[2]) || '', Number(x[3]) || '']) : [...c.vehCot].map(v => { const p = v.split(' '); const y = /^\d{4}$/.test(p[p.length - 1]) ? p.pop() : ''; return [p[0] || '', p.slice(1).join(' '), y, y] });
    const C = cods[bqCK(c.cod)] = { cod: c.cod, tipo, pos: bqPos(c.pos), nombre: c.nombre, medidas: c.medidas, cal, comp, desc: (c.cal[0] && c.cal[0].descripcion) || '' };
    comp.forEach((x, i) => {
      const marca = norm(x[0]).trim(); if (!marca) return; marcas[marca] = 1;
      let ws = norm(x[1]).replace(/[()/,]/g, ' ').split(/\s+/).filter(Boolean);
      const mot = ws.filter(w => /^\d[.,]\d+L?$/.test(w)).map(w => w.replace(',', '.').replace(/L$/, ''));
      ws = ws.filter(w => !/^\d[.,]\d+L?$/.test(w) && w !== '-');
      const mods = []; while (ws.length > 1 && (BQ_MOD.has(ws[0]) || ws[0] === marca.replace(/\s/g, ''))) mods.push(ws.shift());
      if (!ws.length) return;
      filas.push({ C, i, marca, base: ws[0], extra: ws.slice(1).concat(mods), mot, desde: Number(x[2]) || 0, hasta: Number(x[3]) || 0, txt: bqTc(x[0]) + ' ' + x[1] });
    });
  }
  // Si escribes el código del otro lado, sale el par.
  (TW.codigos || []).forEach(c => { const p = parDe(c.cod); if (p && cods[bqCK(p.main)]) cods[bqCK(p.otro)] = cods[bqCK(p.main)] });
  BQ_CAT = { cods, filas, marcas: Object.keys(marcas), _tw: TW }; BQ_CATK = key;
  return BQ_CAT;
}

// ---------- Ficha del vehículo (Patente / Tipo / Año / Marca / Modelo / N° Motor, una por línea) ----------
// Devuelve los datos tal como vienen escritos, esté o no el modelo en el inventario, y el resto del texto sin esas líneas.
const BQ_FICHA = /^(PATENTE|PPU|PLACA(?: PATENTE)?|TIPO(?: DE)?(?: VEHICULO)?|ANO(?: DE)?(?: FABRICACION)?|MARCA|MODELO|(?:N[°ºO.]*|NRO\.?|NUMERO)\s*(?:DE\s+)?(?:MOTOR|CHASIS|SERIE|VIN)|MOTOR|CHASIS|VIN|SERIE|COLOR|COMBUSTIBLE|TRANSMISION)(?![A-Z0-9])[\s:]*(.*)$/;
const BQ_PROD = /PASTILL|BALATA|DISCO|TAMBOR|PATIN|ZAPATA|FRENO|DELANTER|TRASER/;
function bqFicha(txt) {
  const L = norm(txt).split(/\r?\n/).map(s => s.trim()).filter(Boolean), v = { patente: '', marca: '', modelo: '', anio: '' }, resto = [];
  for (let i = 0; i < L.length; i++) {
    const m = BQ_FICHA.exec(L[i]); if (!m || BQ_PROD.test(m[2])) { resto.push(L[i]); continue }
    let val = m[2].replace(/\s+/g, ' ').trim();
    if (!val && L[i + 1] && !BQ_FICHA.test(L[i + 1]) && !BQ_PROD.test(L[i + 1])) val = L[++i].replace(/\s+/g, ' '); // el dato viene en la línea de abajo
    const k = /^(PATENTE|PPU|PLACA)/.test(m[1]) ? 'patente' : /^ANO/.test(m[1]) ? 'anio' : m[1] === 'MARCA' ? 'marca' : m[1] === 'MODELO' ? 'modelo' : '';
    if (k && !v[k]) v[k] = val;
  }
  v.anio = (/\b(19|20)\d{2}\b/.exec(v.anio) || [''])[0];
  if (!v.marca || !v.modelo || /^\d{4}$/.test(v.modelo) && !v.anio) return null; // no es una ficha: se lee como mensaje
  if (!v.anio) { const a = /^(.+?)\s+((?:19[6-9]|20[0-4])\d)$/.exec(v.modelo); if (a) { v.modelo = a[1]; v.anio = a[2] } }
  // Patente sin el dígito verificador: RPCZ22-7 → RPCZ22
  const p = v.patente.replace(/\s*-\s*[\dK]$/, '').replace(/[^A-Z0-9]/g, ''), pm = /^([A-Z]{4}\d{2}|[A-Z]{2}\d{4})[\dK]?$/.exec(p);
  v.patente = pm ? pm[1] : p;
  return { v, resto: resto.join('\n') };
}

// ---------- Lectura del texto ----------
// Devuelve: códigos pedidos, vehículo, posición, tipo y años de cada parte del mensaje.
function bqLeer(txt) {
  const K = bqCatalogo();
  const prefijos = new Set(Object.values(K.cods).map(c => (/^[A-Z]+/.exec(norm(c.cod)) || [''])[0]));
  const out = { partes: [], faltan: [], patente: '', tel: '' };
  const F = bqFicha(txt), T = F ? F.resto : norm(txt);
  if (F) { out.ficha = F.v; out.patente = F.v.patente }
  // Teléfono y patente (solo para completar los campos si están vacíos)
  let m = T.match(/(?:\+?56[\s-]?)?\b9[\s-]?\d{4}[\s-]?\d{4}\b/); if (m) out.tel = m[0].replace(/[^\d+]/g, '');
  const anoAct = new Date().getFullYear();
  // Se separa por líneas y oraciones: cada parte puede pedir un producto distinto.
  const partes = T.split(/\n|\.{2,}|…|[?!;]|\.\s|\s-\s/).map(s => s.trim()).filter(Boolean);
  if (F) partes.unshift(F.v.marca + ' ' + F.v.modelo);
  for (const [np, s] of partes.entries()) {
    const deFicha = !!F && !np;
    const P = { txt: s, cods: [], faltan: [], veh: null, filas: [], pos: '', tipo: '', anios: [] };
    // Códigos: P1406, P-1406, P 1406, p598
    let resto = s;
    if (!deFicha) for (const mm of s.matchAll(/\b([A-Z]{1,2})[\s-]?(\d{3,5})([A-Z]?)\b/g)) {
      const k = bqCK(mm[1] + mm[2] + mm[3]);
      if (K.cods[k]) { if (!P.cods.includes(k)) P.cods.push(k); resto = resto.replace(mm[0], ' ') }
      else if (prefijos.has(mm[1]) && mm[1].length === 1) { const t = mm[1] + mm[2] + mm[3]; if (!P.faltan.includes(t)) P.faltan.push(t); resto = resto.replace(mm[0], ' ') }
    }
    // Patente chilena: ABCD12 o AB1234 (que no sea un código del inventario)
    if (!out.patente && !F) { const pm = resto.match(/\b([B-DF-HJ-LPR-TV-Z]{4})-?(\d{2})(?:-?[\dK])?\b|\bPATENTE:?\s*([A-Z]{2}-?\d{4}|[A-Z]{4}-?\d{2})\b/); if (pm) { out.patente = (pm[1] ? pm[1] + pm[2] : pm[3]).replace('-', ''); resto = resto.replace(pm[0], ' ') } }
    if (/PASTILL|BALATA/.test(s)) P.tipo = 'pastillas'; else if (/DISCO/.test(s)) P.tipo = 'discos'; else if (/TAMBOR/.test(s)) P.tipo = 'tambores'; else if (/PATIN|ZAPATA/.test(s)) P.tipo = 'patines';
    if (/\bDEL\b|DELANT/.test(s)) P.pos = 'Delantera'; if (/\bTRAS\b|TRASER|POSTERIOR|\bATRAS\b/.test(s)) P.pos = P.pos ? '' : 'Trasera';
    // Palabras
    const tk = resto.replace(/[^A-Z0-9.\-'\s]/g, ' ').split(/\s+/).map(w => w.replace(/^[.\-']+|[.\-]+$/g, '')).filter(Boolean);
    const mot = tk.filter(w => /^\d[.,]\d$/.test(w)).map(w => w.replace(',', '.'));
    const pal = tk.filter(w => !/^\d[.,]\d$/.test(w));
    const cand = pal.map((w, i) => ({ w, i })).concat(pal.slice(1).map((w, i) => ({ w: pal[i] + w, i, j: i + 1 }))).filter(x => !BQ_STOP.has(x.w));
    // Marca escrita
    let marca = '';
    for (const x of cand) { const a = BQ_ALIAS[x.w]; if (a) { marca = a; x.marca = 1; break } const b = K.marcas.find(mk => bqPar(x.w, mk.replace(/\s/g, '')) >= .8); if (b) { marca = b; x.marca = 1; break } }
    // Modelo: se compara cada palabra con el catálogo
    const usadas = new Set();
    let hits = [];
    for (const f of K.filas) {
      if (marca && f.marca !== marca) continue;
      let best = 0, bx = null;
      for (const x of cand) { if (x.marca) continue; const p = bqPar(x.w, f.base); if (p > best) { best = p; bx = x } }
      if (!best) continue;
      if ((/^\d+$/.test(f.base) || f.base.length <= 2) && !marca) continue; // "Mazda 2", "Peugeot 3008": necesitan la marca
      let ex = 0; const ux = [bx];
      for (const e of f.extra) { const y = cand.find(x => x !== bx && !x.marca && bqPar(x.w, e) === 1); if (y) { ex++; ux.push(y) } }
      hits.push({ f, base: best, ex, mot: f.mot.some(v => mot.includes(v)) ? 1 : 0, ux });
    }
    if (hits.length) {
      const bb = Math.max(...hits.map(h => h.base)); hits = hits.filter(h => h.base === bb);
      const mx = {}; hits.forEach(h => { const g = h.f.marca + '|' + h.f.base; mx[g] = Math.max(mx[g] || 0, h.ex) });
      hits = hits.filter(h => h.ex === mx[h.f.marca + '|' + h.f.base]);
      hits.forEach(h => h.ux.forEach(x => { usadas.add(x.i); if (x.j != null) usadas.add(x.j) }));
    }
    // Años: 2014, '14, 14 (lo que no se usó como modelo)
    pal.forEach((w, i) => {
      if (usadas.has(i)) return; let y = 0;
      if (/^(19[6-9]\d|20[0-4]\d)$/.test(w)) y = +w;
      else if (/^'?\d{2}$/.test(w) && (hits.length || marca)) { const n = +w.replace("'", ''); y = n <= (anoAct % 100) + 1 ? 2000 + n : n >= 60 ? 1900 + n : 0 }
      if (y && y <= anoAct + 1) P.anios.push(y);
    });
    if (/ADELANTE|\bMAS\b|\+/.test(s) && P.anios.length === 1) P.anios.push(anoAct + 1);
    const a0 = P.anios.length ? Math.min(...P.anios) : 0, a1 = P.anios.length ? Math.max(...P.anios) : 0;
    // Nivel: 2 = el auto y el año calzan con un rango cerrado, 1 = calza con "en adelante" o sin año
    hits.forEach(h => { const d = h.f.desde, ha = h.f.hasta;
      if (!a0 || !d) h.ok = true, h.niv = 1;
      else { h.ok = d <= a1 && (ha ? ha >= a0 : true); h.niv = h.ok ? (ha ? 2 : 1) : 0 } });
    if (hits.length) {
      const top = hits.slice().sort((a, b) => (b.niv - a.niv) || (b.mot - a.mot) || (b.ex - a.ex))[0];
      const ex = top.f.extra.filter(e => cand.some(x => bqPar(x.w, e) === 1));
      P.veh = { marca: top.f.marca, modelo: [top.f.base].concat(ex).join(' '), anio: a0 ? (a1 !== a0 ? (a1 > anoAct ? a0 + '' : a0 + '-' + a1) : a0 + '') : '' };
      P.filas = hits;
    } else if (marca) P.veh = { marca, modelo: '', anio: a0 ? a0 + '' : '' };
    if (deFicha) { P.ficha = true; P.veh = F.v }
    P.marcaEscrita = marca;
    out.partes.push(P); out.faltan.push(...P.faltan);
  }
  return out;
}

// ---------- Resultados: qué códigos mostrar y cuáles van marcados ----------
function bqResultados(txt) {
  const K = bqCatalogo(), L = bqLeer(txt);
  const R = { lista: [], avisos: [], veh: null, vehs: [], patente: L.patente, tel: L.tel, ficha: L.ficha };
  const ya = {};
  const add = (k, o) => { if (ya[k]) { const r = ya[k]; r.autos = [...new Set(r.autos.concat(o.autos || []))]; if (o.niv > r.niv) Object.assign(r, { niv: o.niv, por: o.por, auto: o.auto || r.auto }); return } const C = K.cods[k]; ya[k] = Object.assign({ C, autos: [] }, o); R.lista.push(ya[k]) };
  for (const P of L.partes) {
    if (!R.veh && P.veh) R.veh = P.veh;
    const vehTx = P.veh ? bqTc([P.veh.marca, P.veh.modelo, P.veh.anio].join(' ')) : '';
    if (P.veh && P.veh.modelo) { const k = norm(P.veh.marca + ' ' + P.veh.modelo); const o = R.vehs.find(v => v.k === k); if (!o) R.vehs.push({ k, tx: vehTx }); else if (!/\d{4}/.test(o.tx) && P.veh.anio) o.tx = vehTx }
    if (P.cods.length) {
      P.cods.forEach(k => {
        const C = K.cods[k]; let autos = [];
        if (P.filas.length) { const mias = P.filas.filter(h => h.f.C === C && h.ok); autos = mias.map(h => h.f.txt + (bqAnios(C.comp[h.f.i]) ? ' · ' + bqAnios(C.comp[h.f.i]) : ''));
          if (!mias.length && P.veh && P.veh.modelo) R.avisos.push(`Ojo: ${C.cod} no figura en tu inventario para ${vehTx}. Revisa abajo lo que sí le sirve.`) }
        add(k, { niv: 3, por: 'pedido', auto: true, autos });
      });
      // Si el código no calza con el auto escrito, también se muestran los que sí calzan (sin marcar).
      if (P.filas.length && !P.cods.some(k => P.filas.some(h => h.f.C === K.cods[k] && h.ok))) bqDeVehiculo(P, add, false);
    } else if (P.filas.length) {
      const n = bqDeVehiculo(P, add, true), que = (P.tipo ? tipoTxt(P.tipo, P.pos).toLowerCase() : P.pos ? 'productos ' + (P.pos === 'Trasera' ? 'traseros' : 'delanteros') : 'productos');
      if (!n) R.avisos.push(`Para ${vehTx} no encontré ${que} en tu inventario.`);
      else if (n < 0) R.avisos.push(`Ningún código de tu inventario dice el año ${P.anios[0]} para ${bqTc(P.veh.marca + ' ' + P.veh.modelo)}. Te muestro los de ese modelo: revisa los años antes de elegir.`);
    }
    else if (P.ficha) R.avisos.push(`No tengo productos para ${P.veh.marca} ${P.veh.modelo} en tu inventario. Igual puedes cotizar: el vehículo pasa completo al paso siguiente.`);
    else if (P.marcaEscrita && !P.faltan.length) R.avisos.push(`Entendí la marca ${bqTc(P.marcaEscrita)}, pero no el modelo. Escríbelo como aparece en tu inventario.`);
  }
  if (L.ficha) { R.veh = L.ficha; R.vehs = [{ k: 'ficha', tx: vehTxt(L.ficha) }] }
  if (L.faltan.length) R.avisos.unshift(`No tengo ${[...new Set(L.faltan)].join(', ')} en tu inventario.`);
  return R;
}
function bqDeVehiculo(P, add, marcar) {
  let hs = P.filas.filter(h => h.ok);
  const sinAnio = !hs.length && P.anios.length;
  if (sinAnio) hs = P.filas;
  const porCod = new Map();
  hs.forEach(h => { const C = h.f.C;
    if (P.tipo && C.tipo !== P.tipo) return; if (P.pos && C.pos && C.pos !== P.pos) return;
    const r = porCod.get(C) || { niv: 0, mot: 0, autos: [] }; r.niv = Math.max(r.niv, sinAnio ? 0 : h.niv); r.mot = Math.max(r.mot, h.mot);
    const t = h.f.txt + (bqAnios(C.comp[h.f.i]) ? ' · ' + bqAnios(C.comp[h.f.i]) : ''); if (!r.autos.includes(t)) r.autos.push(t); porCod.set(C, r) });
  // Por cada tipo y posición: si un solo código queda arriba (calza con el año en un rango cerrado), va marcado.
  const grupos = {}; porCod.forEach((r, C) => { (grupos[C.tipo + '|' + C.pos] = grupos[C.tipo + '|' + C.pos] || []).push([C, r]) });
  Object.values(grupos).forEach(g => {
    g.sort((a, b) => (b[1].niv - a[1].niv) || (b[1].mot - a[1].mot) || a[0].cod.localeCompare(b[0].cod));
    const top = g[0][1].niv, nTop = g.filter(x => x[1].niv === top).length;
    const anio = P.ficha ? Number(P.veh.anio) : 0; // con ficha, solo se marca solo si su año calza
    g.forEach(([C, r], i) => {
      const calza = i === 0 && nTop === 1 && (top === 2 || g.length === 1) && (!anio || hs.some(h => h.f.C === C && (!h.f.desde || h.f.desde <= anio) && (!h.f.hasta || h.f.hasta >= anio)));
      add(bqCK(C.cod), { niv: r.niv, por: sinAnio ? 'anio' : calza ? 'calza' : 'posible', auto: marcar && calza && !sinAnio, autos: r.autos.slice(0, 4) });
    });
  });
  return porCod.size ? (sinAnio ? -1 : porCod.size) : 0;
}

// ---------- Pantalla: lista para marcar calidades ----------
const BQS = {}; // por pantalla: { R, user:{'P1406|SKU':true} }
const bqSel = (p, r, x) => { const k = r.C.cod + '|' + x.sku, u = BQS[p].user; return k in u ? u[k] : !!(r.auto && x.precio) };
function bqPinta(p) {
  const S = BQS[p], el = $('bq_' + p); if (!el) return;
  const R = S && S.R;
  if (!R || (!R.lista.length && !R.avisos.length)) { el.innerHTML = ''; bqBoton(p); return }
  const veh = R.vehs.length ? R.vehs.map(v => v.tx).join(' · ') : R.veh ? bqTc([R.veh.marca, R.veh.modelo, R.veh.anio].filter(Boolean).join(' ')) : '';
  const lista = R.lista.slice().sort((a, b) => (b.niv - a.niv) || (a.C.tipo + a.C.pos).localeCompare(b.C.tipo + b.C.pos));
  el.innerHTML = (veh && p === 'c' ? `<div class="bqv">${R.vehs.length > 1 ? 'Vehículos que entendí' : 'Vehículo que entendí'}: <b>${esc(veh)}</b>${R.patente ? ' · Patente <b>' + esc(R.patente) + '</b>' : ''}<br><small style="color:#7a7e84">Se anota en la cotización. Lo puedes corregir en el paso siguiente.</small></div>` : '')
    + R.avisos.map(a => `<div class="bqn">${esc(a)}</div>`).join('')
    + lista.map(r => { const C = r.C, ki = esc(bqCK(C.cod));
      const tag = r.por === 'pedido' ? '<span class="bqt k">Pedido</span>' : r.por === 'calza' ? '<span class="bqt k">Calza con el auto</span>' : r.por === 'anio' ? '<span class="bqt w">Revisa el año</span>' : '<span class="bqt p">También podría ser</span>';
      const sub = [tipoTxt(C.tipo, C.pos), C.medidas].filter(Boolean).join(' · ');
      return `<div class="card bqc"><div class="ch"><b>${esc(C.cod)}</b><span class="t">${esc(sub)}</span>${tag}
       ${r.autos.length ? `<small>${esc(r.autos.join(' · '))}</small>` : C.comp.length ? `<small>${esc(C.comp.slice(0, 3).map(x => bqTc(x[0]) + ' ' + x[1] + (bqAnios(x) ? ' ' + bqAnios(x) : '')).join(' · '))}${C.comp.length > 3 ? ' · y ' + (C.comp.length - 3) + ' más' : ''}</small>` : ''}</div>
       ${C.cal.length ? C.cal.map(x => `<label class="bqr${x.precio ? '' : ' off'}"><input type="checkbox" ${bqSel(p, r, x) ? 'checked' : ''} ${x.precio ? '' : 'disabled'} onchange="bqMarca('${p}','${esc(C.cod)}','${esc(x.sku)}',this.checked)"><span>${esc(x.marca || x.sku)}${x.en ? (x.pct ? `<small>Precio de la tienda · -${x.pct}%, antes ${fmt(x.normal)}</small>` : '') : '<small>Oculto en la web</small>'}</span><b>${x.precio ? fmt(x.precio) : 'Sin precio'}</b></label>`).join('')
        : '<div class="bqr off"><span>Este código no tiene calidades cargadas</span></div>'}
       ${C.cal.filter(x => x.precio).length > 1 ? `<div class="bqa"><button onclick="bqTodas('${p}','${ki}',1)">Todas</button><button onclick="bqTodas('${p}','${ki}',0)">Ninguna</button><button onclick="bqTodas('${p}','${ki}',2)">Solo la más barata</button></div>` : ''}</div>` }).join('');
  bqBoton(p);
}
function bqMarca(p, cod, sku, v) { BQS[p].user[cod + '|' + sku] = v; bqBoton(p) }
function bqTodas(p, k, modo) { const r = BQS[p].R.lista.find(x => bqCK(x.C.cod) === k); if (!r) return; const cs = r.C.cal.filter(x => x.precio); cs.forEach((x, i) => BQS[p].user[r.C.cod + '|' + x.sku] = modo === 1 || (modo === 2 && i === 0)); bqPinta(p) }
function bqElegidas(p) { const S = BQS[p]; if (!S || !S.R) return []; return S.R.lista.map(r => ({ r, cal: r.C.cal.filter(x => x.precio && bqSel(p, r, x)) })).filter(x => x.cal.length) }
function bqBoton(p) {
  const n = bqElegidas(p).reduce((t, x) => t + x.cal.length, 0);
  const b = $(p === 'c' ? 'bArmar' : 'bAgregar'); if (!b) return;
  if (p === 'c') b.textContent = n ? `ARMAR COTIZACIÓN · ${n} calidad${n === 1 ? '' : 'es'}` : 'ARMAR COTIZACIÓN';
  else { b.style.display = n ? '' : 'none'; b.textContent = `AGREGAR ${n} CALIDAD${n === 1 ? '' : 'ES'} A LA COTIZACIÓN` }
}
let BQ_T = null;
function bqBuscar(p, txt, ya) {
  clearTimeout(BQ_T); BQS[p] = BQS[p] || { user: {} }; BQS[p].q = txt;
  const run = () => { BQS[p].R = txt.trim() ? bqResultados(txt) : null; if (p === 'c') bqPatente(BQS.c.R); bqPinta(p) };
  if (ya) run(); else BQ_T = setTimeout(run, 250);
}
// La patente de la ficha se escribe sola en su campo; nunca pisa una que escribiste tú.
function bqPatente(R) {
  const e = $('pPat'), n = R && R.ficha && R.ficha.patente || ''; if (!e) return;
  if (!e.value.trim() || e.value === e.dataset.auto) { e.value = n; e.dataset.auto = n }
}
// Grupos de la cotización a partir de lo marcado (un grupo por tipo y posición).
function bqGrupos(p) {
  const gs = {};
  for (const { r, cal } of bqElegidas(p)) {
    const C = r.C, tp = TIPOS.find(t => t.k === C.tipo) || { k: C.tipo || 'otros', t: C.nombre || 'Producto', f: 1, par: 0, o: 9 };
    const pos = tp.sinPos || !C.pos ? '' : (C.pos === 'Trasera' ? (tp.f ? 'traseras' : 'traseros') : (tp.f ? 'delanteras' : 'delanteros'));
    const key = tp.k + '|' + pos;
    const g = gs[key] = gs[key] || { titulo: tp.k === 'otros' ? (C.nombre || C.cod) : tp.t + (pos ? ' ' + pos : '') + (tp.par ? ' · par' : ''), tipo: tp.k, orden: (tp.o || 9) + (C.pos === 'Trasera' ? .5 : 0), opciones: [], cods: new Set() };
    g.cods.add(C.cod);
    cal.forEach(x => g.opciones.push({ nombre: String(x.marca || x.sku).toUpperCase(), sku: x.sku, codigo: C.cod, descripcion: C.desc || C.nombre || tipoTxt(C.tipo, C.pos), neto: x.neto, precio: x.precio }));
  }
  return Object.values(gs).sort((a, b) => a.orden - b.orden).map(g => {
    if (g.cods.size > 1) g.opciones.forEach(o => o.nombre += ' (' + o.codigo + ')'); // dos códigos distintos para la misma pieza
    g.opciones.sort((a, b) => a.precio - b.precio); delete g.orden; delete g.cods; return g });
}

// ---------- Nueva cotización: campo de código + la caja entiende mensajes ----------
const bqEsCarrito = t => /^\s*SKU\s*:/im.test(t);
const bqTexto = () => [$('pCod') ? $('pCod').value : '', $('pTxt') ? $('pTxt').value : ''].filter(s => s.trim()).join('\n');
function bqCambio(ya) { const t = $('pTxt').value; if (bqEsCarrito(t)) { clearTimeout(BQ_T); bqPatente(null); BQS.c = { user: {} }; $('bq_c').innerHTML = ''; $('bArmar').textContent = 'ARMAR COTIZACIÓN'; return } bqBuscar('c', bqTexto(), ya) }
{ const _cot = PINTA.cotizar; PINTA.cotizar = () => {
  _cot(); BQS.c = { user: {} };
  const ta = $('pTxt'), lab = ta && ta.previousElementSibling; if (!ta) return;
  ta.placeholder = '';
  ta.style.minHeight = '150px'; ta.setAttribute('oninput', 'bqCambio()');
  ta.insertAdjacentHTML('beforebegin', `<p class="lab">Código del producto</p><div class="f"><small>Código</small><input id="pCod" autocapitalize="characters" autocomplete="off" oninput="bqCambio()" onkeydown="if(event.key==='Enter'){event.preventDefault();bqCambio(1)}" style="text-transform:uppercase"></div><p class="lab">Carrito del proveedor o mensaje del cliente</p>`);
  if (lab && lab.classList.contains('lab')) lab.remove();
  const btn = ta.nextElementSibling; if (btn) { btn.id = 'bArmar'; btn.insertAdjacentHTML('beforebegin', '<div id="bq_c"></div>') }
  const h = document.querySelector('#view .hint'); if (h) h.textContent = 'Parte con el precio de la tienda. Si cambias un precio, queda solo en esa cotización. Lo que no está en la tienda se calcula con el neto del carrito más IVA.';
  if (!(TW.inventario || []).length && !INV().length) $('bq_c').innerHTML = '<div class="bqn">Tu inventario aún no se descarga en este equipo. Toca Refrescar arriba para buscar por código.</div>';
} }
// Si esa patente ya se cotizó antes, completa el cliente y lo que falte del vehículo.
function bqAnterior(pat) {
  const ant = pat && COTS().find(c => norm(c.vehiculo.patente) === norm(pat));
  if (ant) { Q.cliente = Q.cliente || ant.cliente || ''; Q.telefono = Q.telefono || ant.telefono || ''; ['marca', 'modelo', 'anio'].forEach(k => { if (!Q.vehiculo[k]) Q.vehiculo[k] = ant.vehiculo[k] || '' }) }
}
{ const _armar = armar; armar = function () {
  const t = $('pTxt').value;
  if (bqEsCarrito(t)) return _armar();
  if (!bqTexto().trim()) return toast('Escribe un código, pega el mensaje del cliente o el carrito del proveedor', 4500);
  bqBuscar('c', bqTexto(), true);
  const gs = bqGrupos('c');
  if (!gs.length) { const R = BQS.c.R; if (R && R.ficha && !R.lista.length) return aMano(); return toast(R && R.lista.length ? 'Marca al menos una calidad para la cotización' : 'No encontré productos para ese texto. Prueba con el código o con marca y modelo del auto', 5000) }
  const R = BQS.c.R, V = R.veh || {};
  const pat = ($('pPat').value.trim() || R.patente || '').toUpperCase();
  if (!$('pTel').value.trim() && R.tel) $('pTel').value = R.tel;
  Q = nueva({ patente: pat, marca: (V.marca || '').toUpperCase(), modelo: (V.modelo || '').toUpperCase(), anio: V.anio || '' }, gs, '');
  bqAnterior(pat);
  ir('editar');
} }
// "Hacerla a mano" con una ficha pegada: el vehículo también pasa completo.
{ const _mano = aMano; aMano = function () {
  const t = $('pTxt').value, v = !bqEsCarrito(t) && (bqFicha(bqTexto()) || {}).v;
  if (v && !$('pPat').value.trim()) $('pPat').value = v.patente;
  _mano(); if (!v) return;
  Object.assign(Q.vehiculo, { marca: v.marca, modelo: v.modelo, anio: v.anio });
  bqAnterior(Q.vehiculo.patente); PINTA.editar();
} }

// ---------- Revisar cotización: agregar por código ----------
function bqAgregar() {
  const gs = bqGrupos('e'); if (!gs.length) return toast('Marca al menos una calidad');
  let n = 0;
  for (const g of gs) { const ex = Q.grupos.find(x => x.titulo === g.titulo);
    if (ex) { const c = cantG(ex); // lo agregado toma la cantidad del producto
      g.opciones.forEach(o => { if (!ex.opciones.some(y => y.sku && y.sku === o.sku)) { escala(o, 1, c).nombre = conCant(o.nombre, c); ex.opciones.push(o); n++ } }); ex.opciones = ex.opciones.filter(o => o.nombre || o.precio) }
    else { Q.grupos.push(g); n += g.opciones.length } }
  Q.grupos = Q.grupos.filter(g => g.opciones.length);
  BQS.e = { user: {} }; PINTA.editar(); envProd(); toast(n ? `Listo, agregué ${n} calidad${n === 1 ? '' : 'es'}` : 'Esas calidades ya estaban en la cotización');
}
{ const _ed = PINTA.editar; PINTA.editar = () => {
  _ed();
  const add = [...document.querySelectorAll('#view .add')].find(b => /otro producto/i.test(b.textContent)); if (!add) return;
  // Cotización a mano (vacía): el buscador va arriba de los productos para empezar por ahí.
  const vacia = Q.grupos.every(g => g.opciones.every(o => !o.nombre && !o.precio));
  const ref = vacia ? (document.querySelector('#view .dsc') || add) : add;
  ref.insertAdjacentHTML('afterend', `<div class="card" style="padding:0 0 10px"><div class="ch"><span style="font:800 15px 'Barlow Condensed';color:var(--rojo);letter-spacing:.04em;flex:1">AGREGAR POR CÓDIGO O VEHÍCULO</span></div>
   <div style="padding:8px 10px 0"><div class="f"><small>Código o vehículo</small><input id="eCod" autocomplete="off" value="${esc(BQS.e && BQS.e.q || '')}" oninput="bqBuscar('e',this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();bqBuscar('e',this.value,1)}"></div></div>
   <div id="bq_e" style="padding:0 10px"></div><div style="padding:0 10px"><button class="btn red" id="bAgregar" style="display:none" onclick="bqAgregar()"></button></div></div>`);
  if (BQS.e && BQS.e.R) bqPinta('e');
  // Si escribes un código en "Marca / calidad", te muestra sus calidades para elegir.
  document.querySelectorAll('#view .er input.n').forEach(el => el.addEventListener('change', () => {
    const v = el.value.trim(), m = /Q\.grupos\[(\d+)\]\.opciones\[(\d+)\]/.exec(el.getAttribute('oninput') || ''); if (!v || !m) return;
    if (!bqCatalogo().cods[bqCK(v)]) return;
    const o = Q.grupos[+m[1]].opciones[+m[2]]; o.nombre = ''; el.value = '';
    const e = $('eCod'); if (e) { e.value = v.toUpperCase(); bqBuscar('e', e.value, true); e.closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  }));
  if (vacia && !(BQS.e && BQS.e.q)) { const e = $('eCod'); if (e && matchMedia('(pointer:fine)').matches) e.focus() }
} }
