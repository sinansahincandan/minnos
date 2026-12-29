# Minnoş

Tarayıcıda çalışan 3B bebek büyütme oyunu. Kurulum yok, derleme adımı yok.

- `js/state.js`: ihtiyaçlar, gerçek zamanlı büyüme, kayıt
- `js/baby.js`: bebek modeli, yüz ifadeleri, duruşlar
- `js/items.js`: saç, kıyafet, aksesuar, yiyecek ve oda eşyaları
- `js/world.js`: oda, banyo, park
- `js/main.js`: oyun akışı ve menüler

Yerelde denemek için: `python3 -m http.server 5178`

Kayıt yalnızca oynayan kişinin telefonunda tutulur, hiçbir sunucuya veri gitmez.
Üçüncü taraf: three.js (MIT), Baloo 2 yazı tipi (OFL). Lisansları yanlarında.
