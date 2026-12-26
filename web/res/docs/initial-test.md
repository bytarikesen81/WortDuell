# İlk test • MVC 0.2.0

Node.js 24.24.0 üzerinde 17 test geçti. Atlanan veya başarısız Node testi yok. Ham çıktı initial-test.txt içinde.

| Denetim | Sonuç |
|---|---|
| Tek dosyalı sürüm ile karşılaştırma | Kelimeler, sorular, alternatifler ve kategoriler aynı sırada ve aynı değerlerde |
| Veri | 1.820 kelime, 1.704 farklı birincil ifade, 311 soru, 15 kategori |
| Havuzlar | 15 tekli ve 2 karma seçimde birebir eşleşme |
| Cevap karşılaştırması | 11.853 çağrıda eski ve yeni sürüm aynı sonucu verdi. Gerçek ses kaydı kullanılmadı. |
| HTTP | Yerel sunucudan HTML, CSS, JS ve JSON indirme başarılı |
| Oyun | Geri sayım, puan, sıra, pas, eski mesaj, yanlış oyuncu ve süre sonu geçti |
| Simülasyon | Solo, aynı cihazda düello, rövanş, misafir ayarları, cevap ve sohbet mesajları geçti |

Özgün sürümden bilinçli davranış değişikliği süre hesaplamasıdır. Önceden 100 ms güncellemenin 90. milisaniyesinde verilen doğru cevapta 100 ms yeni oyuncudan düşebiliyordu. Yeni sürümde ilk oyuncudan 90, diğerinden 10 ms düşer. Süresi bitmiş oyuncunun iki saat güncellemesi arasında gönderdiği geç cevap puan kazandırmaz.

Kaynak karşılaştırması aktarım sırasında bir kez yapıldı. Paket içindeki npm test özgün HTML dosyasını gerektirmez.

## Açık kontroller

- Gerçek tarayıcıdaki yerleşim ve tıklama akışı doğrulanmadı. Chromium yürütülebilir dosyası bulunamadı ve ayrı tarayıcı yerel sunucuya erişemedi. tests/e2e/smoke.py bu kontrol için hazırlandı.
- İki fiziksel cihazda özel oda, otomatik eşleşme, WebRTC, MQTT ve bağlantı kopması denenmeli.
- Mikrofon izni, Türkçe ve Almanca sesli yanıt, sesli sohbet ve AudioWorklet yedeği denenmeli.
- Windows başlatıcısı ve GitHub Pages yayını bu ortamda çalıştırılmadı.
