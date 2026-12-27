// İletişim sayfasındaki harita ve konum listesini veritabanından yükler

(function () {
    const haritaEl = document.getElementById('iletisimHarita');
    const listeEl = document.getElementById('konumListesi');
    const durumEl = document.getElementById('haritaDurum');
    const anaBilgiEl = document.getElementById('anaIletisimBilgi');

    if (!haritaEl || !listeEl) return;

    function htmlTemizle(metin) {
        const div = document.createElement('div');
        div.textContent = metin || '';
        return div.innerHTML;
    }

    function ozelPinOlustur(anaMi) {
        return L.divIcon({
            className: 'ky-harita-pin-kap',
            html: `<div class="ky-harita-pin ${anaMi ? 'ana' : ''}"><span></span></div>`,
            iconSize: [30, 38],
            iconAnchor: [15, 38],
            popupAnchor: [0, -34]
        });
    }

    async function konumlariYukle() {
        try {
            const cevap = await fetch('/api/konumlar');
            const konumlar = await cevap.json();

            if (!cevap.ok || !Array.isArray(konumlar) || konumlar.length === 0) {
                listeEl.innerHTML = '<div class="konum-kart"><p class="konum-yukleniyor">Henüz kayıtlı bir konum bulunmuyor.</p></div>';
                return;
            }

            // İletişim bilgileri kutusunu ana konumla güncelle
            const anaKonum = konumlar.find(k => k.anaKonum) || konumlar[0];
            if (anaBilgiEl && anaKonum) {
                const telMetin = anaKonum.telefon || '0532 570 82 62';
                const saatHtml = anaKonum.calismaSaati
                    ? `<p><strong>Çalışma Saatleri:</strong> ${htmlTemizle(anaKonum.calismaSaati)}</p>`
                    : '';
                anaBilgiEl.innerHTML = `
                    <p><strong>Adres:</strong> ${htmlTemizle(anaKonum.adres)}</p>
                    <p><strong>Telefon:</strong> ${htmlTemizle(telMetin)}</p>
                    ${saatHtml}
                `;
            }

            let harita = null;
            const markerlar = {};

            if (typeof L !== 'undefined') {
                harita = L.map(haritaEl, { scrollWheelZoom: false }).setView([anaKonum.enlem, anaKonum.boylam], 14);

                L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                    maxZoom: 19,
                    attribution: '&copy; OpenStreetMap katkıcıları'
                }).addTo(harita);

                const sinirlar = [];
                konumlar.forEach(k => {
                    const yolTarifiUrl = `https://www.google.com/maps/dir/?api=1&destination=41.0727801669339, 28.797759492613594`;
                    const popupIcerik = `
                        <div class="harita-popup">
                            <strong>${htmlTemizle(k.baslik)}</strong>
                            <p>${htmlTemizle(k.adres)}</p>
                            ${k.telefon ? `<p>Tel: ${htmlTemizle(k.telefon)}</p>` : ''}
                            <a href="${yolTarifiUrl}" target="_blank" rel="noopener">Yol Tarifi Al &rarr;</a>
                        </div>
                    `;
                    const marker = L.marker([k.enlem, k.boylam], { icon: ozelPinOlustur(Boolean(k.anaKonum)) })
                        .addTo(harita)
                        .bindPopup(popupIcerik);
                    markerlar[k.id] = marker;
                    sinirlar.push([k.enlem, k.boylam]);
                });

                if (sinirlar.length > 1) {
                    harita.fitBounds(sinirlar, { padding: [45, 45], maxZoom: 15 });
                } else if (markerlar[anaKonum.id]) {
                    markerlar[anaKonum.id].openPopup();
                }

                durumEl.textContent = `${konumlar.length} konum gösteriliyor. Kartlara tıklayarak haritada odaklanabilirsiniz.`;
            } else {
                durumEl.textContent = 'Harita kütüphanesi yüklenemedi. Aşağıdaki "Yol Tarifi Al" bağlantılarından konuma ulaşabilirsiniz.';
            }

            // Sağdaki konum kartlarını oluştur
            listeEl.innerHTML = konumlar.map(k => {
                const yolTarifiUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(k.enlem + ',' + k.boylam)}`;
                const telTemiz = (k.telefon || '').replace(/\s+/g, '');
                return `
                    <div class="konum-kart ${k.anaKonum ? 'ana-konum-kart' : ''}" data-konum-id="${k.id}">
                        <div class="konum-kart-ust">
                            <h3>${htmlTemizle(k.baslik)}</h3>
                            ${k.anaKonum ? '<span class="konum-rozet">Ana Konum</span>' : ''}
                        </div>
                        <p class="konum-adres">${htmlTemizle(k.adres)}</p>
                        ${k.aciklama ? `<p class="konum-aciklama">${htmlTemizle(k.aciklama)}</p>` : ''}
                        <div class="konum-detay">
                            ${k.telefon ? `<span><strong>Tel:</strong> <a href="tel:${htmlTemizle(telTemiz)}">${htmlTemizle(k.telefon)}</a></span>` : ''}
                            ${k.calismaSaati ? `<span><strong>Saat:</strong> ${htmlTemizle(k.calismaSaati)}</span>` : ''}
                        </div>
                        <div class="konum-kart-butonlar">
                            <button type="button" class="btn-kucuk-turuncu harita-odak-btn" data-id="${k.id}" data-lat="${k.enlem}" data-lng="${k.boylam}">Haritada Göster</button>
                            <a href="${yolTarifiUrl}" target="_blank" rel="noopener" class="btn-kucuk-cerceve">Yol Tarifi Al</a>
                        </div>
                    </div>
                `;
            }).join('');

            listeEl.querySelectorAll('.harita-odak-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = Number(btn.dataset.id);
                    const lat = Number(btn.dataset.lat);
                    const lng = Number(btn.dataset.lng);

                    listeEl.querySelectorAll('.konum-kart').forEach(kart => kart.classList.remove('secili'));
                    const kart = btn.closest('.konum-kart');
                    if (kart) kart.classList.add('secili');

                    if (harita && markerlar[id]) {
                        harita.flyTo([lat, lng], 16, { duration: 0.7 });
                        markerlar[id].openPopup();
                    }
                });
            });
        } catch (hata) {
            listeEl.innerHTML = '<div class="konum-kart"><p class="konum-yukleniyor">Konumlar şu anda yüklenemedi.</p></div>';
        }
    }

    konumlariYukle();
})();
