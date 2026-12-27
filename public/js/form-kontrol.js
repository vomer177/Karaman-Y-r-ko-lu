// İletişim sayfasındaki teklif formunun hata kontrolleri ve sunucuya gönderimi

const form = document.getElementById('teklifFormu');
const sonuc = document.getElementById('formSonuc');

// Ürünler sayfasından gelindiyse hizmeti otomatik seç (iletisim.html?hizmet=...)
const hizmetSelect = document.getElementById('hizmet');
const secilenHizmet = new URLSearchParams(window.location.search).get('hizmet');

// Hizmet listesini veritabanındaki kategorilerden dinamik yükle
(async function () {
    try {
        const cevap = await fetch('/api/kategoriler');
        if (cevap.ok) {
            const kategoriler = await cevap.json();
            if (Array.isArray(kategoriler) && kategoriler.length > 0) {
                hizmetSelect.innerHTML = '<option value="">Seçiniz</option>';
                kategoriler.forEach(k => {
                    const opt = document.createElement('option');
                    opt.value = k.ad;
                    opt.textContent = k.ad;
                    hizmetSelect.appendChild(opt);
                });
            }
        }
    } catch (hata) {
        // Varsayılan liste kalır
    }
    if (secilenHizmet) {
        hizmetSelect.value = secilenHizmet;
    }
})();

function hataGoster(alanId, mesaj) {
    document.getElementById(alanId + 'Hata').textContent = mesaj;
    document.getElementById(alanId).classList.toggle('hatali', mesaj !== '');
}

function formuKontrolEt() {
    let gecerli = true;

    const adSoyad = document.getElementById('adSoyad').value.trim();
    const telefon = document.getElementById('telefon').value.replace(/\s/g, '');
    const email = document.getElementById('email').value.trim();
    const hizmet = document.getElementById('hizmet').value;
    const mesaj = document.getElementById('mesaj').value.trim();

    // Ad Soyad: boş olamaz, en az 3 karakter, sadece harf
    if (adSoyad === '') {
        hataGoster('adSoyad', 'Ad soyad boş bırakılamaz.'); gecerli = false;
    } else if (adSoyad.length < 3 || !/^[a-zA-ZçÇğĞıİöÖşŞüÜ\s]+$/.test(adSoyad)) {
        hataGoster('adSoyad', 'Geçerli bir ad soyad giriniz (sadece harf).'); gecerli = false;
    } else {
        hataGoster('adSoyad', '');
    }

    // Telefon: 05 ile başlayan 11 hane
    if (!/^05\d{9}$/.test(telefon)) {
        hataGoster('telefon', 'Telefon 05XX XXX XX XX biçiminde olmalıdır.'); gecerli = false;
    } else {
        hataGoster('telefon', '');
    }

    // E-posta: isteğe bağlı ama girildiyse geçerli olmalı
    if (email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        hataGoster('email', 'Geçerli bir e-posta adresi giriniz.'); gecerli = false;
    } else {
        hataGoster('email', '');
    }

    // Hizmet seçimi zorunlu
    if (hizmet === '') {
        hataGoster('hizmet', 'Lütfen bir hizmet seçiniz.'); gecerli = false;
    } else {
        hataGoster('hizmet', '');
    }

    // Mesaj: en az 10 karakter
    if (mesaj.length < 10) {
        hataGoster('mesaj', 'Mesajınız en az 10 karakter olmalıdır.'); gecerli = false;
    } else {
        hataGoster('mesaj', '');
    }

    return gecerli ? { adSoyad, telefon, email, hizmet, mesaj } : null;
}

form.addEventListener('submit', async function (e) {
    e.preventDefault();
    sonuc.textContent = '';
    sonuc.className = 'form-sonuc';

    const veri = formuKontrolEt();
    if (!veri) return;

    try {
        const cevap = await fetch('/api/teklif', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(veri)
        });
        const sonucVeri = await cevap.json();

        if (cevap.ok) {
            sonuc.textContent = sonucVeri.mesaj;
            sonuc.classList.add('basarili');
            form.reset();
        } else {
            sonuc.textContent = sonucVeri.hata || 'Bir hata oluştu.';
            sonuc.classList.add('basarisiz');
        }
    } catch (hata) {
        sonuc.textContent = 'Sunucuya ulaşılamadı. Lütfen daha sonra tekrar deneyiniz.';
        sonuc.classList.add('basarisiz');
    }
});
