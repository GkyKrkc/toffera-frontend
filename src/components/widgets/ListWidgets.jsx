// Liste widget'ları (2026-11-13, Gökay: "anasayfada taleplerim listesi ve müşteri
// panelim sayfasında taleplerim listesi var, onlar için ayrı ayrı widget oluştur").
//   W50 DemandFeedWidget   — anasayfadaki herkese açık talep listesi (rafine dil)
//   W51 MyDemandsListWidget — Panelim'deki müşterinin kendi talepleri
// İkisi de `demo` ile örnek veriyle, aksi halde kendi verisini çekerek çalışır;
// `items` verilirse onu kullanır (sayfanın zaten çektiği liste).
// Bütçe: W50'de (herkese açık) ASLA yok; W51'de yalnızca talep sahibi kendi bütçesini görür.
import { Fragment, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { FileText, LayoutList, Wallet, MapPin, ArrowRight, Plus, Clock, Eye } from "lucide-react"
import api from "@/lib/axios"
import { useAuth } from "@/store/AuthContext"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"
import DemandRow, { deriveDemandDisplay, outcomeLabel } from "@/components/demand/DemandRow.jsx"
import AdSlot, { isAdAfter } from "@/components/ads/AdSlot.jsx"
import { getCategories } from "@/lib/apiCache"

const ago = m => new Date(Date.now() - m * 60000).toISOString()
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
const rootOf = d => d._root // yalnızca örnek veride; canlıda süzme sunucuda (?category=)

function Tabs({ tabs, value, onChange, label }) {
    return (
        <div role="tablist" aria-label={label} className="flex gap-1 p-0.5 rounded-lg bg-gray-100">
            {tabs.map(t => (
                <button key={t.key} type="button" role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)}
                        className={`h-7 px-2.5 rounded-md text-label font-semibold whitespace-nowrap transition-colors ${
                            value === t.key ? "bg-header text-white shadow-sm" : "text-gray-600 hover:text-ink"}`}>
                    {t.label}{t.count != null && <span className={`ml-1 tabular-nums ${value === t.key ? "text-brand" : "text-gray-400"}`}>{t.count}</span>}
                </button>
            ))}
        </div>
    )
}
const Head = ({ icon: Icon, tone = "brand", title, children }) => (
    <header className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 border-b border-gray-100">
        <h3 className="flex items-center gap-2 text-emph font-semibold text-gray-900">
            <span className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${tone === "slate" ? "bg-header text-white" : "bg-brand text-ink"}`}>
                <Icon size={14} strokeWidth={2.25} aria-hidden="true" />
            </span>
            {title}
        </h3>
        {children}
    </header>
)
const Skeleton = () => (
    <ul className="divide-y divide-gray-100" aria-hidden="true">
        {[0, 1, 2].map(i => (
            <li key={i} className="flex items-center gap-3 px-3.5 py-3 animate-pulse">
                <span className="w-9 h-9 rounded-md bg-gray-100" /><span className="flex-1 space-y-2"><span className="block h-3 w-1/2 bg-gray-100 rounded" /><span className="block h-2.5 w-1/3 bg-gray-100 rounded" /></span>
            </li>
        ))}
    </ul>
)

/* ═════════════ W50 Talep akışı (anasayfa) ═════════════ */

const DEMO_FEED = [
    { id: 0, title: "BMW 3.20i, 2018 ve üzeri", category: { name: "Otomobil", slug: "vasita-otomobil" }, _root: "vasita", features: { il: "İstanbul", ilce: "Kadıköy" }, offers_count: 3, created_at: ago(4) },
    { id: 0, title: "Kiralık 3+1 daire, site içi", category: { name: "Kiralık Daire", slug: "gayrimenkul" }, _root: "gayrimenkul", features: { il: "Ankara", ilce: "Çankaya", konum: {} }, offers_count: 0, created_at: ago(22) },
    { id: 0, title: "Toyota Corolla Hybrid", category: { name: "Otomobil", slug: "vasita-otomobil" }, _root: "vasita", features: { il: "İzmir", ilce: "Bornova" }, offers_count: 5, created_at: ago(58) },
    { id: 0, title: "Satılık 2+1, deniz manzaralı", category: { name: "Satılık Daire", slug: "gayrimenkul" }, _root: "gayrimenkul", features: { il: "Antalya", ilce: "Muratpaşa", konum: {} }, offers_count: 1, created_at: ago(140) },
    { id: 0, title: "Ford Transit Custom", category: { name: "Ticari Araç", slug: "vasita" }, _root: "vasita", features: { il: "Konya", ilce: "Selçuklu" }, offers_count: 2, created_at: ago(300), outcome: { kind: "pre_agreement" } },
]

/** W50 Talep akışı. props: { items?, demo?, limit = 5 } — canlıda GET /demands?category=&per_page= */
export function DemandFeedWidget({ items, demo = false, limit = 5 }) {
    const { isAgent } = useAuth()
    const [tab, setTab] = useState("")
    const [list, setList] = useState(demo ? DEMO_FEED : items || null)
    useEffect(() => {
        if (demo || items) return
        let alive = true
        setList(null)
        api.get("/demands", { params: { per_page: limit, ...(tab ? { category: tab } : {}) } })
            .then(r => alive && setList(r.data?.data || []))
            .catch(() => alive && setList([]))
        return () => { alive = false }
    }, [demo, items, tab, limit])
    const shown = (demo ? DEMO_FEED.filter(d => !tab || rootOf(d) === tab) : list || []).slice(0, limit)
    return (
        <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-label="Son talepler">
            <Head icon={LayoutList} title="Son talepler">
                <Tabs label="Kategori" value={tab} onChange={setTab}
                      tabs={[{ key: "", label: "Tümü" }, { key: "vasita", label: "Vasıta" }, { key: "gayrimenkul", label: "Gayrimenkul" }]} />
            </Head>
            {list === null ? <Skeleton /> : shown.length === 0 ? (
                <p className="px-3.5 py-6 text-center text-meta text-gray-500">Bu kategoride şu an açık talep yok.</p>
            ) : (
                <ul className="divide-y divide-gray-100">
                    {shown.map((d, i) => {
                        const { title, location, category } = deriveDemandDisplay(d)
                        const outcome = outcomeLabel(d.outcome)
                        const offers = d.offers_count ?? 0
                        return (
                            <li key={d.id || i}>
                                <Link to={d.id ? `/market/${d.id}` : "#"} className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-gray-50 group transition-colors">
                                    <span className="w-9 h-9 rounded-md bg-header text-brand flex items-center justify-center shrink-0 group-hover:bg-ink transition-colors">
                                        <CategoryIcon slug={d.category?.slug} icon={d.category?.icon} size={15} />
                                    </span>
                                    <span className="flex-1 min-w-0">
                                        <span className="block text-body font-semibold text-gray-900 truncate group-hover:underline">{title}</span>
                                        <span className="flex items-center gap-1.5 mt-0.5 text-label text-gray-500 min-w-0">
                                            <MapPin size={11} className="text-gray-400 shrink-0" aria-hidden="true" />
                                            <span className="truncate">{location}</span>
                                            <span className="text-gray-300">·</span><span className="truncate hidden sm:inline">{category}</span>
                                            <span className="text-gray-300 hidden sm:inline">·</span><span className="shrink-0">{timeAgo(d.created_at)}</span>
                                        </span>
                                    </span>
                                    {outcome ? (
                                        <span className="shrink-0 rounded-full bg-gray-100 text-gray-600 text-label font-semibold px-2 py-0.5">{outcome.t}</span>
                                    ) : offers > 0 ? (
                                        <span className="shrink-0 text-right leading-tight">
                                            <b className="block text-emph font-bold text-gray-900 tabular-nums">{offers}</b>
                                            <span className="text-label text-gray-500">teklif</span>
                                        </span>
                                    ) : (
                                        <span className="shrink-0 rounded-full bg-brand text-ink text-label font-bold px-2 py-0.5">İlk teklif</span>
                                    )}
                                    <span className={`hidden sm:flex shrink-0 h-8 px-3 rounded-md items-center text-label font-bold transition-colors ${
                                        isAgent && !outcome ? "bg-brand group-hover:bg-brand-hover text-ink" : "border border-gray-200 text-gray-700 group-hover:border-ink"}`}>
                                        {isAgent && !outcome ? "Teklif ver" : "İncele"}
                                    </span>
                                </Link>
                            </li>
                        )
                    })}
                </ul>
            )}
            <Link to="/market" className="flex items-center justify-center gap-1.5 h-10 border-t border-gray-100 text-meta font-semibold !text-header hover:!text-ink hover:bg-gray-50 transition-colors">
                Tüm talepleri gör <ArrowRight size={13} aria-hidden="true" />
            </Link>
        </section>
    )
}

/* ═════════════ W51 Taleplerim listesi (Panelim) ═════════════ */

const STATUS = {
    active: { label: "Aktif", cls: "bg-green-50 text-green-700" },
    matched: { label: "Ön anlaşma", cls: "bg-brand-soft text-ink" },
    completed: { label: "Tamamlandı", cls: "bg-header text-white" },
    expired: { label: "Süresi doldu", cls: "bg-gray-100 text-gray-500" },
    cancelled: { label: "İptal", cls: "bg-gray-100 text-gray-500" },
}
const DEMO_MINE = [
    { id: 0, title: "2. el Corolla, 2019 ve üzeri", category: { name: "Otomobil", slug: "vasita-otomobil" }, district: "Bornova, İzmir", max_budget: 1250000, status: "active", offers_count: 3, created_at: ago(60 * 24 * 18), expires_at: ago(-60 * 24 * 12) },
    { id: 0, title: "Kiralık 2+1, Kadıköy", category: { name: "Kiralık Daire", slug: "gayrimenkul" }, district: "Kadıköy, İstanbul", max_budget: 32000, status: "active", offers_count: 0, created_at: ago(60 * 24 * 2), expires_at: ago(-60 * 24 * 28) },
    { id: 0, title: "Satılık arsa, Urla", category: { name: "Arsa", slug: "gayrimenkul" }, district: "Urla, İzmir", max_budget: 2400000, status: "matched", offers_count: 4, created_at: ago(60 * 24 * 26), expires_at: null },
    { id: 0, title: "Honda PCX 125", category: { name: "Motosiklet", slug: "vasita" }, district: "Bursa", max_budget: 95000, status: "completed", offers_count: 6, created_at: ago(60 * 24 * 40), expires_at: null },
]

/** W51 Taleplerim listesi. props: { items?, demo? } — canlıda GET /buyer/demands?per_page=50 */
export function MyDemandsListWidget({ items, demo = false }) {
    const { isAuthenticated } = useAuth()
    const [tab, setTab] = useState("active")
    const [list, setList] = useState(demo ? DEMO_MINE : items || null)
    useEffect(() => {
        if (demo || items || !isAuthenticated) return
        let alive = true
        api.get("/buyer/demands", { params: { per_page: 50 } }).then(r => alive && setList(r.data?.data || [])).catch(() => alive && setList([]))
        return () => { alive = false }
    }, [demo, items, isAuthenticated])
    const all = list || []
    const count = k => k === "all" ? all.length : k === "completed" ? all.filter(d => ["completed", "matched"].includes(d.status)).length : all.filter(d => d.status === k).length
    const shown = all.filter(d => tab === "all" ? true : tab === "completed" ? ["completed", "matched"].includes(d.status) : d.status === tab)
    const left = d => {
        if (d.status !== "active" || !d.expires_at) return null
        const s = new Date(d.created_at).getTime(), e = new Date(d.expires_at).getTime()
        return { days: Math.max(0, Math.ceil((e - Date.now()) / 86400000)), pct: Math.min(100, Math.max(4, ((Date.now() - s) / (e - s || 1)) * 100)) }
    }
    return (
        <section className="bg-white rounded-lg shadow-sm" aria-label="Taleplerim">
            <Head icon={FileText} title="Taleplerim">
                <Tabs label="Durum" value={tab} onChange={setTab}
                      tabs={[{ key: "active", label: "Aktif", count: list ? count("active") : null }, { key: "completed", label: "Sonuçlanan", count: list ? count("completed") : null }, { key: "all", label: "Tümü", count: list ? count("all") : null }]} />
            </Head>
            {list === null ? <Skeleton /> : shown.length === 0 ? (
                <div className="px-3.5 py-7 text-center">
                    <p className="text-body font-semibold text-gray-900">{tab === "active" ? "Aktif talebiniz yok" : "Bu filtrede talep yok"}</p>
                    <p className="mt-1 text-meta text-gray-500">Ne aradığınızı yazın, satıcılar size teklif getirsin.</p>
                </div>
            ) : (
                <ul className="divide-y divide-gray-100">
                    {shown.map((d, i) => {
                        const st = STATUS[d.status] || { label: d.status, cls: "bg-gray-100 text-gray-500" }
                        const t = left(d)
                        return (
                            <li key={d.id || i}>
                                <Link to={d.id ? `/market/${d.id}` : "#"} className="flex items-center gap-3 px-3.5 py-3 hover:bg-gray-50 group transition-colors">
                                    <span className="w-9 h-9 rounded-md bg-brand text-ink flex items-center justify-center shrink-0">
                                        <CategoryIcon slug={d.category?.slug} icon={d.category?.icon} size={15} />
                                    </span>
                                    <span className="flex-1 min-w-0">
                                        <span className="flex items-center gap-2 min-w-0">
                                            <span className="truncate text-body font-semibold text-gray-900 group-hover:underline">{d.title}</span>
                                            <span className={`shrink-0 rounded-full text-label font-semibold px-2 py-px ${st.cls}`}>{st.label}</span>
                                        </span>
                                        <span className="flex items-center gap-2.5 mt-0.5 text-label text-gray-500 min-w-0">
                                            {d.category?.name && <span className="font-medium text-gray-600 shrink-0">{d.category.name}</span>}
                                            {d.district && <span className="flex items-center gap-1 min-w-0"><MapPin size={11} className="text-gray-400 shrink-0" aria-hidden="true" /><span className="truncate">{d.district}</span></span>}
                                            {d.max_budget && <span className="hidden sm:flex items-center gap-1 tabular-nums shrink-0" title="Bütçeniz yalnızca size görünür"><Wallet size={11} className="text-gray-400" aria-hidden="true" />{Number(d.max_budget).toLocaleString("tr-TR")} ₺</span>}
                                        </span>
                                        {t && (
                                            <span className="mt-1.5 flex items-center gap-2 text-label text-gray-500 max-w-[260px]">
                                                <span className="flex-1 h-1 rounded bg-gray-100 overflow-hidden"><span className="block h-full bg-header" style={{ width: `${t.pct}%` }} /></span>
                                                <Clock size={10} aria-hidden="true" />{t.days} gün
                                            </span>
                                        )}
                                    </span>
                                    <span className="shrink-0 text-right leading-tight">
                                        <b className="block text-emph font-bold text-gray-900 tabular-nums">{d.offers_count || 0}</b>
                                        <span className="text-label text-gray-500">teklif</span>
                                    </span>
                                    {d.offers_count > 0 && (
                                        <span className="hidden sm:flex shrink-0 h-8 px-2.5 rounded-md bg-ink text-white group-hover:bg-gray-800 items-center gap-1 text-label font-bold transition-colors">
                                            <Eye size={12} aria-hidden="true" /> Teklifleri gör
                                        </span>
                                    )}
                                </Link>
                            </li>
                        )
                    })}
                </ul>
            )}
            <div className="px-3.5 py-2.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-label text-gray-500">Bütçeniz satıcılara gösterilmez.</span>
                <Link to="/talep-olustur" className="h-9 px-3 rounded-md bg-brand hover:bg-brand-hover !text-ink flex items-center gap-1.5 text-meta font-bold shadow-[inset_0_-2px_0_rgba(0,0,0,.12)] transition-colors">
                    <Plus size={14} strokeWidth={2.5} aria-hidden="true" /> Yeni talep
                </Link>
            </div>
        </section>
    )
}

/* ═════════════ W64 Tüm Talepler bölümü (anasayfa ortası) ═════════════ */
// 2026-11-13, Gökay: "anasayfadaki ortadaki tüm talepler bölümünü de widget olarak ekle,
// üstteki kategoriler ile birlikte alacak şekilde". HomePage.jsx'teki bölümün birebir
// kopyası: kök kategori sekmeleri (CategoryIcon) + sağda "Tüm Talepler" + gerçek
// DemandRow satırları + liste arası sponsorlu alan + iki boş durum. Kendi verisini çeker.
// Anasayfadaki asıl bölüm il/ilçe süzgeci, harita vurgusu ve canlı güncelleme ile
// bağlı olduğu için HÂLÂ HomePage içinde; bu widget başka sayfalara konmak için.
const QUICK_START = [
    { slug: "vasita-otomobil", icon: "car", label: "Otomobil", hint: "Sıfır ya da 2. el" },
    { slug: "vasita-arazi-suv-pickup", icon: "car-front", label: "Arazi & SUV", hint: "Pick-up dahil" },
    { slug: "vasita-motosiklet", icon: "bike", label: "Motosiklet", hint: "Her hacim" },
    { slug: "gayrimenkul-satilik-daire", icon: "building", label: "Satılık daire", hint: "Konut" },
    { slug: "gayrimenkul-kiralik-daire", icon: "building", label: "Kiralık daire", hint: "Konut" },
    { slug: "gayrimenkul-satilik-mustakil-ev", icon: "home", label: "Müstakil ev", hint: "Satılık" },
]
const DEMO_ALL = [
    { id: 0, title: "BMW 3.20i, 2018 ve üzeri", category: { name: "Otomobil", slug: "vasita-otomobil" }, features: { il: "İstanbul", ilce: "Kadıköy" }, offers_count: 3, created_at: ago(4), expires_at: ago(-60 * 24 * 28) },
    { id: 0, title: "Kiralık 3+1 daire, site içi", category: { name: "Kiralık Daire", slug: "gayrimenkul-kiralik-daire" }, features: { il: "Ankara", ilce: "Çankaya" }, offers_count: 0, created_at: ago(22), expires_at: ago(-60 * 24 * 29) },
    { id: 0, title: "Toyota Corolla Hybrid", category: { name: "Otomobil", slug: "vasita-otomobil" }, features: { il: "İzmir", ilce: "Bornova" }, offers_count: 5, created_at: ago(58), expires_at: ago(-60 * 24 * 20) },
    { id: 0, title: "Satılık 2+1, deniz manzaralı", category: { name: "Satılık Daire", slug: "gayrimenkul-satilik-daire" }, features: { il: "Antalya", ilce: "Muratpaşa" }, offers_count: 1, created_at: ago(140), expires_at: ago(-60 * 24 * 12) },
    { id: 0, title: "Honda PCX 125", category: { name: "Motosiklet", slug: "vasita-motosiklet" }, features: { il: "Bursa", ilce: "Nilüfer" }, offers_count: 2, created_at: ago(300), expires_at: ago(-60 * 24 * 6) },
    { id: 0, title: "Ford Transit Custom", category: { name: "Ticari Araç", slug: "vasita-ticari" }, features: { il: "Konya", ilce: "Selçuklu" }, offers_count: 4, created_at: ago(900), outcome: { kind: "pre_agreement" } },
]

/** W64 Tüm Talepler. props: { demo?, perPage = 20, showAds = true, adCity? } — canlıda GET /demands?category=&per_page= */
export function AllDemandsWidget({ demo = false, perPage = 20, showAds = true, adCity }) {
    const { isAgent } = useAuth()
    const [tabs, setTabs] = useState([])
    const [selected, setSelected] = useState("")
    const [list, setList] = useState(demo ? DEMO_ALL : null)
    const [refreshing, setRefreshing] = useState(false)
    useEffect(() => { getCategories().then(c => setTabs((c || []).filter(x => x.is_active !== false))).catch(() => setTabs([])) }, [])
    useEffect(() => {
        if (demo) return
        let alive = true
        setRefreshing(true)
        api.get("/demands", { params: { per_page: perPage, ...(selected ? { category: selected } : {}) } })
            .then(r => alive && setList(r.data?.data || []))
            .catch(() => alive && setList([]))
            .finally(() => alive && setRefreshing(false))
        return () => { alive = false }
    }, [demo, selected, perPage])
    const shown = demo ? DEMO_ALL.filter(d => !selected || d.category.slug.startsWith(selected)) : (list || [])
    const pick = slug => { if (slug !== selected) setSelected(slug) }
    return (
        <section aria-label="Tüm talepler">
            {/* Kategori sekmeleri — HomePage ile aynı (aktif: siyah yazı + alt çizgi). */}
            <div className="mb-3 flex items-end gap-6 border-b border-gray-200">
                <div role="tablist" aria-label="Talep kategorileri" className="flex items-end gap-6 overflow-x-auto hide-scrollbar min-w-0">
                    {[{ id: "all", slug: "", name: "Tümü" }, ...tabs].map(cat => {
                        const active = selected === cat.slug
                        return (
                            <button key={cat.id} type="button" role="tab" aria-selected={active} onClick={() => pick(cat.slug)}
                                    className={`-mb-px flex-shrink-0 flex items-center gap-2 pb-3 pt-1 text-emph whitespace-nowrap border-b-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-header/30 rounded-t ${
                                        active ? "border-purple-700 font-semibold text-gray-900" : "border-transparent font-medium text-gray-500 hover:text-gray-900 hover:border-gray-300"}`}>
                                {cat.slug && <CategoryIcon slug={cat.slug} icon={cat.icon} size={15} className={active ? "text-gray-900" : "text-gray-400"} />}
                                {cat.name}
                            </button>
                        )
                    })}
                </div>
                <Link to="/market" className="ml-auto flex-shrink-0 flex items-center gap-1 pb-3 pt-1 text-body font-semibold !text-gray-600 hover:!text-gray-900 whitespace-nowrap transition-colors group/all">
                    Tüm Talepler <ArrowRight size={14} className="transition-transform group-hover/all:translate-x-0.5" aria-hidden="true" />
                </Link>
            </div>

            <ul aria-busy={list === null || refreshing} className={`flex flex-col relative transition-opacity duration-200 ${refreshing && list ? "opacity-50 pointer-events-none" : ""}`}>
                {list === null ? (
                    [...Array(5)].map((_, i) => (
                        <li key={i} className="bg-white border border-gray-200 rounded-md mb-2 flex items-center gap-3 p-2.5 animate-pulse" aria-hidden="true">
                            <div className="w-9 h-9 rounded-md bg-gray-100 flex-shrink-0" />
                            <div className="flex-1 space-y-2"><div className="h-3 w-1/2 bg-gray-100 rounded" /><div className="h-2.5 w-1/4 bg-gray-100 rounded" /></div>
                            <div className="w-16 h-7 rounded-md bg-gray-100 flex-shrink-0" />
                        </li>
                    ))
                ) : shown.length === 0 ? (
                    selected ? (
                        <li className="border border-gray-200 rounded-md p-10 text-center">
                            <p className="text-body font-semibold text-gray-600">Bu kategoride talep bulunamadı</p>
                            <p className="text-meta text-gray-500 mt-1">Farklı bir kategori deneyin</p>
                            <Link to="/market" className="inline-flex items-center gap-1 mt-4 text-body font-semibold !text-gray-700 hover:!text-gray-900">Tüm Talepler <ArrowRight size={14} aria-hidden="true" /></Link>
                        </li>
                    ) : (
                        <li className="bg-white rounded-lg shadow-sm px-5 py-8 sm:px-8">
                            <p className="text-title font-semibold text-gray-900 text-center">{isAgent ? "Henüz açık talep yok" : "Ne arıyorsunuz?"}</p>
                            <p className="text-body text-gray-600 mt-1.5 max-w-md mx-auto leading-relaxed text-center">
                                {isAgent ? "Alıcılar talep oluşturdukça burada görünecek. Portföyünüzü şimdiden ekleyin; eşleşen talepler size bildirilsin."
                                    : "Seçin ve ne istediğinizi yazın; onaylı galeri, emlak ofisi ve satıcılar size teklif göndersin. Ücretsiz, bütçeniz gizli kalır."}
                            </p>
                            {!isAgent && (
                                <ul className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    {QUICK_START.map(q => (
                                        <li key={q.slug}>
                                            <Link to={`/demands/create/${q.slug}`} className="group h-full flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:border-gray-400 hover:bg-gray-50 transition-colors">
                                                <span className="w-9 h-9 rounded-md bg-gray-100 text-gray-700 group-hover:bg-brand group-hover:text-ink flex items-center justify-center shrink-0 transition-colors">
                                                    <CategoryIcon slug={q.slug} icon={q.icon} size={16} />
                                                </span>
                                                <span className="min-w-0">
                                                    <span className="block text-body font-semibold text-gray-900 truncate">{q.label}</span>
                                                    <span className="block text-label text-gray-500 truncate">{q.hint}</span>
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    )
                ) : shown.map((d, i) => (
                    <Fragment key={d.id || `${d.title}-${i}`}>
                        <DemandRow demand={d} />
                        {showAds && !demo && isAdAfter(i, shown.length) && (
                            <li className="list-none mb-2"><AdSlot placement="list_inline" variant="banner" il={adCity} category={selected || undefined} /></li>
                        )}
                    </Fragment>
                ))}
            </ul>
        </section>
    )
}
