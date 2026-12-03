// ─────────────────────────────────────────────────────────────
// OfferDetailPage.jsx
// Tek bir teklifin detayı. Rota: /market/:demandId/offers/:offerId
//
// 2026-10-08, Gökay: "burayı da tasarıma uygun hale getir ve reklam alanları
// ekle" — talep detay sayfasıyla (DemandDetailPage) aynı düzen: breadcrumb
// yok, "Talebe dön", beyaz kartlar, normal başlık + çip satırı + belirgin
// fiyat kutusu; sağda satıcı kartı, işlemler, sponsorlu alan.
// Aynı turda düzeltilen yanıltıcı gösterimler:
//   - hasar haritası doldurulmamışken "Kusursuz / Hatasız Kaporta" yazıyordu
//     → "Hasar bilgisi girilmemiş";
//   - tek boyalı parça bile "Ağır Hasar Kayıtlı: Var" yazdırıyordu → kaldırıldı;
//   - sahte "İlan No" (1323440000+id), satıcı kartındaki sabit "%100",
//     veri yokken "Takas: Hayır" / "İkinci El" varsayılanları kaldırıldı;
//   - özellikler ham kod yerine formun etiketleriyle (backend spec_fields);
//   - ekspertiz raporu dosyaları ve form fotoğrafları gösteriliyor;
//   - talebe uyum yüzdesi + kriter dökümü (backend match, PortfolioMatcher).
// Kabul/Red backend'i: POST /buyer/offers/{id}/accept|reject|review
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from "react"
import SellerIdentityCard, { sellerKindLabel } from "@/components/market/SellerIdentityCard.jsx"
import ConfirmBox from "@/components/ui/ConfirmBox.jsx"
import { useParams, useNavigate, Link } from "react-router-dom"
import {
    ArrowLeft, CheckCircle, XCircle, ShieldCheck, FileText, Clock, Award, Eye, X, Star, MapPin,
    Heart, History, MessageSquare, Package, Hash, Calendar, Tag, Phone, Download, Check, Minus, Wallet, Store,
} from "lucide-react"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import PageStrip from "@/components/layout/PageStrip.jsx"
import ListingQr from "@/components/market/ListingQr.jsx"
import { SpecRow, Card, getImgSrc, Gallery } from "@/components/market/DetailParts.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import { useAuth } from "@/store/AuthContext"
import { useToast } from "@/components/ui/Toast.jsx"
import api from "@/lib/axios"
import OfferModal from "@/components/market/OfferModal"
import VehicleDamageMap from "@/components/category/VehicleDamageMap"
import ConversationPanel from "@/components/messages/ConversationPanel.jsx"
import AdSlot from "@/components/ads/AdSlot.jsx"
import { startConversation } from "@/hooks/useMessages.js"
import { OfferWidgets } from "@/components/widgets/Placed.jsx"
import { optionDaysOf, OptionDaysChip } from "@/components/market/OptionDaysSelect.jsx"
import { OptionDepositCard } from "@/components/market/DepositFields.jsx"
import DepositStatusCard from "@/components/market/DepositStatusCard.jsx"
import { ReviewForm } from "@/components/trust/Trust.jsx"

const formatPrice = val => (val ? Number(val).toLocaleString("tr-TR") + " ₺" : "—")
const formatDate = d => (d ? new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }) : "")
function timeAgo(d) {
    if (!d) return "Az önce"
    const diff = Date.now() - new Date(d).getTime()
    const days = Math.floor(diff / 86400000), hrs = Math.floor(diff / 3600000), mins = Math.floor(diff / 60000)
    if (days > 0) return `${days} gün önce`
    if (hrs > 0) return `${hrs} saat önce`
    if (mins > 0) return `${mins} dk önce`
    return "Az önce"
}

const PARCA_LABELS = {
    on_tampon: "Ön Tampon", on_kaput: "Ön Kaput",
    sol_on_camurluk: "Sol Ön Çamurluk", sag_on_camurluk: "Sağ Ön Çamurluk",
    sol_on_kapi: "Sol Ön Kapı", sag_on_kapi: "Sağ Ön Kapı",
    tavan: "Tavan", sol_arka_kapi: "Sol Arka Kapı", sag_arka_kapi: "Sağ Arka Kapı",
    sol_arka_camurluk: "Sol Arka Çamurluk", sag_arka_camurluk: "Sağ Arka Çamurluk",
    bagaj: "Bagaj Kapağı", arka_tampon: "Arka Tampon", direkler: "Direkler (A/B/C)",
}

// Ham değeri okunur metne çevirir: seçenek etiketi, evet/hayır, sayı, cascade.
function humanize(field, value) {
    if (value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length)) return null
    if (typeof value === "boolean") return value ? "Evet" : "Hayır"
    const opt = v => field?.options?.[String(v)] ?? String(v).replace(/_/g, " ").replace(/^./, c => c.toLocaleUpperCase("tr-TR"))
    if (Array.isArray(value)) return value.map(opt).join(", ")
    if (typeof value === "object") {
        const order = (field?.levels || []).map(l => l.key).filter(Boolean)
        const keys = order.length ? order.filter(k => value[k]) : Object.keys(value)
        return keys.map(k => value[k]).filter(v => v && typeof v !== "object").join(" / ") || null
    }
    if (field?.type === "number" && /^\d+$/.test(String(value))) return Number(value).toLocaleString("tr-TR") + (field.key === "km" ? " km" : "")
    if (field?.type === "date") return formatDate(value)
    return opt(value)
}

// SpecRow, Card, getImgSrc, Gallery → components/market/DetailParts.jsx (2026-11-27: vitrin ilan detayı da kullanıyor)


// ── Ana sayfa ─────────────────────────────────────────────────
export default function OfferDetailPage() {
    usePageTitle("Teklif Detayı")
    const { demandId, offerId } = useParams()
    const navigate = useNavigate()
    const { user } = useAuth()
    const toast = useToast()

    const [offer, setOffer] = useState(null)
    const [demand, setDemand] = useState(null)
    const [loading, setLoading] = useState(true)
    const [processing, setProcessing] = useState(null)
    const [confirm, setConfirm] = useState(null)
    const [lightboxImg, setLightboxImg] = useState(null)
    const [extraImages, setExtraImages] = useState(null)
    const [editingOffer, setEditingOffer] = useState(false)
    const [showConversation, setShowConversation] = useState(false)
    const [startingConversation, setStartingConversation] = useState(false)

    useEffect(() => {
        setLoading(true)
        const fetchOffer = () =>
            api.get(`/buyer/offers/${offerId}`)
                .catch(err => {
                    if (err.response?.status === 403) return api.get(`/agent/offers/${offerId}`)
                    throw err
                })

        fetchOffer()
            .then(oRes => {
                const o = oRes.data.data || oRes.data
                setOffer(o)
                setDemand(o.demand || null)

                const hasImages = o?.portfolio_item?.images?.length > 0
                const pId = o?.portfolio_item_id || o?.portfolio_item?.id
                // Formdaki "Fotoğraflar" alanı doluysa ek istek gereksiz (bkz. images aşağıda).
                const hasFormPhotos = o?.portfolio_item?.features?.fotograflar?.length > 0
                if (!hasImages && !hasFormPhotos && pId) {
                    api.get(`/agent/portfolio/${pId}`)
                        .then(r => {
                            const item = r.data.data || r.data
                            if (item?.images?.length) setExtraImages(item.images)
                        })
                        .catch(() => {})
                }
            })
            .catch(() => setOffer(null))
            .finally(() => setLoading(false))
    }, [demandId, offerId])

    const isOwner = user?.id === demand?.user_id
    const isAgent = user?.id === offer?.user_id
    const isPending = offer?.status === "pending"
    const isReviewing = offer?.status === "reviewing"
    const hasDeposit = Number(offer?.deposit_amount) > 0 // 2026-12-03: kaporalı teklifte "Opsiyonla · X ₺"
    const isAccepted = offer?.status === "accepted"
    const isRejected = offer?.status === "rejected"
    const isWithdrawn = offer?.status === "withdrawn"
    const isSaleConfirmed = !!offer?.sale_confirmed_at
    // 2026-10-02: aynı ürün başka bir talepte opsiyonlandıysa teklif askıda.
    const isOnHold = !!offer?.on_hold_since && (offer?.status === "pending" || offer?.status === "reviewing")
    const optionUntil = offer?.option_expires_at ? new Date(offer.option_expires_at) : null
    // Reddedilme gerekçesi — opsiyon/satış akışındaki sistem kapanışları için açıklayıcı metin.
    const REJECT_REASON = {
        sold_elsewhere: "Ürün başka bir alıcıya satıldı",
        lost_to_accepted_offer: "Talep sahibi başka bir teklifi kabul etti",
        buyer_backed_out: "Talep sahibi ön anlaşmadan vazgeçti",
        option_expired: "Opsiyon süresi satış onaylanmadan doldu",
    }
    const rejectReasonText = REJECT_REASON[offer?.rejected_reason]
    const pf = offer?.portfolio_item?.features || {}
    // Görseller: onaylı portföy fotoğrafları, yoksa formdaki "Fotoğraflar" alanı (2026-10-08 modülü).
    const formPhotos = Array.isArray(pf.fotograflar) ? pf.fotograflar : []
    const images = (extraImages || offer?.portfolio_item?.images || []).length ? (extraImages || offer.portfolio_item.images) : formPhotos
    const expertFiles = Array.isArray(pf.eksper_raporu_dosya) ? pf.eksper_raporu_dosya : []
    const parcaDurumlari = pf.parca_durumlari || {}
    const boyalilar = Object.entries(parcaDurumlari).filter(([, v]) => v === "boyali" || v === "lokal_boyali")
    const degisenler = Object.entries(parcaDurumlari).filter(([, v]) => v === "degisen")
    const hasarVar = boyalilar.length > 0 || degisenler.length > 0
    const hasDamageData = Object.keys(parcaDurumlari).length > 0

    const handleAccept = async () => {
        setProcessing("accept")
        try {
            const res = await api.post(`/buyer/offers/${offerId}/accept`)
            // 2026-11-27: kaporalı teklif → ödeme sayfası
            if (res.data?.deposit_url) { toast({ message: res.data.message }); navigate(res.data.deposit_url); return }
            toast({ message: "Teklif kabul edildi! Ürün sizin için opsiyonlandı." })
            const until = new Date(Date.now() + 7 * 864e5).toISOString()
            setOffer(o => ({ ...o, status: "accepted", option_expires_at: o.option_expires_at || until })); setConfirm(null)
            setDemand(d => (d ? { ...d, status: "matched" } : d))
        } catch (err) { toast({ message: err.response?.data?.message || "İşlem başarısız.", type: "error" }) }
        finally { setProcessing(null) }
    }
    // 2026-11-28, Gökay: reddetme 5 sn "Geri al" süresiyle — istek süre dolunca gider (yanlış dokunuşta satıcıya bildirim gitmez).
    const [undoLeft, setUndoLeft] = useState(0)
    const undoTimer = useRef(null)
    const sendReject = async () => {
        setProcessing("reject")
        try {
            await api.post(`/buyer/offers/${offerId}/reject`)
            toast({ message: "Teklif elendi." })
            setOffer(o => ({ ...o, status: "rejected", can_reopen: true }))
        } catch (e) { toast({ message: e.response?.data?.message || "İşlem başarısız.", type: "error" }) }
        finally { setProcessing(null) }
    }
    const handleReject = () => {
        setConfirm(null)
        setUndoLeft(5)
        clearInterval(undoTimer.current)
        undoTimer.current = setInterval(() => setUndoLeft(n => {
            if (n <= 1) { clearInterval(undoTimer.current); sendReject(); return 0 }
            return n - 1
        }), 1000)
    }
    const undoReject = () => { clearInterval(undoTimer.current); setUndoLeft(0); toast({ message: "Reddetme geri alındı." }) }
    useEffect(() => () => clearInterval(undoTimer.current), [])
    // Elenen teklifi yeniden değerlendirmeye al (bir kez, yönetimin belirlediği gün içinde)
    const handleCancelMine = async () => {
        setProcessing("cancel")
        try {
            const r = await api.post(`/agent/offers/${offerId}/cancel`)
            toast({ message: r.data.message })
            navigate(`/market/${demandId}`)
        } catch (e) { toast({ message: e.response?.data?.message || "İşlem başarısız.", type: "error" }); setConfirm(null) }
        finally { setProcessing(null) }
    }
    const handleReopen = async () => {
        setProcessing("reopen")
        try {
            const r = await api.post(`/buyer/offers/${offerId}/reopen`)
            toast({ message: r.data.message })
            setOffer(o => ({ ...o, status: "reviewing", can_reopen: false })); setConfirm(null)
        } catch (e) { toast({ message: e.response?.data?.message || "İşlem başarısız.", type: "error" }); setConfirm(null) }
        finally { setProcessing(null) }
    }
    const handleEvaluate = async () => {
        setProcessing("review")
        try {
            await api.post(`/buyer/offers/${offerId}/review`)
            toast({ message: "Teklif değerlendirmeye alındı." })
            setOffer(o => ({ ...o, status: "reviewing" }))
        } catch { toast({ message: "İşlem başarısız.", type: "error" }) }
        finally { setProcessing(null) }
    }
    const handleToggleFavorite = async () => {
        setProcessing("favorite")
        try {
            const res = await api.post(`/buyer/offers/${offerId}/favorite`)
            setOffer(o => ({ ...o, is_favorited: res.data.is_favorited }))
            toast({ message: res.data.message })
        } catch { toast({ message: "İşlem başarısız.", type: "error" }) }
        finally { setProcessing(null) }
    }
    // Mesajlaşma — SADECE talep sahibi görüşme başlatabilir (backend
    // ConversationController::start() da bunu ayrıca doğruluyor). Acente
    // tarafı, konuşma zaten varsa mesajlaşma panelini açabilir.
    const handleStartConversation = async () => {
        if (offer?.conversation_id) { setShowConversation(true); return }
        setStartingConversation(true)
        try {
            const res = await startConversation(offer.id)
            const conv = res?.data || res
            setOffer(o => ({ ...o, conversation_id: conv?.id }))
            setShowConversation(true)
        } catch { toast({ message: "Görüşme başlatılamadı.", type: "error" }) }
        finally { setStartingConversation(false) }
    }

    // Kabul edilmiş bir teklif, gerçek satış tamamlanana kadar KESİN
    // değildir. Acente bu aşamada vazgeçebilir (satış gerçekleşmediyse).
    const handleWithdraw = async () => {
        setProcessing("withdraw")
        try {
            await api.post(`/agent/offers/${offerId}/withdraw`)
            toast({ message: "Teklifiniz geri çekildi." })
            setOffer(o => ({ ...o, status: "withdrawn" })); setConfirm(null)
            setDemand(d => (d ? { ...d, status: "active" } : d))
        } catch (err) {
            toast({ message: err.response?.data?.message || "İşlem başarısız.", type: "error" })
        } finally { setProcessing(null) }
    }

    // Talep sahibi, gerçek satışın tamamlandığını onaylar — bu KESİN bir
    // işlemdir, bundan sonra acente artık vazgeçemez.
    // Alıcı ön anlaşmadan (opsiyondan) vazgeçer — ürün serbest kalır, talep yeniden açılır.
    const handleEndOption = async () => {
        setProcessing("end-option")
        try {
            await api.post(`/buyer/offers/${offerId}/end-option`)
            toast({ message: "Ön anlaşma sonlandırıldı. Talebiniz yeniden teklif almaya açıldı." })
            setOffer(o => ({ ...o, status: "rejected", rejected_reason: "buyer_backed_out", option_expires_at: null }))
            setDemand(d => (d ? { ...d, status: "active" } : d))
            setConfirm(null)
        } catch (err) {
            toast({ message: err.response?.data?.message || "İşlem başarısız.", type: "error" })
        } finally { setProcessing(null) }
    }

    const handleConfirmSale = async () => {
        setProcessing("confirm-sale")
        try {
            const res = await api.post(`/buyer/offers/${offerId}/confirm-sale`)
            // 2026-11-27: kaporalı satışta satıcının da onayı beklenir
            if (res.data?.waiting_for) { toast({ message: res.data.message }); setOffer(o => ({ ...o, buyer_sale_confirmed_at: new Date().toISOString() })); return }
            toast({ message: "Satış onaylandı." })
            setOffer(o => ({ ...o, sale_confirmed_at: new Date().toISOString(), can_confirm_sale: false }))
            setDemand(d => (d ? { ...d, status: "completed" } : d))
            // 2026-12-03: satış kesinleşti → satıcıya puan formu (can_review) için teklifi yeniden çek
            api.get(`/buyer/offers/${offerId}`).then(r => setOffer(o => ({ ...o, ...(r.data?.data || r.data) }))).catch(() => {})
        } catch (err) {
            toast({ message: err.response?.data?.message || "İşlem başarısız.", type: "error" })
        } finally { setProcessing(null) }
    }

    if (loading) return (
        <div className="min-h-screen flex flex-col">
            <Header />
            <div className="flex items-center justify-center flex-1">
                <div className="w-6 h-6 border-2 border-purple-700 border-t-transparent rounded-full animate-spin" role="status" aria-label="Yükleniyor" />
            </div>
        </div>
    )
    if (!offer) return (
        <div className="min-h-screen flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center px-4">
                <div className="max-w-sm w-full bg-white rounded-lg shadow-sm p-6 text-center">
                    <XCircle size={22} className="text-gray-400 mx-auto mb-2" />
                    <p className="text-emph font-semibold text-gray-900">Teklif bulunamadı</p>
                    <p className="text-body text-gray-500 mt-1">Bu teklif kaldırılmış olabilir ya da görüntüleme yetkiniz yok.</p>
                    <button onClick={() => navigate(`/market/${demandId}`)}
                            className="mt-4 inline-flex items-center gap-1.5 bg-brand hover:bg-brand-hover text-ink px-4 py-2.5 rounded-lg text-body font-semibold transition-colors">
                        <ArrowLeft size={14} /> Talebe dön
                    </button>
                </div>
            </div>
        </div>
    )

    const status = isSaleConfirmed ? { t: "Satış tamamlandı", cls: "bg-green-50 text-green-700", dot: "bg-green-500" }
        : isAccepted ? { t: "Kabul edildi (ön anlaşma)", cls: "bg-green-50 text-green-700", dot: "bg-green-500" }
        : isWithdrawn ? { t: "Geri çekildi", cls: "bg-orange-50 text-orange-700", dot: "bg-orange-500" }
        : isRejected ? { t: rejectReasonText ? "Kapandı" : "Elendi", cls: "bg-gray-100 text-gray-600", dot: "bg-gray-400" }
        : isOnHold ? { t: "Başka alıcıda opsiyonlu", cls: "bg-amber-50 text-amber-700", dot: "bg-amber-500" }
        : isReviewing ? { t: "Değerlendiriliyor", cls: "bg-amber-50 text-amber-700", dot: "bg-amber-500" }
        : { t: "Karar bekliyor", cls: "bg-purple-50 text-purple-700", dot: "bg-purple-500" }

    const title = offer.portfolio_item?.title || [pf.marka, pf.model, pf.versiyon, pf.yil].filter(Boolean).join(" ") || demand?.title || "Teklif"
    const location = [pf.il, pf.ilce].filter(Boolean).join(", ") || offer.portfolio_item?.district || null
    const specFields = Array.isArray(offer.spec_fields) ? offer.spec_fields : []
    const specs = specFields.map(f => ({ key: f.key, label: f.label, value: humanize(f, pf[f.key]) })).filter(r => r.value)
    const visualSchema = (offer.component_schema || []).filter(f => f.display_mode === "visual_car" && f.key)
    const sellerName = offer.user?.company_name || offer.user?.name || "Satıcı"
    const sellerKind = sellerKindLabel(offer.user?.agent_type)
    const match = offer.match
    const canAct = isOwner && demand?.status === "active"
    const showMobileBar = canAct && !confirm && (isPending || isReviewing) && !isOnHold && undoLeft === 0
    const sellerPhone = isOwner ? offer.user?.phone : demand?.user?.phone
    const severity = !hasDamageData ? "bos" : degisenler.length ? "agir" : boyalilar.length ? "orta" : "yok"
    const sevMeta = {
        bos:  { box: "bg-gray-50 border-gray-200", icon: "text-gray-400", title: "text-gray-800", label: "Hasar bilgisi girilmemiş", text: "Satıcı aracın boya/değişen durumunu haritada işaretlememiş. Satıcıya sorabilir ya da ekspertiz isteyebilirsiniz." },
        yok:  { box: "bg-green-50 border-green-200", icon: "text-green-600", title: "text-green-800", label: "Boyasız, değişensiz", text: "Satıcının işaretlemesine göre kaportada boyalı ya da değişen parça yok." },
        orta: { box: "bg-amber-50 border-amber-200", icon: "text-amber-600", title: "text-amber-800", label: `${boyalilar.length} boyalı parça`, text: "Kaportada boyalı ve/veya lokal boyalı parça var, değişen parça yok." },
        agir: { box: "bg-red-50 border-red-200", icon: "text-red-600", title: "text-red-800", label: `${degisenler.length} değişen parça${boyalilar.length ? `, ${boyalilar.length} boyalı` : ""}`, text: "Kaportada değişen parça var." },
    }[severity]

    const actionBtn = "w-full flex items-center gap-3 px-3 min-h-[52px] rounded-lg border bg-white transition-colors text-left disabled:opacity-50"

    return (
        <div className="min-h-screen flex flex-col">
            <Header />
            <div className={`max-w-site mx-auto w-full px-4 ${PAGE_TOP_GAP} ${showMobileBar ? "pb-24" : "pb-6"} lg:pb-6 flex-1`}>
                {/* 2026-11-27, Gökay: talep sayfasıyla aynı düzen — sayfa şeridi, ikon kutulu kart başlıkları; yan sütun sağda (Gökay) */}
                <PageStrip onBack={() => navigate(`/market/${demandId}`)} backLabel="Talebe dön">
                    {demand?.title && (
                        <Link to={`/market/${demandId}`} className="min-w-0 max-w-[420px] inline-flex items-center gap-1.5 text-meta font-semibold text-gray-700 hover:text-gray-900 hover:underline">
                            <Package size={14} className="text-purple-700 shrink-0" aria-hidden="true" />
                            <span className="truncate">Talep #{demandId} · {demand.title}</span>
                        </Link>
                    )}
                </PageStrip>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* ── ANA SÜTUN ── */}
                    <div className="lg:col-span-9 space-y-4 min-w-0">
                        <section className="bg-white rounded-lg shadow-sm">
                            <div className="p-5 border-b border-gray-100">
                                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-3">
                                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                                        <span className="inline-flex items-center gap-1.5 text-meta font-medium text-gray-700 bg-gray-100 rounded-md px-2 py-0.5">
                                            <Tag size={13} className="text-gray-500" /> {offer.portfolio_item?.category?.name || demand?.category?.name || "Teklif"}
                                        </span>
                                        {location && (
                                            <span className="inline-flex items-center gap-1.5 text-meta font-medium text-gray-700 bg-gray-100 rounded-md px-2 py-0.5">
                                                <MapPin size={13} className="text-gray-500" /> {location}
                                            </span>
                                        )}
                                        <span className={`inline-flex items-center gap-1.5 text-meta font-medium rounded-md px-2 py-0.5 ${status.cls}`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} /> {status.t}
                                        </span>
                                    </div>
                                    {/* 2026-11-28, Gökay: vitrin ilan detayıyla aynı — teklif no + tarih + karekod sağda */}
                                    <div className="flex items-center gap-3 text-meta text-gray-500 shrink-0">
                                        <span className="flex flex-col items-end leading-tight">
                                            <span className="inline-flex items-center gap-1 tabular-nums font-semibold text-gray-700"><Hash size={13} className="text-gray-400" />Teklif no {offer.id}</span>
                                            {offer.created_at && <span className="inline-flex items-center gap-1 mt-0.5"><Calendar size={12} className="text-gray-400" />{formatDate(offer.created_at)}</span>}
                                        </span>
                                        <ListingQr url={`${window.location.origin}/market/${demandId}/offers/${offer.id}`} label={`Teklif no ${offer.id} — karekod`} />
                                        {canAct && (
                                            <button type="button" onClick={handleToggleFavorite} disabled={processing === "favorite"}
                                                    className="shrink-0 w-9 h-9 rounded-md flex items-center justify-center border border-gray-200 hover:border-red-300 hover:bg-red-50 transition-colors disabled:opacity-50"
                                                    aria-label={offer.is_favorited ? "Favorilerden çıkar" : "Favorilere ekle"} aria-pressed={!!offer.is_favorited}>
                                                <Heart size={16} className={`text-red-600 ${offer.is_favorited ? "fill-current" : ""}`} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                                    <h1 className="text-page font-semibold text-gray-900 leading-snug min-w-0">{title}</h1>
                                    <p className="text-[28px] leading-none font-black text-[#eab308] tabular-nums tracking-tight shrink-0" aria-label="Teklif fiyatı">{formatPrice(offer.price)}</p>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 mt-2.5 text-meta text-gray-500">
                                    <span className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
                                        {/* 2026-12-03: mobil teklif detayı alt satırı ile aynı — satıcı · uzaklık · zaman (+ uyum) */}
                                        {isOwner && <span className="inline-flex items-center gap-1.5 font-semibold text-gray-700"><Store size={13} className="text-gray-400" />{sellerName}</span>}
                                        {offer.distance_km != null && <span className="inline-flex items-center gap-1.5"><MapPin size={13} className="text-gray-400" />{offer.distance_km < 5 ? "Aynı il" : `${offer.distance_km} km`}</span>}
                                        <span className="inline-flex items-center gap-1.5"><Clock size={13} className="text-gray-400" />{timeAgo(offer.created_at)}</span>
                                        {offer.match?.percent != null && <span className="inline-flex items-center rounded-full bg-header text-white text-label font-bold px-2 py-0.5">%{offer.match.percent} uyum</span>}
                                        {demand?.title && <span className="inline-flex items-center gap-1.5 min-w-0"><Package size={13} className="text-gray-400 shrink-0" /><span className="truncate max-w-[320px]">Talep: {demand.title}</span></span>}
                                    </span>
                                    <OptionDaysChip offer={offer} />
                                </div>
                                {/* 2026-12-03: kabulden önce "Opsiyon ve kapora" kartı (mobil ile aynı) — kaporasız teklifte de */}
                                {isOwner && (isPending || isReviewing) && !offer.deposit_status && (
                                    <OptionDepositCard price={offer.price} optionDays={optionDaysOf(offer)} depositAmount={offer.deposit_amount} className="mt-3 max-w-2xl" />
                                )}
                                {isRejected && rejectReasonText && (
                                    <p className="mt-3 text-meta text-gray-600 bg-gray-50 rounded-md px-3 py-2">Teklif kapandı: {rejectReasonText.toLocaleLowerCase("tr-TR")}.</p>
                                )}
                            </div>
                            <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-6">
                                <div className="md:col-span-7"><Gallery images={images} onZoom={setLightboxImg} /></div>
                                <div className="md:col-span-5">
                                    <h2 className="text-body font-semibold text-gray-900 mb-1">Özellikler</h2>
                                    {specs.length ? (
                                        <dl>{specs.map(r => <SpecRow key={r.key} label={r.label} value={r.value} />)}</dl>
                                    ) : (
                                        <dl>
                                            <SpecRow label="Marka" value={pf.marka} />
                                            <SpecRow label="Model" value={pf.model} />
                                            <SpecRow label="Yıl" value={pf.yil} />
                                            <SpecRow label="Kilometre" value={pf.km ? `${Number(pf.km).toLocaleString("tr-TR")} km` : null} />
                                            <SpecRow label="Yakıt" value={pf.yakit} />
                                            <SpecRow label="Vites" value={pf.vites} />
                                        </dl>
                                    )}
                                </div>
                            </div>
                        </section>

                        {/* Talebe uyum — PortfolioMatcher::vasitaScore (satıcıya fiyat kıyası gelmez) */}
                        {match && Array.isArray(match.criteria) && match.criteria.length > 0 && (
                            <Card title={isOwner ? "Talebinize uyum" : "Talebe uyum"} icon={Award}
                                  right={<span className={`text-body font-bold tabular-nums ${match.percent >= 85 ? "text-green-700" : match.percent >= 60 ? "text-purple-700" : "text-amber-700"}`}>%{match.percent}</span>}>
                                <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-3">
                                    <div className={`h-full rounded-full ${match.percent >= 85 ? "bg-green-500" : match.percent >= 60 ? "bg-purple-500" : "bg-amber-400"}`} style={{ width: `${match.percent}%` }} />
                                </div>
                                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
                                    {match.criteria.map(c => {
                                        const full = c.earned >= c.weight && c.weight > 0
                                        const none = c.earned <= 0
                                        return (
                                            <li key={c.key} className="flex items-start gap-2 py-1.5 text-body">
                                                <span className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${full ? "bg-green-100 text-green-700" : none ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-700"}`}>
                                                    {full ? <Check size={11} strokeWidth={3} /> : none ? <X size={11} strokeWidth={3} /> : <Minus size={11} strokeWidth={3} />}
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="text-gray-900 font-medium">{c.label}</span>
                                                    {c.note && <span className="text-gray-500"> — {c.note}</span>}
                                                </span>
                                            </li>
                                        )
                                    })}
                                </ul>
                                <p className="text-label text-gray-500 mt-2">{isOwner ? "Talebinizde belirttiğiniz kriterlere göre hesaplanır." : "Alıcının talepte belirttiği kriterlere göre hesaplanır."}</p>
                            </Card>
                        )}

                        <Card title="Kaporta & hasar" icon={ShieldCheck}>
                            {hasDamageData && visualSchema.map(f => (
                                <div key={f.key} className="mb-4">
                                    <VehicleDamageMap parts={f.parts || []} statuses={f.statuses || []} value={pf[f.key] || {}} onSet={() => {}} readOnly />
                                </div>
                            ))}
                            <div className={`flex items-start gap-3 p-3.5 border rounded-lg ${sevMeta.box}`}>
                                <Award className={`${sevMeta.icon} shrink-0 mt-0.5`} size={18} />
                                <div>
                                    <p className={`text-body font-semibold ${sevMeta.title}`}>{sevMeta.label}</p>
                                    <p className="text-meta text-gray-600 mt-0.5 leading-relaxed">{sevMeta.text}</p>
                                </div>
                            </div>
                            {hasarVar && !visualSchema.length && (
                                <div className="flex flex-wrap gap-1.5 mt-3">
                                    {[...boyalilar, ...degisenler].map(([k, v]) => (
                                        <span key={k} className={`text-meta font-medium px-2.5 py-1 rounded-md border ${v === "degisen" ? "bg-red-50 text-red-700 border-red-200" : v === "lokal_boyali" ? "bg-amber-50 text-amber-800 border-amber-200" : "bg-purple-50 text-purple-800 border-purple-200"}`}>
                                            {PARCA_LABELS[k] || k} · {v === "degisen" ? "Değişen" : v === "lokal_boyali" ? "Lokal boya" : "Boyalı"}
                                        </span>
                                    ))}
                                </div>
                            )}
                            {pf.tramer_bilgisi_paylasiyorum && (
                                <div className="mt-3 flex items-start gap-3 p-3.5 bg-gray-50 border border-gray-200 rounded-lg">
                                    <FileText className="text-gray-500 shrink-0 mt-0.5" size={16} />
                                    <p className="text-body text-gray-700">
                                        Tramer kaydı: <span className="font-semibold text-gray-900">{pf.tramer_tutari ? formatPrice(pf.tramer_tutari) : "Kayıt yok"}</span>
                                        {pf.tramer_tarihi && <span className="text-gray-500"> · {formatDate(pf.tramer_tarihi)}</span>}
                                    </p>
                                </div>
                            )}
                        </Card>

                        {(expertFiles.length > 0 || pf.eksper_raporu_mevcut || pf.katilim_finansi_uyumlu) && (
                            <Card title="Ekspertiz & güvence" icon={FileText}>
                                {expertFiles.length > 0 && (
                                    <ul className="space-y-2 mb-3">
                                        {expertFiles.map((f, i) => (
                                            <li key={i}>
                                                <a href={f.url} target="_blank" rel="noopener noreferrer"
                                                   className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:border-purple-300 hover:bg-purple-50/40 transition-colors">
                                                    <span className="w-9 h-9 rounded-md bg-purple-50 text-purple-700 flex items-center justify-center shrink-0"><FileText size={16} /></span>
                                                    <span className="flex-1 min-w-0">
                                                        <span className="block text-body font-medium text-gray-900 truncate">{f.name || `Ekspertiz raporu ${i + 1}`}</span>
                                                        <span className="block text-label text-gray-500">{f.size ? `${(f.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : "Ekspertiz raporu"}</span>
                                                    </span>
                                                    <Download size={15} className="text-gray-400 shrink-0" />
                                                </a>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {pf.eksper_raporu_mevcut && !expertFiles.length && (
                                        <div className="flex items-start gap-3 p-3.5 border border-gray-200 bg-gray-50 rounded-lg">
                                            <Award className="text-purple-600 shrink-0 mt-0.5" size={16} />
                                            <div>
                                                <p className="text-body font-semibold text-gray-900">Eksper raporu mevcut</p>
                                                <p className="text-meta text-gray-600 mt-0.5 leading-relaxed">Satıcıda rapor var ama yüklenmemiş. Mesajlaşarak isteyebilirsiniz.</p>
                                            </div>
                                        </div>
                                    )}
                                    {pf.katilim_finansi_uyumlu && (
                                        <div className="flex items-start gap-3 p-3.5 border border-gray-200 bg-gray-50 rounded-lg">
                                            <Star className="text-green-600 shrink-0 mt-0.5" size={16} />
                                            <div>
                                                <p className="text-body font-semibold text-gray-900">Katılım finansına uygun</p>
                                                <p className="text-meta text-gray-600 mt-0.5 leading-relaxed">Faizsiz finansman kuruluşlarıyla satışa uygun.</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </Card>
                        )}

                        {offer.message && (
                            <Card title="Satıcının notu" icon={MessageSquare}>
                                <p className="text-body text-gray-700 bg-gray-50 rounded-lg p-4 leading-relaxed whitespace-pre-line">{offer.message}</p>
                            </Card>
                        )}

                        {offer.revisions?.length > 0 && (
                            <Card title="Güncelleme geçmişi" icon={History} right={<span className="text-label text-gray-500">{offer.revisions.length} kez güncellendi</span>}>
                                <ul className="space-y-2">
                                    {offer.revisions.map((rev, i) => (
                                        <li key={rev.id ?? i} className="flex items-start justify-between gap-3 text-body bg-gray-50 rounded-lg px-3.5 py-2.5">
                                            <div className="min-w-0">
                                                <p className="font-semibold text-gray-800 tabular-nums">{formatPrice(rev.price)}</p>
                                                {rev.message && <p className="text-gray-500 mt-0.5 truncate">{rev.message}</p>}
                                            </div>
                                            <span className="text-label text-gray-500 whitespace-nowrap shrink-0 mt-0.5 tabular-nums">
                                                {rev.created_at ? new Date(rev.created_at).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </Card>
                        )}

                        {/* Sponsorlu alan (şerit) — teklifin il/kategorisine hedeflenir */}
                        <AdSlot placement="list_inline" variant="banner" il={pf.il} category={offer.portfolio_item?.category?.slug || demand?.category?.slug} />
                    </div>

                    {/* ── YAN SÜTUN ── */}
                    <div className="lg:col-span-3 space-y-3 lg:sticky lg:top-4 self-start">
                        {/* 2026-12-03: satış sonrası satıcıya puan (güven karnesi) — bildirimden #degerlendir ile gelinir */}
                        {isOwner && <ReviewForm offer={offer} sellerName={sellerName} onDone={rev => setOffer(o => ({ ...o, my_review: rev, can_review: false }))} />}
                        <SellerIdentityCard name={sellerName} kind={sellerKind} card={offer.seller_card}>
                            {sellerPhone && (
                                <a href={`tel:${String(sellerPhone).replace(/[^\d+]/g, "")}`}
                                   className="mt-2 flex items-center justify-center gap-2 min-h-[42px] rounded-lg bg-brand hover:bg-brand-hover text-ink text-body font-semibold transition-colors">
                                    <Phone size={14} /> {isOwner ? "Satıcıyı ara" : "Alıcıyı ara"}: {sellerPhone}
                                </a>
                            )}
                        </SellerIdentityCard>

                        {(isOwner || (isAgent && offer.conversation_id)) && (
                            <section id="teklif-islemleri" className="bg-white rounded-lg shadow-sm p-4 scroll-mt-4">
                                <h2 className="text-body font-semibold text-gray-900 mb-3">İşlemler</h2>
                                <div className="space-y-2">
                                    {canAct && !confirm && undoLeft === 0 && (
                                        <>
                                            {isOnHold && (
                                                <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg bg-amber-50 border border-amber-200" role="status">
                                                    <Clock size={15} className="text-amber-600 shrink-0 mt-0.5" />
                                                    <p className="text-meta text-amber-900 leading-relaxed">
                                                        <strong>Bu ürün başka bir alıcı tarafından opsiyonlandı.</strong> Şu an kabul edilemez; opsiyon sona ererse teklif yeniden açılır ve size bildirim gelir.
                                                    </p>
                                                </div>
                                            )}
                                            {(isPending || isReviewing) && !isOnHold && (
                                                <button type="button" onClick={() => setConfirm("accept")} className={`${actionBtn} border-gray-200 hover:border-green-300 hover:bg-green-50`}>
                                                    <span className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-green-50"><CheckCircle size={16} className="text-green-600" /></span>
                                                    <span className="min-w-0">
                                                        <span className="block text-body font-semibold text-gray-900">{hasDeposit ? `Opsiyonla · ${formatPrice(offer.deposit_amount)}` : "Teklifi kabul et"}</span>
                                                        <span className="block text-meta text-gray-500">Ürün {optionDaysOf(offer)} gün senin için ayrılır{hasDeposit ? ", ardından kaporayı ödersin" : ""}</span>
                                                    </span>
                                                </button>
                                            )}
                                            {isPending && (
                                                <button type="button" onClick={handleEvaluate} disabled={processing === "review"} className={`${actionBtn} border-gray-200 hover:border-gray-300 hover:bg-gray-50`}>
                                                    <span className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-amber-50"><Eye size={16} className="text-amber-600" /></span>
                                                    <span className="min-w-0">
                                                        <span className="block text-body font-semibold text-gray-900">{processing === "review" ? "İşleniyor..." : "Değerlendirmeye al"}</span>
                                                        <span className="block text-meta text-gray-500">Satıcı incelediğinizi görür</span>
                                                    </span>
                                                </button>
                                            )}
                                            {(isPending || isReviewing) && (
                                                <button type="button" onClick={() => setConfirm("reject")} className={`${actionBtn} border-gray-200 hover:border-red-300 hover:bg-red-50`}>
                                                    <span className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-red-50"><XCircle size={16} className="text-red-600" /></span>
                                                    <span className="min-w-0">
                                                        <span className="block text-body font-semibold text-gray-900">Teklifi reddet</span>
                                                        <span className="block text-meta text-gray-500">Bu teklifi listeden çıkarın</span>
                                                    </span>
                                                </button>
                                            )}
                                        </>
                                    )}
                                    {canAct && confirm === "accept" && (
                                        <ConfirmBox tone="amber" confirmLabel={hasDeposit ? "Opsiyonla" : "Kabul et"} cancelLabel="Vazgeç" busy={processing === "accept"}
                                                    onConfirm={handleAccept} onCancel={() => setConfirm(null)}>
                                            {/* 2026-12-03: onay metni mobil ile aynı */}
                                            Ürün <strong>{optionDaysOf(offer)} gün</strong> senin için ayrılır, bu talebe gelen diğer teklifler elenir ve iletişim bilgileri karşılıklı paylaşılır.
                                            {hasDeposit && <> Sonraki adım: <strong>{formatPrice(offer.deposit_amount)}</strong> kaporayı Teklif Meydanı hesabına ödersin; satış olunca fiyattan düşülür.</>}
                                        </ConfirmBox>
                                    )}
                                    {canAct && confirm === "reject" && (
                                        <ConfirmBox tone="red" confirmLabel="Reddet" cancelLabel="Vazgeç" busy={processing === "reject"}
                                                    onConfirm={handleReject} onCancel={() => setConfirm(null)}>
                                            <strong>{formatPrice(offer.price)}</strong> teklif elenecek. 5 saniye içinde geri alabilirsin.
                                        </ConfirmBox>
                                    )}
                                    {undoLeft > 0 && (
                                        <div role="status" className="flex items-center justify-between gap-2 rounded-lg bg-gray-900 text-white px-3 py-2.5">
                                            <span className="text-meta">Teklif eleniyor… <b className="tabular-nums">{undoLeft}</b></span>
                                            <button type="button" onClick={undoReject} className="h-8 px-3 rounded-md bg-brand text-ink text-meta font-bold">Geri al</button>
                                        </div>
                                    )}
                                    {isOwner && isRejected && offer.can_reopen && undoLeft === 0 && (confirm === "reopen" ? (
                                        <ConfirmBox tone="amber" title="Yeniden değerlendirilsin mi?" confirmLabel="Evet, yeniden değerlendir" busy={processing === "reopen"}
                                                    onConfirm={handleReopen} onCancel={() => setConfirm(null)}>
                                            Teklif tekrar "değerlendirmede" olur ve satıcıya bildirim gider. Her teklif yalnızca bir kez geri alınabilir.
                                        </ConfirmBox>
                                    ) : (
                                        <button type="button" onClick={() => setConfirm("reopen")} className={`${actionBtn} border-amber-200 hover:bg-amber-50`}>
                                            <span className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-amber-50"><History size={16} className="text-amber-700" aria-hidden="true" /></span>
                                            <span className="min-w-0">
                                                <span className="block text-body font-semibold text-gray-900">Yeniden değerlendir</span>
                                                <span className="block text-meta text-gray-600">Elemeden {offer.reopen_days || 7} gün içinde, bir kez</span>
                                            </span>
                                        </button>
                                    ))}
                                    {isOwner && demand?.status === "active" && (isAccepted || isRejected) && (
                                        <p className="text-meta text-gray-600 text-center py-2 bg-gray-50 rounded-lg">
                                            {isAccepted ? "Bu teklif kabul edildi." : (rejectReasonText ? `Teklif kapandı: ${rejectReasonText.toLocaleLowerCase("tr-TR")}.` : "Bu teklif elendi.")}
                                        </p>
                                    )}
                                    {offer.conversation_id ? (
                                        <button type="button" onClick={() => setShowConversation(true)} className={`${actionBtn} bg-purple-50 border-purple-200 hover:bg-purple-100`}>
                                            <span className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-purple-100"><MessageSquare size={16} className="text-purple-700" /></span>
                                            <span className="min-w-0">
                                                <span className="block text-body font-semibold text-purple-900">Mesajlaşmayı aç</span>
                                                <span className="block text-meta text-purple-700">{isOwner ? "Satıcıyla" : "Alıcıyla"} yazışın</span>
                                            </span>
                                        </button>
                                    ) : isOwner && (
                                        <button type="button" onClick={handleStartConversation} disabled={startingConversation} className={`${actionBtn} border-gray-200 hover:border-purple-300 hover:bg-purple-50`}>
                                            <span className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-purple-50"><MessageSquare size={16} className="text-purple-600" /></span>
                                            <span className="min-w-0">
                                                <span className="block text-body font-semibold text-gray-900">{startingConversation ? "Başlatılıyor..." : "Satıcıya soru sor"}</span>
                                                <span className="block text-meta text-gray-500">Teklif hakkında doğrudan yazışın</span>
                                            </span>
                                        </button>
                                    )}
                                </div>
                            </section>
                        )}

                        {/* 2026-11-27: kapora durumu (alıcı: ödeme sayfası; satıcı: satış onayı) */}
                        {offer.deposit_status && (isOwner || isAgent) && (
                            <DepositStatusCard offer={offer} side={isOwner ? "buyer" : "seller"} onChange={patch => setOffer(o => ({ ...o, ...patch }))} />
                        )}
                        {/* 2026-11-17: W17 opsiyon sayacı (alıcı, aktif opsiyon) + W36 ekspertiz (vasıta) + W47 güvenli alışveriş. */}
                        <OfferWidgets offer={offer} isOwner={isOwner} busy={!!processing}
                                      isVehicle={String(demand?.category?.slug || demand?.category_root_slug || "").startsWith("vasita")}
                                      onConfirm={() => { setConfirm("confirm-sale"); document.getElementById("satis-sureci")?.scrollIntoView({ behavior: "smooth", block: "center" }) }}
                                      onEnd={() => { setConfirm("end-option"); document.getElementById("satis-sureci")?.scrollIntoView({ behavior: "smooth", block: "center" }) }} />
                        {isAccepted && (isOwner || isAgent) && (
                            <section id="satis-sureci" className={`scroll-mt-4 rounded-lg shadow-sm p-4 ${isSaleConfirmed ? "bg-green-50 border border-green-200" : "bg-white"}`}>
                                <h2 className={`text-body font-semibold mb-2 flex items-center gap-2 ${isSaleConfirmed ? "text-green-800" : "text-gray-900"}`}><Award size={15} /> Satış süreci</h2>
                                {isSaleConfirmed ? (
                                    <p className="text-body text-green-800 font-medium flex items-center gap-1.5"><CheckCircle size={14} /> Satış tamamlandı, teklif kesinleşti.</p>
                                ) : isOwner ? (
                                    <>
                                        <p className="text-meta text-gray-600 leading-relaxed mb-3">
                                            Bu teklif şu an bir ön anlaşma (opsiyon). Ürün gerçekten el değiştirdiyse satışı onaylayın; onayladıktan sonra satıcı artık vazgeçemez.
                                        </p>
                                        {optionUntil && (
                                            <p className="text-meta text-gray-700 bg-gray-50 rounded-md px-3 py-2 mb-3 flex items-center gap-1.5">
                                                <Clock size={13} className="text-gray-400" /> Opsiyon bitişi: <strong className="tabular-nums">{optionUntil.toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</strong>
                                            </p>
                                        )}
                                        {confirm === "confirm-sale" ? (
                                            <ConfirmBox tone="green" title="Satış gerçekleşti mi?" confirmLabel="Evet, satışı onayla" busy={processing === "confirm-sale"}
                                                        onConfirm={async () => { await handleConfirmSale(); setConfirm(null) }} onCancel={() => setConfirm(null)}>
                                                Yalnızca ürün gerçekten el değiştirdiyse onaylayın. Onayladıktan sonra satış kesinleşir ve geri alınamaz.
                                            </ConfirmBox>
                                        ) : (
                                            <button type="button" onClick={() => setConfirm("confirm-sale")} disabled={processing === "confirm-sale"}
                                                    className="w-full flex items-center justify-center gap-2 bg-green-700 hover:bg-green-800 text-white min-h-[44px] rounded-lg text-body font-semibold transition-colors disabled:opacity-50">
                                                <CheckCircle size={14} aria-hidden="true" /> Satışı onayla
                                            </button>
                                        )}
                                        {confirm === "end-option" ? (
                                            <ConfirmBox tone="red" className="mt-2" confirmLabel="Evet, sonlandır" busy={processing === "end-option"}
                                                        onConfirm={handleEndOption} onCancel={() => setConfirm(null)}>
                                                Ön anlaşmayı sonlandırırsanız ürün satıcıda serbest kalır ve talebiniz yeniden teklif almaya açılır.
                                            </ConfirmBox>
                                        ) : confirm !== "confirm-sale" && (
                                            <button type="button" onClick={() => setConfirm("end-option")}
                                                    className="w-full mt-2 flex items-center justify-center gap-2 bg-white hover:bg-red-50 text-red-600 border border-red-200 min-h-[42px] rounded-lg text-body font-semibold transition-colors">
                                                <XCircle size={14} /> Anlaşmadan vazgeç
                                            </button>
                                        )}
                                    </>
                                ) : (
                                    <>
                                        <p className="text-meta text-gray-600 leading-relaxed mb-3">
                                            Bu teklif kabul edildi ama henüz kesinleşmedi. Satış gerçekleşmediyse teklifinizden geri çekilebilirsiniz; talep yeniden yayına girer.
                                        </p>
                                        {confirm === "withdraw" ? (
                                            <ConfirmBox tone="red" confirmLabel="Evet, vazgeç" cancelLabel="İptal" busy={processing === "withdraw"}
                                                        onConfirm={handleWithdraw} onCancel={() => setConfirm(null)}>
                                                Teklifiniz geri çekilir, alıcının talebi yeniden yayına girer. Alıcıya bildirim gider.
                                            </ConfirmBox>
                                        ) : (
                                            <button type="button" onClick={() => setConfirm("withdraw")}
                                                    className="w-full flex items-center justify-center gap-2 bg-white hover:bg-red-50 text-red-700 border border-red-300 min-h-[44px] rounded-lg text-body font-semibold transition-colors">
                                                <XCircle size={14} aria-hidden="true" /> Tekliften vazgeç
                                            </button>
                                        )}
                                    </>
                                )}
                            </section>
                        )}

                        {/* 2026-11-28: satıcı, karar verilmeden (bekleyen / değerlendirmedeki) teklifini düzenleyebilir ya da geri çekebilir */}
                        {isAgent && offer.can_cancel && (
                            <section className="bg-white rounded-lg shadow-sm p-4 space-y-2" aria-labelledby="teklifim-baslik">
                                <h2 id="teklifim-baslik" className="text-body font-semibold text-gray-900">Teklifiniz</h2>
                                <p className="text-meta text-gray-600">{offer.status === "reviewing" ? "Alıcı teklifinizi değerlendiriyor." : "Alıcının kararı bekleniyor."} {offer.status === "reviewing" ? " Bu aşamada teklif düzenlenemez, ancak geri çekebilirsiniz." : " Karar verilmeden teklifinizi düzenleyebilir ya da geri çekebilirsiniz."}</p>
                                {confirm === "cancel" ? (
                                    <ConfirmBox tone="red" title="Teklif geri çekilsin mi?" confirmLabel="Evet, geri çek" busy={processing === "cancel"}
                                                onConfirm={handleCancelMine} onCancel={() => setConfirm(null)}>
                                        Teklifiniz silinir ve alıcıya bildirim gider. Kullandığınız teklif hakkı hesabınıza iade edilir.
                                    </ConfirmBox>
                                ) : (
                                    <div className="flex gap-2">
                                        {/* değerlendirmedeki teklif sunucuda güncellenemez (OfferController::update) */}
                                        {offer.status === "pending" && <button type="button" onClick={() => setEditingOffer(true)} className="flex-1 min-h-[44px] rounded-lg bg-brand hover:bg-brand-hover text-ink text-body font-semibold">Düzenle</button>}
                                        <button type="button" onClick={() => setConfirm("cancel")} className="flex-1 min-h-[44px] rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-body font-semibold">Teklifi geri çek</button>
                                    </div>
                                )}
                            </section>
                        )}

                        {isWithdrawn && (
                            <section className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                                <p className="text-body text-orange-800 font-medium flex items-center gap-2">
                                    <XCircle size={14} className="text-orange-500 shrink-0" /> {isAgent ? "Bu teklifinizden vazgeçtiniz." : "Satıcı bu teklifinden vazgeçti."}
                                </p>
                                {isAgent && (
                                    <button type="button" onClick={() => setEditingOffer(true)}
                                            className="mt-3 w-full min-h-[40px] text-body font-semibold bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition-colors">
                                        Teklifi düzenle ve yeniden gönder
                                    </button>
                                )}
                            </section>
                        )}

                        <div className="bg-gray-200 rounded-lg p-4 flex items-start gap-3">
                            <ShieldCheck size={18} className="text-gray-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="text-body font-semibold text-gray-900">Satın almadan önce doğrulayın</p>
                                <p className="text-meta text-gray-700 leading-relaxed mt-0.5">Hasar, boya ve tramer bilgileri satıcının beyanıdır. Satıştan önce dilediğiniz ekspertiz merkezinde kontrol ettirebilirsiniz.</p>
                            </div>
                        </div>

                        {/* Sponsorlu alan (300×250) — teklifin il/kategorisine hedeflenir */}
                        <AdSlot placement="demand_detail" variant="box" il={pf.il} category={offer.portfolio_item?.category?.slug || demand?.category?.slug} />
                    </div>
                </div>
            </div>

            {/* Telefonda karar düğmeleri ekranın altında sabit (talep sahibi, bekleyen teklif) */}
            {showMobileBar && (
                <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur border-t border-gray-200 px-4 py-3 flex gap-2" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
                    <button type="button" onClick={() => { setConfirm("reject"); document.getElementById("teklif-islemleri")?.scrollIntoView({ behavior: "smooth" }) }}
                            className="flex-1 min-h-[44px] rounded-lg border border-gray-300 text-body font-semibold text-gray-700">Reddet</button>
                    <button type="button" onClick={() => { setConfirm("accept"); document.getElementById("teklif-islemleri")?.scrollIntoView({ behavior: "smooth" }) }}
                            className="flex-[2] min-h-[44px] rounded-lg bg-green-600 text-white text-body font-semibold">{hasDeposit ? `Opsiyonla · ${formatPrice(offer.deposit_amount)}` : `Kabul et · ${formatPrice(offer.price)}`}</button>
                </div>
            )}

            {lightboxImg && (
                <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4 cursor-zoom-out" onClick={() => setLightboxImg(null)}>
                    <button type="button" aria-label="Kapat" className="absolute top-4 right-4 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white"
                            onClick={() => setLightboxImg(null)}>
                        <X size={18} />
                    </button>
                    <img src={lightboxImg} alt="Büyük görsel" className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl" />
                </div>
            )}

            <OfferModal open={editingOffer}
                        offer={editingOffer ? offer : null}
                        demand={demand}
                        onClose={() => setEditingOffer(false)}
                        onSuccess={() => {
                            setEditingOffer(false)
                            api.get(`/agent/offers/${offerId}`)
                                .then(res => setOffer(res.data.data || res.data))
                                .catch(() => setOffer(o => ({ ...o, status: "pending" })))
                        }} />

            {showConversation && offer?.conversation_id && (
                <ConversationPanel
                    conversationId={offer.conversation_id}
                    conversationMeta={{ demand_title: demand?.title, other_party: isOwner ? offer?.user : demand?.user }}
                    onClose={() => setShowConversation(false)}
                />
            )}
        </div>
    )
}
