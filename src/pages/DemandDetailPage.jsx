// ─────────────────────────────────────────────────────────────
// DemandDetailPage.jsx
// 2026-11-16, Gökay: "bu sayfayı da yeni tasarıma uygun hale getir, widget olarak
// düzenle" — iş mantığı AYNI; bölümler ayrı widget kartları (WidgetShell: sarı/arduvaz
// gölgesiz ikon kutusu): Açıklama, Aranan özellikler, Gelen teklifler (sahibi),
// Verdiğiniz teklif (uzman), Alıcı, Talep süreci (W13), Teklif verin, Benzer talepler.
// Tek bir talebin (demand) detay sayfası.
//   - Sol: açıklama + kategoriye özel teknik kriterler (features)
//   - Sağ: agent için "Teklif Ver" akışı / talep sahibi için gelen
//     tekliflerin listesi (sıralama + filtre)
// Teklif verme formu → OfferModal.jsx
// Tekliflerin kabul/red edilmesi ayrı bir sayfada olacak
// (/market/:demandId/offers/:offerId — OfferDetailPage, henüz kurulmadı).
// ─────────────────────────────────────────────────────────────
import PageStrip from "@/components/layout/PageStrip.jsx"
import { useState, useEffect, useMemo } from "react"
import AdSlot from "@/components/ads/AdSlot.jsx"
import { useParams, useNavigate, Link } from "react-router-dom"
import {
    ArrowLeft, MapPin, Clock, CheckCircle,
    Building2, Car, Send, AlertCircle, XCircle,
    ShieldCheck, Inbox,
    AlertTriangle, X, MessageSquare, Star,
    Calendar, Plus, Pencil, Eye, Sparkles, Tag, Wallet, Hash, Award,
    FileText, ListChecks, Target, Lightbulb, LayoutList, Heart, History,
} from "lucide-react"
import { WidgetShell } from "@/components/widgets/WidgetShell.jsx"
import { DemandTimelineWidget } from "@/components/widgets/PageWidgets.jsx"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import { CountdownInline } from "@/components/ui/Countdown.jsx"
import Footer from "@/components/layout/Footer"
import ShareButtons, { searchTitle } from "@/components/ui/ShareButtons.jsx"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"
import { describeDynamicFieldValue, findCategoryBySlug } from "@/components/category/DynamicCategoryFields"
import { getCategories } from "@/lib/apiCache"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast.jsx"
import OfferModal from "@/components/market/OfferModal"
import api from "@/lib/axios"
import { DemandOwnerWidgets } from "@/components/widgets/Placed.jsx"
import OptionDaysSelect, { DEFAULT_OPTION_DAYS, OptionDaysChip } from "@/components/market/OptionDaysSelect.jsx"
import { TrustBadge } from "@/components/trust/Trust.jsx"

// ── Yardımcılar ───────────────────────────────────────────────
function timeAgo(dateStr) {
    if (!dateStr) return "Yeni"
    const diff = Date.now() - new Date(dateStr).getTime()
    const days = Math.floor(diff / 86400000), hrs = Math.floor(diff / 3600000), mins = Math.floor(diff / 60000)
    if (days > 0) return `${days} gün önce`
    if (hrs > 0) return `${hrs} saat önce`
    if (mins > 0) return `${mins} dk önce`
    return "Az önce"
}
function formatPrice(val) { return val ? Number(val).toLocaleString("tr-TR") + " TL" : "—" }
// 2026-09-30: sağ sütundaki "Benzer talepler" — önce aynı kategori + aynı
// il, 3'ten az çıkarsa aynı kategoriden diğer iller. Ziyaretçiyi (özellikle
// satıcıyı) tek talepte bırakmayıp pazaryerinde gezdirmek için.
function SimilarDemands({ demand, showBudget }) {
    const [items, setItems] = useState(null)
    const slug = demand.category?.slug
    const il = demand.features?.il

    useEffect(() => {
        if (!slug) { setItems([]); return }
        let cancelled = false
        const fetchList = params => api.get("/demands", { params: { category: slug, per_page: 6, ...params } })
            .then(r => (r.data.data || []).filter(d => d.id !== demand.id))
        ;(async () => {
            try {
                let list = il ? await fetchList({ il }) : []
                if (list.length < 3) {
                    const more = await fetchList({})
                    const seen = new Set(list.map(d => d.id))
                    list = [...list, ...more.filter(d => !seen.has(d.id))]
                }
                if (!cancelled) setItems(list.slice(0, 4))
            } catch {
                if (!cancelled) setItems([])
            }
        })()
        return () => { cancelled = true }
    }, [slug, il, demand.id])

    if (!items || items.length === 0) return null
    return (
        <WidgetShell icon={LayoutList} tone="slate" title="Benzer talepler" headingLevel="h2" bodyClass="">
            <ul className="divide-y divide-gray-100 border-t border-gray-100">
                {items.map(d => {
                    const place = [d.features?.ilce, d.features?.il].filter(Boolean).join(", ")
                    return (
                        <li key={d.id}>
                            <Link to={`/market/${d.id}`} className="group block px-3.5 py-2.5 hover:bg-gray-50 transition-colors">
                                <p className="text-body font-medium text-gray-900 leading-snug line-clamp-2 group-hover:underline">{d.title}</p>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-meta text-gray-500">
                                    {place && <span className="inline-flex items-center gap-1"><MapPin size={12} aria-hidden="true" />{place}</span>}
                                    {showBudget && d.max_budget && <span className="tabular-nums">En fazla {Number(d.max_budget).toLocaleString("tr-TR")} ₺</span>}
                                </div>
                            </Link>
                        </li>
                    )
                })}
            </ul>
            <Link to={`/market?kategori=${encodeURIComponent(slug)}`} className="flex items-center justify-center min-h-[40px] border-t border-gray-100 text-meta font-semibold !text-header hover:!text-ink hover:bg-gray-50 transition-colors">
                Tüm {demand.category?.name} taleplerini gör
            </Link>
        </WidgetShell>
    )
}

function formatDateTime(dateStr) {
    if (!dateStr) return ""
    return new Date(dateStr).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
}

// Geri sayım artık proje genelinde TEK paylaşılan bileşen (bkz.
// components/ui/Countdown.jsx, 2026-08-21 UX incelemesi notu — bu
// sayfadaki rozet ÖNCEDEN "1g 9s 11dk" formatındaydı, Anasayfa/İl
// sayfasındaki "1g 09:12:27" formatından farklıydı).

// ── Portföy eşleşme yüzdesi rengi — OfferModal.jsx'teki similarityColor
// ile AYNI eşikler (85/65/40 → yeşil/mor/amber/gri), bu sayfada ayrıca
// kullanılıyor çünkü "Portföyümdeki İlanlar ile Eşleştir" akışı artık
// OfferModal'ı açmadan, DOĞRUDAN bu sayfada (bkz. dosya sonu, 2026-08-26
// Gökay: "sağ taraftaki aracın teknik özellikleri bölümüne gerek yok,
// pörtföyümdeki ilanlar ile eşleştir butonu koyalım") çalışıyor.
function matchColor(pct) {
    if (pct >= 85) return { text: "text-green-700", bg: "bg-green-50 border-green-200", bar: "bg-green-500" }
    if (pct >= 65) return { text: "text-purple-700", bg: "bg-purple-50 border-purple-200", bar: "bg-purple-500" }
    if (pct >= 40) return { text: "text-amber-700", bg: "bg-amber-50 border-amber-200", bar: "bg-amber-400" }
    return { text: "text-gray-500", bg: "bg-gray-50 border-gray-200", bar: "bg-gray-300" }
}

// ── Teklif Satır Kartı (talep sahibine görünür) ────────────────
// 2026-10-02: yeni tasarım dili + opsiyon durumu ("başka alıcı opsiyonladı").
function OfferRow({ offer, demand }) {
    const navigate = useNavigate()
    const isAccepted = offer.status === "accepted"
    const isRejected = offer.status === "rejected"
    const isSold = offer.portfolio_item?.status === "sold"
    const isOnHold = !!offer.on_hold_since && !isAccepted && !isRejected
    // 2026-11-28: güven puanı karne hazırlanınca gelir (seller_card.trust); veri yokken uydurma %100 gösterilmez
    const card = offer.seller_card

    return (
        <div className={`bg-white border rounded-lg p-3 transition-colors ${
            isAccepted ? "border-green-400 ring-1 ring-green-100"
                : isRejected ? "border-gray-200 opacity-60"
                    : isOnHold ? "border-amber-300"
                        : "border-gray-200 hover:border-gray-300"
        }`}>
            <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-gray-900 text-body truncate flex items-center gap-1">
                    {offer.is_favorited && <Heart size={12} className="text-red-600 fill-current shrink-0" aria-label="Favori" />}
                    {offer.user?.company_name || offer.user?.name}
                </span>
                {/* 2026-12-03: güven karnesi rozeti (M3) — % / Yeni satıcı + yıldız; dokununca mağaza karnesi */}
                <TrustBadge info={card?.trust_info} to={card?.store_url} />
            </div>
            {card?.trust_info?.backouts >= 2 && <p className="mt-1 text-label text-amber-900 bg-amber-50 rounded px-2 py-1">Bu satıcı son 12 ayda kabul edilen {card.trust_info.backouts} teklifinden vazgeçti.</p>}
            <p className="text-meta text-gray-600 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                <span>{offer.user?.agent_type ? "Kurumsal satıcı" : "Bireysel satıcı"}</span>
                {card && <span>· {card.active_listings} aktif ilan · {card.sold} satış{card.member_since ? ` · ${card.member_since}'den beri üye` : ""}</span>}
                {card?.store_url && <Link to={card.store_url} className="font-semibold text-gray-900 underline underline-offset-2 hover:text-ink">Firma sayfası</Link>}
            </p>

            {isSold && !isAccepted && (
                <p className="mt-2 flex items-center gap-1.5 bg-red-50 text-red-700 rounded-md px-2 py-1.5 text-meta font-medium">
                    <AlertTriangle size={13} className="shrink-0" /> Ürün başka bir alıcıya satıldı
                </p>
            )}
            {/* 2026-11-28: elenen teklif belirli süre içinde bir kez yeniden değerlendirilebilir (detayda) */}
            {isRejected && offer.can_reopen && (
                <button type="button" onClick={() => navigate(`/market/${demand.id}/offers/${offer.id}`)}
                        className="mt-2 w-full text-left flex items-center gap-1.5 bg-amber-50 text-amber-900 rounded-md px-2 py-1.5 text-meta font-semibold hover:bg-amber-100">
                    <History size={13} className="shrink-0" aria-hidden="true" /> Yeniden değerlendirilebilir
                </button>
            )}
            {isOnHold && !isSold && (
                <p className="mt-2 flex items-center gap-1.5 bg-amber-50 text-amber-800 rounded-md px-2 py-1.5 text-meta font-medium">
                    <Clock size={13} className="shrink-0" /> Başka bir alıcı opsiyonladı
                </p>
            )}

            <div className="flex items-center justify-between gap-2 mt-2">
                <p className={`text-emph font-semibold tabular-nums ${isAccepted ? "text-green-700" : "text-gray-900"}`}>
                    {formatPrice(offer.price)}
                </p>
                <OptionDaysChip offer={offer} />
                <button onClick={() => navigate(`/market/${demand.id}/offers/${offer.id}`)}
                        className="min-h-[32px] px-3 bg-white hover:bg-gray-50 border border-gray-300 text-gray-700 text-meta font-medium rounded-md flex items-center gap-1.5 transition-colors shrink-0">
                    <Eye size={13} /> Detay
                </button>
            </div>
        </div>
    )
}

// ── Sonuç kutusu (kapanmış talepler, 2026-10-02) ───────────────
// Kurallar backend'de (Demand::outcomeSummary): istatistik ≥3 teklifte,
// kapanış fiyatı yalnızca kesin satışta, satıcı adı yok.
const CLOSE_REASON_TEXT = {
    offers_insufficient: "gelen teklifler beklentiyi karşılamadı",
    bought_elsewhere: "talep sahibi başka bir yerden aldı",
    changed_mind: "talep sahibi vazgeçti",
    other: "diğer",
}
// 2026-10-02 (rev.): sonuç sağ sütunda — üstte şehir sayfasındaki özet kartıyla
// aynı yapıda üç sayı + durum satırı, altında detaylı sonuç özeti.
const OUTCOME_HEAD = {
    sold:                { t: "Satış tamamlandı", cls: "text-green-700", dot: "bg-green-500" },
    pre_agreement:       { t: "Ön anlaşma sağlandı", cls: "text-purple-700", dot: "bg-purple-500" },
    expired_no_offers:   { t: "Süresi doldu · teklif gelmedi", cls: "text-gray-600", dot: "bg-gray-400" },
    expired_with_offers: { t: "Süresi doldu · teklif kabul edilmedi", cls: "text-gray-600", dot: "bg-gray-400" },
    cancelled:           { t: "Talep sahibi kapattı", cls: "text-gray-600", dot: "bg-gray-400" },
}
const shortTl = v => {
    const n = Number(v)
    if (!n) return "—"
    if (n >= 1e6) return `${String(+(n / 1e6).toFixed(2)).replace(".", ",")} M ₺`
    if (n >= 1e3) return `${Math.round(n / 1e3)} B ₺`
    return `${n} ₺`
}
const fullTl = v => `${Number(v).toLocaleString("tr-TR")} ₺`

function OutcomeBox({ o, budget }) {
    const head = OUTCOME_HEAD[o.kind] || { t: "Talep kapandı", cls: "text-gray-600", dot: "bg-gray-400" }
    const reason = o.kind === "cancelled" && CLOSE_REASON_TEXT[o.reason]
    const closed = o.closed_at ? new Date(o.closed_at).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }) : null
    const Item = ({ label, children }) => (
        <div className="flex items-start justify-between gap-3 py-2 border-b border-gray-100 last:border-0">
            <dt className="text-meta text-gray-500">{label}</dt>
            <dd className="text-body font-medium text-gray-900 text-right tabular-nums">{children}</dd>
        </div>
    )

    return (
        <>
            <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-label="Talep sonucu">
                <dl className={`grid ${budget ? "grid-cols-3" : "grid-cols-2"} divide-x divide-gray-100`}>
                    {[
                        { label: "Gelen teklif", value: o.offer_count },
                        budget && { label: "Bütçe", value: shortTl(budget) },
                        { label: "Anlaşma", value: o.close_price ? shortTl(o.close_price) : "—" },
                    ].filter(Boolean).map(x => (
                        <div key={x.label} className="px-1 py-3 flex flex-col-reverse items-center justify-center text-center gap-1">
                            <dt className="text-label leading-tight text-gray-500">{x.label}</dt>
                            <dd className="text-title font-semibold text-gray-900 tabular-nums leading-none">{x.value}</dd>
                        </div>
                    ))}
                </dl>
                <p className={`flex items-center justify-center gap-1.5 min-h-[36px] px-2 border-t border-gray-100 text-meta font-semibold text-center ${head.cls}`}>
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${head.dot}`} aria-hidden="true" /> {head.t}
                </p>
            </section>

            <section className="bg-white rounded-lg shadow-sm p-4" aria-labelledby="outcome-detail-title">
                <h2 id="outcome-detail-title" className="text-emph font-semibold text-gray-900 flex items-center gap-2 mb-1">
                    <span className="w-7 h-7 rounded-md bg-brand text-ink flex items-center justify-center shrink-0"><Award size={14} strokeWidth={2.25} aria-hidden="true" /></span> Sonuç özeti
                </h2>
                <dl>
                    <Item label="Durum">{head.t}</Item>
                    {reason && <Item label="Neden">{reason}</Item>}
                    <Item label="Gelen teklif">{o.offer_count}</Item>
                    {budget && <Item label="Bütçe">{fullTl(budget)}</Item>}
                    {o.close_price && <Item label="Anlaşılan fiyat"><span className="text-green-700">{fullTl(o.close_price)}</span></Item>}
                    {budget && o.budget_ratio && <Item label="Bütçeye oranı">%{o.budget_ratio}</Item>}
                    {o.stats && (
                        <>
                            <Item label="En düşük teklif">{fullTl(o.stats.min)}</Item>
                            <Item label="Ortalama teklif">{fullTl(o.stats.avg)}</Item>
                            <Item label="En yüksek teklif">{fullTl(o.stats.max)}</Item>
                        </>
                    )}
                    {o.kind === "sold" && o.days_to_close !== null && <Item label="Sonuçlanma süresi">{o.days_to_close === 0 ? "Aynı gün" : `${o.days_to_close} gün`}</Item>}
                    {closed && <Item label="Kapanış">{closed}</Item>}
                </dl>
                {o.kind === "pre_agreement" && <p className="text-meta text-gray-600 mt-2">Talep sahibi bir teklifi kabul etti; satış onayı bekleniyor. Fiyat, satış kesinleşince görünür.</p>}
                {o.kind === "expired_no_offers" && <p className="text-meta text-gray-600 mt-2">Bu talebe süresi içinde teklif verilmedi.</p>}
                {!o.stats && o.offer_count > 0 && (
                    <p className="text-meta text-gray-500 mt-2 leading-relaxed">Teklif fiyat aralığı, satıcıların gizliliği için yalnızca 3 ve daha fazla teklif alan taleplerde gösterilir.</p>
                )}
            </section>
        </>
    )
}

// ── ANA COMPONENT ─────────────────────────────────────────────
export default function DemandDetailPage() {
    const { id } = useParams()
    const navigate = useNavigate()
    // Teklif akışı: ticari hesaplar + teklif yetkisi açık bireysel hesaplar.
    const { user, isAuthenticated, isAdmin, canOffer: isAgent } = useAuth()
    const toast = useToast()

    const [demand, setDemand] = useState(null)
    usePageTitle(demand?.title || "Talep Detayı")
    const [offers, setOffers] = useState([])
    const [myOffer, setMyOffer] = useState(null)
    const [loading, setLoading] = useState(true)
    const [editingMyOffer, setEditingMyOffer] = useState(false)
    const [offerSort, setOfferSort] = useState("price_asc")
    const [offerFilter, setOfferFilter] = useState("all")

    // "Portföyümdeki İlanlar ile Eşleştir" — 2026-08-26, Gökay: sağdaki
    // statik "Aranan Araç/Gayrimenkul Teknik Özellikleri" kartı kaldırıldı,
    // yerine agent'ın kendi portföyünden bu talebe uygun ilanları (gerçek
    // benzerlik yüzdesiyle, bkz. PortfolioMatcher/matchingPortfolio uç
    // noktası) doğrudan sayfada listeleyip, satır üzerinden akordiyon
    // şeklinde açılan küçük bir fiyat+mesaj formuyla teklif göndermesini
    // sağlayan akış.
    const [matchOpen, setMatchOpen] = useState(false)
    const [matching, setMatching] = useState(false)
    const [matchFetched, setMatchFetched] = useState(false)
    const [matchItems, setMatchItems] = useState([])
    const [offeringItemId, setOfferingItemId] = useState(null)
    const [offerDraft, setOfferDraft] = useState({ price: "", message: "", option_days: DEFAULT_OPTION_DAYS })
    const [submittingOffer, setSubmittingOffer] = useState(false)

    // bkz. portfolioMatch useEffect'indeki aynı not — demand.category ARTIK
    // genelde bir YAPRAK kategori, kök karşılaştırması için
    // category_root_slug (backend DemandController::show()) kullanılmalı.
    const isEmlak = (demand?.category_root_slug || demand?.category?.slug) === "gayrimenkul"
    const isVasita = (demand?.category_root_slug || demand?.category?.slug) === "vasita"
    const isOwner = user?.id === demand?.user_id
    // 2026-10-03, Gökay: alıcının bütçesi satıcılara gösterilmiyor — bütçeyi
    // görünce teklifler bütçeye göre şekilleniyordu (bütçenin altında teklif
    // verebilecek olan da bütçeye yaklaşıyor). Sadece talep sahibi ve admin
    // görür. Not: API (DemandController::show) max_budget'ı hâlâ döndürüyor,
    // bu sadece arayüzde gizleme.
    const canSeeBudget = isOwner || isAdmin
    const features = demand?.features || {}

    // Üst kart "Aranan Detayları" ızgarası — 2026-08-26, Gökay'ın gönderdiği
    // ekran görüntüsündeki gibi (kategoriye göre en önemli birkaç kriter,
    // sağdaki portföy eşleştirme akışındaki tam listeden BAĞIMSIZ, sadece
    // bir özet görünümü).
    const headlineSpecs = isVasita ? [
        { label: "Araç Kategorisi", value: features.arac_tipi || demand?.category?.name },
        { label: "Yakıt Tipi", value: features.yakit },
        { label: "Vites", value: features.vites },
        { label: "Renk", value: features.renk },
        { label: "Maksimum KM", value: features.km ? `${Number(features.km).toLocaleString("tr-TR")} km'ye kadar` : null, isRed: true },
        { label: "Boya & Değişen", value: (features.boya_durumu || features.degisen_parca) ? "Kabul Edilebilir" : null },
    ] : isEmlak ? [
        { label: "Emlak Tipi", value: features.emlak_tipi },
        { label: "Oda Sayısı", value: features.oda_sayisi },
        { label: "Metrekare", value: features.metrekare && `${features.metrekare} m²` },
        { label: "Isıtma", value: features.isitma },
        { label: "Kat", value: features.kat },
        { label: "Yapı Yaşı", value: features.yapi_yasi },
    ] : []
    const visibleHeadlineSpecs = headlineSpecs.filter(s => s.value)

    // 2026-09-30, Gökay: "sayfalarda gezin, eksikleri düzelt" — yukarıdaki sabit
    // anahtar listesi (arac_tipi, emlak_tipi, yapi_yasi...) yeni kategori
    // formlarındaki alanları (imar durumu, m² aralığı, marka/model/yıl...)
    // hiç göstermiyordu; gösterdiklerinde de ham kod ("dizel", "konut") çıkıyordu.
    // Artık talebin KENDİ kategori formunun şemasından okunuyor — her alan kendi
    // etiketi ve seçenek adıyla (describeDynamicFieldValue). Formu olmayan eski
    // talepler (ör. kök "Vasıta") için eski sabit liste yedek olarak kalıyor.
    const [categorySchema, setCategorySchema] = useState([])
    useEffect(() => {
        if (!demand?.category?.slug) return
        getCategories()
            .then(tree => setCategorySchema(findCategoryBySlug(tree || [], demand.category.slug)?.form_schema || []))
            .catch(() => setCategorySchema([]))
    }, [demand?.category?.slug])
    const schemaSpecs = categorySchema
        .filter(f => f.key !== "konum" && !String(f.type || "").startsWith("system_") && !["divider", "info_text", "file"].includes(f.type))
        .map(f => {
            const raw = features[f.key]
            if (f.type === "toggle") return raw ? { label: f.label, value: "Evet" } : null
            const value = describeDynamicFieldValue(f, raw)
            return value ? { label: f.label, value, wide: f.type === "cascade" || f.type === "checkbox" } : null
        })
        .filter(Boolean)
    const specs = schemaSpecs.length ? schemaSpecs : visibleHeadlineSpecs
    const budgetText = canSeeBudget && demand?.max_budget
        ? (demand.min_budget ? `${Number(demand.min_budget).toLocaleString("tr-TR")} – ${Number(demand.max_budget).toLocaleString("tr-TR")} ₺` : `En fazla ${Number(demand.max_budget).toLocaleString("tr-TR")} ₺`)
        : null
    // 2026-10-03, Gökay: konum etiketi büyükten küçüğe "İl, İlçe, Mahalle" —
    // eskiden ayrı satırda duran "Tercih edilen mahalleler" de buraya eklendi.
    // 2'den fazla mahalle varsa ilk 2'si + "+N"; tamamı title'da.
    const mahalleler = Array.isArray(features.mahalleler) ? features.mahalleler : []
    const locationText = [features.il, features.ilce].filter(Boolean).join(", ") || demand?.district || null
    const locationFull = [locationText, ...mahalleler].filter(Boolean).join(", ") || null
    const locationShort = [locationText, ...mahalleler.slice(0, 2)].filter(Boolean).join(", ")
        + (mahalleler.length > 2 ? ` +${mahalleler.length - 2}` : "")

    const visibleOffers = useMemo(() => {
        let list = [...offers]
        if (offerFilter === "favorites") list = list.filter(o => o.is_favorited)
        else if (offerFilter === "pending") list = list.filter(o => ["pending", "reviewing"].includes(o.status))
        else if (offerFilter !== "all") list = list.filter(o => o.status === offerFilter)
        const trustOf = o => o.seller_card?.trust ?? -1 // puanı olmayanlar sona
        switch (offerSort) {
            case "price_asc": list.sort((a, b) => Number(a.price) - Number(b.price)); break
            case "price_desc": list.sort((a, b) => Number(b.price) - Number(a.price)); break
            case "trust_desc": list.sort((a, b) => trustOf(b) - trustOf(a)); break
            case "date_new": list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); break
            case "date_old": list.sort((a, b) => new Date(a.created_at) - new Date(b.created_at)); break
            default: break
        }
        return list
    }, [offers, offerSort, offerFilter])

    // Kategori bazlı teklif YETKİSİ (capability) — artık backend'den geliyor
    // (bkz. DemandController::show → CategoryAccessService::hasOfferCapability).
    // Eskiden burada kullanıcının agent_type ENUM'una (emlakci/galerici)
    // bakılıyordu — AccountTypeGroup sistemine geçilince yeni hesaplarda bu
    // alan boş kaldığından yetkisi OLAN kullanıcılara bile "yetkiniz yok"
    // uyarısı gösteriliyordu (ör. Vasıta Uzmanı'na Vasıta talebinde). Gerçek
    // kaynak user_category_permissions olduğu için artık orayı yansıtan
    // demand.can_offer_capability alanına bakıyoruz.
    const canOffer = useMemo(() => {
        if (!isAgent || !demand || isOwner) return false
        return !!demand.can_offer_capability
    }, [isAgent, isOwner, demand])

    useEffect(() => {
        setLoading(true)
        api.get(`/demands/${id}`)
            .then(res => setDemand(res.data.data || res.data))
            .catch(() => navigate("/market"))
            .finally(() => setLoading(false))
    }, [id, navigate])

    useEffect(() => {
        if (!demand || !isOwner) return
        api.get(`/buyer/demands/${id}/offers`)
            .then(res => setOffers(res.data.data || res.data || []))
            .catch(() => setOffers([]))
    }, [demand, isOwner, id])

    useEffect(() => {
        if (!demand || !isAgent || isOwner) return
        // 2026-09-30: /agent/offers sayfalı (varsayılan 20) — 20'den fazla teklifi
        // olan uzman bu talebe verdiği teklifi göremiyordu; 100'lük sayfa.
        api.get("/agent/offers", { params: { per_page: 100 } })
            .then(res => {
                const list = res.data.data || res.data || []
                setMyOffer(list.find(o => o.demand_id === Number(id)) || null)
            })
            .catch(() => setMyOffer(null))
    }, [demand, isAgent, isOwner, id])

    const loadMatchingPortfolio = () => {
        if (matchFetched) { setMatchOpen(o => !o); return }
        setMatching(true)
        setMatchOpen(true)
        api.get(`/agent/demands/${id}/matching-portfolio`)
            .then(res => setMatchItems(res.data.data || res.data || []))
            .catch(() => setMatchItems([]))
            .finally(() => { setMatching(false); setMatchFetched(true) })
    }

    const toggleOfferForm = (item) => {
        if (offeringItemId === item.id) { setOfferingItemId(null); return }
        // OfferModal.jsx'teki toggleItem ile AYNI ön-doldurma mantığı —
        // "Portföy Fiyatı & Hazır Mesaj" modülü varsa önce o kullanılır.
        const hazirBaslik = item.features?.hazir_mesaj_baslik || ""
        const hazirMetin = item.features?.hazir_mesaj_metin || ""
        let desc
        if (hazirBaslik || hazirMetin) {
            desc = [hazirBaslik, hazirMetin].filter(Boolean).join("\n\n")
        } else {
            const garanti = item.features?.garanti_cumlesi || ""
            desc = [item.description, garanti].filter(Boolean).join("\n\n")
        }
        setOfferDraft(d => ({ price: String(item.price || ""), message: desc, option_days: d.option_days || DEFAULT_OPTION_DAYS }))
        setOfferingItemId(item.id)
    }

    const submitInlineOffer = async (item) => {
        setSubmittingOffer(true)
        try {
            const res = await api.post(`/agent/demands/${id}/offers`, {
                price: offerDraft.price,
                message: offerDraft.message,
                option_days: offerDraft.option_days,
                portfolio_item_id: item.id,
            })
            toast({ message: res.data?.message || "Teklifiniz gönderildi." })
            setMyOffer(res.data?.offer || null)
            setDemand(d => ({ ...d, offers_count: (d.offers_count || 0) + 1 }))
            setOfferingItemId(null)
            setMatchOpen(false)
        } catch (err) {
            const code = err.response?.data?.code
            if (code === "OFFER_NOT_ALLOWED" || code === "CATEGORY_OFFER_NOT_ALLOWED") {
                toast({ message: err.response.data.message || "Bu kategoride teklif verme hakkınız yok. Abonelik satın alın veya kontör yükleyin.", type: "error" })
            } else {
                toast({ message: err.response?.data?.message || "Teklif gönderilemedi.", type: "error" })
            }
        } finally {
            setSubmittingOffer(false)
        }
    }

    const handleCancelOffer = async (offerId) => {
        if (!window.confirm("Teklifinizi geri çekmek istediğinize emin misiniz?")) return
        try {
            // 2026-09-29: sunucu mesajı iade bilgisini de içeriyor
            // ("... 1 kontör hesabınıza iade edildi.").
            const res = await api.post(`/agent/offers/${offerId}/cancel`)
            toast({ message: res.data?.message || "Teklifiniz iptal edildi." })
            setMyOffer(null)
        } catch (err) { toast({ message: err.response?.data?.message || "İptal başarısız.", type: "error" }) }
    }

    if (loading) return (
        <div className="min-h-screen flex flex-col">
            <Header />
            <div className="flex flex-col items-center justify-center flex-1 gap-3">
                <div className="w-7 h-7 border-2 border-purple-700 border-t-transparent rounded-full animate-spin" role="status" aria-label="Yükleniyor" />
                <p className="text-body text-gray-500">Talep bilgileri yükleniyor…</p>
            </div>
        </div>
    )
    if (!demand) return null

    return (
        <div className="min-h-screen flex flex-col">
            <Header />
            <div className={`max-w-site mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>

                {/* 2026-10-03, Gökay: breadcrumb (Ana Sayfa › Pazaryeri › başlık) kaldırıldı. */}

                {/* 2026-08-24, Gökay: "bu paneli kaldırıyoruz, arka alanı anasayfa
                    arka alanı yapıyoruz" — üst bilgi çubuğu (kategori/konum/geri
                    sayım/teklif sayısı/talep no/tarih/durum rozetleri) kaldırıldı,
                    sayfa arka planı anasayfayla AYNI (bg-white) yapıldı (önceden
                    bg-gray-200'dü). "Talep Pazaryerine Dön" linki tek başına kaldı. */}
                {/* 2026-11-26, Gökay: il sayfasındaki (talepler/il/…) gri çizgili üst şerit burada da —
                    solda geri dön, sağda bu ildeki diğer talepler. */}
                <PageStrip onBack={() => navigate(-1)}>
                    {features.il && (
                        <Link to={`/talepler/il/${encodeURIComponent(features.il)}`}
                              className="min-w-0 inline-flex items-center gap-1.5 text-meta font-semibold text-gray-700 hover:text-gray-900 hover:underline">
                            <MapPin size={14} className="text-purple-700 shrink-0" aria-hidden="true" />
                            <span className="truncate">{features.il} talepleri</span>
                        </Link>
                    )}
                </PageStrip>

                {/* ── 8 + 4 ANA GRID ── */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                    {/* ── SOL 8 ── */}
                    <div className="lg:col-span-9 space-y-4">

                        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                            {/* 2026-09-30: başlık bölgesi — gri şerit + BÜYÜK HARF başlık yerine
                                normal yazılı büyük başlık, kategori/konum etiketleri, talep no /
                                tarih / kalan süre / teklif sayısı satırı ve belirgin bütçe. */}
                            <div className="p-5 border-b border-gray-100">
                                {/* 2026-10-02: sağ üst köşede paylaşım ikonları
                                    2026-10-03: yan yana ikonlar yerine il sayfasındaki
                                    (CityDemandsPage) gibi tek "Paylaş" butonu + açılır liste. */}
                                <div className="flex items-start justify-between gap-3 mb-2.5">
                                <div className="flex flex-wrap items-center gap-2 min-w-0">
                                    <span className="inline-flex items-center gap-1.5 text-meta font-medium text-gray-700 bg-gray-100 rounded-md px-2 py-0.5">
                                        <CategoryIcon slug={demand.category?.slug} icon={demand.category?.icon} size={13} fallback={Tag} className="text-gray-500" />
                                        {demand.category?.name || "Talep"}
                                    </span>
                                    {locationFull && (
                                        <span className="inline-flex items-center gap-1.5 text-meta font-medium text-gray-700 bg-gray-100 rounded-md px-2 py-0.5" title={locationFull}>
                                            <MapPin size={13} className="text-gray-500" /> {locationShort}
                                        </span>
                                    )}
                                    <span className={`inline-flex items-center gap-1.5 text-meta font-medium rounded-md px-2 py-0.5 ${demand.status === "active" ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${demand.status === "active" ? "bg-green-500" : "bg-gray-400"}`} />
                                        {demand.status === "active" ? "Aktif" : demand.status === "matched" ? "Ön anlaşma" : demand.status === "completed" ? "Tamamlandı" : demand.status === "expired" ? "Süresi doldu" : "Kapalı"}
                                    </span>
                                </div>
                                    <ShareButtons variant="menu" className="shrink-0 -mt-1"
                                        // Botlar için talebe özel önizleme (og:title "… arıyorum"); insanlar /market/{id}'ye yönlenir.
                                        url={demand.moderation_status === "approved" ? `${window.location.origin}/api/s/t/${demand.id}` : undefined}
                                        title={`${searchTitle(demand.title)} — sizde varsa Teklif Meydanı'nda teklif verin`} />
                                </div>
                                <h1 className="text-page font-semibold text-gray-900 leading-snug">{demand.title}</h1>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-meta text-gray-500">
                                    <span className="inline-flex items-center gap-1.5 tabular-nums"><Hash size={13} className="text-gray-400" />Talep {demand.id}</span>
                                    {demand.created_at && <span className="inline-flex items-center gap-1.5"><Calendar size={13} className="text-gray-400" />{formatDateTime(demand.created_at)}</span>}
                                    {demand.expires_at && <span className="inline-flex items-center gap-1.5"><Clock size={13} className="text-gray-400" /><CountdownInline expiresAt={demand.expires_at} className="text-meta" /></span>}
                                    <span className="inline-flex items-center gap-1.5 tabular-nums"><MessageSquare size={13} className="text-gray-400" />{demand.offers_count || 0} teklif</span>
                                </div>
                                {budgetText && (
                                    <div className="mt-4 inline-flex items-center gap-3 bg-brand-soft rounded-lg pl-2.5 pr-4 py-2.5">
                                        <span className="w-9 h-9 rounded-md bg-brand text-ink flex items-center justify-center shrink-0"><Wallet size={16} aria-hidden="true" /></span>
                                        <div>
                                            <p className="text-label text-gray-600">Alıcının bütçesi <span className="text-gray-500">· satıcılara gösterilmez</span></p>
                                            <p className="text-title font-semibold text-gray-900 tabular-nums">{budgetText}</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {demand.description && (
                            <WidgetShell icon={FileText} tone="slate" title="Açıklama" headingLevel="h2">
                                <p className="text-body text-gray-700 leading-relaxed bg-gray-50 rounded-md p-3 whitespace-pre-line">{demand.description}</p>
                            </WidgetShell>
                        )}

                        {specs.length > 0 && (
                            <WidgetShell icon={ListChecks} title="Aranan özellikler" headingLevel="h2"
                                         aside={<span className="text-label text-gray-500 tabular-nums">{specs.length} kriter</span>}>
                                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {specs.map(sp => (
                                        <div key={sp.label} className={`bg-gray-50 rounded-md px-3 py-2.5 ${sp.wide ? "col-span-2 sm:col-span-3" : ""}`}>
                                            <dt className="text-label text-gray-500">{sp.label}</dt>
                                            <dd className={`text-body font-semibold mt-0.5 ${sp.isRed ? "text-red-600" : "text-gray-900"}`}>{sp.value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </WidgetShell>
                        )}

                                {/* Gelen Teklifler — 2026-08-26, Gökay: "Aranan Araç Detayları
                                    kısmının altına al" — ayrı bir kart olmaktan çıkıp AYNI panelin
                                    içine, aynı bölüm dilinde (border-t ayraç + [9-11px] punto
                                    skalası) taşındı. Kabul Edilebilir/Edilemez kutularının ALTINA
                                    (eski sırasına) alındı. */}
                                {isOwner && (
                                    <WidgetShell icon={Send} title="Gelen teklifler" headingLevel="h2"
                                                 aside={<span className="rounded-full bg-ink text-brand text-label font-bold px-2 py-px tabular-nums">{offers.length}</span>}>
                                        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                                            <div role="tablist" aria-label="Teklif durumu" className="flex items-center gap-0.5 p-0.5 rounded-lg bg-gray-100 flex-wrap">
                                                {[
                                                    { key: "all", label: "Tümü" },
                                                    { key: "pending", label: "Değerlendirmede" },
                                                    { key: "accepted", label: "Kabul Edilen" },
                                                    { key: "rejected", label: "Elenen" },
                                                    { key: "withdrawn", label: "Geri Çekilen" },
                                                    { key: "favorites", label: "Favoriler" },
                                                ].map(f => (
                                                    <button key={f.key} type="button" role="tab" aria-selected={offerFilter === f.key} onClick={() => setOfferFilter(f.key)}
                                                            className={`h-7 px-2.5 rounded-md text-label font-semibold whitespace-nowrap transition-colors ${
                                                                offerFilter === f.key ? "bg-header text-white shadow-sm" : "text-gray-600 hover:text-ink"
                                                            }`}>
                                                        {f.label}
                                                    </button>
                                                ))}
                                            </div>
                                            <select value={offerSort} onChange={e => setOfferSort(e.target.value)}
                                                    aria-label="Teklif sıralaması"
                                                    className="h-8 text-meta text-gray-700 bg-white border border-gray-200 rounded-md px-2 outline-none cursor-pointer focus:border-header">
                                                <option value="price_asc">Fiyat: Düşükten Yükseğe</option>
                                                <option value="price_desc">Fiyat: Yüksekten Düşüğe</option>
                                                <option value="trust_desc">Firma Güvenilirliği</option>
                                                <option value="date_new">Tarih: En Yeni</option>
                                                <option value="date_old">Tarih: En Eski</option>
                                            </select>
                                        </div>
                                        {offers.length === 0 ? (
                                            <div className="text-center py-6">
                                                <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2">
                                                    <Inbox className="text-gray-400" size={18} />
                                                </div>
                                                <p className="text-meta font-bold text-gray-700">Henüz teklif iletilmemiş</p>
                                                <p className="text-meta text-gray-500 font-medium mt-1">
                                                    Bu talep için şu an herhangi bir teklif bulunmuyor.<br />Yeni teklifler geldiğinde burada listeleyeceğiz.
                                                </p>
                                            </div>
                                        ) : visibleOffers.length === 0 ? (
                                            <div className="text-center py-6">
                                                <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2">
                                                    <Inbox className="text-gray-400" size={18} />
                                                </div>
                                                <p className="text-meta font-bold text-gray-700">Bu filtreye uyan teklif yok</p>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[600px] overflow-y-auto">
                                                {visibleOffers.map(offer => <OfferRow key={offer.id} offer={offer} demand={demand} />)}
                                            </div>
                                        )}
                                    </WidgetShell>
                                )}

                        {/* Verdiğiniz Teklif (uzman) — widget */}
                        {isAgent && !isOwner && myOffer && (() => {
                            const st = myOffer.status === "accepted"
                                ? (myOffer.sale_confirmed_at ? ["Satış tamamlandı", "bg-green-600 text-white"] : ["Kabul edildi · ön anlaşma", "bg-green-50 text-green-700"])
                                : myOffer.status === "rejected" ? ["Elendi", "bg-gray-100 text-gray-500"]
                                    : myOffer.status === "withdrawn" ? ["Geri çekildi", "bg-gray-100 text-gray-600"]
                                        : ["Beklemede", "bg-brand-soft text-ink"]
                            const pf = myOffer.portfolio_item?.features || {}
                            const summary = [pf.yil, pf.marka, pf.model].filter(Boolean).join(" ") || myOffer.portfolio_item?.title
                            return (
                                <WidgetShell icon={Send} title="Verdiğiniz teklif" headingLevel="h2" className={myOffer.status === "rejected" ? "opacity-70" : ""}
                                             aside={<span className={`rounded-full text-label font-bold px-2 py-0.5 ${st[1]}`}>{st[0]}</span>}>
                                    <div className="flex flex-wrap items-center gap-3">
                                        <div className="min-w-0">
                                            <p className={`text-title font-bold tabular-nums leading-tight ${myOffer.status === "accepted" ? "text-green-700" : myOffer.status === "rejected" ? "text-gray-400" : "text-gray-900"}`}>
                                                {Number(myOffer.price).toLocaleString("tr-TR")} ₺
                                            </p>
                                            <p className="text-label text-gray-500 mt-0.5">{timeAgo(myOffer.created_at)}</p>
                                        </div>
                                        {summary && (
                                            <span className="flex items-center gap-1.5 bg-gray-50 px-2.5 py-1.5 rounded-md min-w-0 max-w-full">
                                                <Car size={13} className="text-gray-400 shrink-0" aria-hidden="true" />
                                                <span className="text-meta font-semibold text-gray-700 truncate">{summary}</span>
                                            </span>
                                        )}
                                        <div className="flex items-center gap-1.5 ml-auto">
                                            {["pending", "reviewing"].includes(myOffer.status) && (
                                                <button onClick={() => handleCancelOffer(myOffer.id)} title="Teklifi geri çek"
                                                        className="h-8 px-2.5 flex items-center gap-1 rounded-md text-label font-semibold text-gray-600 hover:text-red-600 border border-gray-200 hover:border-red-200 hover:bg-red-50 transition-colors">
                                                    <XCircle size={13} aria-hidden="true" /> Geri çek
                                                </button>
                                            )}
                                            {(myOffer.status === "pending" || myOffer.status === "withdrawn") && (
                                                <button onClick={() => setEditingMyOffer(true)} title={myOffer.status === "withdrawn" ? "Teklifi düzenle ve yeniden gönder" : "Teklifi düzenle"}
                                                        className="h-8 px-2.5 flex items-center gap-1 rounded-md bg-brand hover:bg-brand-hover text-ink text-label font-bold transition-colors">
                                                    <Pencil size={12} aria-hidden="true" /> Düzenle
                                                </button>
                                            )}
                                            <button onClick={() => navigate(`/market/${demand.id}/offers/${myOffer.id}`)}
                                                    title={myOffer.status === "accepted" ? "Müşteri iletişim bilgisini gör" : "Teklif detayını gör"}
                                                    className="h-8 px-2.5 flex items-center gap-1 rounded-md bg-ink hover:bg-gray-800 text-white text-label font-bold transition-colors">
                                                <Eye size={12} aria-hidden="true" /> Detay
                                            </button>
                                        </div>
                                    </div>
                                </WidgetShell>
                            )
                        })()}

                        {!isAuthenticated && demand.status === "active" && (
                            <button onClick={() => navigate("/login")}
                                    className="w-full min-h-[48px] bg-brand hover:bg-brand-hover text-ink font-semibold text-emph px-4 rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2">
                                <Plus size={16} /> Giriş yapın ve teklif verin
                            </button>
                        )}

                        {demand.status === "completed" && (
                            <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
                                <CheckCircle size={14} className="text-green-600 flex-shrink-0" />
                                <div>
                                    <p className="font-bold text-meta text-green-800">Süreç Kapandı</p>
                                    <p className="text-meta text-green-700 mt-0.5">Satış onaylandı.</p>
                                </div>
                            </div>
                        )}

                        {demand.status === "matched" && (
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-center gap-3">
                                <Clock size={14} className="text-amber-600 flex-shrink-0" />
                                <div>
                                    <p className="font-bold text-meta text-amber-800">Ön Anlaşma Sağlandı</p>
                                    <p className="text-meta text-amber-700 mt-0.5">Bir teklif kabul edildi, satış onayı bekleniyor.</p>
                                </div>
                            </div>
                        )}

                        <WidgetShell icon={ShieldCheck} tone="slate" title="Yalnızca onaylı satıcılar teklif verebilir" headingLevel="h2">
                            <p className="text-meta text-gray-600 leading-relaxed">Teklifler, kimliği ve yetki belgesi doğrulanmış satıcılar tarafından verilir; iletişim bilgileriniz teklif kabul edilene kadar paylaşılmaz.</p>
                        </WidgetShell>

                        {isAgent && !isOwner && (
                            <WidgetShell icon={Lightbulb} title="Nasıl kazanırım?" headingLevel="h2">
                                <p className="text-meta text-gray-600 leading-relaxed">Rekabetçi fiyatlı, dürüst portföy teklifleri tercih edilir. Talebin aradığı özelliklere ne kadar uyarsanız eşleşme yüzdeniz o kadar yüksek görünür.</p>
                            </WidgetShell>
                        )}

                    </div>

                    {/* ── YAN SÜTUN (2026-10-02: masaüstünde SOLDA, şehir sayfasıyla aynı
                        düzen; mobilde içerikten sonra). Sıra: alıcı kartı, sonuç, akış. ── */}
                    <div className="lg:col-span-3 lg:order-first space-y-3 lg:sticky lg:top-4 self-start">
                        {/* Alıcı kartı — talep sahibinin maskelenmiş kimliği (ham ad API'den gelmez). */}
                        {/* 2026-11-26, Gökay: başlık/ikon ve baş harf yuvarlağı kaldırıldı — yalnızca ad, doğrulama, güvenli ticaret. */}
                        <section className="bg-white rounded-lg shadow-sm p-3.5" aria-label="Alıcı">
                            <p className="font-semibold text-gray-900 text-body truncate">{demand.owner_masked_name || "Alıcı"}</p>
                            <p className="text-meta text-gray-500">Doğrulanmış üye</p>
                            <p className="flex items-center gap-1.5 text-meta font-medium text-green-700 bg-green-50 px-2.5 py-1.5 rounded-md mt-3">
                                <ShieldCheck size={13} aria-hidden="true" /> Güvenli ticaret üyesi
                            </p>
                        </section>

                        {/* Teklif Ver — Portföyümle Eşleştir (2026-11-27, Gökay: sol sütunda alıcı kartının altına, 2. sıraya alındı) */}
                        {isAgent && !isOwner && !myOffer && demand.status === "active" && (
                            <div className="space-y-2">
                                {!canOffer && (
                                    <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-100 rounded-lg">
                                        <AlertCircle size={13} className="text-amber-600 mt-0.5 flex-shrink-0" />
                                        <p className="text-meta text-amber-700 font-bold">
                                            {demand?.new_vehicle_restricted
                                                ? "Sıfır araç taleplerine yalnızca yetkili bayi ve plazalar teklif verebilir."
                                                : <>Hesap tipiniz{demand?.category?.name ? ` "${demand.category.name}"` : " bu"} kategorisinde teklif vermeye yetkili değil.</>}
                                        </p>
                                    </div>
                                )}

                                {canOffer && (
                                    <WidgetShell icon={Target} title="Teklif verin" headingLevel="h2" bodyClass="">
                                        <p className="px-3.5 pb-2.5 text-meta text-gray-600 leading-relaxed">Portföyünüzdeki uygun ilanları bu taleple eşleştirin, en uygun ilanla teklif verin.</p>
                                        <div className="px-3.5 pb-3.5">
                                            <button onClick={loadMatchingPortfolio}
                                                    className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg bg-brand hover:bg-brand-hover text-ink font-bold text-body px-4 transition-colors">
                                                <Sparkles size={15} aria-hidden="true" /> Portföyümdeki ilanlarla eşleştir
                                            </button>
                                        </div>

                                        {matchOpen && (
                                            <div className="border-t border-gray-100">
                                                {matching ? (
                                                    <div className="flex items-center justify-center gap-2 py-5">
                                                        <div className="w-3.5 h-3.5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                                                        <span className="text-meta font-bold text-gray-500">Portföyünüz taranıyor...</span>
                                                    </div>
                                                ) : matchItems.length === 0 ? (
                                                    <div className="text-center py-5 px-3">
                                                        <p className="text-label font-bold text-gray-500">
                                                            Bu talebe uygun, satışta olan portföy kaydınız bulunmuyor.
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <div className="divide-y divide-gray-100 max-h-[420px] overflow-y-auto">
                                                        {matchItems.map(item => {
                                                            const col = matchColor(item.match_percent ?? 0)
                                                            const ItemIcon = item.type === "vasita" ? Car : Building2
                                                            const isFormOpen = offeringItemId === item.id
                                                            return (
                                                                <div key={item.id}>
                                                                    <div className="flex items-center gap-2.5 p-3">
                                                                        {item.cover ? (
                                                                            <img src={item.cover} alt={item.title} loading="lazy" className="w-10 h-10 rounded-md object-cover flex-shrink-0 border border-gray-100" />
                                                                        ) : (
                                                                            <div className="w-10 h-10 rounded-md bg-gray-50 border border-gray-100 flex items-center justify-center text-gray-300 flex-shrink-0">
                                                                                <ItemIcon size={16} />
                                                                            </div>
                                                                        )}
                                                                        <div className="flex-1 min-w-0">
                                                                            <p className="text-label font-bold text-gray-900 truncate">{item.title}</p>
                                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                                <p className="text-meta text-gray-500">{item.price ? `${Number(item.price).toLocaleString("tr-TR")} ₺` : "Fiyat yok"}</p>
                                                                                <span className={`text-label font-bold px-1.5 py-0.5 rounded-lg border ${col.bg} ${col.text}`}>%{item.match_percent ?? 0} eşleşme</span>
                                                                            </div>
                                                                        </div>
                                                                        <button onClick={() => toggleOfferForm(item)}
                                                                                className={`flex-shrink-0 text-label font-semibold px-2.5 py-1.5 rounded-md border transition-all ${
                                                                                    isFormOpen ? "bg-gray-100 text-gray-500 border-gray-200" : "bg-brand text-ink border-brand-hover hover:bg-brand-hover"
                                                                                }`}>
                                                                            {isFormOpen ? "Vazgeç" : "Teklif Ver"}
                                                                        </button>
                                                                    </div>

                                                                    {isFormOpen && (
                                                                        <div className="px-3 pb-3 space-y-2 bg-gray-50/60">
                                                                            <input aria-label="Teklif fiyatı (₺)" type="number" min="0" placeholder="Teklif fiyatı (₺)"
                                                                                   value={offerDraft.price}
                                                                                   onChange={e => setOfferDraft(d => ({ ...d, price: e.target.value }))}
                                                                                   className="w-full px-3 py-2 border border-gray-300 rounded-md text-meta font-bold text-gray-900 outline-none focus:ring-2 focus:ring-purple-400 focus:border-purple-400" />
                                                                            <OptionDaysSelect compact value={offerDraft.option_days} onChange={d => setOfferDraft(o => ({ ...o, option_days: d }))} />
                                                                            <textarea aria-label="Mesajınız (isteğe bağlı)" rows={2} placeholder="Mesajınız (opsiyonel)"
                                                                                      value={offerDraft.message}
                                                                                      onChange={e => setOfferDraft(d => ({ ...d, message: e.target.value }))}
                                                                                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-meta resize-none outline-none focus:ring-2 focus:ring-purple-400 focus:border-purple-400" />
                                                                            <button onClick={() => submitInlineOffer(item)} disabled={submittingOffer}
                                                                                    className="w-full flex items-center justify-center gap-1.5 bg-brand hover:bg-brand-hover disabled:opacity-50 text-ink font-semibold text-meta py-2 rounded-lg transition-all">
                                                                                {submittingOffer ? <div className="w-3 h-3 border-2 border-white/60 border-t-transparent rounded-full animate-spin" /> : <Send size={11} />}
                                                                                Teklifimi Gönder
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </WidgetShell>
                                )}
                            </div>
                        )}

                        {/* W13 Talep süreci — açıldı → teklifler → opsiyon → sonuç. */}
                        <DemandTimelineWidget data={{
                            // 2026-12-03: "Talep açıldı" her zaman tamamlanmış; açık talepte sıradaki adım teklifler, kapanınca hepsi tamam
                            step: ["active", "pending"].includes(demand.status) ? 1 : demand.status === "matched" ? 2 : 4,
                            offers: demand.offers_count || 0,
                            expires_in_days: demand.expires_at ? Math.max(0, Math.ceil((new Date(demand.expires_at) - Date.now()) / 86400000)) : 0,
                            option: demand.option_info,
                        }} />

                        {/* 2026-11-17: talep sahibine W32 paylaş (az teklifliyken) + W47 güvenli alışveriş. */}
                        {isOwner && <DemandOwnerWidgets demand={demand} />}

                        {/* Kapanmış talepte sonuç — alıcı kartının hemen altında. */}
                        {demand.outcome && <OutcomeBox o={demand.outcome} budget={canSeeBudget ? demand.max_budget : null} />}

                        {/* 2026-10-07: sponsorlu alan (300×250), talebin il/kategorisine hedeflenir — bkz. AdSlot.jsx */}
                        <AdSlot placement="demand_detail" variant="box" il={features.il} category={demand.category?.slug} />

                        <SimilarDemands demand={demand} showBudget={isAdmin} />

                    </div>
                </div>
            </div>

            <OfferModal open={editingMyOffer}
                        offer={editingMyOffer ? myOffer : null}
                        onClose={() => setEditingMyOffer(false)}
                        onSuccess={() => {
                            setEditingMyOffer(false)
                            api.get("/agent/offers")
                                .then(res => {
                                    const list = res.data.data || res.data || []
                                    setMyOffer(list.find(o => o.demand_id === Number(id)) || null)
                                })
                                .catch(() => {})
                        }} />
            <Footer />
        </div>
    )
}
