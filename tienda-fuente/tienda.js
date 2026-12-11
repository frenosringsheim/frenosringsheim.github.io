// Frenos Ringsheim · tienda. Carro, búsqueda y pedido por WhatsApp.
(function () {
const { esc, clp, norm, pic, waUrl, prepara, vehiculos, calza, card, busca } = RS;
// Enlace del puente (Apps Script "Frenos Ringsheim – Tienda"). Vacío = la tienda funciona solo con WhatsApp.
const PUENTE = window.PUENTE || '';
// Catálogo: el que venía al armar la página, o el último que llegó de la planilla (guardado en este equipo), si es más nuevo.
const guardado = (() => { try { const g = JSON.parse(localStorage.getItem('rs-cat') || 'null'); return g && g.t > (window.CATT || 0) && Array.isArray(g.data) ? g.data : null } catch (x) { return null } })();
const conExtra = L => L.concat((window.EXTRA || []).filter(e => !L.some(x => x.cod === e.cod)));
let P = prepara(guardado ? conExtra(guardado) : window.CAT || []);
if (guardado) { const base = new Set(prepara(window.CAT || []).map(p => p.id)); P.forEach(p => { if (!base.has(p.id)) p.url = 'producto/ver#' + encodeURIComponent(p.id) }) }
const R = document.body.dataset.r || '';
const $ = id => document.getElementById(id);
let cart = {}; try { cart = JSON.parse(localStorage.getItem('rs-carro2') || '{}') } catch (e) {}
let q = '', fv = null;
const save = () => { try { localStorage.setItem('rs-carro2', JSON.stringify(cart)) } catch (e) {} };

// Al abrir los archivos en el computador (sin internet) los enlaces necesitan ".html".
function arreglaEnlaces(el) {
  if (location.protocol !== 'file:' && !document.body.dataset.ext) return;
  el.querySelectorAll('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (/^(https?:|mailto:|#)/.test(h) || a.dataset.ok) return;
    const [p, hash] = h.split('#');
    let n = p;
    if (n === '' || n.endsWith('/')) n += 'index.html'; else if (!/\.\w+$/.test(n)) n += '.html';
    a.setAttribute('href', n + (hash ? '#' + hash : '')); a.dataset.ok = 1;
  });
}

// ---------- portada, categorías y búsqueda ----------
const POR = RS.POR; let ver = POR;
const lst = () => $('lst');
function lista() {
  const l = lst();
  if (l) { // página de categoría
    const val = id => ($(id) || {}).value || '';
    let L = P.filter(p => p.categoria === l.dataset.cat);
    const ma = val('lma'), mo = val('lmo'), ci = val('lci'), an = val('lan'), po = val('lpo'), ca = val('lca'), or = val('lor');
    if (ma && mo) L = unoPorCodigo(L.filter(p => calza(p, { ma, mo, ci, an }))); else if (ma) L = unoPorCodigo(L.filter(p => (p.compat || []).some(c => c[0] === ma)));
    if (po) L = L.filter(p => p.posicion === po);
    if (ca) L = L.filter(p => p.calidades.some(c => c.marca === ca));
    const pr = p => ca ? p.calidades.find(c => c.marca === ca).precio : p.precio;
    if (or === 'menor') L.sort((a, b) => pr(a) - pr(b)); else if (or === 'mayor') L.sort((a, b) => pr(b) - pr(a));
    else L.sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0));
    return L;
  }
  if (!q && !fv) return RS.destacados(P);
  let L = [...P].sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0));
  const mq = marcaQ();
  if (mq) return L.filter(p => p.calidades.some(c => norm(c.marca) === mq));
  if (q) { const t = norm(q).split(/\s+/); L = L.filter(p => { const h = norm([p.marca, p.cod, p.nombre, p.veh, p.titulo, RS.vehTxt(p.compat), RS.CATS[p.categoria]].join(' ')); return t.every(x => h.includes(x) || (/^(19|20)\d\d$/.test(x) && (p.compat || []).some(([, , d, hh]) => d && +x >= d && +x <= (hh || 9999)))) }) }
  if (fv) L = unoPorCodigo(L.filter(p => calza(p, fv)));
  return L;
}
// Si lo buscado es una calidad exacta (ej. "Brembo", "GTX"), se filtra por ella y se muestra primero.
function marcaQ() { const n = norm(q || '').trim(); return n && P.some(p => p.calidades.some(c => norm(c.marca) === n)) ? n : '' }
const pref = () => lst() ? (($('lca') || {}).value || '') : marcaQ();
function pintaGrid() {
  const g = $('grid'); if (!g || !$('pag')) return;
  const L = lista(), l = lst(), busc = !l && (q || fv);
  guardaEstado();
  const V = l || busc ? L.slice(0, ver) : L;
  g.innerHTML = L.length ? V.map(p => card(p, R, pref())).join('') : `<p class="empty" style="grid-column:1/-1">${q || fv || l ? 'No encontramos productos con esa búsqueda.' : 'Pronto tendremos productos.'}</p>`;
  $('pag').innerHTML = (l || busc) && L.length > ver ? `<button class="btn gh more" type="button" id="vmas">Ver ${Math.min(POR, L.length - ver)} más</button>` : '';
  if (l) $('cnt').textContent = L.length ? `Mostrando ${Math.min(ver, L.length)} de ${L.length}` : '';
  else {
    $('gt').textContent = fv ? `Para ${fv.ma} ${fv.mo} ${fv.ci || ''} ${fv.an || ''}`.replace(/\s+/g, ' ').trim() : q ? `Resultados para "${q}"` : 'Productos destacados';
    const f = $('filt'); f.hidden = !busc; f.innerHTML = busc ? `${L.length} producto${L.length === 1 ? '' : 's'} · <button type="button" id="limpia">Volver a destacados</button>` : '';
    const vt = $('vertodo'); if (vt) vt.hidden = !!busc;
  }
  // El bloque "Hablar con un asesor" lleva lo que buscaba el cliente.
  const ak = document.querySelector('#productos .ask a, #lst ~ .ask a'); if (ak && busc) ak.href = waUrl(L.length ? 'Hola, busco un repuesto de frenos. Mi patente es: ' : 'Hola, busco: ' + (q || `${fv.ma} ${fv.mo} ${fv.ci || ''} ${fv.an || ''}`.replace(/\s+/g, ' ').trim()) + '. Mi patente es: ');
  arreglaEnlaces(g);
}
// Recuerda la búsqueda y los filtros, para que "Volver" deje todo como estaba.
const EKEY = 'rs-estado:' + location.pathname;
function guardaEstado() {
  try {
    const l = lst();
    const e = l ? { f: ['lma', 'lmo', 'lci', 'lan', 'lpo', 'lca', 'lor'].map(id => ($(id) || {}).value || ''), ver, y: window.scrollY } : { q, fv, ver, y: window.scrollY };
    sessionStorage.setItem(EKEY, JSON.stringify(e));
  } catch (x) {}
}
window.addEventListener('pagehide', () => { if ($('grid') && $('pag')) guardaEstado() });
document.addEventListener('click', e => { if (e.target.closest('#grid a') && $('pag')) guardaEstado() }, true);
function recupera() {
  let e = null; try { e = JSON.parse(sessionStorage.getItem(EKEY) || 'null') } catch (x) {}
  if (!e) return false;
  const l = lst();
  if (l && e.f) {
    if (e.f.length < 7) return false;
    const [ma, mo, ci, an, po, ca, or] = e.f, set = (id, v) => { const el = $(id); if (el && v) { el.value = v; if (el.onchange && /lma|lmo|lci/.test(id)) el.onchange() } };
    set('lma', ma); set('lmo', mo); set('lci', ci); set('lan', an); set('lpo', po); set('lca', ca); set('lor', or);
  } else if (!l) { q = e.q || ''; fv = e.fv || null; if ($('q')) $('q').value = q }
  ver = e.ver || POR; if (e.y) setTimeout(() => window.scrollTo(0, e.y), 60); return !!(l ? e.f.some(Boolean) || ver > POR : q || fv);
}
// Una tarjeta por código: un mismo repuesto puede servir a varias versiones del mismo modelo.
function unoPorCodigo(L) { const ya = new Set(); return L.filter(p => !ya.has(p.cod) && ya.add(p.cod)) }
// Marca → Modelo → Cilindrada → Año.
function autoSelects(ma, mo, ci, an, L) {
  const V = vehiculos(L), cambio = () => { if (lst()) { ver = POR; pintaGrid() } };
  const anios = r => { let o = '<option value="">Año</option>'; if (r) for (let y = r.h; y >= r.d; y--) o += `<option>${y}</option>`; an.innerHTML = o; an.disabled = !r };
  ma.onchange = () => {
    mo.innerHTML = '<option value="">Modelo</option>' + (ma.value && V[ma.value] ? Object.keys(V[ma.value]).sort((a, b) => a.localeCompare(b)).map(m => `<option>${esc(m)}</option>`).join('') : '');
    mo.disabled = !ma.value; ci.innerHTML = '<option value="">Cilindrada</option>'; ci.disabled = true; anios(null); cambio() };
  mo.onchange = () => {
    const x = mo.value && V[ma.value] && V[ma.value][mo.value], cs = x ? Object.keys(x.ci).sort(RS.ordenCi) : [];
    ci.innerHTML = `<option value="">${cs.length ? 'Cilindrada: todas' : 'Cilindrada'}</option>` + cs.map(c => `<option>${esc(c)}</option>`).join('');
    ci.disabled = !cs.length; anios(x); cambio() };
  ci.onchange = () => { const x = V[ma.value] && V[ma.value][mo.value]; anios(x && (ci.value ? x.ci[ci.value] : x)); cambio() };
  if (lst()) an.onchange = cambio;
}
function iniciaPortada() {
  const l = lst();
  if (l) {
    if ($('lma')) autoSelects($('lma'), $('lmo'), $('lci'), $('lan'), P.filter(p => p.categoria === l.dataset.cat));
    ['lpo', 'lca', 'lor'].forEach(id => { if ($(id)) $(id).onchange = () => { ver = POR; pintaGrid() } });
    if (recupera()) pintaGrid();
    return;
  }
  const ma = $('fma'), mo = $('fmo'), ci = $('fci'), an = $('fan'); if (!ma) return;
  autoSelects(ma, mo, ci, an, P);
  $('finder').onsubmit = e => { e.preventDefault(); if (!ma.value || !mo.value) { toast('Elige marca y modelo'); return } fv = { ma: ma.value, mo: mo.value, ci: ci.value, an: an.value }; q = ''; ver = POR; pintaGrid(); $('productos').scrollIntoView({ behavior: 'smooth' }) };
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('cat-') && RS.CATSLUG[h.slice(4)]) { location.replace((R || './') + RS.CATSLUG[h.slice(4)] + (location.protocol === 'file:' || document.body.dataset.ext ? '.html' : '')); return }
  if (h.startsWith('buscar-')) { q = h.slice(7); $('q').value = q; pintaGrid(); setTimeout(() => $('productos').scrollIntoView(), 0) }
  else if (recupera()) pintaGrid();
}

// ---------- carro (cada línea = código + calidad) ----------
function add(k, n = 1) { if (!busca(P, k)) return; cart[k] = (cart[k] || 0) + n; save(); pintaCarro(); avisoAgregado() }
// Agregar al carro: se queda en la página, avisa con "Ver carro" y el contador del carro salta.
function avisoAgregado() { const e = $('toast'); e.innerHTML = '✓ Agregado al carro <button type="button" id="vercarro">Ver carro</button>'; e.classList.add('on', 'conb'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on', 'conb'), 3200);
  $('vercarro').onclick = () => { e.classList.remove('on', 'conb'); abre(true) };
  const b = $('cartb'); if (b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump') } }
// pu = precio por unidad que se cobra. El líquido baja 10% solo si en el carro hay pastillas (las pastillas no cambian).
function lineas() {
  const L = Object.keys(cart).filter(k => cart[k] > 0).map(k => Object.assign({ k, n: cart[k] }, busca(P, k))).filter(x => x.p);
  const hayPast = L.some(x => x.p.categoria === 'pastillas');
  L.forEach(x => { x.dsc = hayPast && x.p.categoria === 'liquido' && x.c.precio > 0; x.pu = x.dsc ? RS.conDesc(x.c.precio) : x.c.precio });
  return L;
}
const ultimo = () => { try { return JSON.parse(localStorage.getItem('rs-ultimo') || 'null') } catch (e) { return null } };
// Computador: después de confirmar, el carro muestra un QR (para mandarlo desde el celular) y el botón para abrir WhatsApp aquí.
let enviado = null;
// Nombre en el carro y en WhatsApp: sin "(par)" y con el auto y sus años. Ej.: "Discos de freno delanteros para Honda Pilot 2009 en adelante".
const nomCarro = p => RS.sinPar(p.nombre) + (p.auto ? ' para ' + p.veh : '');
const esPC = () => window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches && window.innerWidth >= 900;
function cargaQR(fn) { if (window.qrcode) return fn(); const sc = document.createElement('script'); sc.src = R + 'qr.js'; sc.onload = fn; document.head.appendChild(sc) }
function qrSvg(url) {
  let q; try { q = qrcode(0, 'H'); q.addData(url); q.make() } catch (e) { q = null }
  const logo = q && q.getModuleCount() <= 77; // con logo solo si el código no queda muy denso
  if (!logo) { q = qrcode(0, 'M'); q.addData(url); q.make() }
  return `<div class="qrw">${q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}${logo ? `<img src="${R}img/qr-logo.webp" alt="" width="56" height="56">` : ''}</div>`;
}
function pintaEnviado() {
  const E = enviado;
  $('cn').textContent = 0;
  $('dl').innerHTML = E.L.map(({ n, nom, marca, cod, sub, foto, par }) => `<div class="it">${foto}<div><b>${esc(nom)}</b><small>${esc(marca)} · Código ${esc(cod)} · ${n} ${par ? (n > 1 ? 'pares' : 'par') : 'u.'}</small></div><div class="p">${clp(sub)}</div></div>`).join('');
  $('df').innerHTML = `<div class="tot"><span>Total</span><span>${clp(E.total)}</span></div>
  <div class="qrbox"><b class="cond">✓ ${E.num ? 'Pedido N° ' + esc(E.num) + ' recibido' : 'Tu pedido está listo'}</b>
   <p>Escanea este código con la cámara de tu celular. Se abrirá WhatsApp con tu pedido listo para enviar.</p>
   <div id="qrc"></div>
   <small>${E.multi ? 'Patentes' : 'Patente'} ${esc(E.ptTxt)} · Total ${clp(E.total)}</small>
   <div class="o">o si tienes WhatsApp en este computador</div>
   <a class="btn wa" href="${esc(E.wa)}" target="_blank" rel="noopener">${RS.waIco(20)} Abrir WhatsApp aquí</a></div>`;
  cargaQR(() => { const c = $('qrc'); if (c) c.innerHTML = qrSvg(E.qr) });
}
// Agrupa el carro por auto. Si hay repuestos de más de un auto, se pide una patente por auto.
function grupos(L) { const G = [], m = {}; L.forEach(x => { const k = x.p.vehNom || ''; if (!m[k]) { m[k] = { k, veh: x.p.auto ? x.p.veh : '', L: [] }; G.push(m[k]) } m[k].L.push(x) }); return G }
const limpiaPt = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const verPt = v => limpiaPt(v).match(/.{1,2}/g)?.join('·') || '';
const placaHtml = (id, k, nom) => `<div class="placa"><span>CHILE</span><input${id ? ` id="${id}"` : ''} class="ptx" data-v="${esc(k)}" placeholder="AB·CD·12" aria-label="Patente${nom ? ' del ' + esc(nom) : ''}" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" inputmode="text"></div>`;
function pintaCarro() {
  if (enviado) return pintaEnviado();
  const L = lineas();
  $('cn').textContent = L.reduce((s, x) => s + x.n, 0);
  const tot = L.reduce((s, x) => s + x.n * x.pu, 0), hayDsc = L.some(x => x.dsc);
  const u = ultimo();
  const G = grupos(L), multi = G.filter(g => g.k).length > 1;
  const itHtml = ({ k, n, p, c, pu, dsc }, corto) => `<div class="it"><a class="im" href="${R}${p.url}">${RS.foto(p, R, '', c.foto)}</a><div><b>${esc(corto ? RS.sinPar(p.nombre) : nomCarro(p))}</b><small>${esc(c.marca)} · Código ${esc(p.cod)} · ${dsc ? `<s>${clp(c.precio)}</s> ` : ''}${clp(pu)} ${RS.esPar(p) ? 'el par' : 'c/u'}</small>${dsc ? '<span class="promo">-10% por llevar pastillas</span>' : ''}<div class="q"><button type="button" data-d="${esc(k)}" aria-label="Menos">−</button><span>${n}</span><button type="button" data-u="${esc(k)}" aria-label="Más">+</button><button type="button" class="del" data-del="${esc(k)}" aria-label="Quitar del carro"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg> Quitar</button></div></div><div class="p">${clp(pu * n)}</div></div>`;
  $('dl').innerHTML = !L.length
    ? (u ? `<div class="okp"><b>Pedido ${esc(u.num)} enviado</b><span>Te respondemos por WhatsApp con la cotización formal y los datos de pago.</span><a class="btn wa" href="${esc(u.wa)}">${RS.waIco(18)} Abrir WhatsApp de nuevo</a></div>` : '') + `<p class="empty">Tu carro está vacío.</p>${RS.asesor('Hola, necesito ayuda para encontrar repuestos de freno. Mi patente es: ')}`
    : multi ? `<p class="gint">Tu carro tiene repuestos para ${G.filter(g => g.k).length} autos. Escribe la patente de cada uno.</p>` + G.map(g => `<div class="gauto"><div class="gt cond">${g.k ? '🚗 ' + esc(g.veh) : 'Otros repuestos'}</div>${g.L.map(x => itHtml(x, !!g.k)).join('')}${g.k ? `<label class="lb">Patente del ${esc(g.k)} <small>(recomendado)</small></label>${placaHtml('', g.k, g.k)}` : ''}</div>`).join('')
    : L.map(x => itHtml(x)).join('');
  if (L.length) $('dl').insertAdjacentHTML('beforeend', `<div class="vac"><button type="button" id="vac"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg> Vaciar carro</button><span id="vacq" hidden>¿Vaciar el carro? <button type="button" id="vacS">Sí, vaciar</button><button type="button" id="vacN">Cancelar</button></span></div>`);
  arreglaEnlaces($('dl'));
  $('df').innerHTML = L.length ? `${hayDsc ? `<div class="ahorro"><span>Descuento líquido de frenos (-10%)</span><span>−${clp(L.reduce((s, x) => s + (x.dsc ? x.n * (x.c.precio - x.pu) : 0), 0))}</span></div>` : ''}<div class="tot"><span>Total</span><span>${clp(tot)}</span></div><p>IVA incluido. El despacho se suma según tu comuna.</p>
  ${multi ? '' : `<label class="lb" for="pt">Patente del vehículo <small>(recomendado)</small></label>${placaHtml('pt', '', '')}<p>Con tu patente confirmamos que el repuesto le quede a tu auto. Si no la tienes a mano, puedes enviar el pedido igual.</p>`}
  <input id="nm" placeholder="Tu nombre (opcional)" aria-label="Tu nombre" autocomplete="name"><input id="cm" placeholder="Comuna de despacho (opcional)" aria-label="Comuna">
  <div class="envc"><b>Despacho y pago</b>${RS.envioLinea()}</div><div class="pask" id="pask" hidden><b>¿Agregas tu patente?</b><span>Así confirmamos que el repuesto le queda a tu auto.</span><div><button type="button" class="btn" id="paskA">Agregar patente</button><button type="button" class="btn sec" id="paskS">Enviar sin patente</button></div></div>
  <a class="btn wa" id="send" role="button" tabindex="0" target="_blank" rel="noopener">${RS.waIco(20)} Confirmar pedido por WhatsApp</a><div class="aviso"><b>¿Qué pasa después?</b> Revisamos que todo le quede a tu auto y te enviamos por WhatsApp la <b>cotización formal</b> con despacho y el <b>pago</b> (transferencia o link de pago). Todavía no pagas nada.</div>` : '';
  const s = $('send'); if (!s) return;
  const ins = [...document.querySelectorAll('#drw .ptx')];
  let guardadas = {}; try { guardadas = JSON.parse(localStorage.getItem('rs-patentes') || '{}') } catch (e) {}
  ins.forEach(i => { i.value = verPt(i.dataset.v ? guardadas[i.dataset.v] : localStorage.getItem('rs-patente')) });
  $('nm').value = localStorage.getItem('rs-nombre') || ''; $('cm').value = localStorage.getItem('rs-comuna') || '';
  const datos = () => {
    const pts = ins.map(i => ({ k: i.dataset.v, pt: limpiaPt(i.value), i }));
    const de = k => { const x = pts.find(y => y.k === k) || pts[0]; return x && x.pt.length >= 5 ? x.pt : 'por confirmar' };
    return { pts, de, pt: pts[0] && pts[0].pt.length >= 5 ? pts[0].pt : 'por confirmar', nm: $('nm').value.trim(), cm: $('cm').value.trim() };
  };
  const linea = ({ n, p, c, pu, dsc }, corto) => `• ${n} ${RS.esPar(p) ? (n > 1 ? 'pares' : 'par') : 'x'} ${corto ? RS.sinPar(p.nombre) : nomCarro(p)} ${c.marca} (cód. ${p.cod}) ${clp(pu * n)}${dsc ? ` (antes ${clp(c.precio * n)}, -10% por llevar pastillas)` : ''}\n`;
  const texto = (num, total) => {
    const { pt, de, nm, cm } = datos();
    let t = `Hola Frenos Ringsheim, quiero confirmar este pedido${num ? ' N° ' + num : ''}:\n\n`;
    if (multi) G.forEach(g => { t += g.k ? `🚗 ${g.veh}\nPatente: ${de(g.k)}\n` : 'Otros repuestos\n'; g.L.forEach(x => { t += linea(x, !!g.k) }); t += '\n' });
    else { L.forEach(x => { t += linea(x) }); t += '\n' }
    if (hayDsc) t += `Descuento líquido de frenos por llevar pastillas: -${clp(L.reduce((s, x) => s + (x.dsc ? x.n * (x.c.precio - x.pu) : 0), 0))}\n`;
    t += `Total productos: ${clp(total || tot)} IVA incluido`;
    if (!multi) t += `\nPatente: ${pt}`;
    if (nm) t += `\nNombre: ${nm}`; if (cm) t += `\nComuna: ${cm}`;
    return t + '\n\nQuedo atento a la cotización formal y los datos de pago.';
  };
  const ptsTxt = () => { const { pts, de } = datos(); return multi ? pts.map(x => `${de(x.k)} (${x.k})`).join(', ') : de('') };
  const upd = () => {
    const { pts, nm, cm } = datos();
    // La patente es recomendada, no obligatoria: si falta, al enviar se pregunta una vez y se puede saltar.
    s.dataset.ok = pts.every(x => x.pt.length >= 5) ? '1' : '';
    s.href = waUrl(texto()); if (s.dataset.ok) $('pask').hidden = true;
    try {
      pts.forEach(x => { if (x.k) guardadas[x.k] = x.pt; else localStorage.setItem('rs-patente', x.pt) });
      localStorage.setItem('rs-patentes', JSON.stringify(guardadas)); localStorage.setItem('rs-nombre', nm); localStorage.setItem('rs-comuna', cm)
    } catch (e) {}
  };
  s.onclick = e => {
    if (!s.dataset.ok && !s.dataset.salta) { e.preventDefault(); const k = $('pask'); k.hidden = false; k.scrollIntoView({ block: 'center', behavior: 'smooth' }); return }
    const pc = esPC();
    // Mensaje corto para el QR (el detalle completo queda guardado con el número de pedido).
    const corto = (num, total) => { let t = `Hola Frenos Ringsheim, quiero confirmar mi pedido${num ? ' N° ' + num : ''}.`;
      if (!num) L.forEach(({ n, p, c, dsc }) => { t += `\n${n} x ${p.cod} ${c.marca}${p.vehNom ? ' (' + p.vehNom + ')' : ''}${dsc ? ' -10%' : ''}` });
      return t + `\n${multi ? 'Patentes' : 'Patente'}: ${ptsTxt()}\nTotal: ${clp(total || tot)} IVA incluido` };
    const muestraPC = (num, total) => {
      enviado = { num, ptTxt: multi ? datos().pts.map(x => `${verPt(x.pt) || 'por confirmar'} (${x.k})`).join(' · ') : (verPt(datos().pt) || 'por confirmar'), multi, total: total || tot, wa: waUrl(texto(num, total)), qr: waUrl(corto(num, total)),
        L: L.map(({ n, p, c, pu }) => ({ n, nom: nomCarro(p), par: RS.esPar(p), marca: c.marca, cod: p.cod, sub: pu * n, foto: `<span class="im">${RS.foto(p, R, '', c.foto)}</span>` })) };
      try { if (num) localStorage.setItem('rs-ultimo', JSON.stringify({ num, wa: enviado.wa })) } catch (e) {}
      cart = {}; save(); pintaCarro(); $('drw').scrollTop = $('drw').scrollHeight;
    };
    if (!PUENTE) { if (pc) { e.preventDefault(); muestraPC('', tot) } return } // sin puente: celular abre WhatsApp directo
    e.preventDefault(); if (s.dataset.env) return; s.dataset.env = 1; s.classList.add('carga'); s.lastChild.textContent = ' Enviando pedido…';
    const { pt, de, nm, cm } = datos();
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null; const to = setTimeout(() => ctl && ctl.abort(), 9000);
    fetch(PUENTE, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl && ctl.signal,
      body: JSON.stringify({ fn: 'pedido', datos: { patente: pt, nombre: nm, comuna: cm, vehiculo: G.filter(g => g.k).map(g => g.k).join(' / '), items: L.map(({ n, p, c, pu, dsc }) => ({ cod: p.cod, marca: c.marca, cant: n, precio: pu, descuento: dsc ? '10% líquido con pastillas' : '', vehiculo: p.vehNom || '', patente: multi && p.vehNom ? de(p.vehNom) : pt })) } }) })
      .then(r => r.json()).then(r => {
        clearTimeout(to);
        if (!r.ok) throw new Error(r.error);
        if (hayDsc) r.data.total = tot;
        const wa = waUrl(texto(r.data.num, r.data.total));
        try { localStorage.setItem('rs-ultimo', JSON.stringify({ num: r.data.num, wa })) } catch (e) {}
        if (pc) return muestraPC(r.data.num, r.data.total);
        cart = {}; save(); pintaCarro(); location.href = wa;
      }).catch(() => { clearTimeout(to); if (pc) { muestraPC('', tot); return } location.href = waUrl(texto()) }); // si falla, igual llega por WhatsApp
  };
  ins.forEach(i => { i.oninput = () => { i.value = verPt(i.value); i.parentNode.classList.remove('err'); upd() } });
  upd(); $('nm').oninput = upd; $('cm').oninput = upd;
  $('paskA').onclick = () => { $('pask').hidden = true; const f = datos().pts.find(x => x.pt.length < 5); if (f) { f.i.parentNode.classList.add('err'); f.i.focus(); f.i.scrollIntoView({ block: 'center' }) } };
  $('paskS').onclick = () => { $('pask').hidden = true; s.dataset.salta = 1; s.click() };
}
// Con el carro abierto, la página de atrás queda quieta (también en iPhone).
let yAntes = 0;
function bloquea(on) {
  const b = document.body;
  if (on && !b.classList.contains('fijo')) { yAntes = window.scrollY; b.style.top = -yAntes + 'px'; b.classList.add('fijo') }
  else if (!on && b.classList.contains('fijo')) { b.classList.remove('fijo'); b.style.top = ''; window.scrollTo(0, yAntes) }
}
function abre(on) { if (!on && enviado) { enviado = null; pintaCarro() } $('drw').classList.toggle('on', on); $('ov').classList.toggle('on', on); bloquea(on); if (on) $('cx').focus({ preventScroll: true }) }
let tt; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.remove('conb'); e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 1800) }

// ---------- eventos ----------
document.addEventListener('click', e => {
  const a = e.target.closest('[data-add]'); if (a) { add(a.dataset.add); return }
  const d = e.target.closest('[data-d]'); if (d) { cart[d.dataset.d]--; if (cart[d.dataset.d] <= 0) delete cart[d.dataset.d]; save(); pintaCarro(); return }
  const x = e.target.closest('[data-del]'); if (x) { delete cart[x.dataset.del]; save(); pintaCarro(); toast('Quitado del carro'); return }
  if (e.target.closest('#vac')) { $('vac').hidden = true; $('vacq').hidden = false; return }
  if (e.target.closest('#vacN')) { $('vac').hidden = false; $('vacq').hidden = true; return }
  if (e.target.closest('#vacS')) { cart = {}; save(); pintaCarro(); toast('Carro vacío'); return }
  const u = e.target.closest('[data-u]'); if (u) { cart[u.dataset.u]++; save(); pintaCarro(); return }
  if (e.target.id === 'limpia') { fv = null; q = ''; $('q').value = ''; pintaGrid(); return }
  const vb = e.target.closest('[data-volver]');
  if (vb && document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) { e.preventDefault(); history.back(); return }
  if (e.target.id === 'vmas') { ver += POR; pintaGrid(); return }
  const t = e.target.closest('a[data-q]');
  if (t && $('finder')) { e.preventDefault(); q = t.dataset.q; fv = null; ver = POR; $('q').value = q; pintaGrid(); $('productos').scrollIntoView({ behavior: 'smooth' }) }
});
$('cartb').onclick = () => abre(true); $('cx').onclick = () => abre(false); $('ov').onclick = () => abre(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') abre(false) });
$('sch').onsubmit = e => {
  e.preventDefault(); const v = $('q').value.trim();
  if (!$('finder')) { location.href = (R || './') + (location.protocol === 'file:' || document.body.dataset.ext ? 'index.html' : '') + '#buscar-' + encodeURIComponent(v); return }
  q = v; fv = null; ver = POR; pintaGrid(); $('productos').scrollIntoView({ behavior: 'smooth' });
};
// ficha de producto: elegir calidad y cantidad
function iniciaFicha() {
  if (!$('padd')) return;
  let n = 1;
  const sel = () => document.querySelector('input[name=cal]:checked') || document.querySelector('input[name=cal]');
  const radios = [...document.querySelectorAll('input[name=cal][type=radio]')];
  document.querySelectorAll('input[name=cal][type=radio]').forEach(i => i.onchange = () => {
    document.querySelectorAll('.cal').forEach(l => l.classList.toggle('on', l.contains(i) && i.checked));
    $('pp').textContent = clp(+i.dataset.precio); $('pb').textContent = i.dataset.marca;
    const g = $('gm');
    if (g && g.dataset.mazof !== undefined) { alFrente(g, radios.indexOf(i)); document.querySelectorAll('.mzd i').forEach((d, k) => d.classList.toggle('on', k === radios.indexOf(i))) }
    else { const im = g && g.querySelector('img'); if (i.dataset.foto && im) im.src = i.dataset.foto }
  });
  const g = $('gm');
  if (g && g.dataset.mazof !== undefined) g.onclick = () => { if (g.dataset.swipe) return; const cur = g.querySelector('.cr[data-p="0"]'), k = cur ? (+cur.dataset.i + 1) % Math.min(radios.length, g.querySelectorAll('.cr').length) : 0, r = radios[k]; if (r) { r.checked = true; r.onchange() } };
  // Celular: deslizar el dedo sobre la foto cambia de calidad.
  if (g && g.dataset.mazof !== undefined) {
    let x0 = null, y0 = 0; const tope = Math.min(radios.length, g.querySelectorAll('.cr').length);
    g.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY }, { passive: true });
    g.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) < 40 || Math.abs(dy) > Math.abs(dx)) return;
      const cur = g.querySelector('.cr[data-p="0"]'), k = ((cur ? +cur.dataset.i : 0) + (dx < 0 ? 1 : -1) + tope) % tope, r = radios[k];
      g.dataset.swipe = 1; setTimeout(() => delete g.dataset.swipe, 400); if (r) { r.checked = true; r.onchange() } });
  }
  const m = /c=([\w-]+)/.exec(location.hash);
  if (m) { const i = [...document.querySelectorAll('input[name=cal][type=radio]')].find(x => RS.slug(x.dataset.marca) === m[1]); if (i) { i.checked = true; i.onchange() } }
  $('qm').onclick = () => { n = Math.max(1, n - 1); $('qn').textContent = n };
  $('qp').onclick = () => { n++; $('qn').textContent = n };
  $('padd').onclick = () => { add(sel().value, n) };
  // Comprar ahora: deja este repuesto en el carro (sin duplicarlo) y abre directo el paso de confirmar.
  if ($('pya')) $('pya').onclick = () => { const k = sel().value; if (!busca(P, k)) return; cart[k] = Math.max(cart[k] || 0, n); save(); pintaCarro(); abre(true);
    setTimeout(() => { const d = $('drw'), f = $('df'); if (d && f) d.scrollTop = f.offsetTop - 10 }, 60) };
}
// Buscador por marca/modelo/año: se vuelve a llenar con los autos que llegan de la planilla.
function rellenaAutos() {
  const l = lst(); const L = l ? P.filter(p => p.categoria === l.dataset.cat) : P;
  if (l && !$('lma') && L.length && RS.filtrosHtml) { l.insertAdjacentHTML('afterbegin', RS.filtrosHtml(L)); ['lpo', 'lca', 'lor'].forEach(id => { if ($(id)) $(id).onchange = () => { ver = POR; pintaGrid() } }) }
  const ma = $(l ? 'lma' : 'fma'), mo = $(l ? 'lmo' : 'fmo'), ci = $(l ? 'lci' : 'fci'), an = $(l ? 'lan' : 'fan'); if (!ma) return;
  const V = vehiculos(L), antes = ma.value;
  ma.innerHTML = `<option value="">${l ? 'Marca del auto' : 'Marca'}</option>` + Object.keys(V).sort().map(m => `<option>${esc(m)}</option>`).join('');
  autoSelects(ma, mo, ci, an, L);
  if (antes && V[antes]) { const m2 = mo.value, c2 = ci.value, a2 = an.value; ma.value = antes; ma.onchange(); if (m2 && V[antes][m2]) { mo.value = m2; mo.onchange(); if (c2 && V[antes][m2].ci[c2]) { ci.value = c2; ci.onchange() } if (a2) an.value = a2 } }
}
// Precios y productos al día desde la planilla (si cambió algo después de armar la tienda).
function alDia() {
  if (!PUENTE || !window.fetch) return;
  fetch(PUENTE + '?f=catalogo').then(r => r.json()).then(r => {
    if (!r.ok || !Array.isArray(r.data)) return;
    const N = prepara(conExtra(r.data)); if (!N.length) return;
    try { localStorage.setItem('rs-cat', JSON.stringify({ t: Date.now(), data: r.data })) } catch (x) {}
    const base = new Set(P.map(p => p.id)); // códigos nuevos todavía sin página propia
    N.forEach(p => { if (!base.has(p.id)) p.url = 'producto/ver#' + encodeURIComponent(p.id) });
    P = N;
    rellenaAutos(); autoDelHash(); pintaCuentas(); if (mmCat) abreMenu(mmCat);
    if ($('grid')) pintaGrid();
    const vr = $('ver');
    if (vr) { const p = P.find(x => x.id === decodeURIComponent(location.hash.slice(1)).toLowerCase());
      if (p) { document.title = p.titulo + ' · Frenos Ringsheim'; $('view').innerHTML = RS.ficha(p, P, R); arreglaEnlaces($('view')); iniciaFicha() }
      else vr.innerHTML = 'No encontramos este producto. <a href="' + (R || './') + '">Volver al inicio</a>'; }
    const pd = $('pd');
    if (pd) { const p = P.find(x => x.id === pd.dataset.id);
      if (p) { $('view').innerHTML = RS.ficha(p, P, R); arreglaEnlaces($('view')); iniciaFicha() }
      else { const b = $('padd'); if (b) { b.disabled = true; b.textContent = 'No disponible por ahora' } const y = $('pya'); if (y) y.hidden = true } }
    pintaCarro();
  }).catch(() => {});
}
// ---------- Menú de categorías: al tocar "Pastillas" muestra las marcas de auto que tenemos ----------
const EXT = location.protocol === 'file:' || document.body.dataset.ext ? '.html' : '';
let mmCat = '';
function cierraMenu() { const m = $('mm'); if (!m) return; m.hidden = true; mmCat = ''; document.querySelectorAll('nav.cats a[data-cat]').forEach(a => a.setAttribute('aria-expanded', 'false')) }
function abreMenu(c) {
  const m = $('mm'); if (!m) return;
  const L = P.filter(p => p.categoria === c), V = vehiculos(L), cnt = {};
  L.forEach(p => (p.compat || []).forEach(([ma]) => { (cnt[ma] = cnt[ma] || new Set()).add(p.cod) }));
  const marcas = Object.keys(V).sort((a, b) => a.localeCompare(b)), url = R + RS.CATSLUG[c];
  const nombre = RS.CATS[c] || RS.CORTO[c];
  // Si la categoría tiene pocos productos, se muestran ahí mismo (uno por código).
  const ya = new Set(), pocos = new Set(L.map(p => p.cod)).size <= 6 ? L.filter(p => !ya.has(p.cod) && ya.add(p.cod)) : [];
  m.innerHTML = `<div class="w"><div class="mh"><h3>${esc(nombre)}<small>${marcas.length ? 'Elige la marca de tu auto' : L.length ? 'Sirven para cualquier auto' : 'Pronto tendremos más productos'}</small></h3><a class="todo" href="${url}">Ver todos (${new Set(L.map(p => p.cod)).size}) →</a></div>
  ${marcas.length ? `<div class="mk">${marcas.map(ma => `<a href="${url}#auto=${encodeURIComponent(ma)}" data-auto="${esc(ma)}">${esc(ma)}<small>${cnt[ma].size}</small></a>`).join('')}</div>` : ''}
  ${pocos.length ? `<div class="mp">${pocos.map(x => `<a href="${R}${x.url}">${x.foto ? `<img src="${esc(/^https?:/.test(x.foto) ? x.foto : R + x.foto)}" alt="" width="56" height="56" loading="lazy">` : ''}<span><b>${esc(x.vehNom || x.nombre)}</b><small>${x.vehNom ? esc(x.nombre) + ' · ' : ''}${x.precio ? 'desde ' + clp(x.precio) : 'Consultar precio'}</small></span></a>`).join('')}</div>` : ''}</div>`;
  arreglaEnlaces(m);
  m.hidden = false; mmCat = c;
  document.querySelectorAll('nav.cats a[data-cat]').forEach(a => a.setAttribute('aria-expanded', a.dataset.cat === c ? 'true' : 'false'));
}
document.addEventListener('click', e => {
  const a = e.target.closest('nav.cats a[data-cat]');
  if (a) { e.preventDefault(); if (mmCat === a.dataset.cat) cierraMenu(); else abreMenu(a.dataset.cat); return }
  const b = e.target.closest('#mm a[data-auto]');
  if (b && lst() && new URL(b.href, location.href).pathname === location.pathname) { e.preventDefault(); cierraMenu(); history.replaceState(null, '', '#auto=' + encodeURIComponent(b.dataset.auto)); autoDelHash(); return }
  if (mmCat && !e.target.closest('#mm')) cierraMenu();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && mmCat) cierraMenu() });
// En el computador se abre al pasar el mouse.
if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let tm; document.querySelectorAll('nav.cats a[data-cat]').forEach(a => a.addEventListener('mouseenter', () => { clearTimeout(tm); tm = setTimeout(() => abreMenu(a.dataset.cat), 140) }));
  const hd = document.querySelector('header'); if (hd) { hd.addEventListener('mouseleave', () => { clearTimeout(tm); tm = setTimeout(cierraMenu, 250) }); hd.addEventListener('mouseenter', () => clearTimeout(tm)) }
}
// Página de categoría abierta desde el menú: "pastillas-de-freno#auto=Kia" deja elegida esa marca.
function autoDelHash() {
  const m = decodeURIComponent(location.hash).match(/^#auto=(.+)$/), ma = $('lma');
  if (!m || !ma) return;
  if (![...ma.options].some(o => o.value === m[1])) return; // todavía no llegan los autos de la planilla
  if (ma.value !== m[1]) { ma.value = m[1]; ma.onchange() }
  ver = POR; pintaGrid();
  const f = $('flt'); if (f) { const hd = document.querySelector('header'); window.scrollTo({ top: f.getBoundingClientRect().top + scrollY - (hd ? hd.offsetHeight : 0) - 10 }) }
}
window.addEventListener('hashchange', autoDelHash);
// Cantidad de productos por categoría (se cuenta con los productos al día de la planilla).
function pintaCuentas() {
  const n = c => new Set(P.filter(p => p.categoria === c).map(p => p.cod)).size;
  document.querySelectorAll('[data-cnt]').forEach(e => { const k = n(e.dataset.cnt); e.textContent = k ? k + ' producto' + (k === 1 ? '' : 's') : 'Pronto' });
  document.querySelectorAll('[data-cnt-n]').forEach(e => { e.textContent = n(e.dataset.cntN) });
}
// Logo: vuelve al inicio limpio (sin búsqueda guardada), arriba de todo.
document.addEventListener('click', e => {
  const a = e.target.closest('a.logo'); if (!a) return;
  try { sessionStorage.removeItem('rs-estado:' + new URL(a.href, location.href).pathname) } catch (x) {}
  if ($('finder') && new URL(a.href, location.href).pathname === location.pathname) {
    e.preventDefault(); q = ''; fv = null; ver = POR; if ($('q')) $('q').value = ''; $('finder').reset(); $('fma').onchange && $('fma').onchange(); pintaGrid(); window.scrollTo({ top: 0, behavior: 'smooth' });
    if (location.hash) history.replaceState(null, '', location.pathname);
  }
}, true);
// Ficha: la caja de la calidad elegida pasa adelante; la que estaba adelante sale volando al fondo.
function alFrente(m, idx) {
  const cs = [...m.querySelectorAll('.cr')], n = cs.length, t = cs.find(c => +c.dataset.i === idx), f = cs.find(c => c.dataset.p === '0');
  if (!t || t === f) return;
  const resto = cs.filter(c => c !== t && c !== f).sort((a, b) => a.dataset.p - b.dataset.p);
  const marca = () => cs.forEach(c => c.setAttribute('aria-hidden', c.dataset.p === '0' ? 'false' : 'true'));
  t.dataset.p = 0; resto.forEach((c, k) => { c.dataset.p = k + 1 });
  if (quieto.matches) { f.dataset.p = n - 1; return marca() }
  f.classList.remove('nt'); f.classList.add('sale');
  setTimeout(() => { f.classList.add('nt'); f.classList.remove('sale'); f.dataset.p = n - 1; f.style.opacity = 0; void f.offsetWidth; f.classList.remove('nt'); f.style.opacity = ''; marca() }, 480);
}
// Mazo de calidades: la caja de adelante sale volando y pasa al fondo cada ~3 s, o al tocarla.
const quieto = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
function pasaMazo(m) {
  const cs = [...m.querySelectorAll('.cr')], n = cs.length;
  if (n < 2 || m.dataset.ocup) return;
  const f = cs.find(c => c.dataset.p === '0');
  const marca = () => cs.forEach(c => c.setAttribute('aria-hidden', c.dataset.p === '0' ? 'false' : 'true'));
  if (quieto.matches) { cs.forEach(c => { c.dataset.p = (+c.dataset.p + n - 1) % n }); return marca() }
  m.dataset.ocup = 1;
  f.classList.add('sale');
  cs.forEach(c => { if (c !== f) c.dataset.p = +c.dataset.p - 1 });
  setTimeout(() => {
    f.classList.add('nt'); f.classList.remove('sale'); f.dataset.p = n - 1; f.style.opacity = 0;
    void f.offsetWidth; f.classList.remove('nt'); f.style.opacity = '';
    delete m.dataset.ocup; marca();
  }, 480);
}
document.addEventListener('click', e => { const m = e.target.closest('[data-mazo]'); if (!m) return; e.preventDefault(); pasaMazo(m); m.dataset.t = Date.now() + 5000 });
setInterval(() => {
  if (document.hidden || quieto.matches) return;
  const ahora = Date.now(), alto = window.innerHeight;
  document.querySelectorAll('[data-mazo]').forEach((m, i) => {
    if (!m.dataset.t) { m.dataset.t = ahora + 2400 + (i % 4) * 650; return }
    if (ahora < +m.dataset.t || m.matches(':hover')) return;
    const r = m.getBoundingClientRect();
    if (r.bottom < 0 || r.top > alto) return;
    pasaMazo(m); m.dataset.t = ahora + 3000;
  });
}, 250);
iniciaPortada(); iniciaFicha(); pintaCarro(); arreglaEnlaces(document); autoDelHash(); alDia();
})();
