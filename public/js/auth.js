// Giriş Yap, Kayıt Ol ve Hesap Bilgileri / Şifre Güncelleme kontrolleri

(function () {
    const girisFormu = document.getElementById('girisFormu');
    const kayitFormu = document.getElementById('kayitFormu');
    const girisSonuc = document.getElementById('girisSonuc');
    const kayitSonuc = document.getElementById('kayitSonuc');
    const authFormAlani = document.getElementById('authFormAlani');
    const aktifOturumKart = document.getElementById('aktifOturumKart');
    const sayfaBaslik = document.getElementById('sayfaBaslik');
    const sayfaAciklama = document.getElementById('sayfaAciklama');
    const oturumBaslik = document.getElementById('oturumBaslik');
    const oturumBilgi = document.getElementById('oturumBilgi');
    const oturumAdminBtn = document.getElementById('oturumAdminBtn');
    const oturumCikisBtn = document.getElementById('oturumCikisBtn');

    const uyeProfilFormu = document.getElementById('uyeProfilFormu');
    const profilAdSoyad = document.getElementById('profilAdSoyad');
    const profilKullanici = document.getElementById('profilKullanici');
    const profilEmail = document.getElementById('profilEmail');
    const uyeProfilSonuc = document.getElementById('uyeProfilSonuc');

    const uyeSifreFormu = document.getElementById('uyeSifreFormu');
    const uyeSifreSonuc = document.getElementById('uyeSifreSonuc');

    function sonucYaz(el, mesaj, basariliMi) {
        el.textContent = mesaj;
        el.className = 'form-sonuc ' + (basariliMi ? 'basarili' : 'basarisiz');
    }

    function oturumBilgisiniGuncelle(k) {
        oturumBaslik.textContent = `Hoş geldiniz, ${k.adSoyad}`;
        const emailMetin = k.email ? ` • ${k.email}` : '';
        oturumBilgi.textContent = `Kullanıcı adı: ${k.kullanici}${emailMetin} (${k.rol === 'admin' ? 'Yönetici' : 'Üye'})`;
        profilAdSoyad.value = k.adSoyad || '';
        profilKullanici.value = k.kullanici || '';
        profilEmail.value = k.email || '';

        const navAuth = document.getElementById('navAuthLink');
        if (navAuth && k.rol !== 'admin') {
            navAuth.textContent = `Hesabım (${k.adSoyad})`;
        }
    }

    document.querySelectorAll('[data-auth-sekme]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('[data-auth-sekme]').forEach(b => b.classList.remove('aktif'));
            btn.classList.add('aktif');

            const hedef = btn.dataset.authSekme;
            girisFormu.classList.toggle('gizli', hedef !== 'giris');
            kayitFormu.classList.toggle('gizli', hedef !== 'kayit');
        });
    });

    girisFormu.addEventListener('submit', async function (e) {
        e.preventDefault();
        girisSonuc.textContent = '';

        const kullanici = document.getElementById('girisKullanici').value.trim();
        const sifre = document.getElementById('girisSifre').value;

        try {
            const cevap = await fetch('/api/auth/giris', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kullanici, sifre })
            });
            const veri = await cevap.json();

            if (!cevap.ok) {
                sonucYaz(girisSonuc, veri.hata || 'Giriş yapılamadı.', false);
                return;
            }

            if (veri.kullanici.rol === 'admin') {
                window.location.href = 'admin.html';
            } else {
                window.location.reload();
            }
        } catch (hata) {
            sonucYaz(girisSonuc, 'Sunucuya ulaşılamadı.', false);
        }
    });

    kayitFormu.addEventListener('submit', async function (e) {
        e.preventDefault();
        kayitSonuc.textContent = '';

        const adSoyad = document.getElementById('kayitAdSoyad').value.trim();
        const kullanici = document.getElementById('kayitKullanici').value.trim();
        const email = document.getElementById('kayitEmail').value.trim();
        const sifre = document.getElementById('kayitSifre').value;

        try {
            const cevap = await fetch('/api/auth/kayit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ adSoyad, kullanici, email, sifre })
            });
            const veri = await cevap.json();

            if (!cevap.ok) {
                sonucYaz(kayitSonuc, veri.hata || 'Kayıt başarısız.', false);
                return;
            }

            sonucYaz(kayitSonuc, veri.mesaj, true);
            setTimeout(() => window.location.reload(), 600);
        } catch (hata) {
            sonucYaz(kayitSonuc, 'Sunucuya ulaşılamadı.', false);
        }
    });

    if (uyeProfilFormu) {
        uyeProfilFormu.addEventListener('submit', async function (e) {
            e.preventDefault();
            uyeProfilSonuc.textContent = '';

            try {
                const cevap = await fetch('/api/auth/profil', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        adSoyad: profilAdSoyad.value.trim(),
                        kullanici: profilKullanici.value.trim(),
                        email: profilEmail.value.trim()
                    })
                });
                const veri = await cevap.json();
                if (cevap.ok) {
                    oturumBilgisiniGuncelle(veri.kullanici);
                    sonucYaz(uyeProfilSonuc, veri.mesaj, true);
                } else {
                    sonucYaz(uyeProfilSonuc, veri.hata || 'Bilgiler güncellenemedi.', false);
                }
            } catch (hata) {
                sonucYaz(uyeProfilSonuc, 'Sunucuya ulaşılamadı.', false);
            }
        });
    }

    if (uyeSifreFormu) {
        uyeSifreFormu.addEventListener('submit', async function (e) {
            e.preventDefault();
            uyeSifreSonuc.textContent = '';

            const mevcutSifre = document.getElementById('uyeMevcutSifre').value;
            const yeniSifre = document.getElementById('uyeYeniSifre').value;
            const yeniSifreTekrar = document.getElementById('uyeYeniSifreTekrar').value;

            if (yeniSifre.length < 6) {
                sonucYaz(uyeSifreSonuc, 'Yeni şifre en az 6 karakter olmalıdır.', false);
                return;
            }
            if (yeniSifre !== yeniSifreTekrar) {
                sonucYaz(uyeSifreSonuc, 'Yeni şifreler birbiriyle eşleşmiyor.', false);
                return;
            }

            try {
                const cevap = await fetch('/api/auth/sifre', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ mevcutSifre, yeniSifre })
                });
                const veri = await cevap.json();
                if (cevap.ok) {
                    uyeSifreFormu.reset();
                    sonucYaz(uyeSifreSonuc, veri.mesaj, true);
                } else {
                    sonucYaz(uyeSifreSonuc, veri.hata || 'Şifre güncellenemedi.', false);
                }
            } catch (hata) {
                sonucYaz(uyeSifreSonuc, 'Sunucuya ulaşılamadı.', false);
            }
        });
    }

    oturumCikisBtn.addEventListener('click', async function () {
        await fetch('/api/auth/cikis', { method: 'POST' });
        window.location.reload();
    });

    async function durumuKontrolEt() {
        try {
            const cevap = await fetch('/api/auth/me');
            const veri = await cevap.json();
            if (veri.kullanici) {
                authFormAlani.classList.add('gizli');
                aktifOturumKart.classList.remove('gizli');
                sayfaBaslik.textContent = 'Hesabım & Profil Ayarları';
                sayfaAciklama.textContent = 'Ad soyad, kullanıcı adı, e-posta ve şifre bilgilerinizi buradan güncelleyebilirsiniz.';
                oturumBilgisiniGuncelle(veri.kullanici);
                if (veri.kullanici.rol === 'admin') {
                    oturumAdminBtn.classList.remove('gizli');
                }
            }
        } catch (hata) {
            // Sessiz geç
        }
    }

    durumuKontrolEt();
})();
