'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Facturas de compra y órdenes de Blue (archivo agregado)
// - Se llega desde "Gastos e IVA". Los archivos quedan en el Drive de Charlie con guardarArchivo, que el script ya tenía.
// - Factura de compra (Ital Frenos, Blue u otra): se guarda en Ajustes, clave "facturas-AAAA-MM", por el mes de la factura.
//   Solo rebaja IVA si está a nombre de la empresa (mio). El costo anotado en las ventas nunca rebaja: así el IVA no se cuenta dos veces.
// - Orden de Blue: queda en su venta, en venta.ordenBlue. No cambia el estado ni el costo de la venta.
// =====================================================================
const FAK = 'fac/';
const facMes = m => { const p = PEND[FAK + m]; if (p) return copia(p.L); try { return JSON.parse((DB.r.aj || {})['facturas-' + m] || '[]') } catch (e) { return [] } };
const facMeses = () => [...new Set([...Object.keys(DB.r.aj || {}).filter(k => /^facturas-\d{4}-\d\d$/.test(k)).map(k => k.slice(9)), ...Object.keys(PEND).filter(k => k.startsWith(FAK)).map(k => k.slice(4))])];
const facPon = (m, L) => guardar(FAK + m, { L });
{ const _s = subirUno; subirUno = async function (k, v) { if (!k.startsWith(FAK)) return _s(k, v); DB.r.aj = limpiaAj(await api('guardarAjustes', { ['facturas-' + k.slice(4)]: JSON.stringify(v.L) })) } }

// ---------- Leer y guardar archivos ----------
const esPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
async function pdfTexto(f) {
  try { const lib = await abrePdfjs(), d = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise; let t = '';
    for (let i = 1; i <= Math.min(d.numPages, 3); i++) t += ' ' + (await (await d.getPage(i)).getTextContent()).items.map(x => x.str).join(' ');
    d.destroy(); return t.replace(/\s+/g, ' ') } catch (e) { return '' }
}
const aB64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(b) });
// Una foto del celular se achica: se lee igual y sube rápido.
async function achicaArch(f) {
  if (esPdf(f)) return [f, 'application/pdf', '.pdf'];
  const i = await createImageBitmap(f), e = Math.min(1, 1800 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * e; c.height = i.height * e; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  return [await new Promise(r => c.toBlob(r, 'image/jpeg', .82)), 'image/jpeg', '.jpg'];
}
async function subeArchivo(f, nombre) { const [b, tipo, ext] = await achicaArch(f); return (await api('guardarArchivo', limpio(nombre).replace(/[\\/:*?"<>|]/g, '') + ext, await aB64(b), tipo)).url }
const abreArchivo = u => { if (/^https:\/\/(drive|docs)\.google\.com\//.test(u)) window.open(u, '_blank', 'noopener') };
const falla = e => toast(e.message === 'RED' ? 'Sin conexión: el archivo no se guardó. Intenta de nuevo.' : 'No se guardó: ' + e.message, 6000);

// ---------- Facturas ----------
const EMP = 'Inversiones M2 SpA', EMP_RUT = '781458279', DE_QUIEN = { ital: 'Ital Frenos', blue: 'Blue Express', otro: 'Otra' };
const MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function leeFactura(t) {
  const n = re => { const L = [...t.matchAll(re)]; return L.length ? num(L[L.length - 1][1]) : 0 }, o = { num: (/FACTURA\s+(?:NO\s+AFECTA\s+O\s+EXENTA\s+)?ELECTR[OÓ]NICA\s*N\D{0,4}(\d{1,10})/i.exec(t) || [])[1] || '' };
  const neto = n(/NETO\s*:?\s*\$?\s*(\d[\d.]*)/gi), iva = n(/I\.?V\.?A\.?\s*\(?\s*(?:19\s*%)?\s*\)?\s*:?\s*\$?\s*(\d[\d.]{3,})/gi), total = n(/\bTOTAL\s*:?\s*\$?\s*(\d[\d.]*)/gi);
  if (total && Math.abs(neto + iva - total) <= 2) Object.assign(o, { neto, iva, total }); // si no cuadra, lo escribe Charlie
  const a = /(\d{1,2})\s+(?:de\s+)?([a-z]{3})[a-z]*\s+(?:del?\s+)?(20\d\d)/i.exec(t), b = /\b(\d{1,2})[-\/](\d{1,2})[-\/](20\d\d)\b/.exec(t), M = a ? MES3.indexOf(a[2].toLowerCase()) + 1 : b ? Number(b[2]) : 0, x = a && M ? a : b;
  if (x && M >= 1 && M <= 12) o.f = `${x[3]}-${String(M).padStart(2, '0')}-${x[1].padStart(2, '0')}`;
  if (t.trim()) o.mio = t.replace(/[.\-\s]/g, '').includes(EMP_RUT);
  o.de = /ital\s*frenos/i.test(t) ? 'ital' : /blue\s*express/i.test(t) ? 'blue' : t.trim() ? '' : 'ital';
  return o;
}
let FACT = null;
async function facElige(f) {
  if (!f) return; toast('Leyendo la factura…'); const o = esPdf(f) ? leeFactura(await pdfTexto(f)) : {}; $('toast').classList.remove('on');
  FACT = { file: f, o, de: o.de || '', mio: o.mio };
  ventanaPed(`<div class="etqb ped"><p class="lab" style="margin-top:0">Factura de compra</p><div id="faO"></div>
   <div class="vg"><div class="f"><small>N° de factura</small><input id="faN" inputmode="numeric" autocomplete="off" value="${esc(o.num || '')}"></div><div class="f"><small>Fecha</small><input id="faF" type="date" value="${esc(o.f || hoyISO())}"></div></div>
   <div class="f"><small>Total con IVA</small><input id="faT" inputmode="numeric" autocomplete="off" placeholder="$0" value="${o.total ? fmt(o.total) : ''}" oninput="facIva()" onblur="this.value=num(this.value)?fmt(num(this.value)):''"></div><p class="arv" id="faI"></p>
   <button class="btn red" id="faB" onclick="facGuarda()">Guardar factura</button><button class="btn sl" style="color:var(--gris)" onclick="$('etqm').remove()">Cancelar</button></div>`); facOpc();
}
function facOpc() {
  const b = (on, t, fn) => `<button class="${on ? 'on' : ''}" onclick="${fn};facOpc()">${t}</button>`;
  $('faO').innerHTML = `<p class="arq">¿De quién es?</p><div class="opt aro">${Object.keys(DE_QUIEN).map(k => b(FACT.de === k, DE_QUIEN[k], `FACT.de='${k}'`)).join('')}</div><p class="arq">¿Está a nombre de ${EMP}?</p><div class="opt aro">${b(FACT.mio === true, 'Sí', 'FACT.mio=true')}${b(FACT.mio === false, 'No', 'FACT.mio=false')}</div>${FACT.o.mio === false ? '<p class="arno">No encontré el RUT de tu empresa en este archivo.</p>' : ''}`; facIva();
}
const facPartes = () => { const t = num($('faT').value), o = FACT.o; if (o.total === t) return [o.neto, o.iva, t]; const n = Math.round(t / (1 + IVA() / 100)); return [n, t - n, t] };
function facIva() { const [n, i] = facPartes(); $('faI').innerHTML = !i ? '' : FACT.mio === false ? 'No está a tu nombre: <b>no rebaja IVA</b>' : `IVA que rebaja: <b>${fmt(i)}</b>` }
async function facGuarda() {
  const [neto, iva, total] = facPartes(), n = $('faN').value.trim(), f = $('faF').value || hoyISO(), m = f.slice(0, 7); if (!FACT.de) return toast('Elige de quién es la factura'); if (FACT.mio == null) return toast('Marca si está a nombre de ' + EMP); if (!total) return toast('Escribe el total de la factura');
  if (n && facMeses().flatMap(facMes).some(x => x.num === n && x.de === FACT.de)) return toast('La factura N° ' + n + ' ya está guardada');
  const b = $('faB'); b.disabled = true; b.textContent = 'Guardando…';
  try { const id = Date.now().toString(36), url = await subeArchivo(FACT.file, `Factura ${DE_QUIEN[FACT.de]} ${n || id} ${f}`);
    facPon(m, [...facMes(m), { id, num: n, f, neto, iva, total, url, de: FACT.de, mio: FACT.mio }]); $('etqm').remove(); RMES = m; PINTA.facturas(); toast('Factura guardada') }
  catch (e) { b.disabled = false; b.textContent = 'Guardar factura'; falla(e) }
}
function facQuita(m, id) { if (!confirm('¿Quitar esta factura de la cuenta? El archivo sigue en tu Drive.')) return; facPon(m, facMes(m).filter(f => f.id !== id)); PINTA.facturas() }
const subir1 = (id, t, multi, fn) => `<label class="btn red arb">${svg('plus', 22)}${t}<input type="file" id="${id}" accept="application/pdf,image/*"${multi ? ' multiple' : ''} onchange="${fn};this.value=''"></label>`;
PINTA.facturas = () => {
  RMES = RMES || hoyISO().slice(0, 7); const m = RMES, L = facMes(m).sort((a, b) => a.f < b.f ? 1 : -1), suma = L.reduce((t, f) => t + (f.mio ? num(f.iva) : 0), 0);
  titulo('FACTURAS DE COMPRA', 'Gastos e IVA');
  $('view').innerHTML = `<div class="bd ctav">${mesHTML('facturas')}${subir1('faU', 'Subir factura', false, 'facElige(this.files[0])')}
  <div class="card cta">${L.length ? L.map(f => `<div class="arf"><div><b>${esc(DE_QUIEN[f.de] || 'Otra')}</b><small>N° ${esc(f.num || '—')} · ${dmy(f.f).slice(0, 5)}</small></div><span><b>${fmt(num(f.total))}</b><small>${f.mio ? 'IVA ' + fmt(num(f.iva)) : 'no rebaja IVA'}</small></span><button class="arp" onclick="abreArchivo('${esc(f.url)}')">Ver</button><button class="x" aria-label="Quitar" title="Quitar" onclick="facQuita('${m}','${esc(f.id)}')">✕</button></div>`).join('') : '<p class="empty">Todavía no hay facturas este mes</p>'}</div>
  <p class="hint">${suma ? `Estas facturas bajan tu IVA en <b>${fmt(suma)}</b>.` : `Pídelas a nombre de ${EMP}, RUT 78.145.827-9.`}</p></div>`;
};

// ---------- Órdenes de Blue ----------
let ORDB = [];
const ordVentas = () => COTS().filter(esBlue).sort((a, b) => b.venta.orden - a.venta.orden);
// A qué venta corresponde: por el N° de seguimiento; si no, por el nombre del cliente. Si calza más de una, elige Charlie.
function ordCalza(t) {
  const V = ordVentas(), T = norm(t), s = V.filter(c => segDe(c.venta) && t.includes(segDe(c.venta))); if (s.length === 1) return s[0].num;
  const n = V.filter(c => { const x = norm(limpio(c.venta.nombre || c.cliente)); return x.includes(' ') && T.includes(x) && !c.venta.ordenBlue }); return !s.length && n.length === 1 ? n[0].num : '';
}
const ordNum = t => { const S = [...new Set(t.match(/\b2\d{9}\b/g) || [])]; return S.length === 1 ? S[0] : '' };
async function ordElige(fs, n) {
  const F = [...fs]; if (!F.length) return; toast('Leyendo…'); ORDB = [];
  for (const f of F) { const t = esPdf(f) ? await pdfTexto(f) : ''; ORDB.push({ f, seg: ordNum(t), n: n || ordCalza(t) }) }
  $('toast').classList.remove('on'); const V = ordVentas();
  ventanaPed(`<div class="etqb ped"><p class="lab" style="margin-top:0">${F.length === 1 ? 'Orden de Blue' : F.length + ' órdenes de Blue'}</p>${ORDB.map((o, i) => `<div class="f"><small>${esc(o.f.name)}${o.seg ? ' · N° ' + esc(o.seg) : ''}</small><select data-ord="${i}"><option value="">Elige la venta</option>${V.map(c => `<option value="${c.num}"${c.num === o.n ? ' selected' : ''}>${esc(c.venta.orden)} · ${esc(nomLindo(limpio(c.venta.nombre || c.cliente) || 'Cliente'))}</option>`).join('')}</select></div>`).join('')}
   <button class="btn red" id="orB" onclick="ordGuarda()">Guardar</button><button class="btn sl" style="color:var(--gris)" onclick="$('etqm').remove()">Cancelar</button></div>`);
}
async function ordGuarda() {
  const S = [...document.querySelectorAll('[data-ord]')].map(e => Number(e.value)), b = $('orB'); if (S.some(x => !x)) return toast('Elige la venta de cada orden');
  if (new Set(S).size < S.length) return toast('Dos archivos quedaron en la misma venta');
  const pisa = S.filter(n => DB.r['cot/' + n].venta.ordenBlue).map(n => DB.r['cot/' + n].venta.orden); if (pisa.length && !confirm('La orden ' + pisa.join(', ') + ' ya tiene su archivo. ¿Cambiarlo?')) return;
  b.disabled = true; let ok = 0;
  try { for (const [i, n] of S.entries()) { if (ORDB[i].listo) continue; b.textContent = `Guardando ${i + 1} de ${S.length}…`; const c = DB.r['cot/' + n], url = await subeArchivo(ORDB[i].f, `Blue ${c.venta.orden} ${limpio(c.venta.nombre || c.cliente)}`);
      abrirNum(n); Q.venta.ordenBlue = { url, f: hoyISO() }; if (ORDB[i].seg && !segDe(Q.venta)) Q.venta.seguimiento = ORDB[i].seg; guardarQ(); ORDB[i].listo = true; ok++ }
    $('etqm').remove(); PINTA.ordenes(); toast(ok === 1 ? 'Orden guardada en su venta' : ok + ' órdenes guardadas') }
  catch (e) { b.disabled = false; b.textContent = 'Guardar'; falla(e) }
}
let OBUS = '';
PINTA.ordenes = () => {
  RMES = RMES || hoyISO().slice(0, 7); titulo('ÓRDENES DE BLUE', 'Gastos e IVA');
  $('view').innerHTML = `<div class="bd ctav">${mesHTML('ordenes')}${subir1('orU', 'Subir órdenes', true, 'ordElige(this.files)')}<input class="search" style="margin-top:10px" placeholder="Buscar cliente, orden o seguimiento" value="${esc(OBUS)}" oninput="OBUS=this.value;pintaOrd()"><div id="ol"></div></div>`; pintaOrd();
};
function pintaOrd() {
  const b = norm(OBUS.trim()), L = ordVentas().filter(c => b ? norm([c.venta.nombre || c.cliente, c.venta.orden, segDe(c.venta)].join(' ')).includes(b) : blueDia(c).slice(0, 7) === RMES);
  $('ol').innerHTML = `<div class="card cta">${L.map(c => { const V = c.venta, o = V.ordenBlue; return `<div class="arf"><div><b>${esc(nomLindo(limpio(V.nombre || c.cliente) || 'Cliente'))}</b><small>${dmy(blueDia(c)).slice(0, 5)} · orden ${esc(V.orden)}${segDe(V) ? '<br>N° ' + esc(segDe(V)) : ''}</small></div>${o ? `<button class="arp si" onclick="abreArchivo('${esc(o.url)}')">Abrir e imprimir</button>` : `<label class="arp">Subir orden<input type="file" accept="application/pdf,image/*" onchange="ordElige(this.files,${c.num});this.value=''"></label>`}</div>` }).join('') || `<p class="empty">${b ? 'No hay coincidencias' : 'Sin envíos por Blue este mes'}</p>`}</div>`;
}
