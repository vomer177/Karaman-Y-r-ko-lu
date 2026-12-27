// Oturum durumuna göre navbar bağlantılarını ve sosyal medya linklerini günceller

(async function () {
    // 1. Sosyal medya linklerini veritabanından yükle
    try {
        const ayarCevap = await fetch('/api/site-ayarlari');
        if (ayarCevap.ok) {
            const ayarlar = await ayarCevap.json();
            ['instagram', 'facebook'].forEach(platform => {
                const url = (ayarlar[platform] || '').trim();
                document.querySelectorAll(`[data-sosyal="${platform}"]`).forEach(el => {
                    if (url) {
                        el.href = url;
                        el.classList.remove('gizli');
                    } else {
                        el.classList.add('gizli');
                    }
                });
            });

            const iletisimSosyal = document.getElementById('iletisimSosyal');
            if (iletisimSosyal && !ayarlar.instagram && !ayarlar.facebook) {
                iletisimSosyal.classList.add('gizli');
            }
        }
    } catch (hata) {
        // Sosyal medya ayarları sessizce geçilir
    }

    // 1.5. Ana konumun çalışma saatini, telefonunu ve WhatsApp linklerini tüm sayfalara yansıt
    try {
        const footerSaatler = document.querySelectorAll('[data-footer-saat]');
        const telLinkler = document.querySelectorAll('[data-tel-link]');
        const wpLinkler = document.querySelectorAll('[data-wp-link]');

        if (footerSaatler.length > 0 || telLinkler.length > 0 || wpLinkler.length > 0) {
            const konumCevap = await fetch('/api/konumlar');
            if (konumCevap.ok) {
                const konumlar = await konumCevap.json();
                if (Array.isArray(konumlar) && konumlar.length > 0) {
                    const anaKonum = konumlar.find(k => k.anaKonum) || konumlar[0];
                    if (anaKonum && anaKonum.calismaSaati) {
                        footerSaatler.forEach(el => {
                            el.textContent = anaKonum.calismaSaati;
                        });
                    }
                    if (anaKonum && anaKonum.telefon) {
                        const rakamlar = anaKonum.telefon.replace(/\D/g, '');
                        const telHref = rakamlar ? `tel:${rakamlar}` : '';
                        let wpNumara = rakamlar;
                        if (wpNumara.startsWith('0')) wpNumara = '90' + wpNumara.slice(1);
                        else if (wpNumara.length === 10) wpNumara = '90' + wpNumara;

                        if (telHref) {
                            telLinkler.forEach(el => {
                                el.href = telHref;
                                if (el.hasAttribute('data-tel-metin')) {
                                    el.textContent = anaKonum.telefon;
                                }
                            });
                        }
                        if (wpNumara) {
                            wpLinkler.forEach(el => {
                                el.href = `https://wa.me/${wpNumara}?text=Merhaba,%20fiyat%20teklifi%20almak%20istiyorum.`;
                            });
                        }
                    }
                }
            }
        }
    } catch (hata) {
        // Çalışma saati ve telefon varsayılan halinde kalır
    }

    // 2. Oturum durumuna göre menüyü güncelle
    const authLink = document.getElementById('navAuthLink');
    if (!authLink) return;

    try {
        const cevap = await fetch('/api/auth/me');
        if (!cevap.ok) return;
        const veri = await cevap.json();
        const kullanici = veri.kullanici;
        if (!kullanici) return;

        const nav = authLink.parentElement;
        const sosyalKap = nav.querySelector('.nav-sosyal');
        const mevcutSayfa = window.location.pathname.split('/').pop();

        if (kullanici.rol === 'admin') {
            authLink.textContent = 'Admin Paneli';
            authLink.href = 'admin.html';
            if (mevcutSayfa === 'admin.html') {
                authLink.classList.add('aktif');
            }
        } else {
            authLink.textContent = `Hesabım (${kullanici.adSoyad})`;
            authLink.href = 'kayit_giris.html';
            if (mevcutSayfa === 'kayit_giris.html') {
                authLink.classList.add('aktif');
            }
        }

        if (!document.getElementById('navCikisBtn')) {
            const cikisLink = document.createElement('a');
            cikisLink.href = '#';
            cikisLink.id = 'navCikisBtn';
            cikisLink.textContent = 'Çıkış';
            cikisLink.addEventListener('click', async function (e) {
                e.preventDefault();
                await fetch('/api/auth/cikis', { method: 'POST' });
                window.location.href = 'index.html';
            });
            if (sosyalKap) {
                nav.insertBefore(cikisLink, sosyalKap);
            } else {
                nav.appendChild(cikisLink);
            }
        }
    } catch (hata) {
        // Oturum kontrolü sessizce geçilir
    }
})();
