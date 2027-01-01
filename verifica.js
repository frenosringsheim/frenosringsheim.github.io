'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Verificar con imágenes (archivo agregado)
// - Se pegan los datos de la patente y las capturas con medidas. El texto de la imagen se lee en el mismo equipo.
// - Las medidas se comparan con tu catálogo. Aunque varíen unas décimas se proponen: siempre confirma Charlie.
// - Lo confirmado queda en q.verif = { auto, vin, fecha, items:[{ id, cod, tipo, med, url }] }. Las capturas van al Drive de Charlie: en la planilla queda solo el enlace.
// - El sello sale en la cotización solo si hay chasis, el auto es el mismo que se verificó y todas las piezas cotizadas están confirmadas.
// - lib/tess/: Tesseract.js y el idioma (unos 7 MB, se bajan la primera vez que se usa). No manda la imagen a ningún servicio.
// =====================================================================
document.head.insertAdjacentHTML('beforeend', `<style>
.vz{border:2px dashed #c9ccd1;border-radius:12px;padding:14px 10px;text-align:center;background:#fafbfc;display:block;font-weight:700;font-size:15px;margin-top:8px;caret-color:transparent;outline:0}.vz:focus{border-color:var(--rojo);background:#fff}.vz .vb{max-width:320px;margin:0 auto;display:block}.vz label{display:inline-block}.vz small{display:block;font-weight:500;font-size:12.5px;color:#7a7e84;margin-top:2px}.vz input{display:none}
.vi{display:flex;gap:10px;border-top:1px solid #eceef0;padding:11px 10px;text-align:left}.vi>img{width:88px;height:66px;object-fit:contain;border:1px solid #e3e5e8;border-radius:8px;background:#fff;flex:none}.vi>div{flex:1;min-width:0;font-size:13.5px}
.vi h4{margin:0;font:800 18px 'Barlow Condensed';color:var(--graf)}.vi h4 em{font:600 13px Barlow,sans-serif;color:#55595f;font-style:normal;margin-left:5px}
.vm{display:grid;grid-template-columns:auto 1fr;gap:1px 8px;margin:4px 0;font-size:13px}.vm span{color:#7a7e84}.vm b{font-weight:600}
.vd{display:inline-block;border-radius:99px;padding:1px 9px;font-size:12px;font-weight:700;background:#e3f4e9;color:#14643a;margin:2px 4px 2px 0}.vd.w{background:#fff0c9;color:#7a5600}.vd.r{background:#fde3e5;color:#b3121f}
.vc{border-radius:9px;background:#fff6e0;border:1px solid #f0d58c;color:#6b4c00;padding:8px 10px;margin:6px 0;font-size:13px;line-height:1.4}
.vb{border:0;border-radius:9px;padding:10px 12px;font:700 14px Barlow,sans-serif;background:var(--rojo);color:#fff;cursor:pointer;width:100%;margin-top:5px}.vq{border:0;background:none;color:#55595f;font:600 13px Barlow,sans-serif;text-decoration:underline;padding:8px 10px 2px 0;cursor:pointer}.vb.ok{background:#e3f4e9;color:#14643a}.vi select,.vi input{width:100%;font:600 14px Barlow,sans-serif;padding:8px;border:1px solid #d5d8dc;border-radius:8px;background:#fff;margin-top:5px}
.vfsel{display:flex;align-items:center;gap:11px;margin:14px 27px 2px;border:1.5px solid #1d8a4a;border-radius:10px;padding:9px 13px;background:#f1f9f4;color:#14643a}.vfsel i{flex:none;width:28px;height:28px;border-radius:50%;background:#1d8a4a;color:#fff;font:800 18px/28px Barlow,sans-serif;text-align:center;font-style:normal}.vfsel b{display:block;font:700 17px 'Barlow Condensed';letter-spacing:.02em}.vfsel small{display:block;font-size:12px;color:#3f6b52}
</style>`);
let VF = { items: [], ficha: '', vin: '', lee: 0, q: null };
const vN = n => String(n).replace('.', ',');
// El carrito del proveedor trae SKU y no código: se busca en el inventario.
const vCod = o => { const c = o.codigo || (((TW && TW.inventario) || []).find(x => o.sku && x.sku === o.sku) || {}).codigo; const C = c && bqCatalogo().cods[bqCK(c)]; return C ? C.cod : c || '' };
const vCods = g => [...new Set(g.opciones.map(vCod).filter(Boolean))];
const vAutoK = v => norm([v.marca, v.modelo, v.anio, v.patente].join('|')).replace(/[^A-Z0-9|]/g, '');

// ---------- Leer la imagen en el equipo ----------
let VW_ = null;
function vMotor() { return VW_ = VW_ || (async () => {
  if (!window.Tesseract) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'lib/tess/tesseract.min.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s) });
  const u = new URL('lib/tess/', location.href).href, w = await Tesseract.createWorker('eng', 1, { workerPath: u + 'worker.min.js', corePath: u, langPath: u.replace(/\/$/, ''), workerBlobURL: false });
  await w.setParameters({ tessedit_pageseg_mode: '11' }); return w })().catch(e => { VW_ = null; throw e }) }
// Del texto leído a medidas. Pastilla: ancho x alto x espesor. Disco: diámetro (arriba), espesor y altura.
function vMedidas(t) {
  t = t.replace(/,/g, '.');
  const p = /(\d{2,3}(?:\.\d+)?)\s*[x×]\s*(\d{2,3}(?:\.\d+)?)\s*[x×]\s*(\d{1,2}(?:\.\d+)?)/i.exec(t);
  if (p) return { tipo: 'pastillas', med: [+p[1], +p[2], +p[3]] };
  const min = /(\d{1,2}(?:\.\d)?)\s*\(?\s*MIN/i.exec(t), T = t.replace(/[^\n]*MIN[^\n]*/ig, '');
  let d = 0; for (const m of T.matchAll(/(\d{3,4})(?![.\d])/g)) { const s = m[1].slice(-3), n = +s; if (n >= 180 && n <= 430) { d = n; break } } // Ø a veces se lee como 2, 9 o @
  const r = [...T.matchAll(/(?<![\d.@ØPp])(\d{1,2}\.\d)(?!\d)/g)].map(m => +m[1]).filter(n => n >= 6 && n <= 99);
  if (!d || r.length < 2) return null;
  return { tipo: 'discos', med: [d, Math.min(...r), Math.max(...r)], min: min ? +min[1] : 0 };
}
function vDeCatalogo(C) { const s = String(C.medidas || '').replace(/,/g, '.');
  const m = C.tipo === 'pastillas' ? /^\s*([\d.]+) x ([\d.]+) x ([\d.]+)/.exec(s) : C.tipo === 'discos' ? /Ø ([\d.]+) x ([\d.]+) mm · alto ([\d.]+)/.exec(s) : null;
  return m ? [+m[1], +m[2], +m[3]] : null }
// Códigos del catálogo que calzan con el auto de la ficha.
function vAuto() { const v = Q && VF.q === 'e' ? Q.vehiculo : (bqFicha(VF.ficha) || {}).v || (VF.ficha && !bqEsCarrito(VF.ficha) ? (bqLeer(VF.ficha).partes.find(p => p.veh) || {}).veh : null); if (!v || !v.marca || !v.modelo) return null;
  return { v, set: new Set(bqResultados(`MARCA ${v.marca}\nMODELO ${v.modelo}\nAÑO ${v.anio || ''}`).lista.filter(r => r.niv > 0 && r.por !== 'anio').map(r => r.C.cod)) } }
function vBusca(it) { const A = vAuto(), vis = new Set();
  it.cand = Object.values(bqCatalogo().cods).filter(C => C.tipo === it.tipo && !vis.has(C) && vis.add(C)).map(C => { const m = vDeCatalogo(C); if (!m) return null;
    const dif = m.map((x, i) => Math.round(Math.abs(x - it.med[i]) * 10) / 10); return { C, m, dif, max: Math.max(...dif), sum: dif.reduce((a, b) => a + b, 0), auto: A ? A.set.has(C.cod) : null } })
    .filter(x => x && x.max <= 1).sort((a, b) => (b.auto ? 1 : 0) - (a.auto ? 1 : 0) || a.sum - b.sum).slice(0, 6);
  if (!it.ok) it.sel = it.cand[0] ? it.cand[0].C.cod : '' }
async function vSube(files) { const V = VF, L = [...files].filter(f => /^image\//.test(f.type)); if (!L.length) return toast('Eso no es una imagen');
  V.lee += L.length; vPinta();
  for (const f of L) { const it = { id: nid(), med: null, cand: [] };
    try { const b = await createImageBitmap(f), lienzo = k => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); return c };
      it.img = lienzo(Math.min(1, 360 / b.width)).toDataURL('image/jpeg', .8); // solo para verla en la pantalla
      it.blob = await new Promise(r => lienzo(Math.min(1, 1600 / Math.max(b.width, b.height))).toBlob(r, 'image/jpeg', .85));
      const t = (await (await vMotor()).recognize(lienzo(b.width < 1100 ? 2 : Math.min(1, 2400 / b.width)))).data.text, r = vMedidas(t); if (r) { Object.assign(it, r); if (V === VF) vBusca(it) } } catch (e) { it.err = 1 }
    V.items.push(it); V.lee--; if (V === VF) vPinta() } }
function vMano(i, t) { const r = vMedidas(t) || (() => { const n = (t.replace(/,/g, '.').match(/\d+(\.\d+)?/g) || []).map(Number); return n.length === 3 ? { tipo: n[0] >= 180 ? 'discos' : 'pastillas', med: n } : null })(); if (!r) return toast('Escribe las tres medidas, por ejemplo 142 x 60,9 x 15,8'); Object.assign(VF.items[i], r); vBusca(VF.items[i]); vPinta() }

// ---------- Ficha de la patente ----------
function vFicha(t) { const F = bqFicha(t), c = /(?:CHASIS|VIN)[\s:]*([A-Z0-9]{10,17})(?![A-Z0-9])/.exec(norm(t)), a0 = VF.auto || '', v0 = VF.vin || ''; VF.ficha = t;
  if (VF.q === 'e' && !F && !c) { if (t.trim()) toast('No encontré los datos del auto en ese texto'); return }
  VF.vin = c ? c[1] : '';
  if (F && VF.q === 'e') Object.assign(Q.vehiculo, { marca: F.v.marca, modelo: F.v.modelo, anio: F.v.anio, patente: F.v.patente || Q.vehiculo.patente });
  VF.auto = VF.q === 'e' ? vAutoK(Q.vehiculo) : F ? vAutoK(F.v) : '';
  if (a0 && a0 !== VF.auto || v0 && v0 !== VF.vin) VF.items.forEach(i => i.ok = false); // otro auto: se confirma de nuevo
  VF.items.forEach(i => i.med && vBusca(i));
  if (VF.q === 'e') { vGuarda(); PINTA.editar() } else vPinta() }

// ---------- Confirmar ----------
const vC = it => (it.cand.find(x => x.C.cod === it.sel) || {}).C;
const vGrupo = C => Q.grupos.find(g => g.tipo === C.tipo && (/traser/i.test(g.titulo) ? 'Trasera' : 'Delantera') === C.pos);
const vVendida = () => !!(Q.venta && Q.venta.orden);
function vGuarda() { if (VF.q !== 'e') return;
  const L = VF.items.filter(i => i.ok).map(i => ({ id: i.id, cod: i.sel, tipo: i.tipo, med: i.med, ...(i.url ? { url: i.url } : {}) }));
  if (!L.length && !VF.vin) { delete Q.verif; return }
  Q.verif = { auto: vAutoK(Q.vehiculo), vin: VF.vin || '', fecha: hoyISO(), items: L }; vRespalda() }
// Sube a Drive las capturas confirmadas. Si la cotización ya se guardó mientras subía, se le agrega el enlace.
async function vRespalda() { const V = VF, q = Q;
  for (const it of V.items) { if (!it.ok || !it.blob || it.url || it.sube) continue; it.sube = true; it.falla = false;
    try { it.url = await subeArchivo(new File([it.blob], 'captura.jpg', { type: 'image/jpeg' }), `Verificacion ${q.vehiculo.patente || 'sin patente'} ${it.sel} ${it.id.slice(0, 6)}`);
      const pon = c => { const x = c && c.verif && c.verif.items.find(y => y.id === it.id); if (x) x.url = it.url; return !!x };
      pon(q); const c = q.num && buscar(q.num);
      if (c && !c.borrado && pon(c)) { guardar('cot/' + q.num, c); q.upd = c.upd; if (Q && Q !== q && Q.num === q.num) { pon(Q); Q.upd = c.upd } } }
    catch (e) { it.falla = true } it.sube = false; if (V === VF) vPinta() } }
function vOk(i) { const it = VF.items[i], C = vC(it); if (!C) return; it.ok = true;
  if (VF.q === 'e') { const g = vGrupo(C);
    if (g && !vVendida() && vCods(g).some(c => c !== C.cod)) { const n = cantG(g), ya = {};
      g.opciones = g.opciones.map(o => { const x = C.cal.find(y => norm(y.marca) === norm(sinCant(o.nombre).replace(/\s*\([^)]*\d\)\s*$/, '')) && y.precio); return x && !ya[x.sku] && (ya[x.sku] = 1) ? escala({ nombre: conCant(x.marca.toUpperCase(), n), sku: x.sku, codigo: C.cod, descripcion: C.desc || C.nombre, neto: x.neto, precio: x.precio }, 1, n) : null }).filter(Boolean);
      if (!g.opciones.length) g.opciones = C.cal.filter(y => y.precio).slice(0, 1).map(x => escala({ nombre: conCant(x.marca.toUpperCase(), n), sku: x.sku, codigo: C.cod, neto: x.neto, precio: x.precio }, 1, n)) }
    vGuarda(); if (!g && !vVendida()) { BQS.e = { user: {} }; PINTA.editar(); const e = $('eCod'); if (e) { e.value = C.cod; bqBuscar('e', C.cod, true); toast(C.cod + ' confirmado: elige sus calidades en Agregar por código', 4500) } } else { envProd(); PINTA.editar() } }
  else { const cod = $('pCod'); if (!bqLeer(cod.value).partes.some(p => p.cods.includes(bqCK(C.cod)) || p.cods.some(k => bqCatalogo().cods[k] === C))) cod.value = (cod.value.trim() + ' ' + C.cod).trim(); BQS.c = BQS.c || { user: {} };
    const R = bqResultados(bqTexto()); R.lista.forEach(r => { if (r.C !== C && r.C.tipo === C.tipo && r.C.pos === C.pos) r.C.cal.forEach(x => BQS.c.user[r.C.cod + '|' + x.sku] = false) }); bqCambio(1); vPinta() } }
// "Confirmar las N": solo las que figuran para el auto y sin dos capturas para la misma pieza. Las demás se confirman de a una.
function vListas() { const k = it => { const C = vC(it); return C ? C.tipo + C.pos : '' }, L = VF.items.filter(it => !it.ok && vC(it));
  return L.filter(it => it.cand.find(x => x.C.cod === it.sel).auto !== false && VF.items.filter(y => k(y) === k(it)).length === 1) }
function vTodas() { const ids = vListas().map(i => i.id); ids.forEach(id => vOk(VF.items.findIndex(i => i.id === id))) }
function vQuita(i) { const it = VF.items[i], C = it.ok && vC(it); VF.items.splice(i, 1);
  if (C && VF.q === 'c') { const e = $('pCod'); e.value = e.value.replace(C.cod, '').replace(/\s+/g, ' ').trim(); bqCambio(1) }
  vGuarda(); vPinta() }

// ---------- Autos ya verificados ----------
function vAntes() { const A = vAuto(); if (!A) return null; const n = s => norm(s).replace(/[^A-Z0-9]/g, '');
  return COTS().find(c => c.verif && c.verif.items && c.verif.items.length && (!Q || VF.q !== 'e' || c.num !== Q.num) && n(c.vehiculo.marca + c.vehiculo.modelo + c.vehiculo.anio) === n(A.v.marca + A.v.modelo + (A.v.anio || '')) && A.v.anio) }

// ---------- Pantalla ----------
function vFila(it, i) {
  const pic = it.img ? `<img src="${it.img}" alt="">` : '', quita = `<button class="vq" onclick="vQuita(${i})">Quitar</button>`;
  if (!it.med) return `<div class="vi">${pic}<div><h4>No pude leer las medidas</h4>Escríbelas como salen en la imagen:<input placeholder="142 x 60,9 x 15,8" onchange="vMano(${i},this.value)">${quita}</div></div>`;
  const nom = it.tipo === 'discos' ? ['Ø ', ' x ', ' · alto '] : ['', ' x ', ' x '], tx = m => m.map((x, j) => nom[j] + vN(x)).join('');
  const x = it.cand.find(y => y.C.cod === it.sel);
  if (!x) return `<div class="vi">${pic}<div><h4>Ningún código con esas medidas</h4><div class="vm"><span>Imagen</span><b>${tx(it.med)}</b></div><small>¿Leí bien? Corrígelas aquí:</small><input value="${it.med.map(vN).join(' x ')}" onchange="vMano(${i},this.value)">${quita}</div></div>`;
  const C = x.C, g = VF.q === 'e' && !vVendida() && vGrupo(C), otro = g ? vCods(g).filter(c => c !== C.cod) : VF.q === 'c' ? bqLeer($('pTxt').value).partes.flatMap(p => p.cods).map(k => bqCatalogo().cods[k]).filter(D => D !== C && D.tipo === C.tipo && D.pos === C.pos).map(D => D.cod) : [];
  const D0 = otro.length && bqCatalogo().cods[bqCK(otro[0])], md = D0 && vDeCatalogo(D0);
  return `<div class="vi">${pic}<div><h4>${esc(C.cod)}<em>${esc(it.tipo === 'discos' ? 'Disco' : 'Pastilla')} ${C.pos === 'Trasera' ? 'traser' : 'delanter'}${it.tipo === 'discos' ? 'o' : 'a'}</em></h4>
   <div class="vm"><span>Imagen</span><b>${tx(it.med)}</b><span>Catálogo</span><b>${tx(x.m)}</b></div>
   <span class="vd ${x.max ? 'w' : ''}">${x.max ? 'Varía hasta ' + vN(x.max) + ' mm' : 'Medidas iguales'}</span>${x.auto === null ? '' : x.auto ? '<span class="vd">Figura para este auto</span>' : '<span class="vd r">No figura para este auto</span>'}
   ${D0 && !it.ok ? `<div class="vc"><b>${VF.q === 'e' && !Q.pedidoWeb ? 'La cotización tiene' : 'El cliente pidió'} ${esc(D0.cod)}</b>${md ? `, que mide ${tx(md)}` : ''}. Al confirmar se cambia por ${esc(C.cod)}.</div>` : ''}
   ${it.cand.length > 1 && !it.ok ? `<select onchange="VF.items[${i}].sel=this.value;vPinta()">${it.cand.map(y => `<option value="${esc(y.C.cod)}"${y === x ? ' selected' : ''}>${esc(y.C.cod)} · varía ${vN(y.max)} mm${y.auto ? ' · este auto' : ''}</option>`).join('')}</select>` : ''}
   ${it.ok ? `<button class="vb ok" disabled>✓ ${esc(C.cod)} confirmado por ti</button>${it.url ? `<button class="vq" onclick="abreArchivo('${esc(it.url)}')">Ver captura</button>` : it.sube ? '<small>Guardando la captura…</small> ' : it.falla ? '<button class="vq" onclick="vRespalda()">La captura no se guardó. Reintentar</button>' : ''}` : `<button class="vb" onclick="vOk(${i})">Confirmar ${esc(C.cod)}</button>`}${quita}</div></div>`;
}
function vAviso() { if (VF.q !== 'e' || !VF.items.some(i => i.ok)) return '';
  if (Q.verif && Q.verif.vin && Q.verif.auto !== vAutoK(Q.vehiculo)) return '<div class="bqn">Cambiaste los datos del auto después de confirmar. ¿Sigue siendo el mismo?<button class="vq" onclick="vGuarda();vPinta()">Sí, es el mismo</button></div>';
  return `<p class="hint" style="text-align:left;margin:8px 0 0">${vVerificada(Q) ? 'La cotización sale con el sello de repuestos verificados.' : 'El sello sale cuando está el chasis y todas las piezas de la cotización están confirmadas.'}</p>` }
// Solo cambia el aviso: redibujar todo al salir de un campo haría perder el toque en un botón.
$('view').addEventListener('change', e => { const s = $('vsel'); if (s && !e.target.closest('#vcard')) s.innerHTML = vAviso() });
function vPinta() { const el = $('vbox'); if (!el) return; const an = vAntes(), f = vListas().length;
  el.innerHTML = `${VF.vin ? `<div class="bqv">N° de chasis: <b>${esc(VF.vin)}</b></div>` : VF.items.length ? '<div class="bqn">Falta el N° de chasis: sin él, el sello no sale en la cotización.</div>' : ''}
   ${an ? `<div class="ban ok" style="text-align:left">Ya verificaste este auto en la cotización ${esc(an.num)}: <b>${esc(an.verif.items.map(x => x.cod).join(', '))}</b></div>` : ''}
   
   ${VF.lee ? `<p class="hint">Leyendo ${VF.lee} imagen${VF.lee > 1 ? 'es' : ''}…</p>` : ''}
   ${VF.items.length ? `<div style="margin:10px -10px 0">${VF.items.map(vFila).join('')}</div>` : ''}${f > 1 ? `<button class="btn sl" onclick="vTodas()">Confirmar las ${f}</button>` : ''}<div id="vsel">${vAviso()}</div>` }
// El cuadro es "editable" solo para recibir Ctrl+V o ⌘V (Safari no avisa del pegado si no hay un campo tocado). Queda fuera de vbox para no perder el foco al redibujar.
const V_ZONA = `<div contenteditable="false"><button class="vb" onclick="vPega()">Pegar captura</button><small>También con ${/Mac|iP/.test(navigator.platform) ? '⌘V' : 'Ctrl+V'}, una tras otra. No hace falta guardarla.</small><label class="vq">Elegir archivos<input type="file" accept="image/*" multiple onchange="vSube(this.files);this.value=''"></label></div>`;
const vZona = () => { const z = $('vpeg'); if (z) z.innerHTML = V_ZONA }; // si se escribe algo encima, vuelve a quedar igual
async function vPega() {
  const tecla = () => { const z = $('vpeg'); if (z) z.focus(); toast(matchMedia('(pointer:fine)').matches ? 'Ahora presiona ' + (/Mac/.test(navigator.platform) ? '⌘V' : 'Ctrl+V') : 'Tu navegador no dejó pegar. Usa Elegir archivos.', 5000) };
  if (!navigator.clipboard || !navigator.clipboard.read) return tecla();
  let L; try { L = await navigator.clipboard.read() } catch (e) { return tecla() }
  const fs = []; for (const x of L) { const t = x.types.find(t => /^image\/(png|jpe?g|webp)/.test(t)); if (t) fs.push(await x.getType(t)) }
  if (!fs.length) return toast('No hay una imagen copiada. Haz la captura y cópiala primero.', 5000);
  vSube(fs) }
const vCaja = () => `<div class="card" id="vcard" style="padding:0 0 10px"><div class="ch"><span style="font:800 15px 'Barlow Condensed';color:var(--rojo);letter-spacing:.04em;flex:1">VERIFICAR CON IMÁGENES</span></div><div style="padding:8px 10px 0">${VF.q === 'e' ? `<textarea class="ta" id="vFic" style="min-height:74px" placeholder="Pega aquí los datos de la patente" onchange="vFicha(this.value)">${esc(VF.ficha)}</textarea>` : ''}<div class="vz" id="vpeg" contenteditable="true" inputmode="none" spellcheck="false" role="group" aria-label="Pegar captura" oninput="vZona()">${V_ZONA}</div><div id="vbox"></div></div></div>`;
{ const _e = PINTA.editar; PINTA.editar = () => { if (VF.q !== 'e' || VF.de !== Q) { const s = Q.verif || {}; VF = { q: 'e', de: Q, lee: 0, ficha: '', vin: s.vin || '', auto: s.auto || '', items: [] }; (s.items || []).forEach(x => { const it = { ...x, cand: [], ok: true, sel: x.cod }; VF.items.push(it); vBusca(it) }) }
  _e(); const d = document.querySelector('#view .dsc'); if (d) { d.insertAdjacentHTML('beforebegin', vCaja()); vPinta() } } }
{ const _c = PINTA.cotizar; PINTA.cotizar = () => { _c(); VF = { q: 'c', lee: 0, ficha: '', vin: '', items: [] }; const b = $('bq_c'); if (b) { b.insertAdjacentHTML('beforebegin', vCaja()); vPinta() } } }
let VT = null;
{ const _b = bqCambio; bqCambio = function (ya) { _b(ya); if (VF.q !== 'c' || !$('vbox')) return; clearTimeout(VT); const run = () => { const t = $('pTxt'); if (t && VF.q === 'c' && t.value !== VF.ficha) vFicha(t.value) }; if (ya) run(); else VT = setTimeout(run, 300) } }
{ const _a = armar; armar = function () { const V = VF; _a(); if (VISTA === 'editar' && V.q === 'c' && V.items.some(i => i.ok)) { VF = { ...V, q: 'e', de: Q }; vGuarda(); PINTA.editar() } } }
addEventListener('paste', e => { const d = e.clipboardData; if (!$('vbox') || !d) return;
  const fs = [...d.files].filter(f => /^image\//.test(f.type)), F = fs.length ? fs : [...(d.items || [])].filter(x => x.kind === 'file' && /^image\//.test(x.type)).map(x => x.getAsFile()).filter(Boolean), zona = e.target.closest && e.target.closest('#vpeg');
  // Si copiaste texto que también trae imagen (una planilla) y estás en un campo, se pega el texto.
  if (F.length && (zona || !d.getData('text/plain') || !/^(INPUT|TEXTAREA)$/.test(e.target.tagName))) { e.preventDefault(); vSube(F) }
  else if (zona) { e.preventDefault(); toast('No hay una imagen copiada. Haz la captura y cópiala primero.', 5000) } });
addEventListener('dragover', e => { if ($('vbox')) e.preventDefault() });
addEventListener('drop', e => { if ($('vbox') && e.dataTransfer.files.length) { e.preventDefault(); vSube(e.dataTransfer.files) } });

// ---------- Sello en la cotización ----------
function vVerificada(q) { const v = q.verif; if (!v || !v.vin || !v.items || v.auto !== vAutoK(q.vehiculo || {})) return false; const S = new Set(v.items.map(x => x.cod)), g = q.grupos.filter(g => g.tipo !== 'liquido');
  return g.length > 0 && g.every(g => g.opciones.length && g.opciones.every(o => S.has(vCod(o)))) }
{ const _h = cotHTML; cotHTML = q => { const h = _h(q); return vVerificada(q) ? h.replace('<div class="sec">', `<div class="vfsel"><i>✓</i><div><b>Repuestos verificados con el VIN de su patente</b><small>Chasis terminado en ${esc(q.verif.vin.slice(-6))}</small></div></div><div class="sec">`) : h } }
