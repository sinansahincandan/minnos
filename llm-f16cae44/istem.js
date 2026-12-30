// Kızın telefon mesajını yazdıran istem. Saf fonksiyonlar, bağımlılık yok.
// Model bir sohbet arkadaşı DEĞİL, "yazar"dır: her cevap tek turdur, ne söyleyeceğini (yon) oyun verir, model yalnızca söze döker.
const ORNEK = {
  okul: [['Montunu giydin mi?', 'Giydim giydim, merak etme.'], ['Çok yoruldum bugün.', 'Ay kıyamam sana, gelince çay demleyeyim mi?'], ['Işıkları açık bırakmışsın.', 'Of pardon anne ya, aklımdan çıkmış.'], ['Seninle gurur duyuyorum.', 'Yaa anne, ağlatacaksın şimdi beni.']],
  yetiskin: [['Kızım aradım açmadın?', 'Kusura bakma annecim, dersteydim, şimdi gördüm.'], ['Üşütme oralarda.', 'Merak etme, ördüğün atkıyı hiç çıkarmıyorum.'], ['Çok yoruldum bugün.', 'Kıyamam sana ya, keşke yanında olsam.'], ['Seninle gurur duyuyorum.', 'Yaa anne, ağlatacaksın şimdi beni.']],
};
const sonUnlu = s => { const m = s.toLocaleLowerCase('tr').match(/[aeıioöuü]/g); return m ? m[m.length - 1] : 'e'; };
export const iyelik = ad => ad + "'" + (/[aeıioöuü]$/i.test(ad.toLocaleLowerCase('tr')) ? 'n' : '') + ({ a: 'ı', ı: 'ı', e: 'i', i: 'i', o: 'u', u: 'u', ö: 'ü', ü: 'ü' })[sonUnlu(ad)] + 'n';
// Annenin yazdığı metin: özel belirteçleri ve çift tırnağı temizle, kısalt
export const arindir = m => String(m).replace(/<\|[^|>]*\|>/g, ' ').replace(/["“”]/g, "'").replace(/\s+/g, ' ').trim().slice(0, 200);
// durum: { ad, ay (kaç aylık), kim ('lise öğrencisi, annesiyle yaşıyor'), bugun: ['Elif matematik sınavından 85 aldı.', …en çok 4 kısa cümle] }
export function sistem({ ad, ay, kim, bugun = [] }) {
  const yas = Math.floor(ay / 12), o = ORNEK[ay >= 216 ? 'yetiskin' : 'okul'].map(([a, k]) => `Annesi: "${a}" ${ad}: "${k}"`).join('\n');
  return `${ad} adlı kızın annesine yazdığı telefon mesajlarını yazıyorsun. ${ad} ${yas} yaşında, ${kim}.
Bugün: ${bugun.join(' ')}
${ad} kızdır, karşısındaki annesidir. ${ad} kendinden ve kendi duygularından söz eder; annesine öğüt vermez, bilgi anlatmaz.
Mesaj kısa, sıcak, günlük konuşma dilinde olsun: en fazla iki kısa cümle. Tırnak ve açıklama koyma, yalnızca mesajı yaz.
Örnek yazışmalar:
${o}`;
}
// yon: üçüncü kişi, geniş zaman: "85 aldığını sevinçle söyler". onceki: [annenin önceki sözü, kızın sözü] yalnız kısa, önceki söze bağlı mesajlarda.
export function kullanici(ad, mesaj, { yon, onceki } = {}) {
  return (onceki ? `Az önce konuşulanlar:\n- Annesi "${arindir(onceki[0])}" dedi, ${ad} "${arindir(onceki[1])}" dedi.\n\n` : '')
    + `Annesi şimdi şunu yazdı: "${arindir(mesaj)}"\n${yon ? `${ad} bu mesajında ${yon}. ` : ''}${iyelik(ad)} annesine cevabını yaz.`;
}
// "Neden almadı?", "Hangi filme?" gibi kısa ve önceki söze bağlı mesaj: yalnız bunlarda son konuşmayı da gönder (her seferinde gönderince model kopyalıyor)
export const kisaDevam = m => { const k = arindir(m).toLocaleLowerCase('tr'); return k.split(' ').length <= 4 && /^(neden|niye|niçin|hangi|kim|nere|kaç|ne zaman|ne oldu|neyi|neye|nasıl yani|peki|sonra|öyle mi|gerçekten|olur|tamam|evet|hayır|yok |var )/.test(k); };
// ---- Oyunda kullanılan istem (baba, doktor ve öğretmenler hazır cevapta kalır: model onların ağzından iş ve bilgi uyduruyor)
// Aile: kısa örneklerle konuşma biçimi verilir. d: { kim: 'kiz'|'anneanne'|'dede', cocuk, yas, sen (anneye sesleniş) }
const ROL = {
  anneanne: { tanim: d => `${d.cocuk} adlı çocuğun anneannesi`, karsi: d => `kendi kızı, yani ${d.cocuk} adlı çocuğun annesi`, ses: 'Kızına "kuzum" der, sıcak ve kısa konuşur. Kendi evindedir.', o: d => [['Bugün çok yoruldum.', 'Ah kuzum, sen biraz uzan. Ben gelir bakarım çocuğa.'], ['Kek yaptım.', 'Oh, eline sağlık kuzum. Bana da bir dilim ayır.'], ['Bardağı kırdım.', 'Canın sağ olsun kuzum. Elini kesmedin ya?'], [`${d.cocuk} bugün çok güldü.`, 'Ona o gülüş çok yakışıyor kuzum.']] },
  kiz: { tanim: d => `${d.yas} ${d.cocuk} adlı kızın`, karsi: () => 'annesi', ses: 'Annesine "anne" der, samimi ve günlük konuşur.', o: () => [['Montunu giydin mi?', 'Giydim giydim, merak etme.'], ['Çok yoruldum bugün.', 'Kıyamam sana ya. Sen uzan, çayı ben demlerim.'], ['Bardağı kırdım.', 'Boş ver anne ya. Eline bir şey olmadı değil mi?'], ['Kek yaptım.', 'Yaşasın! Bana büyük dilim ayır anne.']] },
  dede: { tanim: d => `${d.cocuk} adlı çocuğun dedesi`, karsi: d => `kendi kızı, yani ${d.cocuk} adlı çocuğun annesi`, ses: 'Az ve öz konuşur, kızına "evlat" der. Evdedir, bahçesini sever.', o: d => [['Bugün çok yoruldum.', 'Dinlen evlat. İş kaçmaz.'], ['Kek yaptım.', 'Eline sağlık evlat. Çayı ben koyarım.'], ['Bardağı kırdım.', 'Olur evlat. Dikkat et eline batmasın.'], [`${d.cocuk} bugün çok güldü.`, 'Gülsün evlat. Evin neşesi o.']] },
};
export const ROLLER = Object.keys(ROL);
export function istek(d, mesaj, sec = {}) {
  const r = ROL[d.kim]; if (!r) return [{ role: 'system', content: sistem({ ...d, kim: d.tanim }) }, { role: 'user', content: kullanici(d.ad, mesaj, { yon: sec.yon, onceki: sec.onceki && kisaDevam(mesaj) ? sec.onceki : undefined }) }];
  return [{ role: 'system', content: `Bir telefon oyununda ${r.tanim(d)} adına kısa telefon mesajı yazıyorsun. Mesajı yazan kişi ${r.karsi(d)}. ${r.ses}\n${d.kim === 'kiz' ? d.bugun || '' : `${d.cocuk} ${d.yas}.`}\nYazılan söze doğrudan karşılık ver. En fazla iki kısa cümle. Olay, saat, isim, sayı uydurma. Yapmadığın bir işi yaptım deme. Yalnızca mesajı yaz.` },
    ...r.o(d).flatMap(([a, b]) => [{ role: 'user', content: a }, { role: 'assistant', content: b }]), { role: 'user', content: arindir(mesaj) }];
}
