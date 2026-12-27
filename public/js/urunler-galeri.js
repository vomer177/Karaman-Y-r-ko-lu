// Ürünler sayfasındaki galeri kartlarını veritabanından yükler ve tıklanınca çoklu fotoğraf penceresini açar

(function () {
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

    let kartlar = [];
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

    async function galeriyiYukle() {
        try {
            const cevap = await fetch('/api/galeri');
            if (!cevap.ok) return;
            const veri = await cevap.json();
            if (!Array.isArray(veri) || veri.length === 0) return;

            kartlar = veri.filter(k => Array.isArray(k.resimler) && k.resimler.length > 0);
            if (kartlar.length === 0) return;

            galeriKap.innerHTML = kartlar.map(k => {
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
                            <p>${htmlTemizle(k.baslik)}</p>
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

            // Sayfa bir #hash ile açıldıysa ilgili karta kaydır
            if (window.location.hash) {
                const hedef = document.querySelector(window.location.hash);
                if (hedef) hedef.scrollIntoView({ behavior: 'smooth' });
            }
        } catch (hata) {
            // Sunucu yokken mevcut statik kartlar görünmeye devam eder
        }
    }

    galeriyiYukle();
})();
