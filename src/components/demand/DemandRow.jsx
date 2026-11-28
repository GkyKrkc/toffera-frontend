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
import { MapPin, MessageSquare, Tag } from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import CategoryIcon, { isRealEstateSlug } from "@/components/category/CategoryIcon.jsx"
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
//
// Revizyon (2026-09-29, Gökay: "bu bölüm çok renkli olmasın, kurumsal
//   profesyonellikte bir görünüme çevir, kategori menüsündeki ikon paketini
//   kullan") — kategoriye özel sarı/indigo renkler (ROW_COLORS) KALDIRILDI:
//   - İkon kutusu: dolgu renkli + beyaz ikon yerine nötr `bg-gray-100` +
//     `text-gray-600` ikon; ikon CategoryIcon.jsx'ten (sol menüyle aynı:
//     Emlak ev, Vasıta FA araba). hover'da büyüme (scale-110) kaldırıldı.
//   - Satır hover'ı: renkli kenarlık/dolgu yerine `border-gray-300` + hafif
//     gölge.
//   - Başlık 12px→13px semibold; konum satırı 9px→11px (okunmuyordu) ve
//     başına kategori adı eklendi ("Emlak · Kadıköy, İstanbul") — renk
//     kodu kalkınca kategori bilgisi metinle veriliyor.
//   - Teklif sayısı 9px→11px, anlamı için title/aria-label.
//   - CTA: uzman/galeri hesabı için birincil eylem ("Teklif Ver") sitenin
//     mor tonunda dolu buton; normal kullanıcı için ("İncele") nötr,
//     çerçeveli ikincil buton.
//   - BUG: canlıda Emlak'ın slug'ı "emlak" (seed'deki "gayrimenkul" değil)
//     olduğu için Emlak talepleri Vasıta ikonu/rengiyle görünüyordu —
//     isRealEstateSlug ikisini de tanıyor.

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
    const isGayr = isRealEstateSlug(d.category?.slug)
    const f = d.features || {}
    const title = d.title || "Talep"
    const location = [f.ilce, f.il].filter(Boolean).join(", ") || d.district || "Tüm Türkiye"
    const category = d.category?.name || (isGayr ? "Gayrimenkul" : "Vasıta")
    return { title, location, category, isGayr }
}

// Kapanmış talepte kısa sonuç etiketi (2026-10-02, bkz. backend Demand::outcomeSummary).
export function outcomeLabel(o) {
    if (!o) return null
    const short = v => {
        const n = Number(v)
        return n >= 1e6 ? `${String(+(n / 1e6).toFixed(2)).replace(".", ",")} M ₺` : `${Math.round(n / 1e3)} B ₺`
    }
    switch (o.kind) {
        case "sold":                return { t: o.close_price ? `${short(o.close_price)}'ye satıldı` : "Satıldı", cls: "bg-green-50 text-green-800" }
        case "pre_agreement":       return { t: "Ön anlaşma", cls: "bg-purple-50 text-purple-800" }
        case "expired_no_offers":   return { t: "Süresi doldu · teklif yok", cls: "bg-gray-100 text-gray-600" }
        case "expired_with_offers": return { t: "Süresi doldu", cls: "bg-gray-100 text-gray-600" }
        case "cancelled":           return { t: "Kapatıldı", cls: "bg-gray-100 text-gray-600" }
        default:                    return { t: "Kapandı", cls: "bg-gray-100 text-gray-600" }
    }
}

// compact (2026-10-13, Gökay: il sayfası "başlık ve lokasyon fontları birer tık
// küçülsün") — sadece bu iki satırın yazı boyutu; diğer sayfalar aynı kalır.
// inCity (2026-10-13): il sayfasında il adı tekrar yazılmaz — "Onikişubat · Bin Evler".
function cityPageLocation(d, fallback) {
    const f = d.features || {}
    const mah = f.mahalleler || f.konum?.mahalleler || []
    const mahText = Array.isArray(mah) && mah.length ? (mah.length > 1 ? `${mah[0]} +${mah.length - 1}` : mah[0]) : null
    return [f.ilce || f.konum?.ilce, mahText].filter(Boolean).join(" · ") || fallback
}

export default function DemandRow({ demand: d, rowRef, matchPercent, compact = false, inCity = false }) {
    const navigate = useNavigate()
    const { isAgent } = useAuth()
    const { title, location: fullLocation, category, isGayr } = deriveDemandDisplay(d)
    const location = inCity ? cityPageLocation(d, fullLocation) : fullLocation
    // GET /demands talebin KENDİ kategorisini döner (çoğu zaman alt kategori,
    // ör. "Satılık Daire" — kök slug'ı değil). Kök eşleşmezse admin'in o
    // kategoriye verdiği ikon, o da yoksa nötr Tag ikonu gösterilir; eskisi
    // gibi "Emlak değilse araba" varsayımı YAPILMIYOR.
    const iconSlug = d.category?.slug || (isGayr ? "emlak" : null)
    const offers = d.offers_count ?? 0
    // 2026-09-26 (7. geri bildirim, Gökay: "sağ taraftaki butonu teklif ver
    // ya da incele diye değiştirelim") — DemandDetailPage.jsx'teki AYNI
    // rol ayrımı: uzman/galeri (isAgent) hesaplar buradan doğrudan teklif
    // verme akışına yönlenmeli, normal kullanıcı/talep sahibi içinse bu
    // sadece bir "incele" (detay sayfasına git) linki.
    const outcome = outcomeLabel(d.outcome)
    const ctaLabel = isAgent && !outcome ? "Teklif Ver" : "İncele"

    return (
        <li
            ref={rowRef}
            onClick={() => navigate(`/market/${d.id}`)}
            tabIndex={0}
            onKeyDown={e => { if (e.target === e.currentTarget && e.key === "Enter") navigate(`/market/${d.id}`) }}
            className={`bg-white border border-gray-200 hover:border-gray-300 hover:shadow-md rounded-md shadow-sm mb-2 flex items-center p-2.5 group cursor-pointer gap-3 transition-all duration-200 ${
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
            {/* Kategori ikonu — nötr kutu, ikon sol menüyle aynı paket
                (bkz. dosya başı 2026-09-29 revizyonu). */}
            <div className="w-9 h-9 rounded-md bg-gray-100 text-gray-600 group-hover:bg-gray-200/70 flex items-center justify-center transition-colors flex-shrink-0">
                <CategoryIcon slug={iconSlug} icon={d.category?.icon} size={15} fallback={Tag} />
            </div>
            {/* Başlık, hemen altında kategori · lokasyon */}
            <div className="flex-1 min-w-0">
                <h3 className={`${compact ? "text-meta" : "text-body"} font-semibold text-gray-900 truncate`}>{title}</h3>
                <p className={`text-gray-500 ${compact ? "text-label" : "text-label"} flex items-center gap-1 mt-0.5 min-w-0`}>
                    <span className="flex-shrink-0 font-medium text-gray-600">{category}</span>
                    <span className="text-gray-300" aria-hidden="true">·</span>
                    <MapPin size={11} className="flex-shrink-0 text-gray-400" aria-hidden="true" />
                    <span className="truncate">{location}</span>
                </p>
            </div>
            {/* Portföy eşleşme yüzdesi — sadece CityDemandsPage'teki
                "Portföyümle Eşleştir" modu açıkken (matchPercent prop'u
                geçildiğinde) görünür. */}
            {matchPercent != null && (
                <div className="flex-shrink-0">
                    <span className={`text-label font-bold px-2 py-1 rounded-full border ${matchBadgeColor(matchPercent)}`}>%{matchPercent} eşleşme</span>
                </div>
            )}
            {/* Canlı teklif sayısı — 2026-09-26 (8. geri bildirim, Gökay: "teklif
                adeti gösteren ikon çok küçük biraz daha büyüt") — ikon 10px'ten
                14px'e büyütüldü, rengi de (gray-300 çok soluk kalıyordu) gray-400'e
                koyulaştırıldı. */}
            <div
                className={`flex-shrink-0 flex items-center gap-1 text-label text-gray-500 font-medium tabular-nums ${d._bump ? "animate-demand-bump" : ""}`}
                title={`${offers} teklif`}
                aria-label={`${offers} teklif`}
            >
                <MessageSquare size={14} className="text-gray-400" aria-hidden="true" /> {offers}
            </div>
            {/* CTA butonu (Teklif Ver / İncele) — eskiden buradaki dairesel ok
                göstergesi kaldırıldı, yerine gerçek bir etiketli buton geldi.
                Kalan süre artık HER ZAMAN görünmüyor — 2026-09-26 (7. geri
                bildirim): "kalan zamanı maus ile üzerine geldiğinde
                gösterecek şekilde ayarlayalım" — bu butonun üzerine gelince
                (group-hover DEĞİL, butonun kendi hover'ı) küçük bir tooltip
                olarak beliriyor. relative/absolute ile konumlanıyor, satırın
                geri kalanını itmiyor. */}
            {outcome && (
                <span className={`hidden sm:inline-flex flex-shrink-0 text-meta font-semibold px-2 py-1 rounded-md whitespace-nowrap ${outcome.cls}`}>{outcome.t}</span>
            )}
            <div className="relative flex-shrink-0 group/cta">
                <button
                    type="button"
                    onClick={e => { e.stopPropagation(); navigate(`/market/${d.id}`) }}
                    className={`text-label font-semibold px-3 py-1.5 rounded-md whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40 ${
                        isAgent && !outcome
                            ? "bg-brand text-ink hover:bg-brand-hover"
                            : "bg-white text-gray-700 border border-gray-300 hover:border-gray-400 hover:text-gray-900"
                    }`}
                >
                    {ctaLabel}
                </button>
                {/* 2026-09-26 (8. geri bildirim, Gökay: "rengini değiştir, tasarıma
                    uygun hale getir siyah renk olmamış") — koyu (`bg-gray-900`)
                    baloncuk yerine, sitenin GERÇEK kart dilini (bkz. bu dosyanın
                    kendi satır kartı: beyaz + border-gray-200 + shadow) kullanan
                    açık bir tooltip; küçük bir ok (before) ile butona bağlanıyor. */}
                {!outcome && <div className="absolute -top-9 right-0 opacity-0 group-hover/cta:opacity-100 transition-opacity pointer-events-none bg-white border border-gray-200 shadow-md px-2.5 py-1.5 rounded-md whitespace-nowrap z-10">
                    <CountdownInline expiresAt={d.expires_at} className="text-meta" />
                </div>}
            </div>
        </li>
    )
}
