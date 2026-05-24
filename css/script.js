console.log("SERENIA Script dosyası başarıyla yüklendi! 🚀");

// === 1. BÖLÜM: MÜŞTERİ REZERVASYON YAPMA FONKSİYONU ===
function rezervasyonVeritabaninaYaz(event) {
    event.preventDefault();
    

    console.log("Form tetiklendi! Veriler toplanıp backend sunucusuna gönderiliyor...");

    const rezervasyonVerileri = {
        tcNo: document.getElementById('tcNo').value,
        adSoyad: document.getElementById('adSoyad').value,
        telefon: document.getElementById('telefon').value,
        eposta: document.getElementById('eposta').value,
        odaTipiID: document.getElementById('odaTipi').value,
        girisTarihi: document.getElementById('girisTarihi').value,
        cikisTarihi: document.getElementById('cikisTarihi').value,
        yetiskinSayisi: document.getElementById('yetiskinSayisi').value,
        cocukSayisi: document.getElementById('cocukSayisi').value
    };

    fetch('http://localhost:3000/api/rezervasyon-yap', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(rezervasyonVerileri)
    })
    .then(response => response.json())
    .then(data => {
        if (data.message) {
            alert('Başarılı! ' + data.message);
            document.getElementById('rezervasyonFormu').reset();
            window.location.href = "index.html";
        } else {
            alert('Rezervasyon Sorunu: ' + data.error);
        }
    })
    .catch(error => {
        console.error('Bağlantı Hatası:', error);
        alert('Arka plan köprü sunucusu (Node.js) şu an çalışmıyor! Terminalde "node server.js" kodunun açık olduğundan emin ol.');
    });

    return false;
}

// === 2. BÖLÜM: ARAYÜZ VE DİĞER TEMEL FONKSİYONLAR ===
function resimac(resim) {
    document.getElementById("buyukpencere").style.display = "flex";
    document.getElementById("acilanresim").src = resim.src;
}
    
function kapat() {
    document.getElementById("buyukpencere").style.display = "none";
}

function modalKapat() {
    document.getElementById("duzenleModal").style.display = "none";
}

function gönder(){
    alert("Mesajınız iletilmiştir. Görüşleriniz için teşekkür ederiz.");
}

function rezervasyonsayfasi() {
    window.location.href = 'rezervasyon.html';
}

function rezervasyonYap() {
    alert("Rezervasyon talebiniz alındı! Ana sayfaya yönlendiriliyorsunuz.");
    window.location.href = "index.html";
    return false;
}

// === 3. BÖLÜM: SERENIA YÖNETİM PANELİ (ADMIN) FONKSİYONLARI ⚡ ===

document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("rezervasyonTablosu")) {
        const personelSifre = prompt("SERENIA Yönetim Paneline erişmek için Personel Şifresini giriniz:");

        if (personelSifre === "serenia") {
            alert("Giriş Başarılı! Yönetim Paneline Hoş Geldiniz. 🚀");
            rezervasyonlariGetir(); 
        } else {
            alert("⚠️ Hatalı veya Yetkisiz Şifre Girişi! Ana sayfaya yönlendiriliyorsunuz.");
            window.location.href = "index.html"; 
        }
    }
});

function bildirimGoster(mesaj, tip) {
    const bildirimKutusu = document.getElementById("bildirim");
    if (!bildirimKutusu) return;
    bildirimKutusu.innerText = mesaj;
    bildirimKutusu.className = `bildirim-kutusu ${tip}`;
    bildirimKutusu.style.display = "block";
    setTimeout(() => { bildirimKutusu.style.display = "none"; }, 4000);
}

// READ: Rezervasyonları listeleme
function rezervasyonlariGetir() {
    fetch("http://localhost:3000/api/rezervasyonlar")
        .then(response => response.json())
        .then(data => {
            const tbody = document.getElementById("rezervasyonTbody");
            tbody.innerHTML = ""; 

            if (data.length === 0) {
                tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;">Veritabanında henüz hiç rezervasyon yok.</td></tr>`;
                return;
            }

            data.forEach(rez => {
                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td><strong>#${rez.Rez_ID}</strong></td>
                    <td>${rez.Ad_Soyad}</td>
                    <td>Oda ${rez.OdaNo}</td>
                    <td>${rez.GirisTarihi}</td>
                    <td>${rez.CikisTarihi}</td>
                    <td>${rez.KisiSayisi} Kişi</td>
                    <td><span style="color:#e67e22; font-weight:600;">${rez.AlinanHizmetler}</span></td>
                    <td><strong>${rez.ToplamTutar} TL</strong></td>
                    <td>
                        <button class="btn-duzenle" onclick="modalAc(${rez.Rez_ID}, '${rez.GirisTarihi}', '${rez.CikisTarihi}', ${rez.KisiSayisi}, '${rez.AlinanHizmetler}')">Düzenle</button>
                        <button class="btn-sil" onclick="rezervasyonSil(${rez.Rez_ID})">Sil</button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        })
        .catch(err => {
            console.error(err);
            bildirimGoster("Rezervasyon listesi veritabanından çekilemedi!", "hata");
        });
}

// DELETE: Rezervasyon silme
function rezervasyonSil(id) {
    if (confirm(`#${id} nolu rezervasyonu silmek istediğine emin misin?`)) {
        fetch(`http://localhost:3000/api/rezervasyon-sil/${id}`, { method: "DELETE" })
        .then(response => response.json())
        .then(res => {
            bildirimGoster(res.message || "Başarıyla silindi!", "basari");
            rezervasyonlariGetir(); 
        })
        .catch(err => { bildirimGoster("Silme işlemi esnasında hata oluştu.", "hata"); });
    }
}

// Adet Kutusu Kilitleme/Açma Dinamik Yönetimi
function adetKutusunuYonet(cbElement) {
    const hizmetId = cbElement.value;
    const satir = cbElement.closest(".hizmet-satir-yeni");
    const adetInput = satir ? satir.querySelector(".admin-hizmet-adet") : null;
    
    if (adetInput) {
        adetInput.disabled = !cbElement.checked;
        if (!cbElement.checked) adetInput.value = 1;
    }
}

// UPDATE MODAL: Popup Açıldığında Eski Verileri ve Adetleri Tam Eşleştirme 
function modalAc(id, giris, cikis, kisi, alinanHizmetler) {
    document.getElementById("duzenleModal").style.display = "flex";
    document.getElementById("modalRezId").innerText = id;
    document.getElementById("duzenleRezId").value = id;
    document.getElementById("duzenleGiris").value = giris;
    document.getElementById("duzenleCikis").value = cikis;
    document.getElementById("duzenleKisi").value = kisi;

    const cbs = document.querySelectorAll(".hizmet-satir-yeni .admin-hizmet-cb");
    const adets = document.querySelectorAll(".hizmet-satir-yeni .admin-hizmet-adet");
    
    cbs.forEach(cb => cb.checked = false);
    adets.forEach(input => { input.value = 1; input.disabled = true; });

    if (alinanHizmetler && alinanHizmetler !== "Yok") {
        cbs.forEach(cb => {
            const hizmetIsmi = cb.getAttribute("data-isim");
            
            if (hizmetIsmi && alinanHizmetler.includes(hizmetIsmi)) {
                cb.checked = true;
                const satir = cb.closest(".hizmet-satir-yeni");
                const adetInput = satir ? satir.querySelector(".admin-hizmet-adet") : null;
                
                if (adetInput) {
                    adetInput.disabled = false; 
                    
                    const regex = new RegExp(hizmetIsmi + '\\s*\\((\\d+)\\s*Adet\\)');
                    const match = alinanHizmetler.match(regex);
                    if (match && match[1]) {
                        adetInput.value = match[1]; 
                    }
                }
            }
        });
    }
}

// UPDATE POST: Güncel Bilgileri ve Adet Nesnelerini Gönderme
function rezervasyonGuncelle(event) {
    event.preventDefault();
    
    const id = document.getElementById("duzenleRezId").value;
    
    // HTML'in neresinde olursa olsun işaretli olan tüm checkbox'ları yakala
    const secilenCbler = document.querySelectorAll(".admin-hizmet-cb:checked");
    const guncelHizmetListesi = [];

    secilenCbler.forEach(cb => {
        const hizmetId = parseInt(cb.value);
        
        // Sadece o hizmetin ID'sine sahip olan adet kutusunu doğrudan sayfada ara
        const adetInput = document.querySelector(`.admin-hizmet-adet[data-hizmet-id="${hizmetId}"]`);
        
        // Eğer kutu varsa içindeki sayıyı al, yoksa 1 say
        const canliAdet = adetInput ? parseInt(adetInput.value) : 1;

        guncelHizmetListesi.push({
            id: hizmetId,
            adet: canliAdet
        });
    });

    const guncelVeri = {
        girisTarihi: document.getElementById("duzenleGiris").value,
        cikisTarihi: document.getElementById("duzenleCikis").value,
        kisiSayisi: document.getElementById("duzenleKisi").value,
        hizmetler: guncelHizmetListesi 
    };

    console.log("DİKKAT! Backend'e uçan veri paketi:", guncelVeri);

    fetch(`http://localhost:3000/api/rezervasyon-guncelle/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(guncelVeri)
    })
    .then(response => response.json())
    .then(res => {
        bildirimGoster(res.message || "Başarıyla güncellendi!", "basari");
        modalKapat();
        rezervasyonlariGetir(); // Tabloyu yenile
    })
    .catch(err => {
        console.error(err);
        bildirimGoster("Güncelleme yapılırken hata çıktı.", "hata");
    });
}

// CUSTOM QUERY: Özel SQL Sorgu Konsolu
function ozelSorguCalistir() {
    const sorguMetni = document.getElementById("ozelSorguInput").value.trim();
    if (!sorguMetni) { alert("Kutuya önce bir SQL komutu yazınız."); return; }

    fetch("http://localhost:3000/api/ozel-sorgu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sqlSorgusu: sorguMetni })
    })
    .then(response => response.json())
    .then(data => {
        const wrapper = document.getElementById("sorguSonucWrapper");
        const thead = document.getElementById("ozelSorguThead");
        const tbody = document.getElementById("ozelSorguTbody");
        thead.innerHTML = ""; tbody.innerHTML = "";

        if (data.error) {
            wrapper.style.display = "block";
            tbody.innerHTML = `<tr><td style="color:red; font-family:monospace; font-weight:bold;">SQL Hatası: ${data.error}</td></tr>`;
            return;
        }
        if (!Array.isArray(data) || data.length === 0) {
            wrapper.style.display = "block";
            tbody.innerHTML = `<tr><td style="color:#2ecc71; font-weight:bold;">Komut başarıyla çalıştırıldı.</td></tr>`;
            return;
        }
        wrapper.style.display = "block";
        const basliklar = Object.keys(data[0]);
        const thr = document.createElement("tr");
        basliklar.forEach(baslik => {
            const th = document.createElement("th"); th.innerText = baslik; thr.appendChild(th);
        });
        thead.appendChild(thr);
        data.forEach(satir => {
            const tr = document.createElement("tr");
            basliklar.forEach(baslik => {
                const td = document.createElement("td");
                td.innerText = satir[baslik] !== null ? satir[baslik] : "NULL";
                tr.appendChild(td);
            });
            tbody.appendChild(tr);
        });
    })
    .catch(err => { alert("Konsol bağlantısında beklenmedik bir hata oluştu."); });
}