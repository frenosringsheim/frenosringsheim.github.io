'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Varias ventanas y cotización sin terminar (archivo agregado, va al final)
// - Catálogo se abre dentro de la app. En el computador, con ↗ se abre en su propia ventana, que muestra solo el catálogo (SOLO).
//   Con Cmd/Ctrl + clic, cualquier sección del menú se abre aparte.
// - Lo que estás cotizando se guarda solo en este equipo mientras escribes: si sales, recargas o cierras, aparece "Sin terminar" para seguir.
// - Lo que guarda una ventana aparece en las otras. La parte que evita que se pisen está en app.js (junta, turno, cambioAfuera).
// =====================================================================
document.head.insertAdjacentHTML('beforeend', `<style>
.menu a{text-decoration:none}
#borr:empty{display:none}#borr{padding:10px 16px 0}
.brr{display:flex;align-items:center;gap:8px;background:#fff6e0;border:1px solid #f0d58c;border-radius:10px;padding:8px 8px 8px 12px;margin-bottom:6px}
.brr div{flex:1;min-width:0;font-size:14px;font-weight:600;overflow-wrap:anywhere}.brr small{display:block;font-size:12px;font-weight:600;color:#7a5600}
.brr button{border:0;border-radius:8px;background:var(--rojo);color:#fff;font:700 14px Barlow,sans-serif;padding:10px 14px;cursor:pointer}.brr button.des{background:none;color:#7a5600;padding:10px}
body.inicio #borr{padding-top:calc(10px + env(safe-area-inset-top))}
.menu .apt{font:700 16px Barlow;font-style:normal;padding:2px 7px;margin:-2px -4px -2px 0;border-radius:6px}.menu .apt:hover{background:rgba(0,0,0,.1)}
body.solocat .menu,body.solocat .nav,body.solocat .tgear,body.solocat .sincat{display:none}body.solocat .top img.ic{display:block}body.solocat .main{padding-bottom:20px}
@media(min-width:900px){#borr{padding:12px 24px 0}}
</style>`);
document.getElementById('view').insertAdjacentHTML('beforebegin', '<div id="borr"></div>');

// ---------- Ventanas ----------
const nid = () => [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('');
const VEN = nid();                       // esta ventana
let VIVAS = new Set([VEN]), VCAT = null; // ventanas abiertas ahora · ventana del catálogo
if (navigator.locks) navigator.locks.request('rs-ven-' + VEN, () => new Promise(() => {})).catch(() => {});
async function verVivas() {
  let L = []; try { L = (await navigator.locks.query()).held.map(x => x.name).filter(n => n.startsWith('rs-ven-')).map(n => n.slice(7)) } catch (e) {}
  VIVAS = new Set(L.concat(VEN));
}
const enPC = () => matchMedia('(pointer:fine) and (min-width:900px)').matches;
const enCat = v => v === 'catalogo' || v === 'catficha';
// Ventana que muestra solo el catálogo.
let SOLO = false;
function ponSolo(si) { SOLO = si; document.body.classList.toggle('solocat', si); const b = $('tback'); if (si && VISTA === 'catalogo' && b && !catPaso()) b.style.display = 'none' }
// Si ya está abierta solo la trae adelante, con lo que tenías buscado. Devuelve false si el navegador la bloqueó.
function abreCat() {
  if (VCAT && !VCAT.closed) { VCAT.focus(); return true }
  const w = Math.min(1040, screen.availWidth), h = Math.min(860, screen.availHeight);
  VCAT = window.open('?v=catalogo', 'rs-catalogo', `popup,width=${w},height=${h},left=${(screen.availLeft || 0) + screen.availWidth - w},top=${screen.availTop || 0}`);
  return !!VCAT;
}
function aparteCat() { if (!abreCat()) { toast('Tu navegador bloqueó la ventana. Permítela para este sitio; por ahora lo abro aquí.', 6000); if (!enCat(VISTA)) ir('catalogo') } }
{ const _v = volver; volver = function () { if (VISTA === 'catalogo' && catAtras()) return; const f = VISTA === 'catficha'; _v(); if (f && VISTA === 'catalogo') scrollTo(0, CATY) } }
// La cotización que quedó a medio hacer en esta ventana.
const borrCat = () => SOLO ? null : listaB().find(d => d.win === VEN) || null;
function agregaB(id, cod) { seguirB(id); recibeCod(cod) }
// "Cotizar este código" desde la ventana del catálogo: el código va a la ventana de la cotización, sin borrar lo que hay en ella.
function recibeCod(cod) {
  if (VISTA === 'editar' && $('eCod')) { $('eCod').value = cod; bqBuscar('e', cod, true); $('eCod').closest('.card').scrollIntoView({ block: 'start' }); scrollBy(0, -110) }
  else if (VISTA === 'cotizar' && $('pCod') && !bqEsCarrito($('pTxt').value)) { $('pCod').value = [$('pCod').value.trim(), cod].filter(Boolean).join(' '); bqCambio(1) }
  else _cotizarCod(cod);
  pronto(); toast(cod + ' listo: elige las calidades', 4000);
}
const _cotizarCod = cotizarCod;
cotizarCod = function (cod) {
  if (!SOLO) return _cotizarCod(cod);
  let o = null; try { o = window.opener && !window.opener.closed && window.opener.recibeCod ? window.opener : null } catch (e) {}
  if (o) { o.recibeCod(cod); o.focus(); toast(cod + ' quedó en tu cotización: elige ahí las calidades', 5000) }
  else window.open('?v=cotizar&cod=' + encodeURIComponent(cod), '_blank');
};
// Con Cmd, Ctrl o Shift el navegador abre el enlace aparte.
function irMenu(e, k) { if (e.metaKey || e.ctrlKey || e.shiftKey) return true; ir(k); return false }

// ---------- Cotización sin terminar ----------
// Una clave por borrador, para que dos ventanas no se pisen: {id, win, t, q} (Revisar cotización) o {id, win, t, f, user} (Nueva cotización).
const BP = 'rs-borr-', B_DIAS = 7, CAMPOS_F = ['pPat', 'pCli', 'pTel', 'pCod', 'pTxt'];
const leeB = id => LS.get(BP + id, null), borraB = id => { try { localStorage.removeItem(BP + id) } catch (e) {} };
function listaB() {
  const L = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(BP)) { const d = LS.get(k, null); if (d) L.push(d) } }
  L.filter(d => Date.now() - d.t > B_DIAS * 864e5).forEach(d => borraB(d.id));
  return L.filter(d => Date.now() - d.t <= B_DIAS * 864e5 && (d.win === VEN || !VIVAS.has(d.win))).sort((a, b) => b.t - a.t);
}
let EQ = null, EID = '', EBASE = '', FID = '', SIGUE = null, BT = 0;
// Lo que anota la app sola al guardar no cuenta como cambio tuyo.
const firmaQ = q => JSON.stringify(Object.assign({}, q, { upd: 0, enPlanilla: 0, srvAct: 0 }));
const conAlgo = q => !!q.num || q.grupos.some(g => g.opciones.some(o => o.nombre || o.precio)) || !!(vehTxt(q.vehiculo) || q.vehiculo.patente || q.cliente || q.telefono);
// Si otra ventana siguió este mismo borrador, el de aquí pasa a ser otro.
const miId = id => { const d = leeB(id); return d && d.win !== VEN ? nid() : id };
function guardaB() {
  clearTimeout(BT);
  if (VISTA === 'editar' && Q && Q === EQ) { EID = miId(EID);
    if (conAlgo(Q) && firmaQ(Q) !== EBASE) LS.set(BP + EID, { id: EID, win: VEN, t: Date.now(), q: Q }); else borraB(EID) }
  else if (VISTA === 'cotizar' && $('pTxt')) { FID = miId(FID); const f = {}; CAMPOS_F.forEach(k => { f[k] = $(k) ? $(k).value : '' });
    if (Object.values(f).some(x => x.trim())) LS.set(BP + FID, { id: FID, win: VEN, t: Date.now(), f, user: BQS.c && BQS.c.user || {} }); else borraB(FID) }
}
const pronto = () => { if (VISTA === 'editar' || VISTA === 'cotizar') { clearTimeout(BT); BT = setTimeout(guardaB, 400) } };
['input', 'change', 'click'].forEach(e => document.addEventListener(e, pronto));
window.addEventListener('pagehide', guardaB);
document.addEventListener('visibilitychange', () => { if (document.hidden) guardaB(); else pintaB() });

{ const _e = PINTA.editar; PINTA.editar = () => {
  const otra = Q !== EQ, d = SIGUE; if (otra) { EQ = Q; EID = d ? d.id : nid(); SIGUE = null }
  _e();
  // Abrir una guardada, un pedido o un carro sin cambiar nada no deja borrador.
  if (otra) EBASE = !d && (Q.num || Q.pedidoWeb || Q.carroWeb) ? firmaQ(Q) : '';
} }
{ const _c = PINTA.cotizar; PINTA.cotizar = () => {
  _c(); const d = SIGUE; SIGUE = null; FID = d ? d.id : nid(); if (!d) return;
  CAMPOS_F.forEach(k => { if ($(k)) $(k).value = d.f[k] || '' }); BQS.c = { user: d.user || {} };
  if (bqTexto().trim()) { bqCambio(1); if ($('pPat')) $('pPat').value = d.f.pPat || '' }
} }
// Al guardarla o pasar al paso siguiente, el borrador ya no hace falta.
{ const _l = listo; listo = function () { const id = EID; _l(); if (VISTA === 'vista') { clearTimeout(BT); borraB(id); EQ = null; pintaB() } } }
{ const _a = armar; armar = function () { const id = FID; _a(); if (VISTA === 'editar') borraB(id) } }
{ const _m = aMano; aMano = function () { const id = FID; _m(); if (VISTA === 'editar') borraB(id) } }
{ const _ir = ir; ir = function (v, atras) {
  guardaB();
  // "← Volver" a Nueva cotización devuelve lo que estabas escribiendo.
  if (v === 'cotizar' && atras && !SIGUE) { const d = leeB(FID); if (d && d.f && d.win === VEN) SIGUE = d }
  // Desde el menú el catálogo parte del comienzo; con "← Volver" queda donde estabas.
  if (v === 'catalogo' && !atras) CATB = CATT = CATM = CATP = CATA = '';
  _ir(v, atras); if (SOLO) ponSolo(enCat(v)); pintaB();
} }
function seguirB(id) {
  const d = leeB(id); if (!d) return pintaB();
  guardaB(); d.win = VEN; d.t = Date.now(); LS.set(BP + id, d); SIGUE = d;
  if (d.q) { Q = d.q; EQ = null; BQS.e = { user: {} }; ir('editar') } else ir('cotizar');
}
function descartaB(id) { if (!confirm('¿Descartar esta cotización sin terminar?')) return; borraB(id); if (id === EID) EQ = Q = null; pintaB() }
function textoB(d) {
  if (d.f) return [d.f.pCod.toUpperCase(), d.f.pCli, d.f.pPat.toUpperCase(), d.f.pTxt.trim().split('\n')[0].slice(0, 60)].map(x => x.trim()).filter(Boolean).join(' · ') || d.f.pTel;
  const q = d.q; return [q.num ? 'N° ' + q.num : '', vehTxt(q.vehiculo) || q.vehiculo.patente, q.cliente].filter(Boolean).join(' · ') || 'Sin vehículo ni cliente';
}
async function pintaB() {
  await verVivas(); const el = $('borr'); if (!el) return;
  if (['editar', 'vista', 'venta', 'comprobante'].includes(VISTA)) { el.innerHTML = ''; return }
  let L = listaB(); if (VISTA === 'cotizar') L = L.filter(d => d.id !== FID);
  // En Inicio, Cotizar y Cotizaciones van todas; en el resto, solo la última que hiciste en esta ventana.
  if (!['inicio', 'cotizar', 'lista'].includes(VISTA)) L = L.filter(d => d.win === VEN).slice(0, 1);
  el.innerHTML = L.map(d => `<div class="brr"><div><small>${d.q && d.q.num ? 'Cambios sin guardar' : 'Cotización sin terminar'}</small>${esc(textoB(d))}</div><button onclick="seguirB('${d.id}')">Seguir</button><button class="des" aria-label="Descartar" title="Descartar" onclick="descartaB('${d.id}')">✕</button></div>`).join('');
}

// ---------- Lo que guarda otra ventana ----------
window.addEventListener('storage', e => {
  if (!e.key) return;
  if (e.key.startsWith(BP)) return void pintaB();
  if (e.key === 'rs-pend') { if (POK) PEND = LS.get('rs-pend', {}); return }
  if (e.key !== 'rs-datos') return;
  const a = LS.get('rs-datos', {}), num0 = x => Number(x && x.upd || 0);
  if (POK) PEND = LS.get('rs-pend', {});
  for (const k in a) if (!DB.r[k] || num0(a[k]) > num0(DB.r[k]) || (!BAJANDO && num0(a[k]) === num0(DB.r[k]))) DB.r[k] = a[k];
  if (!BAJANDO) for (const k of Object.keys(DB.r)) if (!(k in a) && !PEND[k]) delete DB.r[k];
  menus(); if (['inicio', 'lista', 'web', 'ventas', 'clientes'].includes(VISTA)) { const y = scrollY; PINTA[VISTA](); scrollTo(0, y) }
  if (VISTA === 'cotizar') titulo('NUEVA COTIZACIÓN', 'N° ' + sigCot() + ' · ' + dmy(hoyISO()));
});

// ---------- Al abrir ----------
// ?v=catalogo abre esa sección. La dirección se conserva: si recargas esa ventana, vuelve a lo mismo.
{ const v = new URLSearchParams(location.search).get('v');
  if (v && v !== 'inicio' && MENU.some(m => m[0] === v)) { VISTA = enCat(v) ? 'catalogo' : VISTA; ir(v);
    if (v === 'catalogo') { ponSolo(true); document.title = 'Catálogo · Ringsheim' }
    const cod = new URLSearchParams(location.search).get('cod'); if (v === 'cotizar' && cod) { history.replaceState(null, '', '?v=cotizar'); recibeCod(cod) } }
  else menus(); }
pintaB(); setTimeout(pintaB, 1500);
