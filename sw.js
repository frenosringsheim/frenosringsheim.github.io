// Guarda la app en el equipo para que abra al instante, incluso sin internet.
const V='rs-v120',VL='rs-lectura-1'; // VL: lector de imágenes (lib/tess), pesado: no se vuelve a bajar con cada versión
const ARCHIVOS=['./','app.css?v=59','tallas.js?v=6','app.js?v=68','tienda.js?v=41','discospdf.js?v=7','codigos.js?v=11','avisos.js?v=3','pagos.js?v=1','docs.js?v=11','express.js?v=4','linkpago.js?v=7','seguimiento.js?v=12','garantias.js?v=1','clientes.js?v=6','pedido.js?v=3','reporte.js?v=4','ventaweb.js?v=5','factura.js?v=1','pendientes.js?v=12','resenas.js?v=3','comprobante.js?v=1','archivos.js?v=1','cuentas.js?v=2','fotos.js?v=2','envios.js?v=2','sistema.js?v=4','ordenes.js?v=2','movimientos.js?v=1','contacto.js?v=1','planos.js?v=1','catalogo.js?v=3','verifica.js?v=3','ventanas.js?v=3','version.js?v=1','manifest.json','img/logo.png','img/logo-termico.png','img/marca.jpg','img/fondo.jpg','img/apple-touch-icon.png','img/favicon.png','img/icon-192.png','lib/html2canvas.min.js','lib/jspdf.umd.min.js','lib/qrcode.js',
 'fonts/Barlow-400.woff2','fonts/Barlow-500.woff2','fonts/Barlow-600.woff2','fonts/Barlow-700.woff2','fonts/BarlowCondensed-600.woff2','fonts/BarlowCondensed-700.woff2','fonts/BarlowCondensed-800.woff2'];
// Cloudflare redirige /index.html a /. Safari no abre una pantalla si la respuesta guardada pasó por una redirección:
// por eso se guarda './' y toda respuesta redirigida se rehace limpia.
const limpia=r=>r.redirected?new Response(r.body,{status:r.status,statusText:r.statusText,headers:r.headers}):r;
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(ARCHIVOS.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!==VL).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api')||u.searchParams.has('nv')||u.pathname.startsWith('/pagar')||u.pathname.startsWith('/cotizacion/'))return;
 // Pantalla principal: siempre la versión nueva si hay internet; la guardada solo sin conexión.
 if(e.request.mode==='navigate'){
  e.respondWith(fetch(e.request.url,{cache:'no-store'}).then(limpia).then(r=>{if(r.ok){const cp=r.clone();caches.open(V).then(c=>c.put('./',cp))}return r}).catch(()=>caches.match('./')));return}
 e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(u.pathname.startsWith('/lib/tess/')?VL:V).then(c=>c.put(e.request,cp))}return r})));
});
// Avisos: llegan cifrados con {titulo, cuerpo, url}. Siempre se muestra uno (el iPhone lo exige).
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch(x){}
 e.waitUntil(self.registration.showNotification(d.titulo||'Ringsheim',{body:d.cuerpo||'Tienes un aviso nuevo',icon:'img/icon-192.png',badge:'img/favicon.png',tag:d.tag||undefined,data:{url:d.url||'/'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=(e.notification.data&&e.notification.data.url)||'/';
 e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{const c=cs.find(x=>new URL(x.url).origin===location.origin&&!/[?&]v=catalogo/.test(x.url));
  if(c){c.postMessage({tipo:'aviso',url});return c.focus()}return clients.openWindow(url)}))});
