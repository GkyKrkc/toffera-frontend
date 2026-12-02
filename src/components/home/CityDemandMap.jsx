// ─────────────────────────────────────────────────────────────
// CityDemandMap.jsx — "Şehrine Göre Keşfet"
// Anasayfa, filtre kutusu ile Talepler listesi ARASINA (bkz. HomePage.jsx)
// yerleştirilen Türkiye haritası — Gökay'ın 2026-08-19 talebi.
//
// turkey-map-react zaten "Galeri/Emlakçı Bul" haritası (DealersMapPage.jsx)
// için yüklüydü, burada AYNI, kanıtlanmış deseniyle YENİDEN KULLANILIYOR —
// yeni bir bağımlılık YOK.
//
// Revizyon 4 (2026-08-19/20, Gökay geri bildirimi):
//   - Başlık ("Şehrine Göre Keşfet"), alt metin ve sabit "İl — X talep"
//     etiketi TAMAMEN kaldırıldı.
//   - İl adı artık sabit bir kutuda DEĞİL, fare imlecini takip eden özel
//     bir tooltip ile beliriyor (bkz. Revizyon 5).
//
// Revizyon 5 (2026-08-20, Gökay geri bildirimi):
//   - Kütüphanenin kendi `showTooltip`'i (SADECE düz metin destekliyor,
//     bkz. kütüphane kaynağı) KALDIRILDI, yerine kendi elle yazdığımız,
//     fareyi takip eden, daha büyük/kare, şeffaf arka planlı bir tooltip
//     eklendi — içinde il başına 3 gerçek metrik gösteriyor: toplam
//     (aktif) talep sayısı, bugün eklenen, bugün tamamlanan.
//
// Revizyon 6 (2026-08-20, Gökay: "dairesel grafikleri 70 px kadar daha
//   haritaya yaklaştıralım") — harita sarmalayıcısına -mt-[70px] eklendi
//   (Revizyon 9'da, o sıradaki üst içerik kaldırılınca bu hack de kaldırıldı).
//
// Revizyon 7 (2026-08-20, Gökay geri bildirimi):
//   - Dairesel istatistikler artık haritanın ALTINDA — %20 daha büyük
//     (w-10→w-12, stroke 3→3.6), etiketleri artık tek satıra sığacak
//     şekilde (br yok, whitespace-nowrap), ve satır artık ortalanmış
//     gap'ler yerine GRID ile tam genişliğe (full width) yayılıyor.
//   - hoveredCity/cityStats artık bu bileşenin KENDİ state'i DEĞİL,
//     HomePage.jsx'ten prop olarak geliyor (lifted state) — çünkü
//     Gökay'ın isteğiyle anasayfanın SOL sütunundaki "kategori menüsü"
//     (CategoryTree.jsx) kaldırılıp yerine, bu haritanın hover durumunu
//     yansıtan CityStatsSidePanel.jsx geldi (bkz. HomePage.jsx) — iki
//     bileşenin AYNI veriyi göstermesi gerekiyor.
//
// Revizyon 8 (2026-08-20, Gökay: "tooltipi kaldıralım artık buna gerek
//   kalmadı ... harita altındaki grafikler 40 px kadar yukarı al"):
//   - Fareyi takip eden özel tooltip (Revizyon 5) TAMAMEN kaldırıldı —
//     aynı 3 metrik artık zaten CityStatsSidePanel.jsx'te (sol sütun,
//     hover ile canlı güncelleniyor) gösteriliyor, tooltip GEREKSİZ
//     tekrar haline gelmişti. Harita artık sadece onHover/onClick
//     tetikliyor, kendi üzerinde hiçbir overlay render ETMİYOR.
//   - Haritayla altındaki dairesel istatistikler arasındaki boşluk
//     daraltıldı (-mt-[24px], önceki mt-4'ten net ~40px daha yakın).
//
// Revizyon 9 (2026-08-20, Gökay: "harita üzerindeki almak istiyorum ve
//   satmak istiyorum butonlarını kaldır bunun yerine resmdeki gibi sol
//   tarafa ikonlu şık bir buton yap"):
//   - Haritanın ÜSTÜNDEKİ "Almak İstiyorum" / "Satmak İstiyorum" butonları
//     + açılır kategori şeridi TAMAMEN kaldırıldı — yerlerine anasayfanın
//     SOL sütununda (bkz. HomePage.jsx) "Emlak Talebi Oluştur" / "Araç
//     Talebi Oluştur" adında, dairesel ikonlu iki kısayol butonu geldi
//     (bkz. QuickCreateButtons.jsx). Bu bileşen artık SADECE haritayı ve
//     altındaki dairesel istatistikleri render ediyor — -mt-[70px] hack'i
//     de (üstte artık hiçbir şey kalmadığı için) kaldırıldı.
//
// Revizyon 10 (2026-08-20, Gökay: "haritadaki il kullanıcı adres iline
//   göre seçili göster, yani kullanıcı malatyalıysa harita üzerinde
//   malatyayı maus üzerine geldiğinde ki gibi aktif olarak göster"):
//   - Kullanıcının varsayılan adresindeki il (useAuth().user.addresses,
//     is_default=true olan — yoksa addresses[0]), sayfa yüklenir
//     yüklenmez, HİÇ hover edilmeden hover rengiyle (#facc15) boyanıyor.
//   - turkey-map-react'in customStyle'ı TEK bir global idle/hover rengi
//     destekliyor, il başına özel renk YOK (bkz. kütüphane kaynağı —
//     önceki oturumlarda incelendi) — bu yüzden `cityWrapper` prop'u
//     kullanılıyor: kütüphane her ili render ederken bize kendi ürettiği
//     <g><path/></g> JSX'ini veriyor, biz SADECE kullanıcının iliyle
//     eşleşen elemanı cloneElement ile klonlayıp path'in başlangıç
//     fill'ini hoverColor yapıyoruz. Kütüphanenin kendi onMouseLeave'i
//     (fare ayrılınca fill'i GLOBAL idleColor'a sıfırlıyor) bu tek il
//     için EZİLİYOR (override) — aksi halde kullanıcı kendi iline
//     hover'layıp ayrılınca kalıcı vurgu kaybolurdu.
//
// Revizyon 11 (2026-08-20, Gökay: "harita altındaki grafikleri haritanın
//   üstüne al yukarıya al") — dairesel istatistikler tekrar haritanın
//   ÜSTÜNE taşındı (Revizyon 7'de altına alınmıştı). (Revizyon 12'de
//   TEKRAR eski yerine, haritanın ALTINA alındı.)
//
// Revizyon 12 (2026-08-20, Gökay: "grafikleri tekrar eski yerine al,
//   grafikler ile alttaki ilanlar arasına margin bottom en az 50 px'lik
//   bir mesafe koy") — dairesel istatistikler TEKRAR haritanın ALTINA
//   alındı (Revizyon 7/10'daki yerleşim). Bileşenin dış alt boşluğu
//   mb-[5px]'ten mb-[50px]'e çıkarıldı — HomePage.jsx'teki bu bileşenden
//   sonra gelen içerikle (artık kategori sekmeleri + Talepler listesi)
//   arasında en az 50px bırakılıyor.
//
// Revizyon 13 (2026-08-20, Gökay: "bir grafik daha ekle, yandaki
//   başlıkların altına küçük bir punto ile açıklama yaz, grafiği sağdan
//   ve soldan justify content between olsa, aralarında noktalı border
//   bırakabilirsin"):
//   - 5. bir istatistik eklendi: "Tamamlanan İşlem" (teal).
//   - Her başlığın altına küçük punto (text-[9px]) bir açıklama satırı
//     eklendi.
//   - Satır artık grid DEĞİL, flex justify-between — ilk öğe sola, son
//     öğe sağa tam yaslanıyor; aralarında (last:border-r-0 ile son
//     öğede kesilen) noktalı bir dikey ayraç var.
//
// Revizyon 14 (2026-08-20, Gökay: "dairesel grafik yazılarını grafiğin
//   altına al") — her öğenin içi artık YATAY (daire solda, yazı sağda)
//   DEĞİL, DİKEY: daire üstte, başlık + açıklama altında, ortalanmış.
//
// Revizyon 15 (2026-08-20, Gökay: "grafiklerin genişlikleri eşit olsun")
//   — her öğeye flex-1 eklendi, 5'i de satırı EŞİT paylaşıyor (öncesinde
//   genişlik içeriğe göre değişkendi, ör. "Tamamlanan İşlem" diğerlerinden
//   daha geniş görünüyordu).
//
// Revizyon 16 (2026-08-20, Gökay: "en sol ve en sağdaki itemin dış
//   tarafında kalan yer içinde noktasal border olsun") — ilk öğeye
//   border-l, son öğeye border-r eklendi; artık noktalı ayraçlar SADECE
//   öğeler arasında değil, satırın en solunda ve en sağında da var.
//
// Revizyon 17 (2026-08-30, Gökay: "bulunduğu şehir üzerinde mausla
//   geldiğimizde il üzerinde sağında solunda artık nereye uygun olacaksa
//   küçük bir pencere açılsa... üst ve alt hizaya sağa sola yakın
//   illerdeki küçük pencerenin sığma ve sağa sola kayma durumunu göz
//   ardı etme") — hover edilen ilin YANINA (sağ/sol, hangisi sığıyorsa),
//   3 istatistiği (Toplam Talep/Bugün Eklenen/Bugün Tamamlanan) gösteren
//   küçük bir pop-up eklendi. Konum, kütüphanenin PUBLIC onHover prop'u
//   sadece il ADI verdiği için (DOM/piksel erişimi yok — bkz.
//   node_modules/turkey-map-react/lib/index.d.ts), cityWrapper'daki <g>
//   elemanına EKLENEN kendi onMouseEnter/onMouseLeave handler'larımızla
//   (kütüphanenin kendi renk-değiştirme handler'ı ZİNCİRLENEREK, override
//   EDİLMEDEN) getBoundingClientRect() ile ölçülüyor. computeHoverPopupStyle
//   (dosya başı) sağda yer yoksa sola döner, üstten/alttan/soldan/sağdan
//   taşmayacak şekilde container sınırları içinde kelepçelenir (clamp) —
//   haritanın en kenarındaki iller (Edirne, Hakkâri, Şırnak vb.) için de
//   pop-up HER ZAMAN tam görünür kalır. CityStatsSidePanel'deki (haritanın
//   üstündeki yatay şerit) AYNI 3 metrik burada TEKRARLANIYOR ama BİLEREK
//   kaldırılmadı — o şerit "şu an odaklanılan il" için sabit/kalıcı bir
//   özet, bu pop-up ise faredeki ANLIK, ile bitişik geri bildirim; ikisi
//   birbirini gereksiz kılmıyor (Revizyon 8'deki "artık gereksiz tekrar"
//   durumundan farklı — o zamanki tooltip bu ikisinden HİÇBİRİ değildi).
//
// Revizyon 18 (2026-09-01, Gökay, referans ekran görüntüsü paylaşarak:
//   "haritayı biraz daha küçült ve resimdeki gibi sol tarafına cam
//   saydamlı butonlar bırak, yeşil renk yerine arka alanı hafif açık
//   renk gri yapabiliriz"):
//   - Bileşen artık YUVARLAK KÖŞELİ, AÇIK GRİ (bg-gray-100) bir "kart"
//     içinde — referans görüntüdeki koyu yeşil kart YERİNE (Gökay'ın
//     kendi isteğiyle) açık gri kullanıldı.
//   - Kartın SOLUNDA (mobilde ÜSTÜNDE): başlık ("Şehrine Göre Keşfet") +
//     alt açıklama + ALT ALTA 3 "cam saydamlı" (bg-white/60 + backdrop-blur
//     + yarı saydam beyaz kenarlık) buton — referans görüntüdeki
//     "Emlak Haritası / Vasıta Haritası / Drone Görünümü" YAPISAL fikri
//     (ikonlu, sağda ok işaretli, cam pill) kullanıldı, ama bu sitede
//     GERÇEKTEN VAR OLAN 3 hedefe bağlandı (referanstaki "yeniAi"/"Drone
//     Görünümü" bu sitenin kapsamında yok, uydurulmadı):
//       1) "Vitrin'i Keşfet"       → /vitrin (VitrinPage.jsx)
//       2) "Galeri / Emlakçı Bul"  → /galeri-emlakci-bul (DealersMapPage.jsx
//          — zaten "harita" temalı bir sayfa, referanstaki harita butonu
//          fikriyle en örtüşen gerçek özellik)
//       3) "Talep Pazaryeri"       → /market (MarketPage.jsx)
//   - Harita artık kartın SAĞINDA (mobilde altında), `max-w-[560px]` ile
//     küçültüldü — önceden container'ın TAM genişliğini kaplıyordu.
//   - Dairesel istatistik şeridi (formatCount vb.) BİLEREK kartın DIŞINDA,
//     eskisi gibi tam genişlikte bırakıldı — referans görüntüde bu şerit
//     YOK, kapsam dışıydı, gereksiz risk almamak için dokunulmadı.
//
// Revizyon 19 (2026-09-01, Gökay: "'Şehrine Göre Keşfet / Haritadan bir
//   ile tıkla, o ildeki talepleri gör' yazısını haritanın üzerine boylu
//   boyunca güzel bir şekilde sığdır, haritanın sol tarafındaki butonları
//   biraz daha küçült ve genişliklerini %30 azalt"):
//   - Başlık + alt açıklama artık SOL sütunda DEĞİL — haritanın KENDİ
//     `relative` sarmalayıcısı İÇİNDE, `absolute top-0 inset-x-0` ile
//     haritanın ÜST KENARI boyunca (tam genişliğinde) oturuyor.
//     `pointer-events-none`: metin, altındaki illerin hover/tıklama
//     davranışını ENGELLEMİYOR. Okunabilirlik için yarı saydam beyaz
//     `drop-shadow` (metnin ARKASINDA hafif bir parlama) eklendi — haritanın
//     kendi (gri/sarı) il renklerinin üzerinde de metin net kalıyor.
//   - Sol sütundaki 3 cam buton (GlassLinkButton) küçültüldü (ikon
//     kutusu 9→6, ikon 17→12, yazı 13px→10.5px, dolgu azaldı) VE sütun
//     genişliği %30 azaltıldı: 240px (w-60) → 168px (w-[168px]).
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef, useCallback, cloneElement } from "react"
import { useNavigate } from "react-router-dom"
import TurkeyMap from "turkey-map-react"
import { MapPin, Sparkles, Building2, ShoppingBag, ArrowRight } from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import api from "@/lib/axios"
import { normalizeProvinceName } from "@/lib/provinceNames"
import OfferPlacards, { PLACARDS_ROUND_S } from "@/components/home/OfferPlacards"
import IntroSlogans, { introTotalS } from "@/components/home/IntroSlogans"
import useSlogans from "@/hooks/useSlogans"
import VitrinStrip from "@/components/home/VitrinStrip.jsx"
import { MapPings, MapExtras, MiniBars, MiniLine, AgentStack, AppDownloadCard, RingIcon, MAP_DEMO, DEMO_PULSE, DEMO_CITIES } from "@/components/home/MapLive.jsx"

// 2026-09-01, Gökay bir "buton tasarımları" showcase HTML'i yükleyip
// "seçenek 1 deki menüleri harita panelindeki sol taraftaki menülere
// uyarla, tasarımı ve style yapısını aynen al, ölçeklendir ve bizim
// sisteme uygula" dedi — showcase'in "Seçenek 1" varyantındaki buton
// deseni (beyaz kart, sol tarafta renkli ikon KUTUSU, ortada
// başlık+alt açıklama, sağda dairesel ok rozeti, hover'da kenarlık+ikon
// renginin canlanması) buraya taşındı. Renkler showcase'teki amber/red/
// cyan'a DEĞİL, bu sayfada ZATEN kurulu olan buton-renk eşleşmesine
// (indigo/purple/teal) sadık kalındı — sadece GÖRSEL KALIP showcase'ten
// alındı, renk ataması korundu.
//
// Revizyon (2026-09-01, Gökay ilk uyarlamayı BEĞENMEDİ, showcase'in TAM
// ÖLÇEKLİ ekran görüntüsünü paylaşıp "ya şöyle şık bir tasarım yap"
// dedi): İlk deneme 168px'lik dar sütuna aşırı sıkıştırılmıştı (alt
// açıklama YOKTU, ikon kutusu 32px'e kadar küçülmüştü) — showcase'in asıl
// "şıklığı" o BOŞLUK/nefes alanından geliyordu. Bu yüzden:
//   - Sol sütun genişliği 168px → 220px'e ÇIKARILDI (haritadan çalınan
//     alan makul tutuldu, showcase'teki ~460px'e kadar büyütülmedi).
//   - Alt açıklama satırı GERİ GELDİ — bizim 3 butonumuz (Emlak/Vasıta
//     Haritası değil) için ANLAMLI, gerçek kısa açıklamalar yazıldı
//     (showcase'teki metinler BİREBİR kopyalanmadı, çünkü o metinler
//     Emlak/Vasıta'ya özgüydü, bizim butonlarımız farklı hedeflere gidiyor).
//   - İkon kutusu 32px→40px, ok rozeti 24px→32px, dolgu p-2.5→p-3
//     büyütüldü — showcase'teki oranlara daha yakın.
//
// Revizyon (2026-09-01, Gökay: "buton yüksekliklerini biraz daha küçült,
//   ince ve uzun olsun, haritanın sol tarafında kalan boşluğu full width
//   doldursun"):
//   - Kök sebep: harita sarmalayıcısı `md:justify-end` ile kendi flex-1
//     bölgesinin SAĞINA yaslanıyordu — bölge genişliği haritanın
//     max-w-[580px]'inden fazla olduğunda (geniş ekranlarda), buton
//     sütunu İLE haritanın SOL kenarı arasında BOŞ bir aralık oluşuyordu.
//     `md:justify-start`'a çevrildi — harita artık buton sütununun HEMEN
//     yanına yapışıyor, taşan boşluk varsa artık kartın SAĞ ucunda kalıyor
//     (ortadaki boşluktan çok daha doğal).
//   - Buton dolgusu p-3 (dört yönlü) → py-2 px-3 (SADECE dikey azaldı,
//     yatay aynı kaldı) — "ince" (kısa) ama "uzun" (yatayda geniş) hissi.
//   - Sol sütun 220px → 260px genişletildi — butonlar artık kendi
//     sütunlarının TAM genişliğini (w-full zaten vardı) daha büyük bir
//     alanda dolduruyor.
//   - İkon kutusu 40px→32px, ok rozeti 32px→24px, başlık/alt açıklama
//     puntoları da orantılı küçüldü (13px→12px / 10px→9px) — daha kompakt.
//
// Revizyon (2026-09-01, Gökay: "butonların arka alanlarını gölgeli
//   yapma, talep ekleme butonunu harita panelinin sağ üst köşesine
//   bırak, ona tıklandığında harita içinde, harita paneli boyunca perde
//   efekti ile soldan sağa doğru sadece harita paneli başka bir renge
//   bürünsün ve içinde bir form sayfası açılsın" — netleştirme sorusunda
//   "panel içinde SADECE kategori seçimi, tıklayınca gerçek talep
//   oluşturma sayfasına yönlendir" seçeneği onaylandı):
//   - GlassLinkButton'ın `shadow-sm hover:shadow-md`'si kaldırıldı — artık
//     tamamen düz (sadece kenarlık ile ayrışıyor).
//   - QuickCreateButtons ("+" FAB) artık sol buton sütununun ALTINDA
//     DEĞİL — kartın (harita paneli) SAĞ ÜST köşesinde, `absolute`.
//     Kendi eski "aşağı açılan kategori listesi" davranışı TAMAMEN
//     KALDIRILDI (bkz. o dosyanın kendi Revizyon notu) — artık SADECE bir
//     tetikleyici, "açık/kapalı" durumu ve tıklama BURADAN (CityDemandMap)
//     yönetiliyor, çünkü perde efekti haritanın KENDİ alanını kaplaması
//     gerekiyor.
//   - `showCreatePanel` state'i açıkken, haritanın kendi `relative`
//     sarmalayıcısının (mapWrapRef) İÇİNDE, `clip-path: inset()` ile
//     SOLDAN SAĞA açılan bir "perde" (indigo→purple gradyan) haritanın
//     ÜZERİNİ kaplıyor — `transform: scaleX` DEĞİL `clip-path` kullanıldı,
//     çünkü scale içerideki kategori kartlarını da orantısız SIKIŞTIRIP
//     gerdirirdi, clip-path SADECE görünürlük maskesi, distorsiyon yok.
//   - Perde içinde GERÇEK kök kategoriler (aynı GET /categories, aynı
//     fieldIconComponent — QuickCreateButtons.jsx/CategoryTree.jsx'teki
//     AYNI kaynak) 2 sütunlu bir grid'de beliriyor; birine tıklamak
//     GERÇEK talep oluşturma sayfasına (/demands/create/...) yönlendiriyor
//     (aynı form_component→hedef mantığı, bkz. handleQuickCategoryClick).
//   - Sol buton sütunu (Vitrin'i Keşfet/Uzman Bul/Talep Pazaryeri) ve
//     harita ALTINDAKİ dairesel istatistikler bu perdeden ETKİLENMİYOR —
//     "SADECE harita paneli" isteği gereği kapsam SADECE mapWrapRef'in
//     kendi alanıyla sınırlı tutuldu.
//
// Revizyon (2026-09-02, Gökay: "harita panelindeki Talep butonunu olduğu
//   gibi oradan al ve sol taraf akordiyon menünün üst kısmına yerleştir"
//   → netleştirme sorusunda yön değiştirdi: "yerleşkesini değiştirelim,
//   bu butonu headerin altında yerleştirelim, hemen yan tarafında 'Almak
//   İstiyorum' diye bir yazı olsun, tıklandığında sağa doğru ana
//   kategoriler açılsın"):
//   - Yukarıdaki "perde" özelliği (bir önceki Revizyon) TAMAMEN BU
//     BİLEŞENDEN KALDIRILDI — QuickCreateButtons artık harita panelinde
//     DEĞİL, HomePage.jsx'te Header'ın hemen altında, "Almak İstiyorum"
//     etiketiyle birlikte, kendi sağa-açılan kategori listesiyle
//     KENDİ BAŞINA çalışan bağımsız bir bileşen (bkz. o dosyanın kendi
//     Revizyon notu). Bu yüzden showCreatePanel/quickCategories/
//     handleQuickCategoryClick state'i, getCategories/fieldIconComponent
//     import'ları VE Suspense import'u BURADAN TAMAMEN SİLİNDİ — hiçbiri
//     bu bileşende artık kullanılmıyor.
const BUTTON_COLORS = {
    indigo: { iconBg: 'bg-indigo-500', hoverBg: 'hover:bg-indigo-50/50', hoverBorder: 'hover:border-indigo-400', hoverText: 'group-hover:text-indigo-700', arrowHoverBg: 'group-hover:bg-indigo-500' },
    purple: { iconBg: 'bg-purple-500', hoverBg: 'hover:bg-purple-50/50', hoverBorder: 'hover:border-purple-400', hoverText: 'group-hover:text-purple-700', arrowHoverBg: 'group-hover:bg-brand' },
    teal: { iconBg: 'bg-teal-500', hoverBg: 'hover:bg-teal-50/50', hoverBorder: 'hover:border-teal-400', hoverText: 'group-hover:text-teal-700', arrowHoverBg: 'group-hover:bg-teal-500' },
}

function GlassLinkButton({ icon: Icon, color, label, subtitle, stat, chart, ring, onClick }) {
    const c = BUTTON_COLORS[color] || BUTTON_COLORS.indigo
    return (
        <button
            type="button"
            onClick={onClick}
            className={`w-full bg-white ${c.hoverBg} border border-gray-200 ${c.hoverBorder} rounded-2xl py-2 px-3 flex items-center justify-between gap-3 transition-all duration-300 group text-left`}
        >
            <span className="flex items-center gap-2.5 min-w-0">
                <RingIcon icon={Icon} color={ring?.color || "purple"} dash={ring?.dash ?? 80} delay={ring?.delay ?? 0} />
                <span className="min-w-0">
                    <span className={`block text-meta font-bold text-gray-900 ${c.hoverText} leading-tight transition-colors`}>{label}</span>
                    {stat
                        ? <span className="block text-label text-green-700 font-semibold leading-snug mt-0.5 truncate">{stat}</span>
                        : subtitle && <span className="block text-label text-gray-500 font-normal leading-snug mt-0.5">{subtitle}</span>}
                </span>
            </span>
            {chart || (
            <span className={`w-6 h-6 rounded-full bg-gray-100 ${c.arrowHoverBg} text-gray-500 group-hover:text-white flex items-center justify-center transition-all shrink-0`}>
                <ArrowRight size={11} className="group-hover:translate-x-0.5 transition-transform" />
            </span>
            )}
        </button>
    )
}

// 2026-08-30, Gökay isteği: "bulunduğu şehir üzerinde mausla geldiğimizde
// il üzerinde sağında solunda artık nereye uygun olacaksa küçük bir
// pencere açılsa... üst ve alt hizaya sağa sola yakın illerdeki küçük
// pencerenin sığma ve sağa sola kayma durumunu göz ardı etme" — hover
// popup'ının sabit varsayılan boyutu; gerçek DOM ölçümü yerine (flicker/
// karmaşıklık istemiyoruz) SABİT bir boyut varsayılıp konum matematiği
// buna göre yapılıyor — içerik (başlık + 3 istatistik satırı) bu boyuta
// zaten rahatça sığıyor.
const HOVER_POPUP_WIDTH = 216
const HOVER_POPUP_HEIGHT = 156
const HOVER_POPUP_GAP = 10

// Hover edilen ilin (SVG <g> elemanının) container'a göre dikdörtgeni +
// container'ın kendi boyutu verildiğinde, popup'ın sol/üst köşesini
// HESAPLAR: varsayılan sağa açılır, sağda yeterli yer yoksa (ya da soldaki
// yer sağdakinden fazlaysa) SOLA döner; dikeyde şehrin ORTASINA hizalanır
// ama üst/alt kenardan taşmayacak şekilde kelepçelenir (clamp) — haritanın
// en üstündeki/altındaki/en sağındaki/en solundaki iller (ör. Edirne,
// Hakkâri, Şırnak, Kırklareli) için de popup HER ZAMAN container'ın
// içinde tam görünür kalır.
function computeHoverPopupStyle(box) {
    if (!box) return null
    const { cityRect, containerWidth, containerHeight } = box
    const spaceRight = containerWidth - (cityRect.left + cityRect.width)
    const spaceLeft = cityRect.left
    const openRight = spaceRight >= HOVER_POPUP_WIDTH + HOVER_POPUP_GAP || spaceRight >= spaceLeft
    let left = openRight
        ? cityRect.left + cityRect.width + HOVER_POPUP_GAP
        : cityRect.left - HOVER_POPUP_WIDTH - HOVER_POPUP_GAP
    left = Math.max(4, Math.min(left, containerWidth - HOVER_POPUP_WIDTH - 4))

    let top = cityRect.top + cityRect.height / 2 - HOVER_POPUP_HEIGHT / 2
    top = Math.max(4, Math.min(top, containerHeight - HOVER_POPUP_HEIGHT - 4))

    return { left, top }
}

// Büyük sayıları kısaltır (1234 → "1.2K", 1234567 → "1.2M"), küçük
// sayıları olduğu gibi gösterir. 2026-08-21, Gökay: UX incelemesi —
// aşağıdaki 5 dairesel istatistik ÖNCEDEN sabit/kurgusal sayılardı
// ("1.2M", "4.5K", "24s", "%98", "8.5K" — hiçbir API'den gelmiyordu).
// Artık gerçek, backend'den hesaplanan değerler kullanılıyor (bkz.
// DemandStatsController::summary() — zaten vardı ama hiç çağrılmıyordu).
function formatCount(n) {
    if (n === null || n === undefined) return "—"
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M"
    if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K"
    return String(n)
}

// 2026-08-25, Gökay: "anasayfa arka planı çok sade, kurumsal yapıya uygun
// animasyonlu efektler" isteği — bu dairesel istatistikler zaten GERÇEK
// backend verisiydi (bkz. yukarıdaki 2026-08-21 notu) ama sayı ekrana bir
// anda "zıplayarak" geliyordu. target null/undefined iken (stats henüz
// gelmemişken) HİÇBİR ŞEY yapmıyor (display null kalır → formatCount "—"
// gösterir) — sadece gerçek bir sayı geldiğinde 0'dan o sayıya doğru
// sayıyor. prefers-reduced-motion tercih edenlerde animasyonsuz, direkt
// son değer gösterilir.
function useCountUp(target, duration = 900) {
    const [display, setDisplay] = useState(null)
    useEffect(() => {
        if (target === null || target === undefined) return
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
            setDisplay(target)
            return
        }
        let raf
        const start = performance.now()
        const tick = (now) => {
            const p = Math.min(1, (now - start) / duration)
            const eased = 1 - Math.pow(1 - p, 3)
            setDisplay(Math.round(target * eased))
            if (p < 1) raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(raf)
    }, [target, duration])
    return display
}

// 2026-11-10, Gökay: monokrom harita — açık gri zemin, talebi olan iller
// talep yoğunluğuna göre koyulaşan gri tonlarla (bkz. densityShade).
// 2026-11-17, Gökay "B'yi uygulayalım" (harita önerileri): talebi olmayan iller açık gri,
// talebi olan iller bir ton koyu (MAP_LIVE_COLOR); zemin noktalı + harita altında gölge (.tm-map).
const MAP_LIVE_COLOR = "#c4c9d1"
// 2026-11-17, Gökay: "tüm illerin rengi talep ili renginde olsun" — tek ton, koyu gri.
const MAP_IDLE_COLOR = MAP_LIVE_COLOR
const DENSITY_SHADES = ["#d1d5db", "#9ca3af", "#6b7280", "#4b5563", "#1f2937"]
const MAP_HOVER_COLOR = "#facc15"

// 2026-09-02, Gökay: "dairesel grafikleri ... tek tek ... döndür" isteği
// (bkz. aşağıdaki bileşenin içindeki Revizyon notu) — renk paleti eski
// 5'li yan yana satırdaki AYNI 5 renk (indigo/purple/green/orange/teal),
// sadece artık statIndex ile tek tek sırayla gösteriliyor.
const CIRCLE_STATS_COUNT = 5
const CIRCLE_STATS_COLORS = {
    indigo: { bar: 'text-indigo-500', text: 'text-indigo-700' },
    purple: { bar: 'text-purple-500', text: 'text-purple-700' },
    green: { bar: 'text-green-500', text: 'text-green-700' },
    orange: { bar: 'text-orange-500', text: 'text-orange-700' },
    teal: { bar: 'text-teal-500', text: 'text-teal-700' },
}

// 2026-09-01, Gökay: "türkiye haritasının... yükseklik kısmında top ve
// bottom padding değerini azalt sanırım ayarsızlık oradan kaynaklanıyor"
// — HAKLI ÇIKTI: kütüphanenin varsayılan viewBox'ı ({top:0, left:80,
// width:1050, height:585}) haritanın KENDİSİNİ değil, çok daha BÜYÜK bir
// tuvali kapsıyordu. node_modules/turkey-map-react/lib/data/index.js'teki
// 81 ilin path'lerini `svg-path-bbox` ile tarayıp gerçek sınırlarını
// ölçtük: X ekseninde 22→1029, Y ekseninde 144→587.
//
// İLK DENEMEMİZ (top:130, left:80, width:1050, height:470) HARİTAYI
// YARIM KESTİ — Gökay: "haritanın bir kısmı yarım çıktı". Sebebi
// kütüphanenin KENDİ İÇİNDEKİ bir isimlendirme tuzağı: render() içinde
// SVG'nin viewBox STRING'i `${top} ${left} ${width} ${height}` sırasıyla
// kuruluyor (bkz. lib/index.js, render metodu) — ama SVG'nin viewBox
// standardı `min-x min-y width height`'tir. Yani kütüphanede prop adı
// "top" aslında min-X'i, prop adı "left" aslında min-Y'yi belirliyor —
// isimler SVG ekseniyle TERS eşleşiyor! Bunu bilmeden `top`'u
// değiştirdiğimizde aslında X eksenini kaydırmış, batı illerini
// (Çanakkale/Ege) kesmiş olduk; Y ekseni (gerçek dikey boşluk sorunu) ise
// HİÇ değişmemişti.
//
// DOĞRUSU: dikey (Y) boşluğu düzeltmek için `left` (min-Y) ve `height`,
// yatay (X) için `top` (min-X) ve `width` kullanılmalı. Bu yüzden `top`/
// `width` DEFAULT DEĞERİNDE (0/1050) bırakıldı — yatayda hiçbir şeye
// dokunmuyoruz, o zaten land'i (22→1029) tam kapsıyordu, kesme riski yok.
// `left`/`height` land'in gerçek Y aralığını (144→587) sıkı sarıyor.
// Revizyon 24 (2026-09-01, Gökay: "top ve bottom kısmını biraz daha
// azalt") — pay 129/474 (~15 birim) → 139/453 (~5 birim) daraltıldı.
// Kesilme riski yok: bu değer, doğrulama için gerçek 81 il path verisiyle
// AYRI bir ortamda rasterize edilip görsel olarak kontrol edildi (aynı
// yöntem, bkz. bir önceki revizyonun "olmadı, yarım çıktı" hatasından
// sonraki doğrulama süreci).
// DİKKAT: turkey-map-react viewBox'ı "top left width height" sırasıyla yazar — yani `top` YATAY
// (x), `left` DİKEY (y) başlangıçtır. İl çizimleri x 22–1029, y 144–588 aralığında.
// 2026-11-17, Gökay: "harita biraz sola gelsin, yüksekliği küçülsün" — x 10'dan (sola yaslı,
// 12 birim pay), y 134–594 (alt/üst ~6 birim pay).
const MAP_VIEWBOX = { top: 10, left: 134, width: 1035, height: 460 }

// turkey-map-react'in onHover/onClick callback'i il adını KENDİ veri
// setindeki biçimiyle veriyor — bu, sistemin geri kalanının (useTurkiyeLocation
// → turkiyeapi.dev, features.il/ilce, kullanıcı adresleri) kullandığı RESMİ
// il ismiyle 80/81 ilde birebir aynı, TEK istisna "Hakkâri" (bkz.
// lib/provinceNames.js'teki not) — bu yüzden haritadan çıkan HER il adı
// normalizeProvinceName()'dan geçiriliyor, aşağıdaki 3 kullanım yerinde de
// (onHover, onClick, cityWrapper'daki "bu benim ilim mi" karşılaştırması).
export default function CityDemandMap({ hoveredCity = null, onHoverCity = () => {}, cityStats = {} }) {
    const navigate = useNavigate()
    const { user } = useAuth()

    // Kullanıcının varsayılan adresindeki il — bkz. dosya başı Revizyon 10
    // notu. Adres yoksa (misafir/adres girmemiş kullanıcı) null kalır,
    // harita normal (tamamen gri) görünür.
    const userCity = (user?.addresses?.find(a => a.is_default) || user?.addresses?.[0])?.city?.trim() || null

    // 2026-09-02, Gökay: "dairesel grafikleri geçici olarak kapatmıştık,
    // şimdi onları tek tek haritadaki butonların altında sırası ile
    // döndürmeni istiyorum, önce birinci sıradaki çıkacak, sonra 3 saniye
    // durup ikincisi gözükecek ... hoş bir efekt ile gözüküp kaybolsunlar"
    // — eski "5'i yan yana, hepsi aynı anda nefes alan" tasarımı (bkz.
    // aşağıdaki "Dairesel istatistikler" notu, ARTIK GEÇERSİZ) TAMAMEN
    // TERK EDİLDİ. Yerine: TEK bir dairesel istatistik alanı, her 3
    // saniyede bir bir SONRAKİ istatistiğe geçen, kendi fade+kaydırma
    // animasyonuyla (bkz. aşağıdaki statCycleFade keyframe) giriş/çıkış
    // yapan bir "carousel" — sol buton sütununun (Vitrin'i Keşfet/Uzman
    // Bul/Talep Pazaryeri) ALTINA yerleştirildi (bkz. JSX'teki yeni blok).
    const [statIndex, setStatIndex] = useState(0)
    useEffect(() => {
        const interval = setInterval(() => setStatIndex(i => (i + 1) % CIRCLE_STATS_COUNT), 3000)
        return () => clearInterval(interval)
    }, [])
    // Halkanın (SVG stroke-dasharray) 0'dan hedef değere DOLMA animasyonu —
    // eski progressState mantığıyla AYNI (mount/değişim + 100ms sonra
    // doldur), ama artık statIndex her değiştiğinde (yeni istatistiğe
    // geçildiğinde) TEKRAR tetikleniyor.
    const [ringFilled, setRingFilled] = useState(false)
    useEffect(() => {
        setRingFilled(false)
        const t = setTimeout(() => setRingFilled(true), 150)
        return () => clearTimeout(t)
    }, [statIndex])

    // Gerçek platform istatistikleri — bkz. dosya başındaki 2026-08-21 notu.
    const [stats, setStats] = useState(null)
    // 2026-11-10: harita paneli canlı verisi (mini grafikler + yeni talep baloncuğu).
    const [livePulse, setPulse] = useState(null)
    useEffect(() => { if (!MAP_DEMO) api.get("/demands/stats/pulse").then(r => setPulse(r.data)).catch(() => {}) }, [])
    const pulse = MAP_DEMO ? DEMO_PULSE : livePulse
    // İl talep sayısına göre gri ton (en çok talep olan il en koyu).
    const densityStats = MAP_DEMO ? DEMO_CITIES : cityStats
    const densityMax = Math.max(1, ...Object.values(densityStats || {}).map(v => v?.total ?? 0))
    // Yoğunluk tonlaması şimdilik kapalı (tek ton harita); açmak için true yap.
    const DENSITY_ON = false
    const densityShade = name => {
        if (!DENSITY_ON) return (densityStats?.[name]?.total ?? 0) > 0 ? MAP_LIVE_COLOR : null
        const n = densityStats?.[name]?.total ?? 0
        if (!n) return null
        return DENSITY_SHADES[Math.min(DENSITY_SHADES.length - 1, Math.floor((n / densityMax) * DENSITY_SHADES.length))]
    }
    useEffect(() => {
        api.get("/demands/stats/summary")
            .then(r => setStats(r.data))
            .catch(() => {})
    }, [])
    const completionRate = stats?.success_rate ? parseFloat(stats.success_rate) : 0
    const activeCount = useCountUp(stats?.active_demands ?? null)
    const agentsCount = useCountUp(stats?.total_agents ?? null)
    const completedCount = useCountUp(stats?.completed_demands ?? null)

    // Carousel'de sırayla dönen 5 istatistik — eski 5'li satırdaki AYNI
    // veri/etiketler (bkz. dosya başı Revizyon notu), sadece artık tek
    // dizi haline getirildi ki statIndex ile birini seçebilelim.
    const circleStats = [
        { key: 'active', value: formatCount(activeCount), dash: 85, color: 'indigo', label: 'Aktif Talep', desc: 'Türkiye genelinde' },
        { key: 'agents', value: formatCount(agentsCount), dash: 65, color: 'purple', label: 'Kayıtlı Uzman', desc: 'Onaylı galeri ve emlakçı' },
        { key: 'time', value: stats?.avg_offer_time ?? '—', dash: 90, color: 'green', label: 'Çözüm Süresi', desc: 'Ortalama yanıt' },
        { key: 'rate', value: stats?.success_rate ?? '—', dash: completionRate, color: 'orange', label: 'Tamamlanma Oranı', desc: 'Sonuçlanan talepler' },
        { key: 'completed', value: formatCount(completedCount), dash: 80, color: 'teal', label: 'Tamamlanan İşlem', desc: 'Başarıyla sonuçlanan' },
    ]
    // 2026-11-09 yayın öncesi: yeni sitede "Kayıtlı Uzman: 2" gibi küçük sayılar
    // güven vermiyor — eşik altındaki ve boş ("—") istatistikler gösterilmez.
    // Hiçbiri eşiği geçmezse sabit bir bilgi kutusu dönülür.
    const MIN_SHOWN = { active: 10, agents: 10, completed: 10 }
    const shownStats = stats ? circleStats.filter(s => {
        if (s.key === 'active') return (stats.active_demands ?? 0) >= MIN_SHOWN.active
        if (s.key === 'agents') return (stats.total_agents ?? 0) >= MIN_SHOWN.agents
        if (s.key === 'completed') return (stats.completed_demands ?? 0) >= MIN_SHOWN.completed
        if (s.key === 'rate' || s.key === 'time') return (stats.completed_demands ?? 0) >= MIN_SHOWN.completed && s.value !== '—'
        return s.value && s.value !== '—'
    }) : circleStats
    const statList = shownStats.length ? shownStats : [{ key: 'free', value: '₺0', dash: 100, color: 'green', label: 'Talep Ücreti', desc: 'Talep oluşturmak ücretsiz' }]
    const activeStat = statList[statIndex % statList.length]
    const activeStatColors = CIRCLE_STATS_COLORS[activeStat.color]

    // Hover pop-up — bkz. dosya başı Revizyon 17 notu. `hoverBox`, hover
    // edilen ilin <g> elemanının container'a göre dikdörtgenini + o anki
    // container boyutunu tutar (computeHoverPopupStyle bunları kullanır).
    // Kütüphanenin PUBLIC onHover prop'u sadece il ADINI verdiği için
    // (bkz. lib/index.d.ts — event/DOM erişimi YOK), gerçek piksel
    // konumunu almak için cityWrapper'daki <g>'ye KENDİ onMouseEnter/
    // onMouseLeave'imizi EKLİYORUZ (kütüphanenin kendi renk-değiştirme
    // handler'ını override ETMEDEN, zincirleyerek çağırıyoruz).
    const mapWrapRef = useRef(null)
    const [hoverBox, setHoverBox] = useState(null)

    const handleCityMouseEnter = (e) => {
        const containerEl = mapWrapRef.current
        if (!containerEl) return
        const cRect = containerEl.getBoundingClientRect()
        const cityRect = e.currentTarget.getBoundingClientRect()
        setHoverBox({
            cityRect: { left: cityRect.left - cRect.left, top: cityRect.top - cRect.top, width: cityRect.width, height: cityRect.height },
            containerWidth: cRect.width,
            containerHeight: cRect.height,
        })
    }
    const handleCityMouseLeave = () => setHoverBox(null)

    const popupStyle = computeHoverPopupStyle(hoverBox)

    // 2026-10-07, Gökay: pankartlardan önce sistemi anlatan sloganlar (bkz.
    // IntroSlogans.jsx). İlk sürüm oturum başına bir kez oynuyordu; aynı gün
    // "yazı gösterildikten sonra araya pankart girip sonra yeniden yazı ile
    // devam edilebilir" — artık sonsuz döngü: her TUR = sloganlar (~8.7 sn) +
    // pankartların BİRER kez kalkıp inmesi. Tur bitince `round` artar, ikisi
    // de baştan kurulur (key) ve sloganlar yeniden oynar.
    //
    // Pankart animasyonunun ilk %40'ı gizli bekleme (bkz. OfferPlacards
    // keyframes) — ilk pankart gecikmeden ~2.9 sn SONRA yükselmeye başlıyor.
    // Bu yüzden gecikme, ilk pankart sloganlar söndükten hemen sonra görünecek
    // şekilde INTRO_TOTAL_S'den 2.6 sn erken veriliyor.
    //
    // 2026-10-07: sloganlar admin panelden geliyor (useSlogans). Anasayfada
    // kapatılmışsa ya da hiç aktif slogan yoksa pankartlar eskisi gibi kendi
    // başlarına sürekli döner.
    const { loaded: slogansLoaded, slides, homeEnabled, slideMs } = useSlogans()
    const loopSlogans = slogansLoaded && homeEnabled && slides.length > 0
    const placardDelay = loopSlogans ? Math.max(0, introTotalS(slides.length, slideMs) - 2.6) : 1.2
    const [round, setRound] = useState(0)
    const [showSlogans, setShowSlogans] = useState(true)
    const handleIntroDone = useCallback(() => setShowSlogans(false), [])
    useEffect(() => {
        if (!loopSlogans) return
        const t = setTimeout(() => { setRound(r => r + 1); setShowSlogans(true) },
            (placardDelay + PLACARDS_ROUND_S + 0.4) * 1000)
        return () => clearTimeout(t)
    }, [round, placardDelay, loopSlogans])
    // 2026-12-02: popup haritadaki noktalarla aynı kaynağı kullansın (MAP_DEMO açıkken demo veri).
    const popupStats = hoveredCity ? densityStats?.[hoveredCity] : null

    // 2026-09-05, Gökay: "[talep] butonu tamamiyle kaldıralım, pankartları
    // yeniden aktif edelim" — QuickCreateButtons.jsx (ve onunla birlikte
    // denenen IntroTextAnimation.jsx) TAMAMEN SİLİNDİ, bu yüzden ikisinin
    // "sırayla dönsün" diye kurulmuş olan eski `heroPhase` döngüsünü geri
    // getirmenin artık anlamı yok — IntroTextAnimation'sız, SADECE
    // OfferPlacards sürekli/kendi başına render ediliyor (bkz. aşağıdaki
    // JSX). OfferPlacards zaten kendi zamanlamasını (BASE_DELAY vb.)
    // kendi içinde yönetiyor, bir "faz" state'ine ihtiyacı yok.

    return (
        // overflow-x: clip — sağdaki pankartlar (left: 91%) dar ekranda sayfayı
        // yatayda taşırıyordu (telefonda 16px yatay kaydırma). `clip` kaydırma
        // kabı oluşturmaz, pankartların yukarı taşması (overflow-y) görünür kalır.
        <div className="mb-8" style={{ overflowX: "clip" }}>
            {/* 2026-09-02, Gökay: "harita panelinin arka tarafından sayfanın
                headerına doğru, renkli renkli teklif pankartları çıkıp
                gösterip tekrar aşağı inecek" — bkz. OfferPlacards.jsx'in
                kendi başı notu (tasarım/zamanlama gerekçeleri orada). Bu
                `relative` sarmalayıcı, bu alanı (aşağıda, artık `relative
                z-10` ile) panelin HEMEN ÖNCESİNE, AYNI seviyede bir KARDEŞ
                olarak koyuyor — panelin opak arka planı pankartları panel
                sınırları İÇİNDEYKEN gizliyor, üst kenarı aşınca görünür
                oluyorlar.
                2026-09-03, Gökay: "pankartları da şimdilik sakla" isteğiyle
                bir süre KALDIRILMIŞTI (talep butonu/IntroTextAnimation ile
                "sırayla dönsün" denemesi de dahil, bkz. dosya başı notu) —
                2026-09-05, Gökay: "pankartları yeniden aktif edelim" ile
                GERİ GETİRİLDİ, artık SADECE <OfferPlacards />, kendi
                başına/sürekli render ediliyor (heroPhase/IntroTextAnimation
                YOK — o ikili birlikte silindi). */}
            <div className="relative">
                {loopSlogans && showSlogans && (
                    <IntroSlogans key={`s${round}`} slides={slides} slideMs={slideMs} onDone={handleIntroDone} />
                )}
                {slogansLoaded && (loopSlogans
                    ? <OfferPlacards key={`p${round}`} baseDelay={placardDelay} once />
                    : <OfferPlacards baseDelay={placardDelay} />)}

            {/* Açık gri "keşfet" kartı — bkz. dosya başı Revizyon 18 notu.
                Solda cam saydamlı kısayol butonları + küçük açıklama notu,
                sağda harita.
                2026-09-01, Revizyon 22, Gökay: "Şehrine göre keşfet yazısını
                kaldır, soldaki butonların altına küçük bir not ile ekle,
                panelin yüksekliğini azalt biraz":
                  - Haritanın ÜZERİNDEKİ başlık/alt açıklama overlay'i
                    (Revizyon 19/20/21) TAMAMEN KALDIRILDI.
                  - Aynı metin artık sol sütunda, butonların ALTINDA, küçük
                    puntolu bir not olarak duruyor (bkz. aşağıdaki not bloğu).
                  - Panel yüksekliği azaltıldı: kart dolgusu p-5/p-6 →
                    p-4/p-5, harita genişliği (dolayısıyla aspect-ratio'ya
                    bağlı yüksekliği) 720px → 640px.
                Revizyon 23 (2026-09-01, Gökay ekran görüntüsü + kırmızı
                  dikdörtgen işaretlemesiyle: "kırmızı dikdörtgenin dışında
                  kalan alanları kes" → netleştirme sorusunda "kartın kendi
                  boşluğunu azalt" seçeneğini onayladı):
                  - Kart dolgusu bir kez daha azaltıldı: p-4/md:p-5 →
                    p-3/md:p-4, sütunlar arası gap-6 → gap-4.
                  - Harita 640px → 580px (aspect-ratio'ya bağlı olarak daha
                    da az dikey yer kaplıyor).
                  - Bileşenin kendi ALT dış marjini (bir sonraki bölümle
                    arasındaki boşluk) mb-[50px] → mb-8 (~%36 azaltıldı). */}
            {/* 2026-09-03, Gökay: "harita alanının arka alanını biraz daha
                koyulaştıralım biraz daha koyu gri olsun" — `bg-gray-100` →
                `bg-gray-200` (bir ton koyulaştırıldı). Ayrıca sayfanın genel
                zemini de aynı gün `bg-gray-50`'ye çevrildiği için (bkz.
                HomePage.jsx notu) panel artık o zeminden YETERİNCE ayrışıyor
                — ikisi de açık gri olup birbirine karışmasın diye bu panel
                BİR TON daha koyu tutuldu. */}
            <div data-map-panel className="relative z-10 rounded-lg bg-white shadow-sm p-3 md:p-4">
                <div className="flex flex-col md:flex-row md:items-start gap-4">
                    {/* 2026-09-01, Gökay: "buton genişliklerini biraz azalt harita
                        genişliği biraz daha büyüsün" — sol sütun 260px→210px,
                        harita max-w'si (aşağıda) 580px→640px.
                        Revizyon (2026-09-03, Gökay: "haritanın solundaki
                        menüleri sağ tarafa al bir de öyle deneyelim") — DOM
                        SIRASI DEĞİŞTİRİLMEDİ (mobil `flex-col` görünümde
                        butonlar yine haritanın ÜSTÜNDE kalsın diye), sadece
                        masaüstünde (`md:` ve üstü) `md:order-2` ile bu sütun
                        SAĞA, haritanın (aşağıda `md:order-1`) SOLA geçmesi
                        sağlandı. Denemek için kolayca geri alınabilir —
                        sadece `md:order-2`/`md:order-1` çiftini kaldırmak
                        yeterli. */}
                    <div className="w-full md:w-[250px] flex-shrink-0 flex flex-col gap-2 order-2 md:self-stretch">
                        {/* 2026-11-25, Gökay: vitrinden öne çıkanlar — butonlar bunun altına kaydı. */}
                        <VitrinStrip />
                        {/* 2026-11-10: canlı sayı + mini grafik. Küçük sayılar güven vermesin diye
                            eşiğin altında eski alt yazı ve ok kalır (bkz. MIN_SHOWN notu). */}
                        <GlassLinkButton icon={Sparkles} color="purple" ring={{ color: "purple", dash: 85, delay: 0 }} label="Vitrin'i Keşfet" subtitle="Satıştaki ilanlar"
                            stat={(pulse?.listings?.total ?? 0) >= 10 ? `${pulse.listings.total.toLocaleString("tr-TR")} ilan${pulse.listings.week ? ` · +${pulse.listings.week} yeni` : ""}` : null}
                            chart={(pulse?.listings?.week ?? 0) >= 3 ? <MiniBars series={pulse.listings.series} /> : null}
                            onClick={() => navigate("/vitrin")} />
                        <GlassLinkButton icon={Building2} color="purple" ring={{ color: "indigo", dash: 70, delay: 150 }} label="Uzman Bul" subtitle="Onaylı galeri ve emlakçılar"
                            stat={(pulse?.agents?.total ?? 0) >= 10 ? `${pulse.agents.total.toLocaleString("tr-TR")} onaylı uzman` : null}
                            chart={(pulse?.agents?.total ?? 0) >= 10 && pulse.agents.initials?.length >= 3 ? <AgentStack initials={pulse.agents.initials} /> : null}
                            onClick={() => navigate("/galeri-emlakci-bul")} />
                        <GlassLinkButton icon={ShoppingBag} color="purple" ring={{ color: "green", dash: 90, delay: 300 }} label="Talep Pazaryeri" subtitle="Alıcıların talepleri"
                            stat={(pulse?.demands?.today ?? 0) > 0 ? `Bugün +${pulse.demands.today} talep` : null}
                            chart={(pulse?.demands?.series || []).reduce((a, v) => a + v, 0) >= 3 ? <MiniLine series={pulse.demands.series} /> : null}
                            onClick={() => navigate("/market")} />

                        {/* 2026-11-10, Gökay: "Talep ücreti" dönen istatistik kutusu kaldırıldı;
                            dairesel animasyon artık butonların ikonlarında (RingIcon). */}
                        {/* 2026-11-10: mobil uygulama indirme kartı — sağ sütunun altı. */}
                        <div className="md:mt-auto pt-2"><AppDownloadCard /></div>
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col items-center md:items-stretch order-1">
                        {/* 2026-11-10, Gökay: "Şehrine göre keşfet" yazısı haritanın üstünde, canlı göstergesiyle. */}
                        <div className="w-full max-w-[720px] flex items-center gap-2.5 px-1 mb-1">
                            <span className="relative flex w-2.5 h-2.5 shrink-0" aria-hidden="true">
                                <span className="absolute inset-0 rounded-full bg-green-500 opacity-60 animate-ping motion-reduce:animate-none" />
                                <span className="relative w-2.5 h-2.5 rounded-full bg-green-500" />
                            </span>
                            <div className="min-w-0">
                                <h2 className="text-title font-semibold text-gray-900 leading-tight">Canlı talep haritası</h2>
                                <p className="text-meta text-gray-600 mt-0.5">Türkiye genelindeki talepleri anında gör, ile tıkla.</p>
                            </div>
                        </div>
                        <div ref={mapWrapRef} className="tm-map relative w-full max-w-[720px]" onMouseLeave={() => { onHoverCity(null); handleCityMouseLeave() }}>
                            {/* 2026-11-17 (harita önerisi B): zemin, gölge, il kenarları, açıklama. */}
                            <style>{`
                                /* 2026-11-17, Gökay: "arka taraftaki noktalı gri alanı kaldır" — zemin deseni ve ışık halkası kaldırıldı. */
                                .tm-map svg#svg-turkiye-haritasi { position:relative; z-index:1; filter:drop-shadow(0 6px 7px rgba(65,71,93,.22)) }
                                .tm-map svg path { stroke:#fff !important; stroke-width:.9px !important; transition:fill .15s }
                                .tm-map svg path:hover { stroke:#111 !important; stroke-width:1.3px !important }
                                .tm-map svg path.tm-mine { stroke:#111 !important; stroke-width:1.6px !important; stroke-dasharray:4 3 }
                            `}</style>
                            {/* 2026-11-17, Gökay: açıklama kutusu ("talep olan il · yeni talep") kaldırıldı. */}
                            {/* "Şehrine Göre Keşfet" notu — 2026-09-01, Gökay: "...yazısını
                                haritanın sağ alt köşesine al" — eskiden sol buton
                                sütunundaydı (bkz. yukarıdaki Revizyon 25 notu), artık
                                haritanın ÜZERİNDE, sağ alt köşede, sağa yaslı. pointer-
                                events-none: altındaki illerin hover/tıklamasını engellemesin
                                diye (bkz. Revizyon 19'daki AYNI konvansiyon). */}
                            <TurkeyMap
                                hoverable
                                viewBox={MAP_VIEWBOX}
                                customStyle={{ idleColor: MAP_IDLE_COLOR, hoverColor: MAP_HOVER_COLOR }}
                                onHover={({ name }) => onHoverCity(normalizeProvinceName(name))}
                                onClick={({ name }) => navigate(`/talepler/il/${encodeURIComponent(normalizeProvinceName(name))}`)}
                                cityWrapper={(cityComponent, city) => {
                                    const isUserCity = !!userCity && normalizeProvinceName(city.name) === userCity
                                    const shade = densityShade(normalizeProvinceName(city.name))
                                    const originalOnMouseLeave = cityComponent.props.onMouseLeave
                                    const chainedProps = {
                                        onMouseEnter: (e) => { cityComponent.props.onMouseEnter?.(e); handleCityMouseEnter(e) },
                                        onMouseLeave: (e) => {
                                            if (isUserCity) {
                                                // 2026-11-17 (C): kullanıcının ili artık sarı dolgu yerine
                                                // kesik çizgili kenar (.tm-mine) + "Sizin iliniz" etiketiyle
                                                // işaretli — hover bitince normal tonuna döner.
                                                originalOnMouseLeave?.(e)
                                                if (shade) e.target.style.fill = shade
                                            } else {
                                                originalOnMouseLeave?.(e)
                                                // Kütüphane fill'i idleColor'a sıfırlıyor — yoğunluk tonunu geri koy.
                                                if (shade) e.target.style.fill = shade
                                            }
                                            handleCityMouseLeave()
                                        },
                                    }
                                    if (!isUserCity && !shade) return cloneElement(cityComponent, chainedProps)
                                    if (!isUserCity) {
                                        const p0 = cityComponent.props.children
                                        return cloneElement(cityComponent, chainedProps, cloneElement(p0, { style: { ...p0.props.style, fill: shade } }))
                                    }
                                    const path = cityComponent.props.children
                                    const highlightedPath = cloneElement(path, {
                                        className: `${path.props.className || ""} tm-mine`.trim(),
                                        style: shade ? { ...path.props.style, fill: shade } : path.props.style,
                                    })
                                    return cloneElement(cityComponent, chainedProps, highlightedPath)
                                }}
                            />

                            <MapPings wrapRef={mapWrapRef} cityStats={densityStats} recent={pulse?.recent} />
                            <MapExtras wrapRef={mapWrapRef} cityStats={densityStats} userCity={userCity} />

                            {/* Hover pop-up — sadece bir il hem hoverBox (gerçek piksel
                                konumu) HEM de hoveredCity (isim, HomePage'den prop)
                                üzerinden aynı anda "aktif" görünüyorsa render edilir; bu
                                iki ayrı event kaynağının (onMouseEnter vs. kütüphanenin
                                onMouseOver'ı) geçici olarak senkron dışı kalması
                                ihtimaline karşı bir güvenlik. */}
                            {popupStyle && hoveredCity && (
                                <div
                                    className="absolute z-20 pointer-events-none bg-white rounded-lg shadow-[0_12px_28px_-10px_rgba(0,0,0,.4)] px-3 py-2.5 transition-[left,top] duration-150 ease-out"
                                    style={{ left: popupStyle.left, top: popupStyle.top, width: HOVER_POPUP_WIDTH }}
                                >
                                    {/* 2026-11-17 (C): widget dilinde bilgi kartı. */}
                                    <div className="flex items-center gap-2">
                                        <span className="w-6 h-6 rounded-md bg-header text-brand flex items-center justify-center shrink-0"><MapPin size={13} aria-hidden="true" /></span>
                                        <span className="font-bold text-gray-900 text-body truncate">{hoveredCity}</span>
                                        {hoveredCity === userCity && <span className="ml-auto shrink-0 rounded-full bg-brand text-ink text-[10px] font-bold px-1.5">Sizin iliniz</span>}
                                    </div>
                                    {/* 2026-12-02: 3 sütunlu kutularda "Tamamlanan" taşıyordu → satır listesi
                                        (işaret + etiket solda, sayı sağda); etiketler tam metin. */}
                                    <dl className="mt-2 divide-y divide-gray-100 rounded-md bg-gray-50 px-2">
                                        {[
                                            ["Açık talep", popupStats?.total ?? 0, "bg-header"],
                                            ["Bugün eklenen", popupStats?.today_added ?? 0, "bg-brand"],
                                            ["Bugün tamamlanan", popupStats?.today_completed ?? 0, "bg-teal-500"],
                                        ].map(([l, v, dot]) => (
                                            <div key={l} className="flex items-center gap-2 py-1">
                                                <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} aria-hidden="true" />
                                                <dt className="text-label text-gray-700 whitespace-nowrap">{l}</dt>
                                                <dd className="ml-auto text-body font-bold text-gray-900 tabular-nums">{v}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                    <p className="mt-1.5 text-label font-semibold text-header">Tıklayın: {hoveredCity} talepleri →</p>
                                </div>
                            )}
                        </div>

                    </div>
                </div>
            </div>
            </div>

        </div>
    )
}
