import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { AlertCircle, MapPin } from "lucide-react"
import api from "@/lib/axios"

// 2026-11-27, Gökay: ilan konumu zorunlu. "Mağaza konumu" kullanan kategorilerde (vasıta) ilanın
// il/ilçesi satıcının varsayılan adresinden alınır (sunucu: PortfolioController::resolveListingLocation).
// Adres yoksa ilan yayınlanamaz — burada önceden uyarılır ve adres ekleme sayfasına bağlantı verilir.
export default function StoreLocationNote() {
    const [addr, setAddr] = useState(undefined) // undefined = yükleniyor, null = yok
    useEffect(() => {
        api.get("/user/addresses")
            .then(r => { const list = r.data?.data || r.data || []; setAddr(list.find(a => a.is_default) || list[0] || null) })
            .catch(() => setAddr(null))
    }, [])
    if (addr === undefined) return null
    if (!addr?.city) return (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-start gap-2.5" role="alert">
            <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-body text-red-800">
                İlanınızın konumu kayıtlı adresinizden (mağaza adresi) alınır ve <b>zorunludur</b>. Yayınlamadan önce{" "}
                <Link to="/account?tab=addresses" target="_blank" className="font-semibold underline">adresinizi (il ve ilçe) ekleyin</Link>.
            </p>
        </div>
    )
    return (
        <p className="text-meta text-gray-600 flex items-center gap-1.5">
            <MapPin size={13} className="text-purple-700 shrink-0" aria-hidden="true" />
            İlan konumu: <b className="text-gray-900">{[addr.district, addr.city].filter(Boolean).join(", ")}</b>
            <span className="text-gray-500">(kayıtlı adresiniz ·</span>
            <Link to="/account?tab=addresses" target="_blank" className="text-gray-500 underline hover:text-gray-900">değiştir</Link><span className="text-gray-500">)</span>
        </p>
    )
}
