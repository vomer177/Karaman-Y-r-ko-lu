// Admin Paneli: Yönetici girişi, haritadan konum ekleme/düzenleme/silme, teklif yönetimi

(function () {
    const girisBolumu = document.getElementById('adminGirisBolumu');
    const panelBolumu = document.getElementById('adminPanelBolumu');
    const girisFormu = document.getElementById('adminGirisFormu');
    const girisSonuc = document.getElementById('adminGirisSonuc');
    const cikisBtn = document.getElementById('adminCikisBtn');
    const hosgeldinEl = document.getElementById('adminHosgeldin');

    const konumFormu = document.getElementById('konumFormu');
    const konumFormBaslik = document.getElementById('konumFormBaslik');
    const konumIdEl = document.getElementById('konumId');
    const konumBaslikEl = document.getElementById('konumBaslik');
    const konumAdresEl = document.getElementById('konumAdres');
    const konumEnlemEl = document.getElementById('konumEnlem');
    const konumBoylamEl = document.getElementById('konumBoylam');
    const konumTelefonEl = document.getElementById('konumTelefon');
    const konumSaatEl = document.getElementById('konumSaat');
    const konumAciklamaEl = document.getElementById('konumAciklama');
    const konumAnaEl = document.getElementById('konumAna');
    const konumKaydetBtn = document.getElementById('konumKaydetBtn');
    const konumIptalBtn = document.getElementById('konumIptalBtn');
    const konumFormSonuc = document.getElementById('konumFormSonuc');
    const konumListesiEl = document.getElementById('adminKonumListesi');

    const haritaAramaGirdi = document.getElementById('haritaAramaGirdi');
    const haritaAraBtn = document.getElementById('haritaAraBtn');
    const konumumuBulBtn = document.getElementById('konumumuBulBtn');
    const haritaAramaBilgi = document.getElementById('haritaAramaBilgi');

    const teklifListesiEl = document.getElementById('adminTeklifListesi');
    const sifreFormu = document.getElementById('sifreFormu');
    const sifreSonuc = document.getElementById('sifreSonuc');

    // Yönetici profil ve kullanıcı yönetimi elemanları
    const adminProfilFormu = document.getElementById('adminProfilFormu');
    const adminProfilAdSoyad = document.getElementById('adminProfilAdSoyad');
    const adminProfilKullanici = document.getElementById('adminProfilKullanici');
    const adminProfilEmail = document.getElementById('adminProfilEmail');
    const adminProfilSonuc = document.getElementById('adminProfilSonuc');

    const sosyalMedyaFormu = document.getElementById('sosyalMedyaFormu');
    const sosyalInstagram = document.getElementById('sosyalInstagram');
    const sosyalFacebook = document.getElementById('sosyalFacebook');
    const sosyalMedyaSonuc = document.getElementById('sosyalMedyaSonuc');

    const adminKullaniciListesi = document.getElementById('adminKullaniciListesi');
    const kullaniciDuzenleKutu = document.getElementById('kullaniciDuzenleKutu');
    const kullaniciDuzenleFormu = document.getElementById('kullaniciDuzenleFormu');
    const duzenleKullaniciId = document.getElementById('duzenleKullaniciId');
    const duzenleAdSoyad = document.getElementById('duzenleAdSoyad');
    const duzenleKullaniciAdi = document.getElementById('duzenleKullaniciAdi');
    const duzenleEmail = document.getElementById('duzenleEmail');
    const duzenleRol = document.getElementById('duzenleRol');
    const duzenleYeniSifre = document.getElementById('duzenleYeniSifre');
    const kullaniciDuzenleIptal = document.getElementById('kullaniciDuzenleIptal');
    const kullaniciDuzenleSonuc = document.getElementById('kullaniciDuzenleSonuc');

    let aktifAdmin = null;
    let kayitliKullanicilar = [];

    // Ürün & Galeri elemanları
    const kategoriFormu = document.getElementById('kategoriFormu');
    const kategoriFormBaslik = document.getElementById('kategoriFormBaslik');
    const kategoriIdEl = document.getElementById('kategoriId');
    const kategoriAdEl = document.getElementById('kategoriAd');
    const kategoriAciklamaEl = document.getElementById('kategoriAciklama');
    const kategoriKaydetBtn = document.getElementById('kategoriKaydetBtn');
    const kategoriIptalBtn = document.getElementById('kategoriIptalBtn');
    const kategoriFormSonuc = document.getElementById('kategoriFormSonuc');
    const adminKategoriListesi = document.getElementById('adminKategoriListesi');
    const yeniKartKategoriEl = document.getElementById('yeniKartKategori');

    let mevcutKategoriler = [];

    const galeriKartSec = document.getElementById('galeriKartSec');
    const mevcutResimFormu = document.getElementById('mevcutResimFormu');
    const mevcutResimDosyalari = document.getElementById('mevcutResimDosyalari');
    const mevcutOnizleme = document.getElementById('mevcutOnizleme');
    const mevcutResimBtn = document.getElementById('mevcutResimBtn');
    const mevcutResimSonuc = document.getElementById('mevcutResimSonuc');

    const yeniKartFormu = document.getElementById('yeniKartFormu');
    const yeniKartBaslikUst = document.getElementById('yeniKartBaslikUst');
    const duzenleKartIdEl = document.getElementById('duzenleKartId');
    const yeniKartDosyaLabel = document.getElementById('yeniKartDosyaLabel');
    const yeniKartDosyalari = document.getElementById('yeniKartDosyalari');
    const yeniKartOnizleme = document.getElementById('yeniKartOnizleme');
    const yeniKartBtn = document.getElementById('yeniKartBtn');
    const yeniKartIptalBtn = document.getElementById('yeniKartIptalBtn');
    const yeniKartSonuc = document.getElementById('yeniKartSonuc');
    const adminGaleriListesi = document.getElementById('adminGaleriListesi');

    let mevcutGaleriKartlari = [];

    let adminHarita = null;
    let secimMarker = null;
    let kayitliMarkerGrubu = null;
    let mevcutKonumlar = [];

    function htmlTemizle(metin) {
        const div = document.createElement('div');
        div.textContent = metin || '';
        return div.innerHTML;
    }

    function sonucYaz(el, mesaj, basariliMi) {
        el.textContent = mesaj;
        el.className = 'form-sonuc ' + (basariliMi ? 'basarili' : 'basarisiz');
    }

    function secimPiniIkon() {
        return L.divIcon({
            className: 'ky-harita-pin-kap',
            html: '<div class="ky-harita-pin ana"><span></span></div>',
            iconSize: [30, 38],
            iconAnchor: [15, 38]
        });
    }

    function haritayiBaslat() {
        if (adminHarita || typeof L === 'undefined') return;

        const baslangicLat = 41.072689;
        const baslangicLng = 28.797758;

        adminHarita = L.map('adminHarita').setView([baslangicLat, baslangicLng], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap katkıcıları'
        }).addTo(adminHarita);

        kayitliMarkerGrubu = L.layerGroup().addTo(adminHarita);

        secimMarker = L.marker([baslangicLat, baslangicLng], {
            draggable: true,
            icon: secimPiniIkon()
        }).addTo(adminHarita);

        konumEnlemEl.value = baslangicLat.toFixed(6);
        konumBoylamEl.value = baslangicLng.toFixed(6);

        adminHarita.on('click', function (e) {
            secimKonumGuncelle(e.latlng.lat, e.latlng.lng, false);
        });

        secimMarker.on('dragend', function () {
            const pos = secimMarker.getLatLng();
            secimKonumGuncelle(pos.lat, pos.lng, false);
        });
    }

    function secimKonumGuncelle(lat, lng, haritayiKaydir = true) {
        konumEnlemEl.value = Number(lat).toFixed(6);
        konumBoylamEl.value = Number(lng).toFixed(6);
        if (secimMarker) {
            secimMarker.setLatLng([lat, lng]);
        }
        if (adminHarita && haritayiKaydir) {
            adminHarita.setView([lat, lng], 15);
        }
    }

    // Elle koordinat girilince pini hareket ettir
    [konumEnlemEl, konumBoylamEl].forEach(girdi => {
        girdi.addEventListener('change', () => {
            const lat = Number(konumEnlemEl.value);
            const lng = Number(konumBoylamEl.value);
            if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                secimKonumGuncelle(lat, lng, true);
            }
        });
    });

    // Adres arama (OpenStreetMap Nominatim)
    async function adresAra() {
        const sorgu = haritaAramaGirdi.value.trim();
        if (sorgu.length < 2) {
            haritaAramaBilgi.textContent = 'Lütfen aramak istediğiniz yerin adını yazın.';
            return;
        }
        haritaAramaBilgi.textContent = 'Aranıyor...';
        try {
            const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=tr&q=${encodeURIComponent(sorgu)}`;
            const cevap = await fetch(url, { headers: { 'Accept-Language': 'tr' } });
            const veriler = await cevap.json();
            if (Array.isArray(veriler) && veriler.length > 0) {
                const ilk = veriler[0];
                const lat = Number(ilk.lat);
                const lng = Number(ilk.lon);
                secimKonumGuncelle(lat, lng, true);
                if (!konumAdresEl.value.trim()) {
                    konumAdresEl.value = ilk.display_name;
                }
                haritaAramaBilgi.textContent = `Bulundu: ${ilk.display_name}`;
            } else {
                haritaAramaBilgi.textContent = 'Sonuç bulunamadı. Haritaya doğrudan tıklayarak konum seçebilirsiniz.';
            }
        } catch (hata) {
            haritaAramaBilgi.textContent = 'Adres araması yapılamadı. Haritaya tıklayarak veya enlem/boylam girerek konum seçebilirsiniz.';
        }
    }

    haritaAraBtn.addEventListener('click', adresAra);
    haritaAramaGirdi.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            adresAra();
        }
    });

    // Tarayıcı konumunu al
    konumumuBulBtn.addEventListener('click', function () {
        if (!navigator.geolocation) {
            haritaAramaBilgi.textContent = 'Tarayıcınız konum özelliğini desteklemiyor.';
            return;
        }
        haritaAramaBilgi.textContent = 'Mevcut konumunuz alınıyor...';
        navigator.geolocation.getCurrentPosition(
            pos => {
                secimKonumGuncelle(pos.coords.latitude, pos.coords.longitude, true);
                haritaAramaBilgi.textContent = 'Mevcut konumunuz haritada işaretlendi.';
            },
            () => {
                haritaAramaBilgi.textContent = 'Konum izni alınamadı. Harita üzerinden tıklayarak seçim yapabilirsiniz.';
            }
        );
    });

    function formuSifirla() {
        konumIdEl.value = '';
        konumFormu.reset();
        konumFormBaslik.textContent = 'Yeni Konum Ekle';
        konumKaydetBtn.textContent = 'Konumu Kaydet';
        konumIptalBtn.classList.add('gizli');
        konumFormSonuc.textContent = '';
        if (secimMarker) {
            const pos = secimMarker.getLatLng();
            konumEnlemEl.value = pos.lat.toFixed(6);
            konumBoylamEl.value = pos.lng.toFixed(6);
        }
    }

    konumIptalBtn.addEventListener('click', formuSifirla);

    async function ozetiYukle() {
        try {
            const cevap = await fetch('/api/admin/ozet');
            if (!cevap.ok) return;
            const veri = await cevap.json();
            document.getElementById('ozetKonum').textContent = veri.konumSayisi;
            document.getElementById('ozetTeklif').textContent = veri.teklifSayisi;
            document.getElementById('ozetUye').textContent = veri.uyeSayisi;
            const ozetResim = document.getElementById('ozetResim');
            if (ozetResim) ozetResim.textContent = veri.resimSayisi ?? 0;
        } catch (hata) {
            // Sessiz geç
        }
    }

    async function konumlariYukle() {
        try {
            const cevap = await fetch('/api/konumlar');
            mevcutKonumlar = await cevap.json();

            if (kayitliMarkerGrubu) {
                kayitliMarkerGrubu.clearLayers();
                mevcutKonumlar.forEach(k => {
                    L.circleMarker([k.enlem, k.boylam], {
                        radius: 7,
                        color: '#f59e0b',
                        fillColor: '#10b981',
                        fillOpacity: 0.9,
                        weight: 2
                    }).bindTooltip(k.baslik).addTo(kayitliMarkerGrubu);
                });
            }

            if (!Array.isArray(mevcutKonumlar) || mevcutKonumlar.length === 0) {
                konumListesiEl.innerHTML = '<p class="konum-yukleniyor">Henüz kayıtlı konum yok. Yukarıdaki formdan ilk konumunuzu ekleyebilirsiniz.</p>';
                return;
            }

            konumListesiEl.innerHTML = mevcutKonumlar.map(k => `
                <div class="admin-kayit-satir">
                    <div class="admin-kayit-bilgi">
                        <div class="konum-kart-ust">
                            <h4>${htmlTemizle(k.baslik)}</h4>
                            ${k.anaKonum ? '<span class="konum-rozet">Ana Konum</span>' : ''}
                        </div>
                        <p>${htmlTemizle(k.adres)}</p>
                        <small>Koordinat: ${k.enlem}, ${k.boylam}${k.telefon ? ' • Tel: ' + htmlTemizle(k.telefon) : ''}${k.calismaSaati ? ' • ' + htmlTemizle(k.calismaSaati) : ''}</small>
                    </div>
                    <div class="admin-kayit-aksiyon">
                        <button type="button" class="btn-kucuk-cerceve konum-gor-btn" data-id="${k.id}">Haritada Gör</button>
                        <button type="button" class="btn-kucuk-turuncu konum-duzenle-btn" data-id="${k.id}">Düzenle</button>
                        <button type="button" class="btn-kucuk-sil konum-sil-btn" data-id="${k.id}">Sil</button>
                    </div>
                </div>
            `).join('');

            konumListesiEl.querySelectorAll('.konum-gor-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const k = mevcutKonumlar.find(x => x.id === Number(btn.dataset.id));
                    if (k && adminHarita) {
                        adminHarita.flyTo([k.enlem, k.boylam], 16, { duration: 0.6 });
                        window.scrollTo({ top: document.getElementById('sekme-konumlar').offsetTop - 80, behavior: 'smooth' });
                    }
                });
            });

            konumListesiEl.querySelectorAll('.konum-duzenle-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const k = mevcutKonumlar.find(x => x.id === Number(btn.dataset.id));
                    if (!k) return;
                    konumIdEl.value = k.id;
                    konumBaslikEl.value = k.baslik;
                    konumAdresEl.value = k.adres;
                    konumTelefonEl.value = k.telefon || '';
                    konumSaatEl.value = k.calismaSaati || '';
                    konumAciklamaEl.value = k.aciklama || '';
                    konumAnaEl.checked = Boolean(k.anaKonum);
                    secimKonumGuncelle(k.enlem, k.boylam, true);

                    konumFormBaslik.textContent = 'Konumu Düzenle';
                    konumKaydetBtn.textContent = 'Değişiklikleri Kaydet';
                    konumIptalBtn.classList.remove('gizli');
                    konumFormSonuc.textContent = '';
                    window.scrollTo({ top: document.getElementById('sekme-konumlar').offsetTop - 80, behavior: 'smooth' });
                });
            });

            konumListesiEl.querySelectorAll('.konum-sil-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const id = Number(btn.dataset.id);
                    if (!confirm('Bu konumu silmek istediğinize emin misiniz?')) return;
                    const cevap = await fetch(`/api/admin/konumlar/${id}`, { method: 'DELETE' });
                    const veri = await cevap.json();
                    if (cevap.ok) {
                        if (Number(konumIdEl.value) === id) formuSifirla();
                        await Promise.all([konumlariYukle(), ozetiYukle()]);
                    } else {
                        alert(veri.hata || 'Konum silinemedi.');
                    }
                });
            });
        } catch (hata) {
            konumListesiEl.innerHTML = '<p class="konum-yukleniyor">Konumlar yüklenemedi.</p>';
        }
    }

    konumFormu.addEventListener('submit', async function (e) {
        e.preventDefault();
        konumFormSonuc.textContent = '';

        const govde = {
            baslik: konumBaslikEl.value.trim(),
            adres: konumAdresEl.value.trim(),
            enlem: konumEnlemEl.value,
            boylam: konumBoylamEl.value,
            telefon: konumTelefonEl.value.trim(),
            calismaSaati: konumSaatEl.value.trim(),
            aciklama: konumAciklamaEl.value.trim(),
            anaKonum: konumAnaEl.checked
        };

        const id = konumIdEl.value;
        const url = id ? `/api/admin/konumlar/${id}` : '/api/admin/konumlar';
        const method = id ? 'PUT' : 'POST';

        try {
            const cevap = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(govde)
            });
            const veri = await cevap.json();

            if (cevap.ok) {
                formuSifirla();
                sonucYaz(konumFormSonuc, veri.mesaj, true);
                await Promise.all([konumlariYukle(), ozetiYukle()]);
            } else {
                sonucYaz(konumFormSonuc, veri.hata || 'İşlem başarısız.', false);
            }
        } catch (hata) {
            sonucYaz(konumFormSonuc, 'Sunucuya ulaşılamadı.', false);
        }
    });

    async function teklifleriYukle() {
        try {
            const cevap = await fetch('/api/admin/teklifler');
            if (!cevap.ok) return;
            const teklifler = await cevap.json();

            if (!Array.isArray(teklifler) || teklifler.length === 0) {
                teklifListesiEl.innerHTML = '<p class="konum-yukleniyor">Henüz gelen teklif talebi bulunmuyor.</p>';
                return;
            }

            teklifListesiEl.innerHTML = teklifler.map(t => {
                const wpTel = (t.telefon || '').replace(/^0/, '90').replace(/\D/g, '');
                return `
                    <div class="admin-kayit-satir">
                        <div class="admin-kayit-bilgi">
                            <div class="konum-kart-ust">
                                <h4>${htmlTemizle(t.adSoyad)}</h4>
                                <span class="konum-rozet">${htmlTemizle(t.hizmet)}</span>
                            </div>
                            <p>${htmlTemizle(t.mesaj)}</p>
                            <small>Tel: ${htmlTemizle(t.telefon)}${t.email ? ' • E-posta: ' + htmlTemizle(t.email) : ''} • Tarih: ${htmlTemizle(t.tarih)}</small>
                        </div>
                        <div class="admin-kayit-aksiyon">
                            <a href="https://wa.me/${wpTel}" target="_blank" rel="noopener" class="btn-kucuk-yesil">WhatsApp</a>
                            <a href="tel:${htmlTemizle(t.telefon)}" class="btn-kucuk-cerceve">Ara</a>
                            <button type="button" class="btn-kucuk-sil teklif-sil-btn" data-id="${t.id}">Sil</button>
                        </div>
                    </div>
                `;
            }).join('');

            teklifListesiEl.querySelectorAll('.teklif-sil-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!confirm('Bu teklif kaydını silmek istediğinize emin misiniz?')) return;
                    const cevap = await fetch(`/api/admin/teklifler/${btn.dataset.id}`, { method: 'DELETE' });
                    if (cevap.ok) {
                        await Promise.all([teklifleriYukle(), ozetiYukle()]);
                    }
                });
            });
        } catch (hata) {
            teklifListesiEl.innerHTML = '<p class="konum-yukleniyor">Teklifler yüklenemedi.</p>';
        }
    }

    // ==================== ÜRÜN KATEGORİLERİ YÖNETİMİ ====================

    function kategoriFormuSifirla() {
        if (!kategoriFormu) return;
        kategoriIdEl.value = '';
        kategoriFormu.reset();
        kategoriFormBaslik.textContent = 'Yeni Ürün Kategorisi Ekle';
        kategoriKaydetBtn.textContent = 'Kategoriyi Ekle';
        kategoriIptalBtn.classList.add('gizli');
        kategoriFormSonuc.textContent = '';
    }

    if (kategoriIptalBtn) {
        kategoriIptalBtn.addEventListener('click', kategoriFormuSifirla);
    }

    async function kategorileriYukle() {
        if (!adminKategoriListesi) return;
        try {
            const cevap = await fetch('/api/kategoriler');
            mevcutKategoriler = await cevap.json();

            if (yeniKartKategoriEl) {
                const oncekiSecim = yeniKartKategoriEl.value;
                const secenekler = ['<option value="">Kategorisiz (Kategori Yok)</option>'];
                if (Array.isArray(mevcutKategoriler) && mevcutKategoriler.length > 0) {
                    mevcutKategoriler.forEach(k => {
                        secenekler.push(`<option value="${htmlTemizle(k.ad)}">${htmlTemizle(k.ad)}</option>`);
                    });
                }
                yeniKartKategoriEl.innerHTML = secenekler.join('');
                if (oncekiSecim && mevcutKategoriler.some(k => k.ad === oncekiSecim)) {
                    yeniKartKategoriEl.value = oncekiSecim;
                } else if (mevcutKategoriler.length > 0 && !duzenleKartIdEl.value) {
                    yeniKartKategoriEl.value = mevcutKategoriler[0].ad;
                }
            }

            if (!Array.isArray(mevcutKategoriler) || mevcutKategoriler.length === 0) {
                adminKategoriListesi.innerHTML = '<p class="konum-yukleniyor">Henüz kayıtlı kategori yok.</p>';
                return;
            }

            adminKategoriListesi.innerHTML = mevcutKategoriler.map((k, idx) => {
                const no = String(idx + 1).padStart(2, '0');
                return `
                    <div class="admin-kayit-satir">
                        <div class="admin-kayit-bilgi">
                            <div class="konum-kart-ust">
                                <h4><span class="urun-no">${no}</span> ${htmlTemizle(k.ad)}</h4>
                            </div>
                            ${k.aciklama ? `<p>${htmlTemizle(k.aciklama)}</p>` : ''}
                        </div>
                        <div class="admin-kayit-aksiyon">
                            <button type="button" class="btn-kucuk-turuncu kat-duzenle-btn" data-id="${k.id}">Düzenle</button>
                            <button type="button" class="btn-kucuk-sil kat-sil-btn" data-id="${k.id}">Sil</button>
                        </div>
                    </div>
                `;
            }).join('');

            adminKategoriListesi.querySelectorAll('.kat-duzenle-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const k = mevcutKategoriler.find(x => x.id === Number(btn.dataset.id));
                    if (!k) return;
                    kategoriIdEl.value = k.id;
                    kategoriAdEl.value = k.ad;
                    kategoriAciklamaEl.value = k.aciklama || '';
                    kategoriFormBaslik.textContent = 'Kategoriyi Düzenle';
                    kategoriKaydetBtn.textContent = 'Değişiklikleri Kaydet';
                    kategoriIptalBtn.classList.remove('gizli');
                    kategoriFormSonuc.textContent = '';
                    kategoriAdEl.focus();
                });
            });

            adminKategoriListesi.querySelectorAll('.kat-sil-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!confirm('Bu kategoriyi silmek istediğinize emin misiniz?')) return;
                    const id = Number(btn.dataset.id);
                    const cevap = await fetch(`/api/admin/kategoriler/${id}`, { method: 'DELETE' });
                    const veri = await cevap.json();
                    if (cevap.ok) {
                        if (Number(kategoriIdEl.value) === id) kategoriFormuSifirla();
                        await kategorileriYukle();
                    } else {
                        alert(veri.hata || 'Kategori silinemedi.');
                    }
                });
            });
        } catch (hata) {
            adminKategoriListesi.innerHTML = '<p class="konum-yukleniyor">Kategoriler yüklenemedi.</p>';
        }
    }

    if (kategoriFormu) {
        kategoriFormu.addEventListener('submit', async function (e) {
            e.preventDefault();
            kategoriFormSonuc.textContent = '';

            const ad = kategoriAdEl.value.trim();
            const aciklama = kategoriAciklamaEl.value.trim();
            if (ad.length < 2) {
                sonucYaz(kategoriFormSonuc, 'Kategori adı en az 2 karakter olmalıdır.', false);
                return;
            }

            const id = kategoriIdEl.value;
            const url = id ? `/api/admin/kategoriler/${id}` : '/api/admin/kategoriler';
            const method = id ? 'PUT' : 'POST';

            try {
                const cevap = await fetch(url, {
                    method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ad, aciklama })
                });
                const veri = await cevap.json();
                if (cevap.ok) {
                    kategoriFormuSifirla();
                    sonucYaz(kategoriFormSonuc, veri.mesaj, true);
                    await Promise.all([kategorileriYukle(), galeriyiYukle()]);
                } else {
                    sonucYaz(kategoriFormSonuc, veri.hata || 'Kategori kaydedilemedi.', false);
                }
            } catch (hata) {
                sonucYaz(kategoriFormSonuc, 'Sunucuya ulaşılamadı.', false);
            }
        });
    }

    // ==================== ÜRÜN & GALERİ RESİM YÖNETİMİ ====================

    function dosyaDataUrlOku(dosya) {
        return new Promise((resolve, reject) => {
            const okuyucu = new FileReader();
            okuyucu.onload = () => resolve({ ad: dosya.name, veriUrl: okuyucu.result });
            okuyucu.onerror = () => reject(new Error(`${dosya.name} okunamadı.`));
            okuyucu.readAsDataURL(dosya);
        });
    }

    async function dosyalariHazirla(dosyaListesi) {
        const dosyalar = Array.from(dosyaListesi || []);
        if (dosyalar.length === 0) return [];
        const sonuc = [];
        for (const d of dosyalar) {
            if (!d.type.startsWith('image/')) {
                throw new Error(`"${d.name}" bir resim dosyası değil.`);
            }
            if (d.size > 10 * 1024 * 1024) {
                throw new Error(`"${d.name}" 10 MB sınırını aşıyor.`);
            }
            sonuc.push(await dosyaDataUrlOku(d));
        }
        return sonuc;
    }

    async function onizlemeGoster(inputEl, hedefEl) {
        hedefEl.innerHTML = '';
        const dosyalar = Array.from(inputEl.files || []);
        if (dosyalar.length === 0) return;

        for (const dosya of dosyalar) {
            if (!dosya.type.startsWith('image/')) continue;
            const okunan = await dosyaDataUrlOku(dosya);
            const kap = document.createElement('div');
            kap.className = 'onizleme-kutu';
            kap.innerHTML = `<img src="${okunan.veriUrl}" alt="${htmlTemizle(dosya.name)}">`;
            hedefEl.appendChild(kap);
        }
    }

    if (mevcutResimDosyalari) {
        mevcutResimDosyalari.addEventListener('change', () => onizlemeGoster(mevcutResimDosyalari, mevcutOnizleme));
    }
    if (yeniKartDosyalari) {
        yeniKartDosyalari.addEventListener('change', () => onizlemeGoster(yeniKartDosyalari, yeniKartOnizleme));
    }

    function galeriKartFormuSifirla() {
        if (!yeniKartFormu) return;
        duzenleKartIdEl.value = '';
        yeniKartFormu.reset();
        yeniKartOnizleme.innerHTML = '';
        yeniKartBaslikUst.textContent = 'Yeni Ürün / Çalışma Kartı Oluştur';
        yeniKartDosyaLabel.textContent = 'Fotoğrafları Seç (Birden fazla seçebilirsiniz) *';
        yeniKartBtn.textContent = 'Yeni Kartı Kaydet';
        yeniKartIptalBtn.classList.add('gizli');
        yeniKartSonuc.textContent = '';
        if (yeniKartKategoriEl && mevcutKategoriler.length > 0) {
            yeniKartKategoriEl.value = mevcutKategoriler[0].ad;
        }
    }

    if (yeniKartIptalBtn) {
        yeniKartIptalBtn.addEventListener('click', galeriKartFormuSifirla);
    }

    async function galeriyiYukle() {
        if (!adminGaleriListesi || !galeriKartSec) return;
        try {
            const cevap = await fetch('/api/galeri');
            const kartlar = await cevap.json();
            mevcutGaleriKartlari = Array.isArray(kartlar) ? kartlar : [];

            const oncekiSecim = galeriKartSec.value;
            if (Array.isArray(kartlar) && kartlar.length > 0) {
                galeriKartSec.innerHTML = kartlar.map(k =>
                    `<option value="${k.id}">${htmlTemizle(k.baslik)} (${k.resimler.length} fotoğraf)</option>`
                ).join('');
                if (oncekiSecim && kartlar.some(k => String(k.id) === oncekiSecim)) {
                    galeriKartSec.value = oncekiSecim;
                }
            } else {
                galeriKartSec.innerHTML = '<option value="">Önce yeni kart oluşturun</option>';
            }

            if (!Array.isArray(kartlar) || kartlar.length === 0) {
                adminGaleriListesi.innerHTML = '<p class="konum-yukleniyor">Henüz kayıtlı ürün kartı yok.</p>';
                return;
            }

            adminGaleriListesi.innerHTML = kartlar.map(k => {
                const resimlerHtml = k.resimler.length > 0
                    ? k.resimler.map((r, idx) => `
                        <div class="admin-galeri-foto">
                            <img src="${htmlTemizle(r.resimYolu)}" alt="${htmlTemizle(k.baslik)}">
                            ${idx === 0 ? '<span class="kapak-etiket">Kapak</span>' : ''}
                            <button type="button" class="foto-sil-btn" data-resim-id="${r.id}" title="Bu fotoğrafı sil">&times;</button>
                        </div>
                    `).join('')
                    : '<p class="konum-yukleniyor">Bu kartta henüz fotoğraf yok.</p>';

                return `
                    <div class="admin-galeri-kart-blok">
                        <div class="admin-galeri-kart-ust">
                            <div>
                                <div class="konum-kart-ust">
                                    <h4>${htmlTemizle(k.baslik)}</h4>
                                    ${k.kategori ? `<span class="konum-rozet">${htmlTemizle(k.kategori)}</span>` : ''}
                                    <span class="foto-sayi-rozet">${k.resimler.length} Fotoğraf</span>
                                </div>
                                ${k.aciklama ? `<p class="admin-galeri-aciklama">${htmlTemizle(k.aciklama)}</p>` : ''}
                            </div>
                            <div class="admin-kayit-aksiyon">
                                <button type="button" class="btn-kucuk-cerceve kart-duzenle-btn" data-kart-id="${k.id}">Düzenle</button>
                                <button type="button" class="btn-kucuk-turuncu kart-sec-btn" data-kart-id="${k.id}">+ Resim Ekle</button>
                                <button type="button" class="btn-kucuk-sil kart-sil-btn" data-kart-id="${k.id}">Kartı Sil</button>
                            </div>
                        </div>
                        <div class="admin-galeri-foto-izgara">
                            ${resimlerHtml}
                        </div>
                    </div>
                `;
            }).join('');

            adminGaleriListesi.querySelectorAll('.kart-duzenle-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const k = mevcutGaleriKartlari.find(x => x.id === Number(btn.dataset.kartId));
                    if (!k) return;
                    duzenleKartIdEl.value = k.id;
                    document.getElementById('yeniKartBaslik').value = k.baslik || '';
                    document.getElementById('yeniKartAciklama').value = k.aciklama || '';
                    if (yeniKartKategoriEl) {
                        yeniKartKategoriEl.value = k.kategori || '';
                    }
                    yeniKartDosyalari.value = '';
                    yeniKartOnizleme.innerHTML = '';
                    yeniKartBaslikUst.textContent = 'Ürün Kartını Düzenle';
                    yeniKartDosyaLabel.textContent = 'Ek Fotoğraf Ekle (İsteğe bağlı)';
                    yeniKartBtn.textContent = 'Değişiklikleri Kaydet';
                    yeniKartIptalBtn.classList.remove('gizli');
                    yeniKartSonuc.textContent = '';
                    yeniKartFormu.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    document.getElementById('yeniKartBaslik').focus();
                });
            });

            adminGaleriListesi.querySelectorAll('.kart-sec-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    galeriKartSec.value = btn.dataset.kartId;
                    window.scrollTo({ top: document.getElementById('sekme-galeri').offsetTop - 80, behavior: 'smooth' });
                    mevcutResimDosyalari.focus();
                });
            });

            adminGaleriListesi.querySelectorAll('.foto-sil-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!confirm('Bu fotoğrafı silmek istediğinize emin misiniz?')) return;
                    const cevap = await fetch(`/api/admin/galeri/resimler/${btn.dataset.resimId}`, { method: 'DELETE' });
                    if (cevap.ok) {
                        await Promise.all([galeriyiYukle(), ozetiYukle()]);
                    } else {
                        const veri = await cevap.json();
                        alert(veri.hata || 'Fotoğraf silinemedi.');
                    }
                });
            });

            adminGaleriListesi.querySelectorAll('.kart-sil-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!confirm('Bu ürün kartını ve içindeki tüm fotoğrafları silmek istediğinize emin misiniz?')) return;
                    const silId = Number(btn.dataset.kartId);
                    const cevap = await fetch(`/api/admin/galeri/${silId}`, { method: 'DELETE' });
                    if (cevap.ok) {
                        if (Number(duzenleKartIdEl.value) === silId) galeriKartFormuSifirla();
                        await Promise.all([galeriyiYukle(), ozetiYukle()]);
                    } else {
                        const veri = await cevap.json();
                        alert(veri.hata || 'Kart silinemedi.');
                    }
                });
            });
        } catch (hata) {
            adminGaleriListesi.innerHTML = '<p class="konum-yukleniyor">Galeri kartları yüklenemedi.</p>';
        }
    }

    if (mevcutResimFormu) {
        mevcutResimFormu.addEventListener('submit', async function (e) {
            e.preventDefault();
            mevcutResimSonuc.textContent = '';

            const kartId = galeriKartSec.value;
            if (!kartId) {
                sonucYaz(mevcutResimSonuc, 'Lütfen önce bir ürün kartı seçiniz.', false);
                return;
            }

            try {
                mevcutResimBtn.disabled = true;
                mevcutResimBtn.textContent = 'Yükleniyor...';
                const resimler = await dosyalariHazirla(mevcutResimDosyalari.files);
                if (resimler.length === 0) {
                    sonucYaz(mevcutResimSonuc, 'Lütfen en az 1 fotoğraf seçiniz.', false);
                    return;
                }

                const cevap = await fetch(`/api/admin/galeri/${kartId}/resimler`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ resimler })
                });
                const veri = await cevap.json();

                if (cevap.ok) {
                    mevcutResimDosyalari.value = '';
                    mevcutOnizleme.innerHTML = '';
                    sonucYaz(mevcutResimSonuc, veri.mesaj, true);
                    await Promise.all([galeriyiYukle(), ozetiYukle()]);
                } else {
                    sonucYaz(mevcutResimSonuc, veri.hata || 'Resimler yüklenemedi.', false);
                }
            } catch (hata) {
                sonucYaz(mevcutResimSonuc, hata.message || 'Yükleme sırasında hata oluştu.', false);
            } finally {
                mevcutResimBtn.disabled = false;
                mevcutResimBtn.textContent = 'Seçilen Resimleri Ekle';
            }
        });
    }

    if (yeniKartFormu) {
        yeniKartFormu.addEventListener('submit', async function (e) {
            e.preventDefault();
            yeniKartSonuc.textContent = '';

            const kartId = duzenleKartIdEl.value;
            const duzenlemeMi = Boolean(kartId);
            const baslik = document.getElementById('yeniKartBaslik').value.trim();
            const kategori = document.getElementById('yeniKartKategori').value;
            const aciklama = document.getElementById('yeniKartAciklama').value.trim();

            if (baslik.length < 2) {
                sonucYaz(yeniKartSonuc, 'Lütfen çalışma başlığını giriniz.', false);
                return;
            }

            try {
                yeniKartBtn.disabled = true;
                yeniKartBtn.textContent = 'Kaydediliyor...';
                const resimler = await dosyalariHazirla(yeniKartDosyalari.files);
                if (!duzenlemeMi && resimler.length === 0) {
                    sonucYaz(yeniKartSonuc, 'Lütfen en az 1 fotoğraf seçiniz.', false);
                    return;
                }

                const url = duzenlemeMi ? `/api/admin/galeri/${kartId}` : '/api/admin/galeri';
                const method = duzenlemeMi ? 'PUT' : 'POST';
                const cevap = await fetch(url, {
                    method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ baslik, kategori, aciklama, resimler })
                });
                const veri = await cevap.json();

                if (cevap.ok) {
                    galeriKartFormuSifirla();
                    sonucYaz(yeniKartSonuc, veri.mesaj, true);
                    await Promise.all([galeriyiYukle(), ozetiYukle()]);
                } else {
                    sonucYaz(yeniKartSonuc, veri.hata || 'İşlem başarısız.', false);
                }
            } catch (hata) {
                sonucYaz(yeniKartSonuc, hata.message || 'Kayıt sırasında hata oluştu.', false);
            } finally {
                yeniKartBtn.disabled = false;
                yeniKartBtn.textContent = duzenleKartIdEl.value ? 'Değişiklikleri Kaydet' : 'Yeni Kartı Kaydet';
            }
        });
    }

    // ==================== KAYITLI KULLANICILAR YÖNETİMİ ====================

    async function kullanicilariYukle() {
        if (!adminKullaniciListesi) return;
        try {
            const cevap = await fetch('/api/admin/kullanicilar');
            if (!cevap.ok) return;
            kayitliKullanicilar = await cevap.json();

            if (!Array.isArray(kayitliKullanicilar) || kayitliKullanicilar.length === 0) {
                adminKullaniciListesi.innerHTML = '<p class="konum-yukleniyor">Henüz kayıtlı kullanıcı bulunmuyor.</p>';
                return;
            }

            adminKullaniciListesi.innerHTML = kayitliKullanicilar.map(u => {
                const kendisiMi = aktifAdmin && aktifAdmin.id === u.id;
                const rolEtiket = u.rol === 'admin' ? 'Yönetici' : 'Üye';
                return `
                    <div class="admin-kayit-satir">
                        <div class="admin-kayit-bilgi">
                            <div class="konum-kart-ust">
                                <h4>${htmlTemizle(u.adSoyad)}${kendisiMi ? ' (Siz)' : ''}</h4>
                                <span class="${u.rol === 'admin' ? 'konum-rozet' : 'foto-sayi-rozet'}">${rolEtiket}</span>
                            </div>
                            <p><strong>Kullanıcı Adı:</strong> ${htmlTemizle(u.kullanici)} &nbsp;•&nbsp; <strong>E-posta:</strong> ${u.email ? htmlTemizle(u.email) : 'Belirtilmemiş'}</p>
                            <small>ID: #${u.id} • Kayıt Tarihi: ${htmlTemizle(u.tarih)}</small>
                        </div>
                        <div class="admin-kayit-aksiyon">
                            <button type="button" class="btn-kucuk-turuncu kullanici-duzenle-btn" data-id="${u.id}">Düzenle</button>
                            ${kendisiMi ? '' : `<button type="button" class="btn-kucuk-sil kullanici-sil-btn" data-id="${u.id}">Sil</button>`}
                        </div>
                    </div>
                `;
            }).join('');

            adminKullaniciListesi.querySelectorAll('.kullanici-duzenle-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const u = kayitliKullanicilar.find(x => x.id === Number(btn.dataset.id));
                    if (!u) return;
                    duzenleKullaniciId.value = u.id;
                    duzenleAdSoyad.value = u.adSoyad || '';
                    duzenleKullaniciAdi.value = u.kullanici || '';
                    duzenleEmail.value = u.email || '';
                    duzenleRol.value = u.rol === 'admin' ? 'admin' : 'uye';
                    duzenleYeniSifre.value = '';
                    kullaniciDuzenleSonuc.textContent = '';
                    kullaniciDuzenleKutu.classList.remove('gizli');
                    window.scrollTo({ top: document.getElementById('sekme-kullanicilar').offsetTop - 80, behavior: 'smooth' });
                });
            });

            adminKullaniciListesi.querySelectorAll('.kullanici-sil-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!confirm('Bu kullanıcı hesabını silmek istediğinize emin misiniz?')) return;
                    const cevap = await fetch(`/api/admin/kullanicilar/${btn.dataset.id}`, { method: 'DELETE' });
                    const veri = await cevap.json();
                    if (cevap.ok) {
                        if (Number(duzenleKullaniciId.value) === Number(btn.dataset.id)) {
                            kullaniciDuzenleKutu.classList.add('gizli');
                        }
                        await Promise.all([kullanicilariYukle(), ozetiYukle()]);
                    } else {
                        alert(veri.hata || 'Kullanıcı silinemedi.');
                    }
                });
            });
        } catch (hata) {
            adminKullaniciListesi.innerHTML = '<p class="konum-yukleniyor">Kullanıcılar yüklenemedi.</p>';
        }
    }

    if (kullaniciDuzenleIptal) {
        kullaniciDuzenleIptal.addEventListener('click', () => {
            kullaniciDuzenleKutu.classList.add('gizli');
            kullaniciDuzenleFormu.reset();
            kullaniciDuzenleSonuc.textContent = '';
        });
    }

    if (kullaniciDuzenleFormu) {
        kullaniciDuzenleFormu.addEventListener('submit', async function (e) {
            e.preventDefault();
            kullaniciDuzenleSonuc.textContent = '';

            const id = Number(duzenleKullaniciId.value);
            if (!id) return;

            try {
                const cevap = await fetch(`/api/admin/kullanicilar/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        adSoyad: duzenleAdSoyad.value.trim(),
                        kullanici: duzenleKullaniciAdi.value.trim(),
                        email: duzenleEmail.value.trim(),
                        rol: duzenleRol.value,
                        yeniSifre: duzenleYeniSifre.value || undefined
                    })
                });
                const veri = await cevap.json();
                if (cevap.ok) {
                    sonucYaz(kullaniciDuzenleSonuc, veri.mesaj, true);
                    duzenleYeniSifre.value = '';
                    if (aktifAdmin && aktifAdmin.id === id) {
                        aktifAdmin.adSoyad = duzenleAdSoyad.value.trim();
                        aktifAdmin.kullanici = duzenleKullaniciAdi.value.trim().toLowerCase();
                        aktifAdmin.email = duzenleEmail.value.trim().toLowerCase() || null;
                        adminProfilFormunuDoldur(aktifAdmin);
                    }
                    await kullanicilariYukle();
                } else {
                    sonucYaz(kullaniciDuzenleSonuc, veri.hata || 'Güncelleme başarısız.', false);
                }
            } catch (hata) {
                sonucYaz(kullaniciDuzenleSonuc, 'Sunucuya ulaşılamadı.', false);
            }
        });
    }

    function adminProfilFormunuDoldur(k) {
        hosgeldinEl.textContent = `Hoş geldiniz, ${k.adSoyad} (${k.kullanici}). Konumlarınızı, galeri resimlerini, teklifleri ve kullanıcıları yönetebilirsiniz.`;
        if (adminProfilAdSoyad) adminProfilAdSoyad.value = k.adSoyad || '';
        if (adminProfilKullanici) adminProfilKullanici.value = k.kullanici || '';
        if (adminProfilEmail) adminProfilEmail.value = k.email || '';
    }

    if (adminProfilFormu) {
        adminProfilFormu.addEventListener('submit', async function (e) {
            e.preventDefault();
            adminProfilSonuc.textContent = '';

            try {
                const cevap = await fetch('/api/auth/profil', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        adSoyad: adminProfilAdSoyad.value.trim(),
                        kullanici: adminProfilKullanici.value.trim(),
                        email: adminProfilEmail.value.trim()
                    })
                });
                const veri = await cevap.json();
                if (cevap.ok) {
                    aktifAdmin = veri.kullanici;
                    adminProfilFormunuDoldur(aktifAdmin);
                    sonucYaz(adminProfilSonuc, veri.mesaj, true);
                    kullanicilariYukle();
                } else {
                    sonucYaz(adminProfilSonuc, veri.hata || 'Profil güncellenemedi.', false);
                }
            } catch (hata) {
                sonucYaz(adminProfilSonuc, 'Sunucuya ulaşılamadı.', false);
            }
        });
    }

    async function siteAyarlariniYukle() {
        if (!sosyalInstagram || !sosyalFacebook) return;
        try {
            const cevap = await fetch('/api/site-ayarlari');
            if (!cevap.ok) return;
            const ayarlar = await cevap.json();
            sosyalInstagram.value = ayarlar.instagram || '';
            sosyalFacebook.value = ayarlar.facebook || '';
        } catch (hata) {
            // Sessiz geç
        }
    }

    if (sosyalMedyaFormu) {
        sosyalMedyaFormu.addEventListener('submit', async function (e) {
            e.preventDefault();
            sosyalMedyaSonuc.textContent = '';

            try {
                const cevap = await fetch('/api/admin/site-ayarlari', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        instagram: sosyalInstagram.value.trim(),
                        facebook: sosyalFacebook.value.trim()
                    })
                });
                const veri = await cevap.json();
                if (cevap.ok) {
                    sosyalInstagram.value = veri.ayarlar.instagram || '';
                    sosyalFacebook.value = veri.ayarlar.facebook || '';
                    ['instagram', 'facebook'].forEach(p => {
                        const u = veri.ayarlar[p] || '';
                        document.querySelectorAll(`[data-sosyal="${p}"]`).forEach(el => {
                            if (u) { el.href = u; el.classList.remove('gizli'); }
                            else { el.classList.add('gizli'); }
                        });
                    });
                    sonucYaz(sosyalMedyaSonuc, veri.mesaj, true);
                } else {
                    sonucYaz(sosyalMedyaSonuc, veri.hata || 'Kaydedilemedi.', false);
                }
            } catch (hata) {
                sonucYaz(sosyalMedyaSonuc, 'Sunucuya ulaşılamadı.', false);
            }
        });
    }

    // Sekme geçişleri
    document.querySelectorAll('.sekme-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.sekme-btn').forEach(b => b.classList.remove('aktif'));
            btn.classList.add('aktif');

            const hedef = btn.dataset.sekme;
            document.querySelectorAll('.admin-sekme-icerik').forEach(ic => ic.classList.add('gizli'));
            const hedefEl = document.getElementById('sekme-' + hedef);
            if (hedefEl) hedefEl.classList.remove('gizli');

            if (hedef === 'konumlar' && adminHarita) {
                setTimeout(() => adminHarita.invalidateSize(), 100);
            }
            if (hedef === 'galeri') {
                kategorileriYukle();
                galeriyiYukle();
            }
            if (hedef === 'teklifler') {
                teklifleriYukle();
            }
            if (hedef === 'kullanicilar') {
                kullanicilariYukle();
            }
        });
    });

    // Yönetici şifre güncelleme
    sifreFormu.addEventListener('submit', async function (e) {
        e.preventDefault();
        sifreSonuc.textContent = '';

        const mevcutSifre = document.getElementById('mevcutSifre').value;
        const yeniSifre = document.getElementById('yeniSifre').value;
        const yeniSifreTekrar = document.getElementById('yeniSifreTekrar').value;

        if (yeniSifre.length < 6) {
            sonucYaz(sifreSonuc, 'Yeni şifre en az 6 karakter olmalıdır.', false);
            return;
        }
        if (yeniSifre !== yeniSifreTekrar) {
            sonucYaz(sifreSonuc, 'Yeni şifreler birbiriyle eşleşmiyor.', false);
            return;
        }

        try {
            const cevap = await fetch('/api/admin/sifre', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mevcutSifre, yeniSifre })
            });
            const veri = await cevap.json();
            if (cevap.ok) {
                sifreFormu.reset();
                sonucYaz(sifreSonuc, veri.mesaj, true);
            } else {
                sonucYaz(sifreSonuc, veri.hata || 'Şifre güncellenemedi.', false);
            }
        } catch (hata) {
            sonucYaz(sifreSonuc, 'Sunucuya ulaşılamadı.', false);
        }
    });

    async function paneliAc(kullanici) {
        aktifAdmin = kullanici;
        girisBolumu.classList.add('gizli');
        panelBolumu.classList.remove('gizli');
        adminProfilFormunuDoldur(kullanici);

        haritayiBaslat();
        setTimeout(() => {
            if (adminHarita) adminHarita.invalidateSize();
        }, 120);

        await Promise.all([ozetiYukle(), konumlariYukle(), kategorileriYukle(), galeriyiYukle(), teklifleriYukle(), kullanicilariYukle(), siteAyarlariniYukle()]);
    }

    girisFormu.addEventListener('submit', async function (e) {
        e.preventDefault();
        girisSonuc.textContent = '';

        const kullanici = document.getElementById('adminKullanici').value.trim();
        const sifre = document.getElementById('adminSifre').value;

        try {
            const cevap = await fetch('/api/auth/giris', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kullanici, sifre })
            });
            const veri = await cevap.json();

            if (!cevap.ok) {
                sonucYaz(girisSonuc, veri.hata || 'Giriş başarısız.', false);
                return;
            }
            if (veri.kullanici.rol !== 'admin') {
                sonucYaz(girisSonuc, 'Bu hesap yönetici yetkisine sahip değil.', false);
                return;
            }

            window.location.reload();
        } catch (hata) {
            sonucYaz(girisSonuc, 'Sunucuya ulaşılamadı.', false);
        }
    });

    cikisBtn.addEventListener('click', async function () {
        await fetch('/api/auth/cikis', { method: 'POST' });
        window.location.reload();
    });

    // Sayfa açılışında oturum kontrolü
    async function oturumuKontrolEt() {
        try {
            const cevap = await fetch('/api/auth/me');
            const veri = await cevap.json();
            if (veri.kullanici && veri.kullanici.rol === 'admin') {
                await paneliAc(veri.kullanici);
            }
        } catch (hata) {
            // Giriş ekranında kal
        }
    }

    oturumuKontrolEt();
})();
