// ─────────────────────────────────────────────────────────────
// MarketPage.jsx
// Talep Pazaryeri: tüm onaylı talepleri (demand) filtreleyip listeler.
//   - Sol: sıralama / konum / bütçe filtreleri (FilterSidebar)
//   - Sağ: grid veya liste görünümünde talep kartları + sayfalama
// Kart tıklanınca /market/:id (DemandDetailPage — henüz kurulmadı).
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback, useMemo, Fragment } from "react"
import AdSlot, { isAdAfter } from "@/components/ads/AdSlot.jsx"
import { useNavigate, useSearchParams } from "react-router-dom"
import {
    Search, X, RefreshCw, ChevronDown, MapPin, Tag, Wallet,
    ChevronRight, ChevronLeft, Filter, LayoutGrid, LayoutList, MessageSquare,
} from "lucide-react"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import { useAuth } from "@/store/AuthContext"
import { useTurkiyeLocation } from "@/hooks/useTurkiyeLocation"
import { useDebouncedValue } from "@/hooks/useDebouncedValue"
import api from "@/lib/axios"
import DynamicFilterPanel, { CollapsibleSection } from "@/components/category/DynamicFilterPanel"
import LocationSelect from "@/components/ui/LocationSelect"
import { CountdownInline } from "@/components/ui/Countdown.jsx"
import Footer from "@/components/layout/Footer"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"
import DemandRow, { deriveDemandDisplay, outcomeLabel } from "@/components/demand/DemandRow.jsx"
import { getCategories } from "@/lib/apiCache"

const SORT_OPTIONS = [
    { value: "latest", label: "En Yeni" },
    { value: "oldest", label: "En Eski" },
    { value: "most_offers", label: "En Fazla Teklif" },
    { value: "budget_desc", label: "Bütçe: Yüksek → Düşük" },
    { value: "budget_asc", label: "Bütçe: Düşük → Yüksek" },
]
const PER_PAGE = 12

// ─────────────────────────────────────────────────────────────
// 2026-09-30, Gökay: "sayfalarda gezin, tasarım uyumunu düzelt, kararlı bir
// yapıya dönüştür" — Pazaryeri Anasayfa/il sayfası diline getirildi:
//  - Kart: mavi üst şerit + renkli ikon/rozet + BÜYÜK HARF etiketler yerine
//    nötr ikon kutusu (CategoryIcon), gri kategori etiketi, 2 satır başlık,
//    konum (il/ilçe — deriveDemandDisplay) + bütçe, altta teklif sayısı ve
//    çerçeveli "İncele". Liste görünümü Anasayfa'daki DemandRow'un AYNISI.
//  - Kategori sekmeleri sabit ["Gayrimenkul","Vasıta"] değil, gerçek kök
//    kategorilerden (GET /categories) — eski sabit "gayrimenkul" slug'ı
//    canlıdaki "emlak" köküyle eşleşmediği için Emlak sekmesi boş dönüyordu.
//  - Filtre kartları, sayfalama, boş durum yeni dilde; Footer eklendi.
// ─────────────────────────────────────────────────────────────
function formatBudget(d) {
    const fmt = v => `${Number(v).toLocaleString("tr-TR")} ₺`
    if (d.min_budget && d.max_budget) return `${fmt(d.min_budget)} – ${fmt(d.max_budget)}`
    if (d.max_budget) return `En fazla ${fmt(d.max_budget)}`
    if (d.min_budget) return `En az ${fmt(d.min_budget)}`
    return null
}

// ── Talep Kartı (grid) ──────────────────────────────────────────
function DemandCard({ demand }) {
    const navigate = useNavigate()
    const { isAgent } = useAuth()
    const { title, location, category } = deriveDemandDisplay(demand)
    const budget = formatBudget(demand)
    const outcome = outcomeLabel(demand.outcome)
    return (
        <article onClick={() => navigate(`/market/${demand.id}`)}
                 className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow cursor-pointer flex flex-col group">
            <div className="p-4 flex-1">
                <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-700 bg-gray-100 rounded-md px-2 py-0.5 min-w-0">
                        <CategoryIcon slug={demand.category?.slug} icon={demand.category?.icon} size={12} fallback={Tag} className="text-gray-500 shrink-0" />
                        <span className="truncate">{category}</span>
                    </span>
                    {outcome
                        ? <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${outcome.cls}`}>{outcome.t}</span>
                        : <CountdownInline expiresAt={demand.expires_at} className="text-[11px] shrink-0" />}
                </div>
                <h3 className="text-[14px] font-semibold text-gray-900 leading-snug line-clamp-2 min-h-[2.6em] group-hover:text-purple-800 transition-colors">
                    {title}
                </h3>
                <div className="mt-2.5 space-y-1 text-[12px] text-gray-500">
                    <p className="flex items-center gap-1.5 min-w-0"><MapPin size={13} className="text-gray-400 shrink-0" /><span className="truncate">{location}</span></p>
                    {budget && <p className="flex items-center gap-1.5 tabular-nums"><Wallet size={13} className="text-gray-400 shrink-0" />{budget}</p>}
                </div>
            </div>
            <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[12px] text-gray-500 tabular-nums" title={`${demand.offers_count || 0} teklif`}>
                    <MessageSquare size={14} className="text-gray-400" /> {demand.offers_count || 0} teklif
                </span>
                <button type="button" onClick={e => { e.stopPropagation(); navigate(`/market/${demand.id}`) }}
                        className={`text-[12px] font-semibold px-3 py-1.5 rounded-md transition-colors ${
                            isAgent && !outcome ? "bg-purple-700 text-white hover:bg-purple-800" : "bg-white text-gray-700 border border-gray-300 hover:border-gray-400"
                        }`}>
                    {isAgent && !outcome ? "Teklif Ver" : "İncele"}
                </button>
            </div>
        </article>
    )
}

// ── Filtre Sol Kolon ────────────────────────────────────────────
// Konum + Bütçe + kategoriye özel alanlar TEK kartta (CollapsibleSection);
// Sıralama ayrı/üstte (anlık uygulanan tekil seçim).
function FilterSidebar({ filters, setFilter, loc, clearFilters, hasActiveFilters, onRefresh, categoryFilterSchema, dynamicFilters, setDynamicFilters }) {
    // 2026-10-13: bütçe filtresi/sıralaması sadece admin'e (backend de uygulamıyor) —
    // satıcılar alıcı bütçelerini filtreleyerek çıkaramasın.
    const { isAdmin } = useAuth()
    const sortOptions = isAdmin ? SORT_OPTIONS : SORT_OPTIONS.filter(o => !o.value.startsWith("budget_"))
    const input = "w-full min-h-[36px] px-2.5 py-2 bg-white border border-gray-300 hover:border-gray-400 rounded-md text-[12px] text-gray-900 outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/20 transition-colors placeholder:text-gray-400"
    return (
        <div className="space-y-4">
            <div className="bg-white rounded-lg shadow-sm p-4">
                <label htmlFor="market-sort" className="block text-[13px] font-semibold text-gray-900 mb-2">Sıralama</label>
                <div className="relative">
                    <select id="market-sort" value={filters.sort} onChange={e => setFilter("sort")(e.target.value)}
                            className={`${input} appearance-none pr-8 cursor-pointer`}>
                        {sortOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm p-4">
                <CollapsibleSection title="Konum">
                    <LocationSelect
                        provinces={loc.provinces} districts={loc.districts} neighborhoods={loc.neighborhoods}
                        selectedProvince={loc.selectedProvince} selectedDistrict={loc.selectedDistrict} selectedNeighborhood={loc.selectedNeighborhood}
                        setSelectedProvince={loc.setSelectedProvince} setSelectedDistrict={loc.setSelectedDistrict} setSelectedNeighborhood={loc.setSelectedNeighborhood}
                        loadingProv={loc.loadingProv} loadingDist={loc.loadingDist} loadingNeigh={loc.loadingNeigh}
                        columns={1}
                    />
                </CollapsibleSection>

                {isAdmin && <CollapsibleSection title="Bütçe (₺)">
                    <div className="flex items-center gap-1.5">
                        <input type="number" placeholder="En az" value={filters.min_budget} aria-label="En az bütçe"
                               onChange={e => setFilter("min_budget")(e.target.value)} className={input} />
                        <span className="text-gray-300 text-[12px] shrink-0">—</span>
                        <input type="number" placeholder="En fazla" value={filters.max_budget} aria-label="En fazla bütçe"
                               onChange={e => setFilter("max_budget")(e.target.value)} className={input} />
                    </div>
                </CollapsibleSection>}

                {categoryFilterSchema.length > 0 && (
                    <DynamicFilterPanel schema={categoryFilterSchema} values={dynamicFilters} onChange={setDynamicFilters} bordered={false} className="p-0" />
                )}
            </div>

            <div className="flex gap-2">
                <button onClick={onRefresh}
                        className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 text-[12px] font-semibold text-gray-700 bg-white border border-gray-300 hover:border-gray-400 rounded-lg transition-colors">
                    <RefreshCw size={14} /> Yenile
                </button>
                {hasActiveFilters && (
                    <button onClick={clearFilters}
                            className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 text-[12px] font-semibold text-gray-700 bg-white border border-gray-300 hover:border-red-300 hover:text-red-600 rounded-lg transition-colors">
                        <X size={14} /> Temizle
                    </button>
                )}
            </div>
        </div>
    )
}

// ── ANA SAYFA ─────────────────────────────────────────────────
export default function MarketPage() {
    usePageTitle("Talep Pazaryeri")
    const { isAgent } = useAuth()
    const loc = useTurkiyeLocation()
    // 2026-08-24, Gökay: "kullanılabilirlik analizi" — header'daki genel
    // arama kutusu hiçbir yere bağlı değildi (dekoratifti). Artık header
    // buraya `/market?ara=...` ile yönlendiriyor (bkz. Header.jsx) — sayfa
    // AÇILIRKEN bu URL parametresini okuyup filters.search'e aktarıyoruz.
    // Sonrasında normal filtre state'i devam ediyor (URL'e geri YAZILMIYOR
    // — bu sayfanın filtreleri zaten URL senkronizasyonlu değildi, mevcut
    // davranış korunuyor, sadece GİRİŞ noktası eklendi).
    const [searchParams] = useSearchParams()

    const [demands, setDemands] = useState([])
    const [loading, setLoading] = useState(true)
    const [page, setPage] = useState(1)
    const [lastPage, setLastPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [sidebarOpen, setSidebarOpen] = useState(false)
    const [viewMode, setViewMode] = useState("grid")

    const [filters, setFilters] = useState({
        search: searchParams.get("ara") || "", category: searchParams.get("kategori") || "", sort: "latest", min_budget: "", max_budget: "",
        durum: searchParams.get("durum") === "sonuclanan" ? "sonuclanan" : "",
    })
    const setFilter = k => v => { setFilters(f => ({ ...f, [k]: v })); setPage(1) }

    // 2026-09-30, Gökay: "header'daki search bölümü çalışmıyor" — kök sebep:
    // ?ara= parametresi SADECE sayfa ilk açılırken okunuyordu; kullanıcı zaten
    // Pazaryeri'ndeyken header'dan yeni bir arama yapınca adres değişiyor ama
    // liste güncellenmiyordu. Artık ?ara= her değiştiğinde aramaya yansıyor.
    const urlQuery = searchParams.get("ara") || ""
    useEffect(() => {
        setFilters(f => (f.search === urlQuery ? f : { ...f, search: urlQuery }))
        setPage(1)
    }, [urlQuery])

    // Arama kutusu her tuşta istek atıyordu ("audi a3" = 7 istek, rate limit
    // riski) — metin yazma bittikten 350 ms sonra sorgulanıyor.
    const debouncedSearch = useDebouncedValue(filters.search, 350)
    const queryFilters = useMemo(
        () => ({ ...filters, search: debouncedSearch }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [filters.category, filters.sort, filters.min_budget, filters.max_budget, filters.durum, debouncedSearch]
    )

    // Faz 4 (dinamik mimari yol haritası — otomatik filtre sistemi):
    // seçili kategorinin (filters.category — Vasıta/Gayrimenkul sekmesi,
    // KÖK slug) customer_fields+shared_fields şemasındaki filterable=true
    // alanları — bkz. DynamicFilterPanel.jsx. Demand'lar bu iki kategoride
    // KÖK category_id ile kaydediliyor (bkz. vehicle/index.jsx), yaprak
    // seçimi gerekmiyor — VitrinPage'deki (portföy, yaprak bazlı) alt
    // kategori seçicisinden FARKLI olarak burada doğrudan filters.category
    // kullanılabiliyor.
    // Kategori sekmeleri gerçek kök kategorilerden (bkz. dosya başı notu).
    const [rootTabs, setRootTabs] = useState([])
    useEffect(() => {
        getCategories().then(d => setRootTabs((d || []).map(c => ({ slug: c.slug, name: c.name })))).catch(() => setRootTabs([]))
    }, [])

    const [categoryFilterSchema, setCategoryFilterSchema] = useState([])
    const [dynamicFilters, setDynamicFilters] = useState({})

    useEffect(() => {
        setDynamicFilters({})
        if (!filters.category) { setCategoryFilterSchema([]); return }
        api.get(`/categories/${filters.category}/filters`, { params: { side: "customer" } })
            .then(r => setCategoryFilterSchema(r.data || []))
            .catch(() => setCategoryFilterSchema([]))
    }, [filters.category])

    // İl/ilçe/mahalle — backend'in dedike parametreleri (bkz. Demand
    // Controller::index: il/ilce/mahalle, features JSON + district sütunu
    // üzerinden eşleşiyor). Eskiden tek bir serbest metin `district`
    // string'i gönderilip `like` ile aranıyordu — 2026-08-20, Gökay'ın
    // "Tüm İlanlar" sayfası isteğiyle (il, ilçe, mahalle ayrı filtre
    // alanları) daha kesin eşleşen bu üç ayrı parametreye geçildi.
    const hasLocationFilter = !!(loc.selectedProvince || loc.selectedDistrict || loc.selectedNeighborhood)

    const fetchDemands = useCallback(async (p = page) => {
        setLoading(true)
        try {
            const params = {
                page: p,
                per_page: PER_PAGE,
                ...Object.fromEntries(Object.entries(queryFilters).filter(([, v]) => v !== "")),
                ...(loc.selectedProvince?.name ? { il: loc.selectedProvince.name } : {}),
                ...(loc.selectedDistrict?.name ? { ilce: loc.selectedDistrict.name } : {}),
                ...(loc.selectedNeighborhood?.name ? { mahalle: [loc.selectedNeighborhood.name] } : {}),
                ...(Object.keys(dynamicFilters).length > 0 ? { filters: dynamicFilters } : {}),
            }
            const res = await api.get("/demands", { params })
            setDemands(res.data.data || res.data || [])
            setLastPage(res.data.last_page || 1)
            setTotal(res.data.total || (res.data.data || res.data || []).length)
        } catch { setDemands([]) }
        finally { setLoading(false) }
    }, [queryFilters, loc.selectedProvince, loc.selectedDistrict, loc.selectedNeighborhood, dynamicFilters, page])

    useEffect(() => { setPage(1) }, [queryFilters, loc.selectedProvince, loc.selectedDistrict, loc.selectedNeighborhood, dynamicFilters])
    useEffect(() => { fetchDemands(page) }, [page, queryFilters, loc.selectedProvince, loc.selectedDistrict, loc.selectedNeighborhood, dynamicFilters])

    const clearFilters = () => {
        setFilters(f => ({ search: "", category: "", sort: "latest", min_budget: "", max_budget: "", durum: f.durum }))
        setDynamicFilters({})
        loc.reset?.()
        setPage(1)
    }

    const hasActiveFilters = !!(filters.search || filters.category || filters.min_budget || filters.max_budget || hasLocationFilter)

    return (
        <div className="min-h-screen flex flex-col">
            <Header />
            <main className={`max-w-[1200px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-10 flex-1`}>

                {/* Başlık + Kontroller */}
                <section className="bg-white rounded-lg shadow-sm p-5 mb-6">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div>
                            <h1 className="text-[20px] font-semibold text-gray-900 leading-tight">Talep Pazaryeri</h1>
                            <p className="text-[13px] text-gray-500 mt-1">
                                {filters.durum ? "Son 6 ayda sonuçlanan talepler ve nasıl kapandıkları." : isAgent ? "Müşteri taleplerini inceleyin, uygun olanlara teklif verin." : "Türkiye genelindeki aktif alım taleplerini keşfedin."}
                                {total > 0 && !loading && <span className="ml-2 font-semibold text-gray-900 tabular-nums">{total} talep</span>}
                            </p>
                        </div>
                        <div className="relative w-full lg:w-[340px]">
                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            <input type="search" placeholder="Marka, model, şehir veya talep no..." aria-label="Talep ara"
                                   value={filters.search}
                                   onChange={e => setFilter("search")(e.target.value)}
                                   className="w-full min-h-[40px] pl-9 pr-9 bg-white border border-gray-300 hover:border-gray-400 rounded-md text-[13px] text-gray-900 outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-500/20 transition-colors placeholder:text-gray-400" />
                            {filters.search && (
                                <button onClick={() => setFilter("search")("")} aria-label="Aramayı temizle"
                                        className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-md text-gray-400 hover:text-gray-700">
                                    <X size={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-gray-100">
                        <div className="flex flex-wrap items-center gap-2">
                        <div role="tablist" aria-label="Talep durumu" className="flex items-center gap-0.5 bg-gray-100 p-0.5 rounded-lg">
                            {[["", "Aktif"], ["sonuclanan", "Sonuçlanan"]].map(([v, label]) => (
                                <button key={label} role="tab" aria-selected={filters.durum === v} onClick={() => setFilter("durum")(v)}
                                        className={`min-h-[32px] px-3 rounded-md text-[12px] transition-colors ${filters.durum === v ? "bg-white text-gray-900 font-semibold shadow-sm" : "text-gray-500 font-medium hover:text-gray-800"}`}>
                                    {label}
                                </button>
                            ))}
                        </div>
                        <div role="tablist" aria-label="Kategori" className="flex items-center gap-0.5 bg-gray-100 p-0.5 rounded-lg overflow-x-auto">
                            {[{ slug: "", name: "Tümü" }, ...rootTabs].map(tab => {
                                const active = filters.category === tab.slug
                                return (
                                    <button key={tab.slug || "all"} role="tab" aria-selected={active} onClick={() => setFilter("category")(tab.slug)}
                                            className={`min-h-[32px] px-4 rounded-md text-[12px] whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${active ? "bg-white text-gray-900 font-semibold shadow-sm" : "text-gray-500 font-medium hover:text-gray-800"}`}>
                                        {tab.slug && <CategoryIcon slug={tab.slug} size={13} className={active ? "text-gray-900" : "text-gray-400"} />}
                                        {tab.name}
                                    </button>
                                )
                            })}
                        </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="hidden sm:flex items-center gap-0.5 bg-gray-100 p-0.5 rounded-lg" role="group" aria-label="Görünüm">
                                {[["grid", LayoutGrid, "Kart görünümü"], ["list", LayoutList, "Liste görünümü"]].map(([mode, Icon, label]) => (
                                    <button key={mode} onClick={() => setViewMode(mode)} aria-label={label} aria-pressed={viewMode === mode}
                                            className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors ${viewMode === mode ? "bg-white text-gray-900 shadow-sm" : "text-gray-400 hover:text-gray-700"}`}>
                                        <Icon size={15} />
                                    </button>
                                ))}
                            </div>
                            <button onClick={() => setSidebarOpen(v => !v)}
                                    className="lg:hidden min-h-[36px] flex items-center gap-1.5 px-3 bg-white border border-gray-300 rounded-md text-[12px] font-semibold text-gray-700">
                                <Filter size={14} /> Filtreler
                                {hasActiveFilters && <span className="w-1.5 h-1.5 bg-purple-700 rounded-full" />}
                            </button>
                        </div>
                    </div>
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <aside className={`lg:col-span-3 ${sidebarOpen ? "block" : "hidden lg:block"}`}>
                        <FilterSidebar
                            filters={filters} setFilter={setFilter} loc={loc}
                            clearFilters={clearFilters} hasActiveFilters={hasActiveFilters}
                            onRefresh={() => fetchDemands(page)}
                            categoryFilterSchema={categoryFilterSchema}
                            dynamicFilters={dynamicFilters} setDynamicFilters={setDynamicFilters} />
                    </aside>

                    <div className="lg:col-span-9">
                        {loading && demands.length === 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4" aria-hidden="true">
                                {[...Array(6)].map((_, i) => (
                                    <div key={i} className="bg-white rounded-lg shadow-sm p-4 space-y-3 animate-pulse">
                                        <div className="h-4 w-1/3 bg-gray-100 rounded" />
                                        <div className="h-4 w-4/5 bg-gray-100 rounded" />
                                        <div className="h-3 w-1/2 bg-gray-100 rounded" />
                                        <div className="h-8 w-full bg-gray-100 rounded mt-4" />
                                    </div>
                                ))}
                            </div>
                        ) : demands.length === 0 ? (
                            <div className="bg-white rounded-lg shadow-sm px-6 py-14 text-center">
                                <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4 text-gray-400">
                                    <Search size={20} />
                                </div>
                                <p className="text-[15px] font-semibold text-gray-900">Talep bulunamadı</p>
                                <p className="text-[13px] text-gray-500 mt-1">Aramanızı ya da filtrelerinizi değiştirerek tekrar deneyin.</p>
                                {hasActiveFilters && (
                                    <button onClick={clearFilters}
                                            className="mt-4 inline-flex items-center gap-1.5 min-h-[40px] px-4 bg-white border border-gray-300 hover:border-gray-400 rounded-lg text-[12px] font-semibold text-gray-700 transition-colors">
                                        <X size={14} /> Filtreleri Temizle
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
                                {viewMode === "grid" ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
                                        {demands.map(demand => <DemandCard key={demand.id} demand={demand} />)}
                                    </div>
                                ) : (
                                    <ul className="flex flex-col mb-6">
                                        {demands.map((demand, i) => (
                                            <Fragment key={demand.id}>
                                                <DemandRow demand={demand} />
                                                {/* 2026-10-07: sponsorlu alan — bkz. AdSlot.jsx */}
                                                {isAdAfter(i, demands.length) && <li className="list-none mb-2"><AdSlot placement="list_inline" variant="banner" category={filters.category || undefined} /></li>}
                                            </Fragment>
                                        ))}
                                    </ul>
                                )}
                                {/* Kart görünümünde sponsorlu alan ızgaranın altında (kartların arasına girince ızgara bozuluyordu). */}
                                {viewMode === "grid" && demands.length > 0 && (
                                    <AdSlot placement="list_inline" variant="banner" category={filters.category || undefined} className="mb-6" />
                                )}

                                {lastPage > 1 && (
                                    <nav aria-label="Sayfalama" className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-lg shadow-sm px-4 py-3">
                                        <p className="text-[12px] text-gray-500 tabular-nums">Sayfa {page} / {lastPage} · {total} talep</p>
                                        <div className="flex items-center gap-1">
                                            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} aria-label="Önceki sayfa"
                                                    className="w-9 h-9 flex items-center justify-center rounded-md border border-gray-300 bg-white text-gray-600 hover:border-gray-400 disabled:opacity-40 transition-colors">
                                                <ChevronLeft size={15} />
                                            </button>
                                            {Array.from({ length: Math.min(5, lastPage) }, (_, i) => {
                                                let p
                                                if (lastPage <= 5) p = i + 1
                                                else if (page <= 3) p = i + 1
                                                else if (page >= lastPage - 2) p = lastPage - 4 + i
                                                else p = page - 2 + i
                                                return (
                                                    <button key={p} onClick={() => setPage(p)} aria-current={page === p ? "page" : undefined}
                                                            className={`w-9 h-9 rounded-md text-[13px] font-semibold tabular-nums transition-colors ${page === p ? "bg-purple-700 text-white" : "border border-gray-300 bg-white text-gray-700 hover:border-gray-400"}`}>
                                                        {p}
                                                    </button>
                                                )
                                            })}
                                            <button onClick={() => setPage(p => Math.min(lastPage, p + 1))} disabled={page === lastPage} aria-label="Sonraki sayfa"
                                                    className="w-9 h-9 flex items-center justify-center rounded-md border border-gray-300 bg-white text-gray-600 hover:border-gray-400 disabled:opacity-40 transition-colors">
                                                <ChevronRight size={15} />
                                            </button>
                                        </div>
                                    </nav>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    )
}