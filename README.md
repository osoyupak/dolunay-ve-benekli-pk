# Dolunay ve Benekli’nin Maceraları

PlayKubu için bağımsız dijital hikâye kitabı ve WebAR deneyimi. İçerik, Unity projesindeki sayfa metinlerini, çizimleri, sesleri, yazı tiplerini, sayfa yerleşimlerini ve AR kartlarını kullanır.

## Yerel çalışma

Bu dizinden `python -m http.server 8000` ile kitabı çalıştır. Cihaz kamerası için tarayıcıda HTTPS veya localhost gerekir. Telefonlarda okuma ve kamera akışı yatay kullanılır.

## Yayın

Netlify bu deponun kök dizinini statik olarak yayımlar. PlayKubu, `/web-ar/dolunay-benekli/` yolundan bu yayına ters vekil olarak bağlanır. Bağımsız yayın bağlandığında içerik güncellemeleri bu depodan yayımlanır. Kamera takibi MindAR 1.2.5 ve A-Frame 1.6.0 kullanır. API anahtarı gerekmez.

## Aktarımda bekleyen ses dosyaları

Aşağıdaki kaynak sesler ayrı depoda doğrulanamadı. Kitap bu dosyalar olmadan metin ve sahneleri açar.

- `audio/en-en_17_revised.mp3`
- `audio/en-en_22.2_revised.mp3`
- `audio/en-en_5_revised.mp3`
- `audio/extra-en-en_12.1.mp3`
- `audio/extra-en-en_2.mp3`
- `audio/extra-tr-tr_12.1.mp3`
- `audio/music-3.mp3`
- `audio/tr-tr_14.1.mp3`
- `audio/tr-tr_22.1.mp3`
- `audio/tr-tr_24.mp3`
- `audio/tr-tr_27.mp3`
- `audio/tr-tr_4.mp3`
