// ─────────────────────────────────────────────────────────────
// MapPage.jsx — /harita
// 2026-10-01, Gökay: tek harita sayfası, iki mod.
//   Talepler (varsayılan): il / ilçe / mahalle bazında aktif talep sayısı
//     baloncukları. Talep verenin nokta konumu HİÇ gösterilmez (talepte
//     zaten nokta konum yok). Mahallede 1 talep olsa bile gösterilir
//     (Gökay'ın kararı). Satıcı "nerede talep var?" sorusunu görür.
//   İlanlar: satıcı portföy ilanları — kümeler, fiyat etiketleri,
//     bölgeler ortalama fiyata göre boyalı (bkz. PropertyMap.jsx).
// Ortak: Türkiye › İl › İlçe › Mahalle; ile tıkla → ilçeler, ilçeye tıkla →
// mahalleler. Kategori seçimi, Uydu, tam ekran, Sınırlar, sağda liste.
// URL: ?mod=talep|ilan &kategori=<kök slug> &il= &ilce= &mahalle=
//      ?lat=&lng=&z= (başlangıç görünümü), ?demo=1 (ilan modunda örnek veri).
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { AlertCircle, ArrowLeft, Info, List, Loader2, Map as MapIcon, Maximize2, Minimize2, SlidersHorizontal } from "lucide-react"
import Header from "@/components/layout/Header"
import { usePageTitle } from "@/hooks/usePageTitle"
import api from "@/lib/axios"
import { getCategories } from "@/lib/apiCache"
import PropertyMap from "@/components/map/PropertyMap"
import usePropertyMapData from "@/components/map/usePropertyMapData"
import useDemandMapData from "@/components/map/useDemandMapData"
import useProvinceGeoJson from "@/components/map/useProvinceGeoJson"
import { labelPoint, loadDistricts, loadNeighborhoods } from "@/components/map/geoData"
import { DEMAND_COLORS, PRICE_COLORS, ZOOM } from "@/components/map/mapConfig"
import {
    Breadcrumb, chip, DemandLegend, DemandRow, FilterPanel, ListingRow, PriceLegend, StatsPill, Switch,
} from "@/components/map/MapOverlays"

const PAGE_SIZE = 40
const SORTS = [
    { key: "new", label: "En yeni" },
    { key: "price_asc", label: "Fiyat (artan)" },
    { key: "price_desc", label: "Fiyat (azalan)" },
]
// Kök kategori slug'ı → portföy türü (ilan modunda desteklenenler).
const LISTING_TYPES = { emlak: "gayrimenkul", gayrimenkul: "gayrimenkul", vasita: "vasita" }

const norm = s => String(s || "").toLocaleLowerCase("tr-TR").replace(/\s+(mahallesi|mah\.?)$/u, "").trim()

// Bölge özellikleri için baloncuk noktaları (bir kez hesaplanır).
const labelCache = new WeakMap()
const pointOf = f => {
    if (!labelCache.has(f)) labelCache.set(f, labelPoint(f))
    return labelCache.get(f)
}

export default function MapPage() {
    const [searchParams, setSearchParams] = useSearchParams()
    const mode = searchParams.get("mod") === "ilan" ? "listings" : "demands"
    const demo = mode === "listings" && searchParams.get("demo") === "1"
    const kategori = searchParams.get("kategori") || (mode === "listings" ? "emlak" : "")
    const il = searchParams.get("il") || null
    const ilce = il ? searchParams.get("ilce") || null : null
    const mahalle = ilce ? searchParams.get("mahalle") || null : null
    usePageTitle(mode === "demands" ? "Talep Haritası" : "İlan Haritası")

    const [initialView] = useState(() => {
        const lat = parseFloat(searchParams.get("lat"))
        const lng = parseFloat(searchParams.get("lng"))
        const z = parseInt(searchParams.get("z"), 10)
        const ok = Number.isFinite(lat) && Number.isFinite(lng) && lat > 34 && lat < 44 && lng > 24 && lng < 46
        return ok ? { center: [lat, lng], zoom: Number.isFinite(z) ? Math.min(Math.max(z, ZOOM.MIN), ZOOM.MAX) : 12 } : null
    })

    const updateParams = useCallback((changes) => {
        setSearchParams(p => {
            const q = new URLSearchParams(p)
            ;["lat", "lng", "z"].forEach(k => q.delete(k))
            Object.entries(changes).forEach(([k, v]) => (v ? q.set(k, v) : q.delete(k)))
            return q
        }, { replace: true })
    }, [setSearchParams])
    const setSelection = useCallback(sel => updateParams({ il: sel.il, ilce: sel.il ? sel.ilce : null, mahalle: sel.il && sel.ilce ? sel.mahalle : null }), [updateParams])

    // Kök kategoriler (sekme)
    const [roots, setRoots] = useState([])
    useEffect(() => { getCategories().then(t => setRoots((t || []).filter(c => c.is_active !== false))).catch(() => {}) }, [])
    const categoryTabs = mode === "demands"
        ? [{ slug: "", name: "Tümü" }, ...roots.map(r => ({ slug: r.slug, name: r.name }))]
        : roots.filter(r => LISTING_TYPES[r.slug]).map(r => ({ slug: r.slug, name: r.name }))

    const [viewport, setViewport] = useState(null)
    const [filters, setFilters] = useState({ islem: "", min_price: "", max_price: "" })
    const [filterOpen, setFilterOpen] = useState(false)
    const [satellite, setSatellite] = useState(false)
    const [showBorders, setShowBorders] = useState(true)
    const [listOpen, setListOpen] = useState(true)
    const [mobileList, setMobileList] = useState(false)
    const [sort, setSort] = useState("new")
    const [limit, setLimit] = useState(PAGE_SIZE)
    const [activeId, setActiveId] = useState(null)
    const [hoverId, setHoverId] = useState(null)
    const [focus, setFocus] = useState(null)
    const [fullscreen, setFullscreen] = useState(false)
    const wrapRef = useRef(null)

    const { data: provinces, error: geoError } = useProvinceGeoJson()

    // Sınırlar: ilçe (il seçilince), mahalle (ilçe seçilince)
    const [districts, setDistricts] = useState(null)
    const [neighborhoods, setNeighborhoods] = useState(null)
    const [nbState, setNbState] = useState("idle")
    useEffect(() => {
        setDistricts(null)
        if (!il || !provinces) return
        const iso = provinces.features.find(f => f.properties.name === il)?.properties.iso
        if (!iso) return
        let cancelled = false
        loadDistricts(iso).then(d => { if (!cancelled) setDistricts(d) }).catch(() => {})
        return () => { cancelled = true }
    }, [il, provinces])
    useEffect(() => {
        setNeighborhoods(null)
        if (!il || !ilce) { setNbState("idle"); return }
        let cancelled = false
        setNbState("loading")
        loadNeighborhoods(il, ilce)
            .then(d => { if (!cancelled) { setNeighborhoods(d); setNbState(d.features?.length ? "ok" : "empty") } })
            .catch(() => { if (!cancelled) setNbState("error") })
        return () => { cancelled = true }
    }, [il, ilce])

    // ── Veri
    const listingData = usePropertyMapData({
        enabled: mode === "listings",
        type: LISTING_TYPES[kategori] || "gayrimenkul",
        source: demo ? "mock" : "api",
        viewport, filters, selectedIl: il, provinces, districts,
    })
    const demandData = useDemandMapData({ enabled: mode === "demands", kategori, il, ilce })

    // Talep modunda harita renkleri sayıya göre (feature-state "avg" = sayı).
    const withCountAsValue = stats => Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, { ...v, avg: v.count }]))
    const provinceStats = mode === "demands" ? withCountAsValue(demandData.provinceStats) : listingData.provinceStats
    const districtStats = mode === "demands" ? withCountAsValue(demandData.districtStats) : listingData.districtStats

    // ── Talep baloncukları (bölge noktası + sayı)
    const { nbMatched, nbUnmatched } = useMemo(() => {
        if (mode !== "demands" || !ilce || !neighborhoods) return { nbMatched: [], nbUnmatched: 0 }
        const byName = new Map(neighborhoods.features.map(f => [norm(f.properties.short || f.properties.name), f]))
        const matched = [], unmatched = []
        Object.entries(demandData.nbStats).forEach(([name, s]) => {
            const f = byName.get(norm(name))
            if (f) matched.push({ f, name: f.properties.short || f.properties.name, count: s.count })
            else unmatched.push(s.count)
        })
        return { nbMatched: matched, nbUnmatched: unmatched.reduce((a, b) => a + b, 0) }
    }, [mode, ilce, neighborhoods, demandData.nbStats])

    const bubbles = useMemo(() => {
        if (mode !== "demands") return []
        const make = (f, name, count, level, showName) => {
            const p = pointOf(f)
            return p ? { ...p, name, count, level, showName } : null
        }
        let list = []
        if (ilce) list = nbMatched.map(m => make(m.f, m.name, m.count, "mahalle", true))
        else if (il && districts) list = districts.features.filter(f => demandData.districtStats[f.properties.name]?.count)
            .map(f => make(f, f.properties.name, demandData.districtStats[f.properties.name].count, "ilce", true))
        else if (!il && provinces) list = provinces.features.filter(f => demandData.provinceStats[f.properties.name]?.count)
            .map(f => make(f, f.properties.name, demandData.provinceStats[f.properties.name].count, "il", false))
        return list.filter(Boolean)
    }, [mode, il, ilce, provinces, districts, nbMatched, demandData.provinceStats, demandData.districtStats])

    const onBubbleClick = useCallback(b => {
        if (b.level === "il") setSelection({ il: b.name })
        else if (b.level === "ilce") setSelection({ il, ilce: b.name })
        else setSelection({ il, ilce, mahalle: mahalle === b.name ? null : b.name })
    }, [setSelection, il, ilce, mahalle])

    // ── Talep listesi (sağ panel)
    const [demands, setDemands] = useState({ items: [], total: 0, page: 1, lastPage: 1, loading: false })
    const loadDemands = useCallback((page = 1) => {
        setDemands(d => ({ ...d, loading: true }))
        api.get("/demands", { params: { per_page: 20, page, il: il || undefined, ilce: ilce || undefined, mahalle: mahalle || undefined, category: kategori || undefined } })
            .then(r => {
                const items = r.data.data || []
                setDemands(d => ({
                    items: page === 1 ? items : [...d.items, ...items],
                    total: r.data.total ?? r.data.meta?.total ?? items.length,
                    page,
                    lastPage: r.data.last_page ?? r.data.meta?.last_page ?? 1,
                    loading: false,
                }))
            })
            .catch(() => setDemands(d => ({ ...d, loading: false })))
    }, [il, ilce, mahalle, kategori])
    useEffect(() => { if (mode === "demands") loadDemands(1) }, [mode, loadDemands])

    // ── İlan modu: görünen ilanlar, sıralama, fiyat göstergesi
    const visible = useMemo(() => {
        if (mode !== "listings" || !viewport) return []
        const [w, s, e, n] = viewport.bbox
        return listingData.listings.filter(l => l.lng >= w && l.lng <= e && l.lat >= s && l.lat <= n)
    }, [mode, listingData.listings, viewport])
    const sorted = useMemo(() => {
        const arr = [...visible]
        if (sort === "price_asc") arr.sort((a, b) => (a.price || Infinity) - (b.price || Infinity))
        if (sort === "price_desc") arr.sort((a, b) => (b.price || 0) - (a.price || 0))
        return arr
    }, [visible, sort])
    useEffect(() => { setLimit(PAGE_SIZE) }, [sorted])
    const priceStats = useMemo(() => {
        const prices = visible.map(l => l.price).filter(p => p > 0)
        if (!prices.length) return { min: null, avg: null, max: null }
        return { min: Math.min(...prices), avg: prices.reduce((a, b) => a + b, 0) / prices.length, max: Math.max(...prices) }
    }, [visible])

    const getListingHref = useCallback(l => (demo ? null : `/vitrin?ilan=${l.id}`), [demo])
    const locate = useCallback(l => { setFocus({ lng: l.lng, lat: l.lat, zoom: ZOOM.STREET_MIN, t: Date.now() }); setActiveId(l.id); setMobileList(false) }, [])

    // Sayaçlar
    const total = mode === "demands" ? demandData.total : listingData.total
    const areaCount = mode === "demands"
        ? (mahalle ? demandData.nbStats[mahalle]?.count || 0 : ilce ? demandData.districtStats[ilce]?.count || 0 : il ? demandData.provinceStats[il]?.count || 0 : demandData.total)
        : (ilce ? listingData.districtStats[ilce]?.count || 0 : il ? listingData.provinceStats[il]?.count || 0 : listingData.total)
    const statItems = mode === "demands"
        ? [{ label: "Bu bölgede", value: areaCount, strong: true }, { label: "Toplam aktif talep", value: total }]
        : [{ label: "Görünen", value: visible.length, strong: true }, { label: "Alanda", value: areaCount, strong: true }, { label: "Toplam", value: total }]

    // Tam ekran
    useEffect(() => {
        const onChange = () => setFullscreen(document.fullscreenElement === wrapRef.current)
        document.addEventListener("fullscreenchange", onChange)
        return () => document.removeEventListener("fullscreenchange", onChange)
    }, [])
    const toggleFullscreen = () => (document.fullscreenElement ? document.exitFullscreen?.() : wrapRef.current?.requestFullscreen?.())

    const switchMode = next => updateParams({ mod: next === "listings" ? "ilan" : null, kategori: null, demo: null, mahalle: null })
    const regionName = mahalle ? `${mahalle}` : ilce || il || "Türkiye"
    const loading = mode === "listings" && listingData.loading
    const error = mode === "demands" ? demandData.error : listingData.error

    // ── Sağ panel
    const listPanel = mode === "demands" ? (
        <div className="h-full flex flex-col bg-gray-50">
            <div className="px-4 py-3 bg-white border-b border-gray-200">
                <h2 className="text-[16px] font-semibold text-gray-900 truncate">{regionName} talepleri</h2>
                <p className="text-[12px] text-gray-500">{demands.total.toLocaleString("tr-TR")} aktif talep</p>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
                {ilce && nbUnmatched > 0 && (
                    <p className="text-[12px] text-gray-500 bg-white border border-gray-200 rounded-lg px-3 py-2 mb-2.5">
                        {nbUnmatched} talep, haritada sınırı bulunmayan mahallelerde; listede görünüyor.
                    </p>
                )}
                {ilce && demandData.nbUnspecified > 0 && !mahalle && (
                    <p className="text-[12px] text-gray-500 bg-white border border-gray-200 rounded-lg px-3 py-2 mb-2.5">
                        {demandData.nbUnspecified} talep mahalle belirtmemiş (ilçenin tamamı).
                    </p>
                )}
                {demands.items.length === 0 && !demands.loading ? (
                    <div className="text-center py-12 px-4">
                        <MapIcon size={22} className="text-gray-300 mx-auto mb-2" aria-hidden="true" />
                        <p className="text-[13px] font-medium text-gray-700">Bu bölgede aktif talep yok</p>
                        <p className="text-[12px] text-gray-500 mt-0.5">Başka bir il ya da ilçe seçin.</p>
                    </div>
                ) : (
                    <>
                        <ul className="space-y-2.5">{demands.items.map(d => <DemandRow key={d.id} d={d} />)}</ul>
                        {demands.page < demands.lastPage && (
                            <button type="button" onClick={() => loadDemands(demands.page + 1)} disabled={demands.loading}
                                    className="w-full mt-3 min-h-[40px] rounded-lg border border-gray-300 bg-white text-[13px] font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60">
                                {demands.loading ? "Yükleniyor…" : "Daha fazla göster"}
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    ) : (
        <div className="h-full flex flex-col bg-gray-50">
            <div className="px-4 py-3 bg-white border-b border-gray-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-[16px] font-semibold text-gray-900 truncate">{regionName}</h2>
                    <p className="text-[12px] text-gray-500">{visible.length.toLocaleString("tr-TR")} ilan görünüyor</p>
                </div>
                <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sıralama"
                        className="min-h-[36px] px-2.5 rounded-lg border border-gray-300 text-[13px] bg-white">
                    {SORTS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
                {sorted.length === 0 ? (
                    <div className="text-center py-12 px-4">
                        <MapIcon size={22} className="text-gray-300 mx-auto mb-2" aria-hidden="true" />
                        <p className="text-[13px] font-medium text-gray-700">Bu alanda ilan yok</p>
                        <p className="text-[12px] text-gray-500 mt-0.5">Haritayı kaydırın ya da uzaklaşın.</p>
                    </div>
                ) : (
                    <>
                        <ul className="space-y-2.5">
                            {sorted.slice(0, limit).map(l => <ListingRow key={l.id} l={l} onLocate={locate} onHover={setHoverId} href={getListingHref(l)} />)}
                        </ul>
                        {sorted.length > limit && (
                            <button type="button" onClick={() => setLimit(n => n + PAGE_SIZE)}
                                    className="w-full mt-3 min-h-[40px] rounded-lg border border-gray-300 bg-white text-[13px] font-medium text-gray-700 hover:bg-gray-50">
                                Daha fazla göster ({(sorted.length - limit).toLocaleString("tr-TR")})
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    )

    const segBtn = active => `h-8 px-3.5 rounded-full text-[13px] font-semibold transition-colors ${active ? "bg-gray-900 text-white" : "text-gray-700 hover:text-gray-900"}`

    return (
        <div className="h-screen flex flex-col text-gray-800 overflow-hidden">
            <Header />
            <div ref={wrapRef} className="flex-1 min-h-0 flex bg-white">
                <div className="relative flex-1 min-w-0">
                    <PropertyMap
                        mode={mode}
                        fillPalette={mode === "demands" ? DEMAND_COLORS : PRICE_COLORS}
                        bubbles={bubbles}
                        onBubbleClick={onBubbleClick}
                        provinces={provinces}
                        districts={districts}
                        neighborhoods={neighborhoods}
                        provinceStats={provinceStats}
                        districtStats={districtStats}
                        selection={{ il, ilce, mahalle }}
                        onSelectProvince={name => setSelection({ il: name })}
                        onSelectDistrict={name => setSelection({ il, ilce: name })}
                        onSelectNeighborhood={name => setSelection({ il, ilce, mahalle: mahalle === name ? null : name })}
                        satellite={satellite}
                        showBorders={showBorders}
                        listings={mode === "listings" ? listingData.listings : []}
                        activeId={activeId}
                        onActiveChange={setActiveId}
                        hoverId={hoverId}
                        focus={focus}
                        onViewportChange={setViewport}
                        getListingHref={getListingHref}
                        {...(initialView ? { initialCenter: initialView.center, initialZoom: initialView.zoom } : {})}
                    />

                    {/* Sol üst: mod, kategori, Liste / Filtrele, sayaçlar */}
                    <div className="absolute top-4 left-4 right-4 lg:right-auto z-10 flex flex-col items-start gap-2 pointer-events-none">
                        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
                            <div className={`${chip} p-1 flex items-center`} role="group" aria-label="Harita modu">
                                <button type="button" onClick={() => switchMode("demands")} aria-pressed={mode === "demands"} className={segBtn(mode === "demands")}>Talepler</button>
                                <button type="button" onClick={() => switchMode("listings")} aria-pressed={mode === "listings"} className={segBtn(mode === "listings")}>İlanlar</button>
                            </div>
                            {categoryTabs.length > 1 && (
                                <div className={`${chip} p-1 flex items-center`} role="group" aria-label="Kategori">
                                    {categoryTabs.map(c => (
                                        <button key={c.slug || "all"} type="button" onClick={() => updateParams({ kategori: c.slug || null })}
                                                aria-pressed={kategori === c.slug} className={segBtn(kategori === c.slug)}>{c.name}</button>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="relative flex items-center gap-2 pointer-events-auto">
                            <button type="button" onClick={() => { if (window.matchMedia("(min-width: 1024px)").matches) setListOpen(o => !o); else setMobileList(true) }}
                                    aria-pressed={listOpen}
                                    className={`${chip} h-10 px-4 flex items-center gap-2 text-[14px] font-semibold text-gray-900 hover:bg-white`}>
                                {listOpen ? <ArrowLeft size={16} className="hidden lg:block" /> : null}<List size={16} className={listOpen ? "lg:hidden" : ""} /> Liste
                            </button>
                            {mode === "listings" && (
                                <button type="button" onClick={() => setFilterOpen(o => !o)} aria-expanded={filterOpen}
                                        className="h-10 px-4 rounded-full shadow-md bg-gray-900 hover:bg-black text-white flex items-center gap-2 text-[14px] font-semibold">
                                    <SlidersHorizontal size={16} /> Filtrele
                                    {(filters.islem || filters.min_price || filters.max_price) && <span className="w-2 h-2 rounded-full bg-green-400" aria-label="Filtre uygulandı" />}
                                </button>
                            )}
                            {filterOpen && mode === "listings" && <FilterPanel value={filters} onClose={() => setFilterOpen(false)} onApply={f => { setFilters(f); setFilterOpen(false) }} />}
                            <StatsPill items={statItems} />
                        </div>
                    </div>

                    {/* Sağ üst: gezinme yolu, tam ekran, uydu */}
                    <div className="absolute top-4 right-4 z-10 flex flex-col items-end gap-2">
                        <div className="flex items-center gap-2">
                            <div className="hidden xl:block">
                                <Breadcrumb il={il} ilce={ilce} mahalle={mahalle}
                                            onReset={() => setSelection({})} onIl={() => setSelection({ il })} onIlce={() => setSelection({ il, ilce })} />
                            </div>
                            <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Tam ekrandan çık" : "Tam ekran"}
                                    className="w-10 h-10 rounded-lg bg-white/95 shadow-md flex items-center justify-center text-gray-800 hover:bg-white">
                                {fullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                            </button>
                        </div>
                        <button type="button" onClick={() => setSatellite(s => !s)} aria-pressed={satellite}
                                className={`h-9 px-3.5 rounded-lg shadow-md text-[13px] font-semibold transition-colors ${satellite ? "bg-gray-900 text-white" : "bg-white/95 text-gray-900 hover:bg-white"}`}>
                            {satellite ? "Harita" : "Uydu"}
                        </button>
                    </div>

                    {/* Dar ekranda gezinme yolu sol üstün altında */}
                    <div className="xl:hidden absolute top-[7.5rem] left-4 z-10 max-w-[calc(100%-2rem)] overflow-x-auto">
                        {il && <Breadcrumb il={il} ilce={ilce} mahalle={mahalle} onReset={() => setSelection({})} onIl={() => setSelection({ il })} onIlce={() => setSelection({ il, ilce })} />}
                    </div>

                    {/* Durum mesajları */}
                    <div className="pointer-events-none absolute top-[10.5rem] xl:top-[7.25rem] left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2 px-3">
                        {demo && (
                            <span className="pointer-events-auto inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-full shadow px-3 py-1.5 text-[12px]" role="status">
                                <Info size={13} aria-hidden="true" /> Örnek veri — ilanlar gerçek değil. <Link to="/harita?mod=ilan" className="underline font-medium">Gerçek ilanlar</Link>
                            </span>
                        )}
                        {(loading || nbState === "loading") && (
                            <span className="inline-flex items-center gap-1.5 bg-white rounded-full shadow px-3 py-1.5 text-[12px] text-gray-700">
                                <Loader2 size={13} className="animate-spin" aria-hidden="true" /> {nbState === "loading" ? "Mahalle sınırları yükleniyor…" : "İlanlar yükleniyor…"}
                            </span>
                        )}
                        {nbState === "error" && <span className="bg-white rounded-full shadow px-3 py-1.5 text-[12px] text-gray-700">Mahalle sınırları şu an alınamadı.</span>}
                        {nbState === "empty" && <span className="bg-white rounded-full shadow px-3 py-1.5 text-[12px] text-gray-700">Bu ilçe için mahalle sınırı verisi yok.</span>}
                        {(error || geoError) && (
                            <span className="inline-flex items-center gap-1.5 bg-white rounded-full shadow px-3 py-1.5 text-[12px] text-red-700" role="alert">
                                <AlertCircle size={13} aria-hidden="true" /> {error || "Sınır verisi yüklenemedi."}
                            </span>
                        )}
                        {mode === "listings" && listingData.truncated && <span className="bg-white rounded-full shadow px-3 py-1.5 text-[12px] text-gray-700">Bu alanda çok ilan var; en yeni 3.000 ilan gösteriliyor.</span>}
                    </div>

                    {/* Sol alt: gösterge */}
                    <div className="absolute left-4 bottom-10 z-10 hidden sm:block">
                        {mode === "demands" ? <DemandLegend colors={DEMAND_COLORS} /> : <PriceLegend {...priceStats} />}
                    </div>

                    {/* Alt orta: sınırlar */}
                    <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-10">
                        <Switch checked={showBorders} onChange={setShowBorders} label="Sınırlar" />
                    </div>

                    {mode === "listings" && !demo && listingData.total === 0 && !loading && (
                        <div className="absolute inset-x-0 bottom-24 z-10 flex justify-center px-3 pointer-events-none">
                            <div className="pointer-events-auto bg-white rounded-xl shadow-md px-4 py-3 text-center max-w-md">
                                <p className="text-[13px] font-semibold text-gray-900">Haritada henüz yayında ilan yok</p>
                                <p className="text-[12px] text-gray-500 mt-0.5">Satıcılar ilanlarına konum ekledikçe burada görünecek.</p>
                            </div>
                        </div>
                    )}

                    {mobileList && (
                        <div className="lg:hidden absolute inset-0 z-30 flex flex-col bg-white">
                            <div className="flex justify-end p-2 border-b border-gray-200">
                                <button type="button" onClick={() => setMobileList(false)} className="h-9 px-3 rounded-full bg-gray-900 text-white text-[13px] font-semibold flex items-center gap-1.5">
                                    <MapIcon size={14} /> Haritaya dön
                                </button>
                            </div>
                            <div className="flex-1 min-h-0">{listPanel}</div>
                        </div>
                    )}
                </div>

                {listOpen && <aside className="hidden lg:block w-[420px] shrink-0 border-l border-gray-200 min-h-0" aria-label={mode === "demands" ? "Talepler" : "Görünen ilanlar"}>{listPanel}</aside>}
            </div>
        </div>
    )
}
