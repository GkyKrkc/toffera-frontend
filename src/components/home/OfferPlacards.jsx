// ─────────────────────────────────────────────────────────────
// OfferPlacards.jsx
// "Şehrine Göre Keşfet" harita panelinin (bkz. CityDemandMap.jsx) ARKASINDAN
// yukarı doğru (sayfanın header'ına doğru) çıkıp geri inen, renkli "teklif
// pankartları" (300₺, 500₺, Kabul, Red gibi) — 2026-09-02, Gökay: "harita
// panelinin arka tarafından sayfanın headerına doğru, renkli renkli teklif
// pankartları çıkıp gösterip tekrar aşağı inecek, 300, 500, kabul, red gibi
// teklif pankartları belirli sürelerde çıkıp tekrar geri inecek, sanki
// insan kaldırmış gibi, asimetrik olarak kalkıp inebilirler yani gösterilip
// çekilebilir, kimisinin eğim açısı 30 kimisinin 45 kimisinin 50 gibi,
// teklif pankartı, t şeklinde yani üst tarafta yazı yazılan alan alt
// tarafta çubuk görünümü, ve talep butonu yerine gidip geldikten sonra
// çıkacak, sonra belirli aralıklarla tekrar edecek".
//
// Tasarım kararları:
//   - "Arka taraftan çıkma" GERÇEK bir DOM/stacking-context numarasıyla
//     sağlanıyor: bu bileşen, CityDemandMap.jsx'te harita panelinin (opak
//     `bg-gray-100` arka planlı kart) HEMEN ÖNCESİNDE, AYNI `relative` dış
//     sarmalayıcı içinde, panelden DAHA DÜŞÜK bir z-index'te KARDEŞ olarak
//     render ediliyor. Pankart panelin dikey sınırları İÇİNDEYKEN panelin
//     opak arka planı onu KAPATIYOR (gerçekten "arkada" duruyor); yukarı
//     çıkıp panelin ÜST kenarını AŞINCA artık panelin dışındaki boş alanda
//     olduğu için görünür oluyor.
//
// Revizyon 2-3 (2026-09-02, "pankartlar gözükmüyor" — iki ayrı kök sebep,
//   ölçüm hatası + panelin toplam yüksekliğine göre astronomik mesafe)
//   sonucunda: pankartlar panelin ÜST kenarından (`top-0`) konumlanıyor,
//   dinlenirken PLACARD_HIDE (110px) kadar İÇERİDE (aşağıda) duruyor,
//   çıkışta ise SADECE kendi `clearance`'ı kadar üst kenarı aşıyor — bu
//   mesafe panelin BOYUTUNDAN TAMAMEN BAĞIMSIZ (bkz. HomePage.jsx'teki
//   ayrı `overflow` düzeltmeleri de bu özelliğin GÖRÜNMESİ için gerekliydi).
//
// Revizyon 4 (2026-09-02, Gökay: "çubukların tam boyu geçmesin, kiralık/
//   satılık/takas ekle, Kabul :) / Red :( yap, eğim en fazla 35°") —
//   `clearance` 35-55px'e düşürüldü, tilt ±35°'ye sınırlandı, 3 yeni pankart
//   (Kiralık/Satılık/Takas) eklendi, metinler güncellendi. (Revizyon 5'te
//   `clearance` mantığı YENİDEN ele alındı, bkz. aşağı — rotasyonun sapın
//   görünürlüğünü nasıl etkilediği ilk seferde tam doğru hesaplanmamıştı.)
//
// Revizyon 5 (2026-09-02, Gökay: "animasyon başlamadan önce üst kısımları
//   hafiften gözüküyor, bu hoş olmuyor; bazıları çok iç içe çıkıyor,
//   aralarında mesafe olsun; bazıları yarım çıkıyor — pankart TAMAMİYLE,
//   çubuk ise %100'e yakın (bazılarında %75-90) görünmeli") — İKİ AYRI KÖK
//   SEBEP bulundu ve düzeltildi:
//   1) "Animasyondan ÖNCE hafiften görünme" — bu, QuickCreateButtons.jsx'teki
//      Revizyon 20'de bulunan KÖK SEBEBİN BİREBİR AYNISI: `animation`
//      shorthand'inde `animation-delay` VARDI ama `fill-mode`
//      BELİRTİLMEMİŞTİ. CSS'te bir animasyonun `delay` süresi boyunca,
//      fill-mode `backwards`/`both` OLMADAN, eleman DOĞAL/animasyonsuz
//      haliyle (yani HİÇBİR transform UYGULANMADAN, `top:0`'da ÇIPLAK)
//      render edilir — pankartlar ilk ~5 saniye (BASE_DELAY) boyunca
//      PLACARD_HIDE'a HİÇ İNMEDEN panelin en üstünde duruyordu. `backwards`
//      eklenince (bkz. aşağıdaki `.offerPlacardRise` çağrısı) her pankart
//      kendi gecikmesi boyunca da animasyonun %0 karesindeki (gizli) halini
//      kullanıyor. Bu düzeltme "bazıları çok iç içe çıkıyor" şikayetinin de
//      BÜYÜK KISMINI çözdü — eskiden TÜM pankartlar (9'u da) sürekli aynı
//      anda, gecikmeleri bitene kadar üst üste görünüyordu.
//   2) "Pankart tam, çubuk %75-100 görünmeli" — Revizyon 4'teki `clearance`
//      hesabı rotasyonu YOK SAYMIŞTI (sanki hiç eğik değillermiş gibi sabit
//      bir değer aralığı seçilmişti). Gerçekte, rotasyon (`tilt` derecesiyle
//      `bottom center` etrafında dönme) sapın EKRANDAKİ dikey izdüşümünü
//      `cos(tilt)` kadar KISALTIYOR — yani AYNI `clearance` değeri, daha
//      eğik bir pankartta sapın DAHA AZ bir kısmını görünür kılıyordu (bu
//      da "bazıları yarım çıkıyor" şikayetinin kök sebebiydi). Düzeltme:
//      her pankartın `clearance`'ı artık KENDİ `tilt` açısına göre AYRI AYRI
//      hesaplandı — formül: rozet yüksekliği (~26px) + sap uzunluğu (40px)
//      × cos(tilt) × hedeflenen görünürlük oranı (F, 0.75-1.0 arası,
//      asimetri için değişken) + rozet payı. F=1.0 olan öğelerde sapın ALT
//      UCU (elin olduğu nokta) TAM çizgide, F<1 olanlarda birkaç piksel
//      altında/gizli kalıyor — rozet HER ZAMAN (F değerinden bağımsız,
//      formülün kendisi garanti ediyor) %100 görünür.
//   - Gecikmeler (`delay`) de 0.5s'lik dar aralıktan 1.2s'lik aralığa
//     ÇIKARILDI — komşu (sol/sağ) pankartların "çıkış pencereleri" artık
//     daha az çakışıyor, ekstra bir nefes/mesafe hissi katıyor.
//
// Revizyon 6 (2026-09-02, Gökay: "hepsi açısal olarak eğimli çıkıyor,
//   bazıları düz de çıkabilir") — 3 pankart ("Kiralık", "Satılık", "Takas")
//   artık `tilt: 0` — DÜZ (eğimsiz) çıkıyor, diğer 6'sı eğimli kalmaya
//   devam ediyor. Düz olanlarda `cos(0)=1` olduğu için `clearance` formülü
//   sadeleşiyor: `clearance = 66 - 40*(1-F)`.
//
// Revizyon 7 (2026-09-02) — Gökay önce QuickCreateButtons.jsx'e butonun
//   yolculuğuna eşlik eden bir "tanıtım yazısı" koreografisi ekletmiş,
//   pankartların ilk çıkışını o koreografi bitene kadar (BASE_DELAY=11.0s)
//   ERTELETMİŞTİ (bkz. o dosyanın o zamanki Revizyon 31 notu) — ama hemen
//   ardından o yazı koreografisini TAMAMEN GERİ ALIP yerine BAĞIMSIZ bir
//   `HeroBanner.jsx` bileşeni ekletti (bkz. QuickCreateButtons.jsx Revizyon
//   32). Artık korunması gereken bir "yazı sönene kadar bekle" şartı
//   OLMADIĞI için `BASE_DELAY` ESKİ değerine (4.9s) GERİ DÖNDÜRÜLDÜ.
//
// Revizyon 8-9 (2026-09-02) — Gökay yazı koreografisini bir süre daha
//   QuickCreateButtons.jsx'e (2 parçalı, ~5.2s'lik uzatılmış yolculuk)
//   taşımış, BASE_DELAY'i 11.6s'e erteletmişti — sonra "bunu harita
//   panelinin içine ama en üstte gelecek şekilde bırak" diyerek metni
//   TAMAMEN BAĞIMSIZ, her zaman görünen bir bileşene (`IntroTextAnimation.
//   jsx`, CityDemandMap.jsx'in en üstünde) taşıdı — bkz. QuickCreateButtons.
//   jsx'in Revizyon 35 notu (buton yolculuğu da ESKİ/orijinal 3.4s'lik
//   süresine geri döndü). Artık korunması gereken bir "yazı bitene kadar
//   bekle" şartı OLMADIĞI için `BASE_DELAY` YİNE ESKİ değerine (4.9s) GERİ
//   DÖNDÜRÜLDÜ.
// ─────────────────────────────────────────────────────────────
// 2026-11-13, Gökay: "pankart animasyonlarını tasarıma uygun hale getirelim" — eski
// çok renkli (mavi/mor/yeşil/pembe…) pankartlar sitenin sarı-siyah-arduvaz düzenine
// çevrildi: 4 stil sırayla (sarı/siyah yazı, arduvaz/beyaz, siyah/sarı, beyaz/siyah).
// Konum, eğim, süre ve gecikmeler (hareket) aynı.
const STYLES = {
    yellow: "bg-brand text-ink",
    slate:  "bg-header text-white",
    ink:    "bg-ink text-brand",
    white:  "bg-white text-ink ring-1 ring-gray-200",
}
const PLACARDS = [
    { text: "300₺",    bg: STYLES.yellow, left: "3%",  tilt: -25, clearance: 61, duration: 7.2, delay: 0.0 },
    { text: "Kiralık",  bg: STYLES.slate,  left: "14%", tilt: 0,   clearance: 60, duration: 8.0, delay: 1.2 },
    { text: "Kabul :)", bg: STYLES.ink,    left: "25%", tilt: -32, clearance: 66, duration: 7.8, delay: 2.4 },
    { text: "500₺",    bg: STYLES.white,  left: "36%", tilt: 28,  clearance: 57, duration: 6.9, delay: 3.6 },
    { text: "Satılık",  bg: STYLES.yellow, left: "47%", tilt: 0,   clearance: 63, duration: 8.6, delay: 4.8 },
    { text: "Red :(",  bg: STYLES.slate,  left: "58%", tilt: 35,  clearance: 66, duration: 7.4, delay: 6.0 },
    { text: "750₺",    bg: STYLES.ink,    left: "69%", tilt: -30, clearance: 61, duration: 9.1, delay: 7.2 },
    { text: "Takas",    bg: STYLES.white,  left: "80%", tilt: 0,   clearance: 58, duration: 7.7, delay: 8.4 },
    { text: "1.250₺",  bg: STYLES.yellow, left: "91%", tilt: -35, clearance: 59, duration: 8.3, delay: 9.6 },
]

// bkz. dosya başı Revizyon 9 notu — QuickCreateButtons.jsx'teki "Talep
// Asistanı" etiketinin belirme anıyla (giriş+yolculuk ≈ 4.7s) senkronize,
// birkaç yüz ms sonrası.
// 2026-10-07: artık varsayılan — CityDemandMap `baseDelay` prop'uyla
// IntroSlogans.jsx sloganlarının bitişine göre (ya da oturumda sloganlar
// zaten oynadıysa kısa bir gecikmeyle) veriyor.
const BASE_DELAY = 4.9
// Dinlenme konumunda pankartın panelin ÜST kenarının ne kadar İÇİNDE
// (aşağısında) durduğu. Pankartın kendi (rotasyon dahil en geniş) dikey
// izdüşümünden BÜYÜK tutuldu ki en eğik (35°) varyant bile dinlenirken TAM
// olarak panelin içinde/gizli kalsın.
const PLACARD_HIDE = 110

// `once` modunda bir turun süresi (sn, baseDelay HARİÇ): son pankart tamamen
// inene kadar — her pankart keyframes'in %84'ünde gizli konuma dönüyor.
// CityDemandMap sloganlar → pankartlar döngüsünü bununla kuruyor.
export const PLACARDS_ROUND_S = Math.max(...PLACARDS.map(p => p.delay + p.duration * 0.84))

// once (2026-10-07): pankartlar sonsuz değil BİR kez kalkıp iner — fill-mode
// `both`, böylece bitişte de son karedeki gizli konumda kalırlar (yalnız
// `backwards` olsaydı animasyon bitince çıplak/görünür hale dönerlerdi).
export default function OfferPlacards({ baseDelay = BASE_DELAY, once = false }) {
    return (
        <div className="absolute inset-0 pointer-events-none" style={{ overflow: "visible" }}>
            <style>{`
                @keyframes offerPlacardRise {
                    0%, 40%   { transform: translateY(${PLACARD_HIDE}px); }
                    52%, 72%  { transform: translateY(var(--rise)); }
                    84%, 100% { transform: translateY(${PLACARD_HIDE}px); }
                }
            `}</style>
            {PLACARDS.map((p, i) => (
                <div
                    key={i}
                    className="absolute top-0"
                    style={{
                        left: p.left,
                        "--rise": `-${p.clearance}px`,
                        // 2026-09-02, Gökay: "animasyon başlamadan önce üst
                        // kısımları hafiften gözüküyor" — bkz. dosya başı
                        // Revizyon 5 notu. `backwards` EKLENDİ: gecikme (delay)
                        // süresi boyunca da %0 karesindeki (PLACARD_HIDE kadar
                        // aşağıda/gizli) hali kullanılıyor, artık ÇIPLAK
                        // (transform'suz) render EDİLMİYOR.
                        animation: `offerPlacardRise ${p.duration}s ease-in-out ${baseDelay + p.delay}s ${once ? "1 both" : "infinite backwards"}`,
                    }}
                >
                    <div
                        className="flex flex-col items-center"
                        style={{ transform: `rotate(${p.tilt}deg)`, transformOrigin: "bottom center" }}
                    >
                        <div className={`${p.bg} text-label font-extrabold px-3 py-1.5 rounded-md shadow-lg whitespace-nowrap`}>
                            {p.text}
                        </div>
                        <div className="w-[3px] h-10 bg-header/60 rounded-full" />
                    </div>
                </div>
            ))}
        </div>
    )
}
