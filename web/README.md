# WortDuell MVC 0.2.0

Mehmet Emir’in tek dosyalı sürümünden ayrıştırılan Almanca–Türkçe kelime düellosu.

## Yerelde çalıştırma

ZIP’i ayrı bir klasöre çıkarın. Node.js 22 veya 24 ile kök dizinde `npm start` çalıştırın. Windows’ta `Baslat.bat` aynı sunucuyu başlatır. Tarayıcıda http://127.0.0.1:8080/ adresini açın. Durdurmak için Ctrl+C kullanın. Portu değiştirmek için PORT ortam değişkenini ayarlayın.

Uygulama ve Node testleri için npm install gerekmez. ES modülleri ile JSON dosyaları HTTP üzerinden yüklenir. index.html dosyasını doğrudan açmak yeterli olmaz.

## Test

`npm test` komutu veri, doğrulama, oyun motoru, HTTP sunucusu ve simüle edilmiş ekran/oturum testlerini çalıştırır. Sonuçlar res/docs/initial-test.md içinde.

İsteğe bağlı gerçek tarayıcı testi için Python ortamınızda `python -m pip install playwright` ve `python -m playwright install chromium` çalıştırın. Yerel sunucu açıkken ikinci terminalde `python tests/e2e/smoke.py` çalıştırın. Bu senaryo dış ağ isteklerini keser ve mikrofonu devre dışı bırakır.

## Yayın

Statik yayın için index.html, src/, data/ ve res/assets/ dizinlerinin göreli konumlarını koruyun. server.js sadece yerel geliştirme içindir. Derleme adımı yoktur. GitHub Pages alt dizinleri için yollar göreli tutulmuştur.

Özgün sürümdeki Google Fonts, PeerJS ve MQTT bağlantıları korunmuştur. Ana sayfa çevrimiçi oyuncu sayısı için harici servislere bağlanmayı dener. Online oyun ve ses tanıma tarayıcıya, izinlere ve ağ erişimine bağlıdır.
