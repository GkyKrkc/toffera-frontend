import { useState } from "react"
import { ArrowLeft, Eye } from "lucide-react"

// 2026-11-27, Gökay: teklif detayı (OfferDetailPage) ve vitrin ilan detayı (VitrinPage) aynı parçaları
// kullanır — "aynısı olmalı, sadece kartlar farklı". Kart: ikon koyu kutuda başlık; Gallery: 4:3 büyük
// fotoğraf + 5'li küçük resim şeridi; SpecRow: özellik satırı.

export function SpecRow({ label, value }) {
    if (value === null || value === undefined || value === "") return null
    return (
        <div className="flex items-start justify-between gap-3 py-2 border-b border-gray-100 last:border-0">
            <dt className="text-meta text-gray-500">{label}</dt>
            <dd className="text-body font-medium text-gray-900 text-right">{value}</dd>
        </div>
    )
}

// 2026-11-27: başlık talep sayfasındaki kartlarla (WidgetShell) aynı — ikon koyu kutuda.
export function Card({ title, icon: Icon, right, children, className = "" }) {
    return (
        <section className={`bg-white rounded-lg shadow-sm ${className}`}>
            {title && (
                <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
                    <h2 className="text-emph font-semibold text-gray-900 flex items-center gap-2 min-w-0">
                        {Icon && <span className="w-7 h-7 rounded-md bg-header text-white flex items-center justify-center shrink-0"><Icon size={14} strokeWidth={2.25} aria-hidden="true" /></span>}
                        <span className="truncate">{title}</span>
                    </h2>
                    {right}
                </div>
            )}
            <div className={title ? "px-4 pb-4" : "p-4"}>{children}</div>
        </section>
    )
}

export function getImgSrc(img) {
    if (!img) return ""
    if (typeof img === "string") return img
    return img.url || img.full_url || img.path || img.image_url || ""
}

export function Gallery({ images, onZoom }) {
    const [active, setActive] = useState(0)
    const list = (images || []).filter(img => getImgSrc(img))
    if (!list.length) return (
        <div className="flex flex-col items-center justify-center aspect-[4/3] bg-gray-50 border border-dashed border-gray-200 rounded-lg">
            <Eye size={22} className="text-gray-300 mb-2" />
            <p className="text-meta font-medium text-gray-500">Fotoğraf eklenmemiş</p>
        </div>
    )
    const go = d => setActive(i => (i + d + list.length) % list.length)
    return (
        <div className="select-none">
            <div className="relative bg-gray-900 rounded-lg overflow-hidden group aspect-[4/3]">
                <button type="button" onClick={() => onZoom(getImgSrc(list[active]))} className="block w-full h-full cursor-zoom-in" aria-label="Fotoğrafı büyüt">
                    <img src={getImgSrc(list[active])} alt={`Fotoğraf ${active + 1}`} className="w-full h-full object-cover" />
                </button>
                {list.length > 1 && <>
                    <button type="button" onClick={() => go(-1)} aria-label="Önceki fotoğraf"
                            className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 hover:bg-black/75 text-white rounded-full flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <ArrowLeft size={16} />
                    </button>
                    <button type="button" onClick={() => go(1)} aria-label="Sonraki fotoğraf"
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 bg-black/50 hover:bg-black/75 text-white rounded-full flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <ArrowLeft size={16} className="rotate-180" />
                    </button>
                </>}
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/55 text-white text-label font-medium tabular-nums">{active + 1}/{list.length}</span>
                {list[active]?.sample && <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/60 text-white text-label font-semibold">Temsili görsel · satıcı fotoğraf eklemedi</span>}
            </div>
            {list.length > 1 && (
                <div className="grid grid-cols-5 gap-1.5 mt-2">
                    {list.slice(0, 10).map((img, i) => (
                        <button key={i} type="button" onClick={() => setActive(i)} aria-label={`Fotoğraf ${i + 1}`}
                                className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all ${i === active ? "border-purple-600" : "border-transparent opacity-70 hover:opacity-100"}`}>
                            <img src={getImgSrc(img)} alt="" loading="lazy" className="w-full h-full object-cover" />
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}
