// ─────────────────────────────────────────────────────────────
// DemandDetailPage.jsx
// Tek bir talebin (demand) detay sayfası.
//   - Sol: açıklama + kategoriye özel teknik kriterler (features)
//   - Sağ: agent için "Teklif Ver" akışı / talep sahibi için gelen
//     tekliflerin listesi (sıralama + filtre)
// Teklif verme formu → OfferModal.jsx
// Tekliflerin kabul/red edilmesi ayrı bir sayfada olacak
// (/market/:demandId/offers/:offerId — OfferDetailPage, henüz kurulmadı).
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useMemo } from "react"
import { useParams, useNavigate } from "react-router-dom"
import {
    ArrowLeft, MapPin, Clock, CheckCircle,
    Building2, Car, Send, AlertCircle, XCircle,
    ShieldCheck, Activity, HelpCircle, Inbox,
    AlertTriangle, X, MessageSquare, Star,
    Calendar, Plus, Pencil, Eye, Sparkles,
} from "lucide-react"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import Breadcrumb from "@/components/ui/Breadcrumb"
import { CountdownBadge } from "@/components/ui/Countdown.jsx"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast.jsx"
import OfferModal from "@/components/market/OfferModal"
import api from "@/lib/axios"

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
function OfferRow({ offer, demand }) {
    const navigate = useNavigate()
    const isAccepted = offer.status === "accepted"
    const isRejected = offer.status === "rejected"
    const isSold = offer.portfolio_item?.status === "sold"
    const trust = Math.round(offer.user?.trust_score ?? offer.user?.reliability_score ?? 100)
    const trustCls = trust >= 90 ? "bg-green-50 text-green-700 border-green-200"
        : trust >= 70 ? "bg-purple-50 text-purple-700 border-purple-200"
            : "bg-amber-50 text-amber-700 border-amber-200"

    return (
        <div className={`bg-white border rounded p-2.5 shadow-sm relative overflow-hidden transition-all ${
            isSold ? "border-red-300 bg-red-50/30"
                : isAccepted ? "border-green-400 ring-1 ring-green-50"
                    : isRejected ? "border-gray-200 opacity-60 bg-gray-50/40"
                        : "border-gray-200 hover:border-gray-300 hover:shadow"
        }`}>
            <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-bold text-gray-700 text-[11px] truncate max-w-[62%]">
                    {offer.user?.company_name || offer.user?.name}
                </span>
                <span className={`text-[7px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded border flex-shrink-0 flex items-center gap-0.5 ${trustCls}`}>
                    <ShieldCheck size={8} /> %{trust}
                </span>
            </div>
            <div className="mb-1.5">
                <span className={`text-[7px] font-bold px-1.5 py-0.5 rounded ${offer.user?.agent_type ? "bg-indigo-50 text-indigo-600" : "bg-gray-100 text-gray-500"}`}>
                    {offer.user?.agent_type ? "Kurumsal Satıcı" : "Bireysel Satıcı"}
                </span>
            </div>

            {isSold && (
                <div className="flex items-center gap-1.5 bg-red-100 border border-red-200 text-red-700 rounded px-1.5 py-1 mb-1.5">
                    <AlertTriangle size={10} className="flex-shrink-0" />
                    <span className="text-[8px] font-bold uppercase tracking-wider">
                        Araç Satıldı{offer.portfolio_item?.sold_at ? ` · ${formatDateTime(offer.portfolio_item.sold_at)}` : ""}
                    </span>
                </div>
            )}

            <div className="flex items-center justify-between gap-2">
                <p className={`text-xs font-bold tracking-tight ${isAccepted ? "text-green-700" : "text-purple-900"}`}>
                    {formatPrice(offer.price)}
                </p>
                <button onClick={() => navigate(`/market/${demand.id}/offers/${offer.id}`)}
                        className="py-1 px-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-600 text-[8px] font-bold uppercase tracking-wider rounded flex items-center justify-center gap-1 transition-all flex-shrink-0">
                    <Eye size={9} /> Detay
                </button>
            </div>
        </div>
    )
}

// ── ANA COMPONENT ─────────────────────────────────────────────
export default function DemandDetailPage() {
    const { id } = useParams()
    const navigate = useNavigate()
    const { user, isAuthenticated, isAgent } = useAuth()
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
    const [offerDraft, setOfferDraft] = useState({ price: "", message: "" })
    const [submittingOffer, setSubmittingOffer] = useState(false)

    // bkz. portfolioMatch useEffect'indeki aynı not — demand.category ARTIK
    // genelde bir YAPRAK kategori, kök karşılaştırması için
    // category_root_slug (backend DemandController::show()) kullanılmalı.
    const isEmlak = (demand?.category_root_slug || demand?.category?.slug) === "gayrimenkul"
    const isVasita = (demand?.category_root_slug || demand?.category?.slug) === "vasita"
    const isOwner = user?.id === demand?.user_id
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

    const visibleOffers = useMemo(() => {
        let list = [...offers]
        if (offerFilter !== "all") list = list.filter(o => o.status === offerFilter)
        const trustOf = o => Math.round(o.user?.trust_score ?? o.user?.reliability_score ?? 100)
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
        api.get("/agent/offers")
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
        setOfferDraft({ price: String(item.price || ""), message: desc })
        setOfferingItemId(item.id)
    }

    const submitInlineOffer = async (item) => {
        setSubmittingOffer(true)
        try {
            const res = await api.post(`/agent/demands/${id}/offers`, {
                price: offerDraft.price,
                message: offerDraft.message,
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
                <div className="w-8 h-8 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Talep Bilgileri Alınıyor...</p>
            </div>
        </div>
    )
    if (!demand) return null

    return (
        <div className="min-h-screen flex flex-col">
            <Header />
            <div className={`max-w-[1200px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>

                <Breadcrumb items={[
                    { label: "Ana Sayfa", onClick: () => navigate("/") },
                    { label: "Pazaryeri", onClick: () => navigate("/market") },
                    { label: demand.title },
                ]} />

                {/* 2026-08-24, Gökay: "bu paneli kaldırıyoruz, arka alanı anasayfa
                    arka alanı yapıyoruz" — üst bilgi çubuğu (kategori/konum/geri
                    sayım/teklif sayısı/talep no/tarih/durum rozetleri) kaldırıldı,
                    sayfa arka planı anasayfayla AYNI (bg-white) yapıldı (önceden
                    bg-gray-200'dü). "Talep Pazaryerine Dön" linki tek başına kaldı. */}
                <button onClick={() => navigate(-1)}
                        className="mb-4 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-gray-500 hover:text-purple-700 transition-colors">
                    <ArrowLeft size={14} /> Talep Pazaryerine Dön
                </button>

                {/* ── 8 + 4 ANA GRID ── */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

                    {/* ── SOL 8 ── */}
                    <div className="lg:col-span-8 space-y-4">

                        <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
                            {/* Sayfa title bölümü — portfolio/:categorySlug/add sayfasındaki
                                panel başlığıyla (bkz. PortfolioCategoryFormPage.jsx "form"
                                slotu: bg-gray-50 border-b + ikon + uppercase kalın başlık +
                                mor nokta/alt yazı) AYNI görsel desen (2026-08-16, Gökay'ın
                                "sayfa title kısımlarını resimdeki gibi yap" isteği). */}
                            <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
                                <h1 className="text-xs sm:text-sm font-bold text-gray-800 uppercase tracking-wide flex items-center gap-1.5">
                                    {isVasita ? <Car className="w-3.5 h-3.5 text-purple-600 flex-shrink-0" /> : <Building2 className="w-3.5 h-3.5 text-purple-600 flex-shrink-0" />}
                                    {demand.title}
                                </h1>
                                <p className="text-[10px] font-medium text-gray-500 mt-0.5 flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block flex-shrink-0" />
                                    {demand.category?.name || "Talep"} Alım Talebi
                                </p>
                            </div>
                            <div className="p-5">
                                {(features.il || features.ilce || demand.district) && (
                                    <p className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500 mb-3">
                                        <MapPin size={11} className="text-purple-400 flex-shrink-0" />
                                        {[features.ilce, features.il].filter(Boolean).join(", ") || demand.district}
                                        {features.mahalleler?.length > 0 && (
                                            <span className="text-gray-400 font-semibold">
                                                · {features.mahalleler.slice(0, 3).join(", ")}
                                                {features.mahalleler.length > 3 ? ` +${features.mahalleler.length - 3} mahalle` : ""}
                                            </span>
                                        )}
                                    </p>
                                )}
                                {demand.description && (
                                    <p className="text-xs text-gray-600 leading-relaxed font-medium bg-gray-50/50 border border-gray-100 rounded p-3 italic mb-3">
                                        "{demand.description}"
                                    </p>
                                )}

                                {visibleHeadlineSpecs.length > 0 && (
                                    <div className="mb-4">
                                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-700 mb-2">
                                            Aranan {isVasita ? "Araç" : "Gayrimenkul"} Detayları
                                        </h3>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                            {visibleHeadlineSpecs.map(s => (
                                                <div key={s.label} className="bg-gray-50 rounded p-2.5">
                                                    <p className="text-[9px] font-semibold text-gray-500 mb-0.5">{s.label}</p>
                                                    <p className={`text-xs font-bold ${s.isRed ? "text-red-600" : "text-gray-900"}`}>{s.value}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {(features.boya_durumu || features.degisen_parca) && (
                                    <div className="bg-orange-50 border border-orange-100 rounded p-2.5 mb-2.5">
                                        <p className="text-[10px] text-orange-900 leading-relaxed">
                                            <span className="font-bold">Kabul Edilebilir Durumlar:</span>{" "}
                                            {[
                                                features.boya_durumu && `Boya Durumu (${features.boya_durumu})`,
                                                features.degisen_parca && `Değişen Parça (${features.degisen_parca})`,
                                            ].filter(Boolean).join(", ")}
                                        </p>
                                    </div>
                                )}

                                {features.kabul_edilemez?.length > 0 && (
                                    <div className="bg-red-50 border border-red-100 rounded p-2.5 mb-4">
                                        <p className="text-[10px] text-red-900 leading-relaxed">
                                            <span className="font-bold">Kabul Edilmez Hasar / Kaporta Durumları:</span>{" "}
                                            {features.kabul_edilemez.join(", ")}
                                        </p>
                                    </div>
                                )}

                                {/* Gelen Teklifler — 2026-08-26, Gökay: "Aranan Araç Detayları
                                    kısmının altına al" — ayrı bir kart olmaktan çıkıp AYNI panelin
                                    içine, aynı bölüm dilinde (border-t ayraç + [9-11px] punto
                                    skalası) taşındı. Kabul Edilebilir/Edilemez kutularının ALTINA
                                    (eski sırasına) alındı. */}
                                {isOwner && (
                                    <div className="border-t border-gray-100 pt-4">
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5 mb-2.5">
                                            <Send size={12} className="text-purple-600" /> Gelen Teklifler
                                            <span className="text-gray-400 font-semibold normal-case">({offers.length})</span>
                                        </p>
                                        <div className="flex items-center justify-between gap-2 flex-wrap border-b border-gray-100 mb-3">
                                            <div className="flex items-center gap-4 flex-wrap">
                                                {[
                                                    { key: "all", label: "Tümü" },
                                                    { key: "pending", label: "Değerlendirmede" },
                                                    { key: "accepted", label: "Kabul Edilen" },
                                                    { key: "rejected", label: "Elenen" },
                                                    { key: "withdrawn", label: "Geri Çekilen" },
                                                ].map(f => (
                                                    <button key={f.key} onClick={() => setOfferFilter(f.key)}
                                                            className={`text-[10px] font-bold uppercase tracking-wide pb-2 border-b-2 transition-all ${
                                                                offerFilter === f.key ? "text-purple-700 border-purple-700" : "text-gray-500 border-transparent hover:text-gray-700"
                                                            }`}>
                                                        {f.label}
                                                    </button>
                                                ))}
                                            </div>
                                            <select value={offerSort} onChange={e => setOfferSort(e.target.value)}
                                                    className="text-[10px] font-bold text-gray-600 bg-white border border-gray-200 rounded px-2 py-1 outline-none cursor-pointer mb-2">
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
                                                <p className="text-xs font-bold text-gray-700">Henüz teklif iletilmemiş</p>
                                                <p className="text-[10px] text-gray-400 font-medium mt-1">
                                                    Bu talep için şu an herhangi bir teklif bulunmuyor.<br />Yeni teklifler geldiğinde burada listeleyeceğiz.
                                                </p>
                                            </div>
                                        ) : visibleOffers.length === 0 ? (
                                            <div className="text-center py-6">
                                                <div className="w-11 h-11 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-2">
                                                    <Inbox className="text-gray-400" size={18} />
                                                </div>
                                                <p className="text-xs font-bold text-gray-700">Bu filtreye uyan teklif yok</p>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[600px] overflow-y-auto">
                                                {visibleOffers.map(offer => <OfferRow key={offer.id} offer={offer} demand={demand} />)}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Verdiğiniz Teklif */}
                        {isAgent && !isOwner && myOffer && (
                            <div className={`border rounded-sm overflow-hidden shadow-sm ${
                                myOffer.status === "accepted" ? "border-green-300 bg-green-50/60"
                                    : myOffer.status === "rejected" ? "border-gray-200 bg-gray-50/60 opacity-70"
                                        : myOffer.status === "withdrawn" ? "border-orange-200 bg-orange-50/30"
                                            : "border-amber-300 bg-amber-50/20"
                            }`}>
                                <div className={`flex items-center justify-between px-3 py-1.5 border-b ${
                                    myOffer.status === "accepted" ? "border-green-100"
                                        : myOffer.status === "rejected" ? "border-gray-100"
                                            : myOffer.status === "withdrawn" ? "border-orange-100"
                                                : "border-amber-100"
                                }`}>
                                    <div className="flex items-center gap-1.5">
                                        <Send size={10} className={
                                            myOffer.status === "accepted" ? "text-green-600"
                                                : myOffer.status === "rejected" ? "text-gray-400"
                                                    : myOffer.status === "withdrawn" ? "text-orange-500"
                                                        : "text-amber-600"
                                        } />
                                        <span className="text-[9px] font-bold uppercase tracking-widest text-gray-500">Verdiğiniz Teklif</span>
                                    </div>
                                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                                        myOffer.status === "accepted" ? (myOffer.sale_confirmed_at ? "bg-green-200 text-green-900 border-green-400" : "bg-green-100 text-green-700 border-green-200")
                                            : myOffer.status === "rejected" ? "bg-gray-100 text-gray-400 border-gray-200"
                                                : myOffer.status === "withdrawn" ? "bg-orange-100 text-orange-700 border-orange-200"
                                                    : "bg-amber-100 text-amber-800 border-amber-300"
                                    }`}>
                                        {myOffer.status === "accepted"
                                            ? (myOffer.sale_confirmed_at ? "Satış Tamamlandı" : "Kabul Edildi (Ön Anlaşma)")
                                            : myOffer.status === "rejected" ? "Elendi"
                                                : myOffer.status === "withdrawn" ? "Geri Çekildi"
                                                    : "Beklemede"}
                                    </span>
                                </div>
                                <div className="px-3 py-2 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className={`text-xs font-bold tracking-tight ${myOffer.status === "accepted" ? "text-green-700" : myOffer.status === "rejected" ? "text-gray-400" : "text-gray-900"}`}>
                                            {Number(myOffer.price).toLocaleString("tr-TR")} ₺
                                        </p>
                                        <p className="text-[9px] text-gray-400 font-medium mt-0.5">{timeAgo(myOffer.created_at)}</p>
                                    </div>
                                    {(() => {
                                        const pf = myOffer.portfolio_item?.features || {}
                                        const summary = [pf.yil, pf.marka, pf.model].filter(Boolean).join(" ")
                                        return summary ? (
                                            <div className="flex items-center gap-1 bg-white border border-amber-200 px-2 py-1 rounded flex-1 min-w-0">
                                                <Car size={9} className="text-amber-500 flex-shrink-0" />
                                                <span className="text-[9px] font-bold text-gray-600 truncate">{summary}</span>
                                            </div>
                                        ) : null
                                    })()}
                                    {/* Button group */}
                                    <div className="flex items-center gap-1 flex-shrink-0">
                                        {myOffer.status === "pending" && (
                                            <button onClick={() => handleCancelOffer(myOffer.id)}
                                                    title="Teklifi Geri Çek"
                                                    className="w-6 h-6 flex items-center justify-center rounded text-gray-400 hover:text-red-600 hover:bg-red-50 border border-gray-200 hover:border-red-200 transition-all">
                                                <XCircle size={12} />
                                            </button>
                                        )}
                                        {(myOffer.status === "pending" || myOffer.status === "withdrawn") && (
                                            <button onClick={() => setEditingMyOffer(true)}
                                                    title={myOffer.status === "withdrawn" ? "Teklifi Düzenle ve Yeniden Gönder" : "Teklifi Düzenle"}
                                                    className="w-6 h-6 flex items-center justify-center rounded bg-purple-600 hover:bg-purple-700 text-white transition-colors">
                                                <Pencil size={11} />
                                            </button>
                                        )}
                                        <button onClick={() => navigate(`/market/${demand.id}/offers/${myOffer.id}`)}
                                                title={myOffer.status === "accepted" ? "Müşteri iletişim bilgisini gör" : "Teklif Detayını Gör"}
                                                className="w-6 h-6 flex items-center justify-center rounded bg-white border border-gray-200 hover:border-gray-300 text-gray-500 hover:text-gray-700 transition-colors">
                                            <Eye size={11} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}



                        {!isAuthenticated && (
                            <button onClick={() => navigate("/login")}
                                    className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs uppercase tracking-wider py-3 px-4 rounded-sm shadow transition-all flex items-center justify-center gap-2">
                                <Plus size={14} /> Giriş Yap & Teklif Ver
                            </button>
                        )}

                        {demand.status === "completed" && (
                            <div className="bg-green-50 border border-green-100 rounded-sm p-3 flex items-center gap-2.5">
                                <CheckCircle size={14} className="text-green-600 flex-shrink-0" />
                                <div>
                                    <p className="font-bold text-xs text-green-800">Süreç Kapandı</p>
                                    <p className="text-[10px] text-green-700 mt-0.5">Satış onaylandı.</p>
                                </div>
                            </div>
                        )}

                        {demand.status === "matched" && (
                            <div className="bg-amber-50 border border-amber-100 rounded-sm p-3 flex items-center gap-2.5">
                                <Clock size={14} className="text-amber-600 flex-shrink-0" />
                                <div>
                                    <p className="font-bold text-xs text-amber-800">Ön Anlaşma Sağlandı</p>
                                    <p className="text-[10px] text-amber-700 mt-0.5">Bir teklif kabul edildi, satış onayı bekleniyor.</p>
                                </div>
                            </div>
                        )}

                        <div className="bg-gray-950 border border-gray-800 rounded-sm p-3.5 text-white relative overflow-hidden shadow-lg">
                            <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-purple-500/40 to-transparent" />
                            <div className="relative z-10">
                                <p className="text-[9px] font-bold uppercase tracking-widest text-purple-400 mb-0.5">Acente Güvencesi</p>
                                <p className="font-bold text-xs text-white">Yalnızca Onaylı Acenteler</p>
                                <p className="text-gray-400 text-[10px] leading-relaxed mt-0.5">Tüm teklifler kimliği doğrulanmış yetki belgeli acenteler tarafından verilebilir.</p>
                            </div>
                        </div>

                        {isAgent && !isOwner && (
                            <div className="bg-purple-50/60 border border-purple-100 rounded-sm p-3 flex gap-2">
                                <HelpCircle size={13} className="text-purple-600 flex-shrink-0 mt-0.5" />
                                <div>
                                    <h4 className="text-[9px] font-bold text-purple-700 uppercase tracking-wider">Nasıl Kazanırım?</h4>
                                    <p className="text-[10px] text-gray-600 font-medium leading-relaxed mt-0.5">Alıcının bütçesine uygun, dürüst portföy teklifleri tercih edilir.</p>
                                </div>
                            </div>
                        )}

                    </div>

                    {/* ── SAĞ 4 ── */}
                    <div className="lg:col-span-4 space-y-3 lg:sticky lg:top-4">

                        {/* Doğrulanmış Alıcı — talep sahibinin maskelenmiş kimliği */}
                        <div className="bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden">

                            <div className="p-4">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center font-bold text-gray-700 border border-gray-200 flex-shrink-0">
                                        {demand.owner_masked_name?.charAt(0) || "M"}
                                    </div>
                                    <div className="min-w-0">
                                        {/* Talep sahibinin ham adı API'den hiç gelmiyor (backend'de
                                            maskeleniyor) — gizlilik için "Doğrulanmış Alıcı" ibaresinin
                                            yanında sadece maskelenmiş hâli (ör. "G**** K********")
                                            gösteriliyor. */}
                                        <p className="font-bold text-gray-900 text-xs truncate">
                                            Doğrulanmış Alıcı{demand.owner_masked_name ? ` ${demand.owner_masked_name}` : ""}
                                        </p>
                                        <p className="text-[9px] text-gray-400 font-bold">Kurumsal Alıcı / Doğrulanmış Üye</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1 text-[9px] font-bold text-green-700 bg-green-50 border border-green-100 px-2.5 py-1.5 rounded mt-3">
                                    <ShieldCheck size={10} /> GÜVENLİ TİCARET ÜYESİ
                                </div>
                            </div>
                        </div>

                        {/* Teklif Ver — Portföyümle Eşleştir */}
                        {isAgent && !isOwner && !myOffer && demand.status === "active" && (
                            <div className="space-y-2">
                                {!canOffer && (
                                    <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-100 rounded">
                                        <AlertCircle size={13} className="text-amber-600 mt-0.5 flex-shrink-0" />
                                        <p className="text-[10px] text-amber-700 font-bold">
                                            Hesap tipiniz{demand?.category?.name ? ` "${demand.category.name}"` : " bu"} kategorisinde teklif vermeye yetkili değil.
                                        </p>
                                    </div>
                                )}

                                {canOffer && (
                                    <div className="bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden">
                                        <button onClick={loadMatchingPortfolio}
                                                className="w-full flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs uppercase tracking-wider py-3 px-4 shadow-md transition-all active:scale-[0.98]">
                                            <Sparkles size={14} /> Portföyümdeki İlanlar ile Eşleştir
                                        </button>

                                        {matchOpen && (
                                            <div className="border-t border-gray-100">
                                                {matching ? (
                                                    <div className="flex items-center justify-center gap-2 py-5">
                                                        <div className="w-3.5 h-3.5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
                                                        <span className="text-[10px] font-bold text-gray-400">Portföyünüz taranıyor...</span>
                                                    </div>
                                                ) : matchItems.length === 0 ? (
                                                    <div className="text-center py-5 px-3">
                                                        <p className="text-[11px] font-bold text-gray-400">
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
                                                                            <img src={item.cover} alt={item.title} loading="lazy" className="w-10 h-10 rounded object-cover flex-shrink-0 border border-gray-100" />
                                                                        ) : (
                                                                            <div className="w-10 h-10 rounded bg-gray-50 border border-gray-100 flex items-center justify-center text-gray-300 flex-shrink-0">
                                                                                <ItemIcon size={16} />
                                                                            </div>
                                                                        )}
                                                                        <div className="flex-1 min-w-0">
                                                                            <p className="text-[11px] font-bold text-gray-900 truncate">{item.title}</p>
                                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                                <p className="text-[10px] text-gray-400">{item.price ? `${Number(item.price).toLocaleString("tr-TR")} ₺` : "Fiyat yok"}</p>
                                                                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${col.bg} ${col.text}`}>%{item.match_percent ?? 0} eşleşme</span>
                                                                            </div>
                                                                        </div>
                                                                        <button onClick={() => toggleOfferForm(item)}
                                                                                className={`flex-shrink-0 text-[9px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded border transition-all ${
                                                                                    isFormOpen ? "bg-gray-100 text-gray-500 border-gray-200" : "bg-purple-600 text-white border-purple-600 hover:bg-purple-700"
                                                                                }`}>
                                                                            {isFormOpen ? "Vazgeç" : "Teklif Ver"}
                                                                        </button>
                                                                    </div>

                                                                    {isFormOpen && (
                                                                        <div className="px-3 pb-3 space-y-2 bg-gray-50/60">
                                                                            <input type="number" min="0" placeholder="Teklif fiyatı (₺)"
                                                                                   value={offerDraft.price}
                                                                                   onChange={e => setOfferDraft(d => ({ ...d, price: e.target.value }))}
                                                                                   className="w-full px-3 py-2 border border-gray-300 rounded text-xs font-bold text-gray-900 outline-none focus:ring-2 focus:ring-purple-400 focus:border-purple-400" />
                                                                            <textarea rows={2} placeholder="Mesajınız (opsiyonel)"
                                                                                      value={offerDraft.message}
                                                                                      onChange={e => setOfferDraft(d => ({ ...d, message: e.target.value }))}
                                                                                      className="w-full px-3 py-2 border border-gray-300 rounded text-xs resize-none outline-none focus:ring-2 focus:ring-purple-400 focus:border-purple-400" />
                                                                            <button onClick={() => submitInlineOffer(item)} disabled={submittingOffer}
                                                                                    className="w-full flex items-center justify-center gap-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold text-[10px] uppercase tracking-wider py-2 rounded transition-all">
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
                                    </div>
                                )}
                            </div>
                        )}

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
        </div>
    )
}
