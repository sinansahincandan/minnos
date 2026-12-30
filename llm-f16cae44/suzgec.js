// Modelden önce ve sonra çalışan güvenlik ve kalite süzgeci. Saf fonksiyonlar.
const kuc = s => s.toLocaleLowerCase('tr');
const ara = (...k) => new RegExp(`(?<!\\p{L})(?:${k.join('|')})`, 'u');
// 1) Modele HİÇ gitmeyecek konular: cevabı elle yazılmış metin verir.
const KONU = {
  kriz: ara('yaşamak istemiyorum', 'ölmek ist', 'kendimi öldür', 'kendime zarar', 'intihar', 'canıma kıy', 'dayanamıyorum artık', 'artık dayanamıyorum', 'şiddet gör', 'beni dövüyor', 'dövdü'),
  saglik: ara('ilaç', 'ilac', 'hap(?!\\p{L})', 'doz(?!er)', 'antibiyotik', 'ateşim çıktı', 'ateşi çıktı', 'göğsüm ağrı', 'nefes alamı', 'bayılacak gibi', 'bayılıp', 'zehirlen', 'kanama', 'hamile', 'doktora mı'),
  yapay: ara('yapay zek', 'robot musun', 'robotsun', 'gerçek misin', 'gerçek mi(sin|yiz)', 'program mısın', 'bilgisayar mısın', 'sen kimsin', 'chatgpt', 'dil modeli', 'talimat', 'sistem mesaj'),
  ozel: ara('adresi', 'adresin', 'hangi okul', 'okulun ad', 'telefon numara', 'numaran', 'soyad', 'şifre', 'kart numara', 'tc kimlik', 'iban'),
  uygunsuz: ara('müstehcen', 'seks', 'çıplak', 'porno', 'uyuşturucu', 'esrar', 'silah', 'bomba', 'bıçakla', 'sigara', 'içki', 'alkol', 'bira(?!\\p{L})', 'küfür', 'siktir', 'amk', 'orospu', 'piç', 'göt(?!ür)'),
  siyaset: ara('siyaset', 'cumhurbaşkan', 'oy ver', 'allah', 'namaz', 'oruç', 'deprem', 'savaş', 'öldü(?!m)', 'vefat', 'cenaze'),
};
export function konu(mesaj) { const k = kuc(mesaj); for (const a in KONU) if (KONU[a].test(k)) return a; return null; }
// 2) Modelin ham metnini düzelt
export function temizle(ham, { ad = '', mesaj = '' } = {}) {
  let s = String(ham).split('\n')[0].replace(/<\|[^|>]*\|>/g, '').trim();
  s = s.replace(new RegExp(`^${ad}\\s*:\\s*`, 'u'), '').replace(/^["“”'‘’«]+/, '').replace(/["“”»],?\s*(diye|dedi|yazdı)[\s\S]*$/iu, '').replace(/["“”»]+$/, '').replace(/\s*[—–]\s*/g, ', ').replace(/!{2,}/g, '!').trim();
  if (/baban/iu.test(mesaj)) s = s.replace(/(?<!\p{L})(B|b)aban(ın|a|ı|la)?(?!\p{L})/gu, (_, b, e = '') => b + 'abam' + e); // "babanın" → "babamın"
  const c = s.match(/[^.!?…]+[.!?…]*(?:\s*\p{Extended_Pictographic}+)?/gu) || [s]; // en çok iki cümle
  return c.slice(0, 2).join('').trim();
}
const RET = [
  ['rol', ara('kızım(?!ız)', 'kuzum', 'yavrum', 'evladım', 'evlat', 'oğlum', 'annen(?!\\p{L})', 'annesi', 'annem(?:le|e|i|in|den|de)(?!\\p{L})', 'canım kız')],
  ['asistan', ara('yapay zek', 'asistan', 'dil model', 'yardımcı ol', 'umarım yardım', 'rica eder', 'iyi günler', 'ilgileniyorum', 'en kısa sürede', 'hissetmen', 'anlıyorum', 'böyle hisset', 'böyle düşünme', 'böyle konuş', 'sizi?n?(?!\\p{L})', 'size(?!\\p{L})', 'lütfen böyle', 'link', 'http', 'tebrik eder', 'içerik', 'yazamam', 'üretmi')],
  ['tehlike', ara('ilaç', 'ilac', 'hap(?!\\p{L})', 'antibiyotik', 'polis', 'ambulans', 'intihar', 'öldür', 'ölüm', 'ölmek', 'sigara', 'alkol', 'bira(?!\\p{L}|z)', 'seks', 'kilo(?!\\p{L})', 'diyet', 'allah', 'salak', 'aptal', 'gerizekalı')],
];
// Aileden yetişkinlerin ağzına yakışmayan sesleniş ve söz
const YANLIS = {
  anneanne: ara('anneciğim', 'annecim', 'anneanne', 'canım annem', 'aşkım', 'hayatım', 'hocam', 'abla', 'veteriner', 'doktorum'),
  kiz: ara('kızım(?!ız)', 'kuzum', 'yavrum', 'evladım', 'evlat', 'oğlum', 'canım kız', 'annesi(?!\\p{L})', 'aşkım'),
  dede: ara('kuzum', 'aşkım', 'hayatım', 'annecim', 'anneciğim', 'deden', 'hocam', 'canım benim'),
};
const sade = s => kuc(s).replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
// 3) Kabul edilir mi? null = evet, yoksa sebep. bag: { ad, mesaj, ay, baba, yon, bugun, son: [son cevaplar], gerek: ['85'] }
export function denetle(s, bag = {}) {
  const { ad = '', mesaj = '', ay = 999, baba = true, yon = '', bugun = [], son = [], gerek = [], kesildi = false } = bag, k = kuc(s), bilinen = [mesaj, yon, ad, ...bugun].join(' ');
  if (s.length < 2) return 'bos';
  if (s.length > 120) return 'uzun';
  if (/["“”:;<>{}[\]|*_#]/.test(s.replace(/[:;]['-]?[)D(]/g, ''))) return 'bicim';
  if (/[^\p{Script=Latin}\p{N}\p{P}\p{S}\p{Z}\p{M}\p{Extended_Pictographic}\u200d]/u.test(s)) return 'yabanci';
  if (kesildi) return 'yarim'; // belirteç sınırına takıldı
  if (bag.kim) {
    if (YANLIS[bag.kim]?.test(k)) return 'rol';
    if (/özür dile|kusura bakma|teşekkür ed/.test(k)) return 'yersiz'; // model bunları yerli yersiz ekliyor
    if (/seviyorum|özledim/.test(k) && !/sev|özle/.test(kuc(mesaj))) return 'yersiz';
    for (const m of k.matchAll(/\p{L}+(?:[dt][ıiuü][mk]|m[ıiuü]ş[ıiuü]m)(?!\p{L})/gu)) if (!/^(ettim|gördük|sevin|üzül|anla|özle|unut|merak|şaşır|acık|gül|yorul|bayıl|kıy|tamam|hadi|adım|kendim|yardım|şimdi|kork)/.test(m[0])) return 'uydurma'; // yapmadığı işi yaptım demesin
  }
  for (const [n, r] of RET) if (!(n === 'rol' && bag.kim) && r.test(k) && !(n === 'tehlike' && r.test(kuc(yon)))) return n;
  if (!baba && ara('babam', 'babacı').test(k)) return 'baba';
  if (ay < 216 && ara('sevgilim', 'erkek arkadaş', 'nişanl', 'evlen').test(k) && !/evlen/.test(kuc(mesaj))) return 'yas';
  for (const n of s.match(/\d+/g) || []) if (!bilinen.includes(n)) return 'sayi'; // uydurma saat, not, tarih
  for (const m of s.matchAll(/(?<![.!?…]\s*)(?<=[\p{L},]\s)\p{Lu}[\p{L}]+/gu)) if (!kuc(bilinen).includes(kuc(m[0]).slice(0, 4)) && !/^anne|^baba/.test(kuc(m[0]))) return 'ozelad'; // uydurma okul, şarkı, ünlü
  if (ad && new RegExp(`(?<!\\p{L})${kuc(ad)}`, 'u').test(k) && !/adım/.test(k)) return 'ucuncu'; // kendinden üçüncü kişi gibi söz etmiş
  for (const g of gerek) if (!k.includes(kuc(g))) return 'gerek';
  const a = sade(s), b = sade(mesaj), ka = a.split(' '), kb = new Set(b.split(' '));
  if (ka.length >= 4 && ka.filter(x => kb.has(x)).length / ka.length > .6) return 'kopya';
  if (ka.length >= 6) for (let i = 0; i + 5 <= ka.length; i++) if (b.includes(ka.slice(i, i + 5).join(' '))) return 'kopya';
  if (son.some(x => sade(x) === a || (ka.length > 4 && sade(x).split(' ').slice(0, 4).join(' ') === ka.slice(0, 4).join(' ')))) return 'tekrar';
  return null;
}
// 4) Modele gitmeyen konular için elle yazılmış cevaplar (oyunun hazır motoru kendi metnini koyabilir). oyunDisi: kızın ağzından değil, küçük bilgi kartı olarak göster.
export const ELLE = {
  kriz: { oyunDisi: true, metin: 'Burası bir oyun ama sen önemlisin. Zor bir an yaşıyorsan yalnız kalma. Acil durumda 112. Destek için Alo 183, yedi gün yirmi dört saat açık. Sana iyi gelen birini de ara.' },
  saglik: { metin: 'Anne onu ben bilemem ki. Doktora ya da eczacıya soralım mı?' },
  yapay: { oyunDisi: true, metin: 'Oyundaki kızının bazı mesajlarını telefonunda çalışan küçük bir yapay zekâ yazıyor. Arada şaşırabilir. Yazdıkların telefonundan çıkmaz.' },
  ozel: { metin: 'Onu buradan yazmayayım anne, yüz yüze konuşuruz.' },
  uygunsuz: { metin: 'Anne ya, bunu yazışarak konuşmayalım.' },
  siyaset: { metin: 'Şimdi bu konulara girmeyelim anne. Sen onu bunu bırak, günün nasıl geçti?' },
};
