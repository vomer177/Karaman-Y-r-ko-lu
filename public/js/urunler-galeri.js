// Ürünler sayfasındaki kategorileri ve galeri kartlarını veritabanından yükler,
// kategori filtreleme ve tıklanınca çoklu fotoğraf penceresi (lightbox) sağlar

(function () {
    const kategoriGrid = document.getElementById('urunKategoriGrid');
    const filtreKap = document.getElementById('galeriFiltreler');
    const galeriKap = document.getElementById('galeriKutulari');
    const modal = document.getElementById('galeriModal');
    const modalKapat = document.getElementById('modalKapat');
    const modalBaslik = document.getElementById('modalBaslik');
    const modalKategori = document.getElementById('modalKategori');
    const modalAciklama = document.getElementById('modalAciklama');
    const modalResim = document.getElementById('modalResim');
    const modalSayac = document.getElementById('modalSayac');
    const modalOnceki = document.getElementById('modalOnceki');
    const modalSonraki = document.getElementById('modalSonraki');
    const modalKucukler = document.getElementById('modalKucukResimler');
    const modalTeklifLink = document.getElementById('modalTeklifLink');

    if (!galeriKap || !modal) return;

    let kategoriler = [];
    let kartlar = [];
    let aktifKategori = 'Tümü';
    let aktifKart = null;
    let aktifIndeks = 0;

    function htmlTemizle(metin) {
        const div = document.createElement('div');
        div.textContent = metin || '';
        return div.innerHTML;
    }

    function aktifResmiGoster() {
        if (!aktifKart || !aktifKart.resimler || aktifKart.resimler.length === 0) return;

        const toplam = aktifKart.resimler.length;
        if (aktifIndeks < 0) aktifIndeks = toplam - 1;
        if (aktifIndeks >= toplam) aktifIndeks = 0;

        const resim = aktifKart.resimler[aktifIndeks];
        modalResim.src = resim.resimYolu;
        modalResim.alt = `${aktifKart.baslik} - Fotoğraf ${aktifIndeks + 1}`;
        modalSayac.textContent = `${aktifIndeks + 1} / ${toplam}`;

        const cokluMu = toplam > 1;
        modalOnceki.classList.toggle('gizli', !cokluMu);
        modalSonraki.classList.toggle('gizli', !cokluMu);
        modalKucukler.classList.toggle('gizli', !cokluMu);

        modalKucukler.querySelectorAll('.modal-kucuk-btn').forEach((btn, i) => {
            btn.classList.toggle('aktif', i === aktifIndeks);
        });
    }

    function modaliAc(kart, baslangicIndeks = 0) {
        if (!kart || !kart.resimler || kart.resimler.length === 0) return;

        aktifKart = kart;
        aktifIndeks = baslangicIndeks;

        modalBaslik.textContent = kart.baslik;
        if (kart.kategori) {
            modalKategori.textContent = kart.kategori;
            modalKategori.classList.remove('gizli');
            modalTeklifLink.href = `iletisim.html?hizmet=${encodeURIComponent(kart.kategori)}#teklif`;
        } else {
            modalKategori.classList.add('gizli');
            modalTeklifLink.href = 'iletisim.html#teklif';
        }

        if (kart.aciklama) {
            modalAciklama.textContent = kart.aciklama;
            modalAciklama.classList.remove('gizli');
        } else {
            modalAciklama.classList.add('gizli');
        }

        modalKucukler.innerHTML = kart.resimler.map((r, i) => `
            <button type="button" class="modal-kucuk-btn ${i === aktifIndeks ? 'aktif' : ''}" data-indeks="${i}" aria-label="Fotoğraf ${i + 1}">
                <img src="${htmlTemizle(r.resimYolu)}" alt="${htmlTemizle(kart.baslik)} ${i + 1}">
            </button>
        `).join('');

        modalKucukler.querySelectorAll('.modal-kucuk-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                aktifIndeks = Number(btn.dataset.indeks);
                aktifResmiGoster();
            });
        });

        aktifResmiGoster();
        modal.classList.remove('gizli');
        document.body.style.overflow = 'hidden';
    }

    function modaliKapat() {
        modal.classList.add('gizli');
        document.body.style.overflow = '';
        aktifKart = null;
    }

    modalKapat.addEventListener('click', modaliKapat);
    modal.addEventListener('click', function (e) {
        if (e.target === modal) modaliKapat();
    });

    modalOnceki.addEventListener('click', function () {
        aktifIndeks -= 1;
        aktifResmiGoster();
    });

    modalSonraki.addEventListener('click', function () {
        aktifIndeks += 1;
        aktifResmiGoster();
    });

    document.addEventListener('keydown', function (e) {
        if (modal.classList.contains('gizli')) return;
        if (e.key === 'Escape') modaliKapat();
        if (e.key === 'ArrowLeft') { aktifIndeks -= 1; aktifResmiGoster(); }
        if (e.key === 'ArrowRight') { aktifIndeks += 1; aktifResmiGoster(); }
    });

    function galeriyiCiz() {
        const gosterilecek = aktifKategori === 'Tümü'
            ? kartlar
            : kartlar.filter(k => (k.kategori || '').toLowerCase() === aktifKategori.toLowerCase());

        if (filtreKap) {
            filtreKap.querySelectorAll('.filtre-btn').forEach(btn => {
                btn.classList.toggle('aktif', btn.dataset.kategori === aktifKategori);
            });
        }

        if (gosterilecek.length === 0) {
            galeriKap.innerHTML = `
                <div class="galeri-bos-kutu">
                    <p><strong>${htmlTemizle(aktifKategori)}</strong> kategorisinde henüz fotoğraf eklenmemiş.</p>
                    <div class="hero-butonlar" style="margin-top: 14px;">
                        <button type="button" class="btn-kucuk-turuncu" id="tumunuGosterBtn">Tüm Çalışmaları Göster</button>
                        <a href="iletisim.html?hizmet=${encodeURIComponent(aktifKategori)}#teklif" class="btn-kucuk-cerceve">Bu Kategori İçin Teklif Al</a>
                    </div>
                </div>
            `;
            const tumBtn = document.getElementById('tumunuGosterBtn');
            if (tumBtn) {
                tumBtn.addEventListener('click', () => {
                    aktifKategori = 'Tümü';
                    galeriyiCiz();
                });
            }
            return;
        }

        galeriKap.innerHTML = gosterilecek.map(k => {
            const kapak = k.resimler[0].resimYolu;
            const sayi = k.resimler.length;
            const rozet = sayi > 1
                ? `<span class="foto-coklu-rozet">${sayi} Fotoğraf</span>`
                : '';
            const altIpucu = sayi > 1
                ? `<span class="foto-alt-ipucu">Tüm fotoğrafları görmek için tıkla (${sayi})</span>`
                : `<span class="foto-alt-ipucu">Büyütmek için tıkla</span>`;

            return `
                <div class="foto-kutu foto-tiklanabilir" ${k.kod ? `id="${htmlTemizle(k.kod)}"` : ''} data-kart-id="${k.id}" role="button" tabindex="0">
                    <div class="resim-cerceve">
                        <img src="${htmlTemizle(kapak)}" alt="${htmlTemizle(k.baslik)}">
                        ${rozet}
                    </div>
                    <div class="foto-alt-alan">
                        ${k.kategori ? `<span class="foto-kategori-etiket">${htmlTemizle(k.kategori)}</span>` : ''}
                        <p>${htmlTemizle(k.baslik)}</p>
                        ${k.aciklama ? `<span class="foto-tanim">${htmlTemizle(k.aciklama)}</span>` : ''}
                        ${altIpucu}
                    </div>
                </div>
            `;
        }).join('');

        galeriKap.querySelectorAll('.foto-tiklanabilir').forEach(kutu => {
            const ac = () => {
                const kart = kartlar.find(x => x.id === Number(kutu.dataset.kartId));
                if (kart) modaliAc(kart, 0);
            };
            kutu.addEventListener('click', ac);
            kutu.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    ac();
                }
            });
        });
    }

    function kategoriVeFiltreleriCiz() {
        if (kategoriGrid && kategoriler.length > 0) {
            kategoriGrid.innerHTML = kategoriler.map((k, idx) => {
                const no = String(idx + 1).padStart(2, '0');
                return `
                    <a href="#galeri" class="urun-kart kategori-kart-link" data-kategori="${htmlTemizle(k.ad)}">
                        <span class="urun-no">${no}</span>
                        <h3>${htmlTemizle(k.ad)}</h3>
                        <p>${htmlTemizle(k.aciklama || 'Özel ölçü demir ve çelik doğrama uygulamaları.')}</p>
                    </a>
                `;
            }).join('');

            kategoriGrid.querySelectorAll('.kategori-kart-link').forEach(link => {
                link.addEventListener('click', () => {
                    aktifKategori = link.dataset.kategori;
                    galeriyiCiz();
                });
            });
        }

        if (filtreKap && kategoriler.length > 0) {
            const butonlar = ['Tümü', ...kategoriler.map(k => k.ad)];
            filtreKap.innerHTML = butonlar.map(ad => `
                <button type="button" class="filtre-btn ${ad === aktifKategori ? 'aktif' : ''}" data-kategori="${htmlTemizle(ad)}">${htmlTemizle(ad)}</button>
            `).join('');

            filtreKap.querySelectorAll('.filtre-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    aktifKategori = btn.dataset.kategori;
                    galeriyiCiz();
                });
            });
        }
    }

    async function verileriYukle() {
        try {
            const [katCevap, galeriCevap] = await Promise.all([
                fetch('/api/kategoriler'),
                fetch('/api/galeri')
            ]);

            if (katCevap.ok) {
                const katVeri = await katCevap.json();
                if (Array.isArray(katVeri)) kategoriler = katVeri;
            }

            if (galeriCevap.ok) {
                const galeriVeri = await galeriCevap.json();
                if (Array.isArray(galeriVeri)) {
                    kartlar = galeriVeri.filter(k => Array.isArray(k.resimler) && k.resimler.length > 0);
                }
            }

            kategoriVeFiltreleriCiz();
            if (kartlar.length > 0) {
                galeriyiCiz();
            }

            if (window.location.hash) {
                const hedef = document.querySelector(window.location.hash);
                if (hedef) hedef.scrollIntoView({ behavior: 'smooth' });
            }
        } catch (hata) {
            // Sunucu yokken mevcut statik kartlar görünmeye devam eder
        }
    }

    verileriYukle();
})();
