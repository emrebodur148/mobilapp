# Oxford 3000 – İngilizce/Türkçe kelime uygulaması (PWA)

Derleme gerektirmeyen, saf HTML/CSS/JS ile yazılmış bir web uygulamasıdır. iPhone'da "Ana Ekrana Ekle" ile uygulama gibi kurulur ve çevrimdışı çalışır.

## Özellikler
- 4 mod: EN→TR şıklı, TR→EN şıklı, TR→EN yazarak, kelime kartları
- Yanlış bilinen kelimeler daha sık sorulur; üst üste 3 doğru = "öğrenildi"
- 250'lik kelime grupları, "sadece yanlışlarım" modu
- İngilizce kelimeyi seslendirme (cihazın kendi sesi)
- İlerleme telefonda (localStorage) saklanır
- Koyu/açık tema otomatik

## Bilgisayarda deneme
```
cd Oxford3000App
npx http-server -p 8080 .
```
Tarayıcıda http://localhost:8080 aç.

## iPhone'a kurma
Service worker ve "Ana Ekrana Ekle" için sayfanın **HTTPS** üzerinden açılması gerekir (yerel ağdaki http:// adresi yetmez). En kolay yollar:
1. **Netlify Drop** (netlify.com/drop): bu klasörü sürükle-bırak, https adresi verir.
2. **GitHub Pages**: klasörü bir repoya at, Settings → Pages'ten aç.

Sonra iPhone'da **Safari** ile adresi aç → Paylaş düğmesi → **Ana Ekrana Ekle**.

## Dosyalar değişirse
`sw.js` içindeki `VERSION` değerini artır, yoksa telefon eski önbelleği kullanır.

## Kelime kaynağı
`data/words.json` (3824 kayıt) github.com/grkmyvz/flip-word deposundaki listeden alındı. Anlamları resmi bir sözlükten değil, topluluk kaynağından geliyor; hatalı bir çeviri görürsen `data/words.json` içinde düzeltebilirsin.
