# WortDuell • Modül rehberi

| Konum | Görev |
|---|---|
| index.html | Ekranlar, formlar ve kullanıcı arayüzü işaretlemesi |
| src/controller/main.js ve start.js | Modülleri yükler, görünümlere gerekli işlevleri verir, girişleri bağlar |
| src/model/game | Maç başına motor, deste, süre, durum ve puan kuralları |
| src/model/vocab | Altı JSON veri kaynağını belleğe alır, soruları ve birleşik havuzları kurar |
| src/model/validation | Türkçe ve Almanca normalizasyon, fonetik benzerlik, artikel ve pas |
| src/model/session | Oda ve oyuncu modeli |
| src/controller/game | Saat, cevap yönlendirme ve maç yaşam döngüsü |
| src/controller/session | Sekme durumu, oda yönetimi, host ve guest mesajları, sohbet |
| src/controller/network | PeerJS, MQTT, yedek kanal, çevrimiçi oyuncular ve eşleştirme |
| src/controller/audio | Ses tanıma, mikrofon, sesli sohbet, efektler ve paketleme |
| src/controller/input | Formlar, tıklamalar ve klavye işlemleri |
| src/view/ui | Ekranlar, kartlar, butonlar, diyaloglar ve sohbet görünümü |
| src/view/styles | Orijinal CSS sırasını koruyan 11 stil dosyası |

## Akış

Yanıtlar answer-controller üzerinden yönlendirilir. Misafir yanıtı hosta yollar. Yerel maçta veya hostta game-controller zamanı günceller ve engine içinde hamleyi uygular. Oyun durumu ekrana ve bağlı misafire iletilir. Deste ile doğru cevap motorun içinde kalır.

Model, Controller ve View katmanlarından bağımsızdır. İlk ayrıştırmada özgün ekran davranışlarını korumak için bazı görünüm işlevleri ses ve oturum nesnelerine enjekte edilen referansları kullanır. Bazı Controller modülleri hâlâ doğrudan DOM günceller ve birbirini çağırır. İleride bu bağımlılıklar olaylarla ayrılabilir.

## Veri düzenleme

Almanca karşılıklar de, Türkçe karşılıklar tr dizisinde tutulur. İlk değer soru yönüne göre gösterilen ana metindir. lv kategori anahtarıdır. Soru kayıtlarında q soru kökü, not ek açıklamadır. alternatives dizininde dil ve kategoriye göre ek cevaplar yer alır. Kayıt sayısı bilinçli değişirse içerik testindeki referansları da güncelleyin.
