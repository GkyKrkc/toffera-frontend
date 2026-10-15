import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import { MapContainer, Marker, Popup, ZoomControl, useMap, useMapEvents } from "react-leaflet"
import MarkerClusterGroup from "@changey/react-leaflet-markercluster"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import "leaflet.markercluster/dist/MarkerCluster.css"
import "@/components/map/propertyMap.css"
import { ArrowLeft, MapPin, Building2, Loader2, Store } from "lucide-react"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import Footer from "@/components/layout/Footer"
import api from "@/lib/axios"
import { locative } from "@/lib/trSuffix"
import { TURKEY_PROVINCE_CENTERS } from "@/data/turkeyProvinceCenters"
import { normalizeProvinceName } from "@/lib/provinceNames"
import ProvinceLayer from "@/components/map/ProvinceLayer"
import useProvinceGeoJson from "@/components/map/useProvinceGeoJson"
import { clusterIcon } from "@/components/map/markerIcons"
import { ZOOM } from "@/components/map/mapConfig"
import Basemap from "@/components/map/Basemap"

// ─────────────────────────────────────────────────────────────
// DealersMapPage.jsx — "Galeri/Emlakçı Bul"
// Gökay'ın 2026-08-19 talebi: müşteriler haritadan galerici/emlakçı
// arayabilsin.
// 2026-09-30 yeniden düzenleme: eski iki ekranlı yapı (turkey-map-react SVG
// → tıklayınca ayrı Leaflet haritası) tek bir Leaflet haritasına indirildi;
// emlak ilan haritasıyla (PropertyMapPage) AYNI bileşenler:
//   - Düşük zoom: il sınırları işletme sayısına göre boyalı (ProvinceLayer).
//     Eski SVG harita hover'dan çıkınca rengi sıfırladığı için yoğunluk hiç
//     görünmüyordu.
//   - İle tıklayınca (haritadan ya da sağdaki listeden) o ile yaklaşılır ve
//     TAM KONUM (lat/lng) girmiş işletmeler kümelenmiş pin olarak gelir.
// ─────────────────────────────────────────────────────────────

const dealerIcon = L.divIcon({
    className: "",
    html: `<svg width="28" height="38" viewBox="0 0 30 40" aria-hidden="true"><path d="M15 0C6.7 0 0 6.6 0 14.8 0 26 15 40 15 40s15-14 15-25.2C30 6.6 23.3 0 15 0z" fill="#1e2a5a"/><circle cx="15" cy="14.5" r="5.5" fill="#fff"/></svg>`,
    iconSize: [28, 38],
    iconAnchor: [14, 38],
    popupAnchor: [0, -34],
})

const clusterIconFor = cluster => clusterIcon(cluster.getChildCount())

// Harita kontrolü: seçili il değişince o ile uç; zoom'u yukarı taşı.
function MapController({ city, onZoom }) {
    const map = useMap()
    useMapEvents({ zoomend: () => onZoom(map.getZoom()) })
    useEffect(() => {
        if (!city) { map.flyTo([39.0, 35.2], 6, { duration: 0.6 }); return }
        const c = TURKEY_PROVINCE_CENTERS[city]
        if (c) map.flyTo(c, 10, { duration: 0.8 })
    }, [city, map])
    return null
}

export default function DealersMapPage() {
    usePageTitle("Galeri / Emlakçı Bul")
    const { data: geojson } = useProvinceGeoJson()
    const [summary, setSummary] = useState([])
    const [summaryLoading, setSummaryLoading] = useState(true)
    const [selectedCity, setSelectedCity] = useState(null)
    const [pins, setPins] = useState([])
    const [pinsLoading, setPinsLoading] = useState(false)
    const [zoom, setZoom] = useState(6)
    const requestRef = useRef(0)

    useEffect(() => {
        api.get("/public/dealers-map/summary")
            .then(res => setSummary(res.data.data || []))
            .catch(() => setSummary([]))
            .finally(() => setSummaryLoading(false))
    }, [])

    // İl adı → işletme sayısı (kanonik il adlarıyla; bkz. provinceNames.js).
    const counts = useMemo(() => {
        const map = {}
        summary.forEach(row => { map[normalizeProvinceName(row.label)] = (map[normalizeProvinceName(row.label)] || 0) + row.total })
        return map
    }, [summary])
    const totalCount = useMemo(() => summary.reduce((sum, r) => sum + r.total, 0), [summary])
    const cityList = useMemo(() => Object.entries(counts).sort((a, b) => b[1] - a[1]), [counts])

    const openCity = useCallback((name) => {
        const city = normalizeProvinceName(name)
        setSelectedCity(city)
        setPinsLoading(true)
        setPins([])
        const req = ++requestRef.current
        api.get("/public/dealers-map/pins", { params: { city } })
            .then(res => { if (req === requestRef.current) setPins(res.data.data || []) })
            .catch(() => { if (req === requestRef.current) setPins([]) })
            .finally(() => { if (req === requestRef.current) setPinsLoading(false) })
    }, [])

    const provinceMode = zoom <= ZOOM.PROVINCE_MAX

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            <main className={`flex-1 max-w-[1200px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-8`}>
                <div className="bg-white rounded-lg shadow-sm p-5 mb-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-[20px] font-semibold text-gray-900 flex items-center gap-2">
                            <Store size={20} className="text-gray-400" aria-hidden="true" /> Galeri / Emlakçı Bul
                        </h1>
                        <p className="text-[13px] text-gray-500 mt-1">
                            Onaylı galeri ve emlak ofislerini haritada bulun. Bir ile tıklayarak işletmelerin konumlarını görün.
                        </p>
                    </div>
                    <div className="bg-gray-100 rounded-md px-3 py-2 min-w-[110px]">
                        <p className="text-[11px] text-gray-500">Kayıtlı işletme</p>
                        <p className="text-[16px] font-semibold text-gray-900 tabular-nums">{summaryLoading ? "…" : totalCount.toLocaleString("tr-TR")}</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-9 relative bg-white rounded-lg shadow-sm overflow-hidden h-[560px]">
                        <MapContainer center={[39.0, 35.2]} zoom={6} minZoom={ZOOM.MIN} maxZoom={ZOOM.MAX} zoomControl={false} scrollWheelZoom className="h-full w-full">
                            <Basemap />
                            <ZoomControl position="bottomright" zoomInTitle="Yakınlaş" zoomOutTitle="Uzaklaş" />
                            <MapController city={selectedCity} onZoom={setZoom} />
                            <ProvinceLayer geojson={geojson} counts={counts} visible={provinceMode} onSelect={openCity} unit="işletme" />
                            {!provinceMode && pins.length > 0 && (
                                <MarkerClusterGroup iconCreateFunction={clusterIconFor} showCoverageOnHover={false} maxClusterRadius={60}>
                                    {pins.map(p => (
                                        <Marker key={p.id} position={[Number(p.lat), Number(p.lng)]} icon={dealerIcon} title={p.company_name || p.name}>
                                            <Popup>
                                                <div className="text-[12px] min-w-[180px]">
                                                    <p className="text-[13px] font-semibold text-gray-900 flex items-center gap-1.5 mb-1">
                                                        <Building2 size={13} className="text-gray-400" /> {p.company_name || p.name}
                                                    </p>
                                                    {p.group_name && <p className="text-gray-600">{p.group_name}</p>}
                                                    <p className="text-gray-500">{[p.neighborhood, p.district].filter(Boolean).join(", ")}</p>
                                                </div>
                                            </Popup>
                                        </Marker>
                                    ))}
                                </MarkerClusterGroup>
                            )}
                        </MapContainer>

                        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[500]">
                            {pinsLoading && (
                                <span className="inline-flex items-center gap-1.5 bg-white rounded-full shadow px-3 py-1.5 text-[12px] text-gray-700">
                                    <Loader2 size={13} className="animate-spin" aria-hidden="true" /> İşletmeler yükleniyor…
                                </span>
                            )}
                            {!pinsLoading && selectedCity && !provinceMode && pins.length === 0 && (
                                <span className="inline-flex items-center gap-1.5 bg-white rounded-full shadow px-3 py-1.5 text-[12px] text-gray-700">
                                    <MapPin size={13} aria-hidden="true" /> {locative(selectedCity)} haritada konumunu işaretlemiş işletme yok
                                </span>
                            )}
                        </div>
                    </div>

                    <aside className="lg:col-span-3 bg-white rounded-lg shadow-sm overflow-hidden flex flex-col lg:h-[560px]" aria-label="İllere göre işletmeler">
                        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between gap-2">
                            <h2 className="text-[13px] font-semibold text-gray-900">İllere göre</h2>
                            {selectedCity && (
                                <button type="button" onClick={() => { setSelectedCity(null); setPins([]) }}
                                        className="inline-flex items-center gap-1 min-h-[32px] text-[12px] font-medium text-gray-600 hover:text-gray-900">
                                    <ArrowLeft size={13} aria-hidden="true" /> Tüm Türkiye
                                </button>
                            )}
                        </div>
                        {summaryLoading ? (
                            <div className="p-4 space-y-2">{[...Array(6)].map((_, i) => <div key={i} className="h-8 bg-gray-100 rounded animate-pulse" />)}</div>
                        ) : cityList.length === 0 ? (
                            <p className="p-4 text-[13px] text-gray-500">Henüz kayıtlı işletme yok.</p>
                        ) : (
                            <ul className="flex-1 overflow-y-auto py-1">
                                {cityList.map(([city, count]) => (
                                    <li key={city}>
                                        <button type="button" onClick={() => openCity(city)} aria-current={selectedCity === city ? "true" : undefined}
                                                className={`w-full flex items-center justify-between gap-2 min-h-[40px] px-4 text-left text-[13px] transition-colors ${selectedCity === city ? "bg-purple-50 text-purple-800 font-semibold" : "text-gray-700 hover:bg-gray-50"}`}>
                                            <span className="flex items-center gap-2"><MapPin size={13} className="text-gray-400" aria-hidden="true" />{city}</span>
                                            <span className="text-[12px] tabular-nums text-gray-500">{count}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </aside>
                </div>
            </main>

            <Footer />
        </div>
    )
}
