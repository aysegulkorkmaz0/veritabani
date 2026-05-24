const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

// === VERİTABANI BAĞLANTI AYARLARI ===
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',       
    password: 'aysegul', 
    database: 'SERENIA'  
});

db.connect((err) => {
    if (err) {
        console.error('MySQL Bağlantı Hatası! Detay:', err);
        return;
    }
    console.log('MySQL Veritabanına başarıyla bağlandık!');
});

// ========================================================
// 1. REZERVASYON YAPMA KAPISI
// ========================================================
app.post('/api/rezervasyon-yap', (req, res) => {
    const { tcNo, adSoyad, telefon, eposta, odaTipiID, girisTarihi, cikisTarihi, yetiskinSayisi, cocukSayisi } = req.body;

    const yetiskin = parseInt(yetiskinSayisi) || 1; 
    const cocuk = parseInt(cocukSayisi) || 0;
    const toplamKisi = yetiskin + cocuk; 

    const odaBulSorgusu = 'SELECT OdaNo FROM ROOM WHERE OdaTipiID = ? AND Durum = "Boş" LIMIT 1';
    
    db.query(odaBulSorgusu, [odaTipiID], (err, odaSonuc) => {
        if (err || odaSonuc.length === 0) {
            return res.status(400).json({ error: 'Seçtiğiniz oda tipinde şu an müsait (Boş) oda kalmamış knk!' });
        }
        
        const bulunanOdaNo = odaSonuc[0].OdaNo;
        let gunlukFiyat = 2500;

        if (odaTipiID === "1") gunlukFiyat = 2500;
        else if (odaTipiID === "2") gunlukFiyat = 4200;
        else if (odaTipiID === "3") gunlukFiyat = 3500;
        else if (odaTipiID === "4") gunlukFiyat = 5000;
        else if (odaTipiID === "5") gunlukFiyat = 6500;

        const giris = new Date(girisTarihi);
        const cikis = new Date(cikisTarihi);
        const zamanFarki = cikis.getTime() - giris.getTime();
        const geceSayisi = Math.ceil(zamanFarki / (1000 * 3600 * 24));

        const hesaplananGece = geceSayisi <= 0 ? 1 : geceSayisi;
        const toplamTutar = hesaplananGece * gunlukFiyat;

        const guestSorgusu = 'INSERT INTO GUEST (TC_No, Ad_Soyad, Telefon, Eposta) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE Ad_Soyad=VALUES(Ad_Soyad)';
        
        db.query(guestSorgusu, [tcNo, adSoyad, telefon, eposta], (err, guestSonuc) => {
            if (err) return res.status(500).json({ error: 'Müşteri kaydı oluşturulamadı.' });

            db.query('SELECT MusteriID FROM GUEST WHERE TC_No = ?', [tcNo], (err, idSonuc) => {
                if (err || idSonuc.length === 0) return res.status(500).json({ error: 'Müşteri ID tespiti başarısız.' });
                
                const musteriID = idSonuc[0].MusteriID;
                const rezSorgusu = 'INSERT INTO RESERVATION (MusteriID, OdaNo, GirisTarihi, CikisTarihi, KisiSayisi, ToplamTutar) VALUES (?, ?, ?, ?, ?, ?)';
                
                db.query(rezSorgusu, [musteriID, bulunanOdaNo, girisTarihi, cikisTarihi, toplamKisi, toplamTutar], (err, rezSonuc) => {
                    if (err) return res.status(500).json({ error: 'Rezervasyon tablosuna yazılırken hata çıktı.' });

                    res.status(200).json({ message: `${hesaplananGece} gece için ${bulunanOdaNo} nolu oda ayrıldı. Toplam Tutar: ${toplamTutar} TL.` });
                });
            });
        });
    });
});

// ========================================================
// YENİ: 2. TÜM REZERVASYONLARI LİSTELEME KAPISI (READ)
// ========================================================
app.get('/api/rezervasyonlar', (req, res) => {
    const sorgu = `
        SELECT r.Rez_ID, g.Ad_Soyad, r.OdaNo, 
               DATE_FORMAT(r.GirisTarihi, "%Y-%m-%d") as GirisTarihi, 
               DATE_FORMAT(r.CikisTarihi, "%Y-%m-%d") as CikisTarihi, 
               r.KisiSayisi, r.ToplamTutar,
               IFNULL(GROUP_CONCAT(CONCAT(s.HizmetAdi, ' (', rs.Adet, ' Adet)') SEPARATOR ', '), 'Yok') as AlinanHizmetler
        FROM RESERVATION r
        JOIN GUEST g ON r.MusteriID = g.MusteriID
        LEFT JOIN RESERVATIONSERVICE rs ON r.Rez_ID = rs.Rez_ID
        LEFT JOIN SERVICE s ON rs.HizmetID = s.HizmetID
        GROUP BY r.Rez_ID
        ORDER BY r.Rez_ID DESC
    `;
    
    db.query(sorgu, (err, sonuclar) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Rezervasyonlar listelenirken hata oluştu.' });
        }
        res.status(200).json(sonuclar);
    });
});

// ========================================================
// YENİ: 3. REZERVASYON SİLME KAPISI (DELETE)
// ========================================================
app.delete('/api/rezervasyon-sil/:id', (req, res) => {
    const rezId = req.params.id;
    const sorgu = 'DELETE FROM RESERVATION WHERE Rez_ID = ?';
    
    db.query(sorgu, [rezId], (err, sonuc) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Veritabanından silme işlemi başarısız.' });
        }
        res.status(200).json({ message: 'Rezervasyon başarıyla silindi!' });
    });
});

// ========================================================
// YENİ: 4. REZERVASYON GÜNCELLEME KAPISI (UPDATE)
// ========================================================
app.put('/api/rezervasyon-guncelle/:id', (req, res) => {
    const rezId = req.params.id;
    
    const girisTarihi = req.body.girisTarihi;
    const cikisTarihi = req.body.cikisTarihi;
    const kisiSayisi = req.body.kisiSayisi;
    const gelenHizmetler = req.body.hizmetler || req.body.secilenHizmetler || [];

    console.log(`#${rezId} için gelen güncelleme paketi:`, req.body);

    // 1. ADIM: Rezervasyon temel bilgilerini güncelle (Tarih ve Kişi Sayısı)
    const temelSorgu = 'UPDATE RESERVATION SET GirisTarihi = ?, CikisTarihi = ?, KisiSayisi = ? WHERE Rez_ID = ?';
    
    db.query(temelSorgu, [girisTarihi, cikisTarihi, kisiSayisi, rezId], (err) => {
        if (err) {
            console.error("Temel bilgiler güncellenirken hata:", err);
            return res.status(500).json({ error: 'Rezervasyon temel bilgileri güncellenemedi.' });
        }

        // 2. ADIM: Müşterinin o rezervasyona ait eski hizmetlerini ara tablodan sıfırla
        db.query('DELETE FROM RESERVATIONSERVICE WHERE Rez_ID = ?', [rezId], (delErr) => {
            if (delErr) {
                console.error("Eski hizmetler temizlenirken hata:", delErr);
                return res.status(500).json({ error: 'Eski hizmetler temizlenemedi.' });
            }

            // 3. ADIM: Eğer yeni hizmetler seçildiyse adetleriyle birlikte ara tabloya toplu insert yap
            if (gelenHizmetler && gelenHizmetler.length > 0) {
                const hizmetEklemeSorgusu = 'INSERT INTO RESERVATIONSERVICE (Rez_ID, HizmetID, Adet) VALUES ?';
                
                const hizmetSatirlari = gelenHizmetler.map(h => [parseInt(rezId), parseInt(h.id), parseInt(h.adet)]);
                
                db.query(hizmetEklemeSorgusu, [hizmetSatirlari], (insErr) => {
                    if (insErr) {
                        console.error("Yeni hizmetler eklenirken hata:", insErr);
                        return res.status(500).json({ error: 'Hizmetler adetleriyle birlikte eklenemedi.' });
                    }
                    
                    toplamTutariHesaplaVeGuncelle(rezId, res);
                });
            } else {
                toplamTutariHesaplaVeGuncelle(rezId, res);
            }
        });
    });
});

// YARDIMCI FONKSIYON: Veritabanında (Gece Sayısı * Oda Fiyatı) + (Hizmet Adeti * Birim Fiyat) Toplamını Günceller
function toplamTutariHesaplaVeGuncelle(rezId, res) {
    const devGuncellemeSorgusu = `
        UPDATE RESERVATION r
        SET r.ToplamTutar = (
            (DATEDIFF(r.CikisTarihi, r.GirisTarihi) * (
                SELECT CASE rm.OdaTipiID 
                    WHEN 1 THEN 2500 
                    WHEN 2 THEN 4200 
                    WHEN 3 THEN 3500 
                    WHEN 4 THEN 5000 
                    WHEN 5 THEN 6500 
                    ELSE 2500 
                END
                FROM ROOM rm WHERE rm.OdaNo = r.OdaNo
            )) 
            + 
            IFNULL((
                SELECT SUM(rs.Adet * s.BirimFiyat)
                FROM RESERVATIONSERVICE rs
                JOIN SERVICE s ON rs.HizmetID = s.HizmetID
                WHERE rs.Rez_ID = r.Rez_ID
            ), 0)
        )
        WHERE r.Rez_ID = ?;
    `;

    db.query(devGuncellemeSorgusu, [rezId], (err) => {
        if (err) {
            console.error("Toplam tutar güncellenirken SQL hatası:", err);
            return res.status(500).json({ error: 'Toplam tutar güncellenirken hata.' });
        }
        res.status(200).json({ message: 'Rezervasyon detayları, alınan hizmetler ve her şey dahil toplam tutar başarıyla güncellendi!' });
    });
}

// Yardımcı Fonksiyon: Güncelleme sonrası (Oda Fiyatı + Hizmet Fiyatı) toplamını otomatik basar
function toplamTutariHesaplaVeGuncelle(rezId, res) {
    const devGuncellemeSorgusu = `
        UPDATE RESERVATION r
        SET r.ToplamTutar = (
            (DATEDIFF(r.CikisTarihi, r.GirisTarihi) * (
                SELECT CASE rm.OdaTipiID 
                    WHEN 1 THEN 2500 
                    WHEN 2 THEN 4200 
                    WHEN 3 THEN 3500 
                    WHEN 4 THEN 5000 
                    WHEN 5 THEN 6500 
                    ELSE 2500 
                END
                FROM ROOM rm WHERE rm.OdaNo = r.OdaNo
            )) 
            + 
            IFNULL((
                SELECT SUM(rs.Adet * s.BirimFiyat)
                FROM RESERVATIONSERVICE rs
                JOIN SERVICE s ON rs.HizmetID = s.HizmetID
                WHERE rs.Rez_ID = r.Rez_ID
            ), 0)
        )
        WHERE r.Rez_ID = ?;
    `;

    db.query(devGuncellemeSorgusu, [rezId], (err) => {
        if (err) {
            console.error("Tutar senkronize edilemedi:", err);
            return res.status(500).json({ error: 'Toplam tutar güncellenirken hata.' });
        }
        res.status(200).json({ message: 'Rezervasyon detayları, alınan hizmetler ve her şey dahil toplam tutar başarıyla güncellendi!' });
    });
}

// ========================================================
// YENİ: 5.ÖZEL SQL SORGUSU ÇALIŞTIRMA KAPISI
// ========================================================
app.post('/api/ozel-sorgu', (req, res) => {
    const { sqlSorgusu } = req.body;

    if (sqlSorgusu.toLowerCase().includes('drop') || sqlSorgusu.toLowerCase().includes('database')) {
        return res.status(400).json({ error: 'Güvenlik nedeniyle DROP veya DATABASE komutları çalıştırılamaz!' });
    }

    db.query(sqlSorgusu, (err, sonuclar) => {
        if (err) {
            return res.status(400).json({ error: err.message });
        }

        const isHizmetIslemi = sqlSorgusu.toLowerCase().includes('reservationservice');
        
        if (isHizmetIslemi) {
            console.log("Hizmet tablosunda değişiklik algılandı! Toplam tutarlar yeniden hesaplanıyor...");

            const tetikleyiciGuncellemeSorgusu = `
                UPDATE RESERVATION r
                SET r.ToplamTutar = (
                    -- A) Sabit Oda Ücretini hesapla (Gece Sayısı * Oda Tipi Günlük Fiyatı)
                    (DATEDIFF(r.CikisTarihi, r.GirisTarihi) * (
                        SELECT CASE rm.OdaTipiID 
                            WHEN 1 THEN 2500 
                            WHEN 2 THEN 4200 
                            WHEN 3 THEN 3500 
                            WHEN 4 THEN 5000 
                            WHEN 5 THEN 6500 
                            ELSE 2500 
                        END
                        FROM ROOM rm WHERE rm.OdaNo = r.OdaNo
                    )) 
                    + 
                    -- B) Üzerine o rezervasyona ait tüm ekstra hizmetlerin (Adet * BirimFiyat) toplamını ekle
                    IFNULL((
                        SELECT SUM(rs.Adet * s.BirimFiyat)
                        FROM RESERVATIONSERVICE rs
                        JOIN SERVICE s ON rs.HizmetID = s.HizmetID
                        WHERE rs.Rez_ID = r.Rez_ID
                    ), 0)
                );
            `;

            db.query(tetikleyiciGuncellemeSorgusu, (backupErr) => {
                if (backupErr) {
                    console.error("Tutar otomatik güncellenirken hata çıktı:", backupErr);
                } else {
                    console.log("Rezervasyon tablosundaki ToplamTutar başarıyla güncellendi!");
                }
            });
        }

        res.status(200).json(sonuclar);
    });
});

// === SUNUCU BAŞLATMA ===
app.listen(3000, () => {
    console.log('SERENIA Arka Plan Köprüsü http://localhost:3000 adresinde çalışmaya hazır!');
});