// Anasayfa widget'ları (2026-11-13, Gökay: "bunları sistemdeki ilgili yerlere
// yerleştir" — örnek galeri: Rafine sol kartın tasarım dili).
//
//   Sol sütun : MyDemandsWidget (giriş yapmış alıcı), AgentMatchesWidget (uzman),
//               RadarWidget (herkese; eski RadarPromo kartının yerine)
//   Harita altı: HomeInsights → TrendWidget + CityTodayWidget + RecentDealsWidget
//   Liste sonu : ExpertsRail
//
// Kurallar: açık talebin bütçesi / teklif fiyatı hiçbir widget'ta görünmez.
// Genel istatistik widget'ları veri azken kendini gizler (küçük sayılar güven
// vermesin — harita panelindeki eşiklerle aynı yaklaşım). MAP_DEMO açıkken
// (MapLive.jsx, yayın öncesi kapatılacak) genel widget'lar örnek veriyle
// çalışır; kişisel widget'lar (Taleplerim, Eşleşmeler) ASLA örnek veri
// göstermez. "Nasıl çalışır" anasayfaya bilerek eklenmedi (2026-09-26 kaldırıldı).
//
// Widget Kütüphanesi (2026-11-13): her widget `demo` prop'u alır — true iken
// örnek veriyle çizilir (yalnızca /widget sayfasında kullanılır). Numaralar ve
// nerede kullanıldıkları: components/widgets/registry.jsx.
import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Flame, MapPin, Handshake, BadgeCheck, ListChecks, Target, Radar, ArrowRight, Check, BarChart3, Sparkles, Smartphone, Car } from "lucide-react"
import api from "@/lib/axios"
import { getCategories } from "@/lib/apiCache"
import { useAuth } from "@/store/AuthContext"
import { useTurkiyeLocation } from "@/hooks/useTurkiyeLocation"
import RadarButton from "@/components/radar/RadarButton"
import { MAP_DEMO } from "@/components/home/MapLive.jsx"
import { WidgetShell } from "@/components/widgets/WidgetShell.jsx"

// ── yardımcılar ───────────────────────────────────────────────
const fmt = n => Number(n || 0).toLocaleString("tr-TR")
function timeAgo(iso) {
    if (!iso) return ""
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
    if (m < 1) return "şimdi"
    if (m < 60) return `${m} dk önce`
    const h = Math.round(m / 60)
    if (h < 24) return `${h} saat önce`
    const d = Math.round(h / 24)
    return d === 1 ? "dün" : `${d} gün önce`
}
export const demandIl = d => {
    const il = (d?.il || d?.features?.il || "").trim()
    if (il) return il
    const parts = String(d?.district || "").split(",").map(s => s.trim()).filter(Boolean)
    return parts[parts.length - 1] || ""
}

// Ortak widget kabuğu — components/widgets/WidgetShell.jsx (2026-11-16 ayrıldı).
export { WidgetShell }

// ── genel istatistik (tek istek, modül önbelleği) ─────────────
const ago = m => new Date(Date.now() - m * 60000).toISOString()
export const DEMO_HOME = {
    trend: [
        { category_id: 1, name: "Otomobil", parent: "Vasıta", slug: "otomobil", count: 48, change: 38, series: [3, 4, 4, 6, 7, 9, 12] },
        { category_id: 2, name: "Kiralık Daire", parent: "Gayrimenkul", slug: "kiralik-daire", count: 37, change: 21, series: [6, 5, 7, 7, 8, 9, 10] },
        { category_id: 3, name: "Arazi, SUV & Pickup", parent: "Vasıta", slug: "arazi-suv-pickup", count: 22, change: 17, series: [4, 4, 5, 5, 6, 6, 8] },
        { category_id: 4, name: "Satılık Daire", parent: "Gayrimenkul", slug: "satilik-daire", count: 19, change: 12, series: [2, 3, 3, 4, 4, 5, 6] },
        { category_id: 5, name: "Arsa", parent: "Gayrimenkul", slug: "arsa", count: 9, change: -4, series: [3, 3, 2, 4, 4, 4, 5] },
    ],
    deals: [
        { id: 0, title: "Renault Clio 1.0 TCe", il: "Bursa", offers: 6, at: ago(130) },
        { id: 0, title: "Kiralık 3+1 daire, Çankaya", il: "Ankara", offers: 4, at: ago(310) },
        { id: 0, title: "Toyota Corolla Hybrid", il: "İzmir", offers: 9, at: ago(1500) },
    ],
    offers: { avg: 5.4, n: 27 },
    experts: [
        { id: 0, name: "Ege Oto", group: "Galeri", city: "İzmir", offers: 212 },
        { id: 0, name: "Bornova Motors", group: "Galeri", city: "İzmir", offers: 168 },
        { id: 0, name: "Kadıköy Emlak", group: "Emlak Ofisi", city: "İstanbul", offers: 96 },
        { id: 0, name: "Anka Gayrimenkul", group: "Emlak Ofisi", city: "Ankara", offers: 74 },
        { id: 0, name: "Nilüfer Otomotiv", group: "Galeri", city: "Bursa", offers: 131 },
        { id: 0, name: "Urla Emlak", group: "Emlak Ofisi", city: "İzmir", offers: 52 },
    ],
}
let homeStatsPromise = null
function useHomeStats() {
    const [data, setData] = useState(MAP_DEMO ? DEMO_HOME : null)
    useEffect(() => {
        if (MAP_DEMO) return
        let alive = true
        homeStatsPromise ??= api.get("/demands/stats/home").then(r => r.data).catch(() => { homeStatsPromise = null; return null })
        homeStatsPromise.then(d => alive && setData(d))
        return () => { alive = false }
    }, [])
    return data
}

// ── En çok aranan ─────────────────────────────────────────────
function Spark({ series, hot }) {
    const max = Math.max(...series), min = Math.min(...series)
    const pts = series.map((v, i) => [(i / (series.length - 1)) * 50 + 2, 18 - ((v - min) / (max - min || 1)) * 14])
    const [lx, ly] = pts[pts.length - 1]
    const color = hot ? "var(--color-brand-hover)" : "var(--color-header)"
    return (
        <svg viewBox="0 0 54 20" className="w-[54px] h-5 shrink-0" aria-hidden="true">
            <polyline points={pts.map(p => p.join(",")).join(" ")} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={lx} cy={ly} r="2.2" fill={color} />
        </svg>
    )
}
// Pazaryeri kategoriyi kök/alt/yaprak parametreleriyle okur (CityDemandsPage).
function marketUrlFor(slug, tree) {
    const walk = (nodes, path) => {
        for (const n of nodes || []) {
            const p = [...path, n.slug]
            if (n.slug === slug) return p
            const hit = walk(n.children, p)
            if (hit) return hit
        }
        return null
    }
    const path = slug ? walk(tree, []) : null
    if (!path) return "/market"
    const q = new URLSearchParams()
    ;["kategori", "alt", "yaprak"].forEach((k, i) => path[i] && q.set(k, path[i]))
    return `/market?${q}`
}
export function TrendWidget({ data, demo = false }) {
    const items = (demo ? DEMO_HOME : data)?.trend || []
    const [tree, setTree] = useState([])
    useEffect(() => { getCategories().then(c => setTree(c || [])).catch(() => {}) }, [])
    if (!MAP_DEMO && !demo && (items.length < 3 || items.reduce((s, t) => s + t.count, 0) < 10)) return null
    return (
        <WidgetShell icon={Flame} title="Bu hafta en çok aranan" link={{ to: "/market", label: "Tümü" }}>
            <ol className="divide-y divide-gray-100">
                {items.map((t, i) => (
                    <li key={t.category_id}>
                        <Link to={marketUrlFor(t.slug, tree)} className="flex items-center gap-2.5 py-2 group">
                            <span className={`w-4 text-center text-meta font-bold tabular-nums ${i === 0 ? "text-ink" : "text-gray-400"}`}>{i + 1}</span>
                            <span className="flex-1 min-w-0">
                                <span className="block text-body font-semibold text-gray-900 truncate group-hover:underline">{t.name}</span>
                                <span className="block text-label text-gray-500 truncate">{[t.parent, `${fmt(t.count)} talep`].filter(Boolean).join(" · ")}</span>
                            </span>
                            <Spark series={t.series} hot={i === 0} />
                            {t.change != null && (
                                <span className={`w-10 text-right text-label font-bold tabular-nums ${t.change >= 0 ? "text-green-600" : "text-gray-500"}`}>
                                    {t.change >= 0 ? "+" : "−"}%{Math.abs(t.change)}
                                </span>
                            )}
                        </Link>
                    </li>
                ))}
            </ol>
        </WidgetShell>
    )
}

// ── Şehrinde bugün ────────────────────────────────────────────
const DEMO_CITY = {
    "İstanbul": { active: 184, today_added: 23, rows: [["2. El Otomobil", 62], ["Kiralık Daire", 48], ["Satılık Daire", 31], ["Ticari Araç", 14]] },
    "Ankara": { active: 96, today_added: 11, rows: [["Kiralık Daire", 30], ["2. El Otomobil", 27], ["Arsa", 12], ["Sıfır Otomobil", 9]] },
    "İzmir": { active: 71, today_added: 8, rows: [["2. El Otomobil", 22], ["Satılık Daire", 19], ["Kiralık Daire", 14], ["Devremülk", 4]] },
}
function flattenNames(nodes, out = {}) {
    for (const n of nodes || []) { out[n.id] = n.name; flattenNames(n.children, out) }
    return out
}
export function CityTodayWidget({ defaultCity, demo = false }) {
    const useDemo = MAP_DEMO || demo
    const { provinces } = useTurkiyeLocation()
    const [il, setIl] = useState(defaultCity || "İstanbul")
    const [stat, setStat] = useState(null)
    const [names, setNames] = useState({})
    useEffect(() => { getCategories().then(c => setNames(flattenNames(c))).catch(() => {}) }, [])
    useEffect(() => {
        if (useDemo) { setStat(DEMO_CITY[il] || { active: 0, today_added: 0, rows: [] }); return }
        let alive = true
        setStat(null)
        api.get("/demands/stats/city", { params: { il } }).then(r => {
            if (!alive) return
            setStat({ active: r.data?.active || 0, today_added: r.data?.today_added || 0, counts: r.data?.category_counts || {} })
        }).catch(() => alive && setStat({ active: 0, today_added: 0, counts: {} }))
        return () => { alive = false }
    }, [il, useDemo])
    const rows = stat?.rows || Object.entries(stat?.counts || {}).map(([id, n]) => [names[id] || "Diğer", n])
        .sort((a, b) => b[1] - a[1]).slice(0, 4)
    const options = useMemo(() => {
        const list = useDemo ? Object.keys(DEMO_CITY) : (provinces || []).map(p => p.name)
        return list.includes(il) ? list : [il, ...list]
    }, [provinces, il, useDemo])
    const max = Math.max(1, ...rows.map(r => r[1]))
    return (
        <WidgetShell icon={MapPin} tone="slate" title="Şehrinde bugün">
            <div className="flex items-end justify-between gap-2 pb-2.5">
                <p className="min-w-0">
                    <span className="block text-[28px] font-extrabold leading-none tracking-tight text-gray-900 tabular-nums">{stat ? fmt(stat.active) : "–"}</span>
                    <span className="block text-label text-gray-500 mt-1">açık talep{stat?.today_added ? ` · bugün +${fmt(stat.today_added)}` : ""}</span>
                </p>
                <label className="sr-only" htmlFor="home-city-today">İl seçin</label>
                <select id="home-city-today" value={il} onChange={e => setIl(e.target.value)}
                        className="h-8 max-w-[130px] rounded-md border border-gray-200 bg-white px-2 text-meta text-gray-800">
                    {options.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
            </div>
            {stat && rows.length > 0 ? (
                <ul className="space-y-1.5">
                    {rows.map(([label, n], i) => (
                        <li key={label} className="grid grid-cols-[88px_1fr_30px] items-center gap-2 text-meta">
                            <span className="truncate text-gray-700">{label}</span>
                            <span className="h-2 rounded bg-gray-100 overflow-hidden">
                                <span className={`block h-full rounded transition-[width] duration-500 ${i === 0 ? "bg-brand" : "bg-header"}`} style={{ width: `${(n / max) * 100}%` }} />
                            </span>
                            <span className="text-right text-label text-gray-500 tabular-nums">{fmt(n)}</span>
                        </li>
                    ))}
                </ul>
            ) : stat ? (
                <p className="text-meta text-gray-500 py-1">Bu ilde henüz açık talep yok. İlk talebi siz oluşturun.</p>
            ) : (
                <div className="space-y-2" aria-hidden="true">{[0, 1, 2].map(k => <div key={k} className="h-2 bg-gray-100 rounded animate-pulse" />)}</div>
            )}
            <Link to={`/talepler/il/${encodeURIComponent(il)}`}
                  className="mt-3 h-9 rounded-md border border-gray-200 hover:bg-gray-50 flex items-center justify-center gap-1.5 text-meta font-semibold !text-ink transition-colors">
                {il} taleplerini gör <ArrowRight size={13} aria-hidden="true" />
            </Link>
        </WidgetShell>
    )
}

// ── Son anlaşmalar (+ kapanan taleplerde ortalama teklif) ─────
export function RecentDealsWidget({ data, demo = false }) {
    if (demo) data = DEMO_HOME
    const deals = data?.deals || []
    if (!MAP_DEMO && !demo && deals.length < 2) return null
    const avg = data?.offers?.n >= 5 ? data.offers.avg : null
    return (
        <WidgetShell icon={Handshake} title="Son anlaşmalar" bodyClass="px-3.5 pb-3 flex flex-col">
            <ul className="divide-y divide-gray-100">
                {deals.map((d, i) => (
                    <li key={d.id || i} className="flex items-center gap-2.5 py-2">
                        <span className="w-7 h-7 rounded-full bg-green-50 text-green-600 flex items-center justify-center shrink-0">
                            <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                        </span>
                        <span className="flex-1 min-w-0">
                            <span className="block text-meta font-semibold text-gray-900 truncate">{d.title}</span>
                            <span className="block text-label text-gray-500 truncate">{[d.il, timeAgo(d.at)].filter(Boolean).join(" · ")}</span>
                        </span>
                        {d.offers > 0 && (
                            <span className="text-right shrink-0">
                                <span className="block text-body font-bold text-gray-900 tabular-nums leading-tight">{d.offers}</span>
                                <span className="block text-label text-gray-500 leading-tight">teklif</span>
                            </span>
                        )}
                    </li>
                ))}
            </ul>
            {avg != null && (
                <p className="mt-auto pt-2.5 border-t border-gray-100 text-label text-gray-500">
                    Son 30 günde kapanan taleplere ortalama <b className="text-gray-900 tabular-nums">{avg.toLocaleString("tr-TR")}</b> teklif geldi.
                </p>
            )}
        </WidgetShell>
    )
}

/** Harita altı şerit: üç genel widget. Veri yoksa hiç yer kaplamaz. */
export function HomeInsights({ userCity }) {
    const data = useHomeStats()
    return (
        <div className="grid grid-cols-1 md:grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-4 items-stretch mt-4 mb-6 empty:hidden">
            <TrendWidget data={data} />
            <CityTodayWidget defaultCity={userCity} />
            <RecentDealsWidget data={data} />
        </div>
    )
}

// ── Öne çıkan uzmanlar (liste sonu) ───────────────────────────
export function ExpertsRail({ demo = false, className = "mt-6" }) {
    const live = useHomeStats()
    const data = demo ? DEMO_HOME : live
    const list = data?.experts || []
    if (!MAP_DEMO && !demo && list.filter(e => e.offers > 0).length < 3) return null
    return (
        <WidgetShell icon={BadgeCheck} tone="slate" title="Öne çıkan onaylı uzmanlar" link={{ to: "/galeri-emlakci-bul", label: "Uzman bul" }}
                     className={className} bodyClass="pb-3.5">
            <ul className="flex gap-2 overflow-x-auto hide-scrollbar px-3.5 snap-x">
                {list.map((e, i) => (
                    <li key={e.id || i} className="snap-start shrink-0 w-[140px]">
                        <Link to={`/galeri-emlakci-bul${e.city ? `?city=${encodeURIComponent(e.city)}` : ""}`}
                              className="h-full flex flex-col items-center text-center gap-1 rounded-lg border border-gray-200 hover:border-ink px-2.5 py-3 transition-colors">
                            <span className="relative w-11 h-11 rounded-xl bg-header text-brand flex items-center justify-center text-emph font-extrabold">
                                {e.name.slice(0, 2).toLocaleUpperCase("tr-TR")}
                                <span className="absolute -right-1 -bottom-1 w-4 h-4 rounded-full bg-brand text-ink border-2 border-white flex items-center justify-center">
                                    <Check size={8} strokeWidth={3.5} aria-hidden="true" />
                                </span>
                            </span>
                            <span className="mt-1 text-meta font-semibold text-gray-900 leading-tight line-clamp-2">{e.name}</span>
                            <span className="text-label text-gray-500 truncate max-w-full">{[e.city, e.group].filter(Boolean).join(" · ")}</span>
                            {e.offers > 0 && <span className="text-label font-semibold text-header tabular-nums">{fmt(e.offers)} teklif</span>}
                        </Link>
                    </li>
                ))}
            </ul>
        </WidgetShell>
    )
}

// ── Radar (herkese) ───────────────────────────────────────────
export function RadarWidget() {
    const { isAuthenticated } = useAuth()
    const { provinces } = useTurkiyeLocation()
    const [roots, setRoots] = useState([])
    const [il, setIl] = useState("")
    const [cat, setCat] = useState("")
    useEffect(() => { getCategories().then(c => setRoots(c || [])).catch(() => {}) }, [])
    const selectCls = "h-9 w-full min-w-0 rounded-md border border-white/20 bg-white/10 px-2 text-meta text-white [&>option]:text-ink"
    return (
        <section className="relative overflow-hidden rounded-lg shadow-sm bg-[linear-gradient(160deg,var(--color-header)_45%,var(--color-header-line)_100%)] text-white p-3.5" aria-label="Radar">
            {/* dönen radar taraması (dekor) */}
            <span aria-hidden="true" className="pointer-events-none absolute -right-7 -top-7 w-32 h-32 rounded-full border border-brand/25">
                <span className="absolute inset-[22px] rounded-full border border-brand/20" />
                <span className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,rgba(250,204,21,.35),transparent_70deg)] animate-[spin_3.6s_linear_infinite] motion-reduce:animate-none" />
            </span>
            <span className="relative flex items-center gap-1.5 text-label font-semibold text-brand">
                <Radar size={13} aria-hidden="true" /> Radar
            </span>
            <h3 className="relative mt-1.5 text-title font-bold leading-tight">Yeni talep gelince ilk siz duyun</h3>
            <p className="relative mt-1 text-meta text-white/70 leading-relaxed">İl ve kategori seçin, uyan talep açıldığında bildirim gelsin.</p>
            <div className="relative grid grid-cols-2 gap-1.5 mt-3">
                <label className="sr-only" htmlFor="radar-w-il">İl</label>
                <select id="radar-w-il" value={il} onChange={e => setIl(e.target.value)} className={selectCls}>
                    <option value="">Tüm Türkiye</option>
                    {(provinces || []).map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                </select>
                <label className="sr-only" htmlFor="radar-w-cat">Kategori</label>
                <select id="radar-w-cat" value={cat} onChange={e => setCat(e.target.value)} className={selectCls}>
                    <option value="">Tüm kategoriler</option>
                    {roots.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
                </select>
            </div>
            <div className="relative mt-2 [&>*]:w-full [&>*]:justify-center">
                <RadarButton criteria={{ il: il || undefined, category_slug: cat || undefined }} />
            </div>
            {isAuthenticated && (
                <Link to="/radarim" className="relative mt-2 flex items-center justify-center gap-1 text-label font-semibold !text-white/70 hover:!text-white">
                    Radarlarımı yönet <ArrowRight size={12} aria-hidden="true" />
                </Link>
            )}
        </section>
    )
}

// ── Taleplerim (giriş yapmış alıcı) ───────────────────────────
const DEMO_MY = {
    summary: { total: 4, by_status: { active: 2, completed: 1, matched: 1 }, offers: 7 },
    data: [
        { id: 0, title: "2. el Corolla, 2019 ve üzeri", status: "active", offers_count: 3, created_at: ago(60 * 24 * 18), expires_at: ago(-60 * 24 * 12) },
        { id: 0, title: "Kiralık 2+1, Kadıköy", status: "active", offers_count: 2, created_at: ago(60 * 24 * 7), expires_at: ago(-60 * 24 * 23) },
        { id: 0, title: "Satılık arsa, Urla", status: "matched", offers_count: 4, created_at: ago(60 * 24 * 26), expires_at: null },
    ],
}
export function MyDemandsWidget({ demo = false }) {
    const auth = useAuth()
    const isAuthenticated = demo || auth.isAuthenticated, isAgent = !demo && auth.isAgent
    const [data, setData] = useState(demo ? DEMO_MY : null)
    useEffect(() => {
        if (demo || !isAuthenticated || isAgent) return
        let alive = true
        api.get("/buyer/demands", { params: { per_page: 3 } }).then(r => alive && setData(r.data)).catch(() => {})
        return () => { alive = false }
    }, [demo, isAuthenticated, isAgent])
    if (!isAuthenticated || isAgent || !data || !(data.summary?.total > 0)) return null
    const by = data.summary.by_status || {}
    const items = (data.data || []).slice(0, 3)
    const left = d => {
        if (!d.expires_at || d.status !== "active") return null
        const start = new Date(d.created_at).getTime(), end = new Date(d.expires_at).getTime()
        const days = Math.max(0, Math.ceil((end - Date.now()) / 86400000))
        return { days, pct: Math.min(100, Math.max(4, ((Date.now() - start) / (end - start || 1)) * 100)) }
    }
    const STATUS = { matched: "Anlaşıldı", completed: "Tamamlandı", expired: "Süresi doldu", cancelled: "İptal" }
    return (
        <WidgetShell icon={ListChecks} title="Taleplerim" link={{ to: "/dashboard", label: "Panelim" }}>
            <div className="grid grid-cols-3 gap-1.5 mb-2">
                {[["aktif talep", by.active || 0, false], ["teklif", data.summary.offers || 0, true], ["tamamlanan", (by.completed || 0) + (by.matched || 0), false]].map(([l, n, hot]) => (
                    <div key={l} className={`rounded-md py-2 text-center ${hot ? "bg-brand-soft" : "bg-gray-100"}`}>
                        <b className="block text-title font-bold text-gray-900 tabular-nums leading-tight">{fmt(n)}</b>
                        <span className="text-label text-gray-500">{l}</span>
                    </div>
                ))}
            </div>
            <ul className="divide-y divide-gray-100">
                {items.map((d, i) => {
                    const t = left(d)
                    return (
                        <li key={d.id || i}>
                            <Link to={`/market/${d.id}`} className="block py-2 group">
                                <span className="flex items-center gap-2">
                                    <span className="flex-1 min-w-0 truncate text-meta font-semibold text-gray-900 group-hover:underline">{d.title}</span>
                                    {d.status === "active"
                                        ? <span className="shrink-0 rounded-full bg-ink text-brand text-label font-bold px-2 py-px tabular-nums">{d.offers_count || 0} teklif</span>
                                        : <span className="shrink-0 rounded-full bg-gray-100 text-gray-600 text-label font-semibold px-2 py-px">{STATUS[d.status] || d.status}</span>}
                                </span>
                                {t && (
                                    <span className="mt-1.5 flex items-center gap-2 text-label text-gray-500">
                                        <span className="flex-1 h-1 rounded bg-gray-100 overflow-hidden"><span className="block h-full bg-header" style={{ width: `${t.pct}%` }} /></span>
                                        {t.days} gün kaldı
                                    </span>
                                )}
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </WidgetShell>
    )
}

// ── Sana uygun talepler (uzman) ───────────────────────────────
function Ring({ pct }) {
    const r = 15, c = 2 * Math.PI * r
    return (
        <span className="relative w-[38px] h-[38px] shrink-0">
            <svg viewBox="0 0 38 38" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle cx="19" cy="19" r={r} fill="none" stroke="var(--color-gray-100)" strokeWidth="4" />
                <circle cx="19" cy="19" r={r} fill="none" strokeWidth="4" strokeLinecap="round"
                        stroke={pct >= 90 ? "var(--color-brand-hover)" : "var(--color-header)"} strokeDasharray={`${(c * pct) / 100} ${c}`} />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[10px] font-extrabold text-ink tabular-nums">%{pct}</span>
        </span>
    )
}
const DEMO_MATCHES = [
    { id: 0, title: "BMW 3.20i, 2018 ve üzeri", il: "İstanbul", match_percent: 94, created_at: ago(4) },
    { id: 0, title: "Mercedes C200 hatchback", il: "Kocaeli", match_percent: 81, created_at: ago(31) },
    { id: 0, title: "Audi A3 Sportback", il: "İstanbul", match_percent: 72, created_at: ago(70) },
    ...Array.from({ length: 9 }, () => ({ id: 0, title: "", match_percent: 70 })),
]
export function AgentMatchesWidget({ demo = false }) {
    const auth = useAuth()
    const isAgent = demo || auth.isAgent
    const [list, setList] = useState(demo ? DEMO_MATCHES : null)
    useEffect(() => {
        if (demo || !isAgent) return
        let alive = true
        api.get("/agent/demands/matching").then(r => alive && setList(r.data?.data || [])).catch(() => alive && setList([]))
        return () => { alive = false }
    }, [demo, isAgent])
    if (!isAgent || !list || list.length === 0) return null
    return (
        <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-label="Portföyünüzle eşleşen talepler">
            <div className="relative bg-[linear-gradient(160deg,var(--color-header)_45%,var(--color-header-line)_100%)] text-white px-3.5 pt-3 pb-3.5">
                <span className="flex items-center gap-1.5 text-label font-semibold text-brand"><Target size={13} aria-hidden="true" /> Portföyünüzle eşleşen</span>
                <b className="block mt-1.5 text-[28px] font-extrabold leading-none text-brand tabular-nums">{fmt(list.length)}</b>
                <span className="block mt-1 text-meta text-white/70">alıcı talebi teklifinizi bekliyor</span>
            </div>
            <ul className="divide-y divide-gray-100">
                {list.slice(0, 3).map((d, i) => (
                    <li key={d.id || i} className="flex items-center gap-2.5 px-3.5 py-2">
                        <Ring pct={Math.round(d.match_percent)} />
                        <span className="flex-1 min-w-0">
                            <span className="block text-meta font-semibold text-gray-900 truncate">{d.title}</span>
                            <span className="block text-label text-gray-500 truncate">{[demandIl(d), timeAgo(d.created_at)].filter(Boolean).join(" · ")}</span>
                        </span>
                        <Link to={`/market/${d.id}`} className="shrink-0 h-7 px-2.5 rounded-md bg-brand hover:bg-brand-hover !text-ink text-label font-bold flex items-center transition-colors">Teklif ver</Link>
                    </li>
                ))}
            </ul>
            <div className="px-3.5 py-2.5 border-t border-gray-100">
                <Link to="/market?eslesme=1" className="h-9 rounded-md bg-brand hover:bg-brand-hover !text-ink flex items-center justify-center gap-1.5 text-meta font-bold transition-colors">
                    Tüm eşleşmeleri gör <ArrowRight size={13} aria-hidden="true" />
                </Link>
            </div>
        </section>
    )
}

// ── Kapanan taleplerden (teklif istatistiği) ──────────────────
// Kural: fiyat/istatistik yalnızca KAPANMIŞ ve en az 3 teklif almış taleplerden.
export function OfferStatsWidget({ data, demo = false }) {
    const live = useHomeStats()
    const d = demo ? DEMO_HOME : (data || live)
    const o = d?.offers
    if (!MAP_DEMO && !demo && !(o?.n >= 5)) return null
    return (
        <WidgetShell icon={BarChart3} tone="slate" title="Kapanan taleplerden">
            <p className="text-meta text-gray-500 leading-relaxed mb-2.5">Son 30 günde en az 3 teklif almış, kapanan talepler.</p>
            <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-gray-200 p-2.5">
                    <b className="block text-[20px] font-bold text-gray-900 tabular-nums leading-tight">{o?.avg != null ? o.avg.toLocaleString("tr-TR") : "–"}</b>
                    <span className="block text-label text-gray-500 leading-snug">talep başına ortalama teklif</span>
                </div>
                <div className="rounded-lg border border-gray-200 p-2.5">
                    <b className="block text-[20px] font-bold text-gray-900 tabular-nums leading-tight">{fmt(o?.n)}</b>
                    <span className="block text-label text-gray-500 leading-snug">kapanan talep</span>
                </div>
            </div>
        </WidgetShell>
    )
}

// ── Nasıl çalışır (geniş) ─────────────────────────────────────
// Not: anasayfadaki "Nasıl Çalışır" bölümü 2026-09-26'da Gökay isteğiyle kaldırıldı;
// bu widget yalnızca istenen sayfaya eklenir.
export function HowItWorksWidget() {
    const steps = [
        { t: "Ne istediğinizi yazın", d: "Ücretsiz talep bırakın. Bütçeniz ve iletişim bilgileriniz gizli kalır.",
          ill: <><span className="flex items-center gap-1.5 bg-white rounded px-2 py-1 shadow-sm"><Car size={12} aria-hidden="true" /><b className="font-semibold text-gray-900">2. el Corolla, 2019+</b></span>
                 <span className="flex items-center gap-1.5 bg-white rounded px-2 py-1 shadow-sm"><MapPin size={12} aria-hidden="true" /><b className="font-semibold text-gray-900">İzmir</b></span></> },
        { t: "Satıcılar teklif versin", d: "Onaylı galeri ve emlak ofisleri talebinize özel teklif hazırlar.",
          ill: <>{["Ege Oto", "Bornova Motors"].map(n => <span key={n} className="flex items-center justify-between bg-white rounded px-2 py-1 shadow-sm"><b className="font-semibold text-gray-900">{n}</b><span className="text-green-600 font-bold">yeni teklif</span></span>)}</> },
        { t: "En iyisini seçin", d: "Teklifleri karşılaştırın, beğendiğinizi 7 gün opsiyonlayın.",
          ill: <span className="bg-brand rounded px-2 py-1 font-semibold text-ink">Teklif kabul edildi · 7 gün opsiyon</span> },
    ]
    const dot = ["bg-ink text-brand", "bg-header text-white", "bg-brand text-ink"]
    return (
        <WidgetShell icon={Sparkles} title="Teklif Meydanı nasıl çalışır?" bodyClass="">
            <ol className="grid grid-cols-1 md:grid-cols-3 md:divide-x divide-y md:divide-y-0 divide-gray-100">
                {steps.map((s, i) => (
                    <li key={s.t} className="px-4 pt-2 pb-4">
                        <span className={`w-7 h-7 rounded-full flex items-center justify-center text-meta font-extrabold ${dot[i]}`}>{i + 1}</span>
                        <h4 className="mt-2.5 text-body font-semibold text-gray-900">{s.t}</h4>
                        <p className="mt-0.5 text-meta text-gray-500 leading-relaxed">{s.d}</p>
                        <div className="mt-2.5 rounded-md bg-gray-100 p-2 flex flex-col gap-1.5 text-label text-gray-700">{s.ill}</div>
                    </li>
                ))}
            </ol>
        </WidgetShell>
    )
}

// ── Uygulamayı indir (koyu) ───────────────────────────────────
// Mağaza linkleri yokken "Yakında" (haritadaki AppDownloadCard ile aynı durum).
export function AppPromoWidget() {
    return (
        <section className="flex items-center gap-3 rounded-lg shadow-sm p-3.5 text-white bg-[linear-gradient(160deg,var(--color-header)_45%,var(--color-header-line)_100%)]" aria-label="Mobil uygulama">
            <span aria-hidden="true" className="w-16 h-[104px] shrink-0 rounded-[14px] bg-ink p-[5px] shadow-lg">
                <span className="w-full h-full rounded-[10px] bg-header flex flex-col gap-1 p-1.5">
                    <span className="h-4 rounded bg-brand" />
                    {[100, 100, 70, 100].map((w, i) => <span key={i} className="h-[7px] rounded-sm bg-white/20" style={{ width: `${w}%` }} />)}
                </span>
            </span>
            <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-label font-semibold text-brand"><Smartphone size={13} aria-hidden="true" /> Mobil uygulama</span>
                <b className="block mt-1 text-emph font-semibold">Teklifler cebinize gelsin</b>
                <span className="block mt-0.5 text-meta text-white/70 leading-relaxed">Yeni teklif ve eşleşen talepleri anında bildirimle görün.</span>
                <span className="mt-2.5 flex gap-1.5">
                    {["App Store", "Google Play"].map(n => (
                        <span key={n} className="h-7 px-2.5 rounded-md bg-white/10 border border-white/15 text-label font-semibold flex items-center">{n} · Yakında</span>
                    ))}
                </span>
            </span>
        </section>
    )
}
