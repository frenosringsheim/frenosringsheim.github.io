// Frenos Ringsheim · Pagos con Mercado Pago (Checkout Pro).
//   POST /api/pago/pedido  {num}              arma el pago de un pedido de la tienda (precio desde la planilla) → {url}
//   POST /api/pago/link    {pin, ref, titulo, total, nombre}  link de pago para una venta del cotizador → {url}
//   POST /api/pago/cotizacion {tk}             datos públicos de una cotización con link de pago (página /pagar)
//   POST /api/pago/cotizar {tk, sel, tipo, comuna, dir, nombre, tel, total}  cobro de esa cotización con lo que eligió el cliente → {url}
//   POST /api/pago/webhook                     Mercado Pago avisa un pago: se registra en la planilla (pestaña "Pagos MP") y llega el aviso al celular
// Secretos en Cloudflare: MP_TOKEN, AVISO_KEY, PIN_HASH.
import '../../../tallas.js'; // deja TALLAS disponible: la misma regla del cotizador y de la página de pago
const PUENTE = 'https://script.google.com/macros/s/AKfycbziqdZ4u_LEWRFHC4aUmIlQ-7cTntS5Fi8VFk29_wTizFRyyO_5jKgW3LkKOycGsqKF9g/exec';
const SITIO = 'https://ringsheim-cotizador.pages.dev';
const TIENDA = 'https://www.frenosringsheim.cl';
const ORIGENES = [TIENDA, 'https://frenosringsheim.cl', 'https://frenos-ringsheim.pages.dev'];
const cors = req => { const o = req.headers.get('origin') || ''; return ORIGENES.includes(o) || /\.frenos-ringsheim\.pages\.dev$/.test(o) ? { 'access-control-allow-origin': o, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', vary: 'origin' } : {} };
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: Object.assign({ 'content-type': 'application/json', 'cache-control': 'no-store' }, h) });
async function sha(t) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(t))))].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function puente(env, fn, datos) {
  const r = await fetch(PUENTE, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, key: env.AVISO_KEY, datos }), redirect: 'follow' });
  const d = await r.json(); if (!d.ok) throw new Error(d.error || 'Error de la planilla'); return d.data;
}
// ---------- Envío (mismos precios que el carro de la tienda) ----------
const COMUNAS_CL={
 '01':'Iquique|Alto Hospicio|Pozo Almonte|Camiña|Colchane|Huara|Pica',
 '02':'Antofagasta|Mejillones|Sierra Gorda|Taltal|Calama|Ollagüe|San Pedro de Atacama|Tocopilla|María Elena',
 '03':'Copiapó|Caldera|Tierra Amarilla|Chañaral|Diego de Almagro|Vallenar|Alto del Carmen|Freirina|Huasco',
 '04':'La Serena|Coquimbo|Andacollo|La Higuera|Paiguano|Vicuña|Illapel|Canela|Los Vilos|Salamanca|Ovalle|Combarbalá|Monte Patria|Punitaqui|Río Hurtado',
 '05':'Valparaíso|Casablanca|Concón|Juan Fernández|Puchuncaví|Quintero|Viña del Mar|Isla de Pascua|Los Andes|Calle Larga|Rinconada|San Esteban|La Ligua|Cabildo|Papudo|Petorca|Zapallar|Quillota|Calera|Hijuelas|La Cruz|Nogales|San Antonio|Algarrobo|Cartagena|El Quisco|El Tabo|Santo Domingo|San Felipe|Catemu|Llaillay|Panquehue|Putaendo|Santa María|Quilpué|Limache|Olmué|Villa Alemana',
 '06':'Rancagua|Codegua|Coinco|Coltauco|Doñihue|Graneros|Las Cabras|Machalí|Malloa|Mostazal|Olivar|Peumo|Pichidegua|Quinta de Tilcoco|Rengo|Requínoa|San Vicente|Pichilemu|La Estrella|Litueche|Marchihue|Navidad|Paredones|San Fernando|Chépica|Chimbarongo|Lolol|Nancagua|Palmilla|Peralillo|Placilla|Pumanque|Santa Cruz',
 '07':'Talca|Constitución|Curepto|Empedrado|Maule|Pelarco|Pencahue|Río Claro|San Clemente|San Rafael|Cauquenes|Chanco|Pelluhue|Curicó|Hualañé|Licantén|Molina|Rauco|Romeral|Sagrada Familia|Teno|Vichuquén|Linares|Colbún|Longaví|Parral|Retiro|San Javier|Villa Alegre|Yerbas Buenas',
 '08':'Concepción|Coronel|Chiguayante|Florida|Hualqui|Lota|Penco|San Pedro de la Paz|Santa Juana|Talcahuano|Tomé|Hualpén|Lebu|Arauco|Cañete|Contulmo|Curanilahue|Los Alamos|Tirúa|Los Angeles|Antuco|Cabrero|Laja|Mulchén|Nacimiento|Negrete|Quilaco|Quilleco|San Rosendo|Santa Bárbara|Tucapel|Yumbel|Alto Biobío',
 '09':'Temuco|Carahue|Cunco|Curarrehue|Freire|Galvarino|Gorbea|Lautaro|Loncoche|Melipeuco|Nueva Imperial|Padre Las Casas|Perquenco|Pitrufquén|Pucón|Saavedra|Teodoro Schmidt|Toltén|Vilcún|Villarrica|Cholchol|Angol|Collipulli|Curacautín|Ercilla|Lonquimay|Los Sauces|Lumaco|Purén|Renaico|Traiguén|Victoria',
 '10':'Puerto Montt|Calbuco|Cochamó|Fresia|Frutillar|Los Muermos|Llanquihue|Maullín|Puerto Varas|Castro|Ancud|Chonchi|Curaco de Vélez|Dalcahue|Puqueldón|Queilén|Quellón|Quemchi|Quinchao|Osorno|Puerto Octay|Purranque|Puyehue|Río Negro|San Juan de la Costa|San Pablo|Chaitén|Futaleufú|Hualaihué|Palena',
 '11':'Coyhaique|Lago Verde|Aysén|Cisnes|Guaitecas|Cochrane|O’Higgins|Tortel|Chile Chico|Río Ibáñez',
 '12':'Punta Arenas|Laguna Blanca|Río Verde|San Gregorio|Cabo de Hornos|Antártica|Porvenir|Primavera|Timaukel|Natales|Torres del Paine',
 '13':'Santiago|Cerrillos|Cerro Navia|Conchalí|El Bosque|Estación Central|Huechuraba|Independencia|La Cisterna|La Florida|La Granja|La Pintana|La Reina|Las Condes|Lo Barnechea|Lo Espejo|Lo Prado|Macul|Maipú|Ñuñoa|Pedro Aguirre Cerda|Peñalolén|Providencia|Pudahuel|Quilicura|Quinta Normal|Recoleta|Renca|San Joaquín|San Miguel|San Ramón|Vitacura|Puente Alto|Pirque|San José de Maipo|Colina|Lampa|Tiltil|San Bernardo|Buin|Calera de Tango|Paine|Melipilla|Alhué|Curacaví|María Pinto|San Pedro|Talagante|El Monte|Isla de Maipo|Padre Hurtado|Peñaflor',
 '14':'Valdivia|Corral|Lanco|Los Lagos|Máfil|Mariquina|Paillaco|Panguipulli|La Unión|Futrono|Lago Ranco|Río Bueno',
 '15':'Arica|Camarones|Putre|General Lagos',
 '16':'Chillán|Bulnes|Chillán Viejo|El Carmen|Pemuco|Pinto|Quillón|San Ignacio|Yungay|Quirihue|Cobquecura|Coelemu|Ninhue|Portezuelo|Ranquil|Treguaco|San Carlos|Coihueco|Ñiquén|San Fabián|San Nicolás'};
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim().replace(/\s+/g, ' ').replace(/’/g, "'");
const comunaDe = t => { const k = norm(t); for (const [r, l] of Object.entries(COMUNAS_CL)) for (const n of l.split('|')) if (norm(n) === k) return { n, r }; return null };
// La tienda guarda la comuna así: "Maipú · Punto Blue Express · envío $2.990".
// Tabla de envío del puente, guardada 10 minutos en Cloudflare para no esperar a Google en cada pago.
async function tablaEnvio() {
  const k = new Request(SITIO + '/_cache/envio-region'); const c = caches.default; const h = await c.match(k); if (h) return h.json();
  const r = await fetch(PUENTE + '?f=envio', { redirect: 'follow' }); const E = (await r.json()).data || {};
  if (E.blue) await c.put(k, new Response(JSON.stringify(E), { headers: { 'content-type': 'application/json', 'cache-control': 'max-age=600' } })); return E;
}
// caja = lo que lleva el pedido (TALLAS.caja). null = no se puede calcular.
async function envioDe(comuna, tabla, caja) {
  const p = String(comuna || '').replace(/\s*·\s*envío (?!express).*$/i, '').split('·').map(x => x.trim());
  const c = comunaDe(p[0]); if (!c) return null;
  const tipo = /punto/i.test(p[1] || '') ? 'punto' : /(domicilio|env[ií]o) express/i.test(p[1] || '') ? 'express' : /contra/i.test(p[1] || '') ? 'contra' : 'domicilio';
  const E = await (tabla || tablaEnvio());
  if (tipo === 'contra') return (E.contra || []).some(x => { const y = comunaDe(x); return y && y.n === c.n }) ? { valor: Number(E.contraValor) || 0, txt: 'Despacho contra entrega (' + c.n + ')' } : null;
  if (tipo === 'express') return TALLAS.hayExpress(E, c.n) ? { valor: Number(E.expressValor) || TALLAS.BASE.expressValor, txt: 'Envío express (' + c.n + ')' } : null;
  const valor = TALLAS.valor(E, c.r, caja, tipo === 'punto'); if (valor == null) return null;
  return { valor, bultos: caja.bultos, txt: (tipo === 'punto' ? 'Envío a punto Blue Express (' : 'Envío Blue Express a domicilio (') + c.n + ')' + (caja.bultos > 1 ? ' · ' + caja.bultos + ' bultos' : '') };
}
async function preferencia(env, ref, items, payer, volver, extra) {
  const r = await fetch('https://api.mercadopago.com/checkout/preferences', { method: 'POST', headers: { Authorization: 'Bearer ' + env.MP_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify({ ...(extra || {}), items, external_reference: ref, payer, statement_descriptor: 'FRENOS RINGSHEIM', notification_url: SITIO + '/api/pago/webhook',
      back_urls: { success: volver + 'pago=ok&ref=' + encodeURIComponent(ref), pending: volver + 'pago=pendiente&ref=' + encodeURIComponent(ref), failure: volver + 'pago=error&ref=' + encodeURIComponent(ref) }, auto_return: 'approved' }) });
  const d = await r.json(); if (!r.ok) throw new Error('Mercado Pago: ' + (d.message || r.status)); return d.init_point;
}
// GET /api/pago/estado → la tienda muestra el botón de pago solo si Mercado Pago está activo.
export async function onRequestGet({ request, env, params }) { const h = Object.assign({ 'cache-control': 'max-age=60' }, cors(request)); return params.accion === 'estado' ? json({ activo: !!env.MP_TOKEN }, 200, h) : json({ error: 'No existe' }, 404, h); }
// El precio sale de Inventario. Esto es solo respaldo para el líquido ATE si no está publicado en la planilla: nunca vale el que manda la página.
const EXTRA = { 'ATE-SL6|ATE': 15500, 'ATE-SL|ATE': 10000 };
async function cobroPedido(env, num, p, tabla) {
  const L = (p.items || []).map(i => { const x = !i.categoria && EXTRA[String(i.cod).toUpperCase() + '|' + String(i.marca).toUpperCase()];
    if (!i.categoria && !x) throw new Error('Uno de los productos lo confirmamos por WhatsApp');
    return x ? Object.assign({}, i, { categoria: 'liquido', precio: x }) : i });
  if (!L.length) throw new Error('El carro está vacío');
  const hayPast = L.some(i => i.categoria === 'pastillas');
  const items = L.map(i => { const dsc = hayPast && i.categoria === 'liquido' && i.precio > 0; const pu = dsc ? Math.round(i.precio * 0.9) : Math.round(i.precio);
    return { id: String(i.cod), title: (String(i.nombre) + ' ' + String(i.marca)).slice(0, 120), quantity: Math.max(1, Number(i.cant) || 1), unit_price: pu, currency_id: 'CLP' } });
  const e = await envioDe(p.comuna, tabla, TALLAS.caja(L.map(i => ({ titulo: i.categoria, cant: i.cant })))); if (!e) throw new Error('El envío a tu comuna lo confirmamos por WhatsApp');
  if (e.valor) items.push({ id: 'envio', title: e.txt, quantity: 1, unit_price: e.valor, currency_id: 'CLP' });
  const url = await preferencia(env, num, items, p.nombre ? { name: String(p.nombre).slice(0, 60) } : undefined, TIENDA + '/?');
  return { url, total: items.reduce((s, i) => s + i.quantity * i.unit_price, 0) };
}
// ---------- Cotización con link de pago ----------
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const TK = /^[a-z0-9]{10,20}$/;
// Envío: si el cliente deja la misma comuna y forma que Charlie cotizó, se respeta el valor cotizado; si no, la tabla de la planilla.
// Si no lleva todos los productos y el valor lo había puesto la app, se cobra el de la caja más chica (nunca más que lo cotizado).
async function envioCot(q, tipo, comuna, tabla, caja, completo) {
  const c = comunaDe(comuna); if (!c || !/^(domicilio|punto|express)$/.test(tipo)) return null;
  const d = q.despacho || {}, dc = comunaDe(d.comuna);
  // Express: solo si Charlie lo cotizó, en la comuna cotizada (o en las comunas con express si no puso comuna).
  if (tipo === 'express') return d.tipo === 'express' && d.valor > 0 && (dc ? dc.n === c.n : TALLAS.hayExpress(await tabla, c.n)) ? { valor: d.valor, txt: 'Envío express (' + c.n + ')', comuna: c.n } : null;
  const cot = dc && dc.n === c.n && d.tipo === tipo && d.valor > 0;
  let e = await envioDe(c.n + ' · ' + tipo, tabla, caja);
  if (cot && !(e && d.auto && !completo && e.valor < d.valor)) e = { bultos: caja.bultos, txt: (tipo === 'punto' ? 'Envío a punto Blue Express (' : 'Envío Blue Express a domicilio (') + c.n + ')', ...e, valor: d.valor };
  if (!e) throw new Error('El envío a tu comuna lo confirmamos por WhatsApp');
  return { ...e, comuna: c.n };
}
async function cobroCotizacion(env, b) {
  const tabla = tablaEnvio(); const q = await puente(env, 'cotPago', { tk: b.tk });
  if (q.estado !== 'lista') throw new Error(q.estado === 'pagada' ? 'Esta cotización ya está pagada' : q.estado === 'vencida' ? 'Esta cotización venció. Escríbenos y te la actualizamos' : 'Este link ya no está disponible');
  const sel = Array.isArray(b.sel) ? b.sel : []; const items = [], elegido = [], lleva = [];
  q.grupos.forEach((g, i) => {
    if (sel[i] === -1 && q.grupos.length > 1) return elegido.push(null);
    const o = g.opciones.find(x => x.i === sel[i]); if (!o) throw new Error('Elige una opción en ' + g.titulo);
    elegido.push([o.i, o.nombre, o.precio]); lleva.push({ titulo: g.titulo, tipo: g.tipo, cant: TALLAS.cantNombre(o.nombre) });
    items.push({ id: 'C-' + q.num + '-' + (i + 1), title: (g.titulo + ' ' + o.nombre).slice(0, 120), quantity: 1, unit_price: o.precio, currency_id: 'CLP' });
  });
  if (!items.length) throw new Error('Elige al menos un producto');
  const e = await envioCot(q, b.tipo, b.comuna, tabla, TALLAS.caja(lleva), lleva.length === q.grupos.filter(g => g.opciones.length).length); if (!e) throw new Error('Elige tu comuna');
  const dir = txt(b.dir, 120), nom = txt(b.nombre, 60), tel = String(b.tel || '').replace(/\D/g, '').replace(/^56(?=9\d{8}$)/, '');
  if (dir.length < 4) throw new Error('Escribe tu dirección'); if (nom.length < 2) throw new Error('Escribe el nombre de quien recibe');
  if (!/^9\d{8}$/.test(tel)) throw new Error('Revisa el teléfono: son 9 números y empieza con 9');
  if (e.valor) items.push({ id: 'envio', title: e.txt, quantity: 1, unit_price: e.valor, currency_id: 'CLP' });
  const total = items.reduce((s, i) => s + i.unit_price, 0);
  if (total !== Number(b.total)) throw new Error('El precio de la cotización cambió. Actualiza la página para ver el nuevo total');
  const rs = JSON.stringify({ tk: b.tk, sel: elegido, env: e.valor, bl: e.bultos || 1, tipo: b.tipo, com: e.comuna, dir, nom, tel: '+56' + tel });
  const url = await preferencia(env, 'C-' + q.num, items, { name: nom }, SITIO + '/pagar/' + q.num + '-' + b.tk + '?',
    { metadata: { rs }, ...(q.valida ? { expires: true, expiration_date_to: q.valida + 'T23:59:59.000-03:00' } : {}) });
  return { url, total };
}
export async function onRequestOptions({ request }) { return new Response(null, { status: 204, headers: cors(request) }); }
export async function onRequestPost({ request, env, params }) {
  const h = cors(request); const a = params.accion;
  try {
    if (a === 'webhook') return await webhook(request, env);
    let b; try { b = await request.json(); } catch (e) { return json({ error: 'Datos inválidos' }, 400, h); }
    if (!env.MP_TOKEN) return json({ error: 'El pago con Mercado Pago aún no está activo' }, 503, h);
    if (a === 'pedido') {
      const num = String(b.num || ''); if (!/^W-\d{1,7}$/.test(num)) return json({ error: 'Pedido no válido' }, 400, h);
      const tabla = tablaEnvio(); const p = await puente(env, 'pedidoPago', { num });
      return json(await cobroPedido(env, num, p, tabla), 200, h);
    }
    // Un solo paso (más rápido): guarda el pedido en la planilla y arma el pago con lo que la planilla devuelve.
    if (a === 'crear') {
      const tabla = tablaEnvio();
      const r = await fetch(PUENTE, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: 'pedido', datos: Object.assign({}, b.datos || {}, { pago: 'mp' }) }), redirect: 'follow' });
      const d = await r.json(); if (!d.ok) return json({ error: d.error || 'No se pudo guardar el pedido' }, 400, h);
      if (!d.data.items) return json({ num: d.data.num, error: 'Falta actualizar la planilla' }, 409, h);
      try { return json(Object.assign({ num: d.data.num }, await cobroPedido(env, d.data.num, d.data, tabla)), 200, h); }
      catch (e) { return json({ num: d.data.num, error: String(e.message || e) }, 409, h); }
    }
    if (a === 'cotizacion' || a === 'cotizar') {
      if (!TK.test(String(b.tk || ''))) return json({ error: 'Este link no es válido' }, 400, h);
      if (a === 'cotizar') { try { return json(await cobroCotizacion(env, b), 200, h); } catch (e) { return json({ error: String(e.message || e) }, 409, h); } }
      const tabla = tablaEnvio(); const q = await puente(env, 'cotPago', { tk: b.tk }); const E = await tabla;
      return json({ ...q, envio: { blue: E.blue, embalaje: E.embalaje, express: E.express || TALLAS.BASE.express }, comunas: COMUNAS_CL }, 200, h);
    }
    if (a === 'link') {
      if (!env.PIN_HASH || (await sha(b.pin || '')) !== env.PIN_HASH) return json({ error: 'PIN incorrecto' }, 401, h);
      const total = Math.round(Number(b.total) || 0), ref = String(b.ref || ''); if (!total || !/^[A-Z]-\d{1,7}$/.test(ref)) return json({ error: 'Faltan datos' }, 400, h);
      const url = await preferencia(env, ref, [{ id: ref, title: String(b.titulo || 'Repuestos de freno').slice(0, 120), quantity: 1, unit_price: total, currency_id: 'CLP' }], undefined, TIENDA + '/?');
      return json({ url }, 200, h);
    }
    return json({ error: 'No existe' }, 404, h);
  } catch (e) { return json({ error: String(e.message || e) }, 502, h); }
}
// Mercado Pago manda el id del pago; se pide el pago a Mercado Pago (así nadie puede inventarlo) y se registra.
async function webhook(request, env) {
  const u = new URL(request.url); let b = {}; try { b = await request.json(); } catch (e) {}
  const tipo = b.type || b.topic || u.searchParams.get('type') || u.searchParams.get('topic');
  const id = (b.data && b.data.id) || u.searchParams.get('data.id') || u.searchParams.get('id');
  if (tipo !== 'payment' || !id || !env.MP_TOKEN) return json({ ok: true });
  const r = await fetch('https://api.mercadopago.com/v1/payments/' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + env.MP_TOKEN } });
  if (!r.ok) return json({ ok: false }, 500);
  const p = await r.json(); const td = p.transaction_details || {};
  await puente(env, 'pagoMP', { id: String(p.id), ref: String(p.external_reference || ''), estado: String(p.status || ''), monto: Number(p.transaction_amount) || 0,
    recibido: Number(td.net_received_amount) || 0, fecha: String(p.date_approved || p.date_created || ''), medio: String(p.payment_method_id || ''), cuotas: Number(p.installments) || 1,
    pagador: [[p.payer && p.payer.first_name, p.payer && p.payer.last_name].filter(Boolean).join(' ').slice(0, 30), String((p.payer && p.payer.email) || '')].filter(Boolean).join(' · '),
    cot: String((p.metadata && p.metadata.rs) || '') });
  return json({ ok: true });
}
