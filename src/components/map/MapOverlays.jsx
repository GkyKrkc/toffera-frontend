// ─────────────────────────────────────────────────────────────
// MapOverlays.jsx — harita sayfasının (pages/MapPage.jsx) harita üstü
// parçaları: sayaç hapı, Türkiye › İl › İlçe gezinme yolu, filtre paneli,
// gösterge kartları, Sınırlar anahtarı, ilan ve talep satırları.
// ─────────────────────────────────────────────────────────────
import { useState } from "react"
import { Link } from "react-router-dom"
import { ChevronRight, Clock, ImageOff, MapPin, MessageSquare, X } from "lucide-react"
import { PRICE_COLORS } from "./mapConfig"
import { formatFullPrice, formatShortPrice } from "./mapFormat"
import { CountdownInline } from "@/components/ui/Countdown.jsx"

// Harita üstü kart/buton ortak görünümü.
export const chip = "bg-white/95 backdrop-blur rounded-full shadow-md"

// items: [{ label, value, strong? }]
export function StatsPill({ items }) {
    const item = (label, value, strong) => (
        <span className="px-3 whitespace-nowrap">
            <span className="text-gray-500">{label}</span>{" "}
            <strong className={`tabular-nums ${strong ? "text-gray-900" : "text-gray-700"}`}>{value.toLocaleString("tr-TR")}</strong>
        </span>
    )
    return (
        <div className={`${chip} hidden md:flex items-center h-10 px-2 text-[13px] divide-x divide-gray-200`}>
            <span className="pl-2 pr-1"><MapPin size={15} className="text-green-600" aria-hidden="true" /></span>
            {items.map(i => <span key={i.label} className="contents">{item(i.label, i.value, i.strong)}</span>)}
        </div>
    )
}

export function Breadcrumb({ il, ilce, mahalle, onReset, onIl, onIlce }) {
    const pill = active => `inline-flex items-center h-10 px-4 rounded-full shadow-md text-[13px] font-semibold transition-colors whitespace-nowrap ${active ? "bg-gray-900 text-white" : "bg-white/95 text-gray-800 hover:bg-white"}`
    const sep = <ChevronRight size={14} className="text-gray-500 shrink-0" aria-hidden="true" />
    const levels = [
        { label: "Türkiye", onClick: onReset, show: true },
        { label: il, onClick: onIl, show: !!il },
        { label: ilce, onClick: onIlce, show: !!ilce },
        { label: mahalle, onClick: null, show: !!mahalle },
    ].filter(l => l.show)
    return (
        <nav aria-label="Harita konumu" className="flex items-center gap-1.5">
            {levels.map((l, i) => {
                const last = i === levels.length - 1
                return (
                    <span key={i} className="flex items-center gap-1.5">
                        {i > 0 && sep}
                        {last || !l.onClick
                            ? <span className={pill(true)} aria-current="page">{l.label}</span>
                            : <button type="button" onClick={l.onClick} className={pill(false)}>{l.label}</button>}
                    </span>
                )
            })}
        </nav>
    )
}

export function FilterPanel({ value, onApply, onClose }) {
    const [draft, setDraft] = useState(value)
    const seg = (key, label) => (
        <button key={label} type="button" onClick={() => setDraft(d => ({ ...d, islem: key }))}
                aria-pressed={draft.islem === key}
                className={`flex-1 min-h-[36px] rounded-md text-[13px] font-medium transition-colors ${draft.islem === key ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
            {label}
        </button>
    )
    const input = "w-full min-h-[40px] px-3 rounded-md border border-gray-300 text-[13px] outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200"
    return (
        <div role="dialog" aria-label="Filtreler" className="absolute top-14 left-0 z-20 w-[300px] bg-white rounded-xl shadow-xl p-4">
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-[14px] font-semibold text-gray-900">Filtrele</h2>
                <button type="button" onClick={onClose} aria-label="Kapat" className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center"><X size={16} /></button>
            </div>
            <p className="text-[12px] font-medium text-gray-700 mb-1.5">İşlem tipi</p>
            <div className="flex bg-gray-100 rounded-lg p-1 mb-4">
                {seg("", "Tümü")}{seg("satilik", "Satılık")}{seg("kiralik", "Kiralık")}
            </div>
            <p className="text-[12px] font-medium text-gray-700 mb-1.5">Fiyat (₺)</p>
            <div className="flex items-center gap-2 mb-4">
                <input type="number" min="0" inputMode="numeric" placeholder="En az" aria-label="En az fiyat" className={input}
                       value={draft.min_price} onChange={e => setDraft(d => ({ ...d, min_price: e.target.value }))} />
                <span className="text-gray-400">–</span>
                <input type="number" min="0" inputMode="numeric" placeholder="En fazla" aria-label="En fazla fiyat" className={input}
                       value={draft.max_price} onChange={e => setDraft(d => ({ ...d, max_price: e.target.value }))} />
            </div>
            <div className="flex gap-2">
                <button type="button" onClick={() => onApply({ islem: "", min_price: "", max_price: "" })}
                        className="flex-1 min-h-[40px] rounded-lg border border-gray-300 text-[13px] font-medium text-gray-700 hover:bg-gray-50">Temizle</button>
                <button type="button" onClick={() => onApply(draft)}
                        className="flex-1 min-h-[40px] rounded-lg bg-gray-900 hover:bg-black text-white text-[13px] font-semibold">Uygula</button>
            </div>
        </div>
    )
}

export function PriceLegend({ min, avg, max }) {
    const fmt = v => (v ? formatShortPrice(v) : "—")
    return (
        <div className="bg-white/95 backdrop-blur rounded-xl shadow-md px-4 py-3 w-[250px]">
            <p className="text-[11px] font-semibold text-gray-600 tracking-wide mb-2">ORTALAMA FİYAT</p>
            <div className="h-2 rounded-full" style={{ background: `linear-gradient(to right, ${PRICE_COLORS.join(",")})` }} aria-hidden="true" />
            <div className="grid grid-cols-3 mt-2 text-[11px] text-gray-500">
                <span>En az</span><span className="text-center">Görünür ort.</span><span className="text-right">En fazla</span>
            </div>
            <div className="grid grid-cols-3 text-[12px] font-semibold text-gray-900 tabular-nums">
                <span>{fmt(min)}</span><span className="text-center">{fmt(avg)}</span><span className="text-right">{fmt(max)}</span>
            </div>
        </div>
    )
}

export function Switch({ checked, onChange, label }) {
    return (
        <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
                className={`${chip} h-11 pl-2 pr-4 flex items-center gap-2.5 text-[14px] font-medium text-gray-900`}>
            <span className={`relative block shrink-0 w-11 h-6 rounded-full transition-colors ${checked ? "bg-green-600" : "bg-gray-300"}`} aria-hidden="true">
                <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-[left] ${checked ? "left-[22px]" : "left-0.5"}`} />
            </span>
            {label}
        </button>
    )
}

export function ListingRow({ l, onLocate, onHover, href }) {
    const place = [l.il, l.ilce].filter(Boolean).join(", ")
    return (
        <li onMouseEnter={() => onHover(l.id)} onMouseLeave={() => onHover(null)}
            className="bg-white rounded-xl border border-gray-200 hover:border-gray-300 hover:shadow-sm transition p-3 flex gap-3">
            <div className="w-28 h-20 rounded-lg bg-gray-100 overflow-hidden flex items-center justify-center shrink-0">
                {l.cover_url ? <img src={l.cover_url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <ImageOff size={18} className="text-gray-400" aria-hidden="true" />}
            </div>
            <div className="min-w-0 flex-1 flex flex-col">
                {href
                    ? <Link to={href} className="text-[13px] font-semibold text-gray-900 leading-snug line-clamp-2 hover:underline">{l.title}</Link>
                    : <p className="text-[13px] font-semibold text-gray-900 leading-snug line-clamp-2">{l.title}</p>}
                {place && <p className="text-[12px] text-gray-500 mt-0.5 flex items-center gap-1"><MapPin size={12} className="text-green-600" aria-hidden="true" />{place}</p>}
                <div className="mt-auto flex items-center justify-between pt-1">
                    <span className="text-[15px] font-semibold text-green-700 tabular-nums">{formatFullPrice(l.price)}</span>
                    <button type="button" onClick={() => onLocate(l)} aria-label="Haritada göster"
                            className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500 hover:text-gray-900">
                        <MapPin size={16} />
                    </button>
                </div>
            </div>
        </li>
    )
}


// Talep yoğunluğu göstergesi — konumların gösterilmediğini açıkça söyler.
export function DemandLegend({ colors }) {
    return (
        <div className="bg-white/95 backdrop-blur rounded-xl shadow-md px-4 py-3 w-[250px]">
            <p className="text-[11px] font-semibold text-gray-600 tracking-wide mb-2">TALEP YOĞUNLUĞU</p>
            <div className="h-2 rounded-full" style={{ background: `linear-gradient(to right, ${colors.join(",")})` }} aria-hidden="true" />
            <div className="flex justify-between mt-1 text-[11px] text-gray-500"><span>Az</span><span>Çok</span></div>
            <p className="text-[11px] text-gray-500 mt-2 leading-snug">Talep verenlerin konumu gösterilmez; sayılar il, ilçe ve mahalle bazındadır.</p>
        </div>
    )
}

export function DemandRow({ d }) {
    const f = d.features || {}
    const place = [f.il, f.ilce].filter(Boolean).join(", ")
    return (
        <li>
            <Link to={`/market/${d.id}`} className="block bg-white rounded-xl border border-gray-200 hover:border-gray-300 hover:shadow-sm transition p-3">
                <div className="flex items-center gap-2 mb-1">
                    {d.category?.name && <span className="text-[11px] font-medium text-gray-600 bg-gray-100 rounded px-1.5 py-0.5">{d.category.name}</span>}
                    {d.expires_at && <span className="text-[11px] text-gray-500 inline-flex items-center gap-1"><Clock size={11} aria-hidden="true" /><CountdownInline expiresAt={d.expires_at} className="text-[11px]" /></span>}
                </div>
                <p className="text-[13px] font-semibold text-gray-900 leading-snug line-clamp-2">{d.title}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[12px] text-gray-500">
                    {place && <span className="inline-flex items-center gap-1"><MapPin size={12} className="text-purple-600" aria-hidden="true" />{place}</span>}
                    {f.mahalleler?.length > 0 && <span className="truncate max-w-[180px]">{f.mahalleler.slice(0, 3).join(", ")}{f.mahalleler.length > 3 ? "…" : ""}</span>}
                </div>
                <div className="flex items-center justify-between mt-2">
                    <span className="text-[14px] font-semibold text-gray-900 tabular-nums">{d.max_budget ? `En fazla ${Number(d.max_budget).toLocaleString("tr-TR")} ₺` : "Bütçe belirtilmemiş"}</span>
                    <span className="text-[12px] text-gray-500 inline-flex items-center gap-1"><MessageSquare size={12} aria-hidden="true" />{d.offers_count || 0} teklif</span>
                </div>
            </Link>
        </li>
    )
}
