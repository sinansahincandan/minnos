// Sayfa tarafı. Hazır (elle yazılmış) sohbet motoru her telefonda esastır; bu modül isteğe bağlı eklentidir.
//   const llm = sohbetLLM({ olay: (ad, v) => … });
//   const u = await llm.uygun();            // { uygun, neden }  neden: coktu|webgpu|surum|cihaz|depo|yer
//   await llm.indir(ilerleme);              // 795 MB, yarıda kalırsa kaldığı yerden sürer; yalnız kullanıcı dokununca başlat
//   const c = await llm.cevap(mesaj, durum, { yon, gerek, onceki, son }); // { metin } | { elle, metin, oyunDisi } | null → hazır motor
//   llm.kapat();                            // sohbet ekranından çıkınca: belleğin tamamını geri verir
import { konu, ELLE } from './suzgec.js';
const AN = 'minnos-llm', oku = () => { try { return JSON.parse(localStorage.getItem(AN)) || {}; } catch { return {}; } }, yaz = v => { try { localStorage.setItem(AN, JSON.stringify({ ...oku(), ...v })); } catch { } };
const RSIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 0, 253, 15, 65, 0, 253, 15, 253, 128, 2, 11]);
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const DOSYA = ['sohbet-llm.js', 'sohbet-isci.js', 'model.js', 'istem.js', 'suzgec.js', 'lib/wllama.js', 'lib/wllama.wasm'].map(f => new URL('./' + f, import.meta.url).href);
export function sohbetLLM({ olay = () => { }, url } = {}) {
  let isci = null, no = 0, acik = false, gizli = 0; const bek = new Map();
  const kapat = () => { isci?.terminate(); isci = null; if (acik) yaz({ nobet: 0 }); acik = false; for (const [, b] of bek) b.red(new Error('kapandı')); bek.clear(); };
  const gonder = (is, v = {}, sure = 0) => new Promise((ok, red) => {
    if (!isci) { isci = new Worker(new URL('./sohbet-isci.js', import.meta.url), { type: 'module' }); if (url) isci.postMessage({ is: 'ayar', url });
      isci.onerror = e => { olay('hata', { hata: e.message || 'işçi açılamadı' }); kapat(); };
      isci.onmessage = ({ data }) => { if (data.olay) return olay(data.olay, data); const b = bek.get(data.no); if (!b) return; bek.delete(data.no); clearTimeout(b.z); 'hata' in data ? b.red(new Error(data.hata)) : b.ok(data.sonuc); }; }
    const n = ++no; bek.set(n, { ok, red, z: sure && setTimeout(() => { bek.delete(n); red(new Error('süre doldu')); kapat(); }, sure) }); isci.postMessage({ is, no: n, ...v });
  });
  async function uygun() {
    const hayir = neden => ({ uygun: false, neden }), o = oku();
    if ((o.cokme || 0) >= 2) return hayir('coktu');                                       // iki kez bellekten öldü: bir daha önerme
    if (!navigator.gpu) return hayir('webgpu');
    if (!('Suspending' in WebAssembly) || !WebAssembly.validate(RSIMD)) return hayir('surum'); // iOS 27.3 altı: yedek derleme 2 GB sınırına dayanıyor
    const a = await navigator.gpu.requestAdapter().catch(() => null); if (!a) return hayir('webgpu');
    if (!a.features.has('shader-f16') || (ios() && !a.features.has('texture-compression-bc'))) return hayir('cihaz'); // iPhone'da BC doku = A17 Pro ve üstü = en az 8 GB bellek
    if (!navigator.storage?.getDirectory) return hayir('depo');
    const { quota = 0, usage = 0 } = await navigator.storage.estimate().catch(() => ({})); if (!o.indi && quota && quota - usage < 1.2e9) return hayir('yer');
    return { uygun: true };
  }
  async function indir(ilerleme = () => { }) {
    const eski = olay; olay = (a, v) => { if (a === 'inis') ilerleme(v.inen / v.toplam, v); eski(a, v); }; let kilit = null;
    try { kilit = await navigator.wakeLock?.request('screen').catch(() => null); await gonder('indir'); yaz({ indi: 1 }); await navigator.storage.persist?.().catch(() => { }); await cevrimdisi(); kapat(); } finally { olay = eski; kilit?.release().catch(() => { }); }
  }
  const cevrimdisi = async () => { if (!self.caches) return; const c = await caches.open('minnos-llm'), var_ = (await c.keys()).map(q => q.url), yok = DOSYA.filter(u => !var_.includes(u)); if (yok.length) await c.addAll(yok); for (const u of var_) if (!DOSYA.includes(u)) await c.delete(u); }; // sw.js: caches.match bütün önbelleklere bakar
  async function ac() { // nöbet bayrağı açık kaldıysa önceki oturum model açıkken ölmüştür (iOS sekmeyi bellekten attı)
    if (acik) return 0; const o = oku(); if (o.nobet) yaz({ cokme: (o.cokme || 0) + 1 }); if ((oku().cokme || 0) >= 2) throw new Error('coktu');
    yaz({ nobet: Date.now() }); acik = true; cevrimdisi().catch(() => { }); try { return await gonder('ac', {}, 60000); } catch (e) { kapat(); throw e; }
  }
  async function cevap(mesaj, d, sec = {}) {
    const k = konu(mesaj); if (k) return { elle: k, ...ELLE[k] };
    if (!/\p{L}{2}/u.test(mesaj) || d.ay < 132) return null;                               // yalnız emoji ya da 11 yaşından küçük: hazır motor
    try { await ac(); const r = await gonder('cevap', { mesaj, d, ...sec }, 25000); return r.metin ? r : null; } catch (e) { olay('hata', { hata: e.message }); return null; }
  }
  document.addEventListener('visibilitychange', () => { // arka planda iOS sekmeyi zaten öldürebilir: bunu çökme sayma, 20 sn sonra belleği bırak
    clearTimeout(gizli); if (document.hidden) { yaz({ nobet: 0 }); gizli = setTimeout(kapat, 20000); } else if (acik) yaz({ nobet: Date.now() });
  });
  addEventListener('pagehide', () => yaz({ nobet: 0 }));
  return { uygun, indir, durdur: () => isci?.postMessage({ is: 'durdur' }), durum: () => gonder('durum'), ac, cevap, kapat, sil: async () => { await gonder('sil'); kapat(); yaz({ indi: 0, cokme: 0 }); await caches?.delete('minnos-llm'); } };
}
