import { useEffect, useMemo, useRef } from "react"
import { MapContainer, Marker, useMap, useMapEvents } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { MapPin, X } from "lucide-react"
import { TURKEY_PROVINCE_CENTERS, TURKEY_CENTER } from "@/data/turkeyProvinceCenters"
import Basemap from "./Basemap"

// ─────────────────────────────────────────────────────────────
// MapPinField — ilan formlarında "Haritadaki konum" alanı (2026-09-30).
// Emlak haritasında (bkz. PropertyMapPage.jsx) ilanın tam yerinde görünmesi
// için. İsteğe bağlı: pin yoksa ilan haritada satıcının adres konumunda
// ("yaklaşık konum") gösterilir.
//   value    : { lat, lng } | null
//   onChange : ({ lat, lng } | null) => void
//   province : seçili il adı — pin yokken harita o ile odaklanır
// ─────────────────────────────────────────────────────────────

const pinIcon = L.divIcon({
    className: "",
    html: `<svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true"><path d="M15 0C6.7 0 0 6.6 0 14.8 0 26 15 40 15 40s15-14 15-25.2C30 6.6 23.3 0 15 0z" fill="#7e22ce"/><circle cx="15" cy="14.5" r="5.5" fill="#fff"/></svg>`,
    iconSize: [30, 40],
    iconAnchor: [15, 40],
})

function ClickToPlace({ onPlace }) {
    useMapEvents({ click: e => onPlace(e.latlng) })
    return null
}

// İl değişince (pin yokken) haritayı o ile taşır.
function Recenter({ center, zoom }) {
    const map = useMap()
    const first = useRef(true)
    useEffect(() => {
        if (first.current) { first.current = false; return }
        map.setView(center, zoom)
    }, [center[0], center[1], zoom]) // eslint-disable-line react-hooks/exhaustive-deps
    return null
}

const round = v => Math.round(v * 1e6) / 1e6

export default function MapPinField({ value, onChange, province }) {
    const hasPin = value && Number.isFinite(Number(value.lat)) && Number.isFinite(Number(value.lng))
    const position = hasPin ? [Number(value.lat), Number(value.lng)] : null
    const center = useMemo(
        () => position || TURKEY_PROVINCE_CENTERS[province] || TURKEY_CENTER,
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [hasPin ? `${value.lat},${value.lng}` : province],
    )
    const zoom = hasPin ? 15 : province ? 11 : 6

    const place = latlng => onChange({ lat: round(latlng.lat), lng: round(latlng.lng) })

    return (
        <div>
            <div className="flex items-center justify-between gap-3 mb-1.5">
                <label className="text-[11.5px] font-medium text-gray-700 flex items-center gap-1.5">
                    <MapPin size={13} className="text-gray-400" aria-hidden="true" /> Haritadaki konum
                    <span className="text-gray-400 font-normal">(isteğe bağlı)</span>
                </label>
                {hasPin && (
                    <button type="button" onClick={() => onChange(null)}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2 text-[12px] text-gray-600 hover:text-red-600 rounded-md transition-colors">
                        <X size={13} aria-hidden="true" /> Pini kaldır
                    </button>
                )}
            </div>
            <div className="relative h-64 rounded-lg overflow-hidden border border-gray-200">
                <MapContainer center={center} zoom={zoom} scrollWheelZoom={false} className="w-full h-full">
                    <Basemap />
                    <ClickToPlace onPlace={place} />
                    <Recenter center={center} zoom={zoom} />
                    {position && (
                        <Marker position={position} icon={pinIcon} draggable keyboard
                                eventHandlers={{ dragend: e => place(e.target.getLatLng()) }} />
                    )}
                </MapContainer>
            </div>
            <p className="text-[12px] text-gray-500 mt-1.5">
                {hasPin
                    ? "Pini sürükleyerek konumu düzeltebilirsiniz."
                    : "Haritaya tıklayarak ilanın yerini işaretleyin. İşaretlemezseniz ilan haritada yaklaşık konumla (adresinize göre) görünür."}
            </p>
        </div>
    )
}
