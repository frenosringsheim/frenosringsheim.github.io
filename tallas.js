// Frenos Ringsheim · Cajas de Blue Express según lo que lleva el pedido.
// La usan el cotizador (index.html), la página de pago (pagar.html) y el cobro (functions/api/pago).
// La tienda tiene la misma regla en plantillas.js (cajas): si cambias una, cambia la otra.
//   Cada juego de discos o tambores (2 unidades) va en su propia caja L, con hasta 2 juegos de pastillas o patines adentro.
//   Las pastillas y patines que sobran: 1 juego = S, 2 o 3 = M, 4 a 7 = L, y cada 7 se suma otra caja.
//   Cada litro de líquido de frenos cuenta como un juego de pastillas, menos el primero si el pedido lleva pastillas: ese va en la misma caja sin sumar.
(G => {
  const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const DISCOS = /DISCO|TAMBOR/, PASTILLAS = /PASTILL|PATIN|BALATA|ZAPATA/, LIQUIDO = /LIQUIDO|DOT ?[345]|\bATE-SL/;
  // L = [{titulo, tipo, cant}]: el título manda; si no dice qué es, se usa el tipo. Lo que no se reconoce cuenta como un juego de pastillas.
  // Devuelve lo contado, las cajas (S, M, L), cuántos bultos son y k, la forma corta: 'M', '2L', 'L+S' ('' = sin productos).
  function caja(L) {
    const c = { pas: 0, liq: 0, dis: 0, raros: [] }; let conPast = false;
    for (const x of L) {
      const cant = Math.max(1, Number(x.cant) || 1); let n = norm(x.titulo);
      if (![DISCOS, PASTILLAS, LIQUIDO].some(r => r.test(n))) n = norm(x.tipo);
      const d = n.search(DISCOS), p = n.search(PASTILLAS), dos = /DELANT/.test(n) && /TRASER/.test(n) ? 2 : 1; // "delanteras y traseras" son 2 juegos; con "(x2)" siguen siendo 2, no 4
      if (/PASTILL/.test(n)) conPast = true;
      const kit = d >= 0 && p >= 0 && /\+|\bKIT\b|\bY\b|\bCON\b|\bMAS\b/.test(n);
      if (d >= 0 && (kit || p < 0 || d < p)) c.dis += Math.max(cant, dos);
      if (p >= 0 && (kit || d < 0 || p < d)) c.pas += Math.max(cant, dos);
      if (d < 0 && p < 0) { if (LIQUIDO.test(n)) c.liq += cant; else { c.pas += cant; c.raros.push(String(x.titulo || '')) } }
    }
    const r = Math.max(0, c.pas + c.liq - (conPast && c.liq ? 1 : 0) - 2 * c.dis), q = r % 7;
    c.S = q === 1 ? 1 : 0; c.M = q === 2 || q === 3 ? 1 : 0; c.L = c.dis + Math.floor(r / 7) + (q > 3 ? 1 : 0);
    c.k = ['L', 'M', 'S'].filter(t => c[t]).map(t => (c[t] > 1 ? c[t] : '') + t).join('+');
    if (!c.k) c.S = 1; // sin productos todavía: se muestra el precio de la S
    c.bultos = c.S + c.M + c.L; return c;
  }
  // Regiones (código del INE) de norte a sur, y tarifas de Blue Express con IVA para las tallas S, M y L: d = a domicilio, p = en punto Blue Express.
  // El cliente paga la tarifa más el embalaje y etiquetado de cada caja. Son los valores de partida: mandan los de la planilla (Ajustes > Envío).
  const REGIONES = [['15', 'Arica y Parinacota'], ['01', 'Tarapacá'], ['02', 'Antofagasta'], ['03', 'Atacama'], ['04', 'Coquimbo'], ['05', 'Valparaíso'], ['13', 'Región Metropolitana'], ['06', 'O’Higgins'], ['07', 'Maule'], ['16', 'Ñuble'], ['08', 'Biobío'], ['09', 'La Araucanía'], ['14', 'Los Ríos'], ['10', 'Los Lagos'], ['11', 'Aysén'], ['12', 'Magallanes']];
  const BASE = { blue: {
    '15': { d: [8300, 12400, 17000], p: [7500, 11600, 16200] },
    '01': { d: [7400, 10700, 15500], p: [6600, 9900, 14700] },
    '02': { d: [7000, 9900, 14000], p: [6200, 9100, 13200] },
    '03': { d: [5900, 7700, 9900], p: [5100, 6900, 9100] },
    '04': { d: [5300, 7000, 9600], p: [4500, 6200, 8800] },
    '05': { d: [4500, 6000, 7700], p: [3700, 5200, 6900] },
    '13': { d: [3650, 4700, 5700], p: [2850, 3900, 4900] },
    '06': { d: [4800, 6400, 8300], p: [4000, 5600, 7500] },
    '07': { d: [5200, 6700, 8900], p: [4400, 5900, 8100] },
    '16': { d: [5400, 7200, 9200], p: [4600, 6400, 8400] },
    '08': { d: [5700, 7300, 9500], p: [4900, 6500, 8700] },
    '09': { d: [5900, 7700, 9900], p: [5100, 6900, 9100] },
    '14': { d: [6100, 8300, 10000], p: [5300, 7500, 9200] },
    '10': { d: [6100, 8300, 10000], p: [5300, 7500, 9200] },
    '11': { d: [9500, 14000, 21500], p: [8700, 13200, 20700] },
    '12': { d: [9500, 14000, 21500], p: [8700, 13200, 20700] }
  }, embalaje: 300, contra: [], contraValor: 0, express: ['La Florida', 'Macul', 'Peñalolén', 'San Joaquín', 'La Granja', 'La Cisterna'], expressValor: 6000 };
  // Domicilio express (lo lleva Charlie): solo en las comunas de E.express.
  const kc = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  const hayExpress = (E, comuna) => (E.express || BASE.express).some(x => kc(x) === kc(comuna));
  // Suma de las cajas en esa región. null solo si falta la tabla de tarifas.
  function valor(E, region, c, punto) {
    const R = E.blue && E.blue[region], T = R && R[punto ? 'p' : 'd']; if (!T) return null; let s = 0;
    for (const [i, t] of ['S', 'M', 'L'].entries()) { if (!c[t]) continue; const v = Number(T[i]) || 0; if (!v) return null; s += c[t] * (v + (Number(E.embalaje) || 0)) }
    return s;
  }
  // Unidades según el nombre de la calidad: "GTX (X2)" son 2.
  const cantNombre = n => Number((/\(x(\d+)\)/i.exec(n || '') || [])[1]) || 1;
  // '2L+S' → '2 cajas L + 1 caja S'
  const txt = k => k.split('+').map(x => { const n = parseInt(x, 10) || 1; return `${n} caja${n > 1 ? 's' : ''} ${x.slice(-1)}` }).join(' + ');
  G.TALLAS = { caja, valor, cantNombre, txt, REGIONES, BASE, hayExpress };
})(globalThis);
