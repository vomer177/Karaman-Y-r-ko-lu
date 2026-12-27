// Karaman Yörükoğlu - Node.js sunucusu
const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('path');
const { db, sifreHashle, sifreDogrula } = require('./database/db');

const app = express();
const PORT = process.env.PORT || 3000;
const CEREZ_ADI = 'ky_oturum';
// İleride kalıcı disk (DATA_DIR) bağlandığında yüklenen fotoğraflar da orada saklanır
const YUKLEME_KLASORU = process.env.DATA_DIR
    ? path.join(path.resolve(process.env.DATA_DIR), 'yuklenen')
    : path.join(__dirname, 'public', 'galeri', 'yuklenen');

fs.mkdirSync(YUKLEME_KLASORU, { recursive: true });

app.set('trust proxy', 1);
app.use(express.json({ limit: '50mb' }));
app.use('/galeri/yuklenen', express.static(YUKLEME_KLASORU));
app.use(express.static(path.join(__dirname, 'public')));

// İstek içindeki çerezleri oku
function cerezOku(req) {
    const header = req.headers.cookie || '';
    const cerezler = {};
    header.split(';').forEach(parca => {
        const esittir = parca.indexOf('=');
        if (esittir > -1) {
            const anahtar = parca.slice(0, esittir).trim();
            const deger = decodeURIComponent(parca.slice(esittir + 1).trim());
            cerezler[anahtar] = deger;
        }
    });
    return cerezler;
}

// Aktif oturumdaki kullanıcıyı getir
function oturumKullanicisi(req) {
    const token = cerezOku(req)[CEREZ_ADI];
    if (!token) return null;

    const kayit = db.prepare(`
        SELECT k.id, k.ad_soyad AS adSoyad, k.kullanici, k.email, k.rol, k.tarih
        FROM oturumlar o
        JOIN kullanicilar k ON k.id = o.kullanici_id
        WHERE o.token = ?
    `).get(token);

    return kayit || null;
}

function girisKontrol(req, res, next) {
    const kullanici = oturumKullanicisi(req);
    if (!kullanici) {
        return res.status(401).json({ hata: 'Bu işlem için giriş yapmalısınız.' });
    }
    req.kullanici = kullanici;
    next();
}

function oturumBaslat(res, kullaniciId) {
    const token = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO oturumlar (token, kullanici_id) VALUES (?, ?)').run(token, kullaniciId);
    res.setHeader(
        'Set-Cookie',
        `${CEREZ_ADI}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`
    );
}

function adminKontrol(req, res, next) {
    const kullanici = oturumKullanicisi(req);
    if (!kullanici) {
        return res.status(401).json({ hata: 'Devam etmek için yönetici girişi yapmalısınız.' });
    }
    if (kullanici.rol !== 'admin') {
        return res.status(403).json({ hata: 'Bu işlem için yönetici yetkisi gereklidir.' });
    }
    req.kullanici = kullanici;
    next();
}

// Base64 Data URL biçimindeki resmi diske kaydet
const IZINLI_TIPLER = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif'
};

function resimDiskeKaydet(veriUrl) {
    if (typeof veriUrl !== 'string') {
        throw new Error('Geçersiz resim verisi.');
    }
    const eslesme = veriUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
    if (!eslesme) {
        throw new Error('Desteklenmeyen resim formatı. Lütfen JPG, PNG, WEBP veya GIF seçiniz.');
    }
    const mime = eslesme[1].toLowerCase();
    const uzanti = IZINLI_TIPLER[mime];
    if (!uzanti) {
        throw new Error('Sadece JPG, PNG, WEBP veya GIF resimleri yüklenebilir.');
    }

    const tampon = Buffer.from(eslesme[2], 'base64');
    if (tampon.length === 0 || tampon.length > 10 * 1024 * 1024) {
        throw new Error('Her bir resim en fazla 10 MB olabilir.');
    }

    const dosyaAdi = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${uzanti}`;
    const tamYol = path.join(YUKLEME_KLASORU, dosyaAdi);
    fs.writeFileSync(tamYol, tampon);
    return `galeri/yuklenen/${dosyaAdi}`;
}

function yuklenenDosyayiSil(resimYolu) {
    if (typeof resimYolu !== 'string' || !resimYolu.startsWith('galeri/yuklenen/')) return;
    const dosyaAdi = path.basename(resimYolu);
    const tamYol = path.join(YUKLEME_KLASORU, dosyaAdi);
    try {
        if (fs.existsSync(tamYol)) fs.unlinkSync(tamYol);
    } catch (hata) {
        console.error('Dosya silme uyarısı:', hata.message);
    }
}

function galeriKartlariniGetir() {
    const kartlar = db.prepare(`
        SELECT id, kod, baslik, kategori, aciklama, sira
        FROM galeri_kartlari
        ORDER BY sira ASC, id ASC
    `).all();

    const resimler = db.prepare(`
        SELECT id, kart_id AS kartId, resim_yolu AS resimYolu, sira
        FROM galeri_resimler
        ORDER BY sira ASC, id ASC
    `).all();

    const harita = new Map();
    for (const r of resimler) {
        if (!harita.has(r.kartId)) harita.set(r.kartId, []);
        harita.get(r.kartId).push({ id: r.id, resimYolu: r.resimYolu });
    }

    return kartlar.map(k => ({
        ...k,
        resimler: harita.get(k.id) || []
    }));
}

// Kısa yol: /admin -> /admin.html
app.get('/admin', (req, res) => {
    res.redirect('/admin.html');
});

// ==================== TEKLİF FORMU ====================

app.post('/api/teklif', (req, res) => {
    const { adSoyad, telefon, email, hizmet, mesaj } = req.body || {};

    if (!adSoyad || adSoyad.trim().length < 3) {
        return res.status(400).json({ hata: 'Ad soyad en az 3 karakter olmalıdır.' });
    }
    if (!/^05\d{9}$/.test(telefon || '')) {
        return res.status(400).json({ hata: 'Telefon numarası geçersiz.' });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ hata: 'E-posta adresi geçersiz.' });
    }
    if (!hizmet) {
        return res.status(400).json({ hata: 'Hizmet seçilmelidir.' });
    }
    if (!mesaj || mesaj.trim().length < 10) {
        return res.status(400).json({ hata: 'Mesaj en az 10 karakter olmalıdır.' });
    }

    const sql = 'INSERT INTO teklifler (ad_soyad, telefon, email, hizmet, mesaj) VALUES (?, ?, ?, ?, ?)';
    try {
        const kayit = db.prepare(sql).run(adSoyad.trim(), telefon, email || null, hizmet, mesaj.trim());
        res.json({ mesaj: 'Teklif talebiniz alındı. En kısa sürede size dönüş yapacağız.', id: Number(kayit.lastInsertRowid) });
    } catch (hata) {
        console.error('Kayıt hatası:', hata.message);
        res.status(500).json({ hata: 'Teklif kaydedilemedi, lütfen tekrar deneyiniz.' });
    }
});

// ==================== HERKESE AÇIK KONUMLAR & GALERİ ====================

app.get('/api/konumlar', (req, res) => {
    try {
        const konumlar = db.prepare(`
            SELECT id, baslik, adres, enlem, boylam, telefon, calisma_saati AS calismaSaati, aciklama, ana_konum AS anaKonum
            FROM konumlar
            ORDER BY ana_konum DESC, id ASC
        `).all();
        res.json(konumlar);
    } catch (hata) {
        console.error('Konum listeleme hatası:', hata.message);
        res.status(500).json({ hata: 'Konumlar yüklenemedi.' });
    }
});

app.get('/api/galeri', (req, res) => {
    try {
        res.json(galeriKartlariniGetir());
    } catch (hata) {
        console.error('Galeri listeleme hatası:', hata.message);
        res.status(500).json({ hata: 'Galeri yüklenemedi.' });
    }
});

function slugOlustur(metin) {
    const tr = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'Ç': 'c', 'Ğ': 'g', 'Ö': 'o', 'Ş': 's', 'Ü': 'u' };
    return (metin || '')
        .replace(/[çğıİöşüÇĞÖŞÜ]/g, c => tr[c] || c)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'kategori';
}

app.get('/api/kategoriler', (req, res) => {
    try {
        const kategoriler = db.prepare(`
            SELECT id, ad, aciklama, hedef_kod AS hedefKod, sira
            FROM kategoriler
            ORDER BY sira ASC, id ASC
        `).all();
        res.json(kategoriler);
    } catch (hata) {
        console.error('Kategori listeleme hatası:', hata.message);
        res.status(500).json({ hata: 'Kategoriler yüklenemedi.' });
    }
});

function sosyalUrlDuzelt(deger, platform) {
    const temiz = (deger || '').trim();
    if (!temiz) return '';
    if (/^https?:\/\//i.test(temiz)) return temiz;
    if (temiz.startsWith('@')) {
        const kAdi = temiz.slice(1).trim();
        if (!kAdi) return '';
        return platform === 'instagram'
            ? `https://www.instagram.com/${kAdi}`
            : `https://www.facebook.com/${kAdi}`;
    }
    if (/^(www\.)?(instagram\.com|facebook\.com|fb\.com)/i.test(temiz)) {
        return `https://${temiz}`;
    }
    return platform === 'instagram'
        ? `https://www.instagram.com/${temiz}`
        : `https://www.facebook.com/${temiz}`;
}

app.get('/api/site-ayarlari', (req, res) => {
    try {
        const satirlar = db.prepare('SELECT anahtar, deger FROM site_ayarlari').all();
        const ayarlar = { instagram: '', facebook: '' };
        for (const s of satirlar) {
            ayarlar[s.anahtar] = s.deger;
        }
        res.json(ayarlar);
    } catch (hata) {
        console.error('Site ayarları okuma hatası:', hata.message);
        res.status(500).json({ hata: 'Site ayarları yüklenemedi.' });
    }
});

// ==================== GİRİŞ / KAYIT / OTURUM ====================

app.get('/api/auth/me', (req, res) => {
    res.json({ kullanici: oturumKullanicisi(req) });
});

app.post('/api/auth/kayit', (req, res) => {
    const { adSoyad, kullanici, email, sifre } = req.body || {};

    if (!adSoyad || adSoyad.trim().length < 3) {
        return res.status(400).json({ hata: 'Ad soyad en az 3 karakter olmalıdır.' });
    }
    const temizKullanici = (kullanici || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(temizKullanici)) {
        return res.status(400).json({ hata: 'Kullanıcı adı 3-40 karakter olmalı (harf, rakam, ., _, -).' });
    }
    const temizEmail = (email || '').trim().toLowerCase();
    if (temizEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(temizEmail)) {
        return res.status(400).json({ hata: 'Geçerli bir e-posta adresi giriniz.' });
    }
    if (!sifre || sifre.length < 6) {
        return res.status(400).json({ hata: 'Şifre en az 6 karakter olmalıdır.' });
    }

    try {
        const mevcut = db.prepare('SELECT id FROM kullanicilar WHERE kullanici = ?').get(temizKullanici);
        if (mevcut) {
            return res.status(409).json({ hata: 'Bu kullanıcı adı zaten kayıtlı.' });
        }
        if (temizEmail) {
            const emailVar = db.prepare('SELECT id FROM kullanicilar WHERE LOWER(email) = ?').get(temizEmail);
            if (emailVar) {
                return res.status(409).json({ hata: 'Bu e-posta adresi zaten başka bir hesapta kayıtlı.' });
            }
        }

        const kayit = db.prepare(
            "INSERT INTO kullanicilar (ad_soyad, kullanici, email, sifre_hash, rol) VALUES (?, ?, ?, ?, 'uye')"
        ).run(adSoyad.trim(), temizKullanici, temizEmail || null, sifreHashle(sifre));

        const yeniId = Number(kayit.lastInsertRowid);
        oturumBaslat(res, yeniId);
        res.status(201).json({
            mesaj: 'Kayıt başarılı! Hoş geldiniz.',
            kullanici: { id: yeniId, adSoyad: adSoyad.trim(), kullanici: temizKullanici, email: temizEmail || null, rol: 'uye' }
        });
    } catch (hata) {
        console.error('Kayıt hatası:', hata.message);
        res.status(500).json({ hata: 'Kayıt işlemi sırasında bir hata oluştu.' });
    }
});

app.post('/api/auth/giris', (req, res) => {
    const { kullanici, sifre } = req.body || {};
    const temizGirdi = (kullanici || '').trim().toLowerCase();

    if (!temizGirdi || !sifre) {
        return res.status(400).json({ hata: 'Kullanıcı adı (veya e-posta) ve şifre gereklidir.' });
    }

    try {
        const kayit = db.prepare(
            'SELECT * FROM kullanicilar WHERE LOWER(kullanici) = ? OR LOWER(email) = ? LIMIT 1'
        ).get(temizGirdi, temizGirdi);
        if (!kayit || !sifreDogrula(sifre, kayit.sifre_hash)) {
            return res.status(401).json({ hata: 'Kullanıcı adı veya şifre hatalı.' });
        }

        oturumBaslat(res, kayit.id);
        res.json({
            mesaj: 'Giriş başarılı.',
            kullanici: {
                id: kayit.id,
                adSoyad: kayit.ad_soyad,
                kullanici: kayit.kullanici,
                email: kayit.email || null,
                rol: kayit.rol
            }
        });
    } catch (hata) {
        console.error('Giriş hatası:', hata.message);
        res.status(500).json({ hata: 'Giriş yapılamadı, lütfen tekrar deneyiniz.' });
    }
});

// Giriş yapan kullanıcı (üye veya admin) kendi profil bilgilerini günceller
app.put('/api/auth/profil', girisKontrol, (req, res) => {
    const { adSoyad, kullanici, email } = req.body || {};

    if (!adSoyad || adSoyad.trim().length < 3) {
        return res.status(400).json({ hata: 'Ad soyad en az 3 karakter olmalıdır.' });
    }
    const temizKullanici = (kullanici || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(temizKullanici)) {
        return res.status(400).json({ hata: 'Kullanıcı adı 3-40 karakter olmalı (harf, rakam, ., _, -).' });
    }
    const temizEmail = (email || '').trim().toLowerCase();
    if (temizEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(temizEmail)) {
        return res.status(400).json({ hata: 'Geçerli bir e-posta adresi giriniz.' });
    }

    try {
        const baskasi = db.prepare('SELECT id FROM kullanicilar WHERE LOWER(kullanici) = ? AND id != ?')
            .get(temizKullanici, req.kullanici.id);
        if (baskasi) {
            return res.status(409).json({ hata: 'Bu kullanıcı adı başka bir kullanıcı tarafından kullanılıyor.' });
        }

        if (temizEmail) {
            const emailBaskasi = db.prepare('SELECT id FROM kullanicilar WHERE LOWER(email) = ? AND id != ?')
                .get(temizEmail, req.kullanici.id);
            if (emailBaskasi) {
                return res.status(409).json({ hata: 'Bu e-posta adresi başka bir kullanıcı tarafından kullanılıyor.' });
            }
        }

        db.prepare('UPDATE kullanicilar SET ad_soyad = ?, kullanici = ?, email = ? WHERE id = ?')
            .run(adSoyad.trim(), temizKullanici, temizEmail || null, req.kullanici.id);

        res.json({
            mesaj: 'Hesap bilgileriniz güncellendi.',
            kullanici: {
                id: req.kullanici.id,
                adSoyad: adSoyad.trim(),
                kullanici: temizKullanici,
                email: temizEmail || null,
                rol: req.kullanici.rol
            }
        });
    } catch (hata) {
        console.error('Profil güncelleme hatası:', hata.message);
        res.status(500).json({ hata: 'Profil bilgileri güncellenemedi.' });
    }
});

// Giriş yapan kullanıcı (üye veya admin) kendi şifresini günceller
app.put('/api/auth/sifre', girisKontrol, (req, res) => {
    const { mevcutSifre, yeniSifre } = req.body || {};
    if (!mevcutSifre || !yeniSifre || yeniSifre.length < 6) {
        return res.status(400).json({ hata: 'Mevcut şifrenizi ve en az 6 karakterli yeni şifrenizi giriniz.' });
    }

    try {
        const kayit = db.prepare('SELECT sifre_hash FROM kullanicilar WHERE id = ?').get(req.kullanici.id);
        if (!kayit || !sifreDogrula(mevcutSifre, kayit.sifre_hash)) {
            return res.status(401).json({ hata: 'Mevcut şifre hatalı.' });
        }

        db.prepare('UPDATE kullanicilar SET sifre_hash = ? WHERE id = ?')
            .run(sifreHashle(yeniSifre), req.kullanici.id);

        res.json({ mesaj: 'Şifreniz başarıyla güncellendi.' });
    } catch (hata) {
        console.error('Şifre güncelleme hatası:', hata.message);
        res.status(500).json({ hata: 'Şifre güncellenemedi.' });
    }
});

app.post('/api/auth/cikis', (req, res) => {
    const token = cerezOku(req)[CEREZ_ADI];
    if (token) {
        db.prepare('DELETE FROM oturumlar WHERE token = ?').run(token);
    }
    res.setHeader('Set-Cookie', `${CEREZ_ADI}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
    res.json({ mesaj: 'Çıkış yapıldı.' });
});

// ==================== ADMİN PANELİ API ====================

function konumDogrula(govde) {
    const { baslik, adres, enlem, boylam, telefon, calismaSaati, aciklama, anaKonum } = govde || {};
    if (!baslik || baslik.trim().length < 2) {
        return { hata: 'Konum başlığı en az 2 karakter olmalıdır.' };
    }
    if (!adres || adres.trim().length < 5) {
        return { hata: 'Açık adres en az 5 karakter olmalıdır.' };
    }
    const lat = Number(enlem);
    const lng = Number(boylam);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        return { hata: 'Geçerli bir enlem ve boylam seçiniz (haritadan tıklayabilirsiniz).' };
    }
    return {
        veri: {
            baslik: baslik.trim(),
            adres: adres.trim(),
            enlem: Number(lat.toFixed(6)),
            boylam: Number(lng.toFixed(6)),
            telefon: (telefon || '').trim() || null,
            calismaSaati: (calismaSaati || '').trim() || null,
            aciklama: (aciklama || '').trim() || null,
            anaKonum: anaKonum ? 1 : 0
        }
    };
}

app.get('/api/admin/ozet', adminKontrol, (req, res) => {
    const konumSayisi = db.prepare('SELECT COUNT(*) AS sayi FROM konumlar').get().sayi;
    const teklifSayisi = db.prepare('SELECT COUNT(*) AS sayi FROM teklifler').get().sayi;
    const uyeSayisi = db.prepare('SELECT COUNT(*) AS sayi FROM kullanicilar').get().sayi;
    const resimSayisi = db.prepare('SELECT COUNT(*) AS sayi FROM galeri_resimler').get().sayi;
    res.json({ konumSayisi, teklifSayisi, uyeSayisi, resimSayisi });
});

// --- KONUM YÖNETİMİ ---

app.post('/api/admin/konumlar', adminKontrol, (req, res) => {
    const kontrol = konumDogrula(req.body);
    if (kontrol.hata) return res.status(400).json({ hata: kontrol.hata });

    const { baslik, adres, enlem, boylam, telefon, calismaSaati, aciklama } = kontrol.veri;
    let { anaKonum } = kontrol.veri;

    try {
        const mevcutSayi = db.prepare('SELECT COUNT(*) AS sayi FROM konumlar').get().sayi;
        if (mevcutSayi === 0) anaKonum = 1;
        if (anaKonum === 1) {
            db.prepare('UPDATE konumlar SET ana_konum = 0').run();
        }

        const kayit = db.prepare(`
            INSERT INTO konumlar (baslik, adres, enlem, boylam, telefon, calisma_saati, aciklama, ana_konum)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(baslik, adres, enlem, boylam, telefon, calismaSaati, aciklama, anaKonum);

        res.status(201).json({
            mesaj: 'Konum başarıyla eklendi.',
            id: Number(kayit.lastInsertRowid)
        });
    } catch (hata) {
        console.error('Konum ekleme hatası:', hata.message);
        res.status(500).json({ hata: 'Konum kaydedilemedi.' });
    }
});

app.put('/api/admin/konumlar/:id', adminKontrol, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ hata: 'Geçersiz konum ID.' });
    }

    const mevcut = db.prepare('SELECT id FROM konumlar WHERE id = ?').get(id);
    if (!mevcut) {
        return res.status(404).json({ hata: 'Konum bulunamadı.' });
    }

    const kontrol = konumDogrula(req.body);
    if (kontrol.hata) return res.status(400).json({ hata: kontrol.hata });

    const { baslik, adres, enlem, boylam, telefon, calismaSaati, aciklama, anaKonum } = kontrol.veri;

    try {
        if (anaKonum === 1) {
            db.prepare('UPDATE konumlar SET ana_konum = 0').run();
        }

        db.prepare(`
            UPDATE konumlar
            SET baslik = ?, adres = ?, enlem = ?, boylam = ?, telefon = ?, calisma_saati = ?, aciklama = ?, ana_konum = ?
            WHERE id = ?
        `).run(baslik, adres, enlem, boylam, telefon, calismaSaati, aciklama, anaKonum, id);

        res.json({ mesaj: 'Konum güncellendi.' });
    } catch (hata) {
        console.error('Konum güncelleme hatası:', hata.message);
        res.status(500).json({ hata: 'Konum güncellenemedi.' });
    }
});

app.delete('/api/admin/konumlar/:id', adminKontrol, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ hata: 'Geçersiz konum ID.' });
    }

    try {
        const silinen = db.prepare('SELECT ana_konum FROM konumlar WHERE id = ?').get(id);
        if (!silinen) {
            return res.status(404).json({ hata: 'Konum bulunamadı.' });
        }

        db.prepare('DELETE FROM konumlar WHERE id = ?').run(id);

        if (silinen.ana_konum === 1) {
            const ilkKalan = db.prepare('SELECT id FROM konumlar ORDER BY id ASC LIMIT 1').get();
            if (ilkKalan) {
                db.prepare('UPDATE konumlar SET ana_konum = 1 WHERE id = ?').run(ilkKalan.id);
            }
        }

        res.json({ mesaj: 'Konum silindi.' });
    } catch (hata) {
        console.error('Konum silme hatası:', hata.message);
        res.status(500).json({ hata: 'Konum silinemedi.' });
    }
});

// --- ÜRÜN KATEGORİ YÖNETİMİ ---

app.post('/api/admin/kategoriler', adminKontrol, (req, res) => {
    const { ad, aciklama } = req.body || {};
    const temizAd = (ad || '').trim();
    if (temizAd.length < 2) {
        return res.status(400).json({ hata: 'Kategori adı en az 2 karakter olmalıdır.' });
    }

    try {
        const mevcut = db.prepare('SELECT id FROM kategoriler WHERE LOWER(ad) = LOWER(?)').get(temizAd);
        if (mevcut) {
            return res.status(409).json({ hata: 'Bu isimde bir kategori zaten mevcut.' });
        }

        const maxSira = db.prepare('SELECT COALESCE(MAX(sira), 0) AS sira FROM kategoriler').get().sira;
        const hedefKod = slugOlustur(temizAd);
        const kayit = db.prepare(
            'INSERT INTO kategoriler (ad, aciklama, hedef_kod, sira) VALUES (?, ?, ?, ?)'
        ).run(temizAd, (aciklama || '').trim() || null, hedefKod, maxSira + 1);

        res.status(201).json({
            mesaj: 'Yeni kategori başarıyla eklendi.',
            id: Number(kayit.lastInsertRowid)
        });
    } catch (hata) {
        console.error('Kategori ekleme hatası:', hata.message);
        res.status(500).json({ hata: 'Kategori eklenemedi.' });
    }
});

app.put('/api/admin/kategoriler/:id', adminKontrol, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ hata: 'Geçersiz kategori ID.' });
    }

    const mevcut = db.prepare('SELECT * FROM kategoriler WHERE id = ?').get(id);
    if (!mevcut) {
        return res.status(404).json({ hata: 'Kategori bulunamadı.' });
    }

    const { ad, aciklama } = req.body || {};
    const temizAd = (ad || '').trim();
    if (temizAd.length < 2) {
        return res.status(400).json({ hata: 'Kategori adı en az 2 karakter olmalıdır.' });
    }

    try {
        const cakisan = db.prepare('SELECT id FROM kategoriler WHERE LOWER(ad) = LOWER(?) AND id != ?').get(temizAd, id);
        if (cakisan) {
            return res.status(409).json({ hata: 'Bu isimde başka bir kategori zaten mevcut.' });
        }

        db.prepare('UPDATE kategoriler SET ad = ?, aciklama = ? WHERE id = ?')
            .run(temizAd, (aciklama || '').trim() || null, id);

        // Eski kategori adını taşıyan galeri kartlarını da yeni ada güncelle
        if (mevcut.ad !== temizAd) {
            db.prepare('UPDATE galeri_kartlari SET kategori = ? WHERE kategori = ?')
                .run(temizAd, mevcut.ad);
        }

        res.json({ mesaj: 'Kategori güncellendi.' });
    } catch (hata) {
        console.error('Kategori güncelleme hatası:', hata.message);
        res.status(500).json({ hata: 'Kategori güncellenemedi.' });
    }
});

app.delete('/api/admin/kategoriler/:id', adminKontrol, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ hata: 'Geçersiz kategori ID.' });
    }

    try {
        const sonuc = db.prepare('DELETE FROM kategoriler WHERE id = ?').run(id);
        if (sonuc.changes === 0) {
            return res.status(404).json({ hata: 'Kategori bulunamadı.' });
        }
        res.json({ mesaj: 'Kategori silindi.' });
    } catch (hata) {
        console.error('Kategori silme hatası:', hata.message);
        res.status(500).json({ hata: 'Kategori silinemedi.' });
    }
});

// --- ÜRÜN & GALERİ RESİM YÖNETİMİ ---

app.post('/api/admin/galeri', adminKontrol, (req, res) => {
    const { baslik, kategori, aciklama, resimler } = req.body || {};

    if (!baslik || baslik.trim().length < 2) {
        return res.status(400).json({ hata: 'Ürün / çalışma başlığı en az 2 karakter olmalıdır.' });
    }
    if (!Array.isArray(resimler) || resimler.length === 0) {
        return res.status(400).json({ hata: 'Yeni kart için en az 1 resim seçmelisiniz.' });
    }
    if (resimler.length > 20) {
        return res.status(400).json({ hata: 'Tek seferde en fazla 20 resim yüklenebilir.' });
    }

    const kaydedilenYollar = [];
    try {
        for (const r of resimler) {
            kaydedilenYollar.push(resimDiskeKaydet(r.veriUrl));
        }

        const maxSira = db.prepare('SELECT COALESCE(MAX(sira), 0) AS sira FROM galeri_kartlari').get().sira;
        const kartSonuc = db.prepare(
            'INSERT INTO galeri_kartlari (baslik, kategori, aciklama, sira) VALUES (?, ?, ?, ?)'
        ).run(baslik.trim(), (kategori || '').trim() || null, (aciklama || '').trim() || null, maxSira + 1);

        const kartId = Number(kartSonuc.lastInsertRowid);
        const resimEkle = db.prepare('INSERT INTO galeri_resimler (kart_id, resim_yolu, sira) VALUES (?, ?, ?)');
        kaydedilenYollar.forEach((yol, i) => {
            resimEkle.run(kartId, yol, i + 1);
        });

        res.status(201).json({
            mesaj: `Yeni kart ve ${kaydedilenYollar.length} resim başarıyla eklendi.`,
            id: kartId
        });
    } catch (hata) {
        kaydedilenYollar.forEach(yuklenenDosyayiSil);
        res.status(400).json({ hata: hata.message || 'Kart kaydedilemedi.' });
    }
});

app.put('/api/admin/galeri/:id', adminKontrol, (req, res) => {
    const kartId = Number(req.params.id);
    if (!Number.isInteger(kartId) || kartId <= 0) {
        return res.status(400).json({ hata: 'Geçersiz kart ID.' });
    }

    const mevcut = db.prepare('SELECT id FROM galeri_kartlari WHERE id = ?').get(kartId);
    if (!mevcut) {
        return res.status(404).json({ hata: 'Ürün kartı bulunamadı.' });
    }

    const { baslik, kategori, aciklama, resimler } = req.body || {};
    if (!baslik || baslik.trim().length < 2) {
        return res.status(400).json({ hata: 'Ürün / çalışma başlığı en az 2 karakter olmalıdır.' });
    }

    const ekResimler = Array.isArray(resimler) ? resimler : [];
    if (ekResimler.length > 20) {
        return res.status(400).json({ hata: 'Tek seferde en fazla 20 resim yüklenebilir.' });
    }

    const kaydedilenYollar = [];
    try {
        for (const r of ekResimler) {
            kaydedilenYollar.push(resimDiskeKaydet(r.veriUrl));
        }

        db.prepare('UPDATE galeri_kartlari SET baslik = ?, kategori = ?, aciklama = ? WHERE id = ?')
            .run(baslik.trim(), (kategori || '').trim() || null, (aciklama || '').trim() || null, kartId);

        if (kaydedilenYollar.length > 0) {
            const maxSira = db.prepare('SELECT COALESCE(MAX(sira), 0) AS sira FROM galeri_resimler WHERE kart_id = ?').get(kartId).sira;
            const resimEkle = db.prepare('INSERT INTO galeri_resimler (kart_id, resim_yolu, sira) VALUES (?, ?, ?)');
            kaydedilenYollar.forEach((yol, i) => {
                resimEkle.run(kartId, yol, maxSira + i + 1);
            });
        }

        const mesaj = kaydedilenYollar.length > 0
            ? `Ürün kartı güncellendi ve ${kaydedilenYollar.length} yeni fotoğraf eklendi.`
            : 'Ürün kartı bilgileri güncellendi.';
        res.json({ mesaj });
    } catch (hata) {
        kaydedilenYollar.forEach(yuklenenDosyayiSil);
        res.status(400).json({ hata: hata.message || 'Ürün kartı güncellenemedi.' });
    }
});

app.post('/api/admin/galeri/:id/resimler', adminKontrol, (req, res) => {
    const kartId = Number(req.params.id);
    if (!Number.isInteger(kartId) || kartId <= 0) {
        return res.status(400).json({ hata: 'Geçersiz kart ID.' });
    }

    const kart = db.prepare('SELECT id FROM galeri_kartlari WHERE id = ?').get(kartId);
    if (!kart) {
        return res.status(404).json({ hata: 'Ürün kartı bulunamadı.' });
    }

    const { resimler } = req.body || {};
    if (!Array.isArray(resimler) || resimler.length === 0) {
        return res.status(400).json({ hata: 'Yüklenecek en az 1 resim seçiniz.' });
    }
    if (resimler.length > 20) {
        return res.status(400).json({ hata: 'Tek seferde en fazla 20 resim yüklenebilir.' });
    }

    const kaydedilenYollar = [];
    try {
        for (const r of resimler) {
            kaydedilenYollar.push(resimDiskeKaydet(r.veriUrl));
        }

        const maxSira = db.prepare('SELECT COALESCE(MAX(sira), 0) AS sira FROM galeri_resimler WHERE kart_id = ?').get(kartId).sira;
        const resimEkle = db.prepare('INSERT INTO galeri_resimler (kart_id, resim_yolu, sira) VALUES (?, ?, ?)');
        const eklenenler = kaydedilenYollar.map((yol, i) => {
            const kayit = resimEkle.run(kartId, yol, maxSira + i + 1);
            return { id: Number(kayit.lastInsertRowid), resimYolu: yol };
        });

        res.status(201).json({
            mesaj: `${eklenenler.length} resim başarıyla eklendi.`,
            resimler: eklenenler
        });
    } catch (hata) {
        kaydedilenYollar.forEach(yuklenenDosyayiSil);
        res.status(400).json({ hata: hata.message || 'Resimler yüklenemedi.' });
    }
});

app.delete('/api/admin/galeri/resimler/:resimId', adminKontrol, (req, res) => {
    const resimId = Number(req.params.resimId);
    if (!Number.isInteger(resimId) || resimId <= 0) {
        return res.status(400).json({ hata: 'Geçersiz resim ID.' });
    }

    try {
        const kayit = db.prepare('SELECT id, resim_yolu AS resimYolu FROM galeri_resimler WHERE id = ?').get(resimId);
        if (!kayit) {
            return res.status(404).json({ hata: 'Resim bulunamadı.' });
        }

        db.prepare('DELETE FROM galeri_resimler WHERE id = ?').run(resimId);
        yuklenenDosyayiSil(kayit.resimYolu);
        res.json({ mesaj: 'Resim silindi.' });
    } catch (hata) {
        console.error('Resim silme hatası:', hata.message);
        res.status(500).json({ hata: 'Resim silinemedi.' });
    }
});

app.delete('/api/admin/galeri/:id', adminKontrol, (req, res) => {
    const kartId = Number(req.params.id);
    if (!Number.isInteger(kartId) || kartId <= 0) {
        return res.status(400).json({ hata: 'Geçersiz kart ID.' });
    }

    try {
        const kart = db.prepare('SELECT id FROM galeri_kartlari WHERE id = ?').get(kartId);
        if (!kart) {
            return res.status(404).json({ hata: 'Kart bulunamadı.' });
        }

        const resimler = db.prepare('SELECT resim_yolu AS resimYolu FROM galeri_resimler WHERE kart_id = ?').all(kartId);
        db.prepare('DELETE FROM galeri_kartlari WHERE id = ?').run(kartId);
        resimler.forEach(r => yuklenenDosyayiSil(r.resimYolu));

        res.json({ mesaj: 'Ürün kartı ve resimleri silindi.' });
    } catch (hata) {
        console.error('Kart silme hatası:', hata.message);
        res.status(500).json({ hata: 'Kart silinemedi.' });
    }
});

// --- KAYITLI KULLANICILAR YÖNETİMİ (ADMİN) ---

app.get('/api/admin/kullanicilar', adminKontrol, (req, res) => {
    try {
        const kullanicilar = db.prepare(`
            SELECT id, ad_soyad AS adSoyad, kullanici, email, rol, tarih
            FROM kullanicilar
            ORDER BY CASE WHEN rol = 'admin' THEN 0 ELSE 1 END, id DESC
        `).all();
        res.json(kullanicilar);
    } catch (hata) {
        console.error('Kullanıcı listeleme hatası:', hata.message);
        res.status(500).json({ hata: 'Kullanıcılar yüklenemedi.' });
    }
});

app.put('/api/admin/kullanicilar/:id', adminKontrol, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ hata: 'Geçersiz kullanıcı ID.' });
    }

    const mevcut = db.prepare('SELECT * FROM kullanicilar WHERE id = ?').get(id);
    if (!mevcut) {
        return res.status(404).json({ hata: 'Kullanıcı bulunamadı.' });
    }

    const { adSoyad, kullanici, email, rol, yeniSifre } = req.body || {};
    if (!adSoyad || adSoyad.trim().length < 3) {
        return res.status(400).json({ hata: 'Ad soyad en az 3 karakter olmalıdır.' });
    }
    const temizKullanici = (kullanici || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(temizKullanici)) {
        return res.status(400).json({ hata: 'Kullanıcı adı 3-40 karakter olmalı (harf, rakam, ., _, -).' });
    }
    const temizEmail = (email || '').trim().toLowerCase();
    if (temizEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(temizEmail)) {
        return res.status(400).json({ hata: 'Geçerli bir e-posta adresi giriniz.' });
    }
    const yeniRol = rol === 'admin' ? 'admin' : 'uye';
    if (id === req.kullanici.id && yeniRol !== 'admin') {
        return res.status(400).json({ hata: 'Kendi yönetici yetkinizi kaldıramazsınız.' });
    }
    if (yeniSifre && yeniSifre.length < 6) {
        return res.status(400).json({ hata: 'Yeni şifre en az 6 karakter olmalıdır.' });
    }

    try {
        const baskasi = db.prepare('SELECT id FROM kullanicilar WHERE LOWER(kullanici) = ? AND id != ?').get(temizKullanici, id);
        if (baskasi) {
            return res.status(409).json({ hata: 'Bu kullanıcı adı zaten kullanılıyor.' });
        }
        if (temizEmail) {
            const emailBaskasi = db.prepare('SELECT id FROM kullanicilar WHERE LOWER(email) = ? AND id != ?').get(temizEmail, id);
            if (emailBaskasi) {
                return res.status(409).json({ hata: 'Bu e-posta adresi başka bir hesapta kayıtlı.' });
            }
        }

        if (yeniSifre) {
            db.prepare('UPDATE kullanicilar SET ad_soyad = ?, kullanici = ?, email = ?, rol = ?, sifre_hash = ? WHERE id = ?')
                .run(adSoyad.trim(), temizKullanici, temizEmail || null, yeniRol, sifreHashle(yeniSifre), id);
        } else {
            db.prepare('UPDATE kullanicilar SET ad_soyad = ?, kullanici = ?, email = ?, rol = ? WHERE id = ?')
                .run(adSoyad.trim(), temizKullanici, temizEmail || null, yeniRol, id);
        }

        res.json({ mesaj: 'Kullanıcı bilgileri güncellendi.' });
    } catch (hata) {
        console.error('Kullanıcı güncelleme hatası:', hata.message);
        res.status(500).json({ hata: 'Kullanıcı güncellenemedi.' });
    }
});

app.delete('/api/admin/kullanicilar/:id', adminKontrol, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ hata: 'Geçersiz kullanıcı ID.' });
    }
    if (id === req.kullanici.id) {
        return res.status(400).json({ hata: 'Kendi aktif yönetici hesabınızı silemezsiniz.' });
    }

    try {
        const sonuc = db.prepare('DELETE FROM kullanicilar WHERE id = ?').run(id);
        if (sonuc.changes === 0) {
            return res.status(404).json({ hata: 'Kullanıcı bulunamadı.' });
        }
        res.json({ mesaj: 'Kullanıcı silindi.' });
    } catch (hata) {
        console.error('Kullanıcı silme hatası:', hata.message);
        res.status(500).json({ hata: 'Kullanıcı silinemedi.' });
    }
});

app.put('/api/admin/site-ayarlari', adminKontrol, (req, res) => {
    const { instagram, facebook } = req.body || {};
    const igUrl = sosyalUrlDuzelt(instagram, 'instagram');
    const fbUrl = sosyalUrlDuzelt(facebook, 'facebook');

    if (igUrl && !/^https?:\/\/.+/i.test(igUrl)) {
        return res.status(400).json({ hata: 'Geçerli bir Instagram adresi giriniz.' });
    }
    if (fbUrl && !/^https?:\/\/.+/i.test(fbUrl)) {
        return res.status(400).json({ hata: 'Geçerli bir Facebook adresi giriniz.' });
    }

    try {
        const kaydet = db.prepare('INSERT INTO site_ayarlari (anahtar, deger) VALUES (?, ?) ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger');
        kaydet.run('instagram', igUrl);
        kaydet.run('facebook', fbUrl);
        res.json({
            mesaj: 'Sosyal medya adresleri kaydedildi.',
            ayarlar: { instagram: igUrl, facebook: fbUrl }
        });
    } catch (hata) {
        console.error('Site ayarları kayıt hatası:', hata.message);
        res.status(500).json({ hata: 'Sosyal medya adresleri kaydedilemedi.' });
    }
});

// --- TEKLİFLER VE ŞİFRE ---

app.get('/api/admin/teklifler', adminKontrol, (req, res) => {
    try {
        const teklifler = db.prepare(`
            SELECT id, ad_soyad AS adSoyad, telefon, email, hizmet, mesaj, tarih
            FROM teklifler
            ORDER BY id DESC
        `).all();
        res.json(teklifler);
    } catch (hata) {
        console.error('Teklif listeleme hatası:', hata.message);
        res.status(500).json({ hata: 'Teklifler yüklenemedi.' });
    }
});

app.delete('/api/admin/teklifler/:id', adminKontrol, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ hata: 'Geçersiz teklif ID.' });
    }

    try {
        const sonuc = db.prepare('DELETE FROM teklifler WHERE id = ?').run(id);
        if (sonuc.changes === 0) {
            return res.status(404).json({ hata: 'Teklif bulunamadı.' });
        }
        res.json({ mesaj: 'Teklif kaydı silindi.' });
    } catch (hata) {
        console.error('Teklif silme hatası:', hata.message);
        res.status(500).json({ hata: 'Teklif silinemedi.' });
    }
});

app.put('/api/admin/sifre', adminKontrol, (req, res) => {
    const { mevcutSifre, yeniSifre } = req.body || {};
    if (!mevcutSifre || !yeniSifre || yeniSifre.length < 6) {
        return res.status(400).json({ hata: 'Mevcut şifrenizi ve en az 6 karakterli yeni şifrenizi giriniz.' });
    }

    try {
        const kayit = db.prepare('SELECT sifre_hash FROM kullanicilar WHERE id = ?').get(req.kullanici.id);
        if (!kayit || !sifreDogrula(mevcutSifre, kayit.sifre_hash)) {
            return res.status(401).json({ hata: 'Mevcut şifre hatalı.' });
        }

        db.prepare('UPDATE kullanicilar SET sifre_hash = ? WHERE id = ?').run(
            sifreHashle(yeniSifre),
            req.kullanici.id
        );
        res.json({ mesaj: 'Yönetici şifresi güncellendi.' });
    } catch (hata) {
        console.error('Şifre güncelleme hatası:', hata.message);
        res.status(500).json({ hata: 'Şifre güncellenemedi.' });
    }
});

// Sağlık kontrolü (hosting platformları için)
app.get('/health', (req, res) => {
    res.json({ durum: 'ok' });
});

// Bulunamayan sayfalar için 404
app.use((req, res) => {
    res.status(404).send('<h1>404 - Sayfa bulunamadı</h1><a href="/">Anasayfaya dön</a>');
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sunucu çalışıyor: http://localhost:${PORT}`);
});
