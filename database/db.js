// SQLite veritabanı bağlantısı ve tablo oluşturma
// Node.js'in kendi içindeki SQLite ve crypto modülleri kullanılır (ek paket gerekmez)
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('path');

// İleride kalıcı disk (Render Disk / Railway Volume) bağlandığında DATA_DIR kullanılır
const veriKlasoru = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : __dirname;
fs.mkdirSync(veriKlasoru, { recursive: true });
const dbYolu = path.join(veriKlasoru, 'karaman.db');
const db = new DatabaseSync(dbYolu);
db.exec('PRAGMA foreign_keys = ON;');
console.log('SQLite veritabanına bağlanıldı.');

// Şifre hashleme ve doğrulama yardımcıları
function sifreHashle(sifre) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(sifre, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

function sifreDogrula(sifre, kayitliHash) {
    if (!kayitliHash || !kayitliHash.includes(':')) return false;
    const [salt, hash] = kayitliHash.split(':');
    const gelenHash = crypto.scryptSync(sifre, salt, 64);
    const kayitliBuf = Buffer.from(hash, 'hex');
    if (gelenHash.length !== kayitliBuf.length) return false;
    return crypto.timingSafeEqual(gelenHash, kayitliBuf);
}

// Tablolar yoksa oluştur
db.exec(`
    CREATE TABLE IF NOT EXISTS teklifler (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        ad_soyad  TEXT NOT NULL,
        telefon   TEXT NOT NULL,
        email     TEXT,
        hizmet    TEXT NOT NULL,
        mesaj     TEXT NOT NULL,
        tarih     DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS konumlar (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        baslik        TEXT NOT NULL,
        adres         TEXT NOT NULL,
        enlem         REAL NOT NULL,
        boylam        REAL NOT NULL,
        telefon       TEXT,
        calisma_saati TEXT,
        aciklama      TEXT,
        ana_konum     INTEGER DEFAULT 0,
        tarih         DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS kullanicilar (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        ad_soyad   TEXT NOT NULL,
        kullanici  TEXT NOT NULL UNIQUE,
        email      TEXT,
        sifre_hash TEXT NOT NULL,
        rol        TEXT NOT NULL DEFAULT 'uye',
        tarih      DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS oturumlar (
        token        TEXT PRIMARY KEY,
        kullanici_id INTEGER NOT NULL,
        olusturma    DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (kullanici_id) REFERENCES kullanicilar(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS galeri_kartlari (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        kod       TEXT UNIQUE,
        baslik    TEXT NOT NULL,
        kategori  TEXT,
        aciklama  TEXT,
        sira      INTEGER DEFAULT 0,
        tarih     DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS galeri_resimler (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        kart_id    INTEGER NOT NULL,
        resim_yolu TEXT NOT NULL,
        sira       INTEGER DEFAULT 0,
        tarih      DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (kart_id) REFERENCES galeri_kartlari(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS site_ayarlari (
        anahtar TEXT PRIMARY KEY,
        deger   TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS kategoriler (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        ad        TEXT NOT NULL UNIQUE,
        aciklama  TEXT,
        hedef_kod TEXT,
        sira      INTEGER DEFAULT 0,
        tarih     DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

// Eski veritabanında email sütunu yoksa ekle
const kullaniciSutunlari = db.prepare('PRAGMA table_info(kullanicilar)').all();
if (!kullaniciSutunlari.some(s => s.name === 'email')) {
    db.exec('ALTER TABLE kullanicilar ADD COLUMN email TEXT');
}

// Varsayılan admin hesabı yoksa oluştur (admin / admin123)
const adminVarMi = db.prepare("SELECT id FROM kullanicilar WHERE rol = 'admin' LIMIT 1").get();
if (!adminVarMi) {
    db.prepare(
        "INSERT INTO kullanicilar (ad_soyad, kullanici, email, sifre_hash, rol) VALUES (?, ?, ?, ?, 'admin')"
    ).run('Site Yöneticisi', 'admin', 'admin@karamanyorukoglu.com', sifreHashle('admin123'));
    console.log('Varsayılan admin hesabı oluşturuldu (kullanıcı: admin).');
}

// Varsayılan atölye konumu yoksa Başakşehir merkez dükkan konumunu ekle
const konumSayisi = db.prepare('SELECT COUNT(*) AS sayi FROM konumlar').get();
if (!konumSayisi || konumSayisi.sayi === 0) {
    db.prepare(`
        INSERT INTO konumlar (baslik, adres, enlem, boylam, telefon, calisma_saati, aciklama, ana_konum)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
        'Karaman Yörükoğlu - Başakşehir Atölye',
        'İkitelli OSB Mahallesi, Bedrettin Dalan Bulvarı, Aykosan Sanayi Sitesi, Başakşehir, İstanbul',
        41.07268910032046,
        28.797758483480763,
        '0532 570 82 62',
        'Pazartesi - Cumartesi: 10:00 - 19:00',
        'Dükkan / Atölye Konumu — Çelik çatı, asma kat, merdiven ve özel ölçü demir doğrama atölyemiz.'
    );
    console.log('Varsayılan atölye konumu eklendi.');
}

// Varsayılan ürün/galeri kartları yoksa güncel çalışmaları ekle
const galeriSayisi = db.prepare('SELECT COUNT(*) AS sayi FROM galeri_kartlari').get();
if (!galeriSayisi || galeriSayisi.sayi === 0) {
    const varsayilanlar = [
        {
            kod: 'celik-depo-hangar',
            baslik: 'Çelik Konstrüksiyon Depo & Hangar',
            kategori: 'Çelik Çatılar',
            aciklama: 'Yüksek dayanımlı çelik konstrüksiyon depo, hangar ve trapez sac kaplama uygulaması.',
            resimler: ['galeri/celik-depo-hangar.jpg'],
            sira: 1
        },
        {
            kod: 'sandvic-panel-cati',
            baslik: 'Sandviç Panel Çelik Çatı',
            kategori: 'Çelik Çatılar',
            aciklama: 'Isı ve su yalıtımlı sandviç panel çatı kaplama ve parapet saç uygulaması.',
            resimler: ['galeri/sandvic-panel-cati.jpg'],
            sira: 2
        },
        {
            kod: 'celik-kamelya-pergola',
            baslik: 'Çelik Kamelya & Pergola Çatı',
            kategori: 'Çelik Çatılar',
            aciklama: 'Bahçe ve teraslar için makaslı çelik profil kamelya, çardak ve pergola iskelet uygulaması.',
            resimler: ['galeri/celik-kamelya-pergola.jpg'],
            sira: 3
        },
        {
            kod: 'trapez-sac-sundurma',
            baslik: 'Trapez Sac Çatı & Sundurma',
            kategori: 'Çelik Çatılar',
            aciklama: 'İş yeri ve atölye cepheleri için galvanizli trapez sac sundurma ve çelik çatı kaplama.',
            resimler: ['galeri/trapez-sac-sundurma.jpg'],
            sira: 4
        },
        {
            kod: 'dukkan-onu-celik-sundurma',
            baslik: 'Sanayi & Dükkan Önü Çelik Sundurma',
            kategori: 'Çelik Çatılar',
            aciklama: 'Sanayi dükkanları ve işletme önleri için makaslı çelik profil ve trapez sac sundurma uygulamaları.',
            resimler: [
                'galeri/dukkan-onu-celik-sundurma-1.jpg',
                'galeri/dukkan-onu-celik-sundurma-2.jpg'
            ],
            sira: 5
        },
        {
            kod: 'celik-sundurma-yukleme',
            baslik: 'Çelik Konstrüksiyon Sundurma & Yükleme Alanı',
            kategori: 'Çelik Çatılar',
            aciklama: 'Fabrika ve depo girişleri için yüksek açıklıklı çelik sundurma ve kapalı yükleme alanı.',
            resimler: ['galeri/celik-sundurma-yukleme.jpg'],
            sira: 6
        },
        {
            kod: 'teras-celik-cati-iskeleti',
            baslik: 'Teras & Bina Çelik Çatı İskeleti',
            kategori: 'Çelik Çatılar',
            aciklama: 'Bina üstü ve teraslar için antipas korumalı, statik hesaba uygun çelik çatı karkas ve iskelet kurulumu.',
            resimler: ['galeri/teras-celik-cati-iskeleti.jpg'],
            sira: 7
        },
        {
            kod: 'ozel-celik-konstruksiyon',
            baslik: 'Özel Çelik Konstrüksiyon & Makaslı İskelet',
            kategori: 'Çelik Çatılar',
            aciklama: 'Ticari tesis ve geniş açıklıklı yapılar için proje bazlı kavisli ve makaslı çelik konstrüksiyon.',
            resimler: [
                'galeri/ozel-celik-konstruksiyon.jpg',
                'galeri/ozel-celik-konstruksiyon-2.jpg'
            ],
            sira: 8
        },
        {
            kod: 'celik-asma-kat',
            baslik: 'Çelik Asma Kat & Merdiven Uygulaması',
            kategori: 'Asma Katlar',
            aciklama: 'Dükkan, atölye ve depolar için yüksek taşıma kapasiteli çelik konstrüksiyon asma kat ve çıkış merdiveni.',
            resimler: ['galeri/asma-kat-1.jpg', 'galeri/asma-kat-2.jpg'],
            sira: 9
        },
        {
            kod: 'cok-katli-asma-kat',
            baslik: 'Çok Katlı Çelik Asma Kat & Merdiven',
            kategori: 'Asma Katlar',
            aciklama: 'Yüksek tavanlı ticari alan ve depolar için ağır profil kolonlu çok katlı çelik ara kat ve merdiven sistemi.',
            resimler: ['galeri/cok-katli-asma-kat.jpg'],
            sira: 10
        },
        {
            kod: 'baklavali-sac-merdiven',
            baslik: 'Baklavalı Sac Sanayi Merdiveni',
            kategori: 'Merdiven & Korkuluk',
            aciklama: 'Fabrika, depo ve iş yerleri için kaymaz baklavalı sac basamaklı, korkuluklu ağır hizmet çelik merdiven.',
            resimler: [
                'galeri/baklavali-sac-merdiven-1.jpg',
                'galeri/baklavali-sac-merdiven-2.jpg',
                'galeri/baklavali-sac-merdiven-3.jpg'
            ],
            sira: 11
        },
        {
            kod: 'celik-kat-merdiveni',
            baslik: 'Çelik Kat Merdiveni & Korkuluk',
            kategori: 'Merdiven & Korkuluk',
            aciklama: 'Kaymaz baklavalı sac basamaklı, koruyucu boyalı sağlam iç mekan çelik merdiven ve korkuluk uygulaması.',
            resimler: ['galeri/celik-kat-merdiveni.jpg'],
            sira: 12
        },
        {
            kod: 'doner-celik-merdiven',
            baslik: 'Döner Çelik Merdiven & Asma Kat',
            kategori: 'Merdiven & Korkuluk',
            aciklama: 'Dar alanlara maksimum verim sağlayan, korkuluklu spiral döner çelik merdiven imalat ve montajı.',
            resimler: ['galeri/doner-celik-merdiven.jpg'],
            sira: 13
        },
        {
            kod: 'ahsap-basamakli-doner-merdiven',
            baslik: 'Ahşap Basamaklı Döner Çelik Merdiven',
            kategori: 'Merdiven & Korkuluk',
            aciklama: 'Siyah çelik omurga ve korkuluk üzerine doğal ahşap basamaklı şık iç mekan döner merdiven.',
            resimler: ['galeri/ahsap-basamakli-doner-merdiven.jpg'],
            sira: 14
        },
        {
            kod: 'dis-mekan-yangin-merdiveni',
            baslik: 'Dış Mekan Çelik Yangın Merdiveni',
            kategori: 'Merdiven & Korkuluk',
            aciklama: 'Yönetmeliğe uygun, yüksek mukavemetli ve dış hava koşullarına dayanıklı çelik yangın merdiveni.',
            resimler: ['galeri/dis-mekan-yangin-merdiveni.jpg'],
            sira: 15
        },
        {
            kod: 'apartman-yangin-merdiveni',
            baslik: 'Çok Katlı Apartman Yangın Merdiveni',
            kategori: 'Merdiven & Korkuluk',
            aciklama: 'Apartman ve iş merkezleri için sahanlıklı, koruyucu boyalı çok katlı çelik yangın merdiveni.',
            resimler: ['galeri/apartman-yangin-merdiveni.jpg'],
            sira: 16
        },
        {
            kod: 'modern-merdiven-korkuluk',
            baslik: 'Modern İç Mekan Merdiven Korkuluğu',
            kategori: 'Merdiven & Korkuluk',
            aciklama: 'İç mekan merdivenler için özel tasarım, modern geometrik desenli metal korkuluk uygulaması.',
            resimler: ['galeri/modern-merdiven-korkuluk.jpg'],
            sira: 17
        },
        {
            kod: 'lazer-kesim-merdiven-korkuluk',
            baslik: 'Lazer Kesim Modern Merdiven Korkuluğu',
            kategori: 'Merdiven & Korkuluk',
            aciklama: 'CNC lazer kesim organik desenli, mat siyah boyalı dekoratif iç mekan merdiven korkuluğu.',
            resimler: ['galeri/lazer-kesim-merdiven-korkuluk.jpg'],
            sira: 18
        },
        {
            kod: 'halka-desenli-korkuluk',
            baslik: 'Halka Desenli Lazer Kesim Merdiven Korkuluğu',
            kategori: 'Merdiven & Korkuluk',
            aciklama: 'İç içe halka motifli, özel kesim dekoratif siyah metal merdiven ve galeri korkuluğu.',
            resimler: ['galeri/halka-desenli-korkuluk.jpg'],
            sira: 19
        },
        {
            kod: 'ahsap-ferforje-villa-kapisi',
            baslik: 'Ahşap Kaplamalı Ferforje Villa & Garaj Kapısı',
            kategori: 'Demir Kapılar',
            aciklama: 'Doğal ahşap panelli, altın motifli ve ferforje taçlı özel tasarım villa garaj ve yaya giriş kapısı seti.',
            resimler: [
                'galeri/ahsap-ferforje-villa-kapisi-1.jpg',
                'galeri/ahsap-ferforje-villa-kapisi-2.jpg'
            ],
            sira: 20
        },
        {
            kod: 'ferforje-bahce-kapisi',
            baslik: 'Ferforje Villa & Bahçe Kapısı',
            kategori: 'Demir Kapılar',
            aciklama: 'Altın varak detaylı, çift kanatlı özel tasarım ferforje villa ve bahçe giriş kapısı.',
            resimler: ['galeri/ferforje-bahce-kapisi.jpg'],
            sira: 21
        },
        {
            kod: 'kemerli-ferforje-villa-kapisi',
            baslik: 'Kemerli Ferforje Camlı Villa Kapısı',
            kategori: 'Demir Kapılar',
            aciklama: 'Üst kemerli, el işçiliği ferforje motifli ve cam detaylı lüks çift kanatlı villa giriş kapısı.',
            resimler: ['galeri/kemerli-ferforje-villa-kapisi.jpg'],
            sira: 22
        },
        {
            kod: 'lazer-kesim-surgulu-kapi',
            baslik: 'Lazer Kesim Sürgülü Bahçe Kapısı',
            kategori: 'Demir Kapılar',
            aciklama: 'Özel CNC lazer kesim geometrik motifli, raylı sürgülü demir bahçe ve araç giriş kapısı.',
            resimler: ['galeri/lazer-kesim-surgulu-kapi.jpg'],
            sira: 23
        },
        {
            kod: 'modern-lazer-giris-kapisi',
            baslik: 'Modern Lazer Kesim Giriş Kapısı',
            kategori: 'Demir Kapılar',
            aciklama: 'Antrasit boyalı, şifreli geçiş sistemine uyumlu modern lazer kesim site ve bahçe yaya kapısı.',
            resimler: ['galeri/modern-lazer-giris-kapisi.jpg'],
            sira: 24
        },
        {
            kod: 'antrasit-surgulu-site-kapisi',
            baslik: 'Antrasit Raylı Sürgülü Site & Otopark Kapısı',
            kategori: 'Demir Kapılar',
            aciklama: 'Site ve iş yeri otoparkları için antrasit boyalı, yaya kapılı ağır hizmet raylı sürgülü demir kapı.',
            resimler: ['galeri/antrasit-surgulu-site-kapisi.jpg'],
            sira: 25
        },
        {
            kod: 'kemerli-ferforje-kapi',
            baslik: 'Kemerli Ferforje Sürgülü Kapı',
            kategori: 'Demir Kapılar',
            aciklama: 'Üstü kemerli taklı, mızrak ve motif detaylı sürgülü ferforje araç ve yaya giriş kapısı.',
            resimler: ['galeri/kemerli-ferforje-kapi.jpg'],
            sira: 26
        },
        {
            kod: 'ferforje-kapi-korkuluk',
            baslik: 'Ferforje Giriş Kapısı & Duvar Korkuluğu',
            kategori: 'Demir Kapılar',
            aciklama: 'Üst kemerli ferforje bahçe yaya giriş kapısı ve uyumlu duvar üstü demir korkuluk uygulaması.',
            resimler: ['galeri/ferforje-kapi-korkuluk.jpg'],
            sira: 27
        },
        {
            kod: 'metal-masa-iskeleti',
            baslik: 'Özel Ölçü Metal Masa İskeleti',
            kategori: 'Özel Ölçü Mobilyalar',
            aciklama: 'Endüstriyel ve modern mekanlar için geometrik tasarımlı, koruyucu boyalı özel ölçü metal masa ayağı ve iskeleti.',
            resimler: ['galeri/metal-masa-iskeleti.jpg'],
            sira: 28
        },
        {
            kod: 'endustriyel-kose-raf',
            baslik: 'Endüstriyel Metal & Ahşap Köşe Raf',
            kategori: 'Özel Ölçü Mobilyalar',
            aciklama: 'Tel kafes ve çapraz demir profil detaylı, ahşap raflı özel ölçü dekoratif köşe kitaplık ve raf.',
            resimler: ['galeri/endustriyel-kose-raf.jpg'],
            sira: 29
        },
        {
            kod: 'dekoratif-eyfel-kulesi',
            baslik: 'Özel Tasarım Dekoratif Çelik Eyfel Kulesi',
            kategori: 'Özel Ölçü Mobilyalar',
            aciklama: 'Tamamen el işçiliğiyle ince demir profillerden üretilen özel tasarım büyük boy dekoratif Eyfel Kulesi.',
            resimler: ['galeri/dekoratif-eyfel-kulesi.jpg'],
            sira: 30
        }
    ];

    const kartEkle = db.prepare('INSERT INTO galeri_kartlari (kod, baslik, kategori, aciklama, sira) VALUES (?, ?, ?, ?, ?)');
    const resimEkle = db.prepare('INSERT INTO galeri_resimler (kart_id, resim_yolu, sira) VALUES (?, ?, ?)');

    for (const item of varsayilanlar) {
        const sonuc = kartEkle.run(item.kod, item.baslik, item.kategori, item.aciklama, item.sira);
        const kartId = Number(sonuc.lastInsertRowid);
        item.resimler.forEach((resimYolu, idx) => {
            resimEkle.run(kartId, resimYolu, idx + 1);
        });
    }
    console.log('Varsayılan galeri kartları eklendi.');
}

// Varsayılan ürün kategorileri yoksa mevcut 6 kategoriyi ekle
const kategoriSayisi = db.prepare('SELECT COUNT(*) AS sayi FROM kategoriler').get();
if (!kategoriSayisi || kategoriSayisi.sayi === 0) {
    const varsayilanKategoriler = [
        { ad: 'Çelik Çatılar', aciklama: 'Depo, bina ve iş yerleri için dayanıklı çelik konstrüksiyon çatı sistemleri.', hedef_kod: 'celik-depo-hangar', sira: 1 },
        { ad: 'Asma Katlar', aciklama: 'Yüksek taşıma kapasiteli, alan kazandıran çelik ara kat çözümleri.', hedef_kod: 'celik-asma-kat', sira: 2 },
        { ad: 'Merdiven & Korkuluk', aciklama: 'Yangın merdiveni, iç/dış mekan demir merdiven ve balkon korkulukları.', hedef_kod: 'baklavali-sac-merdiven', sira: 3 },
        { ad: 'Demir Kapılar', aciklama: 'Bahçe kapısı, garaj kapısı ve güvenlikli çelik doğrama giriş kapıları.', hedef_kod: 'ferforje-bahce-kapisi', sira: 4 },
        { ad: 'Çelik Pencereler', aciklama: 'Atölye, depo ve özel tasarımlar için sağlam pencere korkuluk ve doğramaları.', hedef_kod: 'galeri', sira: 5 },
        { ad: 'Özel Ölçü Mobilyalar', aciklama: 'Endüstriyel masa, sandalye, raf sistemleri ve dış mekan demir panolar.', hedef_kod: 'metal-masa-iskeleti', sira: 6 }
    ];
    const katEkle = db.prepare('INSERT INTO kategoriler (ad, aciklama, hedef_kod, sira) VALUES (?, ?, ?, ?)');
    for (const k of varsayilanKategoriler) {
        katEkle.run(k.ad, k.aciklama, k.hedef_kod, k.sira);
    }
    console.log('Varsayılan ürün kategorileri eklendi.');
}

// Varsayılan sosyal medya linkleri (Admin panelinden değiştirilebilir)
const VARSAYILAN_IG = 'https://www.instagram.com/yalnzkurt70/?hl=tr';
const VARSAYILAN_FB = 'https://www.facebook.com/suleyman.vural.435413';
db.prepare("INSERT OR IGNORE INTO site_ayarlari (anahtar, deger) VALUES ('instagram', ?)").run(VARSAYILAN_IG);
db.prepare("INSERT OR IGNORE INTO site_ayarlari (anahtar, deger) VALUES ('facebook', ?)").run(VARSAYILAN_FB);
db.prepare("UPDATE site_ayarlari SET deger = ? WHERE anahtar = 'instagram' AND (deger = '' OR deger = 'https://www.instagram.com/')").run(VARSAYILAN_IG);
db.prepare("UPDATE site_ayarlari SET deger = ? WHERE anahtar = 'facebook' AND (deger = '' OR deger = 'https://www.facebook.com/')").run(VARSAYILAN_FB);

module.exports = { db, sifreHashle, sifreDogrula };
