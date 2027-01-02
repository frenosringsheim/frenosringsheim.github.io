'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador
// Todo se guarda primero en el equipo (abre al instante) y se sincroniza
// con el servidor protegido por PIN, para ver lo mismo en PC y iPhone.
// =====================================================================

// ---------- Utilidades ----------
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>{const v=Math.round(Number(n)||0);return (v<0?'-$':'$')+Math.abs(v).toLocaleString('es-CL')};
const num=s=>{s=String(s??'').replace(/[^\d,.-]/g,'');if(/,\d{1,2}$/.test(s))s=s.replace(/\./g,'').replace(',','.');else s=s.replace(/[.,]/g,'');return Number(s)||0};
const hoyISO=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const masDias=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+Number(n||0));return d.toISOString().slice(0,10)};
const dmy=iso=>iso?String(iso).slice(0,10).split('-').reverse().join('-'):'';
const MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const mesTxt=m=>MESES[Number(m.slice(5,7))-1]+' '+m.slice(0,4);
const mesMas=(m,n)=>{const d=new Date(Number(m.slice(0,4)),Number(m.slice(5,7))-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const norm=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();
const vehTxt=v=>[v&&v.marca,v&&v.modelo,v&&v.anio].filter(Boolean).join(' ');
const copia=o=>JSON.parse(JSON.stringify(o));
let tt;function toast(m,ms=3200){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),ms)}
function titulo(t,s){$('tTit').textContent=t;$('tSub').textContent=s||''}
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){toast('No se pudo guardar en este equipo',5000);return false}}};

// ---------- Datos ----------
// DB.r = { 'cot/1001': {...}, 'gas/abc': {...}, 'aj': {...} }
const AJ_BASE={iva:19,redondeo:100,validez:10,instagram:'@frenos_ringsheim',primeraCot:1001,primeraOrden:2001};
const DB={r:LS.get('rs-datos',{})};
let PEND=LS.get('rs-pend',{});
const AJ=()=>{const a=Object.assign({},AJ_BASE,DB.r.aj||{});a.iva=Number(a.iva)||19;a.validez=Number(a.validez)||10;return a};
const COTS=()=>Object.keys(DB.r).filter(k=>k.startsWith('cot/')).map(k=>DB.r[k]).filter(c=>!c.borrado).sort((a,b)=>b.num-a.num);
const GASTOS=()=>Object.keys(DB.r).filter(k=>k.startsWith('gas/')).map(k=>DB.r[k]).filter(g=>!g.borrado);
// Puede haber más de una ventana abierta en este equipo. rs-datos y rs-pend son de todas: antes de escribir se lee lo que guardó la otra.
let POK=true; // false si rs-pend no se pudo escribir: ahí manda la memoria
const guardaPend=()=>{POK=LS.set('rs-pend',PEND)};
function junta(){if(POK)PEND=LS.get('rs-pend',PEND);const a=LS.get('rs-datos',{});
 for(const k in a){const l=DB.r[k];if(l?Number(a[k].upd||0)>Number(l.upd||0):!!PEND[k])DB.r[k]=a[k]}return a}
// Subir y bajar van de a una ventana por vez: así una no renumera ni pisa lo que la otra está subiendo.
function turno(f){if(!navigator.locks)return f();const c=new AbortController(),t=setTimeout(()=>c.abort(),90000);let va=false;
 return navigator.locks.request('rs-planilla',{signal:c.signal},()=>{va=true;clearTimeout(t);return f()}).catch(e=>{clearTimeout(t);if(va)throw e;return f()})}
// La cotización cambió en otra ventana o equipo después de abrirla aquí.
function cambioAfuera(){junta();const l=Q.num&&DB.r['cot/'+Q.num];return !!l&&Number(l.upd||0)>Number(Q.upd||0)&&!confirm('La N° '+Q.num+' se guardó en otra ventana o equipo después de que la abriste aquí.\n\n¿Guardar la tuya encima? Se pierde el otro cambio.')}
function guardar(k,v){junta();const l=DB.r[k];if(l&&k.startsWith('cot/')){if(l.enPlanilla)v.enPlanilla=true;if(l.srvAct&&!v.srvAct)v.srvAct=l.srvAct}v.upd=Math.max(Date.now(),Number(v.upd||0)+1);DB.r[k]=v;PEND[k]=v;LS.set('rs-datos',DB.r);guardaPend();subir();menus()}
function sigCot(){return Math.max(AJ().primeraCot,Number(AJ().siguiente)||0,...Object.keys(Object.assign(junta(),DB.r)).filter(k=>k.startsWith('cot/')).map(k=>Number(k.slice(4))+1))}
function sigOrden(){junta();return Math.max(AJ().primeraOrden,Number(AJ().siguienteOrden)||0,...COTS().filter(c=>c.venta&&c.venta.orden).map(c=>c.venta.orden+1))}

// Al estrenar esta versión se vuelve a bajar todo desde la planilla (lo pendiente de subir se conserva).
if(LS.get('rs-ver',0)<3){for(const k of Object.keys(DB.r))if(!PEND[k]&&k!=='aj')delete DB.r[k];LS.set('rs-datos',DB.r);LS.set('rs-ver',3)}
function recargarTodo(){for(const k of Object.keys(DB.r))if(!PEND[k]&&k!=='aj')delete DB.r[k];LS.set('rs-datos',DB.r);toast('Descargando todo desde tu planilla…');bajar().then(()=>{PINTA[VISTA]();toast('Listo, datos al día')})}

// ---------- Sincronización con tu planilla de Google (protegida con PIN) ----------
// La planilla "Frenos Ringsheim – Datos" sigue siendo la bodega de datos. Esta app solo la lee y escribe.
const EXEC='https://script.google.com/macros/s/AKfycbz-CbRgc_HRSgr37tlowM5YJ6MoUltCVhD8D3sR0T81Z0m0A3cuODGXo_iMkXuCvlOP/exec';
let PIN=LS.get('rs-pin','');let SUBIENDO=false,BAJANDO=false;
function estadoSync(t,err){SYNC=[t,err];for(const id of ['sync','sync2']){const e=$(id);if(e){e.textContent=t;e.classList.toggle('err',!!err)}}}
let SYNC=['',false];
let ULTERR='';
async function llamar(fn,args){
 const ctl=new AbortController();const to=setTimeout(()=>ctl.abort(),30000);
 let txt;
 try{const r=await fetch(EXEC,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({pin:PIN,fn,args}),credentials:'omit',redirect:'follow',cache:'no-store',signal:ctl.signal});txt=await r.text()}
 catch(e){ULTERR=e&&e.name==='AbortError'?'la planilla tardó más de 30 s':(e&&e.message||'sin respuesta');throw new Error('RED')}finally{clearTimeout(to)}
 try{return JSON.parse(txt)}catch(e){const m=/<title>([^<]*)<\/title>|Funci[oó]n de script no encontrada[^<]*/i.exec(txt||'');throw new Error('SERV:'+(m?(m[1]||m[0]):'respuesta no válida'))}
}
async function api(fn,...args){
 let j;
 try{j=await llamar(fn,args)}catch(e){await new Promise(r=>setTimeout(r,1500));j=await llamar(fn,args)}
 if(!j.ok){if(/PIN/.test(j.error||'')){PIN='';LS.set('rs-pin','');pedirPin(j.error);throw new Error('PIN')}throw new Error(j.error||'Error')}
 return j.data;
}
function gastosMes(m){return GASTOS().filter(g=>String(g.fecha).slice(0,7)===m).map(g=>({id:g.id,f:g.fecha,cat:g.cat,monto:g.monto,nota:g.nota||''}))}
async function subirUno(k,v){
 if(k.startsWith('cot/')){const q=copia(v);delete q.srvAct;await api('guardarCotizacion',q);
  const extra={};if(Number(AJ().siguiente||0)<=q.num)extra.siguiente=q.num+1;if(q.venta&&q.venta.orden&&Number(AJ().siguienteOrden||0)<=q.venta.orden)extra.siguienteOrden=q.venta.orden+1;
  if(Object.keys(extra).length){const a=await api('guardarAjustes',extra);DB.r.aj=limpiaAj(a)}return}
 if(k.startsWith('gas/')){const m=String(v.fecha).slice(0,7);const a=await api('guardarAjustes',{['gastos-'+m]:JSON.stringify(gastosMes(m))});DB.r.aj=limpiaAj(a);return}
 if(k==='aj'){const a=await api('guardarAjustes',{validez:v.validez,iva:v.iva,instagram:v.instagram,provWa:v.provWa});DB.r.aj=limpiaAj(a);return}
}
function limpiaAj(a){const o={};for(const k in a)if(!k.startsWith('gastos-'))o[k]=a[k];o._gastos={};for(const k in a)if(k.startsWith('gastos-'))o._gastos[k.slice(7)]=a[k];return o}
async function subeTodo(){junta();
 for(const k of Object.keys(PEND)){const v=PEND[k];if(!v)continue;await subirUno(k,v);if(POK)PEND=LS.get('rs-pend',PEND);if(PEND[k]&&PEND[k].upd===v.upd)delete PEND[k];guardaPend()}
 junta();LS.set('rs-datos',DB.r)}
// conTurno: la llama bajar(), que ya tiene el turno.
async function subir(conTurno){
 if(!PIN||SUBIENDO)return;if(!Object.keys(PEND).length){estadoSync('Guardado en tu planilla');return}
 SUBIENDO=true;estadoSync('Guardando en tu planilla…');
 try{await (conTurno===true?subeTodo():turno(subeTodo));SUBIENDO=false;
  if(Object.keys(PEND).length)return subir(conTurno);estadoSync('Guardado en tu planilla');
 }catch(e){SUBIENDO=false;if(e.message!=='PIN')estadoSync(e.message==='RED'?'Sin conexión · guardado en este equipo':'No se pudo guardar: '+e.message,true)}
}
async function bajar(){if(!PIN||BAJANDO)return;BAJANDO=true;return turno(bajaTodo)}
async function bajaTodo(){
 try{junta();const r=await api('inicio');let cambio=false;
  DB.r.aj=limpiaAj(r.ajustes||{});
  // gastos guardados por mes en Ajustes
  const vistos=new Set();
  for(const [m,txt] of Object.entries(DB.r.aj._gastos||{})){let arr=[];try{arr=JSON.parse(txt||'[]')}catch(e){}
   for(const g of arr){const k='gas/'+g.id;vistos.add(k);if(PEND[k])continue;const l=DB.r[k];const n={id:g.id,fecha:g.f||g.fecha,cat:g.cat,monto:num(g.monto),nota:g.nota||'',upd:l?l.upd:0};
    if(!l||l.borrado||l.monto!==n.monto||l.cat!==n.cat||l.fecha!==n.fecha||l.nota!==n.nota){DB.r[k]=n;cambio=true}}}
  for(const k of Object.keys(DB.r))if(k.startsWith('gas/')&&!vistos.has(k)&&!PEND[k]&&!DB.r[k].borrado){DB.r[k].borrado=true;cambio=true}
  // cotizaciones: solo se descargan las que cambiaron
  const lista=r.cotizaciones||[];
  const enSrv=new Set(lista.map(s=>String(s.num)));
  for(const k of Object.keys(PEND))if(k.startsWith('cot/')&&enSrv.has(k.slice(4))&&!(DB.r[k]&&(DB.r[k].srvAct||DB.r[k].enPlanilla))){
   const q=PEND[k];let n=Math.max(...lista.map(s=>Number(s.num)+1),Number(DB.r.aj.siguiente)||0,...Object.keys(DB.r).filter(x=>x.startsWith('cot/')).map(x=>Number(x.slice(4))+1));
   delete PEND[k];delete DB.r[k];q.num=n;DB.r['cot/'+n]=q;PEND['cot/'+n]=q;LS.set('rs-datos',DB.r);guardaPend();cambio=true;toast('Tu cotización nueva quedó como N° '+n,5000)}const falta=lista.filter(s=>{const k='cot/'+s.num;const l=DB.r[k];return !PEND[k]&&(!l||l.srvAct!==s.actualizada||(s.estado&&l.estado!==s.estado)||(s.estado==='Vendida'&&!(l.venta&&l.venta.orden)))});
  estadoSync(falta.length?'Actualizando '+falta.length+'…':'');
  for(let i=0;i<falta.length;i+=4){await Promise.all(falta.slice(i,i+4).map(async s=>{const q=await api('abrirCotizacion',s.num);q.num=Number(q.num||s.num);q.srvAct=s.actualizada;q.estado=s.estado||q.estado;if(PEND['cot/'+q.num])return;DB.r['cot/'+q.num]=q;cambio=true}))}
  const nums=new Set(lista.map(s=>'cot/'+s.num));
  for(const k of Object.keys(DB.r))if(k.startsWith('cot/')&&!nums.has(k)&&!PEND[k]&&DB.r[k].srvAct){delete DB.r[k];cambio=true}
  junta();LS.set('rs-datos',DB.r);LS.set('rs-ult',Date.now());BAJANDO=false;
  menus();if(cambio&&['inicio','tablero','lista','web','ventas','casos','clientes','cliente','finanzas','cuentas','facturas','ordenes','inventario','ajustes'].includes(VISTA))PINTA[VISTA]();
  if(cambio&&VISTA==='cotizar')titulo('NUEVA COTIZACIÓN','N° '+sigCot()+' · '+dmy(hoyISO()));
  await subir(true);if(!Object.keys(PEND).length)estadoSync('Guardado en tu planilla');
 }catch(e){BAJANDO=false;if(e.message!=='PIN')estadoSync(e.message==='RED'?'Sin conexión con la planilla ('+ULTERR+') · reintento en 20 s':'Planilla: '+e.message.replace('SERV:',''),true);setTimeout(bajar,20000)}
}
function pedirPin(msg){
 if($('pinbox')){if(msg&&$('pinmsg'))$('pinmsg').textContent=msg;if($('pinbtn'))$('pinbtn').disabled=false;return}const d=document.createElement('div');d.id='pinbox';
 d.innerHTML=`<div class="bx"><img src="img/logo.png" style="width:220px;max-width:85%"><p style="font:800 18px 'Barlow Condensed';letter-spacing:.06em;margin:16px 0 4px">INGRESA TU PIN</p><p id="pinmsg" style="color:#c8102e;font-size:13px;min-height:18px;margin:0 0 8px">${esc(msg||'')}</p>
 <input id="pinin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="24" onkeydown="if(event.key==='Enter')entrarPin()">
 <button class="btn red" id="pinbtn" onclick="entrarPin()">ENTRAR</button><p style="font-size:12px;color:#6d7177;margin:10px 0 0">Es el mismo PIN de antes. Se recuerda en este equipo.</p></div>`;
 document.body.appendChild(d);setTimeout(()=>$('pinin').focus(),100);
}
async function entrarPin(){
 const v=$('pinin').value.trim();if(!v)return;$('pinbtn').disabled=true;$('pinmsg').textContent='Revisando…';PIN=v;
 try{await api('infoSku',[]);}catch(e){if(e.message==='PIN')return;$('pinmsg').textContent=e.message==='RED'?'Sin conexión. Revisa internet e intenta de nuevo.':e.message;$('pinbtn').disabled=false;return}
 LS.set('rs-pin',v);$('pinbox').remove();PINTA[VISTA]();bajar();
}

// ---------- Precios ----------
const TIPOS=[
 {k:'pastillas',re:/PASTILL|\bPAST?\. ?FR\b/,t:'Pastillas de freno',f:1,par:0,o:1},
 {k:'discos',re:/DISCO|\bD(?:ISC)?\. ?FR\b/,t:'Discos de freno',f:0,par:1,o:2},
 {k:'tambores',re:/TAMBOR|\bTAMB?\. ?FR\b/,t:'Tambores de freno',f:0,par:1,o:3},
 {k:'patines',re:/PATIN|BALATA|ZAPATA/,t:'Patines de freno',f:0,par:0,o:4},
 {k:'liquido',re:/LIQUIDO|DOT ?[345]|\bATE-SL/,t:'Líquido de frenos',f:0,par:0,o:6,sinPos:1},
];
const IVA=()=>Number(AJ().iva)||19;
// Neto + IVA, redondeado siempre hacia arriba a la centena (tolera 1,2 pesos de redondeo del proveedor).
function precioVenta(neto){const r=Number(AJ().redondeo)||100;const g=neto*(1+IVA()/100);return Math.max(r,Math.ceil((g-1.2)/r)*r)}
function dtoQ(q,g){const v=g&&g.descuento!==''&&g.descuento!=null?Number(g.descuento):Number(q.descuento||0);return Math.min(Math.max(v||0,0),90)}
function conDto(precio,d){if(!d)return Number(precio)||0;const r=Number(AJ().redondeo)||100;return Math.ceil((Number(precio)*(1-d/100)-0.01)/r)*r}
function totales(q){
 const gs=(q.grupos||[]).filter(g=>g.opciones.some(o=>o.precio));
 const unico=gs.every(g=>g.opciones.filter(o=>o.precio).length===1);
 const prod=gs.reduce((t,g)=>{const d=dtoQ(q,g);return t+Math.min(...g.opciones.filter(o=>o.precio).map(o=>conDto(o.precio,d)))},0);
 const desp=Number(q.despacho&&q.despacho.valor)||0;
 return {unico,prod,desp,total:prod+desp,hay:gs.length>0};
}

// ---------- Lectura del carrito del proveedor ----------
function leerCarrito(txt){
 const L=txt.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const v={patente:'',marca:'',modelo:'',anio:''};
 const items=[];let cur=null;
 for(let i=0;i<L.length;i++){
  const l=L[i];let m;
  if(!items.length&&!cur){
   if(m=l.match(/^Patente\s*:?\s+(.+)$/i)){v.patente=m[1].trim().toUpperCase();continue}
   if(m=l.match(/^A(ñ|n)o\s*:?\s+(\d{4})/i)){v.anio=m[2];continue}
   if(m=l.match(/^Marca\s*:?\s+(.+)$/i)){v.marca=m[1].trim().toUpperCase();continue}
   if(m=l.match(/^Modelo\s*:?\s+(.+)$/i)){v.modelo=m[1].trim().toUpperCase();continue}
  }
  if(m=l.match(/^SKU\s*:\s*([^|]+)/i)){cur={nombre:i>0?L[i-1]:'',sku:m[1].trim(),marca:'',codigo:'',cant:1,neto:0};items.push(cur);continue}
  if(!cur)continue;
  if(m=l.match(/^Marca\s*:\s*(.+)$/i)){cur.marca=m[1].trim();continue}
  if(m=l.match(/^C(ó|o)digo(\s+cat(á|a)logo)?\s*:\s*(.+)$/i)){cur.codigo=m[4].trim();continue}
  if(/^\d{1,3}$/.test(l)&&!cur.neto){cur.cant=Number(l);continue}
  if(/^\$\s*[\d.,]+$/.test(l)&&!cur.neto){cur.neto=num(l);continue}
  if(m=l.match(/^Precio unitario\s*:\s*\$?\s*([\d.,]+)$/i)){cur.unit=num(m[1]);continue}
 }
 const grupos={};
 for(const it of items){
  const n=norm(it.nombre);
  // Si el nombre no lo dice, el tipo sale del código o del SKU (D1580 o DF-… es disco, T273 o TF-… es tambor): así nunca queda a precio de uno solo.
  const kc=/^\*?D\d{3,4}/i.test(it.codigo)||/^DF-/i.test(it.sku)?'discos':/^\*?T\d{3,4}/i.test(it.codigo)||/^TF-/i.test(it.sku)?'tambores':/^\*?P\d{3,4}/i.test(it.codigo)||/^PF-/i.test(it.sku)?'pastillas':'';
  const tp=TIPOS.find(t=>t.re.test(n))||TIPOS.find(t=>t.k===kc)||{k:'otros',t:'',f:0,par:0,o:9};
  let pos='',po=0;
  if(!tp.sinPos){if(/\bDEL\b|DELANT/.test(n)){pos=tp.f?'delanteras':'delanteros';po=0}else if(/\bTRAS?\b|TRASER|\bPOST\b|POSTER/.test(n)){pos=tp.f?'traseras':'traseros';po=1}}
  const key=tp.k+'|'+pos;
  const tit=tp.k==='otros'?it.nombre:(tp.t+(pos?' '+pos:'')+(tp.par?' · par':''));
  // El monto de la línea es por todas las unidades; con "Precio unitario" se sabe cuántos juegos son. Los discos vienen por unidad: 2 son un par.
  const cant=it.unit&&it.cant>1?(tp.par?Math.ceil(it.cant/2):it.cant):1;
  const neto=(it.unit||it.neto)*(tp.par?2:1);
  if(!grupos[key])grupos[key]={titulo:tit,tipo:tp.k,orden:tp.o+po*0.5,opciones:[]};
  grupos[key].opciones.push({nombre:conCant((it.marca||it.nombre).toUpperCase(),cant),sku:it.sku,codigo:it.codigo,descripcion:it.nombre,neto:neto*cant,precio:precioVenta(neto)*cant});
 }
 // Derecho e izquierdo del mismo auto son un par, no dos opciones.
 const gs=Object.values(grupos).sort((a,b)=>a.orden-b.orden);
 gs.forEach(g=>{g.opciones=g.opciones.filter(o=>{const p=parDe(o.codigo);return !p||p.main===o.codigo.toUpperCase()||!g.opciones.some(y=>String(y.codigo).toUpperCase()===p.main&&y.nombre===o.nombre)})});
 gs.forEach(g=>{g.opciones.sort((a,b)=>a.precio-b.precio);delete g.orden});
 return {vehiculo:v,grupos:gs,items:items.length};
}

// ---------- Navegación ----------
let Q=null,VISTA='inicio',ARCH={};
const PINTA={};
const IC={
 home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
 doc:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
 plus:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
 cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
 box:'<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
 ref:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
 web:'<path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M10 20v-5h4v5"/>',
 graf:'<path d="M4 4v16h16"/><path d="M8 16v-4M12.5 16V8M17 16v-6"/>',
 gente:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.5a6.5 6.5 0 0 1 3 5.5"/>',
 esc:'<path d="M12 3l8 3v6c0 4.5-3.3 7.8-8 9-4.7-1.2-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
 lupa:'<rect x="3" y="5" width="18" height="9" rx="4.5"/><path d="M4 19h16M4 17v4M20 17v4"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'};
const svg=(n,s=24)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;
// El menú: cada cosa vive en una sola pestaña. En el celular la barra muestra 5; Catálogo, Clientes, Garantías, Tienda web e Inventario están en Inicio.
const MENU=[['inicio','home','Inicio'],['cotizar','plus','Nueva cotización'],['','','Vender'],['lista','doc','Cotizaciones'],['catalogo','lupa','Catálogo'],['web','web','Tienda web'],['ventas','cash','Ventas'],['casos','esc','Garantías'],['clientes','gente','Clientes'],['','','Negocio'],['finanzas','graf','Finanzas'],['inventario','box','Inventario'],['ajustes','gear','Ajustes']];
const BARRA=[['inicio','home','Inicio'],['lista','doc','Cotizaciones'],['cotizar','plus','Cotizar'],['ventas','cash','Ventas'],['finanzas','graf','Finanzas']];
const TAB={inicio:'inicio',cotizar:'cotizar',editar:'cotizar',vista:'lista',lista:'lista',catalogo:'catalogo',catficha:'catalogo',web:'web',venta:'ventas',comprobante:'ventas',ventas:'ventas',casos:'casos',clientes:'clientes',cliente:'clientes',finanzas:'finanzas',inventario:'inventario',ajustes:'ajustes'};
// Número rojo del menú: solo lo que espera algo de ti.
function porHacer(k){
 if(k==='lista'){const n=COTS().filter(c=>estadoDe(c)==='Abierta'&&sinResp(c)).length;return [n,n+' sin respuesta']}
 if(k==='web'&&typeof CWNUEVOS==='function'){const n=PWNUEVOS().length+CWNUEVOS().length;return [n,n+' por revisar']}
 if(k==='ventas'&&typeof esVenta==='function'){const n=COTS().filter(c=>esVenta(c)&&['comprar','comprada'].includes(pasoDe(c))).length;return [n,n+' por comprar o enviar']}
 if(k==='casos'&&typeof todosCasos==='function'){const n=todosCasos().filter(x=>x.k.est!=='listo').length;return [n,n+(n===1?' caso abierto':' casos abiertos')]}
 if(k==='clientes'&&typeof clientes==='function'){const n=clientes().filter(x=>x.toca.length).length;return [n,n+(n===1?' cliente al que':' clientes a los que')+(n===1?' le':' les')+' toca cambio']}
 return [0,'']}
const globo=k=>{const [n,t]=porHacer(k);return n?`<span class="nb" title="${t}">${n}</span>`:''};
function menus(){const on=TAB[VISTA];
 $('menu').innerHTML='<img src="img/logo.png" alt="Frenos Ringsheim">'+MENU.map(([k,i,t])=>k?`<a href="?v=${k}" class="${k===on?'on':''}${k==='cotizar'?' nva':''}" onclick="return irMenu(event,'${k}')">${svg(i,20)}<span>${t}</span>${globo(k)}${k==='catalogo'?`<i class="apt" role="button" title="Abrir en ventana aparte" aria-label="Abrir el catálogo en ventana aparte" onclick="event.preventDefault();event.stopPropagation();aparteCat()">↗</i>`:''}</a>`:`<p>${t}</p>`).join('');
 $('nav').innerHTML=BARRA.map(([k,i,t])=>`<a class="${k==='cotizar'?'c ':''}${k===on?'on':''}" onclick="ir('${k}')">${svg(i)}<span>${t}</span>${globo(k)}</a>`).join('');
 $('tgear').innerHTML=svg('gear',22);document.querySelectorAll('.tref').forEach(b=>b.innerHTML=svg('ref',22));document.body.classList.toggle('inicio',VISTA==='inicio')}
async function refrescar(b){if(!PIN)return pedirPin('');document.querySelectorAll('.tref').forEach(x=>x.classList.add('gira'));
 for(let i=0;BAJANDO&&i<200;i++)await new Promise(r=>setTimeout(r,300));
 await bajar();document.querySelectorAll('.tref').forEach(x=>x.classList.remove('gira'));if(!$('sync').classList.contains('err')){if(VISTA!=='cotizar'&&VISTA!=='editar'&&VISTA!=='venta')PINTA[VISTA]();toast('Datos al día con tu planilla')}}
// "← Volver": recuerda las pantallas anteriores (no vuelve a una venta o cotización a medio armar si ya la cerraste).
let HIST=[];
function ir(v,atras){if(!atras&&VISTA!==v){HIST.push(VISTA);if(HIST.length>30)HIST.shift()}if(v==='inicio')HIST=[];VISTA=v;menus();PINTA[v]();window.scrollTo(0,0);pintaVolver()}
function volver(){let v=HIST.pop();while(v&&(v===VISTA||((v==='editar'||v==='venta'||v==='vista'||v==='comprobante')&&!Q)))v=HIST.pop();ir(v||'inicio',true)}
function pintaVolver(){let b=$('tback');if(!b){b=document.createElement('button');b.id='tback';b.className='tback';b.textContent='← Volver';b.onclick=()=>volver();const t=document.querySelector('.top');if(t)t.insertBefore(b,t.firstChild)}b.style.display=VISTA==='inicio'?'none':''}

// ---------- Inicio ----------
PINTA.inicio=()=>{
 const f=new Date().toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'});const F=f.charAt(0).toUpperCase()+f.slice(1);
 titulo('INICIO',F);
 const C=COTS(),mes=hoyISO().slice(0,7);
 const delMes=C.filter(c=>String(c.fecha).slice(0,7)===mes);const vend=delMes.filter(c=>c.estado==='Vendida').length;
 const ab=C.filter(c=>estadoDe(c)==='Abierta');
 const diasDe=c=>Math.floor((new Date(hoyISO())-new Date(String(c.fecha||hoyISO()).slice(0,10)))/864e5);
 const sr=ab.filter(c=>diasDe(c)>=DIAS_SEG);
 let r={total:0,n:0};try{r=resumen(mes)}catch(e){}
 $('view').innerHTML=`<div class="hb"><div style="display:flex;justify-content:space-between;align-items:flex-start"><img src="img/logo.png" alt="Frenos Ringsheim"><span style="display:flex;gap:4px"><button class="tref" onclick="refrescar(this)" aria-label="Refrescar">${svg('ref',24)}</button><button class="tgear" onclick="ir('ajustes')" aria-label="Ajustes">${svg('gear',24)}</button></span></div><p class="hi">${esc(F)}<b>HOLA, CHARLIE</b><small id="sync2" style="font-size:11.5px"></small></p></div>
 <div class="bd">
  <button class="big" onclick="ir('cotizar')">${svg('plus',30)}<div><b>NUEVA COTIZACIÓN</b><small>Pega el carrito del proveedor</small></div></button>
  <div class="atj"><button onclick="ir('catalogo')">${svg('lupa',22)}<span>Catálogo</span></button><button onclick="ir('clientes')">${svg('gente',22)}<span>Clientes</span>${globo('clientes')}</button><button onclick="GBUS='';ir('casos')">${svg('esc',22)}<span>Garantías</span>${globo('casos')}</button><button onclick="ir('web')">${svg('web',22)}<span>Tienda web</span>${globo('web')}</button><button onclick="ir('inventario')">${svg('box',22)}<span>Inventario</span></button></div>
  <div class="kp" style="margin-top:12px">
   <div class="k r" style="cursor:pointer" onclick="FILTRO='Todas';ir('lista')"><small>Cotizaciones del mes</small><b>${delMes.length}</b><i>${delMes.length?Math.round(vend*100/delMes.length):0}% vendidas</i></div>
   <div class="k" style="cursor:pointer" onclick="FILTRO='Pendientes';ir('lista')"><small>Abiertas</small><b>${ab.length}</b><i style="color:#55595f">esperando respuesta</i></div>
   <div class="k" style="cursor:pointer" onclick="FILTRO='Pendientes';ir('lista')"><small>Sin respuesta</small><b>${sr.length}</b><i style="color:#b30d29">${DIAS_SEG} días o más${sr.length?sr.some(porSeguir)?` · ${sr.filter(porSeguir).length} por escribir`:' · ya les escribiste':''}</i></div>
   <div class="k" style="cursor:pointer" onclick="ir('ventas')"><small>Vendido del mes</small><b>${fmt(r.total)}</b><i>${r.n} venta${r.n===1?'':'s'}</i></div>
  </div>
  ${cajaBox(r,true)}
 </div>`;
 estadoSync(...SYNC);
};
// ---------- Cotizar ----------
PINTA.cotizar=()=>{
 titulo('NUEVA COTIZACIÓN','N° '+sigCot()+' · '+dmy(hoyISO()));
 $('view').innerHTML=`<div class="bd">
  <div class="vg"><div class="f"><small>Patente (opcional)</small><input id="pPat" autocapitalize="characters" onchange="buscaPat()"></div><div class="f"><small>Cliente (opcional)</small><input id="pCli"></div></div>
  <div class="f" style="margin-top:6px"><small>Teléfono WhatsApp (opcional)</small><input id="pTel" inputmode="tel"></div>
  <p class="lab">Pega aquí el carrito del proveedor</p>
  <textarea id="pTxt" class="ta" placeholder="Copia todo el carrito de la página del proveedor y pégalo aquí"></textarea>
  <button class="btn red" onclick="armar()">ARMAR COTIZACIÓN</button>
  <button class="btn sl" onclick="aMano()">Hacerla a mano (sin carrito)</button>
  <p class="hint">Usa el precio de la tienda. Si un producto no está en la tienda, suma el IVA y redondea hacia arriba a la centena.</p></div>`;
};
function buscaPat(){const p=norm($('pPat').value.trim());if(!p)return;const c=COTS().find(c=>norm(c.vehiculo.patente)===p);
 if(c){if(!$('pCli').value)$('pCli').value=c.cliente||'';if(!$('pTel').value)$('pTel').value=c.telefono||'';toast('Cliente encontrado: '+(vehTxt(c.vehiculo)||c.cliente))}}
function nueva(v,grupos,carrito){return {num:null,estado:'Abierta',vehiculo:v,grupos,cliente:$('pCli').value.trim(),telefono:$('pTel').value.trim(),descuento:0,despacho:{direccion:'',valor:0},carrito:carrito||''}}
function armar(){
 const txt=$('pTxt').value;
 if(!txt.trim())return toast('Primero pega el carrito');
 const r=leerCarrito(txt);
 if(!r.items)return toast('No encontré productos. Revisa que el texto tenga las líneas "SKU:"',4500);
 const p=$('pPat').value.trim().toUpperCase();if(p)r.vehiculo.patente=p;
 // Lo que está en la tienda parte con el precio de la tienda; lo demás, con neto + IVA del carrito.
 r.grupos.forEach(g=>{g.opciones.forEach(o=>{const T=tiendaPrecio(o,r.grupos);if(T)o.precio=T.precio});g.opciones.sort((a,b)=>a.precio-b.precio)});
 Q=nueva(r.vehiculo,r.grupos,txt);
 // completa cliente y teléfono si la patente ya existe
 const ant=COTS().find(c=>r.vehiculo.patente&&norm(c.vehiculo.patente)===norm(r.vehiculo.patente));
 if(ant){Q.cliente=Q.cliente||ant.cliente||'';Q.telefono=Q.telefono||ant.telefono||''}
 ir('editar');
}
function aMano(){const p=$('pPat').value.trim().toUpperCase();Q=nueva({patente:p,marca:'',modelo:'',anio:''},[{titulo:'Pastillas de freno delanteras',tipo:'otros',opciones:[{nombre:'',precio:0}]}]);ir('editar')}

// ---------- Editar ----------
PINTA.editar=()=>{
 const v=Q.vehiculo;Q.despacho=Q.despacho||{direccion:'',valor:0};prepDC(Q);
 if(!Q.num&&!Q.despacho.region&&comunaDe(Q.despacho.comuna))setD('comuna',Q.despacho.comuna);
 titulo(Q.num?'EDITAR N° '+Q.num:'REVISAR COTIZACIÓN','Toca cualquier texto o precio para cambiarlo');
 $('view').innerHTML=`<div class="bd">
  <div class="vg">${campo('Patente','patente',v.patente)}${campo('Marca','marca',v.marca)}${campo('Modelo','modelo',v.modelo)}${campo('Año','anio',v.anio)}</div>
  <div class="card" style="padding:0 0 10px;margin-top:8px"><div class="ch"><span style="font:800 15px 'Barlow Condensed';color:var(--rojo);letter-spacing:.04em;flex:1">DATOS DE CONTACTO</span></div>
   <div class="vg" style="padding:8px 10px 0"><div class="f"><small>Nombre</small><input value="${esc(Q.contacto.nombre)}" autocomplete="off" oninput="setK('nombre',this.value)"></div><div class="f"><small>Apellido</small><input value="${esc(Q.contacto.apellido)}" autocomplete="off" oninput="setK('apellido',this.value)"></div>
   <div class="f"><small>Correo</small><input value="${esc(Q.contacto.correo)}" inputmode="email" autocomplete="off" oninput="Q.contacto.correo=this.value.trim()"></div><div class="f"><small>Teléfono WhatsApp</small><input value="${esc(Q.telefono)}" inputmode="tel" oninput="Q.telefono=this.value"></div></div></div>
  ${tiendaBanner()}<div class="dsc"><b>Descuento a toda la cotización<small>${typeof DTO==='function'&&DTO().activo?`Déjalo en 0: los precios de la tienda ya traen su ${DTO().pct}%. Lo que pongas aquí se suma.`:'Déjalo en 0 si no hay descuento.'}</small></b><input inputmode="decimal" value="${esc(Q.descuento||0)}" onchange="Q.descuento=num(this.value);PINTA.editar()"><span style="font-weight:700">%</span></div>
  ${Q.grupos.map((g,gi)=>`<div class="card"><div class="ch"><input value="${esc(g.titulo)}" oninput="Q.grupos[${gi}].titulo=this.value" onchange="envProd()"><span>DCTO</span><input class="gd" title="Descuento solo para este producto" placeholder="${Number(Q.descuento||0)}%" value="${g.descuento===''||g.descuento==null?'':esc(g.descuento)}" onchange="Q.grupos[${gi}].descuento=this.value.trim()===''?'':num(this.value);PINTA.editar()"><button class="x" title="Quitar producto" onclick="quitaG(${gi})">✕</button></div>
   ${cantHTML(g,gi)}${g.opciones.map((o,oi)=>{const d=dtoQ(Q,g);return `<div class="er"><input class="n" placeholder="Marca / calidad" value="${esc(sinCant(o.nombre))}" oninput="ponNombre(Q.grupos[${gi}],Q.grupos[${gi}].opciones[${oi}],this.value)" onchange="cambioNombre(this)"><input class="p" id="pr${gi}_${oi}" inputmode="numeric" placeholder="$0" value="${o.precio?fmt(o.precio):''}" onfocus="this.value=Q.grupos[${gi}].opciones[${oi}].precio||''" onblur="setP(${gi},${oi},this)"><button class="x" title="Quitar" onclick="quitaO(${gi},${oi})">✕</button></div>
    <div class="net"><span id="gu${gi}_${oi}">${cadaUno(o,d)}</span>${d&&o.precio?`<span class="fin">Con ${d}% dcto: ${fmt(conDto(o.precio,d))}</span> · `:''}${o.neto?'Neto '+fmt(o.neto)+' + IVA':'Precio con IVA'}${o.sku?' · SKU '+esc(o.sku):''}${o.codigo?' · '+esc(o.codigo):''}${costoAviso(o)}${tiendaAviso(o,d)}</div>
    <div class="cst"><div class="f"><small>Mi costo neto, sin IVA${/par/i.test(g.titulo)?' (total del par)':''}${cantG(g)>1?` · total de los ${cantG(g)}`:''} · opcional, solo para ti</small><input inputmode="numeric" placeholder="${costoDe(o)&&!num(o.costo)?'Último: '+fmt(costoDe(o)):'$0'}" value="${num(o.costo)?fmt(o.costo):''}" onfocus="this.value=Q.grupos[${gi}].opciones[${oi}].costo||''" onblur="setC(${gi},${oi},this)"></div><div class="gl" id="gc${gi}_${oi}">${ganLinea(gi,oi)}</div></div>`}).join('')}
   <button class="add" onclick="addO(${gi})">+ Agregar otra calidad</button></div>`).join('')}
  <button class="add" style="padding:12px 2px" onclick="addG()">+ Agregar otro producto</button>
  <div class="card" style="padding:0 0 10px"><div class="ch"><span style="font:800 15px 'Barlow Condensed';color:var(--rojo);letter-spacing:.04em;flex:1">DESPACHO (OPCIONAL)</span></div>
   <div class="opt" id="envop" style="padding:8px 10px 0">${envBotones()}</div>
   <div class="vg" style="grid-template-columns:1fr;padding:8px 10px 0"><div class="f"><small>${Q.despacho.tipo==='Punto Blue Express'?'Dirección del cliente (para elegir el punto más cercano)':'Dirección (calle, número, depto)'}</small><input value="${esc(Q.despacho.calle)}" oninput="setD('calle',this.value)"></div></div>
   <div class="vg" style="grid-template-columns:1fr 1fr;padding:8px 10px 0"><div class="f"><small>Comuna</small><input value="${esc(Q.despacho.comuna)}" list="lcom" autocomplete="off" oninput="setD('comuna',this.value);envComuna()" onchange="const c=comunaDe(this.value);if(c){this.value=c.n;setD('comuna',c.n)}"><datalist id="lcom">${LCOM.map(c=>`<option value="${esc(c.n)}">`).join('')}</datalist></div><div class="f"><small>Ciudad</small><input id="envciu" value="${esc(Q.despacho.ciudad)}" oninput="setD('ciudad',this.value)"></div></div>
   <div class="vg" style="grid-template-columns:1fr 110px;padding:8px 10px 0"><div class="f"><small>Región</small><input id="envreg" readonly tabindex="-1" value="${esc(Q.despacho.region||(comunaDe(Q.despacho.comuna)?regionTxt(comunaDe(Q.despacho.comuna).r):''))}"></div><div class="f"><small>Valor</small><input id="envval" inputmode="numeric" placeholder="$0" value="${Q.despacho.valor?fmt(Q.despacho.valor):''}" onchange="Q.despacho.valor=num(this.value);Q.despacho.auto=false;this.value=Q.despacho.valor?fmt(Q.despacho.valor):'';envCalc()"></div></div>
   <p class="hint" id="envh" style="text-align:left;margin:6px 10px 0">${envHint()}</p></div>
  <div class="tbox" id="tbox"></div>
  <button class="btn red" onclick="listo()">LISTO · VER COTIZACIÓN</button>
  <p class="hint">SKU, códigos, netos y costos son solo para ti. El cliente ve marcas y precios con IVA.</p>
 </div>`;
 pintaTot();{const d=Q.despacho,C=cajaQ(Q);if(comunaDe(d.comuna)&&(!num(d.valor)||(d.auto&&d.talla&&d.talla!==C.k&&BLUE(d.tipo))))envCalc();else if(BLUE(d.tipo)){d.talla=C.k;d.bultos=C.bultos}}
};
// Unidades de una opción según su nombre: "GTX CLASSIC (X2)" son 2. El último costo se guarda por unidad.
const cantDe=o=>TALLAS.cantNombre(o.nombre);
// Cantidad por producto: vale para todas sus calidades. Se guarda en el nombre, "GTX (x2)", y así la leen el envío, el pedido al proveedor, el link de pago y la venta.
// Precio, neto y costo de cada calidad son por el total de unidades. g.cant recuerda la cantidad mientras el nombre está vacío.
const sinCant=n=>String(n||'').replace(/\s*\(x\d+\)/ig,'');
const conCant=(n,c)=>{n=sinCant(n).trimEnd();return n&&c>1?n+' (x'+c+')':n};
const cantG=g=>{const L=g.opciones.filter(o=>String(o.nombre||'').trim());return L.length?Math.max(...L.map(cantDe)):Number(g.cant)||1};
function escala(o,de,a){if(de===a)return o;['precio','neto','costo'].forEach(k=>{if(num(o[k]))o[k]=Math.round(num(o[k])/de*a)});return o}
function ponCant(gi,n){const g=Q.grupos[gi],era=cantG(g),V=Q.venta;n=Math.min(99,Math.max(1,Math.round(Number(n))||1));
 g.opciones.forEach((o,oi)=>{const c=String(o.nombre||'').trim()?cantDe(o):era;
  if(V&&V.sel&&V.sel[gi]===oi&&num(V.costos[gi]))V.costos[gi]=Math.round(num(V.costos[gi])/c*n);
  escala(o,c,n);o.nombre=conCant(o.nombre,n)});
 g.cant=n;envProd();PINTA.editar()}
// Al escribir el nombre se conserva la cantidad. Si escribes tú mismo "(x2)", se respeta y el precio queda como lo pusiste.
function ponNombre(g,o,t){const c=String(o.nombre||'').trim()?cantDe(o):Number(g.cant)||cantG(g);g.cant=c;o.nombre=/\(x\d+\)/i.test(t)?t:t.trim()?conCant(t,c):''}
function cambioNombre(el){envProd();if(/\(x\d+\)/i.test(el.value))PINTA.editar()}
function unidadTxt(g,n){const t=norm(g.titulo),u=/DISCO|TAMBOR/.test(t)?['par','pares']:/PASTILLA|PATIN|BALATA|ZAPATA/.test(t)?['juego','juegos']:['unidad','unidades'];return u[n===1?0:1]}
function cantHTML(g,gi){const n=cantG(g);return `<div class="cnt"><b>Cantidad</b><button type="button" aria-label="Menos" ${n<2?'disabled':''} onclick="ponCant(${gi},${n-1})">−</button><input inputmode="numeric" aria-label="Cantidad" value="${n}" onfocus="this.select()" onchange="ponCant(${gi},this.value)"><button type="button" aria-label="Más" onclick="ponCant(${gi},${n+1})">+</button><span>${unidadTxt(g,n)}</span></div>`}
function cadaUno(o,d){const c=cantDe(o);return c>1&&o.precio?`<b style="color:#33373c">Precio por los ${c} · ${fmt(Math.round(conDto(o.precio,d)/c))} cada uno</b> · `:''}
function costoDe(o){if(num(o.costo))return num(o.costo);const r=o.sku&&INV().find(x=>x.sku===o.sku);return r&&r.costo?r.costo*cantDe(o):0}
function ganOpc(o,d){const P=conDto(o.precio,d),C=costoDe(o);if(!P||!C)return null;const iv=1+IVA()/100;return {caja:P-Math.round(C*iv),iva:Math.max(0,Math.round(P-P/iv-C*(iv-1)))}}
function ganLinea(gi,oi){const g=Q.grupos[gi],o=g.opciones[oi],G=ganOpc(o,dtoQ(Q,g));return G?`<span style="color:${G.caja<0?'#b30d29':'var(--verde)'};font-weight:700">${G.caja<0?'Pierdes':'Ganancia en caja'} ${fmt(Math.abs(G.caja))}</span> · <span style="color:#b30d29">aparta IVA ${fmt(G.iva)}</span>`:'<span style="color:var(--gris)">Sin costo igual puedes cotizar y mandar el link de pago. Anótalo cuando lo tengas.</span>'}
function setC(gi,oi,el){const n=num(el.value);Q.grupos[gi].opciones[oi].costo=n||'';el.value=n?fmt(n):'';const x=$('gc'+gi+'_'+oi);if(x)x.innerHTML=ganLinea(gi,oi)}
function costoAviso(o){if(!o.sku)return '';const c=INV().find(r=>r.sku===o.sku);if(!c||!c.costo)return '';const uc=c.costo*cantDe(o),gan=o.precio-Math.round(uc*(1+IVA()/100));return ` · <b style="color:var(--verde)">Último costo ${fmt(uc)} (${dmy(c.fechaCosto)}) · ganancia aprox. ${fmt(gan)}</b>`}
function pintaTot(){const el=$('tbox');if(!el)return;const T=totales(Q);el.style.display=T.hay?'':'none';el.innerHTML=T.hay?`<div><span>Productos${T.unico?'':' (más económica de cada uno)'}</span><b>${fmt(T.prod)}</b></div>${T.desp?`<div><span>Despacho</span><b>${fmt(T.desp)}</b></div>`:''}<div class="g"><span>${T.unico?'TOTAL':'TOTAL DESDE'}</span><span>${fmt(T.total)}</span></div>`:''}
function campo(t,k,v){return `<div class="f"><small>${t}</small><input value="${esc(v)}" oninput="Q.vehiculo.${k}=this.value.toUpperCase()" style="text-transform:uppercase"></div>`}
function setP(gi,oi,el){const n=num(el.value),o=Q.grupos[gi].opciones[oi];if(n!==num(o.precio)&&esLiq(o,Q.grupos[gi])){if(n)o.mano=true;else delete o.mano} // líquido con precio tuyo: no se cambia solo
 o.precio=n;el.value=n?fmt(n):'';const u=$('gu'+gi+'_'+oi);if(u)u.innerHTML=cadaUno(Q.grupos[gi].opciones[oi],dtoQ(Q,Q.grupos[gi]));envProd();pintaTot()}
// Si la cotización ya tiene venta, lo elegido y su costo siguen a cada producto al quitar otro.
function sacaO(gi,oi){const g=Q.grupos[gi],V=Q.venta;g.opciones.splice(oi,1);if(!g.opciones.length)return sacaG(gi);
 if(V&&V.sel&&V.sel[gi]!=null&&V.sel[gi]>=oi){if(V.sel[gi]===oi){V.sel[gi]=null;V.costos[gi]=''}else V.sel[gi]--}}
function sacaG(gi){Q.grupos.splice(gi,1);const V=Q.venta;if(V&&V.sel){V.sel.splice(gi,1);V.costos.splice(gi,1);delete V._auto}}
function quitaO(gi,oi){sacaO(gi,oi);envProd();PINTA.editar()}
function quitaG(gi){sacaG(gi);envProd();PINTA.editar()}
function addO(gi){Q.grupos[gi].cant=cantG(Q.grupos[gi]);Q.grupos[gi].opciones.push({nombre:'',precio:0});PINTA.editar()}
function addG(){Q.grupos.push({titulo:'Nuevo producto',tipo:'otros',opciones:[{nombre:'',precio:0}]});PINTA.editar()}
function guardarQ(){Q.upd=0;const c=copia(Q);guardar('cot/'+Q.num,c);Q.upd=c.upd}
// Contacto y despacho detallados (los pedidos de la tienda llegan con comuna y forma de envío; Charlie completa el resto hablando con el cliente).
// 'Domicilio express' es el nombre con que se guarda (planilla, tienda y scripts de Google). En pantalla y para el cliente se llama "Envío express": verTipo.
const verTipo=t=>String(t||'').replace(/domicilio express/ig,'Envío express');
const TIPOS_D=['A domicilio','Domicilio express','Punto Blue Express','Contra entrega'];
// Despacho express: valor fijo y solo en las comunas marcadas en Ajustes > Envío. Lo entrega Charlie, sin Blue Express ni N° de seguimiento.
const esExpress=q=>!!q.despacho&&q.despacho.tipo==='Domicilio express';
const esContra=q=>!!q.despacho&&q.despacho.tipo==='Contra entrega';
const PLAZO_EXP='Entrega en menos de 24 horas hábiles desde que se confirma el pago',PLAZO_CON='Entrega en menos de 24 horas hábiles desde que confirmas el pedido';
const EXPRESS=()=>Number(envPrecios().expressValor)||0;
function prepDC(q){
 const d=q.despacho=q.despacho||{direccion:'',valor:0};
 if(d.calle==null){d.calle=d.direccion||'';d.comuna=d.comuna||'';d.ciudad=d.ciudad||''}
 d.tipo=d.tipo||'';
 if(!q.contacto){const p=String(q.cliente||'').trim().split(/\s+/);q.contacto={nombre:p[0]||'',apellido:p.slice(1).join(' '),correo:''}}
 if(q.correoAnt){q.contacto.correo=q.contacto.correo||q.correoAnt;delete q.correoAnt}
}
// La ciudad no se repite si se llama igual que la comuna ("Calama, Región de Antofagasta").
const dirTxt=d=>[d.calle,d.comuna,ckey(d.ciudad)===ckey(d.comuna)?'':d.ciudad,d.region].map(x=>String(x||'').trim()).filter(Boolean).join(', ');
function setD(k,v){const d=Q.despacho;d[k]=v;if(k==='ciudad')d.ciudadAuto=false;if(k==='comuna')ponCiudad();d.direccion=dirTxt(d)}
// Al escribir la comuna se completan la ciudad y la región. Si la ciudad la escribiste tú, no se toca.
const GRAN_STGO=['Puente Alto','San Bernardo'];
const regionTxt=r=>r==='13'?'Región Metropolitana':'Región '+(r==='07'||r==='08'?'del ':'de ')+REG_TXT[r];
const ciudadDe=c=>c.r==='13'&&(COMUNAS_CL['13'].split('|Puente Alto')[0].split('|').includes(c.n)||GRAN_STGO.includes(c.n))?'Santiago':c.n;
function ponCiudad(){const d=Q.despacho,c=comunaDe(d.comuna);d.region=c?regionTxt(c.r):'';
 if(!String(d.ciudad||'').trim()||d.ciudadAuto){d.ciudad=c?ciudadDe(c):'';d.ciudadAuto=!!c}
 const i=$('envciu');if(i)i.value=d.ciudad;const g=$('envreg');if(g)g.value=d.region}
function setK(k,v){Q.contacto[k]=v;Q.cliente=[Q.contacto.nombre,Q.contacto.apellido].map(x=>String(x||'').trim()).filter(Boolean).join(' ')}
const despTxt=d=>[d.tipo,d.direccion].filter(Boolean).join(' · ');
// ---------- Envío al cotizar: los mismos precios que cobra el carro de la tienda (Ajustes > Envío) ----------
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
const REG_TXT=Object.fromEntries(TALLAS.REGIONES);
const ckey=t=>norm(t).trim().replace(/\s+/g,' ').replace(/’/g,"'");
const LCOM=Object.entries(COMUNAS_CL).flatMap(([r,t])=>t.split('|').map(n=>({n,r,k:ckey(n)})));
const comunaDe=t=>{const k=ckey(t||'');return k?LCOM.find(c=>c.k===k)||null:null};
const envPrecios=()=>typeof ENVC==='function'?ENVC():TALLAS.BASE;
// Qué caja necesita la cotización: cada producto con precio cuenta una vez (sus calidades son alternativas).
const BLUE=t=>t==='A domicilio'||t==='Punto Blue Express';
function cajaQ(q){return TALLAS.caja((q.grupos||[]).map(g=>({g,O:g.opciones.filter(o=>num(o.precio))})).filter(x=>x.O.length).map(({g,O})=>({titulo:g.titulo,tipo:g.tipo,cant:Math.max(...O.map(cantDe))})))}
const bultosDe=q=>q.despacho&&BLUE(q.despacho.tipo)&&q.despacho.bultos||1;
function cajaTxt(c){const n=(x,a,b)=>x?`${x} ${x>1?b:a}`:'';return [n(c.dis,'juego de discos o tambores','juegos de discos o tambores'),n(c.pas,'juego de pastillas o patines','juegos de pastillas o patines'),n(c.liq,'líquido de frenos','líquidos de frenos')].filter(Boolean).join(' + ')}
// Formas de envío al cotizar y vender (regla de Charlie): en la Región Metropolitana las cuatro, en las demás regiones solo Blue Express. Sin comuna reconocida se ven todas.
// La tienda sigue con su lista por comuna (Ajustes > Envío): fueraTienda avisa cuando allá no se ofrece.
const enComuna=(com,tipo)=>{const c=comunaDe(com);return BLUE(tipo)||!c||c.r==='13'};
let EC={}; // cotización o venta en pantalla y su última comuna reconocida
function ec(com){if(EC.q!==Q){const c=comunaDe(com);EC={q:Q,n:c?c.n:''}}return EC}
const verEnv=(com,tipo,sel)=>sel===tipo||enComuna(com,tipo);
// true si la comuna cambió a una donde no va el envío elegido
function comunaFuera(com,tipo){const e=ec(com),c=comunaDe(com);if(!c||c.n===e.n)return false;e.n=c.n;return !enComuna(c.n,tipo)}
// Cotización: al cambiar a una comuna sin ese envío, pasa a Blue Express a domicilio con su valor, como el carro de la tienda. Lo ya vendido o pagado no se toca.
function envComuna(){const d=Q.despacho,V=Q.venta,e=ec(''),fijo=(V&&V.orden)||(typeof pagadaWeb==='function'&&pagadaWeb(Q)),t=d.tipo;
 if(!fijo&&t&&comunaFuera(d.comuna,t)){d.tipo='A domicilio';d.valor=0;d.auto=true;delete d.promesa;toast(`En ${comunaDe(d.comuna).n} no hay ${NOM_ENV[t].toLowerCase()}: quedó en Blue Express a domicilio.`,5000)}
 else{const c=comunaDe(d.comuna);if(c)e.n=c.n}
 envCalc()}
// Valor del envío para esa comuna y forma, igual que en la tienda (null = no se puede calcular). Express y contra entrega tienen valor fijo.
function fueraTienda(com,tipo){const E=envPrecios(),L=tipo==='Contra entrega'?E.contra:tipo==='Domicilio express'?E.express:null,c=comunaDe(com);return L&&c&&!L.some(x=>comunaDe(x)&&comunaDe(x).n===c.n)?`En ${esc(c.n)} la tienda no lo ofrece: vale solo para este cliente.`:''}
function envioDe(com,tipo){const c=comunaDe(com);if(tipo==='Domicilio express')return EXPRESS();const E=envPrecios();
 if(tipo==='Contra entrega')return Number(E.contraValor)||0;if(!c)return null;
 return TALLAS.valor(E,c.r,cajaQ(Q),tipo==='Punto Blue Express')}
const NOM_ENV={'A domicilio':'Blue Express a domicilio','Punto Blue Express':'Punto Blue Express','Domicilio express':'Envío express','Contra entrega':'Contra entrega'};
function envBotones(){const d=Q.despacho;ec(d.comuna);return Object.keys(NOM_ENV).filter(t=>verEnv(d.comuna,t,d.tipo)).map(t=>{const v=envioDe(d.comuna,t);return `<button class="${d.tipo===t?'on':''}" onclick="envTipo('${t}')">${NOM_ENV[t]}${v!=null?`<small>${v?fmt(v):'Gratis'}</small>`:''}</button>`}).join('')}
// Aviso discreto cuando el valor puesto no es el de la tienda.
const envTienda=(v,n)=>v===n?'Igual que en la tienda.':`🛒 En la tienda sale <b>${fmt(v)}</b>. <a href="#" onclick="envUsar();return false">Usar ${fmt(v)}</a>`;
function envHint(){const d=Q.despacho;
 if(!BLUE(d.tipo)&&d.tipo){const x=envioDe(d.comuna,d.tipo);
  return (d.promesa?`<b>En la tienda se le prometió que llega el ${esc(d.promesa)}</b>, pagando a tiempo.<br>`:'')+(esContra(Q)?PLAZO_CON:PLAZO_EXP)+'.<br>'+[fueraTienda(d.comuna,d.tipo)||(num(d.valor)===x?envTienda(x,x):''),num(d.valor)===x?'':fueraTienda(d.comuna,d.tipo)?`Tu precio es ${fmt(x)}. <a href="#" onclick="envUsar();return false">Usar ${fmt(x)}</a>`:envTienda(x,num(d.valor))].filter(Boolean).join(' ')}
 if(!String(d.comuna||'').trim())return d.tipo?'Escribe la comuna y te muestro el valor del envío.':'';
 const c=comunaDe(d.comuna);if(!c)return 'No reconozco esa comuna. Elígela de la lista para calcular el envío.';
 const v=d.tipo?envioDe(d.comuna,d.tipo):null;
 const B=BLUE(d.tipo)?cajaQ(Q):null;
 const caja=B&&B.k?` <b>${B.bultos>1?B.bultos+' bultos: '+TALLAS.txt(B.k):'Talla '+B.k}</b> (${cajaTxt(B)}).${B.raros.length?` No reconozco "${esc(B.raros.join('", "'))}": lo conté como un juego de pastillas.`:''}`:'';
 return `📦 ${esc(c.n)} · ${esc(REG_TXT[c.r])}.${caja} ${v!=null?envTienda(v,num(d.valor)):'Elige la forma de envío.'}`}
// Pone el valor solo si está vacío o lo había puesto la app (si lo escribiste tú, no lo toca).
function envCalc(){const d=Q.despacho;const c=comunaDe(d.comuna);
 if(c&&!d.tipo){d.tipo='A domicilio'}
 const v=d.tipo?envioDe(d.comuna,d.tipo):null;
 const C=BLUE(d.tipo)?cajaQ(Q):{k:'',bultos:1};
 if(v!=null&&(d.auto||!num(d.valor))){d.valor=v;d.auto=true}
 d.talla=C.k;d.bultos=C.bultos;
 const o=$('envop');if(o)o.innerHTML=envBotones();const h=$('envh');if(h)h.innerHTML=envHint();
 const i=$('envval');if(i&&document.activeElement!==i)i.value=d.valor?fmt(d.valor):'';pintaTot()}
// Cambió un producto o su cantidad (llamar antes de repintar). Si ahora va en otra caja, el envío se calcula de nuevo, como en la tienda,
// aunque el valor lo hubieras escrito tú o venga de un pedido web. Con la misma caja, tu valor no se toca. Lo ya pagado tampoco.
function envProd(){ponLiq();const d=Q.despacho,V=Q.venta;if(!BLUE(d.tipo)||!comunaDe(d.comuna))return;
 const era=num(d.valor),C=cajaQ(Q),libre=!(V&&V.orden&&pagado(Q))&&!(typeof pagadaWeb==='function'&&pagadaWeb(Q));
 const mio=libre&&era&&!d.auto&&d.talla&&C.k&&C.k!==d.talla&&envioDe(d.comuna,d.tipo)!=null;
 if(mio)d.auto=true;envCalc();const va=num(d.valor);
 if(V&&libre&&era&&va!==era&&num(V.envioCobro)===era)V.envioCobro=va;
 if(mio&&va!==era)toast(`Cambió la caja: el envío pasó de ${fmt(era)} a ${fmt(va)}. Si cobras otro, escríbelo en Valor.`,6000)}
function envTipo(t){const d=Q.despacho;const era=d.tipo;d.tipo=d.tipo===t?'':t;
 // Al entrar o salir de express el valor se pone de nuevo, para no dejar el de la otra forma de envío.
 if(d.tipo==='Domicilio express'||(era==='Domicilio express'&&(d.auto||num(d.valor)===EXPRESS()))){d.valor=0;d.auto=true}
 if(!d.tipo&&d.auto){d.valor=0;d.auto=false}PINTA.editar();envCalc()}
function envUsar(){Q.despacho.auto=true;Q.despacho.valor=0;envCalc()}
// ---------- Precio de la tienda hoy (con su descuento activo) ----------
// Mismo cálculo que la tienda: precio de la planilla, y si el descuento le aplica, redondeado a $10.
function precioWeb(r,dto,tipo){const p=Number(r.precio)||0,D=typeof DTO==='function'?DTO():{activo:false};
 if(p&&typeof dtoAplica==='function'&&dtoAplica(Object.assign({},r,{dto:!!dto}),tipo,D)){const n=Math.round(p*(1-D.pct/100)/10)*10;if(n>0&&n<p)return {precio:n,pct:D.pct}}
 return {precio:p,pct:0}}
// Líquido de frenos: en el carro de la tienda baja otro 10% si va con pastillas. El precio de los litros ATE sale de Inventario (SKU ATE-SL6 y ATE-SL).
// Los valores de aquí son solo respaldo, por si la planilla aún no baja.
const LIQ_DTO=10,LIQ_ATE={'ATE-SL6':15500,'ATE-SL':10000};
const ateInv=c=>{const r=typeof TW!=='undefined'&&(TW.inventario||[]).find(x=>x.sku===c);return r&&Number(r.precio)||LIQ_ATE[c]};
const esPast=g=>g.tipo==='pastillas'||/pastill/i.test(g.titulo||'');
function esLiq(o,g){return !!g&&(g.tipo==='liquido'||(!esPast(g)&&/LIQUIDO|DOT ?[345]|\bATE-SL/.test(norm([g.titulo,o.nombre,o.codigo].join(' ')))))}
function ateDe(o,g){const t=norm([g.titulo,o.nombre,o.codigo,o.sku,o.descripcion].join(' '));
 if(!/\bATE\b/.test(t)||/\b(250|500) ?(ML|CC)\b|\b[0O][.,]5 ?L|\b(5|20) ?L(T|TS|ITROS)?\b/.test(t))return 0;return /\bSL[ .-]?6\b/.test(t)?ateInv('ATE-SL6'):/\bSL\b/.test(t)?ateInv('ATE-SL'):0}
function precioLiq(unit,cant,G){const baja=G.some(g=>esPast(g)&&g.opciones.some(o=>num(o.precio)));return {precio:(baja?Math.round(unit*(1-LIQ_DTO/100)):unit)*cant,normal:unit*cant,pct:baja?LIQ_DTO:0,liq:true}}
// Al agregar o quitar pastillas, el líquido que tenía el precio de la tienda pasa al que corresponde. Si escribiste otro precio, no se toca. Vacío, se completa.
function ponLiq(){if(!Q||(Q.venta&&Q.venta.orden)||(typeof pagadaWeb==='function'&&pagadaWeb(Q)))return;
 Q.grupos.forEach((g,gi)=>g.opciones.forEach((o,oi)=>{if(o.mano||!esLiq(o,g))return;const T=tiendaPrecio(o);if(!T||!T.liq||num(o.precio)===T.precio)return;
  const n=T.normal,b=Math.round(n/cantDe(o)*(1-LIQ_DTO/100))*cantDe(o);if(num(o.precio)&&![n,b].includes(num(o.precio)))return;
  o.precio=T.precio;const i=$('pr'+gi+'_'+oi);if(i)i.value=fmt(o.precio)}))}
function tiendaPrecio(o,G=Q&&Q.grupos||[]){const g=G.find(g=>g.opciones.includes(o)),liq=esLiq(o,g),T=precioInv(o);
 if(!liq)return T;if(T)return {...T,...precioLiq(T.precio/cantDe(o),cantDe(o),G)};const a=ateDe(o,g);return a?{...precioLiq(a,cantDe(o),G),neto:0}:null}
function precioInv(o){if(typeof TW==='undefined'||!TW.inventario)return null;
 const inv=TW.inventario,ti={};(TW.tienda||[]).forEach(t=>ti[t.sku]=t);
 let r=o.sku&&inv.find(x=>x.sku===o.sku);
 if(!r&&o.codigo){const m=norm(String(o.nombre||'').replace(/\(x\d+\)/i,'')).trim();r=inv.find(x=>norm(x.codigo)===norm(o.codigo)&&m&&norm(x.marca||'').trim()===m)}
 if(!r||!Number(r.precio))return null;const t=ti[r.sku];if(!t||!t.en)return null;
 const cod=(TW.codigos||[]).find(c=>norm(c.cod)===norm(r.codigo))||{};const tipo=cod.tipo||r.tipo||'';
 const cant=cantDe(o);
 const {precio:p,pct}=precioWeb(r,t.dto,tipo);
 return {precio:p*cant,normal:Number(r.precio)*cant,pct,neto:(Number(r.neto)||0)*cant}}
function tiendaAviso(o,d){const T=tiendaPrecio(o);if(!T||!o.precio)return '';const mio=conDto(o.precio,d);
 const cambio=o.neto&&T.neto&&Math.abs(o.neto-T.neto)>1?` · <b style="color:#8a6100">Ojo: el neto en tu inventario es ${fmt(T.neto)}</b>`:'';
 const txt=`🛒 Tienda hoy ${fmt(T.precio)}${T.pct?` (-${T.pct}%${T.liq?' por llevar pastillas':''}, antes ${fmt(T.normal)})`:''}`;
 return mio>T.precio?` · <b style="color:#b30d29">${txt} · estás ${fmt(mio-T.precio)} más caro</b>${cambio}`:` · <span style="color:#1d6b3c;font-weight:700">${txt}</span>${cambio}`}
function tiendaBanner(){if(typeof TW==='undefined')return '';const D=typeof DTO==='function'?DTO():{activo:false};
 let caros=0;Q.grupos.forEach(g=>{const d=dtoQ(Q,g);g.opciones.forEach(o=>{const T=tiendaPrecio(o);if(T&&o.precio&&conDto(o.precio,d)>T.precio)caros++})});
 if(!D.activo&&!caros)return '';
 return `<div class="ban" style="${caros?'':'background:#eef7f1;border-color:#bfe3cc;color:#1d6b3c'}">${D.activo?`🏷️ <b>La tienda tiene ${D.pct}% de descuento${D.modo==='todo'?' en todo':' en productos seleccionados'}.</b> `:''}${caros?`${caros} precio${caros>1?'s':''} de esta cotización ${caros>1?'están':'está'} sobre el de la tienda. <button class="lnk" style="border:1.5px solid currentColor;background:#fff;color:inherit;border-radius:8px;padding:3px 9px;font-weight:700;cursor:pointer;margin-top:4px" onclick="igualarTienda()">Igualar a la tienda</button>`:'Tus precios ya están igual o bajo la tienda.'}</div>`}
// Deja cada precio igual al de la tienda (considerando el descuento de la cotización, si tiene).
function igualarTienda(){let n=0;Q.grupos.forEach(g=>{const d=dtoQ(Q,g);g.opciones.forEach(o=>{const T=tiendaPrecio(o);if(T&&o.precio&&conDto(o.precio,d)>T.precio){o.precio=d?Math.floor(T.precio/(1-d/100)/10)*10:T.precio;while(d&&conDto(o.precio,d)>T.precio)o.precio-=10;n++}})});PINTA.editar();toast(n?`Listo: ${n} precio${n>1?'s':''} igual${n>1?'es':''} a la tienda`:'Ya estaban igual a la tienda')}
function listo(){
 if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
 if(!Q.grupos.some(g=>g.opciones.some(o=>o.nombre||o.precio)))return toast('La cotización no tiene productos');
 for(let gi=Q.grupos.length-1;gi>=0;gi--){const os=Q.grupos[gi].opciones;if(!os.length){sacaG(gi);continue}for(let oi=os.length-1;oi>=0;oi--)if(!os[oi].nombre&&!os[oi].precio)sacaO(gi,oi)}
 if(Q.venta&&Q.venta.orden&&Q.grupos.some((g,i)=>Q.venta.sel[i]==null))toast('Cambiaste productos de una cotización vendida: revisa la orden de venta.',5000);
 if(cambioAfuera())return;
 if(!Q.num){Q.num=sigCot();Q.fecha=hoyISO();Q.valida=masDias(Q.fecha,AJ().validez);Q.estado='Abierta'}
 guardarQ();ir('vista');
}

// ---------- Imagen de la cotización (diseño aprobado) ----------
// Piezas que comparten la cotización y la orden de venta.
function docCab(tit,num,izq,der){return `<div class="h"><img src="img/logo.png"><div class="t"><b>${tit}</b><span>N° ${esc(num)}</span></div></div><div class="fe"><span>${izq}</span><span>${der}</span></div>`}
function docDato(tit,fuerte,lineas){return `<div><span class="lb">${tit}</span><b>${esc(fuerte||'—')}</b>${lineas.filter(x=>String(x||'').trim()).map(x=>`<p>${esc(x)}</p>`).join('')}</div>`}
function docVeh(v){return docDato('Vehículo',vehTxt(v),[v.patente?'Patente '+v.patente:''])}
function pie(der){return `<div class="fin"></div><div class="ft"><div><b>FRENOS RINGSHEIM</b>WhatsApp ${TIENDA_WA}<br>www.frenosringsheim.cl · ${esc(AJ().instagram)}</div><div>${der}</div></div>`}
function cotHTML(q){
 const v=q.vehiculo||{},k=q.contacto||{},D=q.despacho,T=totales(q);
 const cli=[q.cliente,q.telefono,correoDoc(k)].filter(x=>String(x||'').trim());
 return `<div class="q" id="qq">${docCab('COTIZACIÓN',q.num,`Fecha <b>${dmy(q.fecha)}</b>`,`Válida hasta <b>${dmy(q.valida)}</b>`)}
 <div class="dos">${cli.length?docDato('Cliente',cli[0],cli.slice(1)):''}${docVeh(v)}</div>
 <div class="sec"><span>Calidades disponibles</span>${q.descuento>0?`<span class="dto">${esc(q.descuento)}% DE DESCUENTO</span>`:''}</div>
 ${q.grupos.map(g=>{const d=dtoQ(q,g);return `<div class="gh"><span>${esc(g.titulo)}${d&&d!=q.descuento?`<span class="dto">-${d}%</span>`:''}</span><em>${d?'Descuento especial':'Precio'}</em></div>${g.opciones.map(o=>`<div class="it"><span class="nm">${esc(o.nombre)}</span>${d?`<s>${fmt(o.precio)}</s>`:''}<b>${fmt(conDto(o.precio,d))}</b></div>`).join('')}`}).join('')}
 ${D&&(D.valor||D.direccion||D.tipo)?`<div class="gh"><span>${D.tipo==='Punto Blue Express'?'Envío a punto Blue Express':D.tipo==='Contra entrega'?'Despacho contra entrega':D.tipo==='Domicilio express'?'Envío express':'Despacho a domicilio'}${bultosDe(q)>1?` · ${bultosDe(q)} bultos`:''}</span></div><div class="it"><span class="nm">${esc(D.direccion||D.tipo||'Envío a domicilio')}</span><b>${D.valor?fmt(D.valor):'Por confirmar'}</b></div>`:''}
 ${T.hay&&T.unico&&(T.desp||q.grupos.length>1)?`${T.desp?`<div class="re"><div class="su"><div><span>Productos</span><b>${fmt(T.prod)}</b></div><div><span>Despacho</span><b>${fmt(T.desp)}</b></div></div></div>`:''}<div class="tt"><span>TOTAL<small>${T.desp?'IVA y despacho incluidos':'IVA incluido'}</small></span><b>${fmt(T.total)}</b></div>`:''}
 ${pie('Precios con<br>IVA incluido')}</div>`;
}
let LIBS=null;
function cargarLibs(){if(window.html2canvas&&window.jspdf)return Promise.resolve();if(LIBS)return LIBS;
 const one=u=>new Promise((ok,ko)=>{const t=document.createElement('script');t.src=u;t.onload=ok;t.onerror=()=>ko(new Error('No pude cargar '+u));document.head.appendChild(t)});
 LIBS=Promise.all([one('lib/html2canvas.min.js'),one('lib/jspdf.umd.min.js')]).catch(e=>{LIBS=null;throw e});return LIBS}
async function dibujar(html,base){
 $('qbox').innerHTML=html;
 await Promise.all([cargarLibs(),...[...$('qbox').querySelectorAll('img')].map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r}))]);
 if(document.fonts)await Promise.all(["800 17px 'Barlow Condensed'","700 20px 'Barlow Condensed'","600 15px 'Barlow Condensed'","600 16px Barlow","500 13px Barlow","400 13px Barlow"].map(f=>document.fonts.load(f).catch(()=>{})));
 const bg=new Image();bg.src='img/marca.jpg';if(bg.decode)await bg.decode().catch(()=>{});
 const hoja=$('qq');hoja.style.height=Math.ceil(hoja.getBoundingClientRect().height)+'px'; // alto entero: sin línea blanca al final
 const cv=await html2canvas(hoja,{scale:3,backgroundColor:'#ffffff',logging:false});
 $('qbox').innerHTML='';
 // Archivos listos de antemano: así "Compartir" funciona en iPhone al primer toque.
 const png=await new Promise(r=>cv.toBlob(r,'image/png'));
 const {jsPDF}=window.jspdf;const mmW=148,mmH=mmW*cv.height/cv.width;
 const pdf=new jsPDF({unit:'mm',format:[mmW,mmH],orientation:'portrait'});
 pdf.addImage(cv.toDataURL('image/jpeg',0.92),'JPEG',0,0,mmW,mmH);
 ARCH={png:new File([png],base+'.png',{type:'image/png'}),pdf:new File([pdf.output('blob')],base+'.pdf',{type:'application/pdf'}),url:URL.createObjectURL(png)};
 return ARCH.url;
}
function botonesEnvio(fnWA){return `<p class="lab" style="margin-top:0">Imagen</p>
  <div class="g2"><button class="btn red" onclick="compartir('png')">Compartir</button><button class="btn sl" onclick="descargar('png')">Descargar</button><button class="btn sl" onclick="copiarImg()">Copiar</button><button class="btn sl" onclick="abrirImg()">Abrir</button></div>
  <p class="lab">PDF</p>
  <div class="g2"><button class="btn red" onclick="compartir('pdf')">Compartir</button><button class="btn sl" onclick="descargar('pdf')">Descargar</button></div>
  <p class="lab">Mensaje de WhatsApp</p>
  <button class="btn gr" style="margin-top:0" onclick="${fnWA}(true)">Abrir WhatsApp con el texto</button>
  <button class="btn sl" onclick="${fnWA}(false)">Copiar texto</button>`}
PINTA.vista=async()=>{
 titulo('COTIZACIÓN N° '+Q.num,vehTxt(Q.vehiculo)||'Lista para enviar');ARCH={};
 const vend=Q.venta&&Q.venta.orden;
 $('view').innerHTML=`<div class="bd wide"><div class="cols"><div class="prev" id="pv"><p class="empty">Preparando imagen…</p></div><div class="side">
  ${botonesEnvio('waCot')}
  ${(()=>{const L=[];let mn=0,mx=0,ivMn=0,ivMx=0,grupos=0,falta=0;
   Q.grupos.forEach(g=>{const Gs=g.opciones.map(o=>({o,G:ganOpc(o,dtoQ(Q,g))})).filter(x=>x.G);
    if(!Gs.length){if(g.opciones.length)falta++;return}grupos++;
    Gs.forEach(({o,G})=>L.push(`<div style="gap:10px"><span>${esc(g.titulo)} · ${esc(o.nombre)}</span><b style="color:${G.caja<0?'#b30d29':'var(--verde)'};white-space:nowrap">${fmt(G.caja)}</b></div>`));
    const cs=Gs.map(x=>x.G.caja),is=Gs.map(x=>x.G.iva);mn+=Math.min(...cs);mx+=Math.max(...cs);ivMn+=Math.min(...is);ivMx+=Math.max(...is)});
   if(!L.length)return '';const rango=mn===mx?fmt(mx):fmt(mn)+' a '+fmt(mx);
   return `<p class="lab">Ganancia estimada · solo para ti</p><div class="tbox" style="margin-top:0">${L.join('')}
    <div class="g" style="color:var(--verde)"><span>TOTAL COTIZACIÓN</span><span style="white-space:nowrap">${rango}</span></div>
    <p class="hint" style="text-align:left;margin:4px 0 0">${mn!==mx?'Depende de la calidad que elija el cliente. ':''}En caja, sin descontar IVA. Ojo: aparta <b style="color:#b30d29">${ivMn===ivMx?fmt(ivMx):fmt(ivMn)+' a '+fmt(ivMx)}</b> de IVA.${falta?` Falta tu costo en ${falta} producto${falta>1?'s':''}.`:''}${Q.despacho&&num(Q.despacho.valor)?' El despacho no está incluido.':''} No sale en la imagen, PDF ni WhatsApp.</p></div>`})()}

  <p class="lab">Venta</p>
  <button class="btn red" style="margin-top:0" onclick="abrirVenta()">${vend?'VER ORDEN DE VENTA N° '+Q.venta.orden:'PASAR A VENTA'}</button>
  <button class="btn sl" onclick="pedirProv()">Pedir al proveedor</button>
  <div class="g2" style="margin-top:8px"><button class="btn sl" onclick="ir('editar')">Editar</button><button class="btn sl" onclick="duplicar(Q)">Duplicar</button></div>
 </div></div></div>`;
 try{const url=await dibujar(cotHTML(Q),'Cotizacion-'+Q.num+(Q.vehiculo.patente?'-'+Q.vehiculo.patente.replace(/[^A-Z0-9]/gi,''):''));if($('pv'))$('pv').innerHTML=`<img src="${url}" alt="Cotización">`}
 catch(e){if($('pv'))$('pv').innerHTML='<p class="empty">No pude dibujar la imagen: '+esc(e.message||e)+'</p>'}
};
function listoArch(){if(!ARCH.png){toast('Espera un segundo, estoy terminando la imagen');return false}return true}
function compartir(tipo){
 if(!listoArch())return;const f=ARCH[tipo];
 if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f]}).catch(e=>{if(e&&e.name!=='AbortError')toast('No se pudo compartir. Usa Descargar.')});return}
 descargar(tipo);
}
function descargar(tipo){if(!listoArch())return;const f=ARCH[tipo];const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.appendChild(a);a.click();a.remove();toast('Descargando '+f.name)}
function copiarImg(){
 if(!listoArch())return;
 try{navigator.clipboard.write([new ClipboardItem({'image/png':ARCH.png})]).then(()=>toast('Imagen copiada. Pégala en el chat.'),()=>toast('Tu navegador no deja copiar imágenes. Usa Compartir o Descargar.',4500))}
 catch(e){toast('Tu navegador no deja copiar imágenes. Usa Compartir o Descargar.',4500)}
}
function abrirImg(){if(!listoArch())return;if(!window.open(ARCH.url,'_blank'))toast('Tu navegador bloqueó la ventana.')}
function telWA(t){let d=String(t||'').replace(/\D/g,'');if(!d)return'';if(d.length===9&&d[0]==='9')d='56'+d;if(d.length===8)d='569'+d;return d}
function enviarTexto(tel,t,abrir){
 if(abrir){const u='https://wa.me/'+telWA(tel)+'?text='+encodeURIComponent(t);if(!window.open(u,'_blank'))location.href=u;return}
 const viejo=()=>{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;top:0;opacity:0';document.body.appendChild(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}a.remove();toast(ok?'Texto copiado':'No se pudo copiar')};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(()=>toast('Texto copiado. Pégalo en WhatsApp.'),viejo);else viejo();
}
function textoWA(q){
 const v=q.vehiculo||{};let t=`*FRENOS RINGSHEIM*\nCotización N° ${q.num}\n${vehTxt(v)}${v.patente?' · '+v.patente:''}\n`;
 if(q.descuento>0)t+=`\n*Descuento especial: -${q.descuento}%*\n`;
 for(const g of q.grupos){const d=dtoQ(q,g);t+=`\n*${g.titulo}*${d&&d!=q.descuento?` (Descuento especial -${d}%)`:''}\n`;for(const o of g.opciones)t+=d?`• ${o.nombre}: ~${fmt(o.precio)}~ ${fmt(conDto(o.precio,d))}\n`:`• ${o.nombre}: ${fmt(o.precio)}\n`}
 if(q.despacho&&(q.despacho.valor||q.despacho.direccion||q.despacho.tipo))t+=`\n*${q.despacho.tipo||'Despacho a domicilio'}${bultosDe(q)>1?` · ${bultosDe(q)} bultos`:''}*\n• ${q.despacho.direccion||'Envío a domicilio'}: ${q.despacho.valor?fmt(q.despacho.valor):'por confirmar'}\n`;
 // Con varias calidades no va total: un "total desde" confunde al cliente.
 const T=totales(q);if(T.hay&&T.unico&&(T.desp||q.grupos.length>1))t+=`\n*TOTAL: ${fmt(T.total)}*${T.desp?' (incluye despacho)':''}\n`;
 t+=`\nPrecios con IVA incluido. Válida hasta ${dmy(q.valida)}.\n${AJ().instagram}`;return t;
}
function waCot(abrir){enviarTexto(Q.telefono,textoWA(Q),abrir)}

// ---------- Cotizaciones ----------
let BUSCA='',FILTRO='Pendientes';
function estadoDe(c){if(c.estado==='Vendida'||c.estado==='Perdida')return c.estado;if(c.valida&&c.valida<hoyISO())return 'Vencida';return 'Abierta'}
const CHIP={Abierta:'cA',Vendida:'cV',Perdida:'cP',Vencida:'cX'};
PINTA.lista=()=>{
 const C=COTS();titulo('COTIZACIONES',C.length+' en total');
 if(FILTRO==='Abierta')FILTRO='Pendientes';
 const fs=['Pendientes','Vencida','Perdida','Todas'];if(!fs.includes(FILTRO))FILTRO='Pendientes';
 const nP=C.filter(c=>estadoDe(c)==='Abierta').length;
 $('view').innerHTML=`<div class="bd"><input class="search" placeholder="Buscar patente, cliente, auto o N°" value="${esc(BUSCA)}" oninput="BUSCA=this.value;pintaL()">
 <div class="opt" style="margin-top:8px">${fs.map(f=>`<button style="min-width:0;padding:7px 4px;font-size:13px" class="${FILTRO===f?'on':''}" onclick="FILTRO='${f}';PINTA.lista()">${f==='Todas'||f==='Pendientes'?f:f+'s'}${f==='Pendientes'&&nP?` <span class="nb">${nP}</span>`:''}</button>`).join('')}</div><div id="ll"></div></div>`;pintaL();
};
// De dónde vino cada cotización o venta (para no repetirla en dos listas).
function origenDe(c){const o=[];if(c.pedidoWeb)o.push('pedido web '+c.pedidoWeb);else if(c.carroWeb)o.push('carro de la tienda');else if(c.origen==='web')o.push('tienda web');
 if(c.venta&&c.venta.orden)o.unshift('viene de cotización N° '+c.num);return o.join(' · ')}
function pintaL(){
 const b=norm(BUSCA.trim());
 const ok=c=>!b||norm([c.num,c.vehiculo.patente,vehTxt(c.vehiculo),c.cliente,c.telefono,c.venta&&c.venta.orden].join(' ')).includes(b);
 const L=COTS().filter(c=>(FILTRO==='Todas'||estadoDe(c)===(FILTRO==='Pendientes'?'Abierta':FILTRO))&&ok(c));const seg=FILTRO==='Pendientes'?L.filter(sinResp).length:0;
 $('ll').innerHTML=L.length?(FILTRO==='Pendientes'?`<p class="lab">Cotizaciones enviadas${seg?` · <span style="color:#b30d29">${seg} sin respuesta</span>`:''}</p>`:'')+L.map(tarjetaCot).join(''):`<p class="empty">${b?'No hay coincidencias':FILTRO==='Pendientes'?'Nada pendiente. ¡Todo al día!':'No hay cotizaciones aquí'}</p>`;
}
function tarjetaCot(c){const T=totales(c),e=estadoDe(c),dd=Math.floor((new Date(hoyISO())-new Date(String(c.fecha||hoyISO()).slice(0,10)))/864e5);return `<div class="res ${e==='Vendida'?'vend':''}"><b>N° ${c.num} · ${esc(vehTxt(c.vehiculo)||'Sin vehículo')}</b><span class="chip ${CHIP[e]}">${e}${c.venta&&c.venta.orden?' · orden '+c.venta.orden:''}</span>
  <small>${esc([c.vehiculo.patente,c.cliente,dmy(c.fecha),T.hay?(T.unico?'':'desde ')+fmt(T.total):''].filter(Boolean).join(' · '))}</small>${origenDe(c)?`<small class="orig">↳ ${esc(origenDe(c))}</small>`:''}
  ${e==='Abierta'&&sinResp(c)?`<span class="seg">⏱ Sin respuesta ${dd} día${dd===1?'':'s'}${c.telefono?` <a onclick="recordar(${c.num})">Enviar seguimiento</a>`:''} <a onclick="waMano(${c.num})">Ya le escribí</a></span>`:e==='Abierta'&&waTxt(c)?`<small class="wae${waHoy(c)?' hoy':''}">${waTxt(c)}</small>`:''}
  <div class="acts"><button class="rd" onclick="abrir(${c.num})">Abrir</button><button onclick="dupNum(${c.num})">Duplicar</button>
  ${e==='Vendida'?`<button class="rd" onclick="abrirNum(${c.num});abrirVenta()">Orden de venta</button>`:`<button class="rd" onclick="abrirNum(${c.num});abrirVenta()">Pasar a venta</button>`}
  ${e==='Perdida'?`<button onclick="marcar(${c.num},'Abierta')">Reabrir</button>`:e!=='Vendida'?`<button onclick="marcar(${c.num},'Perdida')">Perdida</button>`:''}
  ${c.telefono&&e==='Abierta'&&sinResp(c)?'':telCot(c)?`<button class="cwwa" onclick="escribir(${c.num})">Escribir por WhatsApp</button>`:''}
  <button class="del" onclick="eliminarCot(${c.num})" aria-label="Eliminar">Eliminar</button></div></div>`}
const DIAS_SEG=2; // días sin respuesta para enviar seguimiento
const sinResp=c=>c.estado==='Abierta'&&Math.floor((new Date(hoyISO())-new Date([c.fecha||hoyISO(),c.seguidoF||''].map(f=>String(f).slice(0,10)).sort().pop()))/864e5)>=DIAS_SEG; // cuenta desde la última vez que se le escribió
const buscar=n=>copia(DB.r['cot/'+n]);
function abrirNum(n){Q=buscar(n)}
function abrir(n){Q=buscar(n);ir('vista')}
function dupNum(n){duplicar(buscar(n))}
function duplicar(q){Q=copia(q);Q.num=null;Q.estado='Abierta';delete Q.fecha;delete Q.valida;delete Q.venta;delete Q.upd;ir('editar');toast('Copia lista. Cambia lo que necesites y presiona LISTO.',4000)}
function eliminarCot(n){const c=buscar(n);if(!c)return;
 if(c.estado==='Vendida'||(c.venta&&c.venta.orden)){alert('La N° '+n+' ya está vendida'+(c.venta&&c.venta.orden?' (orden '+c.venta.orden+')':'')+'.\n\nPara eliminarla, primero abre la Orden de venta y toca "Anular esta venta". Después podrás eliminarla.');return}
 if(!confirm('¿Eliminar la cotización N° '+n+(vehTxt(c.vehiculo)?' · '+vehTxt(c.vehiculo):'')+'?\n\nYa no aparecerá en la app. El número no se vuelve a usar.'))return;
 c.borrado=true;c.estado='Borrada';guardar('cot/'+n,c);PINTA[VISTA]();toast('N° '+n+' eliminada')}
function marcar(n,e){const c=buscar(n);c.estado=e;guardar('cot/'+n,c);PINTA[VISTA]();toast('N° '+n+' marcada como '+e)}
// El auto como lo diría una persona: "NEW CX5 2.0" es "Mazda CX5", "GRAND VITARA 2.4" es "Grand Vitara".
// NEW y ALL NEW no son parte del nombre. Estos modelos necesitan dos palabras; el resto se nombra con la primera.
const AUTO2=/^(?:(?:GRAND|GRAN|SANTA|LAND|FJ|SUPER|FUN|MAXI|RANGE|SERIE|CLASE|MODEL) [^\s/]+|(?:URBAN CRUISER|CROSS FOX|TRAIL BLAZER|MONTERO SPORT|(?:COROLLA|YARIS|ECLIPSE|T) CROSS|4 RUNNER|X TRAIL|D MAX|[CHBW]R V|(?:BT|F|L|H|CX|CS) \d+)(?![^\s/]))/;
function autoCorto(v){const lim=x=>String(x||'').replace(/\s+/g,' ').trim().toUpperCase();const marca=lim(v&&v.marca);let m=lim(v&&v.modelo);
 if(marca&&m.startsWith(marca+' '))m=m.slice(marca.length+1);
 m=m.replace(/^(?:(?:THE|ALL)[ -])?(?:NEW|NUEV[OA])(?: |$)/,'');if(!m)return'';
 const auto=(AUTO2.exec(m)||[m.split(' ')[0]])[0];
 const cap=t=>t.split(/([ -])/).map(w=>/\d/.test(w)||w.length<3&&w!=='FE'&&w!=='FÉ'?w:w.charAt(0)+w.slice(1).toLowerCase()).join('');
 // Modelos que son solo un número o una sigla corta (Mazda 2, Peugeot 208, BMW X3) van con la marca.
 return(auto.length<=4&&/\d/.test(auto)&&marca?(/^(?:BMW|JAC|BYD|GAC|GMC)$/.test(marca)?marca:cap(marca.split(' ')[0]))+' ':'')+cap(auto)}
// Qué cotizó y para qué auto, en palabras: "pastillas y discos" + " para tu Swift".
function queCot(c){const tipos=[...new Set(c.grupos.map(g=>({pastillas:'pastillas',discos:'discos',tambores:'tambores',zapatas:'zapatas',liquido:'líquido de frenos'}[g.tipo]||g.titulo.toLowerCase())))];
 const que=tipos.length>1?tipos.slice(0,-1).join(', ')+' y '+tipos.slice(-1):tipos[0]||'repuestos';
 const a=autoCorto(c.vehiculo);return{que,autoT:a?' para tu '+a:''}}
const telCot=c=>c.telefono||(c.venta&&c.venta.tel)||'';
// Escribir por WhatsApp desde cualquier cotización: abre el chat del cliente con un saludo según cómo está la cotización.
function escribir(n){const c=buscar(n);const tel=telCot(c);if(!tel)return;const nom=(c.cliente||'').trim().split(' ')[0];const{que,autoT}=queCot(c);const e=estadoDe(c);
 const t=e==='Vendida'?`Hola${nom?' '+nom:''}, te escribe Frenos Ringsheim por tu compra de ${que}${autoT}${c.venta&&c.venta.orden?' (orden N° '+c.venta.orden+')':''}. `
  :e==='Abierta'?`Hola${nom?' '+nom:''}, te escribe Frenos Ringsheim por la cotización N° ${c.num} de ${que}${autoT}. ¿Tienes alguna duda o te ayudo a confirmarla?`
  :`Hola${nom?' '+nom:''}, te escribe Frenos Ringsheim por la cotización N° ${c.num} de ${que}${autoT}. Si todavía la necesitas, te la actualizo con los precios de hoy.`;
 enviarTexto(tel,t,true)}
function recordar(n){const c=buscar(n);const nom=(c.cliente||'').trim().split(' ')[0];
 const{que,autoT}=queCot(c);
 const vig=c.valida&&c.valida>=hoyISO()?` Sigue vigente hasta el ${c.valida.slice(8,10)}/${c.valida.slice(5,7)}.`:' Si quieres te la actualizo con los precios de hoy.';
 const t=`Hola${nom?' '+nom:''}, ¿pudiste revisar la cotización de ${que}${autoT}?${vig} Cualquier duda me cuentas. Saludos, Frenos Ringsheim.`;
 enviarTexto(c.telefono,t,true)}

// ---------- Venta ----------
// Una venta está pagada si fue en transferencia o efectivo, o con link cuando llegó el pago. Marcarla a mano manda.
function pagoMPDe(q){return typeof pagoRef==='function'&&typeof refVenta==='function'?pagoRef(refVenta(q)):null}
function pagado(q){
 const V=q&&q.venta;if(!V||!V.orden)return false;
 if(V.pagado===true)return true;if(V.pagado===false)return false; // marcado a mano
 if(!V.pago||V.pago==='Pendiente')return false;
 if(V.pago==='Link de pago')return num(V.recibido)>0||!!pagoMPDe(q);
 return true;
}
const PAGOS=['Transferencia','Link de pago','Efectivo','Pendiente'];
// Forma de entrega de la venta: las mismas cuatro de la tienda, en cualquier comuna. No son otro valor de venta.entrega: todas son "Envío a domicilio" con su
// despacho.tipo, igual que cuando vienen elegidas desde la cotización o la tienda. Así la etiqueta, el seguimiento, los avisos y la ganancia las tratan igual.
const TIPO_V=Object.fromEntries(Object.entries(NOM_ENV).map(([t,n])=>[n,t]));
const ENT_V=[...Object.keys(TIPO_V),'Retiro'];
const ENT_OFF=['Retiro','Envío gratis']; // apagadas por ahora: para volver a ofrecerlas, sácalas de esta lista. Las ventas que ya las usan las siguen mostrando.
const COSTO_REP=5000; // lo que se le paga al repartidor por un express: se propone, se puede cambiar
const entV=q=>q.venta.entrega!=='Envío a domicilio'?q.venta.entrega:Object.keys(TIPO_V).find(k=>TIPO_V[k]===(q.despacho||{}).tipo)||'Blue Express a domicilio';
const esRep=q=>esExpress(q)||esContra(q); // lo lleva el repartidor, no Blue Express
let VE={}; // esta venta en pantalla: opciones ya mostradas, cómo venía el envío y si el cobro lo escribió Charlie
function ve(){if(VE.q!==Q){const V=Q.venta,d=Q.despacho||{};VE={q:Q,x:new Set(V.orden&&gratis(V)?['Envío gratis']:[]),e:entV(Q),tipo:d.tipo||'',auto:d.auto,costo:V.envioCosto,cobro:num(V.envioCobro),mano:false,toco:false}}return VE}
function entSi(x){const s=ve().x;if(x===entV(Q)||!ENT_OFF.includes(x))s.add(x);return s.has(x)}
const conTipo=(t,tipo)=>{const x=String(t||''),k=TIPOS_D.find(k=>x.startsWith(k+' · '));return k?tipo+x.slice(k.length):x};
const dirSola=t=>{const x=String(t||''),k=TIPOS_D.find(k=>x.startsWith(k+' · '));return k?x.slice(k.length+3):x};
// La dirección se ve sin la forma de envío adelante (ya está en los botones), pero se guarda con ella, como siempre.
function ponDir(t){const V=Q.venta,x=String(V.direccion||''),s=dirSola(x);V.direccion=x.slice(0,x.length-s.length)+t;if(!t.trim())V.direccion='';pintaTV()}
const entTxt=q=>q.venta.entrega==='Envío a domicilio'&&['Punto Blue Express','Domicilio express','Contra entrega'].includes((q.despacho||{}).tipo)?verTipo(q.despacho.tipo):q.venta.entrega;
// Comuna de la venta: la de la cotización si sigue en la dirección; si no, la que esté escrita en la dirección ("Los Aromos 12, Macul").
function comV(){const d=Q.despacho||{},c=comunaDe(d.comuna),P=String(Q.venta.direccion||'').split(/ · |,/).map(comunaDe).filter(Boolean);return c&&P.some(x=>x.n===c.n)?c:P[0]||c}
// Cobro según Ajustes > Envío, la comuna y la caja de lo que llevó. Express y contra entrega tienen valor fijo.
function cobroV(tipo){const E=envPrecios();if(tipo==='Domicilio express')return EXPRESS()||null;if(tipo==='Contra entrega')return Number(E.contraValor)||null;
 const c=comV(),G=Q.grupos.map((g,i)=>({g,s:Q.venta.sel[i]})).filter(x=>x.s!==-1).map(({g,s})=>s>=0&&g.opciones[s]?{...g,opciones:[g.opciones[s]]}:g);
 return c&&G.length?TALLAS.valor(E,c.r,cajaQ({grupos:G}),tipo==='Punto Blue Express')||null:null}
const cobroFijo=()=>!!Q.venta.orden||(typeof pagadaWeb==='function'&&pagadaWeb(Q)); // venta hecha o ya pagada: su cobro no se mueve solo
function proponeRep(){const V=Q.venta;if(!num(V.envioCosto))V.envioCosto=COSTO_REP}
function ponEntrega(e,quieto){
 const V=Q.venta,d=Q.despacho=Q.despacho||{direccion:'',valor:0};if(entV(Q)===e)return;
 const a=ve(),t=TIPO_V[e],igual=e===a.e;
 if(!t)V.entrega=e;
 else{
  if(esExpress(Q)&&num(V.envioCosto)===COSTO_REP)V.envioCosto=num(a.costo)!==COSTO_REP?a.costo:'';
  V.direccion=conTipo(V.direccion,t);if(V.etq&&V.etq.dir)V.etq.dir=conTipo(V.etq.dir,t);
  d.tipo=igual?a.tipo:t;d.auto=igual?a.auto:false;V.entrega='Envío a domicilio';
  if(t==='Domicilio express')proponeRep();
  a.toco=!igual||!a.cobro;
  if(!cobroFijo()&&!a.mano)V.envioCobro=igual&&a.cobro?a.cobro:cobroV(t)||0}
 if(!quieto)PINTA.venta();
}
// Terminó de escribir la dirección: si la nueva comuna no tiene el envío elegido, pasa a Blue Express a domicilio. En una venta hecha o pagada no cambia nada.
function dirLista(){const c=comV(),t=(Q.despacho||{}).tipo;if(!c||cobroFijo()||!comunaFuera(c.n,t))return;
 const a=ve();ponEntrega('Blue Express a domicilio',true);a.mano=false;a.toco=true;Q.despacho.auto=false;Q.venta.envioCobro=cobroV('A domicilio')||0;
 document.querySelectorAll('.opt.ent button').forEach(b=>b.classList.toggle('on',!!b.querySelector('[data-ev="Blue Express a domicilio"]')));
 const i=$('cobv'),k=$('cosv'),l=$('cosl'),V=Q.venta;if(i)i.value=V.envioCobro?fmt(V.envioCobro):'';if(k)k.value=V.envioCosto!==''&&V.envioCosto!=null?fmt(V.envioCosto):'';if(l)l.textContent='Costo Blue Express';
 toast(`En ${c.n} no hay ${NOM_ENV[t].toLowerCase()}: quedó en Blue Express a domicilio.`,5000);pintaTV()}

// Precio bajo cada opción, cobro propuesto y aviso. Se actualizan en su lugar, sin repintar, para no perder lo que se está escribiendo.
function pintaCobro(){const V=Q.venta,a=ve(),d=Q.despacho||{},b=document.querySelectorAll('[data-ev]');if(!b.length)return;
 const cv=comV(),cn=cv?cv.n:'';ec(cn);const sel=V.entrega==='Envío a domicilio'?d.tipo||'A domicilio':'';
 b.forEach(x=>{const t=TIPO_V[x.dataset.ev],v=cobroV(t);x.textContent=v?fmt(v):'';x.parentNode.style.display=verEnv(cn,t,sel)?'':'none'});
 const h=$('cobh');if(!h)return;const tipo=d.tipo||'A domicilio',v=cobroV(tipo);
 if(a.toco&&!a.mano&&!cobroFijo()&&num(V.envioCobro)!==(v||0)){V.envioCobro=v||0;const i=$('cobv');if(i)i.value=v?fmt(v):''}
 const c=comV(),n=num(V.envioCobro),fuera=c?fueraTienda(c.n,tipo):'';
 const usar=v&&v!==n?` <a href="#" onclick="Q.venta.envioCobro=${v};ve().mano=false;PINTA.venta();return false">Usar ${fmt(v)}</a>`:'';
 h.innerHTML=[!n&&!entSi('Envío gratis')?'<b style="color:#b30d29">Falta lo que le cobras al cliente por el despacho.</b>':'',
  v==null?(c?'No pude calcular tu tarifa: escribe el cobro.':'Escribe la comuna en la dirección y te propongo el cobro.'):v===n?(fuera?'':'Igual que en la tienda.'):`${fuera?'Tu precio es':'🛒 En la tienda sale'} <b>${fmt(v)}</b>.${usar}`,fuera].filter(Boolean).join(' ')}
function abrirVenta(){
 const d=Q.despacho||{};
 Q.venta=Q.venta||{sel:Q.grupos.map(g=>g.opciones.length===1?0:null),costos:Q.grupos.map(()=>''),pago:'',entrega:d.valor||d.direccion||d.tipo?'Envío a domicilio':'',direccion:despTxt(d)||'',envioCobro:d.valor||0,envioCosto:'',nombre:Q.cliente||'',tel:Q.telefono||'',rut:'',correo:(Q.contacto&&Q.contacto.correo)||'',proveedor:'',fechaCompra:hoyISO(),nota:''};
 const V=Q.venta;while(V.sel.length<Q.grupos.length){V.sel.push(null);V.costos.push('')}
 // costos conocidos del inventario se sugieren solos
 Q.grupos.forEach((g,i)=>{if(V.costos[i]===''&&V.sel[i]!=null&&V.sel[i]>=0){const o=g.opciones[V.sel[i]];const c=o?costoDe(o):0;if(c)V.costos[i]=c}});
 if(entV(Q)==='Envío express'&&V.envioCosto==='')proponeRep();VE={};
 ir('venta');
}
function lineasVenta(q){const V=q.venta;return q.grupos.map((g,i)=>{const s=V.sel[i];if(s==null||s===-1)return null;const o=g.opciones[s];if(!o)return null;return {titulo:g.titulo,nombre:o.nombre,precio:conDto(o.precio,dtoQ(q,g)),costo:num(V.costos[i]),sku:o.sku,codigo:o.codigo,cant:g.cant}}).filter(Boolean)}
// Código y SKU de lo vendido, para pedirlo al proveedor. Solo se ve en la app: nunca va en los documentos del cliente.
const codTxt=o=>[o.codigo?`Código <b>${esc(codVer(o.codigo))}</b>`:'',o.sku?`SKU <b>${esc(o.sku)}</b>`:''].filter(Boolean).join(' · ');
function codsVenta(q){return lineasVenta(q).map(l=>`<small class="cods">${esc(l.titulo)} · ${esc(l.nombre)}<br>${codTxt(l)||'Sin código guardado'}</small>`).join('')}
const gratis=V=>!!V&&V.entrega==='Envío a domicilio'&&!num(V.envioCobro);
function totVenta(q){
 const V=q.venta;const L=lineasVenta(q);const iva=IVA();
 const prod=L.reduce((t,l)=>t+l.precio,0);const envio=V.entrega==='Envío a domicilio';const env=envio?num(V.envioCobro):0;const total=prod+env;const neto=Math.round(total/(1+iva/100));
 const costo=L.reduce((t,l)=>t+l.costo,0);const conCostos=L.length>0&&L.every(l=>l.costo);
 const gan=conCostos?Math.round(prod/(1+iva/100))-costo:null;
 const genv=envio&&V.envioCosto!==''&&V.envioCosto!=null?env-num(V.envioCosto):(envio?null:0);
 const listo=gan!=null&&genv!=null;
 const rec=V.pago==='Link de pago'?num(V.recibido):0;const com=rec?total-rec:0;
 const caja=listo?total-Math.round(costo*(1+iva/100))-(envio?num(V.envioCosto):0)-com:null;
 const gt=listo?gan+genv-com:null;
 return {L,prod,env,total,neto,ivaM:total-neto,costo,gan,genv,caja,gt,ivaSII:listo?caja-gt:null,listo,rec,com};
}
function fv(t,k,ph='',type='text'){return `<div class="f"><small>${t}</small><input type="${type}" placeholder="${ph}" value="${esc(Q.venta[k])}" oninput="Q.venta.${k}=this.value"></div>`}
// Cambiar la forma de pago borra la marca puesta a mano: así una venta "Pendiente" nunca queda como pagada.
function ponPago(p){const V=Q.venta;if(V.pago!==p){V.pago=p;delete V.pagado;delete V.pagadoFecha}PINTA.venta()}
PINTA.venta=()=>{
 const V=Q.venta;
 titulo(V.orden?'ORDEN DE VENTA N° '+V.orden:'PASAR A VENTA','Cotización N° '+Q.num+' · '+(vehTxt(Q.vehiculo)||''));
 $('view').innerHTML=`<div class="bd">
 <p class="lab" style="margin-top:4px">1 · Qué compró el cliente</p>
 ${Q.grupos.map((g,i)=>`<div class="card"><div class="ch"><span style="flex:1;font:800 15px 'Barlow Condensed';color:var(--rojo);letter-spacing:.04em;text-transform:uppercase">${esc(g.titulo)}</span></div>
  <div style="padding:6px 12px 10px">${g.opciones.map((o,oi)=>`<label class="rad"><input type="radio" name="g${i}" ${V.sel[i]===oi?'checked':''} onchange="elegir(${i},${oi})"><span>${esc(o.nombre)}${codTxt(o)?`<small class="codo">${codTxt(o)}</small>`:''}</span><b>${fmt(conDto(o.precio,dtoQ(Q,g)))}</b></label>`).join('')}
  <label class="rad" style="color:var(--gris);font-size:13.5px"><input type="radio" name="g${i}" ${V.sel[i]===-1?'checked':''} onchange="elegir(${i},-1)"><span style="font-weight:500">No lo llevó</span></label>
  <div class="f" style="margin-top:4px"><small>Costo proveedor neto, sin IVA${/par/i.test(g.titulo)?', total del par':''} (solo para ti)</small><input inputmode="numeric" placeholder="Costo pendiente" value="${V.costos[i]?fmt(V.costos[i]):''}" onchange="Q.venta.costos[${i}]=num(this.value)||'';this.value=Q.venta.costos[${i}]?fmt(Q.venta.costos[${i}]):'';pintaTV()"></div></div></div>`).join('')}
 <button class="btn sl" onclick="pedirProv()">Pedir al proveedor</button>
 <p class="hint" style="text-align:left;margin:6px 0 0">Si todavía no sabes el costo, déjalo vacío y guarda igual. La venta queda con "Costo pendiente" y lo anotas cuando el proveedor te responda.</p>
 <div class="vg" style="margin-top:8px">${fv('Proveedor','proveedor')}${fv('Fecha de compra','fechaCompra','','date')}</div>
 <p class="lab">2 · Cliente</p>
 <div class="vg">${fv('Nombre','nombre')}${fv('Teléfono','tel','+56 9 ...','tel')}${fv('RUT (opcional)','rut')}${fv('Correo (opcional)','correo','','email')}</div>
 <p class="lab">3 · Pago</p><div class="opt">${PAGOS.map(x=>`<button class="${V.pago===x?'on':''}" onclick="ponPago('${x}')">${x}</button>`).join('')}</div>
 ${V.pago==='Link de pago'?`<div class="f" style="margin-top:8px"><small>Monto recibido (lo que te llegó de Mercado Pago, solo para ti)</small><input inputmode="numeric" placeholder="$0" value="${num(V.recibido)?fmt(V.recibido):''}" onchange="Q.venta.recibido=num(this.value)||'';this.value=Q.venta.recibido?fmt(Q.venta.recibido):'';pintaTV()"></div><p class="hint" style="text-align:left;margin:6px 0 0">La diferencia con el total es la comisión del link y se descuenta de tu ganancia. <a href="#" id="mpb" onclick="mpTraer();return false" style="color:var(--rojo);font-weight:700">Traer de Mercado Pago</a></p>`:''}
 <p class="lab">4 · Entrega</p><div class="opt ent">${ENT_V.filter(entSi).map(x=>`<button class="${entV(Q)===x?'on':''}" onclick="ponEntrega('${x}')">${x}${TIPO_V[x]?`<small data-ev="${x}"></small>`:''}</button>`).join('')}</div>
 ${V.entrega==='Envío a domicilio'?`<div class="f" style="margin-top:8px"><small>${(Q.despacho||{}).tipo==='Punto Blue Express'?'Punto, o dirección del cliente para elegir el más cercano, y comuna':'Dirección, número/depto y comuna'}</small><input value="${esc(dirSola(V.direccion))}" oninput="ponDir(this.value)" onchange="dirLista()"></div>
  ${entSi('Envío gratis')?`<div class="opt" style="margin-top:8px"><button class="${gratis(V)?'on':''}" onclick="Q.venta.envioCobro=gratis(Q.venta)?(Q.despacho&&Q.despacho.valor||0):0;PINTA.venta()">${gratis(V)?'✓ ':''}Envío gratis (lo pago yo)</button></div>
  ${gratis(V)?`<p class="hint" style="text-align:left;margin:6px 0 0">El cliente no paga despacho. Anota abajo lo que pagas ${esRep(Q)?'al repartidor':'a Blue Express'}: se descuenta de la ganancia de esta venta.</p>`:''}`:''}
  <div class="vg" style="margin-top:6px"><div class="f"><small>Cobro al cliente</small><input id="cobv" inputmode="numeric" value="${V.envioCobro?fmt(V.envioCobro):''}" onchange="Q.venta.envioCobro=num(this.value);ve().mano=true;this.value=fmt(Q.venta.envioCobro);pintaTV()"></div><div class="f"><small><span id="cosl">${esRep(Q)?'Costo repartidor':'Costo Blue Express'}</span> (solo para ti)</small><input id="cosv" inputmode="numeric" value="${V.envioCosto!==''&&V.envioCosto!=null?fmt(V.envioCosto):''}" onchange="Q.venta.envioCosto=this.value.trim()===''?'':num(this.value);this.value=Q.venta.envioCosto!==''?fmt(Q.venta.envioCosto):'';pintaTV()"></div></div><p class="hint" id="cobh" style="text-align:left;margin:6px 0 0"></p>`:''}
 <p class="lab">Documento</p><div class="opt"><button class="${V.factura?'on':''}" onclick="Q.venta.factura=!Q.venta.factura;PINTA.venta()">${V.factura?'✓ ':''}Pide factura (mostrar neto e IVA)</button></div>
 <p class="hint" style="text-align:left;margin:6px 0 0">${V.factura?'La orden mostrará el neto y el IVA por separado.':'La orden muestra solo el total, con IVA incluido. Con boleta también se paga IVA.'}</p>
 <div id="ivaf"></div>
 <div class="f" style="margin-top:8px"><small>Nota en el comprobante (opcional)</small><input value="${esc(V.nota)}" oninput="Q.venta.nota=this.value"></div>
 <div class="tbox" id="tv"></div>
 <button class="btn red" onclick="guardarVenta()">${V.orden?'GUARDAR Y VER COMPROBANTE':'CONFIRMAR VENTA Y CREAR COMPROBANTE'}</button>
 ${V.orden?`<button class="btn sl" onclick="anularVenta()">Anular esta venta</button>`:`<button class="btn sl" onclick="abrir(${Q.num})">Volver a la cotización</button>`}
 <p class="hint">El costo y la ganancia nunca salen en el comprobante. Puedes volver a esta orden y completar los costos después.</p></div>`;
 pintaTV();
};
function elegir(i,oi){const V=Q.venta;V.sel[i]=oi;if(oi>=0){const o=Q.grupos[i].opciones[oi];const c=costoDe(o);if(c&&(!V.costos[i]||V._auto===i)){V.costos[i]=c;PINTA.venta();return}}pintaTV()}
function cajaHTML(T){return `<div style="display:block;border-top:1px solid #d9dcdf;margin-top:6px;padding-top:8px">
 <div style="display:flex;justify-content:space-between;align-items:baseline;color:var(--verde);font:800 21px 'Barlow Condensed';letter-spacing:.03em"><span>GANANCIA EN CAJA</span><span>${fmt(T.caja)}</span></div>
 <p style="margin:4px 0 0;font-size:12.5px;line-height:1.45;color:#6d7177;text-align:left">Cobras ${fmt(T.total)} y pagas ${fmt(Math.round(T.costo*(1+IVA()/100)))} al proveedor${T.genv!=null&&T.env-T.genv>0?` y ${fmt(T.env-T.genv)} de envío`:''}${T.com?` y ${fmt(T.com)} de comisión del link`:''}. Ojo: aparta <b style="color:#b30d29">${fmt(T.ivaSII)}</b> de IVA para el SII.</p></div>`}
// Busca en Mercado Pago el pago aprobado por el total de la venta y llena "Monto recibido".
async function mpTraer(){const b=$('mpb');const T=totVenta(Q);if(!T.total)return toast('Primero elige los productos de la venta');
 if(b)b.textContent='Buscando en Mercado Pago…';
 try{const r=await fetch('/api/mp',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pin:PIN,monto:T.total,fecha:Q.venta.fecha||hoyISO()})});
  if(r.status===404||r.status===405)throw new Error('esto funciona en la dirección nueva del cotizador (ringsheim-cotizador.pages.dev)');
  const d=await r.json();if(!r.ok)throw new Error(d.error||r.status);
  if(!d.pagos.length)throw new Error('no encontré un pago aprobado por '+fmt(T.total)+' cerca de esa fecha');
  const p=d.pagos[0];Q.venta.recibido=Math.round(Number(p.recibido)||0);Q.venta.mpId=p.id;PINTA.venta();
  toast(`Mercado Pago: te llegaron ${fmt(Q.venta.recibido)} de ${fmt(p.monto)}${p.pagador?' ('+p.pagador+')':''}${d.pagos.length>1?`. Había ${d.pagos.length} pagos de ese monto: usé el más reciente, revísalo`:''}`,7000)}
 catch(e){toast('No se pudo: '+e.message,7000);if(b)b.textContent='Traer de Mercado Pago'}}
// Cuenta del IVA de una venta con factura. Solo se ve en la app: nunca va en la orden de venta. Es el mismo "IVA a apartar" de Finanzas (totVenta), que cuenta los productos y no el envío.
function ivaHTML(T){
 if(!T.L.length)return '';
 const fila=(t,v,k='')=>`<p class="${k}"><span>${t}</span><b>${v}</b></p>`,ivP=T.prod-Math.round(T.prod/(1+IVA()/100)),ivC=Math.round(T.costo*(1+IVA()/100))-T.costo,sin=T.gan==null,paga=ivP-ivC,ivE=T.ivaM-ivP;
 return `<div class="ivaf vd2"><p class="lab">IVA de esta venta · solo para ti</p>${fila(T.env?'IVA de los productos':'IVA de la venta',fmt(ivP))}
 ${sin?'<p class="vdf cpe"><b>Costo pendiente: al anotarlo verás cuánto pagas.</b></p>':fila(`IVA de la factura del proveedor<small>Costo ${fmt(T.costo)} neto, ${fmt(T.costo+ivC)} con IVA</small>`,'− '+fmt(ivC))+fila(paga<0?'IVA a tu favor':'IVA por pagar al SII',fmt(Math.abs(paga)),'tot ivap')+(T.listo?fila('Te queda limpio, ya descontado el IVA',fmt(T.gt),'tot'):'<p class="vdf"><b>Falta el costo del envío para saber cuánto te queda limpio.</b></p>')}
 <div class="ivan">${sin?`Si el proveedor te da factura, pagarás menos de ${fmt(ivP)}: se descuenta el IVA de su factura. Anota el costo neto, sin IVA, arriba en el producto.`:'El descuento vale solo si el proveedor te da factura.'}${ivE>0?` El envío agrega ${fmt(ivE)} de IVA a tu factura (${fmt(T.ivaM)} en total) y no está en esta cuenta.`:''} Con boleta el IVA es el mismo.</div></div>`}
function pintaTV(){const el=$('tv');if(!el)return;pintaCobro();const T=totVenta(Q);
 const iv=$('ivaf');if(iv)iv.innerHTML=Q.venta.factura?ivaHTML(T):'';
 el.innerHTML=`<div><span>Productos</span><b>${fmt(T.prod)}</b></div>${T.env?`<div><span>Despacho</span><b>${fmt(T.env)}</b></div>`:gratis(Q.venta)?`<div><span>Despacho</span><b style="color:var(--verde)">GRATIS</b></div>`:''}<div class="g"><span>TOTAL</span><span>${fmt(T.total)}</span></div>
 <div style="font-size:12.5px;color:var(--gris)"><span>Neto ${fmt(T.neto)} + IVA ${fmt(T.ivaM)}</span></div>
 ${T.rec?`<div><span>Recibido por link</span><b>${fmt(T.rec)}</b></div><div><span>Comisión del link</span><b style="color:#b30d29">${fmt(T.com)}</b></div>`:''}
 ${T.listo?cajaHTML(T):`<div style="color:var(--gris);font-size:13px"><span>Ganancia: ${T.L.length?T.gan==null?'costo pendiente, la verás al anotarlo':'falta '+(esRep(Q)?'el costo repartidor':'el costo Blue'):'elige los productos'}</span></div>`}`}
function guardarVenta(){
 const V=Q.venta;const fal=Q.grupos.findIndex((g,i)=>V.sel[i]==null);
 if(fal>=0)return toast('Marca qué llevó en '+Q.grupos[fal].titulo+' (o "No lo llevó")');
 if(!lineasVenta(Q).length)return toast('Elige al menos un producto');
 if(!V.pago)return toast('Elige la forma de pago');
 if(!V.entrega)return toast('Elige la forma de entrega');
 if(V.entrega==='Envío a domicilio'&&!String(V.direccion||'').trim())return toast('Falta la dirección de despacho');
 if(cambioAfuera())return;
 if(V.entrega==='Envío a domicilio'&&Q.despacho&&!String(Q.despacho.comuna||'').trim()){const c=comV();if(c)Q.despacho.comuna=c.n}
 if(!V.orden){V.orden=sigOrden();V.fecha=hoyISO()}
 Q.estado='Vendida';if(V.nombre)Q.cliente=V.nombre;if(V.tel)Q.telefono=V.tel;
 guardarQ();ir('comprobante');
}
function anularVenta(){if(!confirm('¿Anular la orden N° '+Q.venta.orden+'? La cotización vuelve a quedar abierta.'+(casosDe(Q).length?' También se borra su caso de garantía.':'')))return;delete Q.venta;Q.estado='Abierta';guardarQ();toast('Venta anulada');ir('lista')}
function cbHTML(q){
 const V=q.venta,v=q.vehiculo||{},T=totVenta(q),envio=V.entrega==='Envío a domicilio';
 return `<div class="q" id="qq">${docCab('ORDEN DE VENTA',V.orden,`Fecha <b>${dmy(V.fecha)}</b>`,`Cotización <b>N° ${esc(q.num)}</b>`)}
 <div class="dos">${docDato('Cliente',V.nombre,[V.factura&&q.factura?q.factura.razon:'',V.tel,V.rut?'RUT '+V.rut:'',correoDoc(V)])}${docVeh(v)}</div>
 <div class="sec"><span>Detalle de la compra</span></div>
 ${T.L.map(l=>`<div class="it"><span class="nm"><small>${esc(l.titulo)}</small>${esc(l.nombre)}</span><b>${fmt(l.precio)}</b></div>`).join('')}
 ${envio?`<div class="it"><span class="nm"><small>Despacho</small>${entTxt(q)}</span><b${T.env?'':' style="color:#1d8a4a"'}>${T.env?fmt(T.env):'GRATIS'}</b></div>`:''}
 ${V.factura||pagado(q)?`<div class="re${pagado(q)?' pg':''}">${selloHTML(q)}${V.factura?`<div class="su"><div><span>Neto</span><b>${fmt(T.neto)}</b></div><div><span>IVA ${IVA()}%</span><b>${fmt(T.ivaM)}</b></div></div>`:''}</div>`:''}
 <div class="tt"><span>${pagado(q)?'TOTAL PAGADO':'TOTAL A PAGAR'}<small>IVA incluido</small></span><b>${fmt(T.total)}</b></div>
 <div class="dos">${docDato('Forma de pago',V.pago,[])}${docDato('Entrega',entTxt(q),[envio?dirSola(V.direccion):'',V.seguimiento?'Seguimiento Blue Express: '+V.seguimiento:''])}</div>
 ${V.nota?`<div class="nota"><span class="lb">Nota</span>${esc(V.nota)}</div>`:''}
 ${pie('¡Gracias por<br>tu compra!')}</div>`;
}
function textoCB(q){const V=q.venta,T=totVenta(q),v=q.vehiculo||{};
 let t=`*FRENOS RINGSHEIM*\nComprobante de venta · Orden N° ${V.orden}\n${vehTxt(v)}${v.patente?' · '+v.patente:''}\n\n`;
 T.L.forEach(l=>t+=`• ${l.titulo}: ${l.nombre} ${fmt(l.precio)}\n`);if(T.env)t+=`• Despacho: ${fmt(T.env)}\n`;else if(gratis(V))t+=`• Despacho: GRATIS\n`;
 t+=`\n*${pagado(q)?'TOTAL PAGADO':'TOTAL A PAGAR'}: ${fmt(T.total)}*\nPago: ${V.pago} · Entrega: ${entTxt(q)}${V.entrega==='Envío a domicilio'&&V.direccion?'\n*Dirección de despacho:* '+dirSola(V.direccion):''}${V.seguimiento?'\n*N° de seguimiento Blue Express:* '+V.seguimiento:''}${V.nota?'\n*Nota:* '+V.nota:''}\n\n¡Gracias por tu compra!\n${AJ().instagram}`;return t}
function waCB(abrir){enviarTexto(Q.venta.tel||Q.telefono,textoCB(Q),abrir)}
PINTA.comprobante=async()=>{
 titulo('VENTA N° '+Q.venta.orden,'Cotización N° '+Q.num+' · '+(vehTxt(Q.vehiculo)||''));ARCH={};
 $('view').innerHTML=`<div class="bd wide"><div class="cols"><div class="prev" id="pv"><p class="empty">Preparando comprobante…</p></div><div class="side">
  <div class="ban ok" style="margin:0 0 10px">Venta guardada. Cotización N° ${Q.num} marcada como vendida.</div>
  <div class="card" style="margin:0 0 10px;padding:8px 12px"><p class="lab" style="margin:0">Piezas vendidas · solo para ti</p>${codsVenta(Q)}${botonesProv(Q)?`<div class="acts">${botonesProv(Q)}</div>`:''}</div>
  <div class="card" style="margin:0 0 14px;padding:8px 12px 10px"><p class="lab" style="margin:0">En qué va</p><div id="pasoC">${pasoHTML(Q)}</div></div>
  <div class="card" style="margin:0 0 14px;padding:8px 12px 10px"><p class="lab" style="margin:0">Garantías y cambios</p>${casoVentaHTML(Q)}<div class="acts"><button onclick="casoNuevo(${Q.num})">Anotar un caso</button></div></div>
  ${botonesEnvio('waCB')}
  ${Q.venta.entrega==='Envío a domicilio'?`<p class="lab">Etiqueta de despacho</p><button class="btn red" style="margin-top:0" onclick="etiqueta(${Q.num})">Etiqueta 10x15 cm (PDF)</button>`:''}
  <div class="g2" style="margin-top:12px"><button class="btn sl" onclick="ir('venta')">Editar venta</button><button class="btn sl" onclick="ir('ventas')">Ver ventas</button></div>
 </div></div></div>`;
 try{const url=await dibujar(cbHTML(Q),'Orden-'+Q.venta.orden+'-Cotizacion-'+Q.num);if($('pv'))$('pv').innerHTML=`<img src="${url}" alt="Comprobante">`}
 catch(e){if($('pv'))$('pv').innerHTML='<p class="empty">No pude dibujar el comprobante: '+esc(e.message||e)+'</p>'}
};

// ---------- Ventas, gastos, IVA y ganancia ----------
const GCAT=['Publicidad Instagram','Publicidad Google Ads','Envíos','Comisión link de pago','Otros'];
let RMES=null;
const mesHTML=v=>`<div class="mesn"><button aria-label="Mes anterior" onclick="RMES=mesMas(RMES,-1);PINTA.${v}()">‹</button><b>${mesTxt(RMES)}</b><button aria-label="Mes siguiente" onclick="RMES=mesMas(RMES,1);PINTA.${v}()">›</button></div>`;
function resumen(m){
 const V=COTS().filter(c=>c.venta&&c.venta.orden&&String(c.venta.fecha).slice(0,7)===m).map(c=>({c,T:totVenta(c)}));
 // La ganancia cuenta solo lo que ya te pagaron. Lo demás va en "Por cobrar", de cualquier mes.
 const pg=V.filter(x=>pagado(x.c));const ok=pg.filter(x=>x.T.listo);const deben=COTS().filter(c=>c.venta&&c.venta.orden&&!pagado(c)).map(c=>({c,T:totVenta(c)}));const G=GASTOS().filter(g=>String(g.fecha).slice(0,7)===m).sort((a,b)=>a.fecha<b.fecha?1:-1);
 const r={V,n:V.length,sinCosto:pg.length-ok.length,total:V.reduce((t,x)=>t+x.T.total,0),caja:ok.reduce((t,x)=>t+x.T.caja,0),gt:ok.reduce((t,x)=>t+x.T.gt,0),iva:ok.reduce((t,x)=>t+x.T.ivaSII,0),
  deben,porCobrar:deben.reduce((t,x)=>t+x.T.total,0),G,gastos:G.reduce((t,g)=>t+num(g.monto),0)};
 r.gratis=pg.filter(x=>gratis(x.c.venta));r.gratisCosto=r.gratis.reduce((t,x)=>t+num(x.c.venta.envioCosto),0);r.comision=pg.reduce((t,x)=>t+(x.T.com||0),0);r.K=casosMes(m);r.casos=r.K.reduce((t,x)=>t+costoCaso(x.k),0);r.final=r.caja-r.gastos-r.casos;r.ivaFinal=r.iva;return r;
}
PINTA.finanzas=()=>{
 RMES=RMES||hoyISO().slice(0,7);const m=RMES;const r=resumen(m);const ant=resumen(mesMas(m,-1));
 titulo('FINANZAS','Ganancia, gastos e IVA · solo para ti');
 const sem=[0,0,0,0,0].map(()=>({v:0,c:0}));r.V.forEach(({c,T})=>{const d=Number(String(c.venta.fecha).slice(8,10))||1;const i=Math.min(4,Math.floor((d-1)/7));sem[i].v+=T.total;if(T.listo&&pagado(c))sem[i].c+=T.caja});
 const mx=Math.max(1,...sem.map(x=>Math.max(x.v,x.c)));const h=v=>Math.round(v/mx*100);
 const cmp=(a,b)=>`${fmt(a)} vs ${fmt(b)}`+(b?` <b style="color:${a>=b?'var(--verde)':'#b30d29'}">${a>=b?'▲':'▼'} ${Math.abs(Math.round((a-b)*100/b))}%</b>`:' <span style="color:var(--gris)">sin datos</span>');
 $('view').innerHTML=`<div class="bd vancha">
 ${mesHTML('finanzas')}
 ${cajaBox(r,false)}
 <div class="kp">
  <div class="k" style="cursor:pointer" onclick="ir('ventas')"><small>Vendido</small><b>${fmt(r.total)}</b><i style="color:#55595f">${r.n} venta${r.n===1?'':'s'}</i></div>
  <div class="k" style="cursor:pointer" onclick="verPorCobrar()"><small>Por cobrar</small><b${r.porCobrar?' style="color:#b36b00"':''}>${fmt(r.porCobrar)}</b><i style="color:#55595f">${r.deben.length?r.deben.length+' venta'+(r.deben.length===1?'':'s')+' sin pagar':'todo pagado'}</i></div>
  <div class="k"><small>Gastos del mes</small><b>${fmt(r.gastos)}</b><i style="color:#b30d29">${r.G.length} gasto${r.G.length===1?'':'s'}</i></div>
  <div class="k"><small>IVA a apartar</small><b style="color:#b30d29">${fmt(r.iva)}</b><i style="color:#55595f">para el SII</i></div>
 </div>
 ${r.gratis.length?`<p class="hint" style="text-align:left;margin-top:8px">🚚 ${r.gratis.length} envío${r.gratis.length>1?'s':''} gratis este mes · pagaste ${fmt(r.gratisCosto)} a Blue Express (ya descontado de la ganancia)</p>`:''}
 ${r.comision?`<p class="hint" style="text-align:left;margin-top:8px">💳 Comisiones de link de pago este mes: ${fmt(r.comision)} (ya descontadas de la ganancia)</p>`:''}
 ${r.casos?`<p class="hint" style="text-align:left;margin-top:8px">🛡️ Garantías y devoluciones de este mes: ${fmt(r.casos)} (ya descontadas de la ganancia) · <a onclick="GBUS='';GFIL='listo';ir('casos')" style="color:var(--rojo);font-weight:700;cursor:pointer">Ver</a></p>`:''}
 <div class="vdos"><div><p class="lab">Resumen del mes</p>
 <div class="card" style="padding:12px 14px;margin-top:0">
  <div style="display:flex;justify-content:space-between;align-items:center"><b style="font:800 16px 'Barlow Condensed';letter-spacing:.06em">VENTAS POR SEMANA</b><small style="font-size:11.5px;color:var(--gris)"><span class="dot" style="background:#f0a6b3"></span>Vendido <span class="dot" style="background:#2fb36a"></span>En caja</small></div>
  <div class="sems">${sem.map((x,i)=>`<div><div class="bars"><i style="height:${h(x.v)}%;background:#f0a6b3" title="Vendido ${fmt(x.v)}"></i><i style="height:${h(x.c)}%;background:#2fb36a" title="En caja ${fmt(x.c)}"></i></div><small>Sem ${i+1}</small></div>`).join('')}</div>
  <p style="margin:10px 0 0;padding-top:8px;border-top:1px solid #e3e5e8;font-size:13px;line-height:1.6">Comparado con ${mesTxt(mesMas(m,-1))}:<br>Vendido ${cmp(r.total,ant.total)}<br>Ganancia en caja ${cmp(r.final,ant.final)}</p>
 </div>
 </div><div><p class="lab">Gastos del negocio</p>
 <div class="card" style="padding:10px;margin-top:0">
  ${r.G.length?r.G.map(g=>`<div style="display:flex;align-items:center;gap:8px;padding:7px 2px;border-bottom:1px solid #eef0f2"><div style="flex:1"><b style="font-size:14px">${esc(g.cat)}</b><small style="display:block;color:#6d7177;font-size:12px">${dmy(g.fecha)}${g.nota?' · '+esc(g.nota):''}</small></div><b style="font:700 17px 'Barlow Condensed'">${fmt(num(g.monto))}</b><button class="x" title="Quitar" onclick="borrarGasto('${g.id}')">✕</button></div>`).join(''):'<p class="empty" style="margin:6px 0;padding:8px">Sin gastos este mes.</p>'}
  <div class="vg" style="margin-top:10px"><div class="f"><small>Tipo</small><select id="g_cat">${GCAT.map(c=>`<option>${c}</option>`).join('')}</select></div><div class="f"><small>Monto pagado (con IVA)</small><input id="g_monto" inputmode="numeric" placeholder="$0" onchange="this.value=num(this.value)?fmt(num(this.value)):''"></div>
  <div class="f"><small>Fecha</small><input id="g_f" type="date" value="${m===hoyISO().slice(0,7)?hoyISO():m+'-01'}"></div><div class="f"><small>Nota (opcional)</small><input id="g_nota" placeholder="Ej: campaña diciembre"></div></div>
  <button class="btn red" style="margin-top:8px" onclick="agregarGasto()">AGREGAR GASTO</button>
  <p class="hint" style="margin:6px 0 0">El costo Blue de cada envío ya se descuenta en cada venta; no lo anotes aquí.</p>
 </div>
 </div></div></div>`;
};
function cajaBox(r,link){return `<div class="tbox" style="display:block;margin-top:${link?'12px':'0'};${link?'cursor:pointer':''}" ${link?`onclick="RMES=null;ir('finanzas')"`:''}>
 ${link?`<div style="display:flex;justify-content:space-between;padding:0 0 4px"><small style="font:700 12.5px 'Barlow Condensed';letter-spacing:.08em;color:#c8102e">ESTE MES · SOLO PARA TI</small><small style="font-size:12px;color:#c8102e;font-weight:700">Ver finanzas ›</small></div>`:''}
 <div style="display:flex;justify-content:space-between;align-items:baseline;color:var(--verde);font:800 22px 'Barlow Condensed';letter-spacing:.03em"><span>GANANCIA EN CAJA</span><span>${fmt(r.final)}</span></div>
 <p style="margin:4px 0 0;font-size:12.5px;line-height:1.45;color:#6d7177">Ventas ${fmt(r.caja)} menos gastos ${fmt(r.gastos)}${r.casos?` ${r.casos>0?'y menos':'y más'} garantías ${fmt(Math.abs(r.casos))}`:''}. Ojo: aparta <b style="color:#b30d29">${fmt(r.iva)}</b> de IVA para el SII.${r.sinCosto?` <b style="color:#b30d29">${r.sinCosto} venta${r.sinCosto>1?'s':''} sin costos cargados</b>, no se cuentan.`:''}${link&&r.porCobrar?`<br><b style="color:#b36b00">Por cobrar ${fmt(r.porCobrar)}</b> · aún no suma en la ganancia.`:''}</p></div>`}
function agregarGasto(){const monto=num($('g_monto').value);if(!monto)return toast('Escribe el monto');const id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
 const fecha=$('g_f').value||hoyISO();guardar('gas/'+id,{id,fecha,cat:$('g_cat').value,monto,nota:$('g_nota').value.trim()});RMES=fecha.slice(0,7);PINTA.finanzas();toast('Gasto agregado')}
function borrarGasto(id){const g=copia(DB.r['gas/'+id]);g.borrado=true;guardar('gas/'+id,g);PINTA.finanzas()}

// ---------- Inventario (se arma solo con cotizaciones y ventas) ----------
function INV(){
 const m={};
 const cs=COTS().slice().sort((a,b)=>a.num-b.num);
 for(const c of cs){const veh=vehTxt(c.vehiculo);c.grupos.forEach((g,i)=>g.opciones.forEach((o,oi)=>{if(!o.sku)return;
  const r=m[o.sku]=m[o.sku]||{sku:o.sku,codigo:o.codigo||'',marca:o.nombre,descripcion:o.descripcion||g.titulo,neto:0,precio:0,costo:0,fechaCosto:'',compat:new Set()};
  if(o.neto){r.neto=Math.round(o.neto/cantDe(o));r.precio=o.precio}if(o.codigo)r.codigo=o.codigo;if(veh)r.compat.add(veh);
  const V=c.venta;if(V&&V.orden&&V.sel[i]===oi&&num(V.costos[i])){r.costo=Math.round(num(V.costos[i])/cantDe(o));r.fechaCosto=V.fechaCompra||V.fecha}}))}
 return Object.values(m);
}
let IBUS='';
PINTA.inventario=()=>{titulo('INVENTARIO','Se arma solo con cada cotización y venta');
 $('view').innerHTML=`<div class="bd"><input class="search" placeholder="Código, SKU, marca o vehículo" value="${esc(IBUS)}" oninput="IBUS=this.value;pintaInv()"><div id="ilst"></div></div>`;pintaInv()};
function pintaInv(){
 const b=norm(IBUS);const g={};
 INV().filter(r=>!b||norm([r.codigo,r.sku,r.marca,r.descripcion,...r.compat].join(' ')).includes(b)).forEach(r=>{const k=r.codigo||'Sin código';(g[k]=g[k]||[]).push(r)});
 const ks=Object.keys(g).sort();
 $('ilst').innerHTML=ks.length?ks.map(k=>{const rs=g[k];const comp=[...new Set(rs.flatMap(r=>[...r.compat]))];
  return `<div class="card inv"><div class="ch" style="display:block"><b style="font:800 16px 'Barlow Condensed';color:var(--rojo);letter-spacing:.04em">${esc(k)}</b><small style="display:block;color:#55595f;font-size:12px">${esc(rs[0].descripcion||'')}</small></div>
  <div class="sr"><div class="hd">MARCA · SKU</div><span class="hd">NETO PROV.</span><span class="hd">VENTA</span><span class="hd">ÚLT. COSTO</span></div>
  ${rs.map(r=>`<div class="sr"><div><b>${esc(r.marca)}</b><small>${esc(r.sku)}</small></div><span>${r.neto?fmt(r.neto):'—'}</span><span>${r.precio?fmt(r.precio):'—'}</span><span>${r.costo?fmt(r.costo)+`<small>${dmy(r.fechaCosto)}</small>`:'—'}</span></div>`).join('')}
  ${comp.length?`<div class="cp">Compatible: ${esc(comp.join(' · '))}</div>`:''}</div>`}).join(''):`<p class="empty">${b?'Sin coincidencias':'Aún no hay productos. Se agregan solos al guardar cotizaciones.'}</p>`;
}

// ---------- Ajustes ----------
PINTA.ajustes=()=>{
 titulo('AJUSTES','');const A=AJ();
 const c=(t,k,m)=>`<div class="f" style="margin-top:8px"><small>${t}</small><input id="aj_${k}" value="${esc(A[k]==null?'':A[k])}" ${m?'inputmode="numeric"':''}></div>`;
 $('view').innerHTML=`<div class="bd">
  ${c('Días de validez de la cotización','validez',1)}${c('IVA (%)','iva',1)}${c('Instagram en la cotización','instagram')}${c('WhatsApp del proveedor (para el pedido, solo para ti)','provWa',1)}
  <p class="hint" style="text-align:left">Próxima cotización: N° ${sigCot()} · Próxima orden de venta: N° ${sigOrden()}</p>
  <button class="btn red" onclick="guardaAj()">GUARDAR AJUSTES</button>
  <p class="lab">Respaldo</p>
  <p class="hint" style="text-align:left;margin-top:0">Todo se guarda solo en tu planilla de Google «Frenos Ringsheim – Datos» y se ve igual en el PC y el iPhone. Si quieres una copia propia, descarga un respaldo.</p>
  <button class="btn sl" onclick="respaldo()">Descargar respaldo</button>
  <p class="lab">Este equipo</p>
  <button class="btn sl" onclick="recargarTodo()">Volver a descargar todo desde la planilla</button>
  <p class="hint" style="text-align:left">Versión 20 · En este equipo: ${COTS().length} cotización(es), ${COTS().filter(c=>c.venta&&c.venta.orden).length} venta(s)${Object.keys(PEND).length?' · '+Object.keys(PEND).length+' por subir':''} · Última descarga de la planilla: ${LS.get('rs-ult',0)?new Date(LS.get('rs-ult',0)).toLocaleString('es-CL'):'nunca'}</p>
  <button class="btn sl" onclick="if(confirm('¿Cerrar sesión en este equipo? Te pedirá el PIN de nuevo.')){LS.set('rs-pin','');location.reload()}">Cerrar sesión (pedir PIN)</button>
 </div>`;
};
// El WhatsApp se guarda solo con dígitos: con "+" adelante la planilla lo tomaría como fórmula.
function guardaAj(){const w=telWA($('aj_provWa').value);if($('aj_provWa').value.trim()&&w.length<11)return toast('Revisa el WhatsApp del proveedor: faltan números');
 const a=copia(DB.r.aj||{});a.validez=num($('aj_validez').value)||10;a.iva=num($('aj_iva').value)||19;a.instagram=$('aj_instagram').value.trim();a.provWa=w;guardar('aj',a);toast('Ajustes guardados')}
function respaldo(){const b=new Blob([JSON.stringify(DB.r,null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='respaldo-ringsheim-'+hoyISO()+'.json';document.body.appendChild(a);a.click();a.remove()}

// ---------- Inicio ----------
ir('inicio');
if(!PIN)pedirPin('');else{estadoSync(Object.keys(PEND).length?'Guardando…':'');bajar()}
window.addEventListener('online',()=>{bajar()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(bajar,1500)});
setTimeout(()=>cargarLibs().catch(()=>{}),800);
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
