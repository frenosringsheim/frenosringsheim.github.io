// Frenos Ringsheim · Cajas de Blue Express según lo que lleva el pedido.
// La usan el cotizador (index.html), la página de pago (pagar.html) y el cobro (functions/api/pago).
// La tienda tiene la misma regla en plantillas.js (cajas): si cambias una, cambia la otra.
//   Cada juego de discos o tambores (2 unidades) va en su propia caja L, con hasta 2 juegos de pastillas o patines adentro.
//   Las pastillas y patines que sobran: 1 juego = S, 2 o 3 = M, 4 a 7 = L, y cada 7 se suma otra caja.
//   Cada litro de líquido de frenos cuenta como un juego de pastillas.
(G => {
  const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const DISCOS = /DISCO|TAMBOR/, PASTILLAS = /PASTILL|PATIN|BALATA|ZAPATA/, LIQUIDO = /LIQUIDO|DOT ?[345]/;
  // L = [{titulo, tipo, cant}]: el título manda; si no dice qué es, se usa el tipo. Lo que no se reconoce cuenta como un juego de pastillas.
  // Devuelve lo contado, las cajas (S, M, L), cuántos bultos son y k, la forma corta: 'M', '2L', 'L+S' ('' = sin productos).
  function caja(L) {
    const c = { pas: 0, liq: 0, dis: 0, raros: [] };
    for (const x of L) {
      const cant = Math.max(1, Number(x.cant) || 1); let n = norm(x.titulo);
      if (![DISCOS, PASTILLAS, LIQUIDO].some(r => r.test(n))) n = norm(x.tipo);
      const d = n.search(DISCOS), p = n.search(PASTILLAS), dos = /DELANT/.test(n) && /TRASER/.test(n) ? 2 : 1; // "delanteras y traseras" son 2 juegos
      const kit = d >= 0 && p >= 0 && /\+|\bKIT\b|\bY\b|\bCON\b|\bMAS\b/.test(n);
      if (d >= 0 && (kit || p < 0 || d < p)) c.dis += cant * dos;
      if (p >= 0 && (kit || d < 0 || p < d)) c.pas += cant * dos;
      if (d < 0 && p < 0) { if (LIQUIDO.test(n)) c.liq += cant; else { c.pas += cant; c.raros.push(String(x.titulo || '')) } }
    }
    const r = Math.max(0, c.pas + c.liq - 2 * c.dis), q = r % 7;
    c.S = q === 1 ? 1 : 0; c.M = q === 2 || q === 3 ? 1 : 0; c.L = c.dis + Math.floor(r / 7) + (q > 3 ? 1 : 0);
    c.k = ['L', 'M', 'S'].filter(t => c[t]).map(t => (c[t] > 1 ? c[t] : '') + t).join('+');
    if (!c.k) c.S = 1; // sin productos todavía: se muestra el precio de la S
    c.bultos = c.S + c.M + c.L; return c;
  }
  // Suma de las cajas en esa zona. null solo si falta la tabla de precios.
  function valor(E, zona, c, punto) {
    const menos = punto ? Number(E.PUNTO) || 0 : 0; let s = 0;
    for (const [t, k] of [['S', 'domicilio'], ['M', 'domicilioM'], ['L', 'domicilioL']]) { if (!c[t]) continue; const v = Number((E[k] || [])[zona]) || 0; if (!v) return null; s += c[t] * Math.max(0, v - menos) }
    return s;
  }
  // Unidades según el nombre de la calidad: "GTX (X2)" son 2.
  const cantNombre = n => Number((/\(x(\d+)\)/i.exec(n || '') || [])[1]) || 1;
  // '2L+S' → '2 cajas L + 1 caja S'
  const txt = k => k.split('+').map(x => { const n = parseInt(x, 10) || 1; return `${n} caja${n > 1 ? 's' : ''} ${x.slice(-1)}` }).join(' + ');
  G.TALLAS = { caja, valor, cantNombre, txt };
})(globalThis);
