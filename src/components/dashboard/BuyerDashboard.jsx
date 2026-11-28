// ─────────────────────────────────────────────────────────────
// BuyerDashboard.jsx — Panelim > Genel Bakış (müşteri)
//
// Revizyon (2026-09-29, Gökay: "/dashboard'u /demands/create/vasita'dan
//   esinlenerek yap, sitede genel bir tasarım bütünlüğü olsun"):
//   - İstatistikler: 9px BÜYÜK HARF etiket + renkli rakamlar (mor/amber/
//     yeşil) → Anasayfa'daki gri (bg-gray-100) kutular, 11px etiket + 22px
//     semibold gri-900 rakam (tek renk).
//   - Liste başlığı: gri şerit + BÜYÜK HARF → 14px semibold başlık + sağda
//     segmentli seçici (12px normal yazı, aktif beyaz).
//   - Satırlar: Anasayfa DemandRow.jsx diliyle — nötr gri ikon kutusu
//     (CategoryIcon: Emlak ev, Vasıta FA araba; eskiden slug "gayrimenkul"
//     arandığı için canlıdaki "emlak" talepleri araba ikonuyla görünüyordu),
//     13px başlık, 11px meta; durum rozeti rounded-md 11px (anlamı olduğu
//     için hafif renkli kaldı, çerçevesi kaldırıldı); "Teklifi Gör" nötr
//     çerçeveli buton, iptal nötr ikon butonu (hover'da kırmızı).
//   - Boş durum / birincil buton: gradyan + BÜYÜK HARF → purple-700 düz buton.
// ─────────────────────────────────────────────────────────────
import { DepositProgress } from "@/components/market/DepositStatusCard.jsx"
import { useState, useEffect } from "react"
import StatRing from "@/components/ui/StatRing.jsx"
import { useNavigate } from "react-router-dom"
import { FileText, XCircle, ChevronRight, MapPin, Wallet, Eye, Tag } from "lucide-react"
import api from "@/lib/axios"
import { useToast } from "@/components/ui/Toast"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"
import { CreateDemandButton } from "@/components/home/BuyIntentMenu"

const STATUS_MAP = {
    active:    { label: "Aktif",      cls: "bg-green-50 text-green-700"   },
    matched:   { label: "Ön Anlaşma", cls: "bg-amber-50 text-amber-700"   },
    completed: { label: "Tamamlandı", cls: "bg-purple-50 text-purple-700" },
    cancelled: { label: "İptal",      cls: "bg-gray-100 text-gray-500"    },
}

// Panel içindeki küçük segmentli seçici (Aktif / Tamamlanan / Tümü) —
// DashboardPage.jsx'teki bildirim/mesaj alt sekmeleriyle AYNI görünüm.
export function SegmentedTabs({ tabs, value, onChange }) {
    return (
        <div className="flex items-center gap-0.5 bg-gray-100 p-0.5 rounded-lg flex-wrap" role="tablist">
            {tabs.map(tab => (
                <button key={tab.key} type="button" role="tab" aria-selected={value === tab.key}
                        onClick={() => onChange(tab.key)}
                        className={`px-3 py-1.5 text-meta rounded-md whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40 ${
                            value === tab.key ? "bg-white text-gray-900 font-semibold shadow-sm" : "text-gray-500 font-medium hover:text-gray-800"
                        }`}>{tab.label}</button>
            ))}
        </div>
    )
}

export function EmptyState({ icon: Icon, title, text, action }) {
    return (
        <div className="text-center py-12 px-4">
            <div className="w-11 h-11 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-3 text-gray-400">
                <Icon size={18} />
            </div>
            <p className="text-body font-semibold text-gray-800">{title}</p>
            <p className="text-meta text-gray-500 mt-1">{text}</p>
            {action && <div className="mt-4">{action}</div>}
        </div>
    )
}

export const primaryBtn = "inline-flex items-center gap-1.5 bg-brand hover:bg-brand-hover text-ink px-4 py-2 rounded-lg text-meta font-semibold shadow-sm transition-colors"

function DemandRow({ demand, onCancel, onView }) {
    const status = STATUS_MAP[demand.status] || { label: demand.status, cls: "bg-gray-100 text-gray-500" }
    return (
        <div onClick={() => onView(demand)} role="button" tabIndex={0} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onView(demand) } }}
             className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 last:border-0 hover:bg-gray-50 cursor-pointer group transition-colors">
            <div className="w-9 h-9 rounded-md bg-gray-100 text-gray-600 flex items-center justify-center flex-shrink-0">
                <CategoryIcon slug={demand.category?.slug} icon={demand.category?.icon} size={15} fallback={Tag} />
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-body font-semibold text-gray-900 truncate">{demand.title}</p>
                <div className="flex items-center gap-3 mt-0.5 text-label text-gray-500">
                    {demand.category?.name && <span className="font-medium text-gray-600">{demand.category.name}</span>}
                    {demand.district && (
                        <span className="flex items-center gap-1 min-w-0"><MapPin size={11} className="text-gray-400 flex-shrink-0" /><span className="truncate">{demand.district}</span></span>
                    )}
                    {demand.max_budget && (
                        <span className="flex items-center gap-1 tabular-nums"><Wallet size={11} className="text-gray-400" />{Number(demand.max_budget).toLocaleString("tr-TR")} ₺</span>
                    )}
                    {demand.source === "listing" && <span className="font-semibold text-amber-700">Vitrin opsiyonu</span>}
                </div>
                {/* 2026-11-28: opsiyon kaporası aşamaları (ödeme → genel merkez → opsiyon → satış → aktarım/iade) */}
                {demand.deposit_offer && <DepositProgress offer={demand.deposit_offer} className="mt-1.5 max-w-[360px]" />}
                {demand.deposit_offer?.deposit_status === "awaiting_payment" && (
                    <p className="mt-1 text-label font-semibold text-amber-800">Aracın sizin için ayrılması için kaporayı ödeyin.</p>
                )}
                {demand.deposit_offer?.deposit_status === "paid" && !demand.deposit_offer.buyer_sale_confirmed_at && (
                    <p className="mt-1 text-label font-semibold text-amber-800">Satış gerçekleşince teklif sayfasından onaylayın.</p>
                )}
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
                <div className="text-right">
                    <span className="text-emph font-semibold text-gray-900 block leading-none tabular-nums">{demand.offers_count || 0}</span>
                    <span className="text-meta text-gray-500">teklif</span>
                </div>
                <span className={`text-label font-medium px-2 py-0.5 rounded-md ${status.cls}`}>{status.label}</span>
                {demand.deposit_offer && (
                    <button onClick={e => { e.stopPropagation(); window.location.assign(`/kapora/${demand.deposit_offer.id}`) }}
                            className="inline-flex items-center gap-1 text-label font-semibold px-2.5 py-1 rounded-md bg-ink text-brand hover:bg-gray-800 transition-colors">
                        <Wallet size={12} /> {demand.deposit_offer.deposit_status === "awaiting_payment" ? "Kaporayı öde" : "Kapora"}
                    </button>
                )}
                {demand.offers_count > 0 && !demand.deposit_offer && (
                    <button onClick={e => { e.stopPropagation(); onView(demand) }}
                            className="hidden sm:inline-flex items-center gap-1 text-label font-semibold px-2.5 py-1 rounded-md border border-gray-300 text-gray-700 bg-white hover:border-gray-400 hover:text-gray-900 transition-colors">
                        <Eye size={12} /> Teklifi Gör
                    </button>
                )}
                {demand.status === "active" && (
                    <button onClick={e => { e.stopPropagation(); onCancel(demand.id) }}
                            className="w-7 h-7 rounded-md border border-gray-200 bg-white flex items-center justify-center text-gray-400 hover:text-red-600 hover:border-red-200 transition-colors"
                            title="Talebi iptal et" aria-label="Talebi iptal et">
                        <XCircle size={14} />
                    </button>
                )}
                <ChevronRight size={15} className="text-gray-300 group-hover:text-gray-600 transition-colors" />
            </div>
        </div>
    )
}

// 2026-10-02: talep iptalinde neden (isteğe bağlı) — talebin sonuç özetinde
// "Talep sahibi kapattı: teklifler beklentiyi karşılamadı" gibi gösterilir.
const CANCEL_REASONS = [
    { value: "offers_insufficient", label: "Gelen teklifler beklentimi karşılamadı" },
    { value: "bought_elsewhere",    label: "Başka bir yerden aldım" },
    { value: "changed_mind",        label: "Vazgeçtim / artık ihtiyacım yok" },
    { value: "other",               label: "Diğer" },
]

function CancelDemandDialog({ onClose, onConfirm, busy }) {
    const [reason, setReason] = useState("")
    return (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="cancel-demand-title">
            <div className="absolute inset-0 bg-gray-900/50" onClick={onClose} />
            <div className="relative w-full max-w-md bg-white rounded-xl shadow-xl p-5">
                <h2 id="cancel-demand-title" className="text-[16px] font-semibold text-gray-900">Talebi kapat</h2>
                <p className="text-body text-gray-600 mt-1">Talep yayından kalkar ve yeni teklif alamaz. Nedenini paylaşırsanız talebin sonuç bilgisinde gösterilir (isteğe bağlı).</p>
                <fieldset className="mt-4 space-y-2">
                    <legend className="sr-only">Kapatma nedeni</legend>
                    {CANCEL_REASONS.map(r => (
                        <label key={r.value} className={`flex items-center gap-2.5 min-h-[40px] px-3 rounded-lg border cursor-pointer text-body ${reason === r.value ? "border-purple-600 bg-purple-50 text-gray-900" : "border-gray-200 hover:border-gray-300 text-gray-700"}`}>
                            <input type="radio" name="cancel-reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="accent-purple-700" />
                            {r.label}
                        </label>
                    ))}
                </fieldset>
                <div className="flex gap-2 mt-5">
                    <button type="button" onClick={onClose} className="flex-1 min-h-[42px] rounded-lg border border-gray-300 text-body font-medium text-gray-700 hover:bg-gray-50">Vazgeç</button>
                    <button type="button" onClick={() => onConfirm(reason || null)} disabled={busy}
                            className="flex-1 min-h-[42px] rounded-lg bg-red-600 hover:bg-red-700 text-white text-body font-semibold disabled:opacity-50">
                        {busy ? "Kapatılıyor…" : "Talebi kapat"}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default function BuyerDashboard() {
    const navigate  = useNavigate()
    const toast     = useToast()
    const [demands, setDemands]     = useState([])
    const [summary, setSummary]     = useState(null)
    const [loading, setLoading]     = useState(true)
    const [activeTab, setActiveTab] = useState(() => { try { return new URLSearchParams(window.location.search).get("liste") === "kapora" ? "deposit" : "active" } catch { return "active" } }) // 2026-11-28: /dashboard?liste=kapora

    useEffect(() => { fetchDemands() }, [])

    const fetchDemands = async () => {
        try {
            // 2026-09-29: liste en fazla 100 kayıt; istatistikler TÜM talepleri
            // sayan backend `summary`'sinden (eskiden ilk 20 kayıttan sayılıyordu).
            const res = await api.get("/buyer/demands", { params: { per_page: 100 } })
            setDemands(res.data.data || res.data)
            setSummary(res.data.summary || null)
        } catch { setDemands([]) }
        finally { setLoading(false) }
    }

    const [cancelId, setCancelId] = useState(null)
    const [cancelBusy, setCancelBusy] = useState(false)
    const handleCancel = (id) => setCancelId(id)
    const confirmCancel = async (reason) => {
        const id = cancelId
        setCancelBusy(true)
        try {
            await api.post(`/buyer/demands/${id}/cancel`, reason ? { reason } : {})
            setCancelId(null)
            setDemands(prev => prev.map(d => d.id === id ? { ...d, status: "cancelled" } : d))
            setSummary(s => s && ({ ...s, by_status: { ...s.by_status, active: Math.max(0, (s.by_status?.active || 0) - 1), cancelled: (s.by_status?.cancelled || 0) + 1 } }))
            toast({ message: "Talep kapatıldı." })
        } catch (err) { toast({ message: err.response?.data?.message || "İşlem başarısız.", type: "error" }) }
        finally { setCancelBusy(false) }
    }

    const filtered = demands.filter(d => activeTab === "all" ? true : activeTab === "deposit" ? !!d.deposit_offer : d.status === activeTab)

    const stats = summary ? {
        total:     summary.total,
        active:    summary.by_status?.active || 0,
        completed: summary.by_status?.completed || 0,
        offers:    summary.offers || 0,
    } : {
        total:     demands.length,
        active:    demands.filter(d => d.status === "active").length,
        completed: demands.filter(d => d.status === "completed").length,
        offers:    demands.reduce((a, d) => a + (d.offers_count || 0), 0),
    }

    return (
        <div className="space-y-6">
            {/* İstatistikler */}
            {/* 2026-11-10: düz sayı kutuları yerine dairesel canlı istatistik (StatRing). */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {(() => {
                    const pct = (n) => stats.total ? Math.round((n / stats.total) * 100) : 0
                    return [
                        { label: "Toplam talep", desc: "Oluşturduğunuz", value: stats.total, percent: stats.total ? 100 : 0, color: "purple" },
                        { label: "Aktif talep", desc: "Teklif alıyor", value: stats.active, percent: pct(stats.active), color: "green" },
                        { label: "Tamamlanan", desc: "Sonuçlanan", value: stats.completed, percent: pct(stats.completed), color: "teal" },
                        { label: "Gelen teklif", desc: "Tüm taleplerinize", value: stats.offers, percent: stats.offers ? 100 : 0, color: "orange" },
                    ].map(s => <StatRing key={s.label} {...s} value={loading ? null : s.value} />)
                })()}
            </div>

            {/* Talep Listesi */}
            {/* overflow-hidden YOK — boş durumdaki CreateDemandButton'ın açılır
                menüsü kartın dışına taşabilsin. */}
            <section className="border border-gray-200 rounded-lg">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-gray-100">
                    <h3 className="text-emph font-semibold text-gray-900 flex items-center gap-2">
                        <FileText size={15} className="text-gray-400" /> Taleplerim
                    </h3>
                    <SegmentedTabs
                        value={activeTab}
                        onChange={setActiveTab}
                        tabs={[
                            { key: "active",    label: "Aktif" },
                            { key: "completed", label: "Tamamlanan" },
                            // 2026-11-28: opsiyon kaporası süreçleri
                            { key: "deposit",   label: `Kapora (${demands.filter(d => d.deposit_offer).length})` },
                            { key: "all",       label: "Tümü" },
                        ]}
                    />
                </div>
                {loading ? (
                    <div className="p-4 space-y-2">
                        {[1, 2, 3].map(i => <div key={i} className="h-14 bg-gray-100 rounded-md skeleton" />)}
                    </div>
                ) : filtered.length === 0 ? (
                    <EmptyState
                        icon={FileText}
                        title={activeTab === "deposit" ? "Henüz opsiyon/kapora işleminiz yok" : "Talep bulunamadı"}
                        text={activeTab === "deposit"
                            ? "Vitrinde bir ilanda \"Opsiyonla\" dediğinizde ya da kaporalı bir teklifi kabul ettiğinizde kaporanın tüm aşamaları burada görünür."
                            : activeTab === "active" ? "Henüz aktif talebiniz yok." : "Bu filtreye ait talep bulunmuyor."}
                        // BUG (2026-09-29): eskiden onCreateDemand → "/demands/create"
                        // idi, böyle bir route YOK (NotFoundPage). Artık Anasayfa'daki
                        // kategori seçtiren "Ücretsiz Talep Oluştur" butonu.
                        action={
                            <div className="max-w-[300px] mx-auto text-left">
                                <CreateDemandButton />
                            </div>
                        }
                    />
                ) : (
                    <div>
                        {filtered.map(demand => (
                            <DemandRow key={demand.id} demand={demand}
                                       onCancel={handleCancel}
                                       onView={d => navigate(`/market/${d.id}`)} />
                        ))}
                    </div>
                )}
            </section>
            {cancelId && <CancelDemandDialog busy={cancelBusy} onClose={() => setCancelId(null)} onConfirm={confirmCancel} />}
        </div>
    )
}
