// ─────────────────────────────────────────────────────────────
// AgentDashboard.jsx — Panelim > Genel Bakış (uzman)
//
// Revizyon (2026-09-29, Gökay: "/dashboard'u /demands/create/vasita'dan
//   esinlenerek yap, sitede genel bir tasarım bütünlüğü olsun") —
//   BuyerDashboard.jsx ile AYNI dil (SegmentedTabs/EmptyState/primaryBtn
//   oradan): gri şeritli BÜYÜK HARF başlık → 14px semibold; satırlar 13px
//   başlık + 11px kategori, nötr ikon kutusu; durum rozetleri rounded-md
//   11px çerçevesiz (anlamı olduğu için hafif renkli). Onay bekleyen hesap
//   kartı amber çerçeveli kutudan nötr karta.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Send, Eye, Clock, ChevronRight, ShieldCheck, Tag } from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import api from "@/lib/axios"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"
import { SegmentedTabs, EmptyState, primaryBtn } from "@/components/dashboard/BuyerDashboard"
import { DepositProgress } from "@/components/market/DepositStatusCard.jsx"

const OFFER_STATUS = {
    pending:   { label: "Beklemede",         cls: "bg-amber-50 text-amber-700"   },
    reviewing: { label: "Değerlendiriliyor", cls: "bg-blue-50 text-blue-700"     },
    accepted:  { label: "Kabul Edildi",      cls: "bg-green-50 text-green-700"   },
    rejected:  { label: "Elendi",            cls: "bg-red-50 text-red-600"       },
    cancelled: { label: "İptal",             cls: "bg-gray-100 text-gray-500"    },
    withdrawn: { label: "Geri Çekildi",      cls: "bg-gray-100 text-gray-600"    },
}

function OfferRow({ offer, onClick }) {
    // 2026-10-02: opsiyon/satış akışındaki sistem durumları satıcıya açıkça söylensin.
    const REASON = {
        sold_elsewhere:         { label: "Ürün başka alıcıya satıldı", cls: "bg-gray-100 text-gray-600" },
        lost_to_accepted_offer: { label: "Başka teklif kabul edildi", cls: "bg-gray-100 text-gray-600" },
        buyer_backed_out:       { label: "Alıcı ön anlaşmadan vazgeçti", cls: "bg-amber-50 text-amber-800" },
        option_expired:         { label: "Opsiyon süresi doldu", cls: "bg-amber-50 text-amber-800" },
    }
    const onHold = offer.on_hold_since && (offer.status === "pending" || offer.status === "reviewing")
    const status = onHold
        ? { label: "Askıda · ürün başka talepte opsiyonlu", cls: "bg-amber-50 text-amber-800" }
        : offer.status === "rejected" && REASON[offer.rejected_reason]
            ? REASON[offer.rejected_reason]
            : offer.status === "accepted" && offer.sale_confirmed_at
                ? { label: "Satış Tamamlandı", cls: "bg-green-100 text-green-800" }
                : offer.status === "accepted"
                    ? { label: "Ön anlaşma (opsiyon)", cls: "bg-green-50 text-green-700" }
                    : (OFFER_STATUS[offer.status] || { label: offer.status, cls: "bg-gray-100 text-gray-500" })
    const isWon  = offer.accepted_offer?.is_mine
    const isDone = offer.demand?.status === "completed"

    // Admin onayı bitmeden normal durum rozeti anlamsız — müşteri bu teklifi
    // henüz hiç görmüyor. Onun yerine moderasyon durumunu göster.
    const moderationBadge = offer.moderation_status === "pending"
        ? { label: "İncelemede", cls: "bg-gray-100 text-gray-600" }
        : offer.moderation_status === "rejected"
            ? { label: "Onaylanmadı", cls: "bg-red-50 text-red-600" }
            : null
    const badge = moderationBadge || status

    return (
        <div onClick={onClick} role="button" tabIndex={0} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onClick() } }}
             className={`flex items-center gap-3 px-4 py-3 border-b border-gray-100 last:border-0 hover:bg-gray-50 cursor-pointer group transition-colors ${isWon ? "bg-green-50/40" : ""}`}>
            <div className="w-9 h-9 rounded-md bg-gray-100 text-gray-600 flex items-center justify-center flex-shrink-0">
                <CategoryIcon slug={offer.demand?.category?.slug} icon={offer.demand?.category?.icon} size={15} fallback={Tag} />
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-body font-semibold text-gray-900 truncate">{offer.demand?.title || "Talep"}</p>
                <p className="text-label text-gray-500 mt-0.5">{offer.demand?.category?.name}</p>
                {/* 2026-11-28: kaporalı teklifte aşamalar (ödeme → genel merkez → opsiyon → satış → aktarım) */}
                {offer.deposit_status && <DepositProgress offer={offer} className="mt-1.5 max-w-[360px]" />}
                {offer.deposit_status === "paid" && !offer.seller_sale_confirmed_at && (
                    <p className="mt-1 text-label font-semibold text-amber-800">Satış gerçekleşince teklif sayfasından onaylayın.</p>
                )}
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
                <div className="text-right">
                    <span className={`text-emph font-semibold block leading-none tabular-nums ${isWon ? "text-green-700" : "text-gray-900"}`}>
                        {Number(offer.price).toLocaleString("tr-TR")} ₺
                    </span>
                    <span className="text-meta text-gray-500">Teklifiniz</span>
                </div>
                {isDone && offer.accepted_offer && !isWon && (
                    <div className="text-right border-l border-gray-200 pl-3">
                        <span className="text-emph font-semibold block leading-none text-gray-900 tabular-nums">
                            {Number(offer.accepted_offer.price).toLocaleString("tr-TR")} ₺
                        </span>
                        <span className="text-meta text-gray-500">Kabul edilen</span>
                    </div>
                )}
                <span className={`text-label font-medium px-2 py-0.5 rounded-md ${badge.cls}`}
                      title={offer.moderation_status === "rejected" ? offer.moderation_note : undefined}>
                    {badge.label}
                </span>
                <ChevronRight size={15} className="text-gray-300 group-hover:text-gray-600 transition-colors" />
            </div>
        </div>
    )
}

export default function AgentDashboard({ onGoToMarket, onStatsChange }) {
    const { user }  = useAuth()
    const navigate  = useNavigate()
    const [offers, setOffers]       = useState([])
    const [summary, setSummary]     = useState(null)
    const [loading, setLoading]     = useState(true)
    const [activeTab, setActiveTab] = useState(() => { try { return new URLSearchParams(window.location.search).get("liste") === "kapora" ? "deposit" : "pending" } catch { return "pending" } }) // 2026-11-28: /dashboard?liste=kapora

    useEffect(() => { fetchOffers() }, [])

    const fetchOffers = async () => {
        try {
            // 2026-09-29: liste en fazla 100 kayıt; sekme sayıları TÜM teklifleri
            // sayan backend `summary`'sinden (eskiden ilk 20 kayıttan sayılıyordu).
            const res = await api.get("/agent/offers", { params: { per_page: 100 } })
            setOffers(res.data.data || res.data)
            setSummary(res.data.summary || null)
        } catch { setOffers([]) }
        finally { setLoading(false) }
    }

    const filtered = offers.filter(o => activeTab === "all" ? true : activeTab === "deposit" ? !!o.deposit_status : o.status === activeTab)

    const stats = summary ? {
        total:    summary.total,
        pending:  summary.by_status?.pending || 0,
        accepted: summary.by_status?.accepted || 0,
        rejected: summary.by_status?.rejected || 0,
    } : {
        total:    offers.length,
        pending:  offers.filter(o => o.status === "pending").length,
        accepted: offers.filter(o => o.status === "accepted").length,
        rejected: offers.filter(o => o.status === "rejected").length,
    }

    // Üst paneldeki badge'lerin ihtiyaç duyduğu özet veriyi yukarı bildir.
    useEffect(() => {
        onStatsChange?.({
            total: stats.total,
            accepted: stats.accepted,
            activeSubscription: user?.active_subscription,
            creditBalance: user?.credit_balance,
        })
    }, [offers, user])

    const offerTabs = [
        { key: "pending",  label: `Beklemede (${stats.pending})` },
        { key: "accepted", label: `Kabul (${stats.accepted})`    },
        // 2026-11-28: kaporalı teklifler (opsiyon kaporası süreçleri)
        { key: "deposit", label: `Kapora (${offers.filter(o => o.deposit_status).length})` },
        { key: "all",      label: `Tümü (${stats.total})`        },
        { key: "rejected", label: `Red (${stats.rejected})`      },
    ]

    // Onay bekliyor
    if (user?.status === "pending") {
        return (
            <div className="py-6 text-center max-w-md mx-auto">
                <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4 text-gray-500">
                    <Clock size={22} />
                </div>
                <p className="text-meta font-medium text-gray-500 mb-1">Başvuru durumu</p>
                <h2 className="text-[16px] font-semibold text-gray-900 mb-2">Başvurunuz inceleniyor</h2>
                <p className="text-gray-600 text-body leading-relaxed mb-4">
                    Belgeleriniz admin tarafından inceleniyor. Onay süreci genellikle 1–2 iş günü sürer. Sonuç bildirilecektir.
                </p>
                <div className="bg-gray-100 rounded-lg p-3 flex items-center gap-2.5 text-left">
                    <ShieldCheck size={15} className="text-gray-500 flex-shrink-0" />
                    <p className="text-meta text-gray-700 leading-relaxed">
                        Onay sonrası pazaryerindeki taleplere teklif verebileceksiniz.
                    </p>
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Tekliflerim */}
            <section className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-gray-100">
                    <h3 className="text-emph font-semibold text-gray-900 flex items-center gap-2">
                        <Send size={15} className="text-gray-400" /> Tekliflerim
                    </h3>
                    <SegmentedTabs tabs={offerTabs} value={activeTab} onChange={setActiveTab} />
                </div>

                {loading ? (
                    <div className="p-4 space-y-2">
                        {[1, 2, 3].map(i => <div key={i} className="h-14 bg-gray-100 rounded-md skeleton" />)}
                    </div>
                ) : filtered.length === 0 ? (
                    <EmptyState
                        icon={Send}
                        title={activeTab === "deposit" ? "Henüz kaporalı opsiyonunuz yok" : "Teklif bulunamadı"}
                        text={activeTab === "deposit"
                            ? "Bir alıcı kaporalı teklifinizi kabul ettiğinde ya da vitrin ilanınızı opsiyonladığında kaporanın tüm aşamaları burada görünür. Kapora tutarını portföyünüzdeki ilan düzenleme sayfasından belirleyebilirsiniz."
                            : activeTab === "pending" ? "Bekleyen teklifiniz yok." : "Bu filtreye ait teklif bulunmuyor."}
                        action={
                            <button onClick={onGoToMarket} className={primaryBtn}>
                                <Eye size={14} /> Pazaryerini Gör
                            </button>
                        }
                    />
                ) : (
                    <div>
                        {filtered.map(offer => (
                            <OfferRow key={offer.id} offer={offer}
                                      onClick={() => navigate(`/market/${offer.demand_id}`)} />
                        ))}
                    </div>
                )}
            </section>

            {/* TODO: OfferModal (teklif düzenleme) eski projeden portlanınca buraya
          "Düzenle" butonu + modal entegrasyonu geri eklenecek. */}
        </div>
    )
}
