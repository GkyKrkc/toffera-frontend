import { useState, useEffect } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useAuth } from "@/store/AuthContext"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import PanelHeader from "@/components/dashboard/PanelHeader"
import BuyerDashboard from "@/components/dashboard/BuyerDashboard"
import AgentDashboard from "@/components/dashboard/AgentDashboard"
import api from "@/lib/axios"
import {
    markRead as storeMarkRead,
    markAllRead as storeMarkAllRead,
    deleteNotification as storeDelete,
    refreshUnreadCount,
} from "@/hooks/useNotifications"
import { subscribeMessages, fetchConversations } from "@/hooks/useMessages.js"
import ConversationPanel from "@/components/messages/ConversationPanel.jsx"
import { CreateDemandButton } from "@/components/home/BuyIntentMenu"
import { SegmentedTabs, EmptyState } from "@/components/dashboard/BuyerDashboard"
import {
    CheckCircle, ShieldAlert, ShieldCheck,
    Bell, ChevronRight, TrendingUp,
    ArrowUpRight, ArrowDownRight, HelpCircle, Lightbulb, LayoutDashboard,
    Inbox, XCircle, Target, Check, Trash2, Loader2, CheckCheck, MessageSquare,
    Store, BadgeCheck, Lock, Percent,
    Radar,
} from "lucide-react"

// ─────────────────────────────────────────────────────────────
// Revizyon (2026-09-29, Gökay: "/dashboard bu sayfanın style benzerliğini
//   /demands/create/vasita'dan esinlenerek yap, sitede genel bir tasarım
//   bütünlüğü olsun") — talep sayfasının iskeleti ve dili buraya taşındı:
//   - Sol sütun: en üstte talep sayfasındaki AYNI 60px birincil buton
//     (müşteride "Ücretsiz Talep Oluştur" — CreateDemandButton; uzmanda aynı
//     görünümde "Talep Pazaryeri"), altında sekme menüsü Anasayfa'daki
//     "Vasıta/Gayrimenkul Arıyorum" kartıyla AYNI (bg-gray-200, beyaz ikon
//     kutuları, aktif sekmede ikon kutusu mor). Siyah bilgi kartı → gri
//     ipucu kartı (RightPanel.jsx "Eşleşme İpuçları" ile aynı).
//   - Orta kart: border'sız bg-white rounded-lg shadow-sm; EN ÜSTTE talep
//     sayfasındaki adım çubuğu gibi 60px'lik bg-gray-200 şerit (seçili
//     sekmenin ikonu + adı) → soldaki birincil butonla aynı hizada/yükseklikte.
//   - İçerik: 8-10px BÜYÜK HARF etiketler → 11-13px normal yazı; alt
//     sekmeler SegmentedTabs; bildirim ikonları nötr gri (anlam, başlıkta
//     ve okunmamış noktasında); sayfalama/butonlar rounded-md/lg, tek vurgu
//     rengi purple-700.
// ─────────────────────────────────────────────────────────────

const TABS = [
    { key: "overview",      label: "Genel Bakış",             icon: LayoutDashboard },
    { key: "messages",      label: "Mesajlar",                icon: MessageSquare   },
    { key: "notifications", label: "Bildirimler",              icon: Bell            },
    { key: "guide",         label: "Güvenli İşlem Rehberi",    icon: HelpCircle      },
]

// Bölge piyasa göstergeleri — 2026-10-02: eskiden tamamen simüle (Math.random)
// sayılar "Canlı" etiketiyle gösteriliyordu. Artık GET /insights/market (bkz.
// backend MarketInsightsController): kullanıcının yetkili olduğu kök
// kategoriler, gerçek talep/satış/ilan verisi, örneklem eşiği altında sayı yok.
function MarketInsightsWidget() {
    const [state, setState] = useState({ loading: true, data: [], city: null })

    useEffect(() => {
        let cancelled = false
        api.get("/insights/market")
            .then(r => { if (!cancelled) setState({ loading: false, data: r.data.data || [], city: r.data.city }) })
            .catch(() => { if (!cancelled) setState({ loading: false, data: [], city: null }) })
        return () => { cancelled = true }
    }, [])

    if (!state.loading && state.data.length === 0) return null

    const tl = v => `${Number(v).toLocaleString("tr-TR")} ₺`
    const Row = ({ label, value, hint, note }) => (
        <div className="flex items-start justify-between gap-3 py-2.5 border-b border-gray-100 last:border-0">
            <div className="min-w-0">
                <p className="text-[12px] font-medium text-gray-600">{label}</p>
                {hint && <p className="text-[11px] text-gray-400 mt-0.5">{hint}</p>}
            </div>
            <div className="text-right shrink-0">
                {value != null
                    ? <p className="text-[14px] font-semibold text-gray-900 tabular-nums">{value}</p>
                    : <p className="text-[12px] text-gray-400">Yeterli veri yok</p>}
                {note && <p className="text-[11px] text-gray-500 mt-0.5 tabular-nums">{note}</p>}
            </div>
        </div>
    )

    return (
        <section className="border border-gray-200 rounded-lg overflow-hidden">
            <div className="border-b border-gray-100 px-4 py-3 flex items-center justify-between gap-3">
                <h2 className="text-[14px] font-semibold text-gray-900 flex items-center gap-2">
                    <TrendingUp size={15} className="text-gray-400" /> Bölge Piyasa Göstergeleri
                </h2>
                <span className="text-[11px] text-gray-500">{state.city || "Türkiye"} · fiyatlar son 6 ay</span>
            </div>
            {state.loading ? (
                <div className="p-4 space-y-2" aria-hidden="true">{[...Array(3)].map((_, i) => <div key={i} className="h-9 rounded bg-gray-100 animate-pulse" />)}</div>
            ) : (
                <div className="divide-y divide-gray-100">
                    {state.data.map(g => {
                        const a = g.demand_activity
                        const change = a.change_pct
                        return (
                            <div key={g.root.slug} className="px-4 py-2">
                                <p className="text-[12px] font-semibold text-gray-900 pt-1.5 pb-0.5">{g.root.name}</p>
                                <Row label="Aktif talep" hint={`${a.scope} · son 7 günde ${a.new_7d} yeni talep`}
                                     value={a.active.toLocaleString("tr-TR")}
                                     note={change != null ? `${change >= 0 ? "▲" : "▼"} %${Math.abs(change)} önceki haftaya göre` : null} />
                                <Row label="Anlaşma fiyatı / bütçe" hint="Kesinleşen satışlarda alıcılar bütçelerinin yüzde kaçına anlaşıyor"
                                     value={g.offer_budget.value != null ? `%${g.offer_budget.value}` : null}
                                     note={`${g.offer_budget.sample} satış · ${g.offer_budget.scope}`} />
                                <Row label="Medyan satış fiyatı" hint="Kesinleşen satışlar"
                                     value={g.median_sale.value != null ? tl(g.median_sale.value) : null}
                                     note={`${g.median_sale.sample} satış · ${g.median_sale.scope}`} />
                                {g.price_per_m2 && (
                                    <Row label="Satılık m² fiyatı (medyan)" hint="Onaylı satılık ilanlar"
                                         value={g.price_per_m2.value != null ? `${tl(g.price_per_m2.value)} / m²` : null}
                                         note={`${g.price_per_m2.sample} ilan · ${g.price_per_m2.scope}`} />
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
        </section>
    )
}

// ── Genel Bakış Sekmesi ──────────────────────────────────────
function OverviewTab({ isBuyer, isAgent, isAdmin, canOffer, navigate, onStatsChange }) {
    return (
        <div className="space-y-6">
            {isBuyer && <BuyerDashboard />}
            {/* Satış tarafı: ticari hesaplar + teklif yetkisi açık bireysel hesaplar
                (verdiği teklifler ve portföy özeti burada). */}
            {(isAgent || canOffer) && <AgentDashboard onGoToMarket={() => navigate("/market")} onStatsChange={onStatsChange} />}
            {isAdmin && (
                <EmptyState icon={ShieldAlert} title="Yönetim modu aktif" text="İşlemleri admin paneli üzerinden yürütebilirsiniz." />
            )}
            {!isBuyer && !isAgent && !isAdmin && (
                <EmptyState icon={LayoutDashboard} title="Gösterilecek içerik bulunamadı" text="Hesap türünüz belirlendiğinde paneliniz burada görünecek." />
            )}

            {(isAgent || canOffer) && <MarketInsightsWidget />}
        </div>
    )
}

// Backend'in NotificationType::icon() değerleriyle birebir eşleşmeli
// (bkz. AppNotification::toDatabase()).
// 2026-09-29: ikon kutuları tek tip nötr gri (bg-gray-100) — tür farkı
// ikonun kendisinden anlaşılıyor, kutu renkleri sayfayı gökkuşağına
// çeviriyordu (Anasayfa "çok renkli olmasın" kararıyla aynı çizgi).
const NOTIF_ICONS = {
    "inbox":        { Icon: Inbox       },
    "check-circle": { Icon: CheckCircle },
    "x-circle":     { Icon: XCircle     },
    "shield-check": { Icon: ShieldCheck },
    "target":       { Icon: Target      },
    "radar":        { Icon: Radar      },
    "bell":         { Icon: Bell        },
}

function timeAgo(dateStr) {
    const d = new Date(dateStr)
    const diff = Math.floor((Date.now() - d.getTime()) / 1000)
    if (diff < 60) return "az önce"
    if (diff < 3600) return Math.floor(diff / 60) + " dk önce"
    if (diff < 86400) return Math.floor(diff / 3600) + " saat önce"
    if (diff < 604800) return Math.floor(diff / 86400) + " gün önce"
    return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "long" })
}

function NotificationRow({ n, onRead, onDelete, onOpen }) {
    const conf = NOTIF_ICONS[n.data?.icon] || NOTIF_ICONS.bell
    const { Icon } = conf
    const unread = !n.read_at

    return (
        <div onClick={() => onOpen(n)}
             className={`flex items-start gap-3 px-5 py-4 border-b border-gray-100 last:border-0 cursor-pointer group transition-colors ${
                 unread ? "bg-purple-50/40 hover:bg-purple-50/70" : "hover:bg-gray-50"
             }`}>
            <div className={`w-9 h-9 rounded-md flex items-center justify-center flex-shrink-0 ${unread ? "bg-white text-gray-700 shadow-sm" : "bg-gray-100 text-gray-500"}`}>
                <Icon size={16} />
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <p className={`text-[13px] truncate ${unread ? "font-semibold text-gray-900" : "font-medium text-gray-700"}`}>
                        {n.data?.title || "Bildirim"}
                    </p>
                    {unread && <span className="w-1.5 h-1.5 rounded-full bg-purple-600 flex-shrink-0" aria-label="Okunmamış" />}
                </div>
                <p className="text-[12px] text-gray-500 leading-relaxed mt-0.5 line-clamp-2">
                    {n.data?.message}
                </p>
                <p className="text-[11px] text-gray-400 mt-1">
                    {timeAgo(n.created_at)}
                </p>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                {unread && (
                    <button onClick={e => { e.stopPropagation(); onRead(n.id) }}
                            title="Okundu işaretle"
                            aria-label="Okundu işaretle"
                            className="w-7 h-7 rounded-md bg-white border border-gray-200 flex items-center justify-center text-gray-400 hover:text-purple-700 hover:border-purple-200 transition-colors">
                        <Check size={13} />
                    </button>
                )}
                <button onClick={e => { e.stopPropagation(); onDelete(n.id) }}
                        title="Sil"
                        aria-label="Sil"
                        className="w-7 h-7 rounded-md bg-white border border-gray-200 flex items-center justify-center text-gray-400 hover:text-red-600 hover:border-red-200 transition-colors">
                    <Trash2 size={13} />
                </button>
            </div>
            <ChevronRight size={15} className="text-gray-300 group-hover:text-gray-600 transition-colors mt-1 flex-shrink-0" />
        </div>
    )
}

// ── Mesajlar Sekmesi ───────────────────────────────────────────
// Header.jsx'teki mesaj dropdown'ıyla AYNI global store'u (useMessages.js)
// kullanır — DB tek gerçek kaynak, WebSocket sadece tetikleyici. Burada
// ekstra bir API çağrısı/Echo bağlantısı açılmıyor, sadece store dinleniyor.
function ConversationRow({ conv, onOpen }) {
    return (
        <div onClick={() => onOpen(conv)}
             className="flex gap-3 px-5 py-4 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors cursor-pointer">
            <div className="w-10 h-10 rounded-full bg-gray-100 flex-shrink-0 flex items-center justify-center text-gray-700 text-[14px] font-semibold">
                {(conv.other_party?.name || "?").charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start mb-0.5">
                    <h4 className="font-semibold text-gray-900 text-[13px] truncate pr-2">{conv.other_party?.name}</h4>
                    {conv.last_message_at && (
                        <span className="text-[11px] text-gray-400 whitespace-nowrap">
                            {new Date(conv.last_message_at).toLocaleDateString("tr-TR", { day: "2-digit", month: "short" })}
                        </span>
                    )}
                </div>
                <p className="text-[12px] text-gray-700 font-medium truncate">{conv.demand_title}</p>
                <p className="text-[12px] text-gray-500 truncate mt-0.5">{conv.last_message || "Henüz mesaj yok"}</p>
            </div>
            {conv.unread_count > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 flex items-center justify-center bg-purple-700 text-white text-[12px] font-semibold rounded-full flex-shrink-0 mt-1">
                    {conv.unread_count > 9 ? "9+" : conv.unread_count}
                </span>
            )}
        </div>
    )
}

function MessagesTab({ onOpenConversation }) {
    const [conversations, setConversations] = useState([])
    const [loading, setLoading] = useState(true)
    const [subTab, setSubTab] = useState("active")

    useEffect(() => {
        const unsub = subscribeMessages(snap => {
            setConversations(snap.conversations)
            setLoading(snap.loading)
        })
        fetchConversations()
        return unsub
    }, [])

    const activeConvos = conversations.filter(c => c.status !== "closed")
    const closedConvos = conversations.filter(c => c.status === "closed")
    const list = subTab === "active" ? activeConvos : closedConvos

    return (
        <div className="-m-5">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-gray-100">
                <SegmentedTabs
                    value={subTab}
                    onChange={setSubTab}
                    tabs={[
                        { key: "active", label: `Aktif Mesajlar${activeConvos.length ? ` (${activeConvos.length})` : ""}` },
                        { key: "closed", label: `Önceki Mesajlar${closedConvos.length ? ` (${closedConvos.length})` : ""}` },
                    ]}
                />
            </div>

            {loading ? (
                <div className="p-5 space-y-2">
                    {[1, 2, 3].map(i => <div key={i} className="h-16 bg-gray-100 rounded-md animate-pulse" />)}
                </div>
            ) : list.length === 0 ? (
                <EmptyState
                    icon={MessageSquare}
                    title={subTab === "active" ? "Aktif mesaj yok" : "Önceki mesaj yok"}
                    text={'Teklif detayından "Görüşme Başlat" ile yeni bir konuşma başlatabilirsiniz.'}
                />
            ) : (
                <div>
                    {list.map(conv => (
                        <ConversationRow key={conv.id} conv={conv} onOpen={onOpenConversation} />
                    ))}
                </div>
            )}
        </div>
    )
}

// ── Bildirimler Sekmesi (tam işlevli) ─────────────────────────
function NotificationsTab({ navigate, onUnreadChange }) {
    const [items, setItems] = useState([])
    const [loading, setLoading] = useState(true)
    const [subTab, setSubTab] = useState("all")
    const [page, setPage] = useState(1)
    const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0, unread_count: 0 })
    const [busy, setBusy] = useState(false)

    useEffect(() => { fetchPage() }, [subTab, page])

    const fetchPage = async () => {
        setLoading(true)
        try {
            const res = await api.get("/notifications", {
                params: { page, per_page: 10, unread: subTab === "unread" ? 1 : undefined },
            })
            setItems(res.data.data || [])
            const m = res.data.meta || meta
            setMeta(m)
            onUnreadChange?.(m.unread_count ?? 0)
        } catch {
            setItems([])
        } finally {
            setLoading(false)
        }
    }

    const markRead = async (id) => {
        setItems(prev => prev.map(n => n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
        setMeta(m => {
            const next = { ...m, unread_count: Math.max(0, m.unread_count - 1) }
            onUnreadChange?.(next.unread_count)
            return next
        })
        await storeMarkRead(id)
        refreshUnreadCount()
    }

    const markAllRead = async () => {
        setBusy(true)
        setItems(prev => prev.map(n => ({ ...n, read_at: n.read_at || new Date().toISOString() })))
        setMeta(m => ({ ...m, unread_count: 0 }))
        onUnreadChange?.(0)
        await storeMarkAllRead()
        if (subTab === "unread") fetchPage()
        setBusy(false)
    }

    const removeNotification = async (id) => {
        setItems(prev => prev.filter(n => n.id !== id))
        setMeta(m => ({ ...m, total: Math.max(0, m.total - 1) }))
        await storeDelete(id)
        refreshUnreadCount()
    }

    const openNotification = (n) => {
        if (!n.read_at) markRead(n.id)
        if (n.data?.url) navigate(n.data.url)
    }

    return (
        <div className="-m-5">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-gray-100">
                <SegmentedTabs
                    value={subTab}
                    onChange={key => { setPage(1); setSubTab(key) }}
                    tabs={[
                        { key: "all", label: "Tümü" },
                        { key: "unread", label: "Okunmamış" + (meta.unread_count ? ` (${meta.unread_count})` : "") },
                    ]}
                />
                {meta.unread_count > 0 && (
                    <button onClick={markAllRead} disabled={busy}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 hover:border-gray-400 hover:text-gray-900 text-gray-700 rounded-md text-[12px] font-semibold transition-colors disabled:opacity-50">
                        {busy ? <Loader2 size={13} className="animate-spin" /> : <CheckCheck size={14} />}
                        Tümünü okundu işaretle
                    </button>
                )}
            </div>

            {loading ? (
                <div className="p-5 space-y-2">
                    {[1, 2, 3].map(i => <div key={i} className="h-16 bg-gray-100 rounded-md animate-pulse" />)}
                </div>
            ) : items.length === 0 ? (
                <EmptyState
                    icon={Bell}
                    title={subTab === "unread" ? "Okunmamış bildirim yok" : "Bildirim yok"}
                    text="Yeni teklif, eşleşme ve durum güncellemeleri burada görünecek."
                />
            ) : (
                <div>
                    {items.map(n => (
                        <NotificationRow key={n.id} n={n}
                                         onRead={markRead}
                                         onDelete={removeNotification}
                                         onOpen={openNotification} />
                    ))}
                </div>
            )}

            {!loading && meta.last_page > 1 && (() => {
                const windowSize = 5
                let start = Math.max(1, meta.current_page - Math.floor(windowSize / 2))
                let end = Math.min(meta.last_page, start + windowSize - 1)
                start = Math.max(1, end - windowSize + 1)
                const pageNumbers = Array.from({ length: end - start + 1 }, (_, i) => start + i)

                return (
                    <div className="px-5 py-3 border-t border-gray-100 flex flex-wrap justify-between items-center gap-2 text-gray-500">
                        <span className="text-[12px] text-gray-500">Toplam {meta.total} bildirim</span>
                        <div className="flex gap-1">
                            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={meta.current_page <= 1}
                                    className="px-2.5 py-1 bg-white border border-gray-300 rounded-md hover:border-gray-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-[12px] font-medium text-gray-700">
                                Önceki
                            </button>
                            {start > 1 && <span className="px-1.5 py-1 text-gray-400 text-[12px]">…</span>}
                            {pageNumbers.map(p => (
                                <button key={p} onClick={() => setPage(p)}
                                        aria-current={p === meta.current_page ? "page" : undefined}
                                        className={`min-w-[30px] px-2 py-1 rounded-md text-[12px] font-semibold tabular-nums transition-colors ${
                                            p === meta.current_page
                                                ? "bg-purple-700 text-white"
                                                : "bg-white border border-gray-300 text-gray-700 hover:border-gray-400"
                                        }`}>
                                    {p}
                                </button>
                            ))}
                            {end < meta.last_page && <span className="px-1.5 py-1 text-gray-400 text-[12px]">…</span>}
                            <button onClick={() => setPage(p => Math.min(meta.last_page, p + 1))} disabled={meta.current_page >= meta.last_page}
                                    className="px-2.5 py-1 bg-white border border-gray-300 rounded-md hover:border-gray-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-[12px] font-medium text-gray-700">
                                Sonraki
                            </button>
                        </div>
                    </div>
                )
            })()}
        </div>
    )
}

// ── Güvenli İşlem Rehberi Sekmesi ────────────────────────────
const GUIDE_ITEMS = [
    { icon: BadgeCheck, title: "Ruhsatlı Uzman Garantisi", text: "Tüm gayrimenkul ve vasıta uzmanlarımız mesleki liyakat ve ruhsat kontrolünden geçirilir." },
    { icon: Lock,       title: "KVKK Gizlilik Kalkanı",   text: "İletişim bilgileriniz asla satıcılarla paylaşılmaz; sadece kabul ettiğiniz teklif sahibiyle görüşürsünüz." },
    { icon: Percent,    title: "Sıfır Ek Komisyon",        text: "Taraflar arasında gerçekleşen satışlardan ek platform hizmet bedeli alınmaz." },
]

function GuideTab() {
    return (
        <ul className="space-y-3">
            {GUIDE_ITEMS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3 border border-gray-200 rounded-lg p-4">
                    <span className="w-9 h-9 rounded-md bg-gray-100 text-gray-600 flex items-center justify-center flex-shrink-0">
                        <Icon size={16} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-gray-900">{title}</p>
                        <p className="text-[12px] text-gray-600 leading-relaxed mt-0.5">{text}</p>
                    </div>
                </li>
            ))}
        </ul>
    )
}

export default function DashboardPage() {
    usePageTitle("Panelim")
    const { user, isAuthenticated, isAgent, isBuyer, isAdmin, canOffer, loading } = useAuth()
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const [activeTab, setActiveTab] = useState(searchParams.get("tab") || "overview")
    const [unreadCount, setUnreadCount] = useState(0)
    const [messagesUnread, setMessagesUnread] = useState(0)
    const [activeConversation, setActiveConversation] = useState(null)

    // Sidebar'daki "Bildirimler" rozeti, sekme hangisi olursa olsun (Genel
    // Bakış'ta bile) doğru sayıyı göstersin diye bağımsız çekiliyor — Header
    // banner'ındaki agentStats ile aynı mantık (bkz. PanelHeader.jsx).
    useEffect(() => {
        api.get("/notifications/unread-count")
            .then(res => setUnreadCount(res.data?.unread_count ?? 0))
            .catch(() => {})
    }, [])

    // Sidebar'daki "Mesajlar" rozeti — Header.jsx'teki ile AYNI global store
    // (useMessages.js), ekstra bir istek atmıyor.
    useEffect(() => {
        const unsub = subscribeMessages(snap => setMessagesUnread(snap.unreadCount))
        return unsub
    }, [])

    useEffect(() => {
        if (!loading && !isAuthenticated) navigate("/")
    }, [loading, isAuthenticated])

    if (loading) {
        return (
            <div className="min-h-screen flex flex-col">
                <Header />
                <div className="flex items-center justify-center flex-1">
                    <div className="w-6 h-6 border-2 border-purple-700 border-t-transparent rounded-full animate-spin" role="status" aria-label="Yükleniyor" />
                </div>
            </div>
        )
    }

    if (!isAuthenticated) return null

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            <main className={`max-w-[1200px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>

                <PanelHeader />

                {/* Sol sütun + orta kart — talep sayfasıyla (GenericDemandPage) aynı
                    iskelet: solda 60px birincil buton + gri sekme kartı, ortada en
                    üstü 60px gri şeritli beyaz kart (bkz. dosya başı revizyon notu). */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">

                    {/* Sol sütun */}
                    <div className="md:col-span-1 space-y-2">
                        {isAgent ? (
                            <button type="button" onClick={() => navigate("/market")}
                                    className="w-full h-[60px] flex items-center gap-3 px-4 rounded-lg bg-gradient-to-r from-indigo-800 to-purple-700 hover:from-indigo-900 hover:to-purple-800 text-white text-left shadow-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-purple-500">
                                <span className="w-9 h-9 rounded-md bg-white/15 flex items-center justify-center shrink-0">
                                    <Store size={17} aria-hidden="true" />
                                </span>
                                <span className="flex-1 min-w-0">
                                    <span className="block text-[14px] font-semibold leading-tight truncate">Talep Pazaryeri</span>
                                    <span className="block text-[11px] text-white/75 leading-snug mt-0.5 truncate">Açık taleplere teklif verin</span>
                                </span>
                                <ChevronRight size={16} className="text-white/80 shrink-0" aria-hidden="true" />
                            </button>
                        ) : !isAdmin && (
                            <CreateDemandButton />
                        )}

                        <nav aria-label="Panel sekmeleri" className="bg-gray-200 rounded-lg overflow-hidden">
                            {TABS.map(tab => {
                                const Icon = tab.icon
                                const active = activeTab === tab.key
                                const badge = tab.key === "notifications" ? unreadCount : tab.key === "messages" ? messagesUnread : 0
                                return (
                                    <button key={tab.key}
                                            type="button"
                                            onClick={() => setActiveTab(tab.key)}
                                            aria-current={active ? "page" : undefined}
                                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-left border-t border-gray-300/70 first:border-t-0 transition-colors group outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/40 ${active ? "bg-gray-300/40" : ""}`}>
                                        <span className={`w-8 h-8 rounded-md shadow-sm flex items-center justify-center shrink-0 transition-colors ${
                                            active ? "bg-purple-700 text-white" : "bg-white text-gray-700 group-hover:bg-purple-700 group-hover:text-white"
                                        }`}>
                                            <Icon size={15} aria-hidden="true" />
                                        </span>
                                        <span className={`flex-1 min-w-0 truncate text-[13px] ${active ? "font-semibold text-gray-900" : "font-medium text-gray-700"}`}>{tab.label}</span>
                                        {badge > 0 && (
                                            <span className="min-w-[20px] h-[20px] px-1.5 flex items-center justify-center bg-purple-700 text-white text-[11px] font-semibold rounded-full flex-shrink-0 tabular-nums">
                                                {badge > 99 ? "99+" : badge}
                                            </span>
                                        )}
                                    </button>
                                )
                            })}
                        </nav>

                        {/* Mobilde gizli ipucu kartı — talep sayfasındaki "Eşleşme İpuçları" ile aynı */}
                        <div className="bg-gray-200 rounded-lg p-4 hidden md:block">
                            <p className="text-[13px] font-semibold text-gray-900 flex items-center gap-2 mb-1.5">
                                <Lightbulb size={15} className="text-gray-600" aria-hidden="true" /> Bilgi
                            </p>
                            <p className="text-[12px] text-gray-700 leading-relaxed">
                                Panel sekmelerinden hesap durumunuzu, bildirim akışını ve güvenli işlem rehberini takip edebilirsiniz.
                            </p>
                        </div>
                    </div>

                    {/* Orta kart — overflow-hidden YOK: boş durumdaki "Ücretsiz Talep
                        Oluştur" açılır menüsü kartın dışına taşabilsin; şerit kendi
                        üst köşelerini yuvarlıyor. */}
                    <div className="md:col-span-3">
                        <div className="bg-white rounded-lg shadow-sm">
                            <div className="h-[60px] flex items-center gap-3 px-5 bg-gray-200 rounded-t-lg">
                                {(() => {
                                    const tab = TABS.find(t => t.key === activeTab) || TABS[0]
                                    const Icon = tab.icon
                                    return (
                                        <>
                                            <span className="w-8 h-8 rounded-md bg-purple-700 text-white flex items-center justify-center shrink-0">
                                                <Icon size={15} aria-hidden="true" />
                                            </span>
                                            <h2 className="text-[14px] font-semibold text-gray-900">{tab.label}</h2>
                                        </>
                                    )
                                })()}
                            </div>
                            <div className="p-5">
                                {activeTab === "overview" && (
                                    <OverviewTab isBuyer={isBuyer} isAgent={isAgent} isAdmin={isAdmin} canOffer={canOffer} navigate={navigate} />
                                )}
                                {activeTab === "messages" && <MessagesTab onOpenConversation={setActiveConversation} />}
                                {activeTab === "notifications" && <NotificationsTab navigate={navigate} onUnreadChange={setUnreadCount} />}
                                {activeTab === "guide" && <GuideTab />}
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {activeConversation && (
                <ConversationPanel
                    conversationId={activeConversation.id}
                    conversationMeta={activeConversation}
                    onClose={() => setActiveConversation(null)}
                />
            )}
        </div>
    )
}