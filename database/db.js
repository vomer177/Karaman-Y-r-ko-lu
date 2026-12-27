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

// Varsayılan ürün/galeri kartları yoksa mevcut 6 çalışmayı ekle
const galeriSayisi = db.prepare('SELECT COUNT(*) AS sayi FROM galeri_kartlari').get();
if (!galeriSayisi || galeriSayisi.sayi === 0) {
    const varsayilanlar = [
        { kod: 'cati', baslik: 'Çelik Çatı Uygulaması', kategori: 'Çelik Çatılar', aciklama: 'Depo, bina ve iş yerleri için yüksek dayanımlı çelik konstrüksiyon çatı uygulaması.', resim: 'galeri/cati.jpg', sira: 1 },
        { kod: 'merdiven', baslik: 'Özel Ölçü Merdiven', kategori: 'Merdiven & Korkuluk', aciklama: 'Mekana özel ölçüyle üretilen sağlam demir merdiven ve korkuluk uygulaması.', resim: 'galeri/merdiven.jpg', sira: 2 },
        { kod: 'masa-sandalye', baslik: 'Masa & Sandalye', kategori: 'Özel Ölçü Mobilyalar', aciklama: 'Endüstriyel tasarımlı demir iskeletli özel ölçü masa ve sandalye imalatı.', resim: 'galeri/masa-sandalye.jpg', sira: 3 },
        { kod: 'asma-kat', baslik: 'Asma Kat Uygulaması', kategori: 'Asma Katlar', aciklama: 'Yüksek taşıma kapasiteli, dükkan ve depolara alan kazandıran çelik ara kat.', resim: 'galeri/asma-kat.jpg', sira: 4 },
        { kod: 'merdiven-2', baslik: 'Dış Mekan Merdiven', kategori: 'Merdiven & Korkuluk', aciklama: 'Dış hava koşullarına dayanıklı dış mekan çelik merdiven uygulaması.', resim: 'galeri/merdiven-2.jpg', sira: 5 },
        { kod: 'demir-pano', baslik: 'Demir Pano', kategori: 'Demir Kapılar', aciklama: 'Özel ölçü demir pano, kapı ve dış mekan metal doğrama uygulaması.', resim: 'galeri/demir-pano.jpg', sira: 6 }
    ];

    const kartEkle = db.prepare('INSERT INTO galeri_kartlari (kod, baslik, kategori, aciklama, sira) VALUES (?, ?, ?, ?, ?)');
    const resimEkle = db.prepare('INSERT INTO galeri_resimler (kart_id, resim_yolu, sira) VALUES (?, ?, 1)');

    for (const item of varsayilanlar) {
        const sonuc = kartEkle.run(item.kod, item.baslik, item.kategori, item.aciklama, item.sira);
        resimEkle.run(Number(sonuc.lastInsertRowid), item.resim);
    }
    console.log('Varsayılan galeri kartları eklendi.');
}

// Varsayılan ürün kategorileri yoksa mevcut 6 kategoriyi ekle
const kategoriSayisi = db.prepare('SELECT COUNT(*) AS sayi FROM kategoriler').get();
if (!kategoriSayisi || kategoriSayisi.sayi === 0) {
    const varsayilanKategoriler = [
        { ad: 'Çelik Çatılar', aciklama: 'Depo, bina ve iş yerleri için dayanıklı çelik konstrüksiyon çatı sistemleri.', hedef_kod: 'cati', sira: 1 },
        { ad: 'Asma Katlar', aciklama: 'Yüksek taşıma kapasiteli, alan kazandıran çelik ara kat çözümleri.', hedef_kod: 'asma-kat', sira: 2 },
        { ad: 'Merdiven & Korkuluk', aciklama: 'Yangın merdiveni, iç/dış mekan demir merdiven ve balkon korkulukları.', hedef_kod: 'merdiven', sira: 3 },
        { ad: 'Demir Kapılar', aciklama: 'Bahçe kapısı, garaj kapısı ve güvenlikli çelik doğrama giriş kapıları.', hedef_kod: 'demir-pano', sira: 4 },
        { ad: 'Çelik Pencereler', aciklama: 'Atölye, depo ve özel tasarımlar için sağlam pencere korkuluk ve doğramaları.', hedef_kod: 'masa-sandalye', sira: 5 },
        { ad: 'Özel Ölçü Mobilyalar', aciklama: 'Endüstriyel masa, sandalye, raf sistemleri ve dış mekan demir panolar.', hedef_kod: 'merdiven-2', sira: 6 }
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
