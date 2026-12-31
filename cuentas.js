'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Blue Express e IVA del mes (archivo agregado)
// - Vive en Finanzas, junto a Cuentas y Reporte del mes. Se arma solo con las ventas ya anotadas.
// - Blue Express: suma venta.envioCosto de lo que ya se envió por Blue. El repartidor (express y contra entrega) no entra.
// - IVA: el de todas las ventas del mes, con envío, menos el de las compras con factura. Es una estimación.
// - Se guarda en Ajustes de la planilla: "cuentas-resp" (las 3 respuestas) y "cuentas-AAAA-MM" (envíos pagados a Blue y otras facturas).
// =====================================================================
const CTA_K = 'cta/';
// Lo que espera subir manda; si no, lo último que llegó de la planilla.
function ctaLee(id) {
  const k = CTA_K + id; if (PEND[k]) return copia(PEND[k]);
  try { return JSON.parse((DB.r.aj || {})['cuentas-' + id] || '{}') } catch (e) { return {} }
}
{ const _s = subirUno; subirUno = async function (k, v) {
  if (!k.startsWith(CTA_K)) return _s(k, v);
  const d = copia(v); delete d.upd;
  const a = await api('guardarAjustes', { ['cuentas-' + k.slice(CTA_K.length)]: JSON.stringify(d) }); DB.r.aj = limpiaAj(a);
} }
const ctaGuarda = (id, d) => { guardar(CTA_K + id, d); if (VISTA === 'finanzas') PINTA.finanzas() };

// ---------- Blue Express ----------
// Una venta antigua sin forma de envío ni N° de seguimiento no se sabe si fue por Blue: no se cuenta.
const esBlue = c => esVenta(c) && llevaNum(c) && !!((c.despacho || {}).tipo || segDe(c.venta));
const blueMes = c => String((c.venta.avanceF && c.venta.avanceF.enviada) || c.venta.fecha).slice(0, 7);
const sinEnvio = V => V.envioCosto === '' || V.envioCosto == null;
function blueDe(m) {
  const L = COTS().filter(c => esBlue(c) && ['enviada', 'entregada'].includes(pasoDe(c)) && blueMes(c) === m).sort((a, b) => b.venta.orden - a.venta.orden);
  const pag = new Set(ctaLee(m).blue || []), suma = X => X.reduce((t, c) => t + num(c.venta.envioCosto), 0), debe = L.filter(c => !pag.has(c.num) && !sinEnvio(c.venta));
  return { L, pag, total: suma(L), debe, deuda: suma(debe), sin: L.filter(c => sinEnvio(c.venta)).length };
}

// ---------- IVA ----------
const ivaDentro = monto => Math.round(monto * IVA() / (100 + IVA())); // el IVA que trae un monto con IVA incluido
function ivaMes(m, V) {
  const R = ctaLee('resp'), B = blueDe(m), F = ctaLee(m).fac || [];
  const ventas = V.reduce((t, x) => t + x.T.ivaM, 0);
  const prov = R.prov === 'si' ? V.reduce((t, x) => t + Math.round(x.T.costo * IVA() / 100), 0) : 0;
  const blue = R.blue === 'si' ? ivaDentro(B.total) : 0, otras = F.reduce((t, f) => t + num(f.iva), 0);
  return { R, B, F, ventas, prov, blue, otras, saldo: ventas - prov - blue - otras, sin: V.filter(x => x.T.L.some(l => !l.costo)).length, listo: !!R.prov && !!R.blue };
}
// Con las dos respuestas sobre facturas, "IVA a apartar" es este mismo número en Finanzas, Ventas e Inicio: nunca dos distintos.
{ const _r = resumen; resumen = function (m) { const r = _r(m), I = ivaMes(m, r.V); r.I = I; if (I.listo) r.iva = Math.max(0, I.saldo); return r } }

// ---------- Pantalla ----------
let BVER = false, RVER = false;
const PREG = [['prov', '¿Tu proveedor te da factura?', [['si', 'Sí'], ['no', 'No']]], ['blue', '¿Blue Express te da factura?', [['si', 'Sí'], ['no', 'No']]], ['pago', '¿Cuándo le pagas a Blue?', [['acto', 'En cada envío'], ['junto', 'Todo junto después']]]];
function ctaResp(k, v) { const R = ctaLee('resp'); R[k] = v; if (PREG.every(p => R[p[0]])) RVER = false; ctaGuarda('resp', R) }
function preguntas(R) {
  const faltan = PREG.filter(p => !R[p[0]]), P = RVER ? PREG : faltan;
  if (!P.length) return `<p class="hint"><a class="ctl" onclick="RVER=true;PINTA.finanzas()">Cambiar mis respuestas sobre facturas y pago</a></p>`;
  return `<div class="card cta"><p class="lab">${RVER ? 'Tus respuestas' : 'Responde una sola vez'}</p>${P.map(([k, t, O]) => `<p class="ctq">${t}</p><div class="opt">${O.map(([v, n]) => `<button class="${R[k] === v ? 'on' : ''}" onclick="ctaResp('${k}','${v}')">${n}</button>`).join('')}</div>`).join('')}<p class="cts">Solo sirve la factura a nombre y RUT de tu empresa. La boleta no rebaja IVA.</p></div>`;
}
function bluePaga(m, n) {
  const B = blueDe(m), d = ctaLee(m), s = B.pag;
  if (n == null) B.debe.forEach(c => s.add(c.num)); else if (s.has(n)) s.delete(n); else s.add(n);
  d.blue = [...s]; ctaGuarda(m, d); if (n == null) toast('Anotado: Blue Express pagado');
}
function blueHTML(m, I) {
  const B = I.B, n = B.L.length, junto = I.R.pago === 'junto', mes = mesTxt(m).split(' ')[0].toLowerCase();
  const fila = c => { const V = c.venta, f = (V.avanceF && V.avanceF.enviada) || V.fecha, p = B.pag.has(c.num);
    return `<div class="ctf"><div><b>${esc(nomLindo(limpio(V.nombre || c.cliente) || 'Cliente'))}</b><small>${dmy(f).slice(0, 5)}${segDe(V) ? ' · ' + esc(segDe(V)) : ''}</small></div>${sinEnvio(V) ? `<button class="cpb" onclick="anotaCosto(${c.num})">Anotar costo</button>` : `<b>${fmt(num(V.envioCosto))}</b>`}${junto && !sinEnvio(V) ? `<button class="ctp${p ? ' ok' : ''}" onclick="bluePaga('${m}',${c.num})">${p ? '✓ Pagado' : 'Ya pagué'}</button>` : ''}</div>` };
  return `<div class="card cta"><p class="lab">Blue Express</p>
   <div class="ctg"><span>${junto ? (B.deuda ? 'Le debes a Blue' : 'Blue está al día') : I.R.pago ? 'Pagaste a Blue' : 'Tus envíos por Blue'}<small>${n} envío${n === 1 ? '' : 's'} en ${mes}${junto ? ' · total ' + fmt(B.total) : ''}</small></span><b>${fmt(junto ? B.deuda : B.total)}</b></div>
   ${B.sin ? `<p class="cts cpe"><b>${B.sin} envío${B.sin > 1 ? 's' : ''} sin costo anotado.</b></p>` : ''}
   ${junto && B.deuda ? `<button class="btn red" onclick="bluePaga('${m}')">Ya le pagué todo</button>` : ''}
   ${n ? `<button class="btn sl" onclick="BVER=!BVER;PINTA.finanzas()">${BVER ? 'Ocultar envíos' : 'Ver los envíos'}</button>${BVER ? B.L.map(fila).join('') : ''}` : ''}</div>`;
}
function ivaCardHTML(m, I) {
  const l = (t, v, k = '') => `<p class="ctl2 ${k}"><span>${t}</span><b>${v}</b></p>`, menos = v => '− ' + fmt(v), R = I.R, prox = mesTxt(mesMas(m, 1)).split(' ')[0].toLowerCase();
  return `<div class="card cta"><p class="lab">IVA del mes</p>
   <div class="ctg r"><span>${I.saldo < 0 ? 'IVA a tu favor' : 'Guarda para el SII'}<small>${I.saldo < 0 ? 'te sirve para el mes que viene' : 'se declara y paga en ' + prox}</small></span><b>${fmt(Math.abs(I.saldo))}</b></div>
   ${l('IVA de tus ventas', fmt(I.ventas))}${R.prov === 'si' ? l('Rebaja del proveedor', menos(I.prov)) : ''}${R.blue === 'si' ? l('Rebaja de Blue', menos(I.blue)) : ''}
   ${I.F.map(f => `<p class="ctl2"><span>${esc(f.nom || 'Otra factura')} <button class="x" aria-label="Quitar" title="Quitar" onclick="facQuita('${m}','${esc(f.id)}')">✕</button></span><b>${menos(num(f.iva))}</b></p>`).join('')}
   ${I.listo ? '' : `<p class="cts cpe"><b>Responde arriba si te dan factura: puede bajar.</b></p>`}${R.prov === 'si' && I.sin ? `<p class="cts cpe"><b>${I.sin} venta${I.sin > 1 ? 's' : ''} sin costo: al anotarlo, baja.</b></p>` : ''}
   <button class="btn sl" onclick="facNueva('${m}')">Agregar otra factura de compra</button>
   <p class="cts">Cálculo aproximado. Confírmalo con tu contador, que puede sumar otros pagos del mes.</p></div>`;
}
function facNueva(m) {
  ventanaPed(`<div class="etqb ped"><p class="lab" style="margin-top:0">Otra factura de compra</p><p class="cts">No anotes las del proveedor ni las de Blue: ya se cuentan solas.</p>
   <div class="f"><small>Qué compraste</small><input id="facN" autocomplete="off" placeholder="Ej: cajas para embalar"></div><div class="f"><small>Total de la factura, con IVA</small><input id="facM" inputmode="numeric" autocomplete="off" placeholder="$0" onblur="this.value=num(this.value)?fmt(num(this.value)):''"></div>
   <button class="btn red" onclick="facGuarda('${m}')">Guardar</button><button class="btn sl" style="color:var(--gris)" onclick="$('etqm').remove()">Cancelar</button></div>`); $('facN').focus();
}
function facGuarda(m) {
  const t = num($('facM').value); if (!t) return toast('Escribe el total de la factura');
  const d = ctaLee(m); d.fac = [...(d.fac || []), { id: Date.now().toString(36), nom: $('facN').value.trim(), total: t, iva: ivaDentro(t) }]; $('etqm').remove(); ctaGuarda(m, d); toast('Factura agregada');
}
function facQuita(m, id) { const d = ctaLee(m); d.fac = (d.fac || []).filter(f => f.id !== id); ctaGuarda(m, d) }
function pintaCta() {
  RMES = RMES || hoyISO().slice(0, 7); const m = RMES, I = resumen(m).I;
  titulo('FINANZAS', 'Blue Express e IVA · solo para ti');
  $('view').innerHTML = `<div class="bd vancha">${mesHTML('finanzas')}${verTabs()}${RVER || !(I.R.prov && I.R.blue && I.R.pago) ? preguntas(I.R) : ''}<div class="ctd">${blueHTML(m, I)}${ivaCardHTML(m, I)}</div>${!RVER && I.R.prov && I.R.blue && I.R.pago ? preguntas(I.R) : ''}</div>`;
}
{ const _p = PINTA.finanzas; PINTA.finanzas = () => FVER === 'cta' ? pintaCta() : _p() }
