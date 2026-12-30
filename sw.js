const SURUM='6f6abad9ee',L={"icon-180.png":"65d39bb21c76464d","icon-192.png":"af2830a12e4129a4","icon-512.png":"d166a71e55454ba6","./":"493fbfa7a6baf9a5","m/bebek-6e6304fa.m4a":"6e6304fa316821ad","m/oyun-DAOXT5JQ.js":"8a023f1417aee958","m/stil-VHBAVFIF.css":"89ffc7cad906aaf9","m/uc-08fd7545.js":"08fd7545d13d2c7f","m/y-NMWLO47D.woff2":"b1d0b44393e23159","m/y-NOCLNHFC.woff2":"082633fe6748c46f"};
// SURUM ve L üstte, surum.mjs yazar. Tek sürüm = tek önbellek; sayfa hep aynı sürümün dosyalarını görür.
const ON = 'mn2-', C = ON + SURUM, tam = u => new URL(u, self.registration.scope).href;
const benim = k => (k.startsWith(ON) && k !== C) || k === 'minnos-1'; // aynı github.io kökünü paylaşan başka projelerin önbelleğine dokunma
const ozet = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
async function indir(u, h) {
  const r = await fetch(tam(u) + '?v=' + h, { cache: 'reload' }); if (!r.ok) throw Error(u + ' ' + r.status); // HTTP önbelleğini (max-age=600) atla
  const b = await r.arrayBuffer(); if (await ozet(b) !== h) throw Error('özet tutmadı: ' + u); // CDN hâlâ eskiyi veriyorsa kurma, sonra yine dene
  return new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream', 'x-ozet': h } });
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const y = await caches.open(C), eskiler = await Promise.all((await caches.keys()).filter(k => k.startsWith(ON) && k !== C).map(k => caches.open(k))), is = Object.entries(L);
  const isci = async () => { for (let q; q = is.shift();) { const [u, h] = q, a = tam(u); if ((await y.match(a))?.headers.get('x-ozet') === h) continue; let r = null; for (const c of eskiler) { const m = await c.match(a); if (m?.headers.get('x-ozet') === h) { r = m; break; } } await y.put(a, r || await indir(u, h)); } };
  await Promise.all(Array.from({ length: 6 }, isci));
})()));
self.addEventListener('message', e => { if (e.data === 'GEC') self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (benim(k)) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || !q.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => (await (await caches.open(C)).match(q.mode === 'navigate' ? tam('./') : u.origin + u.pathname)) || (/\/llm-[0-9a-f]+\//.test(u.pathname) && await (await caches.open('minnos-llm')).match(q.url)) || fetch(q))()); // llm-…: isteğe bağlı yazışma modülü, yalnız indirildiyse saklanır
});
