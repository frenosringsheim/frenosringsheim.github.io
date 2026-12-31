'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Respaldo del envío (archivo agregado)
// - Cada venta con envío guarda las fotos del pedido, la orden de Blue y muestra el valor a declarar. Sirve para reclamar si se pierde o se daña.
// - Fotos: venta.fotos = [{ t: producto | paquete | punto | pago, url, f }]. Orden de Blue: venta.ordenBlue, la misma de "Gastos e IVA" (archivos.js).
// - Los archivos quedan en el Drive de Charlie. Quitar una foto aquí no la borra de Drive.
// - Nada de esto impide marcar la venta como enviada.
// =====================================================================
const FOTOS = { producto: ['Producto', 'Con el código de la caja a la vista'], paquete: ['Paquete cerrado', 'Con la etiqueta y el N° legibles'], punto: ['Comprobante de Blue', 'Opcional: captura o PDF del correo que te mandan'], pago: ['Boleta, factura o transferencia', 'Blue la pide para reclamos sobre $85.000'] };
const BLUE_RESPALDO = 85000; // regla que Blue le mandó a Charlie el 31-dic-2026: sobre este valor hay que acreditar la compra
const fotosDe = c => Array.isArray(c.venta.fotos) ? c.venta.fotos : [];
const fotoTipos = c => Object.keys(FOTOS).filter(k => k === 'punto' ? false : k === 'pago' ? llevaNum(c) && valorDecl(c) > BLUE_RESPALDO : true); // los que se cuentan; el comprobante de Blue llega por correo y es opcional
// Lo que hay que declarar, y lo que Blue acepta reclamar (neto más IVA, sin despacho): lo que pagó el cliente por los productos, con IVA y sin el envío.
const valorDecl = c => totVenta(c).prod;
function respFalta(c) {
  const F = fotosDe(c), L = fotoTipos(c).filter(k => !F.some(f => f.t === k)).map(k => FOTOS[k][0].toLowerCase());
  return llevaNum(c) && !c.venta.ordenBlue ? [...L, 'orden de Blue'] : L;
}
const respTxt = c => { const n = fotoTipos(c).length + (llevaNum(c) ? 1 : 0); return `Fotos y orden · ${n - respFalta(c).length} de ${n}` };
const respBoton = c => conEnvio(c) ? `<button onclick="abreResp(${c.num})">${llevaNum(c) ? respTxt(c) : respTxt(c).replace(' y orden', '')}</button>` : '';

function respHTML(c) {
  const n = c.num, F = fotosDe(c), o = c.venta.ordenBlue;
  const sube = (t, fn, img) => `<label class="arp">${t}<input type="file" accept="${img ? 'image/*' : 'application/pdf,image/*'}"${img ? ' multiple' : ''} onchange="${fn};this.value=''"></label>`;
  const fila = (t, s, ok, b, x = '') => `<div class="rpf${ok ? ' ok' : ''}"><div class="rpt"><b>${t}</b><small>${s}</small></div>${b}${x}</div>`;
  const filaF = k => { const L = F.map((f, i) => [f, i]).filter(x => x[0].t === k), doc = k === 'pago' || k === 'punto';
    return fila(FOTOS[k][0], FOTOS[k][1], L.length, sube(L.length ? 'Otra' : doc ? 'Agregar' : 'Agregar foto', `subeFotos(this.files,${n},'${k}')`, !doc),
      L.length ? `<div class="rpx">${L.map(([f, i], j) => `<span><button onclick="abreArchivo('${esc(f.url)}')">${doc ? 'Ver' : 'Ver foto'}${L.length > 1 ? ' ' + (j + 1) : ''}</button><button aria-label="Quitar" title="Quitar" onclick="quitaFoto(${n},${i})">✕</button></span>`).join('')}</div>` : '') };
  return (llevaNum(c) ? `<div class="rpv"><span>Valor a declarar en Blue<small>Los productos con IVA, sin el envío</small></span><b>${fmt(valorDecl(c))}</b><button class="arp" onclick="copiaValor(${valorDecl(c)})">Copiar</button></div>` : '')
    + fotoTipos(c).map(filaF).join('')
    + (llevaNum(c) ? fila('Orden de Blue', 'El PDF o una foto de la orden', o, sube(o ? 'Cambiar' : 'Subir orden', `subeOrden(this.files[0],${n})`), o ? `<div class="rpx"><span><button onclick="abreArchivo('${esc(o.url)}')">Abrir e imprimir</button></span></div>` : '') + filaF('punto') : '');
}
const cajaResp = c => `<div id="rsp" data-n="${c.num}">${respHTML(c)}</div>`;
function abreResp(n) {
  const c = buscar(n), V = c.venta;
  ventanaPed(`<div class="etqb ped"><p class="lab" style="margin-top:0">Orden ${esc(V.orden)} · ${esc(nomLindo(limpio(V.nombre || c.cliente) || 'Cliente'))}</p>${cajaResp(c)}<button class="btn red" onclick="$('etqm').remove()">Listo</button></div>`);
}
function pintaResp(n) {
  document.querySelectorAll('#rsp').forEach(e => { if (Number(e.dataset.n) === n) e.innerHTML = respHTML(buscar(n)) }); // puede estar en el panel de la orden y en "Ya la envié"
  if (VISTA === 'comprobante' ? Q && Q.num === n : VISTA === 'ventas') repintaPaso();
}
// Se cambia solo esta parte de la venta, sobre lo último guardado. Si la misma venta está abierta, queda igual en los dos lados.
function cambiaResp(n, fn) {
  const c = buscar(n); fn(c.venta); guardar('cot/' + n, c);
  if (Q && Q.num === n && Q.venta) { Q.venta.fotos = copia(c.venta.fotos || []); if (c.venta.ordenBlue) Q.venta.ordenBlue = copia(c.venta.ordenBlue); if (c.venta.seguimiento) Q.venta.seguimiento = c.venta.seguimiento; Q.upd = c.upd }
}
let SUBEF = false; // una subida a la vez
async function conSubida(t, fn) {
  if (SUBEF) return toast('Espera a que termine de subir la anterior'); SUBEF = true; toast(t, 60000);
  try { toast(await fn()) } catch (e) { falla(e) } finally { SUBEF = false }
}
function subeFotos(fs, n, t) {
  const L = [...fs]; if (!L.length) return;
  conSubida(L.length > 1 ? `Guardando ${L.length} archivos…` : 'Guardando…', async () => {
    const V = buscar(n).venta;
    for (const f of L) { const url = await subeArchivo(f, `Orden ${V.orden} ${FOTOS[t][0]} ${Date.now().toString(36)}`); cambiaResp(n, v => { v.fotos = [...(v.fotos || []), { t, url, f: hoyISO() }] }); pintaResp(n) }
    return 'Guardado en la venta';
  });
}
function quitaFoto(n, i) { if (!confirm('¿Quitar esta foto de la venta? El archivo sigue en tu Drive.')) return; cambiaResp(n, v => { v.fotos = (v.fotos || []).filter((f, j) => j !== i) }); pintaResp(n) }
function subeOrden(f, n) {
  if (!f) return; const c = buscar(n), V = c.venta; if (V.ordenBlue && !confirm('Esta venta ya tiene su orden. ¿Cambiarla?')) return;
  conSubida('Guardando la orden…', async () => {
    const num_ = ordNum(esPdf(f) ? await pdfTexto(f) : ''), e = $('segN'), ya = segDe(V) || (e ? e.value.replace(/\s/g, '') : '');
    if (num_ && ya && num_ !== ya && !confirm(`Esta orden dice N° ${num_}, pero la venta tiene el N° ${ya}. ¿Guardarla igual?`)) return 'No se guardó la orden';
    const url = await subeArchivo(f, `Blue ${V.orden} ${limpio(V.nombre || c.cliente)}`);
    cambiaResp(n, v => { v.ordenBlue = { url, f: hoyISO() }; if (num_ && !segDe(v)) v.seguimiento = num_ });
    const s = $('segN'); if (num_ && s && !s.value.trim()) s.value = num_; pintaResp(n); return 'Orden guardada en la venta';
  });
}
function copiaValor(v) { const ok = () => toast('Copiado: ' + v); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(String(v)).then(ok, () => toast(fmt(v), 6000)); else toast(fmt(v), 6000) }
