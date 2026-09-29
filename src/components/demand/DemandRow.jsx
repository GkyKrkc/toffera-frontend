// ─────────────────────────────────────────────────────────────
// DemandRow.jsx
// 2026-08-21, Gökay: UX incelemesi bulgusu — HomePage.jsx ve
// CityDemandsPage.jsx'teki "kompakt talep satırı" (ikon + başlık/konum +
// kategori rozeti + teklif sayısı + geri sayım) markup'ı İKİ dosyada
// BİREBİR AYNI şekilde elle tekrar ediliyordu ("senkron kopya" deseni —
// bkz. bu oturumdaki Countdown.jsx notu, aynı desenin geri sayım formatını
// nasıl SAPTIRDIĞI). Artık TEK gerçek kaynak burası.
//
// NOT: MarketPage.jsx'teki DemandCard/DemandListRow (grid/liste görünüm
// değiştirmeli, durum rozetli, bütçe aralıklı, "Detay Gör" butonlu, DAHA
// ZENGİN kartlar) BİLEREK buraya dahil edilmedi — o sayfa amaçlı olarak
// farklı bir tasarım dili kullanıyor (talep pazaryerinde göz atma), bu
// satırla aynı markup'ı PAYLAŞMIYORDU zaten (kopya/sapma riski yoktu).
// Zorla tek bileşene sıkıştırmak gereksiz dallanma + potansiyel görsel
// gerileme riski taşırdı.
//
// deriveDemandDisplay de aynı sebeple burada TEK yerde — HomePage/
// CityDemandsPage'teki AYNI fonksiyonun elle senkronize edilen kopyaları
// kaldırıldı.
//
// Canlı izleme (Reverb/WebSocket) animasyonları SADECE HomePage'de var
// (_removing → kum tanesi dağılma efekti, _bump → teklif sayısı büyüme
// efekti, rowRef → dağılma animasyonunun başlangıç noktasını bulmak için
// DOM referansı). CityDemandsPage bu prop'ları hiç geçmiyor — hepsi
// opsiyonel, varsayılanları eski (statik) davranışla birebir aynı.
//
// Revizyon (2026-09-26, Gökay: "anasayfadaki Tüm İlanlar panelini
//   tasarım olarak güçlendirelim, arka alanı harita arka alanı gibi gri
//   yapalım, ilanların rengini haritanın sağındaki Uzman Bul butonuyla
//   aynı style özelliklerinde yapalım") — satır kartı artık
//   CityDemandMap.jsx'teki GlassLinkButton ("Uzman Bul" vb.) İLE AYNI
//   görsel dili kullanıyor: düz beyaz kart + `border-gray-200` (eskiden
//   `bg-purple-50` dolgulu, kenarlığı belirsiz bir satırdı), kategoriye
//   özel RENKLİ kare ikon kutusu (CategoryAccordionSidebar.jsx'teki AYNI
//   renk kodları: Emlak `#facc15`, Vasıta `indigo-500` — beyaz ikon
//   üzerinde, GlassLinkButton'ın `iconBg` kutusuyla birebir aynı
//   `rounded-lg ... shadow-sm group-hover:scale-110` deseni), kalın
//   (`font-bold text-gray-900`) başlık ve sağda GlassLinkButton'daki AYNI
//   dairesel ok göstergesi (`bg-gray-100` → hover'da kategori rengine
//   dönüşen daire + ArrowRight). Kart artık `rounded-sm` değil
//   `rounded-2xl` (GlassLinkButton ile birebir aynı köşe yarıçapı).
//   Kategori rozeti de aynı vesileyle hap (`rounded-full`) şekline
//   çevrildi, daha "güçlü"/bitmiş bir görünüm için.
// ─────────────────────────────────────────────────────────────
import { useNavigate } from "react-router-dom"
import { Building2, Car, MapPin, MessageSquare } from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import { CountdownInline } from "@/components/ui/Countdown.jsx"

// CategoryAccordionSidebar.jsx'teki CATEGORY_COLORS İLE BİREBİR AYNI renk
// kodları (Emlak: harita hover sarısıyla aynı hex, Vasıta: indigo) — site
// genelinde "bu kategori bu renk" eşleşmesi tutarlı kalsın diye.
// 2026-09-26 (3. geri bildirim, Gökay: "padding değerini sıfırla, arka gri
// alanı kaldır, item arka alanlarını hafif sarı renkte yap") — arka planı
// `bg-white` → `bg-yellow-50`. HomePage.jsx'teki dış gri sarmalayıcı (bkz. o
// dosyanın kendi notu) TAMAMEN kaldırıldı.
// 2026-09-26 (4. geri bildirim, Gökay: "liste içinde/item içinde padding
// olabilir, kapsayıcı içinde istemiyorum") — netleştirme: "padding sıfırla"
// isteği KAPSAYICIYA (dış sarmalayıcı — zaten kaldırıldığı için o sıfır)
// yönelikmiş, satırın KENDİ iç dolgusu (`p-2`) hedef DEĞİLDİ — bir önceki
// adımda yanlışlıkla `p-0` yapılmıştı, `p-2`'ye GERİ ALINDI.
// 2026-09-26 (6. geri bildirim, Gökay: "sarı rengi kaldır, tamamiyle beyaz
// renk olsun, köşeler hafif radius olsun") — arka plan `bg-yellow-50` →
// `bg-white`'a GERİ ALINDI, köşelere hafif bir yuvarlaklık (`rounded-md`)
// eklendi (bir önceki tur köşeleri TAMAMEN köşeli/keskin yapmıştı — bkz.
// "köşe ovalliklerini kaldır" notu, bu artık kısmen geri alınıyor, TAM
// rounded-2xl değil, sadece hafif rounded-md). İkon kutusuna da AYNI hafif
// radius eklendi, ikisi tutarlı kalsın diye.
const ROW_COLORS = {
    gayrimenkul: { iconBg: "bg-[#facc15]", hoverBorder: "hover:border-[#facc15]/60", hoverBg: "hover:bg-[#facc15]/5", arrowHoverBg: "group-hover:bg-[#facc15]" },
    vasita:      { iconBg: "bg-indigo-500", hoverBorder: "hover:border-indigo-400", hoverBg: "hover:bg-indigo-50/40", arrowHoverBg: "group-hover:bg-indigo-500" },
}

// 2026-08-25, Gökay: "portföyümle eşleştir" — CityDemandsPage.jsx'teki
// eşleştirme modu açıkken her satıra backend'in (PortfolioMatcher, GET
// /agent/demands/{id}/matching-portfolio) döndürdüğü yüzde gösterilir.
// Renk eşikleri OfferModal.jsx'teki similarityColor İLE BİREBİR AYNI —
// tek bir "benzerlik" görsel dili site genelinde tutarlı kalsın diye.
function matchBadgeColor(pct) {
    if (pct >= 85) return "bg-green-50 border-green-200 text-green-700"
    if (pct >= 65) return "bg-purple-50 border-purple-200 text-purple-700"
    if (pct >= 40) return "bg-amber-50 border-amber-200 text-amber-700"
    return "bg-gray-50 border-gray-200 text-gray-500"
}

// Talep (demand) öğesinden ekranda gösterilecek alanları türetir.
// Portföyden farklı olarak demand'ların fotoğrafı ve sabit fiyatı yok —
// buyer'ın belirttiği maksimum bütçe ve konum gösterilir.
export function deriveDemandDisplay(d) {
    const isGayr = d.category?.slug === "gayrimenkul"
    const f = d.features || {}
    const title = d.title || "Talep"
    const location = [f.ilce, f.il].filter(Boolean).join(", ") || d.district || "Tüm Türkiye"
    const category = d.category?.name || (isGayr ? "Gayrimenkul" : "Vasıta")
    return { title, location, category, isGayr }
}

export default function DemandRow({ demand: d, rowRef, matchPercent }) {
    const navigate = useNavigate()
    const { isAgent } = useAuth()
    const { title, location, isGayr } = deriveDemandDisplay(d)
    const c = isGayr ? ROW_COLORS.gayrimenkul : ROW_COLORS.vasita
    const Icon = isGayr ? Building2 : Car
    // 2026-09-26 (7. geri bildirim, Gökay: "sağ taraftaki butonu teklif ver
    // ya da incele diye değiştirelim") — DemandDetailPage.jsx'teki AYNI
    // rol ayrımı: uzman/galeri (isAgent) hesaplar buradan doğrudan teklif
    // verme akışına yönlenmeli, normal kullanıcı/talep sahibi içinse bu
    // sadece bir "incele" (detay sayfasına git) linki.
    const ctaLabel = isAgent ? "Teklif Ver" : "İncele"

    return (
        <li
            ref={rowRef}
            onClick={() => navigate(`/market/${d.id}`)}
            className={`bg-white border border-gray-200 ${c.hoverBorder} ${c.hoverBg} rounded-md shadow-sm mb-2 flex items-center p-2 group cursor-pointer gap-3 transition-all duration-200 ${
                // Geçiş (transition) SADECE kaldırılırken (_removing) ekleniyor —
                // giriş/mount anında transition class'ı hiç YOK, bu yüzden hiçbir
                // açılma animasyonu olamaz; sadece kaldırma anında (zaten ekranda
                // duran bir elemana class eklendiği için) tarayıcı gerçek bir
                // geçiş uygulayabiliyor. `overflow-hidden` de artık SADECE bu
                // dalda — 2026-09-26 (8. geri bildirim, Gökay: "tooltip listenin
                // altında kalıyor") kök sebep buydu: `overflow-hidden` HER ZAMAN
                // uygulanıyordu, bu da CTA butonunun üzerine taşan (negatif top)
                // kalan-süre tooltip'ini satırın kendi kutusu içinde KIRPIYORDU.
                // Normal (kaldırılmayan) durumda overflow artık serbest.
                d._removing ? "overflow-hidden !transition-all !duration-500 ease-in-out opacity-0 max-h-0 !mb-0 !p-0 !border-0" : "max-h-[64px]"
            }`}
        >
            {/* Kategori ikonu — GlassLinkButton'daki (Uzman Bul vb.) AYNI
                renkli kare ikon kutusu, talebin fotoğrafı olmadığı için
                kategoriyi rengiyle anında tanımlıyor. */}
            <div className={`w-10 h-10 rounded-md ${c.iconBg} text-white flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform flex-shrink-0`}>
                <Icon size={17} />
            </div>
            {/* Başlık, hemen altında lokasyon */}
            <div className="flex-1 min-w-0">
                <h3 className="text-[12px] font-bold text-gray-900 group-hover:text-purple-700 truncate transition-colors">{title}</h3>
                <span className="text-gray-400 text-[9px] flex items-center mt-0.5"><MapPin size={9} className="mr-0.5 flex-shrink-0" /><span className="truncate">{location}</span></span>
            </div>
            {/* Portföy eşleşme yüzdesi — sadece CityDemandsPage'teki
                "Portföyümle Eşleştir" modu açıkken (matchPercent prop'u
                geçildiğinde) görünür. */}
            {matchPercent != null && (
                <div className="flex-shrink-0">
                    <span className={`text-[9px] font-bold px-2 py-1 rounded-full border ${matchBadgeColor(matchPercent)}`}>%{matchPercent} eşleşme</span>
                </div>
            )}
            {/* Canlı teklif sayısı — 2026-09-26 (8. geri bildirim, Gökay: "teklif
                adeti gösteren ikon çok küçük biraz daha büyüt") — ikon 10px'ten
                14px'e büyütüldü, rengi de (gray-300 çok soluk kalıyordu) gray-400'e
                koyulaştırıldı. */}
            <div className={`flex-shrink-0 flex items-center gap-1 text-[9px] text-gray-400 font-medium ${d._bump ? "animate-demand-bump" : ""}`}>
                <MessageSquare size={14} className="text-gray-400" /> {d.offers_count ?? 0}
            </div>
            {/* CTA butonu (Teklif Ver / İncele) — eskiden buradaki dairesel ok
                göstergesi kaldırıldı, yerine gerçek bir etiketli buton geldi.
                Kalan süre artık HER ZAMAN görünmüyor — 2026-09-26 (7. geri
                bildirim): "kalan zamanı maus ile üzerine geldiğinde
                gösterecek şekilde ayarlayalım" — bu butonun üzerine gelince
                (group-hover DEĞİL, butonun kendi hover'ı) küçük bir tooltip
                olarak beliriyor. relative/absolute ile konumlanıyor, satırın
                geri kalanını itmiyor. */}
            <div className="relative flex-shrink-0 group/cta">
                <button
                    type="button"
                    onClick={e => { e.stopPropagation(); navigate(`/market/${d.id}`) }}
                    className={`text-[10px] font-bold text-white px-3 py-1.5 rounded-md ${c.iconBg} opacity-90 group-hover:opacity-100 transition-opacity whitespace-nowrap`}
                >
                    {ctaLabel}
                </button>
                {/* 2026-09-26 (8. geri bildirim, Gökay: "rengini değiştir, tasarıma
                    uygun hale getir siyah renk olmamış") — koyu (`bg-gray-900`)
                    baloncuk yerine, sitenin GERÇEK kart dilini (bkz. bu dosyanın
                    kendi satır kartı: beyaz + border-gray-200 + shadow) kullanan
                    açık bir tooltip; küçük bir ok (before) ile butona bağlanıyor. */}
                <div className="absolute -top-9 right-0 opacity-0 group-hover/cta:opacity-100 transition-opacity pointer-events-none bg-white border border-gray-200 shadow-md px-2.5 py-1.5 rounded-md whitespace-nowrap z-10">
                    <CountdownInline expiresAt={d.expires_at} className="text-[10px]" />
                </div>
            </div>
        </li>
    )
}
