'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Avisos al celular y al Mac (archivo agregado)
// - Ajustes > "Avisos en este equipo": activar, probar y quitar.
// - Los equipos que reciben avisos se guardan en la planilla (Ajustes > pushSubs).
// - El puente de la tienda avisa cuando entra un pedido web (Cloudflare manda el aviso).
// - Tocar un aviso de pedido abre "Tienda web" (?ir=lista&f=Web).
// En iPhone funciona con la app agregada a la pantalla de inicio (iOS 16.4 o más).
// =====================================================================
const PUSH_OK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const PUSH_SUBS = () => { try { return JSON.parse((DB.r.aj && DB.r.aj.pushSubs) || '[]') } catch (e) { return [] } };
const b64uBytes = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
const nombreEquipo = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC' : 'Equipo' };
async function miSub() { if (!PUSH_OK()) return null; const r = await navigator.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null }
async function guardaSubs(L) { const a = await api('guardarAjustes', { pushSubs: JSON.stringify(L) }); DB.r.aj = limpiaAj(a); LS.set('rs-datos', DB.r) }
async function avisosActivar() {
  const b = $('av_b'); const vuelve = () => { if (b) { b.disabled = false; b.textContent = 'ACTIVAR AVISOS EN ESTE EQUIPO' } };
  if (!PUSH_OK()) return toast(/iPhone|iPad/.test(navigator.userAgent) ? 'En el iPhone, primero agrega el cotizador a la pantalla de inicio (Compartir > Agregar a inicio) y ábrelo desde ese ícono.' : 'Este navegador no permite avisos.', 8000);
  if (b) { b.disabled = true; b.textContent = 'Activando…' }
  try {
    if ((await Notification.requestPermission()) !== 'granted') { vuelve(); return toast('No diste permiso. Puedes darlo en los ajustes de notificaciones del equipo.', 7000) }
    const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    const r = await fetch('/api/push/clave'); if (!r.ok) throw new Error('los avisos funcionan en la dirección nueva (ringsheim-cotizador.pages.dev)');
    const { clave } = await r.json();
    const s = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(clave) });
    const j = s.toJSON(); const L = PUSH_SUBS().filter(x => x.endpoint !== j.endpoint);
    L.push({ endpoint: j.endpoint, keys: j.keys, equipo: nombreEquipo(), desde: hoyISO() });
    await guardaSubs(L.slice(-10)); toast('Avisos activados en este ' + nombreEquipo() + '. Toca "Probar aviso".', 5000); pintaAvisos();
  } catch (e) { vuelve(); toast('No se pudo activar: ' + String(e.message || e).replace('SERV:', ''), 7000) }
}
async function avisosProbar() {
  try { const r = await fetch('/api/push/probar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: PIN, subs: PUSH_SUBS() }) });
    const d = await r.json(); if (!r.ok) throw new Error(d.error || r.status);
    if (d.vencidos && d.vencidos.length) await guardaSubs(PUSH_SUBS().filter(x => !d.vencidos.includes(x.endpoint)));
    toast(`Aviso enviado a ${d.enviados} de ${d.equipos} equipo(s). Debería llegarte en unos segundos.`, 6000); pintaAvisos();
  } catch (e) { toast('No se pudo probar: ' + e.message, 6000) }
}
async function avisosQuitar(endpoint) { const s = await miSub(); if (s && s.endpoint === endpoint) await s.unsubscribe().catch(() => {});
  try { await guardaSubs(PUSH_SUBS().filter(x => x.endpoint !== endpoint)); toast('Ese equipo ya no recibe avisos') } catch (e) { toast('No se pudo: ' + e.message) } pintaAvisos() }
async function pintaAvisos() {
  const el = $('avbox'); if (!el) return; const L = PUSH_SUBS(); let mio = null; try { mio = await miSub() } catch (e) {}
  const aqui = !!(mio && L.some(x => x.endpoint === mio.endpoint));
  el.innerHTML = `<div class="dtsw" style="display:block"><b>Avisos al celular y al Mac</b><small style="display:block">Te avisa al instante cuando entra un pedido de la tienda, aunque la app esté cerrada. Tocas el aviso y se abre el pedido.</small></div>
  ${L.length ? `<table class="tb"><tbody>${L.map((x, i) => `<tr><td>${esc(x.equipo || 'Equipo')}${mio && mio.endpoint === x.endpoint ? ' <b>(este)</b>' : ''}<br><small style="color:#7a7e84">desde ${esc(dmy(x.desde))}</small></td><td style="width:90px;text-align:right"><button class="sw no" onclick="avisosQuitar(PUSH_SUBS()[${i}].endpoint)">Quitar</button></td></tr>`).join('')}</tbody></table>` : '<p class="hint" style="text-align:left">Ningún equipo recibe avisos todavía.</p>'}
  ${aqui ? '' : `<button class="btn red" id="av_b" onclick="avisosActivar()">ACTIVAR AVISOS EN ESTE EQUIPO</button>`}
  ${L.length ? `<button class="btn sl" style="margin-top:8px" onclick="avisosProbar()">Probar aviso</button>` : ''}
  ${/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone ? '<p class="hint" style="text-align:left">En el iPhone, abre el cotizador desde su ícono en la pantalla de inicio para activar los avisos.</p>' : ''}`;
}
{ const _aj = PINTA.ajustes; PINTA.ajustes = () => { _aj(); const lab = [...document.querySelectorAll('#view .lab')].find(x => x.textContent === 'Este equipo');
  if (lab) lab.insertAdjacentHTML('beforebegin', '<p class="lab">Avisos</p><div id="avbox"></div>'); pintaAvisos() } }
// Al tocar un aviso: abre la pantalla que dice el aviso.
function irDesdeAviso(u) { try { const p = new URL(u, location.href).searchParams; const v = p.get('ir'), f = p.get('f'); if (!v || !PINTA[v]) return;
  // Los avisos de pedidos y carros apuntan a la lista: ahora viven en "Tienda web".
  if (v === 'lista' && (f === 'Web' || f === 'Carros' || (f === 'Pendientes' && PWNUEVOS().length))) return ir('web');
  if (v === 'lista' && f === 'Vendida') return ir('ventas');
  if (f) FILTRO = f; ir(v) } catch (e) {} }
if (PUSH_OK()) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.tipo === 'aviso') { if (typeof bajarTienda === 'function') bajarTienda().then(() => irDesdeAviso(e.data.url)); else irDesdeAviso(e.data.url) } });
if (new URLSearchParams(location.search).get('ir')) { const u = location.href; history.replaceState(null, '', location.pathname); setTimeout(() => irDesdeAviso(u), 300); if (typeof bajarTienda === 'function') bajarTienda().then(() => irDesdeAviso(u)) }
if (VISTA === 'ajustes') PINTA.ajustes();
