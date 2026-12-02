import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { MessageSquare, Search, ShieldCheck, Store } from "lucide-react"
import { fetchConversations, subscribeMessages } from "@/hooks/useMessages.js"
import ChatView from "@/components/messages/ChatView.jsx"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import PanelHeader from "@/components/dashboard/PanelHeader.jsx"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"

// ─────────────────────────────────────────────────────────────
// /mesajlar · /mesajlar/:id — Mesajlar (2026-12-02, Gökay: web W1 — üç sütun).
//   sol: görüşme listesi (ara · Tümü / Okunmamış / Sonlanan) · orta: ChatView · sağ: görüşülen teklif/ilan + satıcı + güvenlik notu
// Telefonda tek sütun: liste ↔ sohbet. Bildirimlerdeki "yeni mesaj" bağlantısı /mesajlar/{id} açar.
// 2026-12-03, Gökay: genişlik diğer sayfalarla aynı (max-w-site, 1320px) + üstte gri çizgili panel (PanelHeader).
// ─────────────────────────────────────────────────────────────
const money = v => (v == null ? "" : `${Number(v).toLocaleString("tr-TR")} ₺`)
const when = iso => {
    if (!iso) return ""
    const d = new Date(iso), now = new Date()
    return d.toDateString() === now.toDateString()
        ? d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })
        : d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" })
}
const STATUS_TEXT = { pending: "Değerlendirmede", reviewing: "Değerlendirmede", accepted: "Kabul edildi", rejected: "Elendi", withdrawn: "Geri çekildi", available: "Satışta", reserved: "Opsiyonlu", sold: "Satıldı" }

export default function MessagesPage() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [list, setList] = useState({ conversations: [], loaded: false })
    const [tab, setTab] = useState("all")
    const [q, setQ] = useState("")
    const [meta, setMeta] = useState(null)

    useEffect(() => { document.title = "Mesajlar · Teklif Meydanı" }, [])
    useEffect(() => subscribeMessages(setList), [])
    useEffect(() => { fetchConversations({ silent: list.loaded }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { setMeta(null) }, [id])

    const shown = useMemo(() => {
        const ql = q.trim().toLocaleLowerCase("tr-TR")
        return list.conversations.filter(c =>
            (tab === "all" || (tab === "unread" ? c.unread_count > 0 : c.status === "closed")) &&
            (!ql || `${c.other_party?.name || ""} ${c.demand_title || ""}`.toLocaleLowerCase("tr-TR").includes(ql)))
    }, [list.conversations, tab, q])
    const unread = list.conversations.filter(c => c.unread_count > 0).length
    const current = list.conversations.find(c => String(c.id) === String(id))
    const ctx = meta?.context

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
        <Header />
        <main className={`max-w-site mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>
            <PanelHeader />
            <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_280px] gap-4 h-[calc(100vh-265px)] min-h-[520px]">
                {/* Sol: görüşmeler */}
                <aside className={`${id ? "hidden lg:flex" : "flex"} flex-col bg-white border border-gray-200 rounded-lg overflow-hidden min-h-0`} aria-label="Görüşmeler">
                    <div className="p-3.5 border-b border-gray-100 space-y-2.5">
                        <h1 className="text-title font-extrabold text-gray-900">Mesajlar</h1>
                        <label className="relative block">
                            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Kişi veya ilan ara" aria-label="Görüşmelerde ara"
                                   className="w-full h-9 pl-8 pr-3 rounded-md bg-gray-100 text-meta outline-none focus:bg-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 border border-transparent" />
                        </label>
                        <div className="flex gap-1" role="tablist">
                            {[["all", "Tümü"], ["unread", `Okunmamış${unread ? ` · ${unread}` : ""}`], ["closed", "Sonlanan"]].map(([k, l]) => (
                                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                                        className={`h-8 px-3 rounded-md text-meta font-semibold ${tab === k ? "bg-header text-white" : "text-gray-600 hover:bg-gray-100"}`}>{l}</button>
                            ))}
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto">
                        {!list.loaded ? <p className="p-4 text-meta text-gray-500">Yükleniyor…</p>
                            : shown.length === 0 ? <p className="p-4 text-meta text-gray-500">{list.conversations.length ? "Bu filtrede görüşme yok." : "Henüz bir görüşmen yok. Teklif ya da ilan sayfasından satıcıyla yazışmaya başlayabilirsin."}</p>
                            : shown.map(c => {
                                const on = String(c.id) === String(id)
                                const name = c.other_party?.name || "Karşı taraf"
                                return (
                                    <Link key={c.id} to={`/mesajlar/${c.id}`}
                                          className={`flex gap-2.5 px-3.5 py-3 border-b border-gray-100 border-l-[3px] ${on ? "bg-brand-soft/60 border-l-brand" : "border-l-transparent hover:bg-gray-50"} ${c.status === "closed" ? "opacity-60" : ""}`}>
                                        <span className="w-9 h-9 shrink-0 rounded-full bg-header text-brand text-label font-extrabold flex items-center justify-center" aria-hidden="true">
                                            {name.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toLocaleUpperCase("tr-TR")}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="flex items-center justify-between gap-2">
                                                <span className="text-meta font-bold text-gray-900 truncate">{name}</span>
                                                {c.unread_count > 0
                                                    ? <span className="shrink-0 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">{c.unread_count}</span>
                                                    : <span className="shrink-0 text-label text-gray-500">{when(c.last_message_at)}</span>}
                                            </span>
                                            <span className="block text-label text-gray-500 truncate">{c.demand_title}</span>
                                            <span className={`block text-label truncate ${c.unread_count ? "text-gray-900 font-semibold" : "text-gray-600"}`}>
                                                {c.status === "closed" ? "Görüşme sonlandı" : c.last_message || "Henüz mesaj yok"}
                                            </span>
                                        </span>
                                    </Link>
                                )
                            })}
                    </div>
                </aside>

                {/* Orta: sohbet */}
                <section className={`${id ? "flex" : "hidden lg:flex"} flex-col bg-white border border-gray-200 rounded-lg overflow-hidden min-h-0`}>
                    {id ? (
                        <ChatView key={id} conversationId={Number(id)} conversationMeta={current} onMeta={setMeta} onBack={() => navigate("/mesajlar")} />
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-gray-500">
                            <MessageSquare size={36} className="text-gray-300 mb-3" aria-hidden="true" />
                            <p className="text-body font-semibold text-gray-700">Bir görüşme seç</p>
                            <p className="text-meta mt-1">Soldaki listeden bir görüşmeye tıklayarak yazışmayı aç.</p>
                        </div>
                    )}
                </section>

                {/* Sağ: görüşülen teklif / ilan + satıcı + güvenlik */}
                <aside className="hidden xl:flex flex-col gap-3 min-h-0 overflow-y-auto" aria-label="Görüşme bilgisi">
                    {ctx && (
                        <Link to={ctx.web_url} className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:border-gray-300">
                            <span className="block h-36 bg-gray-100">
                                {ctx.image ? <img src={ctx.image} alt="" className="w-full h-full object-cover" /> : null}
                            </span>
                            <span className="block p-3 space-y-1">
                                <span className="block text-label font-bold tracking-wide text-gray-500">{ctx.label}</span>
                                <span className="block text-body font-bold text-gray-900">{ctx.title}</span>
                                {ctx.price ? <span className="block text-emph font-extrabold">{money(ctx.price)}</span> : null}
                                {ctx.status ? <span className="block text-meta font-semibold text-green-800">{STATUS_TEXT[ctx.status] || ctx.status}{ctx.deposit_status === "awaiting_payment" ? " · kapora bekleniyor" : ""}</span> : null}
                                <span className="block text-meta font-bold text-header pt-1">{ctx.kind === "offer" ? "Teklif detayına git ›" : ctx.kind === "listing" ? "İlana git ›" : "Talebe git ›"}</span>
                            </span>
                        </Link>
                    )}
                    {meta?.other_party?.name && (
                        <div className="bg-white border border-gray-200 rounded-lg p-3 space-y-1">
                            <p className="text-label font-bold text-gray-500">KARŞI TARAF</p>
                            <p className="text-body font-bold text-gray-900">{meta.other_party.name}</p>
                            {meta.other_party.store_slug && (
                                <Link to={`/satici/${meta.other_party.store_slug}`} className="inline-flex items-center gap-1.5 text-meta font-bold text-header hover:underline"><Store size={13} /> Mağaza sayfası ›</Link>
                            )}
                        </div>
                    )}
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex gap-2 text-meta text-amber-900">
                        <ShieldCheck size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Güvenliğin için ödemeyi yalnızca Teklif Meydanı üzerinden yap; kapora dışında kimseye para gönderme. Şüpheli bir durumda sohbetteki <b>Şikayet et</b> düğmesini kullan.</span>
                    </div>
                </aside>
            </div>
        </main>
        <Footer />
        </div>
    )
}
