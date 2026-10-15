import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Link } from "react-router-dom"
import { ImageOff, MapPin } from "lucide-react"
import maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import useSupercluster from "use-supercluster"
import "./propertyMap.css"
import { BORDER, BOUNDARY_ATTRIBUTION, PRICE_COLORS, SATELLITE, SUPERCLUSTER_OPTIONS, TURKEY_BOUNDS, VECTOR_BASEMAP, ZOOM, isProvinceMode } from "./mapConfig"
import { formatClusterCount, formatFullPrice, formatShortPrice } from "./mapFormat"
import { featureBbox } from "./geoData"

// ─────────────────────────────────────────────────────────────
// PropertyMap — emlak ilan haritası (sunum bileşeni; veri çekmez).
// Doğrudan MapLibre GL + OpenFreeMap vektör altlık, pixelRatio ≥ 2
// (yenisahibi referansıyla aynı yapı — Retina'da keskin).
//
// Katmanlar (alttan üste; hepsi yer adlarının ALTINDA, adlar okunur kalır):
//   satellite        Esri uydu görüntüsü (satellite=true iken)
//   province-*       il dolgusu (ortalama fiyata göre) + il sınırı (koyu)
//   district-*       seçili ilin ilçeleri: dolgu + sınır (mavi)
//   nb-*             seçili ilçenin mahalleleri: sınır (mor) + mahalle adları
// Üstte HTML marker'lar: supercluster kümeleri (lacivert) ve fiyat etiketleri.
//
// Seçim akışı: ile tıkla → onSelectProvince(il) → sayfa ilçeleri yükler,
// harita ile yaklaşır; ilçeye tıkla → onSelectDistrict(ilçe) → mahalleler.
// ─────────────────────────────────────────────────────────────

const PIXEL_RATIO = () => Math.max(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2)
const TURKEY_VIEW = { center: [35.2, 39.0], zoom: 5.6 }
// Türkiye'nin tamamı — sabit zoom yerine kutuya sığdırılır (sağ panel açıkken
// harita daraldığında batı/doğu uçları kadrajdan taşmasın).
const TURKEY_BBOX = [[25.6, 35.8], [44.8, 42.1]]
const fitTurkey = (map, duration = 0) => map.fitBounds(TURKEY_BBOX, { padding: 24, duration })
const EMPTY_FC = { type: "FeatureCollection", features: [] }

function webglSupported() {
    try {
        const c = document.createElement("canvas")
        return !!(c.getContext("webgl2") || c.getContext("webgl"))
    } catch {
        return false
    }
}

function firstSymbolLayerId(map) {
    return map.getStyle()?.layers?.find(l => l.type === "symbol")?.id
}

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))
}

function clusterHtml(count) {
    const tier = count >= 1000 ? "lg" : count >= 100 ? "md" : "sm"
    const size = tier === "lg" ? 56 : tier === "md" ? 46 : 38
    return `<span class="pm-cluster pm-cluster--${tier}" style="width:${size}px;height:${size}px">${formatClusterCount(count)}</span>`
}

function priceHtml(price, active, hovered) {
    const label = formatShortPrice(price)
    const cls = ["pm-price-ml", !label && "pm-price--empty", (active || hovered) && "pm-price--active"].filter(Boolean).join(" ")
    return `<span class="${cls}">${label ?? "İlan"}</span>`
}

// Ortalama fiyata göre renk: aralığın en ucuzu yeşil, en pahalısı kırmızı.
// İlanı olmayan bölge boyanmaz (şeffaf).
function priceFillColor(min, max, palette = PRICE_COLORS) {
    const lo = Number.isFinite(min) ? min : 0
    const hi = Number.isFinite(max) && max > lo ? max : lo + 1
    const stops = palette.flatMap((c, i) => [lo + ((hi - lo) * i) / (palette.length - 1), c])
    return ["interpolate", ["linear"], ["coalesce", ["feature-state", "avg"], lo], ...stops]
}

function statsRange(stats) {
    const avgs = Object.values(stats || {}).map(s => s.avg).filter(v => Number.isFinite(v) && v > 0)
    return avgs.length ? [Math.min(...avgs), Math.max(...avgs)] : [0, 1]
}

function tooltipHtml(name, s, mode = "listings") {
    const lines = [`<strong>${escapeHtml(name)}</strong>`]
    if (mode === "demands") {
        lines.push(s?.count ? `${s.count.toLocaleString("tr-TR")} aktif talep` : "Aktif talep yok")
        return lines.join("<br>")
    }
    if (s?.count) {
        lines.push(`${s.count.toLocaleString("tr-TR")} ilan`)
        if (s.avg) lines.push(`Ort. ${escapeHtml(formatShortPrice(s.avg) || "")}`)
    } else {
        lines.push("Henüz ilan yok")
    }
    return lines.join("<br>")
}

const STORE_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/></svg>`

function storeHtml(p, active) {
    const name = escapeHtml((p.name || "Mağaza").slice(0, 28))
    return `<span class="pm-store${active ? " pm-store--active" : ""}"><span class="pm-store-icon">${STORE_SVG}</span>${name}<span class="pm-store-count">${p.count}</span></span>`
}

// Kümeler ilan SAYISINI toplasın (mağaza pini tek noktada birden çok ilan taşır).
const CLUSTER_OPTIONS = {
    ...SUPERCLUSTER_OPTIONS,
    map: props => ({ n: props.store ? props.count : 1 }),
    reduce: (acc, props) => { acc.n += props.n },
}

function StorePopupCard({ store, getHref }) {
    return (
        <div className="font-sans w-[260px]">
            <div className="px-3 py-2.5 bg-[#1e2a5a] text-white">
                <p className="text-[13px] font-semibold truncate pr-6">{store.name || "Mağaza"}</p>
                <p className="text-[11px] text-white/75">{store.count} ilan · mağaza konumu</p>
            </div>
            <ul className="max-h-[240px] overflow-y-auto divide-y divide-gray-100">
                {store.items.map(l => {
                    const href = getHref?.(l)
                    const body = (
                        <>
                            <span className="text-[12px] text-gray-900 line-clamp-1">{l.title}</span>
                            <span className="text-[12px] font-semibold text-green-700 tabular-nums shrink-0">{formatShortPrice(l.price) || "—"}</span>
                        </>
                    )
                    return (
                        <li key={l.id}>
                            {href
                                ? <Link to={href} className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-gray-50">{body}</Link>
                                : <div className="flex items-center justify-between gap-3 px-3 py-2">{body}</div>}
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}

function bubbleHtml(b, active) {
    const size = Math.round(Math.min(64, 30 + Math.log2(Math.max(b.count, 1)) * 6))
    const name = b.showName ? `<span class="pm-bubble-name">${escapeHtml(b.name)}</span>` : ""
    return `<span class="pm-bubble-wrap"><span class="pm-bubble${active ? " pm-bubble--active" : ""}" style="--s:${size}px">${b.count.toLocaleString("tr-TR")}</span>${name}</span>`
}

function ListingPopupCard({ listing, href }) {
    const location = [listing.ilce, listing.il].filter(Boolean).join(", ")
    return (
        <div className="font-sans w-[240px]">
            <div className="aspect-[16/10] bg-gray-100 flex items-center justify-center overflow-hidden">
                {listing.cover_url
                    ? <img src={listing.cover_url} alt="" loading="lazy" className="w-full h-full object-cover" />
                    : <ImageOff size={22} className="text-gray-400" aria-hidden="true" />}
            </div>
            <div className="p-3">
                <p className="text-[15px] font-semibold text-green-700 tabular-nums">{formatFullPrice(listing.price)}</p>
                <p className="text-[13px] font-medium text-gray-900 leading-snug mt-0.5 line-clamp-2">{listing.title}</p>
                {location && (
                    <p className="text-[12px] text-gray-500 mt-1 flex items-center gap-1">
                        <MapPin size={12} aria-hidden="true" /> {location}
                    </p>
                )}
                {listing.approx && <p className="text-[11px] text-gray-400 mt-1">Yaklaşık konum (satıcının adresi)</p>}
                {href && (
                    <Link to={href} className="mt-2.5 flex items-center justify-center min-h-[36px] rounded-md bg-purple-700 hover:bg-purple-800 !text-white text-[12px] font-semibold transition-colors">
                        İlanı incele
                    </Link>
                )}
            </div>
        </div>
    )
}

export default function PropertyMap({
    provinces,
    districts,
    neighborhoods,
    provinceStats = {},
    districtStats = {},
    selection = { il: null, ilce: null, mahalle: null },
    onSelectProvince,
    onSelectDistrict,
    onSelectNeighborhood,
    // "listings": kümeler + fiyat etiketleri, fiyat renkleri.
    // "demands" : bölge baloncukları (sayı) + talep yoğunluğu renkleri.
    mode = "listings",
    fillPalette = PRICE_COLORS,
    bubbles = [],
    onBubbleClick,
    satellite = false,
    showBorders = true,
    listings = [],
    activeId = null,
    onActiveChange,
    hoverId = null,
    focus = null,
    onViewportChange,
    getListingHref,
    initialCenter,
    initialZoom,
    className = "",
}) {
    const containerRef = useRef(null)
    const mapRef = useRef(null)
    const [loaded, setLoaded] = useState(false)
    const [failed, setFailed] = useState(false)
    const [viewport, setViewport] = useState(null)

    // Olay işleyicileri harita kurulurken bir kez bağlanır; güncel değerleri ref'ten okur.
    const live = useRef({})
    live.current = { onViewportChange, onSelectProvince, onSelectDistrict, onSelectNeighborhood, onBubbleClick, onActiveChange, provinceStats, districtStats, selection, provinces, mode, bubbles }

    // ── Harita kurulumu (bir kez)
    useEffect(() => {
        if (!webglSupported()) { setFailed(true); return }
        let map
        try {
            map = new maplibregl.Map({
                container: containerRef.current,
                style: VECTOR_BASEMAP.style,
                ...(initialCenter
                    ? { center: [initialCenter[1], initialCenter[0]], zoom: initialZoom ?? 12 }
                    : { bounds: TURKEY_BBOX, fitBoundsOptions: { padding: 24 } }),
                minZoom: ZOOM.MIN - 0.5,
                maxZoom: ZOOM.MAX,
                // Dolaşma sınırı geniş tutuldu: dar (dikeyde ~11°) sınır, uzun
                // ekranlarda Türkiye'nin tamamını gösterecek uzaklaşmayı engelleyip
                // haritayı zorla yakınlaştırıyordu (batı ucu kadrajdan taşıyordu).
                maxBounds: [[TURKEY_BOUNDS[0][1] - 14, TURKEY_BOUNDS[0][0] - 12], [TURKEY_BOUNDS[1][1] + 14, TURKEY_BOUNDS[1][0] + 12]],
                pixelRatio: PIXEL_RATIO(),
                attributionControl: { compact: true, customAttribution: `${BOUNDARY_ATTRIBUTION} · ${SATELLITE.attribution}` },
                dragRotate: false,
                pitchWithRotate: false,
            })
        } catch {
            setFailed(true)
            return
        }
        map.touchZoomRotate.disableRotation()
        // Kutu boyutu değişince (liste paneli aç/kapa, tam ekran, sayfa düzeni
        // geç oturunca) haritayı yeniden boyutlandır; MapLibre yalnızca pencere
        // yeniden boyutlanmasını izliyor.
        // Kullanıcı haritayı henüz elle oynatmadıysa Türkiye kadrajı korunur.
        let userMoved = false
        map.on("movestart", e => { if (e.originalEvent) userMoved = true })
        const ro = new ResizeObserver(() => {
            map.resize()
            if (!userMoved && !initialCenter && !live.current.selection.il && map.loaded()) fitTurkey(map)
        })
        ro.observe(containerRef.current)
        map.once("remove", () => ro.disconnect())
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right")
        mapRef.current = map

        const report = () => {
            const b = map.getBounds()
            const vp = { bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], zoom: map.getZoom() }
            setViewport(vp)
            live.current.onViewportChange?.(vp)
        }

        map.on("load", () => {
            const before = firstSymbolLayerId(map)
            // Uydu (kapalı başlar)
            map.addSource("satellite", { type: "raster", tiles: SATELLITE.tiles, tileSize: 256, maxzoom: 19 })
            map.addLayer({ id: "satellite", type: "raster", source: "satellite", layout: { visibility: "none" } }, before)

            // Kaynaklar (veri sonradan setData ile)
            map.addSource("provinces", { type: "geojson", data: EMPTY_FC, promoteId: "name" })
            map.addSource("districts", { type: "geojson", data: EMPTY_FC, promoteId: "name" })
            map.addSource("neighborhoods", { type: "geojson", data: EMPTY_FC, generateId: true })

            const fade = (from, to, value) => ["interpolate", ["linear"], ["zoom"], from, value, to, 0]
            const hasData = ["all", [">", ["coalesce", ["feature-state", "count"], 0], 0], ["!", ["boolean", ["feature-state", "off"], false]]]

            // İller
            map.addLayer({
                id: "province-fill", type: "fill", source: "provinces",
                paint: {
                    "fill-color": priceFillColor(0, 1),
                    "fill-opacity": fade(ZOOM.PROVINCE_MAX, ZOOM.PROVINCE_MAX + 0.8, ["case", hasData, ["case", ["boolean", ["feature-state", "hover"], false], 0.7, 0.5], 0]),
                },
            }, before)
            map.addLayer({
                id: "province-line", type: "line", source: "provinces",
                paint: {
                    "line-color": BORDER.province,
                    "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.8, 9, 1.6, 13, 2.4],
                    "line-opacity": 0.75,
                },
            }, before)
            map.addLayer({
                id: "province-selected", type: "line", source: "provinces",
                filter: ["==", ["get", "name"], ""],
                paint: { "line-color": BORDER.selected, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 2, 10, 3.2] },
            }, before)

            // İlçeler
            map.addLayer({
                id: "district-fill", type: "fill", source: "districts",
                paint: {
                    "fill-color": priceFillColor(0, 1),
                    "fill-opacity": ["interpolate", ["linear"], ["zoom"],
                        10.5, ["case", [">", ["coalesce", ["feature-state", "count"], 0], 0], ["case", ["boolean", ["feature-state", "hover"], false], 0.68, 0.48], ["case", ["boolean", ["feature-state", "hover"], false], 0.18, 0]],
                        11.8, ["case", ["boolean", ["feature-state", "hover"], false], 0.12, 0]],
                },
            }, before)
            map.addLayer({
                id: "district-line", type: "line", source: "districts",
                paint: { "line-color": BORDER.district, "line-width": ["interpolate", ["linear"], ["zoom"], 7, 0.8, 12, 1.6], "line-opacity": 0.85 },
            }, before)
            map.addLayer({
                id: "district-selected", type: "line", source: "districts",
                filter: ["==", ["get", "name"], ""],
                paint: { "line-color": "#1e3a8a", "line-width": ["interpolate", ["linear"], ["zoom"], 8, 2.2, 13, 3.2] },
            }, before)

            // Mahalleler
            map.addLayer({
                id: "nb-fill", type: "fill", source: "neighborhoods",
                paint: { "fill-color": BORDER.neighborhood, "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.14, 0] },
            }, before)
            map.addLayer({
                id: "nb-line", type: "line", source: "neighborhoods",
                paint: { "line-color": BORDER.neighborhood, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.7, 15, 1.4], "line-opacity": 0.85 },
            }, before)
            map.addLayer({
                id: "nb-selected", type: "line", source: "neighborhoods",
                filter: ["==", ["get", "short"], ""],
                paint: { "line-color": "#581c87", "line-width": 2.6 },
            }, before)
            map.addLayer({
                id: "nb-label", type: "symbol", source: "neighborhoods", minzoom: 12,
                layout: { "text-field": ["coalesce", ["get", "short"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": 11, "text-max-width": 8 },
                paint: { "text-color": "#581c87", "text-halo-color": "#ffffff", "text-halo-width": 1.4 },
            })

            // ── Hover: seviyeye göre (seçim yoksa il, il seçiliyse ilçe, ilçe seçiliyse mahalle)
            const tip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: "pm-hover", offset: 12 })
            const hovered = { source: null, id: null }
            const setHover = (source, id) => {
                if (hovered.source === source && hovered.id === id) return
                if (hovered.id !== null && hovered.id !== undefined) map.setFeatureState({ source: hovered.source, id: hovered.id }, { hover: false })
                hovered.source = source; hovered.id = id
                if (id !== null && id !== undefined) map.setFeatureState({ source, id }, { hover: true })
            }
            map.on("mousemove", e => {
                const { selection: sel, provinceStats: ps, districtStats: ds, mode: md, bubbles: bb } = live.current
                const layer = sel.ilce ? "nb-fill" : sel.il ? "district-fill" : "province-fill"
                const f = map.queryRenderedFeatures(e.point, { layers: [layer] })[0]
                if (!f) { setHover(null, null); tip.remove(); map.getCanvas().style.cursor = ""; return }
                const source = layer === "nb-fill" ? "neighborhoods" : layer === "district-fill" ? "districts" : "provinces"
                setHover(source, f.id)
                const name = f.properties.name
                const nbCount = md === "demands" && source === "neighborhoods"
                    ? bb.find(b => b.level === "mahalle" && b.name === (f.properties.short || name))?.count
                    : undefined
                const html = source === "neighborhoods"
                    ? (md === "demands" ? tooltipHtml(name || "Mahalle", { count: nbCount || 0 }, md) : `<strong>${escapeHtml(name || "Mahalle")}</strong>`)
                    : tooltipHtml(name, (source === "districts" ? ds : ps)?.[name], md)
                tip.setLngLat(e.lngLat).setHTML(html).addTo(map)
                map.getCanvas().style.cursor = source === "neighborhoods" && md !== "demands" ? "" : "pointer"
            })
            map.getCanvas().addEventListener("mouseleave", () => { setHover(null, null); tip.remove() })

            // ── Tıklama: ilçe (seçili ilde) önce, sonra il
            map.on("click", e => {
                const { selection: sel, mode: md } = live.current
                if (md === "demands" && sel.ilce) {
                    const nb = map.queryRenderedFeatures(e.point, { layers: ["nb-fill"] })[0]
                    if (nb) { tip.remove(); live.current.onSelectNeighborhood?.(nb.properties.short || nb.properties.name); return }
                }
                const d = sel.il && map.queryRenderedFeatures(e.point, { layers: ["district-fill"] })[0]
                if (d) { tip.remove(); live.current.onSelectDistrict?.(d.properties.name); return }
                const p = map.queryRenderedFeatures(e.point, { layers: ["province-fill"] })[0]
                if (p && p.properties.name !== sel.il) { tip.remove(); live.current.onSelectProvince?.(p.properties.name) }
            })

            map.resize()
            if (!initialCenter && !live.current.selection.il) fitTurkey(map)
            setLoaded(true)
            report()
        })
        map.on("moveend", report)

        return () => { map.remove(); mapRef.current = null }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const zoom = viewport?.zoom ?? TURKEY_VIEW.zoom
    const provinceMode = isProvinceMode(zoom)

    // ── Kaynak verileri
    useEffect(() => { if (loaded && provinces) mapRef.current.getSource("provinces").setData(provinces) }, [loaded, provinces])
    useEffect(() => { if (loaded) mapRef.current.getSource("districts").setData(districts || EMPTY_FC) }, [loaded, districts])
    useEffect(() => { if (loaded) mapRef.current.getSource("neighborhoods").setData(neighborhoods || EMPTY_FC) }, [loaded, neighborhoods])

    // ── İstatistikler → feature-state + renk aralığı
    useEffect(() => {
        const map = mapRef.current
        if (!loaded || !provinces) return
        provinces.features.forEach(f => {
            const s = provinceStats[f.properties.name]
            map.setFeatureState({ source: "provinces", id: f.properties.name }, { count: s?.count || 0, avg: s?.avg || 0, off: !!selection.il })
        })
        const [lo, hi] = statsRange(provinceStats)
        map.setPaintProperty("province-fill", "fill-color", priceFillColor(lo, hi, fillPalette))
    }, [loaded, provinces, provinceStats, selection.il, fillPalette])

    useEffect(() => {
        const map = mapRef.current
        if (!loaded || !districts) return
        districts.features.forEach(f => {
            const s = districtStats[f.properties.name]
            map.setFeatureState({ source: "districts", id: f.properties.name }, { count: s?.count || 0, avg: s?.avg || 0 })
        })
        const [lo, hi] = statsRange(districtStats)
        map.setPaintProperty("district-fill", "fill-color", priceFillColor(lo, hi, fillPalette))
    }, [loaded, districts, districtStats, fillPalette])

    // ── Seçim vurgusu + yaklaşma
    useEffect(() => {
        const map = mapRef.current
        if (!loaded) return
        map.setFilter("province-selected", ["==", ["get", "name"], selection.il || ""])
        map.setFilter("district-selected", ["==", ["get", "name"], selection.ilce || ""])
        map.setFilter("nb-selected", ["==", ["get", "short"], selection.mahalle || ""])
    }, [loaded, selection.il, selection.ilce, selection.mahalle])

    // Linkte başlangıç görünümü (?lat&lng&z) verildiyse ilk açılışta seçime göre
    // yakınlaşma yapılmaz — paylaşılan görünüm korunur.
    const fittedRef = useRef(initialCenter ? `${selection.il || ""}|${selection.ilce || ""}` : "|")
    useEffect(() => {
        const map = mapRef.current
        if (!loaded) return
        const key = `${selection.il || ""}|${selection.ilce || ""}`
        if (fittedRef.current === key) return
        let feature = null
        if (selection.ilce) feature = districts?.features.find(f => f.properties.name === selection.ilce)
        else if (selection.il) feature = provinces?.features.find(f => f.properties.name === selection.il)
        if ((selection.il || selection.ilce) && !feature) return // geometri henüz yüklenmedi
        fittedRef.current = key
        if (!feature) { fitTurkey(map, 700); return } // ilk açılış zaten Türkiye kutusunda (yukarıda erken dönüş)
        const [w, s, e, n] = featureBbox(feature)
        map.fitBounds([[w, s], [e, n]], { padding: 48, maxZoom: selection.ilce ? 14 : 10, duration: 800 })
    }, [loaded, selection.il, selection.ilce, provinces, districts])

    // ── Uydu / sınırlar
    useEffect(() => {
        if (!loaded) return
        mapRef.current.setLayoutProperty("satellite", "visibility", satellite ? "visible" : "none")
    }, [loaded, satellite])
    useEffect(() => {
        const map = mapRef.current
        if (!loaded) return
        const v = showBorders ? "visible" : "none"
        ;["province-fill", "province-line", "province-selected", "district-fill", "district-line", "district-selected", "nb-fill", "nb-line", "nb-selected", "nb-label"]
            .forEach(id => map.setLayoutProperty(id, "visibility", v))
    }, [loaded, showBorders])

    // ── Dışarıdan odaklanma (liste panelindeki konum butonu vb.)
    useEffect(() => {
        const map = mapRef.current
        if (!loaded || !focus) return
        map.flyTo({ center: [focus.lng, focus.lat], zoom: Math.max(map.getZoom(), focus.zoom ?? ZOOM.STREET_MIN), duration: 900 })
    }, [loaded, focus])

    // ── Kümeleme
    // Sabit lokasyon (mode=store) ilanları mağaza başına TEK noktada toplanır.
    const { points, stores } = useMemo(() => {
        const pts = []
        const storeMap = new Map()
        for (const item of listings) {
            if (item.mode === "store" && item.store_id) {
                const key = `${item.store_id}:${item.lat},${item.lng}`
                if (!storeMap.has(key)) storeMap.set(key, { key, name: item.store_name, lat: item.lat, lng: item.lng, items: [] })
                storeMap.get(key).items.push(item)
                continue
            }
            pts.push({ type: "Feature", properties: { cluster: false, listing: item }, geometry: { type: "Point", coordinates: [item.lng, item.lat] } })
        }
        for (const st of storeMap.values()) {
            st.count = st.items.length
            pts.push({ type: "Feature", properties: { cluster: false, store: true, storeKey: st.key, name: st.name, count: st.count }, geometry: { type: "Point", coordinates: [st.lng, st.lat] } })
        }
        return { points: pts, stores: storeMap }
    }, [listings])
    const [activeStore, setActiveStore] = useState(null)

    const bounds = useMemo(() => {
        if (!viewport) return undefined
        const [w, s, e, n] = viewport.bbox
        const dx = (e - w) * 0.25, dy = (n - s) * 0.25
        return [w - dx, s - dy, e + dx, n + dy]
    }, [viewport])

    const { clusters, supercluster } = useSupercluster({ points, bounds, zoom: Math.floor(zoom), options: CLUSTER_OPTIONS })

    const markersRef = useRef(new Map())
    const featuresRef = useRef(new Map())
    const superclusterRef = useRef(supercluster)
    superclusterRef.current = supercluster

    const handleMarkerClick = useCallback((key) => {
        const map = mapRef.current
        const f = featuresRef.current.get(key)
        if (!map || !f) return
        if (f.bubble) { live.current.onBubbleClick?.(f.bubble); return }
        if (f.properties.cluster) {
            const [lng, lat] = f.geometry.coordinates
            const target = Math.min(superclusterRef.current.getClusterExpansionZoom(f.id), ZOOM.MAX)
            map.easeTo({ center: [lng, lat], zoom: Math.max(target, map.getZoom() + 1), duration: 600 })
        } else if (f.properties.store) {
            live.current.onActiveChange?.(null)
            setActiveStore(f.properties.storeKey)
        } else {
            setActiveStore(null)
            live.current.onActiveChange?.(f.properties.listing.id)
        }
    }, [])

    useEffect(() => {
        const map = mapRef.current
        if (!map || !loaded) return
        const next = new Map()
        const nextFeatures = new Map()
        const upsert = (key, lngLat, html, anchor, label, z) => {
            let entry = markersRef.current.get(key)
            if (!entry) {
                const el = document.createElement("button")
                el.type = "button"
                el.className = "pm-mk"
                el.setAttribute("aria-label", label)
                el.innerHTML = html
                el.addEventListener("click", ev => { ev.stopPropagation(); handleMarkerClick(key) })
                const marker = new maplibregl.Marker({ element: el, anchor }).setLngLat(lngLat).addTo(map)
                entry = { marker, el, html }
            } else {
                entry.marker.setLngLat(lngLat)
                if (entry.html !== html) { entry.el.innerHTML = html; entry.html = html }
            }
            entry.el.style.zIndex = z
            next.set(key, entry)
        }
        if (mode === "demands") {
            for (const b of bubbles) {
                const key = `b:${b.level}:${b.name}`
                const active = b.level === "mahalle" && b.name === selection.mahalle
                upsert(key, [b.lng, b.lat], bubbleHtml(b, active), b.showName ? "top" : "center",
                    `${b.name}: ${b.count} aktif talep`, active ? "10" : "3")
                // Baloncuğun ortası bölge noktasında olsun (isimli baloncukta "top" + kaydırma).
                if (b.showName) next.get(key).marker.setOffset([0, -Math.round(Math.min(64, 30 + Math.log2(Math.max(b.count, 1)) * 6) / 2)])
                nextFeatures.set(key, { bubble: b })
            }
        }
        for (const f of mode === "demands" || provinceMode ? [] : clusters) {
            const [lng, lat] = f.geometry.coordinates
            const isCluster = !!f.properties.cluster
            const isStore = !isCluster && !!f.properties.store
            const listing = f.properties.listing
            const key = isCluster ? `c${f.id}` : isStore ? `s${f.properties.storeKey}` : `l${listing.id}`
            const active = isStore ? f.properties.storeKey === activeStore : !isCluster && listing.id === activeId
            const hovered = !isCluster && !isStore && listing.id === hoverId
            const html = isCluster ? clusterHtml(f.properties.n ?? f.properties.point_count)
                : isStore ? storeHtml(f.properties, active)
                : priceHtml(listing.price, active, hovered)
            let entry = markersRef.current.get(key)
            if (!entry) {
                const el = document.createElement("button")
                el.type = "button"
                el.className = "pm-mk"
                el.setAttribute("aria-label", isCluster
                    ? `${f.properties.n ?? f.properties.point_count} ilan — yaklaşmak için tıklayın`
                    : isStore ? `${f.properties.name || "Mağaza"}: ${f.properties.count} ilan`
                    : `${listing.title} — ${formatFullPrice(listing.price)}`)
                el.innerHTML = html
                el.addEventListener("click", ev => { ev.stopPropagation(); handleMarkerClick(key) })
                const marker = new maplibregl.Marker({ element: el, anchor: isCluster ? "center" : "bottom" }).setLngLat([lng, lat]).addTo(map)
                entry = { marker, el, html }
            } else {
                entry.marker.setLngLat([lng, lat])
                if (entry.html !== html) { entry.el.innerHTML = html; entry.html = html }
            }
            entry.el.style.zIndex = active || hovered ? "10" : isCluster ? "2" : "1"
            next.set(key, entry)
            nextFeatures.set(key, f)
        }
        for (const [key, entry] of markersRef.current) if (!next.has(key)) entry.marker.remove()
        markersRef.current = next
        featuresRef.current = nextFeatures
    }, [clusters, provinceMode, activeId, activeStore, hoverId, loaded, handleMarkerClick, mode, bubbles, selection.mahalle])

    useEffect(() => () => { markersRef.current.forEach(e => e.marker.remove()) }, [])

    // ── Popup (React içeriği portal ile — router Link'i çalışsın)
    const activeListing = useMemo(() => listings.find(l => l.id === activeId) || null, [listings, activeId])
    const popupNode = useMemo(() => document.createElement("div"), [])

    const activeStoreData = activeStore ? stores.get(activeStore) : null
    const storePopupNode = useMemo(() => document.createElement("div"), [])
    useEffect(() => {
        const map = mapRef.current
        if (!map || !activeStoreData) return
        const popup = new maplibregl.Popup({ className: "pm-popup", offset: 34, maxWidth: "280px", focusAfterOpen: false })
            .setLngLat([activeStoreData.lng, activeStoreData.lat])
            .setDOMContent(storePopupNode)
            .addTo(map)
        const onClose = () => setActiveStore(null)
        popup.on("close", onClose)
        return () => { popup.off("close", onClose); popup.remove() }
    }, [activeStoreData, storePopupNode])

    useEffect(() => {
        const map = mapRef.current
        if (!map || !activeListing) return
        const popup = new maplibregl.Popup({ className: "pm-popup", offset: 34, maxWidth: "260px", focusAfterOpen: false })
            .setLngLat([activeListing.lng, activeListing.lat])
            .setDOMContent(popupNode)
            .addTo(map)
        const onClose = () => live.current.onActiveChange?.(null)
        popup.on("close", onClose)
        return () => { popup.off("close", onClose); popup.remove() }
    }, [activeListing, popupNode])

    if (failed) {
        return (
            <div className={`w-full h-full flex items-center justify-center bg-gray-100 text-center p-6 ${className}`}>
                <p className="text-[13px] text-gray-600 max-w-sm">
                    Harita bu tarayıcıda gösterilemiyor (WebGL desteği gerekiyor). Güncel bir tarayıcıyla tekrar deneyin.
                </p>
            </div>
        )
    }

    return (
        <>
            <div ref={containerRef} className={`w-full h-full ${className}`} />
            {activeListing && createPortal(<ListingPopupCard listing={activeListing} href={getListingHref?.(activeListing)} />, popupNode)}
            {activeStoreData && createPortal(<StorePopupCard store={activeStoreData} getHref={getListingHref} />, storePopupNode)}
        </>
    )
}
