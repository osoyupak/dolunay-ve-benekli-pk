# Dolunay ve Benekli’nin Maceraları

PlayKubu için bağımsız dijital hikâye kitabı ve WebAR deneyimi. İçerik, Unity projesindeki sayfa metinlerini, çizimleri, sesleri, yazı tiplerini, sayfa yerleşimlerini ve AR kartlarını kullanır.

## Yerel çalışma

Bu dizinden `python -m http.server 8000` ile kitabı çalıştır. Cihaz kamerası için tarayıcıda HTTPS veya localhost gerekir. Telefonlarda okuma ve kamera akışı yatay kullanılır.

## Yayın

Netlify bu deponun kök dizinini statik olarak yayımlar. PlayKubu, `/web-ar/dolunay-benekli/` yolundan bu yayına ters vekil olarak bağlanır. Bağımsız yayın bağlandığında içerik güncellemeleri bu depodan yayımlanır. Kamera takibi MindAR 1.2.5 ve A-Frame 1.6.0 kullanır. API anahtarı gerekmez.

Özgün anlatım, AR sesleri ve müzikler Unity kaynak projesinden aktarılmıştır. İçerik sahibi bu dosyaların PlayKubu sürümünde kullanılmasına izin vermiştir.
