import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { CheckCircle, MapPin, Store } from "lucide-react"
import api from "@/lib/axios"
import MapPinField from "./MapPinField"

// ─────────────────────────────────────────────────────────────
// ListingLocationField — portföy ilan formlarında "haritada konum" bölümü.
// Kategorinin admin panelde seçilen konum yöntemine göre (2026-10-01, bkz.
// backend Category::effectiveLocationMode, available-categories.location_mode):
//   free  → serbest seçim: satıcı bu ilan için haritaya pin koyar (MapPinField)
//   store → sabit lokasyon: ilan satıcının mağaza konumunda görünür; burada
//           mağaza konumunun işaretli olup olmadığı gösterilir
//   none  → hiçbir şey gösterilmez
// ─────────────────────────────────────────────────────────────

function StoreLocationNotice() {
    const [state, setState] = useState({ loading: true, address: null })
    useEffect(() => {
        let cancelled = false
        api.get("/user/addresses")
            .then(res => {
                const list = Array.isArray(res.data) ? res.data : res.data?.data || []
                const address = list.find(a => a.is_default) || list[0] || null
                if (!cancelled) setState({ loading: false, address })
            })
            .catch(() => { if (!cancelled) setState({ loading: false, address: null }) })
        return () => { cancelled = true }
    }, [])

    if (state.loading) return <div className="h-16 rounded-lg bg-gray-50 animate-pulse" aria-hidden="true" />

    const a = state.address
    const hasPin = a && a.lat != null && a.lng != null
    const place = a ? [a.district, a.city].filter(Boolean).join(", ") : ""

    return hasPin ? (
        <div className="flex items-start gap-3 bg-green-50 border border-green-200 rounded-lg p-3.5">
            <CheckCircle size={18} className="text-green-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-[13px]">
                <p className="font-semibold text-gray-900">Bu ilan haritada mağaza konumunuzda görünecek</p>
                <p className="text-gray-600 mt-0.5">
                    {place && <>Mağaza konumunuz: {place}. </>}
                    <Link to="/account?tab=addresses" className="text-purple-700 font-medium underline">Konumu değiştir</Link>
                </p>
            </div>
        </div>
    ) : (
        <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg p-3.5">
            <Store size={18} className="text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-[13px]">
                <p className="font-semibold text-gray-900">Mağaza konumunuz haritada işaretli değil</p>
                <p className="text-gray-700 mt-0.5">
                    Bu kategorideki ilanlar haritada mağazanızın konumunda gösterilir. İlanlarınızın haritada
                    görünmesi için adresinize konum ekleyin; bir kez eklemeniz yeterli.
                </p>
                <Link to="/account?tab=addresses"
                      className="inline-flex items-center gap-1.5 mt-2 min-h-[36px] px-3 rounded-md bg-gray-900 hover:bg-black !text-white text-[12px] font-semibold">
                    <MapPin size={13} aria-hidden="true" /> Mağaza konumunu ekle
                </Link>
            </div>
        </div>
    )
}

export default function ListingLocationField({ mode, value, onChange, province }) {
    if (mode === "free") return <MapPinField value={value} onChange={onChange} province={province} />
    if (mode === "store") {
        return (
            <div>
                <p className="text-[11.5px] font-medium text-gray-700 mb-1.5 flex items-center gap-1.5">
                    <MapPin size={13} className="text-gray-400" aria-hidden="true" /> Haritadaki konum
                </p>
                <StoreLocationNotice />
            </div>
        )
    }
    return null
}
