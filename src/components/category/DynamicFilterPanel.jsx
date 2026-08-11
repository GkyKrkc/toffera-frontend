// ─────────────────────────────────────────────────────────────
// DynamicFilterPanel.jsx
// Faz 4 (dinamik mimari yol haritası — otomatik filtre sistemi).
//
// Bir kategorinin şemasındaki "filterable": true işaretli alanlarından
// (bkz. admin FormBuilderCanvas.jsx "Filtrelerde göster") OTOMATİK bir
// filtre paneli üretir — admin yeni bir alanı filtrelenebilir işaretlediği
// AN, kod değişikliği/deploy olmadan burada görünür.
//
// DynamicCategoryFields.jsx'ten BİLEREK AYRI bir bileşen: o, TEK bir kaydın
// değerini toplayan bir FORM (required/visible_if, tek değer per alan);
// bu ise bir ARAMA/FİLTRE arayüzü (her alanın "Farketmez/Tümü" boş durumu
// olmalı, number tek değer değil ARALIK (min/max) alır). İki farklı UX
// deseni zorla aynı bileşene sıkıştırılmadı.
//
// schema: kategorinin TAM alan listesi (fieldsFor('customer'|'agent') gibi)
//         — bileşen kendisi filterable=true + desteklenen tipe göre süzer.
//         Desteklenen tipler backend DynamicFilterService.php ile BİREBİR
//         AYNI: select, radio, checkbox, multiselect, number, toggle.
// values: { [key]: string, [key]: string[], [key_min]: string, [key_max]: string, [key]: "1"|"0" }
// onChange: (nextValues) => void — TÜM values objesini değiştirir (tekil
//           key güncellemesi için helper aşağıda, parent'a sızdırılmıyor).
// ─────────────────────────────────────────────────────────────
import { ChevronDown, SlidersHorizontal, X } from "lucide-react"

const FILTERABLE_TYPES = ["select", "radio", "checkbox", "multiselect", "number", "toggle"]

function FilterSelect({ label, value, options, onChange }) {
    return (
        <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">{label}</label>
            <div className="relative">
                <select value={value || ""} onChange={e => onChange(e.target.value)}
                        className="w-full appearance-none px-2.5 py-2 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 focus:border-purple-400 focus:ring-1 focus:ring-purple-400 text-[11px] font-medium text-gray-700 rounded outline-none cursor-pointer transition-all">
                    <option value="">Farketmez</option>
                    {options.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
                <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
        </div>
    )
}

function FilterChips({ label, value, options, onChange }) {
    const selected = Array.isArray(value) ? value : []
    const toggle = (opt) => onChange(selected.includes(opt) ? selected.filter(v => v !== opt) : [...selected, opt])
    return (
        <div className="flex flex-col gap-1 sm:col-span-2">
            <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">{label}</label>
            <div className="flex flex-wrap gap-1.5">
                {options.map(o => (
                    <button key={o} type="button" onClick={() => toggle(o)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all ${
                                selected.includes(o)
                                    ? "bg-purple-600 text-white border-purple-600"
                                    : "bg-gray-50 text-gray-600 border-gray-200 hover:border-purple-300 hover:bg-purple-50/40"
                            }`}>
                        {o}
                    </button>
                ))}
            </div>
        </div>
    )
}

function FilterRange({ label, min, max, onMinChange, onMaxChange }) {
    return (
        <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">{label}</label>
            <div className="flex items-center gap-1.5">
                <input type="number" value={min || ""} onChange={e => onMinChange(e.target.value)} placeholder="Min"
                       className="w-full px-2.5 py-2 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 focus:border-purple-400 focus:ring-1 focus:ring-purple-400 text-[11px] font-medium text-gray-700 rounded outline-none transition-all placeholder:text-gray-400" />
                <span className="text-gray-300 text-[10px] flex-shrink-0">—</span>
                <input type="number" value={max || ""} onChange={e => onMaxChange(e.target.value)} placeholder="Maks"
                       className="w-full px-2.5 py-2 bg-gray-50 hover:bg-white border border-gray-200 hover:border-gray-300 focus:border-purple-400 focus:ring-1 focus:ring-purple-400 text-[11px] font-medium text-gray-700 rounded outline-none transition-all placeholder:text-gray-400" />
            </div>
        </div>
    )
}

function FilterToggle({ label, value, onChange }) {
    return (
        <div className="flex flex-col gap-1">
            <label className="text-[9px] font-bold uppercase tracking-wider text-gray-500">{label}</label>
            <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded border border-gray-200">
                {[["", "Farketmez"], ["1", "Evet"], ["0", "Hayır"]].map(([v, l]) => (
                    <button key={v} type="button" onClick={() => onChange(v)}
                            className={`flex-1 px-2 py-1.5 text-[10px] font-bold rounded transition-all ${
                                (value || "") === v ? "bg-white text-purple-700 shadow-sm" : "text-gray-400 hover:text-gray-700"
                            }`}>
                        {l}
                    </button>
                ))}
            </div>
        </div>
    )
}

// values objesinden, DEĞER TAŞIYAN filtre sayısını (min/max ikilisi TEK
// filtre sayılır) döndürür — "X filtre aktif" rozetleri için.
export function countActiveFilters(values) {
    const seen = new Set()
    let count = 0
    for (const [k, v] of Object.entries(values || {})) {
        const baseKey = k.endsWith("_min") || k.endsWith("_max") ? k.replace(/_(min|max)$/, "") : k
        if (seen.has(baseKey)) continue
        const hasValue = Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== ""
        const pairHasValue = hasValue || (values[`${baseKey}_min`] ?? "") !== "" || (values[`${baseKey}_max`] ?? "") !== ""
        if (pairHasValue) { count++; seen.add(baseKey) }
    }
    return count
}

export default function DynamicFilterPanel({ schema = [], values = {}, onChange, className = "" }) {
    const filterableFields = schema.filter(f => f.filterable && FILTERABLE_TYPES.includes(f.type))
    if (filterableFields.length === 0) return null

    const setKey = (key, val) => onChange({ ...values, [key]: val })
    const clearAll = () => onChange({})
    const activeCount = countActiveFilters(values)

    return (
        <div className={`bg-white border border-gray-200 rounded-sm shadow-sm p-3 ${className}`}>
            <div className="flex items-center justify-between mb-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                    <SlidersHorizontal size={11} className="text-purple-500" /> Detaylı Filtreler
                    {activeCount > 0 && (
                        <span className="bg-purple-100 text-purple-700 rounded-full px-1.5 py-0.5 text-[9px]">{activeCount}</span>
                    )}
                </p>
                {activeCount > 0 && (
                    <button type="button" onClick={clearAll} className="flex items-center gap-1 text-[10px] font-bold text-gray-400 hover:text-red-500 transition-colors">
                        <X size={11} /> Temizle
                    </button>
                )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {filterableFields.map(field => {
                    if (field.type === "select" || field.type === "radio") {
                        return <FilterSelect key={field.key} label={field.label} value={values[field.key]}
                                              options={field.options || []} onChange={v => setKey(field.key, v)} />
                    }
                    if (field.type === "checkbox" || field.type === "multiselect") {
                        return <FilterChips key={field.key} label={field.label} value={values[field.key]}
                                             options={field.options || []} onChange={v => setKey(field.key, v)} />
                    }
                    if (field.type === "number") {
                        return <FilterRange key={field.key} label={field.label}
                                             min={values[`${field.key}_min`]} max={values[`${field.key}_max`]}
                                             onMinChange={v => setKey(`${field.key}_min`, v)}
                                             onMaxChange={v => setKey(`${field.key}_max`, v)} />
                    }
                    if (field.type === "toggle") {
                        return <FilterToggle key={field.key} label={field.label} value={values[field.key]}
                                              onChange={v => setKey(field.key, v)} />
                    }
                    return null
                })}
            </div>
        </div>
    )
}
