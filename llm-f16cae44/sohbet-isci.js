// Modül işçisi: modeli OPFS'e indirir (kaldığı yerden sürer), yükler, cevap yazar, belleği sabit tutmak için motoru tazeler.
// Gelen: {is:'durum'|'indir'|'durdur'|'ac'|'cevap'|'sil', no, …}  Giden: {no, sonuc}|{no, hata}|{olay:'inis'|'motor', …}
import { Wllama } from './lib/wllama.js';
import { MODEL, YUKLEME, ORNEKLEME, DENEME, YENILE } from './model.js';
import { istek } from './istem.js';
import { temizle, denetle } from './suzgec.js';
const bekle = ms => new Promise(r => setTimeout(r, ms)), olay = (olay, v) => postMessage({ olay, ...v });
const klasor = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('cache', { create: true }); // 'cache' = wllama'nın kendi klasörü, adı değiştirme (aşağıya bak)
let w = null, sayac = 0, sira = Promise.resolve(), kes = null, url = MODEL.url;
async function durum() {
  const k = await klasor(); let inen = 0, tamam = false;
  try { inen = (await (await k.getFileHandle(MODEL.ad)).getFile()).size; await k.getFileHandle(MODEL.ad + '.tamam'); tamam = inen === MODEL.boy; } catch { }
  return { inen, toplam: MODEL.boy, tamam };
}
async function parca(n, sinyal) { // 16 MiB: aralıklı istek + sağlama; 4 deneme
  const a = n * MODEL.parca, b = Math.min(a + MODEL.parca, MODEL.boy) - 1;
  for (let d = 0; ; d++) try {
    const r = await fetch(url, { headers: { Range: `bytes=${a}-${b}` }, signal: sinyal, cache: 'no-store' });
    if (r.status !== 206) throw new Error('durum ' + r.status);
    const v = await r.arrayBuffer(); if (v.byteLength !== b - a + 1) throw new Error('eksik parça');
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', v))].map(x => x.toString(16).padStart(2, '0')).join('');
    if (h !== MODEL.sha[n]) throw new Error('sağlama tutmadı'); return v;
  } catch (e) { if (sinyal.aborted || d >= 3) throw e; await bekle(1000 * 2 ** d); }
}
async function indir() {
  if ((await durum()).tamam) return true;
  const k = await klasor(), h = await (await k.getFileHandle(MODEL.ad, { create: true })).createSyncAccessHandle(), c = kes = new AbortController();
  try {
    let n = Math.min(Math.floor(h.getSize() / MODEL.parca), MODEL.sha.length - 1); h.truncate(n * MODEL.parca);
    for (; n < MODEL.sha.length; n++) { const v = await parca(n, c.signal); h.write(new Uint8Array(v), { at: n * MODEL.parca }); h.flush(); olay('inis', { inen: Math.min((n + 1) * MODEL.parca, MODEL.boy), toplam: MODEL.boy }); }
  } finally { h.close(); kes = null; }
  await k.getFileHandle(MODEL.ad + '.tamam', { create: true }); return true;
}
async function ac() {
  if (w) return 0; const t = performance.now();
  const y = new Wllama({ default: new URL('./lib/wllama.wasm', import.meta.url).href }, { allowOffline: true, suppressNativeLog: true });
  y.setCompat(null);
  const f = await y.cacheManager.open(MODEL.ad); if (!f) throw new Error('model yok'); // kendi getFile()'ınla açma: wllama o zaman dosyayı bellekten kopyalar (sayfa 280 MB yerine 1,45 GB)
  await y.loadModel([f], YUKLEME); w = y; sayac = 0; return Math.round(performance.now() - t);
}
async function tazele() { if (sayac < YENILE.her) return; const e = w; w = null; await e.exit(); await bekle(YENILE.bekle); olay('motor', { yukleMs: await ac() }); }
async function cevap({ mesaj, d, yon, gerek, onceki, son = [] }) {
  await ac(); const t = performance.now(), elenen = [];
  const messages = istek(d, mesaj, { yon, onceki });
  for (let i = 0; i < DENEME; i++) {
    const r = await w.createChatCompletion({ ...ORNEKLEME, messages, stream: false, seed: Math.random() * 2 ** 31 | 0, temperature: ORNEKLEME.temperature + .1 * i }); sayac++;
    const c = r.choices[0], metin = temizle(c.message.content ?? '', { ad: d.ad, mesaj });
    const neden = denetle(metin, { ...d, mesaj, yon, gerek, son, kesildi: c.finish_reason === 'length' });
    if (!neden) return { metin, ms: Math.round(performance.now() - t), elenen, hiz: r.timings?.predicted_per_second };
    elenen.push([neden, metin]);
  }
  return { metin: null, ms: Math.round(performance.now() - t), elenen }; // hazır motora düş
}
const IS = { durum, indir, ac, cevap, async sil() { if (w) { await w.exit(); w = null; } const k = await klasor(); for (const a of [MODEL.ad, MODEL.ad + '.tamam']) await k.removeEntry(a).catch(() => { }); } };
onmessage = ({ data: { is, no, ...v } }) => {
  if (is === 'ayar') { if (v.url) url = v.url; return; }
  if (is === 'durdur') { kes?.abort(); return; }
  const calis = () => IS[is](v).then(sonuc => postMessage({ no, sonuc }), e => postMessage({ no, hata: String(e?.message || e) }));
  if (is === 'indir' || is === 'durum') calis(); else sira = sira.then(calis).then(() => is === 'cevap' && w && tazele()).catch(e => olay('motor', { hata: String(e?.message || e) }));
};
