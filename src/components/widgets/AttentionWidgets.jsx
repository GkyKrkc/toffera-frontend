// Anasayfa "dikkat" kartları (2026-11-16, Gökay: "anasayfada dikkat çeken yerleri
// belirtelim — 1 ve 2'den başlayalım"). Kural: her ziyarette TEK kart, en önemlisi.
//   W68 OptionReminderWidget — kabul edilen teklifin opsiyonu (süre satıcının belirlediği gün) bitiyor.
//        48 saatten az kaldıysa günde bir kez odak (sayfa bulanık, kart çerçeveli).
//   W69 NewOffersWidget      — son bakıştan beri taleplerine gelen yeni teklifler.
//        Yalnızca yanıp söner (odak yok).
//   HomeAttention            — GET /buyer/attention?since= ile hangisinin gösterileceğine
//        karar verir. "Son bakış" tarayıcıda (localStorage) tutulur ve kullanıcı karta
//        tıklayınca / kapatınca güncellenir (sayfa yenilenince kart kaybolmaz).
// Fiyat ve bütçe gösterilmez. Kişisel veri — kütüphanede yalnızca `demo` ile örnek.
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Link } from "react-router-dom"
import { Timer, MessageSquare, ArrowRight, X } from "lucide-react"
import api from "@/lib/axios"
import { useAuth } from "@/store/AuthContext"

const SEEN_KEY = "tm_offers_seen_at"
const SPOT_KEY = "tm_option_spot_day"
const readLS = k => { try { return localStorage.getItem(k) } catch { return null } }
const writeLS = (k, v) => { try { localStorage.setItem(k, v) } catch { /* yok say */ } }

/** Kartı yanıp söndürür; `spotlight` açıkken sayfayı bulanıklaştırıp kartın aynısını üstte çizer. */
export function Attention({ children, spotlight = false, onSpotlightShown, label }) {
    const ref = useRef(null)
    const [spot, setSpot] = useState(false)
    const [rect, setRect] = useState(null)
    useEffect(() => {
        if (!spotlight) return
        const el = ref.current
        if (!el || el.offsetParent === null) return
        el.scrollIntoView({ block: "center", behavior: "smooth" })
        const t = setTimeout(() => { setSpot(true); onSpotlightShown?.() }, 450)
        return () => clearTimeout(t)
    }, [spotlight]) // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (!spot) return
        const measure = () => { const r = ref.current?.getBoundingClientRect(); if (r) setRect({ top: r.top, left: r.left, width: r.width }) }
        const onKey = e => { if (e.key === "Escape") close() }
        measure()
        window.addEventListener("resize", measure)
        window.addEventListener("scroll", measure, true)
        document.addEventListener("keydown", onKey)
        return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); document.removeEventListener("keydown", onKey) }
    }, [spot]) // eslint-disable-line react-hooks/exhaustive-deps
    const close = () => setSpot(false)
    return (
        <>
            <style>{`
                @keyframes tmAttnPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(250,204,21,0), 0 1px 2px rgba(0,0,0,.06) } 50% { box-shadow: 0 0 0 6px rgba(250,204,21,.55), 0 1px 2px rgba(0,0,0,.06) } }
                .tm-attn-pulse { animation: tmAttnPulse 1.6s ease-in-out infinite; border-radius: .5rem }
                @keyframes tmAttnFade { from { opacity: 0 } to { opacity: 1 } }
                @media (prefers-reduced-motion: reduce) { .tm-attn-pulse { animation: none; box-shadow: 0 0 0 2px var(--color-brand) } }
            `}</style>
            <div ref={ref} className="tm-attn-pulse" style={spot ? { visibility: "hidden" } : undefined} onClickCapture={() => spot && close()}>{children}</div>
            {spot && rect && createPortal(
                <div className="fixed inset-0 z-[90]" style={{ animation: "tmAttnFade .25s ease-out both" }}>
                    <div className="absolute inset-0 bg-ink/45 backdrop-blur-[3px]" onClick={close} aria-hidden="true" />
                    <div className="absolute" style={{ top: rect.top, left: rect.left, width: rect.width }} onClickCapture={e => { if (e.target.closest("a,button")) setSpot(false) }}>
                        {label && <span className="absolute -top-8 left-0 rounded-full bg-brand text-ink text-label font-bold px-2.5 py-1 shadow">{label}</span>}
                        <button type="button" onClick={close} aria-label="Kapat"
                                className="absolute -top-8 right-0 w-7 h-7 rounded-full bg-white text-ink shadow flex items-center justify-center hover:bg-brand"><X size={14} /></button>
                        <div className="rounded-lg ring-4 ring-brand shadow-2xl">{children}</div>
                    </div>
                </div>,
                document.body
            )}
        </>
    )
}

function leftText(expiresAt) {
    const ms = new Date(expiresAt).getTime() - Date.now()
    if (ms <= 0) return "süresi doldu"
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000)
    if (h >= 24) return `${Math.floor(h / 24)} gün ${h % 24} saat`
    if (h >= 1) return `${h} saat ${m} dakika`
    return `${m} dakika`
}
function useTick(ms = 60000) {
    const [, set] = useState(0)
    useEffect(() => { const t = setInterval(() => set(x => x + 1), ms); return () => clearInterval(t) }, [ms])
}

/** W68 Opsiyon hatırlatma. data: { offer_id, demand_id, demand, seller, expires_at, hours_left } */
export function OptionReminderWidget({ data, onDismiss, stacked = false }) {
    useTick()
    const d = data || { offer_id: 0, demand_id: 0, demand: "2. el Toyota Corolla, 2019 ve üzeri", seller: "Ege Oto", expires_at: new Date(Date.now() + 26 * 3600000).toISOString(), hours_left: 26 }
    const totalH = (Number(d.days) || 7) * 24
    const hoursLeft = Math.max(0, (new Date(d.expires_at) - Date.now()) / 3600000)
    const urgent = hoursLeft < 48
    const to = d.offer_id ? `/market/${d.demand_id}/offers/${d.offer_id}` : "#"
    return (
        <section className="bg-white rounded-lg overflow-hidden" aria-label="Opsiyon hatırlatma">
            <div className={`flex flex-col gap-3 p-3.5 ${stacked ? "" : "sm:flex-row sm:items-center"}`}>
                <span className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${urgent ? "bg-brand text-ink" : "bg-header text-brand"}`}>
                    <Timer size={20} aria-hidden="true" />
                </span>
                <div className="flex-1 min-w-0">
                    <p className="text-emph font-semibold text-gray-900">
                        Opsiyonunuz <span className={urgent ? "bg-brand-soft px-1 rounded" : ""}>{leftText(d.expires_at)}</span> sonra bitiyor
                    </p>
                    <p className="text-meta text-gray-500 truncate">{d.seller} · {d.demand}</p>
                    <span className="mt-2 block h-1.5 rounded-full bg-gray-100 overflow-hidden max-w-sm" aria-hidden="true">
                        <span className={`block h-full rounded-full ${urgent ? "bg-brand-hover" : "bg-header"}`} style={{ width: `${Math.min(100, (hoursLeft / totalH) * 100)}%` }} />
                    </span>
                </div>
                <div className={`flex items-center gap-1.5 shrink-0 ${stacked ? "[&>a]:flex-1 [&>a]:justify-center" : ""}`}>
                    <Link to={to} className="h-10 px-4 rounded-lg bg-brand hover:bg-brand-hover !text-ink flex items-center gap-1.5 text-meta font-bold transition-colors">
                        Satışı onayla ya da vazgeç <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    {onDismiss && (
                        <button type="button" onClick={onDismiss} aria-label="Şimdilik gizle" className="w-10 h-10 rounded-lg border border-gray-200 text-gray-400 hover:text-ink hover:border-ink flex items-center justify-center"><X size={15} /></button>
                    )}
                </div>
            </div>
            <p className="px-3.5 pb-3 -mt-1 text-label text-gray-500">Süre dolarsa teklif düşer ve ürün diğer alıcılara açılır.</p>
        </section>
    )
}

/** W69 Yeni teklifler. data: { total, demands: [{ id, title, count }] } */
export function NewOffersWidget({ data, onSeen, stacked = false }) {
    const d = data || { total: 3, demands: [{ id: 0, title: "2. el Toyota Corolla, 2019 ve üzeri", count: 2 }, { id: 0, title: "Kiralık 2+1, Kadıköy", count: 1 }] }
    return (
        <section className="bg-white rounded-lg overflow-hidden" aria-label="Yeni teklifler">
            <div className={`flex flex-col gap-3 p-3.5 ${stacked ? "" : "sm:flex-row sm:items-center"}`}>
                <span className="relative w-11 h-11 rounded-lg bg-brand text-ink flex items-center justify-center shrink-0">
                    <MessageSquare size={20} aria-hidden="true" />
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-ink text-brand text-label font-extrabold flex items-center justify-center tabular-nums">{d.total}</span>
                </span>
                <div className="flex-1 min-w-0">
                    <p className="text-emph font-semibold text-gray-900">Taleplerinize {d.total} yeni teklif geldi</p>
                    <ul className="mt-1 flex flex-wrap gap-1.5">
                        {d.demands.map((x, i) => (
                            <li key={x.id || i}>
                                <Link to={x.id ? `/market/${x.id}` : "#"} onClick={onSeen}
                                      className="flex items-center gap-1.5 max-w-[260px] rounded-full bg-gray-100 hover:bg-brand-soft px-2.5 py-1 text-label font-semibold !text-gray-700 hover:!text-ink transition-colors">
                                    <span className="truncate">{x.title}</span>
                                    <span className="shrink-0 rounded-full bg-ink text-brand px-1.5 tabular-nums">{x.count}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
                <div className={`flex items-center gap-1.5 shrink-0 ${stacked ? "[&>a]:flex-1 [&>a]:justify-center" : ""}`}>
                    <Link to={d.demands.length === 1 && d.demands[0].id ? `/market/${d.demands[0].id}` : "/dashboard"} onClick={onSeen}
                          className="h-10 px-4 rounded-lg bg-ink hover:bg-gray-800 !text-white flex items-center gap-1.5 text-meta font-bold transition-colors">
                        Teklifleri gör <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    {onSeen && (
                        <button type="button" onClick={onSeen} aria-label="Gördüm, gizle" className="w-10 h-10 rounded-lg border border-gray-200 text-gray-400 hover:text-ink hover:border-ink flex items-center justify-center"><X size={15} /></button>
                    )}
                </div>
            </div>
        </section>
    )
}

/** Anasayfa: alıcıya o anki en önemli durumu gösterir (yoksa hiç yer kaplamaz). */
export default function HomeAttention({ className = "", stacked = false }) {
    const { isAuthenticated, isAgent } = useAuth()
    const [data, setData] = useState(null)
    const [hidden, setHidden] = useState(false)
    useEffect(() => {
        if (!isAuthenticated || isAgent) return
        let alive = true
        const since = readLS(SEEN_KEY)
        api.get("/buyer/attention", { params: since ? { since } : {} })
            .then(r => alive && setData(r.data))
            .catch(() => {})
        return () => { alive = false }
    }, [isAuthenticated, isAgent])
    if (!data || hidden) return null

    if (data.option) {
        const hoursLeft = (new Date(data.option.expires_at) - Date.now()) / 3600000
        const day = new Date().toISOString().slice(0, 10)
        const spotKey = `${data.option.offer_id}:${day}`
        const spotlight = hoursLeft < 48 && readLS(SPOT_KEY) !== spotKey
        return (
            <div className={className}>
                <Attention spotlight={spotlight} label="Opsiyon süreniz doluyor" onSpotlightShown={() => writeLS(SPOT_KEY, spotKey)}>
                    <OptionReminderWidget data={data.option} onDismiss={() => setHidden(true)} stacked={stacked} />
                </Attention>
            </div>
        )
    }
    if (data.new_offers?.total > 0) {
        const seen = () => { writeLS(SEEN_KEY, new Date().toISOString()); setHidden(true) }
        return (
            <div className={className}>
                <Attention>
                    <NewOffersWidget data={data.new_offers} onSeen={seen} stacked={stacked} />
                </Attention>
            </div>
        )
    }
    return null
}
