// 2026-09-30: filtre bileşenleri sitenin yeni diline getirildi (9px BÜYÜK HARF etiketler → 11px normal; gri dolgulu küçük inputlar → beyaz, 12px, rounded-md, min 36px) — Pazaryeri, il sayfası ve Vitrin'de ortak.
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
//
// 2026-08-23, Gökay: referans (sahibinden tarzı) sol filtre sidebar'ı
// gösterdi — "araç için filtre alanına sol tarafa bunlardan bırakabiliriz".
// Panel eskiden TEK kart içinde 2-4 kolonlu bir grid'di (üstte/yatay
// kullanım için tasarlanmıştı); artık kategorinin `section` alanına göre
// gruplanmış, KATLANABİLİR, TEK KOLON bir dikey liste — sol sidebar'a
// gömülmek üzere. CollapsibleSection ayrıca export ediliyor: sayfalar
// (VitrinPage/CityDemandsPage/MarketPage) Konum/Fiyat gibi kendi state'ini
// taşıyan bölümleri de AYNI görsel dilde (başlık + chevron + ayraç)
// gösterebilsin diye — bu bölümler şemadan gelmediği için DynamicFilterPanel
// içine alınmadı, sadece görsel kabuk paylaşılıyor.
import { useEffect, useState } from "react"
import api from "@/lib/axios"
import { ChevronDown, ChevronUp, SlidersHorizontal, X, Check } from "lucide-react"
import { isFieldVisible } from "./DynamicCategoryFields"
import { normalizeOptions } from "./optionUtils.js"

const FILTERABLE_TYPES = ["select", "radio", "checkbox", "multiselect", "number", "toggle", "brand", "model"]

// 2026-08-21, Gökay: ekran görüntüsü — "form elemanlarının etrafında
// dotted şeklinde border olsun, şık bir tasarım olsun". Proje genelinde
// zaten CityStatsSidePanel'in istatistik satırlarında kullanılan AYNI
// "dotted" deseni, buradaki tüm filtre input/select'lerine de uygulandı —
// solid border yerine border-dotted, odaklanınca (focus) mor renge dönüyor.
const FIELD_BORDER = "border border-gray-300 hover:border-gray-400 focus:border-purple-500"

// Sol sidebar'daki her bölüm (Konum, Fiyat, Renk, Araç Durumu, ...) için
// ORTAK katlanabilir kabuk — başlık + chevron + (açıkken) içerik, altında
// ince bir ayraç. defaultOpen=false verilirse kapalı başlar (referanstaki
// gibi "Renk" gibi uzun listeler açık, ama istenirse daraltılabilir).
export function CollapsibleSection({ title, defaultOpen = true, children }) {
    const [open, setOpen] = useState(defaultOpen)
    return (
        <div className="border-b border-gray-100 last:border-b-0 py-3 first:pt-0">
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="w-full flex items-center justify-between text-left group"
            >
                <span className="text-body font-semibold text-gray-900 group-hover:text-purple-700 transition-colors">{title}</span>
                {open ? <ChevronUp size={13} className="text-gray-400" /> : <ChevronDown size={13} className="text-gray-400" />}
            </button>
            {open && <div className="mt-2.5">{children}</div>}
        </div>
    )
}

function FilterSelect({ label, value, options, onChange }) {
    return (
        <div className="flex flex-col gap-1">
            {label && <label className="text-label font-medium text-gray-600">{label}</label>}
            <div className="relative">
                <select aria-label={label} value={value || ""} onChange={e => onChange(e.target.value)}
                        className={`w-full appearance-none min-h-[36px] px-2.5 py-2 bg-white ${FIELD_BORDER} focus:ring-2 focus:ring-purple-500/20 text-meta text-gray-900 rounded-md outline-none cursor-pointer transition-all`}>
                    <option value="">Tümü</option>
                    {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
        </div>
    )
}

// 2026-08-23, Gökay: referans tasarım checkbox/multiselect alanlarını
// (Renk, Araç Durumu, Yakıt Tipi, Vites) pill/chip DEĞİL, gerçek kare
// checkbox + etiket olarak, DİKEY liste halinde gösteriyor — sol sidebar'a
// daha uygun (yatay chip'ler dar kolonda satır satır taşardı). 6'dan fazla
// seçenek varsa referanstaki "Renk" kutusu gibi maks. yükseklik + scroll.
function FilterCheckList({ label, value, options, onChange }) {
    const selected = Array.isArray(value) ? value : []
    const toggle = (opt) => onChange(selected.includes(opt) ? selected.filter(v => v !== opt) : [...selected, opt])
    const scroll = options.length > 6
    return (
        <div className="flex flex-col gap-1.5">
            {label && <label className="text-label font-medium text-gray-600">{label}</label>}
            <div className={`flex flex-col gap-0.5 ${scroll ? "max-h-36 overflow-y-auto pr-1" : ""}`}>
                {options.map(o => {
                    const checked = selected.includes(o.value)
                    return (
                        <button
                            key={o.value}
                            type="button"
                            onClick={() => toggle(o.value)}
                            className="flex items-center gap-2 min-h-[32px] py-1 px-1.5 rounded-md hover:bg-gray-50 transition-colors text-left"
                        >
                            <span className={`w-3.5 h-3.5 flex-shrink-0 rounded-[3px] border flex items-center justify-center transition-all ${
                                checked ? "bg-purple-600 border-purple-600" : "bg-white border-gray-300"
                            }`}>
                                {checked && <Check size={10} className="text-white" strokeWidth={3} />}
                            </span>
                            <span className="text-label font-medium text-gray-600">{o.label}</span>
                        </button>
                    )
                })}
            </div>
        </div>
    )
}

function FilterRange({ label, min, max, onMinChange, onMaxChange }) {
    return (
        <div className="flex flex-col gap-1">
            {label && <label className="text-label font-medium text-gray-600">{label}</label>}
            <div className="flex items-center gap-1.5">
                <input type="number" aria-label={`${label || ""} en az`} value={min || ""} onChange={e => onMinChange(e.target.value)} placeholder="Min"
                       className={`w-full min-h-[36px] px-2.5 py-2 bg-white ${FIELD_BORDER} focus:ring-2 focus:ring-purple-500/20 text-meta text-gray-900 rounded-md outline-none transition-all placeholder:text-gray-400`} />
                <span className="text-gray-300 text-meta flex-shrink-0">—</span>
                <input type="number" aria-label={`${label || ""} en çok`} value={max || ""} onChange={e => onMaxChange(e.target.value)} placeholder="Maks"
                       className={`w-full min-h-[36px] px-2.5 py-2 bg-white ${FIELD_BORDER} focus:ring-2 focus:ring-purple-500/20 text-meta text-gray-900 rounded-md outline-none transition-all placeholder:text-gray-400`} />
            </div>
        </div>
    )
}

function FilterToggle({ label, value, onChange }) {
    return (
        <div className="flex flex-col gap-1">
            {label && <label className="text-label font-medium text-gray-600">{label}</label>}
            <div className="flex items-center gap-0.5 bg-gray-100 p-0.5 rounded-lg">
                {[["", "Farketmez"], ["1", "Evet"], ["0", "Hayır"]].map(([v, l]) => (
                    <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={(value || "") === v}
                            className={`flex-1 min-h-[32px] px-2 text-meta rounded-md transition-colors ${
                                (value || "") === v ? "bg-white text-gray-900 font-semibold shadow-sm" : "text-gray-500 font-medium hover:text-gray-800"
                            }`}>
                        {l}
                    </button>
                ))}
            </div>
        </div>
    )
}

// 2026-12-02 (Gökay: "marka, model, km, yıl aralığı; webde de aynısı"): marka/model, ilan formunun da kullandığı
// araç servisinden (/car2) gelir; model listesi seçili markaya göre yüklenir, marka değişince model sıfırlanır.
function FilterCarSelect({ field, values, setKey, setMany }) {
    const [options, setOptions] = useState([])
    const brand = field.type === "model" ? values[field.depends_on || "marka"] : null
    useEffect(() => {
        let alive = true
        if (field.type === "model" && !brand) { setOptions([]); return }
        const params = { vehicle_type: field.vehicle_type, ...(brand ? { brand } : {}) }
        api.get(field.type === "brand" ? "/car2/brands" : "/car2/models", { params })
            .then(r => { if (alive) setOptions((r.data || []).filter(o => o.name !== "Diğer").map(o => ({ value: o.name, label: o.name }))) })
            .catch(() => { if (alive) setOptions([]) })
        return () => { alive = false }
    }, [field.type, field.vehicle_type, brand])
    if (field.type === "model" && !brand) {
        return (
            <div className="flex flex-col gap-1">
                <label className="text-label font-medium text-gray-600">{field.label}</label>
                <p className="text-meta text-gray-500 min-h-[36px] flex items-center">Önce marka seçin</p>
            </div>
        )
    }
    return <FilterSelect label={field.label} value={values[field.key]} options={options}
                         onChange={v => (field.type === "brand" ? setMany({ [field.key]: v, model: "" }) : setKey(field.key, v))} />
}

function renderField(field, values, setKey, setMany) {
    if (field.type === "brand" || field.type === "model") {
        return <FilterCarSelect key={field.key} field={field} values={values} setKey={setKey} setMany={setMany} />
    }
    if (field.type === "select" || field.type === "radio") {
        return <FilterSelect key={field.key} label={field.label} value={values[field.key]}
                              options={normalizeOptions(field.options)} onChange={v => setKey(field.key, v)} />
    }
    if (field.type === "checkbox" || field.type === "multiselect") {
        return <FilterCheckList key={field.key} label={field.label} value={values[field.key]}
                                 options={normalizeOptions(field.options)} onChange={v => setKey(field.key, v)} />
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

// bordered: varsayılan true — panel kendi başına duran bağımsız bir kart
// (sol sidebar'ın dış çerçevesi). Bir üst bileşen zaten kart çerçevesi
// çiziyorsa (ör. CityDemandsPage'in "Filtrele" kartı) bordered={false}
// geçilip çift çerçeve önlenir.
//
// 2026-08-23, Gökay: "araç için filtre alanına sol tarafa bunlardan
// bırakabiliriz" — referans sahibinden tarzı sol sidebar: tek kart, içinde
// bölüm bölüm (Renk, Araç Durumu, Yakıt Tipi, Vites, Yıl, Kilometre...)
// katlanabilir alanlar, DİKEY tek kolon. Panel artık kategorinin `section`
// alanına göre gruplanıp CollapsibleSection listesi olarak render ediliyor
// — grid yerleşimi kaldırıldı. `section` boş bırakılan alanlar en sona,
// tek bir "Diğer" başlığı altında toplanır (geriye dönük uyumlu, section
// zorunlu değil).
export default function DynamicFilterPanel({ schema = [], values = {}, onChange, className = "", bordered = true }) {
    const allFilterableFields = schema.filter(f => f.filterable && FILTERABLE_TYPES.includes(f.type))
    const filterableFields = allFilterableFields.filter(f => isFieldVisible(f, values))
    if (allFilterableFields.length === 0) return null

    // Sürücü alan (ör. emlak_tipi) değişince artık görünmeyen alanların
    // ESKİ değerleri "values" objesinde takılı kalmasın — takılı kalırsa
    // kullanıcı görmediği bir filtre yüzünden sonuç bulamayabilir (ör.
    // Arsa'dayken Tapu Durumu seçip Daire'ye geçince o değer arka planda
    // filtrelemeye devam eder). setKey her değişiklikten sonra artık
    // görünmeyen alanların değerlerini (number ise _min/_max ikilisiyle)
    // otomatik temizler.
    const setKey = (key, val) => {
        const next = { ...values, [key]: val }
        for (const field of allFilterableFields) {
            if (isFieldVisible(field, next)) continue
            if (field.type === "number") {
                delete next[`${field.key}_min`]
                delete next[`${field.key}_max`]
            } else {
                delete next[field.key]
            }
        }
        onChange(next)
    }
    const setMany = (obj) => onChange({ ...values, ...obj })
    const clearAll = () => onChange({})
    const activeCount = countActiveFilters(values)

    // field.section'a göre grupla, ilk görülme sırasını koru (admin'in
    // form tasarımcısındaki alan sırasıyla BİREBİR aynı — bkz. fieldsFor()).
    const sections = []
    const sectionIndex = new Map()
    for (const field of filterableFields) {
        const name = field.section || "Diğer"
        if (!sectionIndex.has(name)) {
            sectionIndex.set(name, sections.length)
            sections.push({ name, fields: [] })
        }
        sections[sectionIndex.get(name)].fields.push(field)
    }

    return (
        <div className={`bg-white ${bordered ? "rounded-lg shadow-sm p-4" : ""} ${className}`}>
            {/* 2026-08-24, Gökay: "detaylı filtre diye yazmasına gerek yok,
                resimdeki alanı kaldır" — panel embedded (bordered=false)
                kullanıldığında bu başlık, onu zaten saran üst kartın KENDİ
                başlığıyla (ör. CityDemandsPage'deki "Filtrele" + Temizle)
                üst üste/tekrar görünüyordu. Sadece panel BAĞIMSIZ bir kart
                olarak (bordered=true) kullanılırsa gösterilir — şu an
                projede bordered=true kullanan tek bir yer yok, yani bu
                başlık artık hiçbir sayfada görünmüyor. */}
            {bordered && (
                <div className="flex items-center justify-between mb-1">
                    <p className="text-body font-semibold text-gray-900 flex items-center gap-1.5">
                        <SlidersHorizontal size={11} className="text-purple-500" /> Detaylı Filtreler
                        {activeCount > 0 && (
                            <span className="bg-purple-100 text-purple-700 rounded-full px-1.5 py-0.5 text-label">{activeCount}</span>
                        )}
                    </p>
                    {activeCount > 0 && (
                        <button type="button" onClick={clearAll} className="flex items-center gap-1 text-meta font-medium text-gray-500 hover:text-red-600 transition-colors">
                            <X size={11} /> Temizle
                        </button>
                    )}
                </div>
            )}
            <div className="flex flex-col">
                {sections.map(section => (
                    <CollapsibleSection key={section.name} title={section.name} defaultOpen={section.name !== "Detaylar"}>
                        <div className="flex flex-col gap-3">
                            {section.fields.map(field => renderField(field, values, setKey, setMany))}
                        </div>
                    </CollapsibleSection>
                ))}
            </div>
        </div>
    )
}
