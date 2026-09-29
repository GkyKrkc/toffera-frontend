import { useState, useRef, useMemo } from "react"
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { X, MapPin, CheckCircle, Loader2 } from "lucide-react"
import api from "@/lib/axios"
import { useToast } from "@/components/ui/Toast"
import { TURKEY_PROVINCE_CENTERS, TURKEY_CENTER } from "@/data/turkeyProvinceCenters"

// ─────────────────────────────────────────────────────────────
// LocationPinPicker.jsx
// "Galeri/Emlakçı Bul" haritasında (bkz. DealersMapPage.jsx) gösterilecek
// TAM konumu (sokak/bina hassasiyetinde) belirlemek için — kullanıcı
// haritada bir noktaya tıklar ya da pin'i sürükler, "Konumu Kaydet"
// PATCH /user/addresses/{id}/location'a gider (bkz. backend
// UserAddressController::updateLocation). İsteğe bağlı bir adım, hesap
// türü/adres zorunluluğuna DAHİL DEĞİL — sadece işletmenin haritada
// görünmesini sağlayan ekstra bir vitrin özelliği.
//
// Leaflet'in varsayılan marker ikon dosyaları Vite ile doğrudan
// çözülemiyor (bilinen bir sorun) — bu yüzden ikon elle, CDN üzerinden
// tanımlanıyor (bkz. aşağıdaki markerIcon).
// ─────────────────────────────────────────────────────────────

const markerIcon = new L.Icon({
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
})

// Haritaya tıklanınca pin'i o noktaya taşır.
function ClickToPlace({ onPlace }) {
    useMapEvents({
        click(e) {
            onPlace([e.latlng.lat, e.latlng.lng])
        },
    })
    return null
}

export default function LocationPinPicker({ address, onClose, onSaved }) {
    const toast = useToast()

    const initialCenter = useMemo(() => {
        if (address.lat && address.lng) return [Number(address.lat), Number(address.lng)]
        return TURKEY_PROVINCE_CENTERS[address.city] || TURKEY_CENTER
    }, [address])

    const [position, setPosition] = useState(
        address.lat && address.lng ? [Number(address.lat), Number(address.lng)] : null
    )
    const [saving, setSaving] = useState(false)
    const markerRef = useRef(null)

    const eventHandlers = useMemo(() => ({
        dragend() {
            const marker = markerRef.current
            if (!marker) return
            const { lat, lng } = marker.getLatLng()
            setPosition([lat, lng])
        },
    }), [])

    const handleSave = async () => {
        if (!position) {
            toast({ message: "Önce haritada bir konum işaretleyin.", type: "error" })
            return
        }
        setSaving(true)
        try {
            const res = await api.patch(`/user/addresses/${address.id}/location`, {
                lat: position[0],
                lng: position[1],
            })
            toast({ message: "Konum kaydedildi." })
            onSaved(res.data.data)
        } catch (err) {
            toast({ message: err.response?.data?.message || "Konum kaydedilemedi.", type: "error" })
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-sm shadow-xl w-full max-w-2xl overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
                    <div>
                        <h3 className="font-bold text-gray-800 text-sm flex items-center gap-2">
                            <MapPin size={15} className="text-purple-600" /> Tam Konumu İşaretle
                        </h3>
                        <p className="text-[11px] text-gray-400 font-medium mt-0.5">
                            Haritaya tıklayın ya da pin'i sürükleyin — "Galeri/Emlakçı Bul" haritasında bu konumda görüneceksiniz.
                        </p>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100">
                        <X size={16} />
                    </button>
                </div>

                <div className="h-[420px] w-full relative">
                    <MapContainer center={initialCenter} zoom={position ? 15 : 12} className="h-full w-full">
                        <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        <ClickToPlace onPlace={setPosition} />
                        {position && (
                            <Marker
                                position={position}
                                icon={markerIcon}
                                draggable
                                eventHandlers={eventHandlers}
                                ref={markerRef}
                            />
                        )}
                    </MapContainer>
                </div>

                <div className="flex gap-2.5 px-5 py-4 border-t border-gray-200">
                    <button onClick={onClose} type="button"
                            className="flex-1 py-2.5 bg-white hover:bg-gray-100 border border-gray-200 text-gray-700 rounded font-bold text-xs transition-all">
                        İptal
                    </button>
                    <button onClick={handleSave} disabled={saving || !position} type="button"
                            className="flex-1 py-2.5 bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 disabled:opacity-60 text-white rounded font-bold text-xs flex items-center justify-center gap-2 transition-all">
                        {saving ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
                        {saving ? "Kaydediliyor..." : "Konumu Kaydet"}
                    </button>
                </div>
            </div>
        </div>
    )
}
