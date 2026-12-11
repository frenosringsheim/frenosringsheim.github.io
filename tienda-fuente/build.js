// Arma la tienda lista para subir: node build.js  →  carpeta ../sitio
// Crea una página por producto (para Google), sitemap.xml y robots.txt.
const fs = require('fs'), path = require('path');
const AQUI = __dirname, SALIDA = process.env.SALIDA || path.join(AQUI, '..', 'sitio');
// EXT=1: enlaces con .html (para verla como vista privada en Claude).
const EXT = process.env.EXT === '1';
// Dirección pública de la tienda. Se cambia cuando se conecte frenosringsheim.cl.
const SITIO = process.env.SITIO || 'https://frenos-ringsheim.pages.dev';
// Modo prueba: Google no la indexa. Se apaga (PRUEBA=0) solo cuando Charlie diga que está lista con su dominio.
const PRUEBA = process.env.PRUEBA !== '0';

require('./plantillas.js');
const RS = globalThis.RS;
const { esc, clp, waUrl, waIco } = RS;
// Enlace del puente (Apps Script "Frenos Ringsheim – Tienda"). Con él, la tienda lee precios al día y registra pedidos.
const PUENTE = process.env.PUENTE || '';
// catalogo.json tiene el mismo formato que entrega el puente (?f=catalogo): por código, con sus calidades. Sin SKU, neto ni costo.
const leido = JSON.parse(fs.readFileSync(path.join(AQUI, 'catalogo.json'), 'utf8'));
let crudo = Array.isArray(leido) ? leido : leido.productos;
// DEMO=1: agrega productos de ejemplo (código EJ-...) solo para la vista de prueba. Nunca en la tienda real.
const DEMO = process.env.DEMO === '1';
// catalogo-extra.json: productos que todavía no están en la planilla (ej. líquido de frenos ATE). Si la planilla ya los trae, manda la planilla.
const EXTRA = fs.existsSync(path.join(AQUI, 'catalogo-extra.json')) ? JSON.parse(fs.readFileSync(path.join(AQUI, 'catalogo-extra.json'), 'utf8')) : [];
crudo = crudo.concat(EXTRA.filter(e => !crudo.some(x => x.cod === e.cod)));
if (DEMO) crudo = crudo.concat(JSON.parse(fs.readFileSync(path.join(AQUI, 'catalogo-ejemplo.json'), 'utf8')));
const P = RS.prepara(crudo);
const defs = fs.readFileSync(path.join(AQUI, 'defs.svg'), 'utf8');
// Solo datos públicos viajan al navegador.
const publico = crudo.map(({ cod, categoria, posicion, nombre, medidas, dibujo, descripcion, compat, calidades }) => ({ cod, categoria, posicion, nombre, medidas, dibujo, descripcion, compat,
  calidades: (calidades || []).map(({ marca, precio, foto, destacado }) => ({ marca, precio, foto, destacado })) }));

// Código de verificación de Google Search Console (se pega aquí cuando conectemos el dominio).
const GSC = process.env.GSC || '';
const ogImg = i => i ? i.replace(/\.webp$/, '.jpg') : SITIO + '/img/compartir.jpg';
// Ancho y alto reales de la imagen para compartir (WhatsApp/Facebook la muestran a la primera).
function medidaImg(url) {
  try {
    if (!url.startsWith(SITIO + '/')) return null;
    const b = fs.readFileSync(path.join(AQUI, url.slice(SITIO.length + 1)));
    if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    let i = 2; while (i < b.length) { const m = b[i + 1], L = b.readUInt16BE(i + 2); if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + L }
  } catch (e) {}
  return null;
}
const ogTags = img => { const u = ogImg(img), m = medidaImg(u); return `<meta property="og:image" content="${u}"><meta property="og:image:secure_url" content="${u}">${m ? `<meta property="og:image:width" content="${m[0]}"><meta property="og:image:height" content="${m[1]}">` : ''}<meta property="og:image:alt" content="Frenos Ringsheim">`; };
function pagina({ R, titulo, desc, ruta, cuerpo, ld, img, noindex }) {
  const canon = SITIO + '/' + ruta;
  return `<!DOCTYPE html>
<html lang="es-CL"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
${PRUEBA || noindex ? '<meta name="robots" content="noindex, nofollow">\n' : '<meta name="robots" content="index, follow, max-image-preview:large">\n'}${GSC ? `<meta name="google-site-verification" content="${esc(GSC)}">\n` : ''}<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canon}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Frenos Ringsheim">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canon}">${ogTags(img)}<meta property="og:locale" content="es_CL">
<meta name="theme-color" content="#17191c">
<link rel="icon" type="image/png" href="${R}img/favicon.png"><link rel="apple-touch-icon" href="${R}img/apple-touch-icon.png"><link rel="manifest" href="${R}manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="Ringsheim">
<link rel="stylesheet" href="${R}tienda.css">
${[].concat(ld || []).map(x => `<script type="application/ld+json">${JSON.stringify(Object.assign({ '@context': 'https://schema.org' }, x)).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head><body data-r="${R}"${EXT ? ' data-ext="1"' : ''}>
${DEMO ? '<div class="demo">Vista de prueba privada · los productos con código EJ son de ejemplo, no son reales</div>' : ''}<div class="strip"><div class="w"><span class="envtop">${RS.ENVIO_CORTO}</span><span>Pedidos y consultas por WhatsApp <a href="${waUrl()}" target="_blank" rel="noopener" style="text-decoration:none"><b>+56 9 8746 2153</b></a></span><span>Lun a sáb · 9:00 a 20:00</span></div></div>
<header>
 <div class="w hd">
  <a class="logo" href="${R || './'}" aria-label="Frenos Ringsheim, inicio"><img src="${R}img/logo.webp" alt="Frenos Ringsheim, repuestos de frenos" width="168" height="40"></a>
  <form class="sch" id="sch" role="search"><input id="q" type="search" placeholder="Busca por código, marca o vehículo" aria-label="Buscar"><button type="submit">Buscar</button></form>
  <button class="cartb" id="cartb" type="button"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 4h2l2.4 11h11l2-8H6.2"/><circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/></svg>Carro <span class="n" id="cn">0</span></button>
 </div>
 <nav class="cats" aria-label="Categorías"><div class="w">
  ${Object.keys(RS.CATSLUG).map(c => `<a href="${R}${RS.CATSLUG[c]}" data-cat="${c}" aria-haspopup="true" aria-expanded="false"><img src="${R}img/iconos/${c}.webp" alt="" aria-hidden="true" width="24" height="18">${RS.CORTO[c]}<svg class="chev" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 3.5l3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></a>`).join('')}<a href="${R}#marcas">Marcas</a><a href="${R}#como-comprar">Cómo comprar</a>
 </div></nav>
 <div class="mm" id="mm" hidden></div>
</header>
<main id="view">${cuerpo}</main>
<footer>
 <div class="w">
  <div><img src="${R}img/logo.webp" alt="Frenos Ringsheim" width="146" height="34" loading="lazy"><p style="margin:0;max-width:380px">Repuestos de frenos para autos y camionetas. Pastillas, discos y líquido de frenos de marcas reconocidas. Venta solo online con despacho a todo Chile.</p></div>
  <div><h3>Comprar</h3><ul>${Object.keys(RS.CATSLUG).map(c => `<li><a href="${R}${RS.CATSLUG[c]}">${RS.CATS[c]}</a></li>`).join('')}<li><a href="${R}#como-comprar">Cómo comprar</a></li></ul></div>
  <div><h3>Contacto</h3><ul><li><a href="${waUrl()}" target="_blank" rel="noopener">WhatsApp +56 9 8746 2153</a></li><li>Lun a sáb · 9:00 a 20:00</li><li>Pago por transferencia o link de pago</li><li><a href="https://www.instagram.com/frenos_ringsheim/" target="_blank" rel="noopener">Instagram @frenos_ringsheim</a></li></ul></div>
 </div>
 <div class="w copy">© 2026 Frenos Ringsheim · Tienda online de repuestos de freno · Precios con IVA incluido</div>
</footer>
<div class="ov" id="ov"></div>
<aside class="drw" id="drw" aria-label="Carro de compra">
 <div class="dh"><h2>Tu carro</h2><button class="x" id="cx" aria-label="Cerrar">×</button></div>
 <div class="dl" id="dl"></div>
 <div class="df" id="df"></div>
</aside>
<a class="wf" href="${waUrl('Hola, tengo una consulta')}" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp">${waIco(26)}<span>¿Consultas? Escríbenos</span></a>
<div class="toast" id="toast" role="status"></div>
${defs}
<script>window.PUENTE=${JSON.stringify(PUENTE)}</script>
<script src="${R}cat.js?v=${VER}"></script>
<script src="${R}plantillas.js"></script>
<script src="${R}tienda.js"></script>
</body></html>
`;
}

const VER = Date.now().toString(36);
fs.rmSync(SALIDA, { recursive: true, force: true });
fs.mkdirSync(path.join(SALIDA, 'producto'), { recursive: true });
for (const d of ['fonts', 'img']) fs.cpSync(path.join(AQUI, d), path.join(SALIDA, d), { recursive: true });
for (const f of ['tienda.css', 'plantillas.js', 'tienda.js', 'qr.js', 'manifest.webmanifest']) fs.copyFileSync(path.join(AQUI, f), path.join(SALIDA, f));
// Catálogo en un archivo aparte: el navegador lo baja una vez para todas las páginas.
fs.writeFileSync(path.join(SALIDA, 'cat.js'), `window.CAT=${JSON.stringify(publico).replace(/</g, '\\u003c')};window.EXTRA=${JSON.stringify(EXTRA).replace(/</g, '\\u003c')};window.CATT=${Date.now()};\n`);

const org = { '@type': 'OnlineStore', '@id': SITIO + '/#tienda', name: 'Frenos Ringsheim', url: SITIO + '/', logo: SITIO + '/img/compartir.jpg', telephone: '+56987462153', areaServed: 'CL', sameAs: ['https://www.instagram.com/frenos_ringsheim/'] };
const web = { '@type': 'WebSite', '@id': SITIO + '/#web', name: 'Frenos Ringsheim', url: SITIO + '/', inLanguage: 'es-CL', publisher: { '@id': SITIO + '/#tienda' } };
// Ruta de migas para Google: [["Inicio", ""], ["Pastillas de freno", "pastillas-de-freno"], ...]
const migas = L => ({ '@type': 'BreadcrumbList', itemListElement: L.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITIO + '/' + u })) });
// Los productos de ejemplo (código EJ) nunca se indexan ni van al sitemap.
const esEj = p => /^EJ-/i.test(p.cod);
fs.writeFileSync(path.join(SALIDA, 'index.html'), pagina({
  R: '', ruta: '', cuerpo: RS.inicio(P, ''),
  titulo: 'Repuestos de Frenos en Chile | Frenos Ringsheim',
  desc: 'Compra pastillas, discos, tambores y patines de freno para autos. Marcas Brembo, GTX, GTX Gold Ceramic y PM. Verifica la compatibilidad de tu vehículo y recibe tu pedido en todo Chile.',
  ld: [org, web]
}));

const indexables = [];
for (const p of P) {
  const img = p.foto ? (/^https?:/.test(p.foto) ? p.foto : SITIO + '/' + p.foto) : '';
  const url = SITIO + '/' + p.url, seller = { '@id': SITIO + '/#tienda' };
  const offers = !p.precio ? null : p.calidades.length === 1
    ? { '@type': 'Offer', url, priceCurrency: 'CLP', price: p.precio, availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition', seller }
    : { '@type': 'AggregateOffer', url, priceCurrency: 'CLP', lowPrice: p.precio, highPrice: p.hasta, offerCount: p.calidades.length, availability: 'https://schema.org/InStock', seller };
  const prod = { '@type': 'Product', name: p.titulo, mpn: p.cod, description: RS.descGoogle(p), category: RS.CATS[p.categoria],
    brand: { '@type': 'Brand', name: RS.yLista(p.calidades.map(c => RS.bonita(c.marca))) } };
  if (offers) prod.offers = offers;
  if (img) prod.image = img;
  const no = esEj(p); if (!no) indexables.push(p.url);
  fs.writeFileSync(path.join(SALIDA, p.url + '.html'), pagina({
    R: '../', ruta: p.url, cuerpo: RS.ficha(p, P, '../'), img, noindex: no,
    titulo: RS.tituloGoogle(p),
    desc: RS.descGoogle(p),
    ld: [prod, migas([['Inicio', ''], [RS.CATS[p.categoria] || 'Productos', RS.CATSLUG[p.categoria] || ''], ...(p.auto ? [[p.vehNom, 'autos/' + RS.slug(p.vehNom)]] : []), [p.titulo, p.url]])]
  }));
}
// Páginas de categoría (pastillas-de-freno, discos-de-freno...) y por marca de auto (pastillas-de-freno-kia...).
const extra = [];
const real = P.filter(p => !esEj(p));
for (const c of Object.keys(RS.CATSLUG)) {
  const n = P.filter(p => p.categoria === c).length, t = RS.CATS[c];
  const pm = RS.marcasAuto(c, P);
  fs.writeFileSync(path.join(SALIDA, RS.CATSLUG[c] + '.html'), pagina({ R: '', ruta: RS.CATSLUG[c], cuerpo: RS.listado(c, P, '', pm),
    titulo: `${t} para autos en Chile | Frenos Ringsheim`,
    desc: `${t} para tu auto${n ? ` (${n} productos)` : ''} con precio IVA incluido y despacho a todo Chile. Busca por marca, modelo y año y confirma tu pedido por WhatsApp.`,
    noindex: !real.some(p => p.categoria === c), // categoría todavía vacía: Google no la ve hasta que tenga productos
    ld: migas([['Inicio', ''], [t, RS.CATSLUG[c]]]) }));
  if (real.some(p => p.categoria === c)) extra.push(RS.CATSLUG[c]);
  for (const m of pm) {
    const mods = [...new Set(m.P.flatMap(p => p.compat.filter(x => x[0] === m.ma).map(x => x[1])))];
    fs.writeFileSync(path.join(SALIDA, m.url + '.html'), pagina({ R: '', ruta: m.url, cuerpo: RS.catMarcaPag(m, ''),
      noindex: m.P.every(esEj),
      titulo: `${t} ${m.ma} | Frenos Ringsheim`,
      desc: `${t} para ${m.ma} ${RS.yLista(mods.slice(0, 6))}. ${m.P.length} productos con precio IVA incluido y despacho a todo Chile.`,
      ld: migas([['Inicio', ''], [t, RS.CATSLUG[c]], [`${t} ${m.ma}`, m.url]]) }));
    if (!m.P.every(esEj)) extra.push(m.url);
  }
}
// Una página por modelo de auto: "Frenos para Kia Morning".
fs.mkdirSync(path.join(SALIDA, 'autos'), { recursive: true });
for (const a of RS.autos(P)) {
  const cs = [...new Set(a.P.map(p => (RS.CATS[p.categoria] || '').split(' ')[0]))].map((x, i) => i ? x.toLowerCase() : x);
  const no = a.P.every(esEj);
  fs.writeFileSync(path.join(SALIDA, a.url + '.html'), pagina({ R: '../', ruta: a.url, cuerpo: RS.autoPag(a, '../'), noindex: no,
    titulo: `${cs.join(' y ')} de freno ${a.ma} ${a.mo} ${RS.anios(a)} | Frenos Ringsheim`.replace(/\s+/g, ' '),
    desc: `${cs.join(' y ')} de freno para ${a.ma} ${a.mo} ${RS.anios(a)}. ${a.P.length} producto${a.P.length === 1 ? '' : 's'} con precio IVA incluido. Te confirmamos con tu patente. Despacho a todo Chile.`,
    ld: migas([['Inicio', ''], [`${a.ma} ${a.mo}`, a.url]]) }));
  if (!no) extra.push(a.url);
}
// Página para códigos nuevos que aún no tienen página propia (se llena con el catálogo al día).
fs.writeFileSync(path.join(SALIDA, 'producto', 'ver.html'), pagina({ R: '../', ruta: 'producto/ver', titulo: 'Producto · Frenos Ringsheim', desc: 'Repuestos de freno con despacho a todo Chile.', noindex: true,
  cuerpo: `<div class="w sec"><p id="ver" class="empty">Cargando producto…</p></div>` }));

const hoy = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(SALIDA, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...extra, ...indexables].map(u => `  <url><loc>${SITIO}/${u}</loc><lastmod>${hoy}</lastmod></url>`).join('\n')}
</urlset>
`);
// Feed para Google Merchant Center (Google Shopping gratis): un producto por ficha, con la calidad y precio que la ficha muestra primero.
{
  const x = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const items = P.filter(p => !esEj(p) && p.cal1 && p.cal1.precio > 0 && p.foto).map(p => {
    const c = p.cal1, f = c.foto || p.foto, web = /^https?:/.test(f) ? f : SITIO + '/' + f, jpg = ogImg(web);
    const img = medidaImg(jpg) ? jpg : web;
    const base = RS.sinPar(p.nombre), mc = RS.bonita(c.marca), conMarca = RS.norm(base).includes(RS.norm(c.marca)) ? base : base + ' ' + mc;
    const an = p.auto && p.auto.d ? ' ' + RS.anios(p.auto) : '';
    const tit = (conMarca + ' ' + p.cod + (p.auto ? ' para ' + p.vehNom + an : '')).replace(/\s+/g, ' ').slice(0, 150);
    const des = (conMarca + (p.auto ? ' para ' + p.vehNom + an : '') + '. Código ' + p.cod + '. ' + (p.descripcion ? String(p.descripcion).replace(/\s*\n\s*[*•-]?\s*/g, ' ').trim() + ' ' : '') + 'Precio con IVA incluido. Verificamos con tu patente que le quede a tu auto. Despacho a todo Chile.').slice(0, 4900);
    return `<item><g:id>${x(p.url.replace(/^producto\//, ''))}</g:id><g:title>${x(tit)}</g:title><g:description>${x(des)}</g:description><g:link>${x(SITIO + '/' + p.url)}</g:link><g:image_link>${x(img)}</g:image_link><g:availability>in_stock</g:availability><g:price>${c.precio} CLP</g:price><g:condition>new</g:condition><g:brand>${x(RS.bonita(c.marca))}</g:brand><g:mpn>${x(p.cod)}</g:mpn><g:identifier_exists>no</g:identifier_exists><g:google_product_category>Vehicles &amp; Parts &gt; Vehicle Parts &amp; Accessories &gt; Motor Vehicle Parts &gt; Motor Vehicle Braking</g:google_product_category><g:product_type>${x('Frenos > ' + (RS.CATS[p.categoria] || 'Repuestos'))}</g:product_type>${p.auto ? `<g:custom_label_0>${x(p.auto.ma)}</g:custom_label_0>` : ''}</item>`;
  });
  fs.writeFileSync(path.join(SALIDA, 'google-productos.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Frenos Ringsheim</title><link>${SITIO}/</link><description>Repuestos de frenos en Chile</description>\n${items.join('\n')}\n</channel></rss>\n`);
  console.log('Feed Google: ' + items.length + ' productos');
}
fs.writeFileSync(path.join(SALIDA, 'robots.txt'), PRUEBA ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${SITIO}/sitemap.xml\n`);
fs.writeFileSync(path.join(SALIDA, '404.html'), pagina({ R: '/', ruta: '404', titulo: 'Página no encontrada · Frenos Ringsheim', desc: 'Página no encontrada', cuerpo: `<div class="w sec"><h1 class="cond" style="font-size:40px;margin:0 0 10px">No encontramos esta página</h1><p>Vuelve al <a href="/">inicio</a> o pregúntanos por <a href="${waUrl()}" target="_blank" rel="noopener">WhatsApp</a>.</p></div>` }));
console.log(`Listo: ${P.length} productos → ${SALIDA}`);
