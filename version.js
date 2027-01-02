'use strict';
// =====================================================================
// Frenos Ringsheim · Cotizador · Aviso de versión nueva (archivo agregado, va al final)
// Una ventana que queda abierta sigue con el código con que se abrió, aunque se publique otro. Aquí se compara
// la lista de archivos de esta ventana con la publicada: si cambió, aparece "Actualizar".
// En Inicio, sin nada a medio hacer, se actualiza sola cuando pasas a otra ventana o app.
// =====================================================================
{
  const firma = d => [...d.querySelectorAll('script[src],link[rel=stylesheet][href]')].map(e => e.getAttribute('src') || e.getAttribute('href')).filter(u => /^[\w.-]+\.(js|css)\?v=/.test(u)).sort().join();
  const MIA = firma(document); let nueva = false, ult = 0;
  document.head.insertAdjacentHTML('beforeend', `<style>#nver:empty{display:none}#nver{padding:10px 16px 0}body.inicio #nver{padding-top:calc(10px + env(safe-area-inset-top))}@media(min-width:900px){#nver{padding:12px 24px 0}}</style>`);
  document.getElementById('borr').insertAdjacentHTML('beforebegin', '<div id="nver"></div>');
  const libre = () => VISTA === 'inicio' && !SUBIENDO && !$('etqm') && !document.querySelector('[role=dialog]') && ![...document.querySelectorAll('input,textarea')].some(e => e.offsetParent && e.type !== 'checkbox' && e.type !== 'radio' && e.value);
  const recarga = () => { guardaB(); location.reload() };
  async function revisa() {
    if (!nueva) { if (Date.now() - ult < 6e4) return; ult = Date.now();
      try { const r = await fetch('./?nv=1', { cache: 'no-store' }); if (!r.ok) return; // sw.js no guarda esta dirección
        const f = firma(new DOMParser().parseFromString(await r.text(), 'text/html')); if (!f || f === MIA) return; nueva = true } catch (e) { return } }
    if (document.hidden && libre()) return recarga();
    if ($('nver').firstChild) return;
    $('nver').innerHTML = '<div class="brr"><div><small>Hay una versión nueva del cotizador</small>Actualiza para usar los últimos cambios</div><button>Actualizar</button></div>';
    $('nver').querySelector('button').onclick = recarga;
  }
  document.addEventListener('visibilitychange', revisa); window.addEventListener('focus', revisa); setInterval(revisa, 9e5);
}
