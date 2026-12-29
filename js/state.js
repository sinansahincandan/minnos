// Oyun durumu: ihtiyaçlar, gerçek zamanlı büyüme, kayıt
export const KEY = 'minnos1';
export const MAXM = 84;
export const MILES = [
  [1, 'İlk gülümsemesi', 'Sana bakıp gülümsedi.'], [3, 'Başını dik tutuyor', 'Artık püre tadabilir, saçları da çıkmaya başladı.'], [6, 'Desteksiz oturuyor', 'Oyun halısında kendi başına oturuyor. Yeni saç modelleri açıldı.'],
  [7, 'İlk dişi çıktı', 'Gülünce minik bir diş görünüyor.'], [9, 'Emeklemeye başladı', 'Odada onu yakalamak artık zor!'], [10, 'İlk kelimesi', null], [12, 'İlk adımları', '1 yaşına girdi ve ilk adımlarını attı.'],
  [18, 'Koşup zıplıyor', 'Dondurma ve at kuyruğu zamanı.'], [24, '2 yaşına girdi', 'Bezi bıraktı, artık lazımlık kullanıyor.'], [36, '3 yaşına girdi', 'Uzun cümleler kuruyor, dans etmeye bayılıyor.'],
  [48, '4 yaşına girdi', 'Her şeyi soruyor: Neden? Neden?'], [60, '5 yaşına girdi', 'Okul önlüğü dolapta hazır.'], [72, '6 yaşına girdi', 'Okula başladı. Zaman ne çabuk geçti!'], [84, '7 yaşına girdi', 'Kocaman bir kız oldu. Ama hep senin bebeğin.']];
export const STAGE = m => m < 3 ? 'Yenidoğan' : m < 6 ? 'Minik bebek' : m < 9 ? 'Oturan bebek' : m < 12 ? 'Emekleyen bebek' : m < 24 ? 'Yürüyen bebek' : m < 36 ? 'Afacan' : m < 72 ? 'Küçük kız' : 'Okullu kız';
export function ageText(m) { m = Math.floor(m + 1e-6); if (m < 1) return 'Yenidoğan'; if (m < 24) return m === 12 ? '1 yaşında' : m + ' aylık'; const y = Math.floor(m / 12), r = m % 12; return r ? `${y} yaş ${r} ay` : `${y} yaşında`; }
export const isNight = h => h >= 21.5 || h < 7;

export function fresh(o) {
  const now = Date.now();
  return { v: 1, name: 'Defne', call: 'Anne', born: now, last: now, months: 0, look: { skin: 0, hair: 1, eye: 0 }, wear: { hair: 'tutam', outfit: 'zibin', head: '', face: '', feet: '', extra: '' }, col: {}, owned: [], decor: { wall: 'gul', rug: 'krem', toy: 'ayi' }, coins: 40,
    needs: { food: 62, sleep: 80, clean: 78, fun: 55, potty: 72 }, love: 10, sick: false, low: 0, asleep: false, miles: [], photos: [], fav: ['muz', 'cilek', 'makarna', 'karpuz', 'elma'][Math.random() * 5 | 0], yuck: ['pure', 'havuc', 'yogurt'][Math.random() * 3 | 0], known: {}, wish: null, sound: true, music: false, day: '', streak: 0, stats: {}, ...o };
}
const RATE = { food: 15, sleep: 8, clean: 6, fun: 13, potty: 11 }; // uyanıkken saatte azalma
export function speed(m) { return (m < 3 ? 8 : m < 36 ? 3 : 2.6) / 24; } // saatte kaç ay

// h saatlik zaman akışı. away: oyun kapalıyken geçen zaman
export function step(s, h, hourNow, away) {
  const n = s.needs, k = (away ? .42 : 1) * (s.asleep ? .35 : 1), floor = away ? 8 : 0;
  for (const q in RATE) if (q !== 'sleep' || !s.asleep) n[q] = Math.max(Math.min(n[q], floor), n[q] - RATE[q] * k * h);
  if (s.asleep) n.sleep = Math.min(100, n.sleep + 40 * h);
  const avg = (n.food + n.sleep + n.clean + n.fun + n.potty) / 5, min = Math.min(n.food, n.clean, n.potty);
  const care = s.sick ? .35 : avg > 70 ? 1.15 : avg > 45 ? 1 : avg > 25 ? .75 : .5;
  s.months += speed(s.months) * care * h * (s.months > MAXM ? .6 : 1);
  s.low = min < 15 ? s.low + h : Math.max(0, s.low - h * 2);
  if (s.low > (away ? 9 : 2.5) && !s.sick) { s.sick = true; s.low = 0; }
  if (away) { if (!s.asleep && (isNight(hourNow) || n.sleep < 15)) s.asleep = true; else if (s.asleep && n.sleep >= 99 && !isNight(hourNow)) s.asleep = false; }
}
export function catchUp(s) {
  const now = Date.now(); let h = Math.max(0, (now - s.last) / 36e5); const res = { hours: h, granny: false, from: s.months };
  if (h < .02) { s.last = now; return res; }
  let left = Math.min(h, 24 * 40), t = s.last, used = 0;
  while (left > 0) {
    const d = Math.min(.25, left), dt = new Date(t), hr = dt.getHours() + dt.getMinutes() / 60;
    step(s, d, hr, true); used += d; left -= d; t += d * 36e5;
    if (used > 40) { res.granny = true; s.sick = false; s.low = 0; for (const q in s.needs) s.needs[q] = Math.max(s.needs[q], 45); }
  }
  s.last = now; return res;
}
let mem = null;
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return { ...fresh(), ...s }; } catch (e) { } return mem; }
export function save(s) { mem = s; try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { if (s.photos.length > 4) { s.photos.splice(1, 1); return save(s); } return false; } }
export function wipe() { mem = null; try { localStorage.removeItem(KEY); } catch (e) { } }
export function pack(s) { const c = { ...s, photos: [] }; return btoa(unescape(encodeURIComponent(JSON.stringify(c)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export function unpack(t) { try { const s = JSON.parse(decodeURIComponent(escape(atob(t.trim().replace(/-/g, '+').replace(/_/g, '/'))))); if (!s || s.v !== 1 || !s.needs || !isFinite(s.months)) return null; const f = fresh(); s.name = String(s.name).slice(0, 14); s.call = String(s.call).slice(0, 14); return { ...f, ...s, needs: { ...f.needs, ...s.needs }, photos: [] }; } catch (e) { return null; } }
