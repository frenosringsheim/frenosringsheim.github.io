// Guarda la app en el equipo para que abra al instante, incluso sin internet.
const V='rs-v3';
const ARCHIVOS=['./','index.html','app.css?v=3','app.js?v=3','manifest.json','img/logo.png','img/marca.jpg','img/fondo.jpg','img/apple-touch-icon.png','img/favicon.png','img/icon-192.png','lib/html2canvas.min.js','lib/jspdf.umd.min.js',
 'fonts/Barlow-400.woff2','fonts/Barlow-500.woff2','fonts/Barlow-600.woff2','fonts/Barlow-700.woff2','fonts/BarlowCondensed-600.woff2','fonts/BarlowCondensed-700.woff2','fonts/BarlowCondensed-800.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(ARCHIVOS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api'))return;
 // Pantalla principal: muestra la guardada al instante y busca la versión nueva por detrás.
 if(e.request.mode==='navigate'){
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match('index.html');const red=fetch(e.request).then(r=>{if(r.ok)c.put('index.html',r.clone());return r}).catch(()=>hit);return hit||red}));return}
 e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(V).then(c=>c.put(e.request,cp))}return r})));
});
