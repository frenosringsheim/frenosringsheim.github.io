// Frenos Ringsheim · Avisos al celular y al Mac (Web Push, cifrado aes128gcm).
// Los equipos que reciben avisos se guardan en tu planilla (Ajustes > pushSubs); aquí no se guarda nada.
//   GET  /api/push/clave                         clave pública para registrar un equipo
//   POST /api/push/probar {pin, subs}            aviso de prueba a esos equipos
//   POST /api/push/aviso  {key, subs, titulo, cuerpo, url}   lo llama el puente de la tienda al entrar un pedido
// Secretos en Cloudflare: PIN_HASH, AVISO_KEY, VAPID_JWK (privada), VAPID_PUB.
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const enc = new TextEncoder();
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length } return o };
async function sha(t) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(t))))].map(x => x.toString(16).padStart(2, '0')).join(''); }

async function vapid(env, endpoint) {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const h = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const p = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://ringsheim-cotizador.pages.dev' })));
  const s = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(h + '.' + p));
  return `vapid t=${h}.${p}.${b64u(s)}, k=${env.VAPID_PUB}`;
}
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info },
  await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
// RFC 8291: cifra el texto para ese equipo.
async function cifrar(sub, texto) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, cat(enc.encode(texto), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPub, ct);
}
async function avisar(env, subs, aviso) {
  const L = (Array.isArray(subs) ? subs : []).filter(s => s && /^https:\/\//.test(s.endpoint || '') && s.keys && s.keys.p256dh && s.keys.auth).slice(0, 20);
  const texto = JSON.stringify(aviso); const malos = []; let ok = 0;
  await Promise.all(L.map(async s => {
    try {
      const r = await fetch(s.endpoint, { method: 'POST', body: await cifrar(s, texto),
        headers: { TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: await vapid(env, s.endpoint) } });
      if (r.ok) ok++; else { if (r.status === 404 || r.status === 410) malos.push(s.endpoint); }
    } catch (e) {}
  }));
  return { enviados: ok, equipos: L.length, vencidos: malos };
}
export async function onRequestPost({ request, env, params }) {
  let b; try { b = await request.json(); } catch (e) { return json({ error: 'Datos inválidos' }, 400); }
  const limpio = (x, n) => String(x || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
  if (params.accion === 'aviso') {
    if (!env.AVISO_KEY || b.key !== env.AVISO_KEY) return json({ error: 'Clave incorrecta' }, 401);
    return json(await avisar(env, b.subs, { titulo: limpio(b.titulo, 80) || 'Ringsheim', cuerpo: limpio(b.cuerpo, 200), url: limpio(b.url, 100) || '/' }));
  }
  if (params.accion === 'probar') {
    if (!env.PIN_HASH || (await sha(b.pin || '')) !== env.PIN_HASH) return json({ error: 'PIN incorrecto' }, 401);
    return json(await avisar(env, b.subs, { titulo: 'Aviso de prueba', cuerpo: 'Así te van a llegar los pedidos nuevos de la tienda.', url: '/?ir=lista&f=Pendientes' }));
  }
  return json({ error: 'No existe' }, 404);
}
export async function onRequestGet({ env, params }) { return params.accion === 'clave' ? json({ clave: env.VAPID_PUB || '' }) : json({ error: 'No existe' }, 404); }
