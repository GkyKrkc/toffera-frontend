import { useState, useEffect, useMemo } from "react"
import TurkeyMap from "turkey-map-react"
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet"
import MarkerClusterGroup from "@changey/react-leaflet-markercluster"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import "leaflet.markercluster/dist/MarkerCluster.css"
import "leaflet.markercluster/dist/MarkerCluster.Default.css"
import { ArrowLeft, MapPin, Building2, Loader2, Store } from "lucide-react"
import Header from "@/components/layout/Header"
import { usePageTitle } from "@/hooks/usePageTitle"
import Footer from "@/components/layout/Footer"
import api from "@/lib/axios"
import { TURKEY_PROVINCE_CENTERS, TURKEY_CENTER } from "@/data/turkeyProvinceCenters"
import { normalizeProvinceName } from "@/lib/provinceNames"

// ─────────────────────────────────────────────────────────────
// DealersMapPage.jsx — "Galeri/Emlakçı Bul"
// Gökay'ın 2026-08-19 talebi: müşteriler haritadan galerici/emlakçı
// arayabilsin. İki seviyeli:
//   1) Türkiye haritası (turkey-map-react) — hover'da o ildeki toplam
//      işletme sayısı, tıklayınca 2. seviyeye geçer.
//   2) Seçilen ilin gerçek haritası (Leaflet) — sadece TAM KONUM (lat/lng)
//      girmiş işletmeler pin olarak görünür, birbirine yakın pin'ler
//      otomatik kümelenir (marker clustering) — il/ilçe/mahalle kırılımını
//      elle bir koordinat listesi tutmadan, zoom seviyesine göre organik
//      sağlar (bkz. sohbet notu).
// ─────────────────────────────────────────────────────────────

const pinIcon = new L.Icon({
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
})

// Genel büyük/küçük harf toleransı için (backend'den gelen etiketlerle
// karşılaştırırken). Harita kütüphanesiyle sistemin geri kalanı arasındaki
// TEK bilinen isim farkı (Hakkâri/Hakkari) artık kaynağında,
// normalizeProvinceName() ile (bkz. import, onHover/onClick) düzeltiliyor —
// bu fonksiyon SADECE ekstra harf büyüklüğü toleransı sağlıyor.
function normalize(str) {
    return (str || "")
        .toLocaleLowerCase("tr-TR")
        .replace(/i̇/g, "i")
        .trim()
}

export default function DealersMapPage() {
    usePageTitle("Galeri / Emlakçı Bul")
    const [summary, setSummary] = useState([])
    const [summaryLoading, setSummaryLoading] = useState(true)
    const [hoveredCity, setHoveredCity] = useState(null)

    const [selectedCity, setSelectedCity] = useState(null)
    const [pins, setPins] = useState([])
    const [pinsLoading, setPinsLoading] = useState(false)

    useEffect(() => {
        api.get("/public/dealers-map/summary")
            .then(res => setSummary(res.data.data || []))
            .catch(() => setSummary([]))
            .finally(() => setSummaryLoading(false))
    }, [])

    const summaryByCity = useMemo(() => {
        const map = {}
        summary.forEach(row => { map[normalize(row.label)] = row.total })
        return map
    }, [summary])

    const totalCount = useMemo(() => summary.reduce((sum, r) => sum + r.total, 0), [summary])

    const openCity = (cityName) => {
        setSelectedCity(cityName)
        setPinsLoading(true)
        setPins([])
        api.get("/public/dealers-map/pins", { params: { city: cityName } })
            .then(res => setPins(res.data.data || []))
            .catch(() => setPins([]))
            .finally(() => setPinsLoading(false))
    }

    const cityCenter = selectedCity ? (TURKEY_PROVINCE_CENTERS[selectedCity] || TURKEY_CENTER) : TURKEY_CENTER
    const hoveredCount = hoveredCity ? (summaryByCity[normalize(hoveredCity)] || 0) : null

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-8 lg:py-10">
                <div className="mb-6">
                    <h1 className="text-lg sm:text-xl font-bold text-gray-800 tracking-tight flex items-center gap-2">
                        <Store className="w-5 h-5 text-purple-600" /> Galeri / Emlakçı Bul
                    </h1>
                    <p className="text-gray-500 text-xs font-medium mt-1">
                        {summaryLoading ? "Yükleniyor..." : `Haritada işaretli ${totalCount} işletme — bir ile tıklayarak konumları görün.`}
                    </p>
                </div>

                <div className="bg-white rounded-sm shadow-sm border border-gray-200 overflow-hidden">
                    {!selectedCity ? (
                        <div className="p-4 sm:p-8">
                            <div className="h-6 mb-3 text-center">
                                {hoveredCity && (
                                    <span className="text-xs font-bold text-purple-700 bg-purple-50 border border-purple-100 px-3 py-1 rounded-full">
                                        {hoveredCity} — {hoveredCount} işletme
                                    </span>
                                )}
                            </div>
                            <TurkeyMap
                                hoverable
                                showTooltip
                                customStyle={{ idleColor: "#e5e7eb", hoverColor: "#7e22ce" }}
                                onHover={({ name }) => setHoveredCity(normalizeProvinceName(name))}
                                onClick={({ name }) => openCity(normalizeProvinceName(name))}
                            />
                        </div>
                    ) : (
                        <div>
                            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-gray-200">
                                <button onClick={() => setSelectedCity(null)}
                                        className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-800 uppercase tracking-wider">
                                    <ArrowLeft size={14} /> Türkiye Haritası
                                </button>
                                <span className="text-sm font-bold text-gray-800">
                                    {selectedCity} {!pinsLoading && `— ${pins.length} işletme`}
                                </span>
                            </div>

                            {pinsLoading ? (
                                <div className="flex items-center justify-center py-24">
                                    <Loader2 size={22} className="animate-spin text-purple-500" />
                                </div>
                            ) : pins.length === 0 ? (
                                <div className="text-center py-24">
                                    <MapPin size={24} className="text-gray-300 mx-auto mb-2" />
                                    <p className="text-sm font-bold text-gray-500">Bu ilde henüz haritada işaretli işletme yok.</p>
                                </div>
                            ) : (
                                <div className="h-[520px] w-full">
                                    <MapContainer center={cityCenter} zoom={11} className="h-full w-full">
                                        <TileLayer
                                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                        />
                                        <MarkerClusterGroup>
                                            {pins.map(p => (
                                                <Marker key={p.id} position={[Number(p.lat), Number(p.lng)]} icon={pinIcon}>
                                                    <Popup>
                                                        <div className="text-xs">
                                                            <p className="font-bold flex items-center gap-1 mb-1">
                                                                <Building2 size={12} /> {p.company_name || p.name}
                                                            </p>
                                                            {p.group_name && <p className="text-gray-500">{p.group_name}</p>}
                                                            <p className="text-gray-400">
                                                                {[p.neighborhood, p.district].filter(Boolean).join(", ")}
                                                            </p>
                                                        </div>
                                                    </Popup>
                                                </Marker>
                                            ))}
                                        </MarkerClusterGroup>
                                    </MapContainer>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </main>

            <Footer />
        </div>
    )
}
