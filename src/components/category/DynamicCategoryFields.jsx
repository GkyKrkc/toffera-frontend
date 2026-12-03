// ─────────────────────────────────────────────────────────────
// DynamicCategoryFields.jsx
// Bir YAPRAK kategorinin admin panelinde (Filament CategoryResource →
// "Form Alanları (Dinamik)") tanımlanan form_schema'sını okuyup, alan
// tipine göre karşılık gelen input'u otomatik render eder.
//
// Hem talep oluşturma (GenericDemandPage) hem de portföy ekleme
// (PortfolioCategoryPage) tarafında AYNI şema + AYNI bu bileşen
// kullanılır — böylece ör. "Cep Telefonu" talebi ile "Cep Telefonu"
// portföy kaydı birebir aynı alanları toplar ve karşılaştırılabilir
// olur (uzmanlar taleplere kendi portföylerinden teklif veriyor).
//
// schema: [{ label, key, type, required, options, section }]
//   type: text | textarea | number | select | radio | checkbox | multiselect | toggle | date | cascade
//   cascade: birbirine bağlı N kademeli seçim (ör. Marka→Model→Donanım).
//            levels: [{ key, label, multiple, source }] — bkz. CascadeField.
//            Değer field.key altında TEK bir obje: { [levelKey]: değer }.
//   options: sadece select/radio/checkbox için — string dizisi
//   section: opsiyonel — aynı section adını taşıyan alanlar admin'deki
//            canlı önizlemedeki (bkz. backend category-form-preview.blade.php)
//            AYNI sırayla, başlıklı bir grup altında gösterilir. Boşsa
//            (veya hiçbir alan section taşımıyorsa) düz liste, eskisi gibi.
// values:  { [key]: value }  — checkbox alanları dizi (string[]) tutar
// onChange: (key, value) => void
// errors:  { [key]: "hata metni" }
// ─────────────────────────────────────────────────────────────
import { fieldLimitError, dateBounds, UPPERCASE_KEYS } from "@/lib/fieldLimits"
import { useState, useEffect, useRef, Suspense } from "react"
import { createPortal } from "react-dom"
import ImageStager from "@/components/portfolio/ImageStager"
import { ChevronDown, Loader2, Link2, Wrench, Upload, X, FileText, Info, ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react"
import api from "@/lib/axios"
import { fieldIconComponent } from "./fieldIcons.js"
import DateRangeCalendar from "./DateRangeCalendar.jsx"
import VehicleDamageMap from "./VehicleDamageMap.jsx"
import EidsVerificationField from "@/components/portfolio/EidsVerificationField"
import { normalizeOptions } from "./optionUtils.js"
import { locative } from "@/lib/trSuffix"
import { proxiedUrl } from "@/lib/geoUrl"

// Geniş (tam satır) tipler — admin FormBuilderCanvas.jsx'teki AYNI liste,
// width tanımlanmamışsa varsayılan genişliği belirler (bkz. defaultFieldWidth).
const WIDE_TYPES = ["textarea", "radio", "checkbox", "toggle", "cascade", "component_status", "equipment_groups", "file", "date_range", "divider", "info_text", "system_duration", "system_title", "system_description", "system_eids"]

// "Sistem alanları" — Bütçe/İlan Aktif Kalma Süresi/Talep Başlığı/Açıklama.
// Admin bunları "Bütçe / Süre / Başlık" hazır modülüyle (bkz. admin
// fieldModules.js) forma, diğer alanlarla AYNI adım/grid mekanizmasıyla
// ekleyebilir — ama değerleri "features" değil, demands tablosundaki ilk
// sınıf kolonlar (max_budget, duration_hours, title, description), çünkü
// PortfolioMatcher doğrudan bu kolonlara bağımlı. GenericDemandPage.jsx bu
// köprüyü "mergedValues/mergedOnChange" ile kurar — bu bileşen sadece
// generic values[key]/onChange(key,val) sözleşmesiyle konuşur, farkı bile
// bilmez (bkz. GenericDemandPage.jsx üstündeki AYNI not).
//
// NOT: "Minimum Eşleşme Oranı" (eskiden system_match_percent) tamamen
// kaldırıldı — talep sahibi zaten gelen her teklifte gerçek eşleşme
// yüzdesini görüyor.
const DEFAULT_DURATION_PRESETS = [
    { label: "1 Gün", hrs: 24 },
    { label: "2 Gün", hrs: 48 },
    { label: "3 Gün", hrs: 72 },
    { label: "5 Gün", hrs: 120 },
]

function defaultFieldWidth(type) {
    return WIDE_TYPES.includes(type) ? 12 : 6
}

// TR plaka il kodu → il adı (01-81) — "Plaka" modülünde (bkz. admin
// fieldModules.js vehicle_plate_chassis, 2026-08-14 Gökay isteği: "Plaka
// yazıldığında Ait olduğu il otomatik doldurulsun") kullanılıyor. Genel bir
// mekanizma: HERHANGİ bir type=text alanına field.plate_province_target
// (aynı şemadaki başka bir alanın key'i) atanırsa, o alana yazılırken
// baştaki il kodu çözülüp hedef alana otomatik yazılır (bkz. aşağıdaki
// provinceFromPlate + renderField'daki "text" dalı). Admin
// FormBuilderCanvas.jsx'te "Alan Tipi" ayarlar panelinden herhangi bir
// text alanına atanabilir — sadece "Plaka" modülüne özel sabit kodlanmış
// bir davranış DEĞİL.
const TR_PLATE_PROVINCES = {
    "01": "Adana", "02": "Adıyaman", "03": "Afyonkarahisar", "04": "Ağrı", "05": "Amasya",
    "06": "Ankara", "07": "Antalya", "08": "Artvin", "09": "Aydın", "10": "Balıkesir",
    "11": "Bilecik", "12": "Bingöl", "13": "Bitlis", "14": "Bolu", "15": "Burdur",
    "16": "Bursa", "17": "Çanakkale", "18": "Çankırı", "19": "Çorum", "20": "Denizli",
    "21": "Diyarbakır", "22": "Edirne", "23": "Elazığ", "24": "Erzincan", "25": "Erzurum",
    "26": "Eskişehir", "27": "Gaziantep", "28": "Giresun", "29": "Gümüşhane", "30": "Hakkâri",
    "31": "Hatay", "32": "Isparta", "33": "Mersin", "34": "İstanbul", "35": "İzmir",
    "36": "Kars", "37": "Kastamonu", "38": "Kayseri", "39": "Kırklareli", "40": "Kırşehir",
    "41": "Kocaeli", "42": "Konya", "43": "Kütahya", "44": "Malatya", "45": "Manisa",
    "46": "Kahramanmaraş", "47": "Mardin", "48": "Muğla", "49": "Muş", "50": "Nevşehir",
    "51": "Niğde", "52": "Ordu", "53": "Rize", "54": "Sakarya", "55": "Samsun",
    "56": "Siirt", "57": "Sinop", "58": "Sivas", "59": "Tekirdağ", "60": "Tokat",
    "61": "Trabzon", "62": "Tunceli", "63": "Şanlıurfa", "64": "Uşak", "65": "Van",
    "66": "Yozgat", "67": "Zonguldak", "68": "Aksaray", "69": "Bayburt", "70": "Karaman",
    "71": "Kırıkkale", "72": "Batman", "73": "Şırnak", "74": "Bartın", "75": "Ardahan",
    "76": "Iğdır", "77": "Yalova", "78": "Karabük", "79": "Kilis", "80": "Osmaniye", "81": "Düzce",
}

// Bir plaka metninin BAŞINDAKİ il kodunu çözer — "34 ABC 123", "06A1234",
// "İstanbul" değil DOĞRUDAN rakam bekler. Kullanıcı HÂLÂ yazıyor olabileceği
// için (ör. "8" yazıldı — "80" ya da "81" olabilir, henüz belli değil)
// bilerek TEDBİRLİ: sadece 2 hane girildiyse (kod artık KESİN tamamlanmış,
// devamında ne gelirse gelsin) YA DA 1 hane girilip HEMEN ARDINDAN rakam
// DIŞI bir karakter (boşluk/harf) geldiyse (kullanıcı tek haneyi kasıtlı
// yazıp devam etmiş demektir, ör. "6 ABC" → "06") çözülür — tek başına
// sondaki tek hane (ör. sadece "8") HENÜZ belirsiz kabul edilip atlanır.
function provinceFromPlate(value) {
    const v = (value || "").replace(/^\s+/, "")
    const m = v.match(/^(\d{1,2})(\D?)/)
    if (!m) return null
    const digits = m[1]
    if (digits.length === 2) return TR_PLATE_PROVINCES[digits] || null
    if (digits.length === 1 && m[2]) return TR_PLATE_PROVINCES["0" + digits] || null
    return null
}

// Alan bazlı stil — admin FormBuilderCanvas.jsx'teki "Stil" popup'ından
// (bkz. FieldStylePopover.jsx) ayarlanır, field.style objesinde saklanır:
// { bg_color, border_color, border_width, radius, label_color, font_size,
// font_weight }. Tümü opsiyonel — hiçbiri set değilse eskisiyle BİREBİR
// AYNI (renksiz/kenarlıksız kutu, varsayılan etiket görünümü). İki ayrı
// yardımcıya bölünmüş: fieldContainerStyle (alanın DIŞ kutusu — arkaplan/
// kenarlık/köşe) ızgara hücresinin (COL_SPAN_CLASSES div'i) style'ına,
// fieldLabelStyle (etiket rengi/boyutu/kalınlığı) FieldLabel'ın style
// prop'una uygulanır. Admin FormBuilderCanvas.jsx'teki AYNI iki fonksiyon.
function fieldContainerStyle(field) {
    const s = field.style || {}
    if (!s.bg_color && !s.border_color && (s.radius === undefined || s.radius === null)) return undefined
    const style = {}
    if (s.bg_color) style.backgroundColor = s.bg_color
    if (s.border_color) {
        style.borderColor = s.border_color
        style.borderWidth = `${s.border_width ?? 1}px`
        style.borderStyle = "solid"
    }
    if (s.radius !== undefined && s.radius !== null) style.borderRadius = `${s.radius}px`
    if (s.bg_color || s.border_color) style.padding = "10px"
    return style
}

function fieldLabelStyle(field) {
    const s = field.style || {}
    const style = {}
    if (s.label_color) style.color = s.label_color
    if (s.font_size) style.fontSize = s.font_size
    if (s.font_weight) style.fontWeight = s.font_weight
    return style
}

function fieldWidth(field) {
    const w = Number(field.width)
    return w >= 1 && w <= 12 ? w : defaultFieldWidth(field.type)
}

// Cascade İÇİNDEKİ tek bir kademenin (ör. Marka, Model) kendi genişliği —
// bkz. admin CascadeLevelsEditor.jsx Kademe kartındaki "Genişlik" alanı.
// fieldWidth ile AYNI mantık, sadece varsayılanı 6 (yarım) — kademelerin
// çoğu yan yana ikili gösterilecek şekilde tasarlanıyor.
function levelWidth(level) {
    const w = Number(level.width)
    return w >= 1 && w <= 12 ? w : 6
}

// 12'lik grid — admin FormPreviewModal.jsx'teki AYNI statik eşleme.
// Tailwind CSS 4 JIT tarayıcısı dinamik olarak kurulan class string'lerini
// (ör. `sm:col-span-${n}`) TESPİT EDEMEZ — bu yüzden 1-12 arası her
// genişlik için TAM class adı burada elle, sabit yazılı olmalı.
const COL_SPAN_CLASSES = {
    1: "sm:col-span-1", 2: "sm:col-span-2", 3: "sm:col-span-3", 4: "sm:col-span-4",
    5: "sm:col-span-5", 6: "sm:col-span-6", 7: "sm:col-span-7", 8: "sm:col-span-8",
    9: "sm:col-span-9", 10: "sm:col-span-10", 11: "sm:col-span-11", 12: "sm:col-span-12",
}

// Alanlar arası boşluk (ızgara gap'i) — Gökay'ın isteğiyle (2026-08-12)
// "alanlar iç içe geçmiş gibi görünüyor" şikayeti üzerine genel gap-3'ten
// (12px, hem satır hem sütun) gap-x-4/gap-y-6'ya (16px yatay, 24px dikey —
// dikey daha fazla, çünkü sıkışıklık en çok art arda gelen toggle/select
// SATIRLARI arasında görülüyordu) çıkarıldı. BİLEREK per-alan margin
// top/bottom/left/right stil seçeneği EKLENMEDİ — field.style zaten
// bg_color/border_color/radius/label_color/font_size/font_weight taşıyor
// (bkz. fieldContainerStyle/fieldLabelStyle); margin'i de oraya eklemek
// admin'in HER alanda elle ayarlaması gereken, tutarsızlığa açık bir yük
// olurdu. Tek, merkezi ızgara gap'i tüm formlarda otomatik ve tutarlı bir
// sonuç veriyor — üç kullanım yerinin (düz grid / bölümlü grid / sihirbaz
// adımı) HEPSİ bu TEK sabiti paylaşıyor, elle senkron tutulmasına gerek yok.
const FIELD_GRID_GAP = "gap-x-4 gap-y-5"

// Bir alanın "doldurulmuş" sayılıp sayılmayacağını tip-farkında kontrol
// eder — checkbox/multiselect boş dizi olabilir (![] === false olduğu için
// çıplak !val YANLIŞ sonuç verir), cascade ise iç içe bir obje (tüm
// kademelerin dolu olması gerekir). GenericDemandPage.jsx'in zorunlu alan
// doğrulaması ve "X/Y özellik dolduruldu" sayaçları bunu kullanır.
export function dynamicFieldHasValue(field, val) {
    // "divider"/"info_text" gerçek bir alan değil, hiçbir zaman "dolu"
    // sayılmaz — asıl koruma statSchema filtrelemesinde (bkz.
    // GenericDemandPage.jsx) ama burada da açıkça belirtiliyor.
    if (field.type === "divider" || field.type === "info_text") return false
    if (field.type === "checkbox" || field.type === "multiselect" || field.type === "equipment_groups") {
        return Array.isArray(val) && val.length > 0
    }
    if (field.type === "cascade") {
        if (!val || typeof val !== "object") return false
        const levels = field.levels || []
        if (!levels.length) return false
        // 2026-09-30: `optional: true` işaretli kademe (ör. Konum › Mahalle)
        // boş bırakılabilir — alanın geri kalanı dolduysa "dolu" sayılır.
        return levels.every(lvl => {
            if (lvl.optional) return true
            const v = val[lvl.key]
            return Array.isArray(v) ? v.length > 0 : !!v
        })
    }
    if (field.type === "component_status") {
        // "Sorunsuz" (varsayılan durum) hiçbir zaman veriye yazılmaz (bkz.
        // ComponentStatusField.set) — yani boş obje {} de GEÇERLİ, TAMAMLANMIŞ
        // bir cevaptır ("hiçbir parçada sorun yok" demek). Bu yüzden "dolu
        // sayma" ölçütü diğer tiplerden farklı: obje varlığı yeterli, en az
        // bir anahtar dolu olması ARANMAZ.
        return val !== undefined && val !== null && typeof val === "object"
    }
    if (field.type === "file") {
        return Array.isArray(val) ? val.length > 0 : !!(val && val.url)
    }
    if (field.type === "date_range") {
        return !!(val && val.start && val.end)
    }
    return !!val
}

// Bir alanın başka bir alanın DEĞERİNE bağlı olarak koşullu gösterilmesi —
// bkz. admin FormBuilderCanvas.jsx görünürlük editörü ("Görünürlük
// Koşulu"), backend DynamicFormController fieldRules() visible_if notu.
// field.visible_if = { key, op, value } — key: AYNI şemadaki başka bir
// alanın key'i (kendisinden önce tanımlı olmalı, admin editörü sadece
// önceki alanları listeler). op: "eq"/"neq" (value tek bir ham değer) |
// "in" (value dizi — actual da dizi ise (checkbox/cascade-kademe) kesişim
// aranır) | "truthy"/"falsy" (value YOK — toggle/checkbox "işaretli(değil)"
// için). visible_if tanımsızsa alan HER ZAMAN görünür (geriye dönük
// uyumluluk — mevcut hiçbir kategori bundan etkilenmez). Koşul
// sağlanmıyorsa alan hiç render edilmez VE dynamicFieldHasValue tabanlı
// zorunluluk/tamamlanma sayaçlarına (GenericDemandPage.jsx/
// PortfolioCategoryFormPage.jsx) dahil edilmemesi ÇAĞIRANIN sorumluluğunda
// — bu yüzden o sayfalar da statSchema'yı bu fonksiyonla filtrelemeli.
export function isFieldVisible(field, values) {
    const cond = field.visible_if
    if (!cond || !cond.key) return true
    const actual = values?.[cond.key]
    const op = cond.op || "eq"
    if (op === "truthy") return Array.isArray(actual) ? actual.length > 0 : !!actual
    if (op === "falsy") return Array.isArray(actual) ? actual.length === 0 : !actual
    if (op === "in") {
        const wanted = Array.isArray(cond.value) ? cond.value : [cond.value]
        return Array.isArray(actual) ? actual.some(v => wanted.includes(v)) : wanted.includes(actual)
    }
    if (op === "neq") return actual !== cond.value
    return actual === cond.value // "eq" (varsayılan)
}

// "7 Ağu 2026" biçiminde kısa TR tarih gösterimi — description/otomatik
// başlık üretiminde (bkz. describeDynamicFieldValue) kullanılıyor, diğer
// sayfalardaki (DashboardPage.jsx, NotificationsPage.jsx vb.) AYNI
// toLocaleDateString("tr-TR", {day,month}) kalıbıyla tutarlı.
function formatTrDateShort(dateStr) {
    if (!dateStr) return ""
    const d = new Date(dateStr)
    if (Number.isNaN(d.getTime())) return String(dateStr)
    return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short", year: "numeric" })
}

// Bir alanın DOLU değerini kısa, okunur bir metne çevirir (ör. cascade
// { il: "İstanbul", ilçe: "Kadıköy" } -> "İstanbul / Kadıköy") — otomatik
// talep başlığı/açıklaması üretiminde (bkz. buildAutoTitleDescription,
// GenericDemandPage.jsx) kullanılıyor. Alan boşsa/anlamsızsa null döner.
// divider/file/system_* tipleri BİLEREK hiç metne çevrilmez — bunlar ya
// gerçek bir "özellik" değil (divider) ya da zaten kendi başlarına
// başlık/açıklama alanı (system_title/system_description, dairesel
// bağımlılığı önlemek için) ya da metne dökülemez ikili veri (file).
export function describeDynamicFieldValue(field, val) {
    if (val === undefined || val === null || val === "") return null
    const skip = ["divider", "info_text", "file", "system_budget", "system_duration", "system_title", "system_description", "system_price"]
    if (skip.includes(field.type)) return null

    if (field.type === "checkbox" || field.type === "multiselect") {
        // Saklanan değer artık (value/label ayrımından sonra) bir SABİT KOD
        // olabilir ("2_el_arac" gibi) — ekrana kodu değil, o kodun O ANKİ
        // etiketini basıyoruz (bkz. optionUtils.js). Eşleşme bulunamazsa
        // (ör. seçenek admin panelden tamamen silinmiş) ham değer olduğu
        // gibi gösterilir — sessizce kaybolmasındansa.
        if (!Array.isArray(val) || !val.length) return null
        const opts = normalizeOptions(field.options)
        return val.map(v => opts.find(o => o.value === v)?.label ?? v).join(", ")
    }
    if (field.type === "equipment_groups") {
        return Array.isArray(val) && val.length ? val.join(", ") : null
    }
    if (field.type === "toggle") {
        return val ? field.label : null
    }
    if (field.type === "cascade") {
        if (!val || typeof val !== "object") return null
        // Tek seçenekli otomatik kademe (ör. kategoriden gelen "Otomobil")
        // ve "Farketmez / Belirtilmemiş" gibi tercih-yok değerleri gösterilmez.
        const isAuto = l => l.source?.type !== "api" && Array.isArray(l.source?.options) && l.source.options.length === 1
        const isAny = v => typeof v === "string" && /^farketmez/i.test(v.trim())
        const parts = (field.levels || [])
            .filter(lvl => !isAuto(lvl))
            .map(lvl => Array.isArray(val[lvl.key]) ? val[lvl.key].filter(v => !isAny(v)) : (isAny(val[lvl.key]) ? null : val[lvl.key]))
            .filter(v => (Array.isArray(v) ? v.length : v))
            .map(v => Array.isArray(v) ? v.join(", ") : v)
        return parts.length ? parts.join(" / ") : null
    }
    if (field.type === "component_status") {
        if (!val || typeof val !== "object") return null
        const statuses = field.statuses || []
        const defaultVal = statuses[0]?.value
        const parts = (field.parts || [])
            .filter(p => val[p.key] && val[p.key] !== defaultVal)
            .map(p => {
                const st = statuses.find(s => s.value === val[p.key])
                return `${p.label}: ${st?.label || val[p.key]}`
            })
        return parts.length ? parts.join(", ") : null
    }
    if (field.type === "date_range") {
        if (!val?.start || !val?.end) return null
        return `${formatTrDateShort(val.start)} – ${formatTrDateShort(val.end)}`
    }
    if (field.type === "date") {
        return formatTrDateShort(val)
    }
    if (field.type === "phone") {
        return formatTRPhone(val) || null
    }
    if (field.type === "number") {
        const num = Number(val)
        if (!Number.isFinite(num)) return null
        return field.number_format === "currency"
            ? `${num.toLocaleString("tr-TR")} ${field.currency_symbol || "₺"}`
            : String(val)
    }
    if (field.type === "select" || field.type === "radio") {
        // Saklanan değer artık sabit bir kod olabilir — o kodun O ANKİ
        // etiketini bul (bkz. checkbox/multiselect dalındaki AYNI not).
        const opts = normalizeOptions(field.options)
        return opts.find(o => o.value === val)?.label ?? String(val).trim() ?? null
    }
    // text/textarea/email/url/time — değer zaten okunur bir metin.
    return String(val).trim() || null
}

// Kategori adı + doldurulmuş form alanlarından otomatik bir talep başlığı
// ve açıklaması üretir — GenericDemandPage.jsx bunu kullanıcı elle
// düzenlemediği SÜRECE (bkz. titleTouched/descTouched state'i) her alan
// değişikliğinde yeniden çağırıp Talep Başlığı/Açıklama kutularını
// canlı doldurur. Kullanıcı bir kez elle değiştirdiğinde bu otomatik
// doldurma o alan için durur — üretilen değer sadece bir "akıllı
// varsayılan", zorunlu/tek seçenek değil.
// Doldurulmuş alanları {label, text} çiftlerine çevirir — hem
// buildAutoTitleDescription (şablon-tabanlı, aşağıda) hem de "Başlık ve
// Açıklamayı AI ile Oluştur" butonu (bkz. vehicle/form.jsx, realestate/
// form.jsx, GenericDemandPage.jsx — backend'e AYNEN bu diziyi gönderirler,
// bkz. AiDemandTextGenerator) TARAFINDAN paylaşılan tek kaynak.
export function buildFeatureParts(schema, values) {
    const parts = []
    ;(schema || []).forEach(field => {
        const text = describeDynamicFieldValue(field, values?.[field.key])
        if (text) parts.push({ label: field.label, text })
    })
    return parts
}

// ── Akıllı başlık (2026-10-13) ──────────────────────────────────────
// Eskiden başlık "ilk 3 alan, virgülle + — Kategori Talebi" idi ("2. El Araç,
// Otomobil / Hyundai / i20 / 2026 / Farketmez — Otomobil Talebi"). Yapay zeka
// (Gemini) yoğunken 503 verdiği için başlık çoğu zaman bu haliyle kalıyordu.
// Artık bilinen alanlardan doğal bir cümle kuruluyor; AI isteğe bağlı bir
// iyileştirme, başarısız olursa bu başlık kalır.
//   Vasıta: "2023 BMW 3 Serisi 320d xDrive Benzinli Otomatik Arıyorum"
//   Emlak : "Onikişubat Mimar Sinan'da Satılık 5+1 Daire Arıyorum"
const TITLE_MAX = 90
const isUnset = t => !t || /farketmez|belirtilmemiş|fark etmez/i.test(t)

function fieldText(schema, values, key) {
    const field = (schema || []).find(f => f.key === key)
    const raw = values?.[key]
    if (field) {
        const t = describeDynamicFieldValue(field, raw)
        if (t) return t
    }
    if (raw === undefined || raw === null || raw === "" || typeof raw === "object" || typeof raw === "boolean") return null
    // Şemada olmayan kod değerleri: "5_1" → "5+1", "benzin" → "Benzin".
    const str = String(raw).replace(/^(\d+)_(\d+)$/, "$1+$2").replace(/_/g, " ")
    return str.charAt(0).toLocaleUpperCase("tr-TR") + str.slice(1)
}

// Başlık uzunsa en az önemli parçalardan başlayarak at (öncelik küçük = önce gider).
function fitTitle(bits, suffix) {
    let list = bits.filter(b => b.text)
    const build = () => [...list.map(b => b.text), suffix].filter(Boolean).join(" ").replace(/\s+/g, " ").trim()
    while (build().length > TITLE_MAX && list.some(b => b.drop)) {
        const victim = list.filter(b => b.drop).sort((a, b) => a.drop - b.drop)[0]
        list = list.filter(b => b !== victim)
    }
    const t = build()
    return t.length > TITLE_MAX ? t.slice(0, TITLE_MAX - 1) + "…" : t
}

const FUEL_ADJ = { benzin: "Benzinli", dizel: "Dizel", hibrit: "Hibrit", elektrik: "Elektrikli", elektrikli: "Elektrikli", lpg: "LPG'li", "benzin & lpg": "Benzin & LPG'li" }

function vehicleTitle(schema, v, suffix = "Arıyorum") {
    const mmd = v.marka_model_donanim && typeof v.marka_model_donanim === "object" ? v.marka_model_donanim : {}
    const marka = v.marka || mmd.marka
    const model = v.model || mmd.model
    const yil = v.yil || mmd.yil
    let versiyon = v.versiyon || mmd.donanim
    if (Array.isArray(versiyon)) versiyon = versiyon.length === 1 ? versiyon[0] : null
    const fuelRaw = fieldText(schema, v, "yakit")
    const fuel = fuelRaw ? (FUEL_ADJ[fuelRaw.toLocaleLowerCase("tr-TR")] || fuelRaw) : null
    const kateg = fieldText(schema, v, "arac_kateg")
    return fitTitle([
        { text: kateg && /s[ıi]f[ıi]r/i.test(kateg) ? "Sıfır" : kateg && /kiral/i.test(kateg) ? "Kiralık" : null, drop: 4 },
        { text: Array.isArray(yil) ? null : yil },
        { text: marka },
        { text: model },
        { text: isUnset(versiyon) ? null : versiyon, drop: 3 },
        { text: isUnset(fuel) ? null : fuel, drop: 2 },
        { text: isUnset(fieldText(schema, v, "vites")) ? null : fieldText(schema, v, "vites"), drop: 1 },
    ], suffix)
}

function realEstateTitle(schema, v, categoryName, pathNames, suffix = "Arıyorum") {
    const konum = v.konum && typeof v.konum === "object" ? v.konum : {}
    const ilce = v.ilce || konum.ilce
    const il = v.il || konum.il
    const mahalleler = v.mahalleler || konum.mahalleler || []
    const mah = Array.isArray(mahalleler) && mahalleler.length === 1 ? mahalleler[0] : null
    // "Onikişubat Mimar Sinan'da" / "Onikişubat'ta" / "Konya'da" — ek son kelimeye.
    const placeWords = [ilce || il, mah].filter(Boolean)
    const place = placeWords.length ? [...placeWords.slice(0, -1), locative(placeWords[placeWords.length - 1])].join(" ") : null
    const names = pathNames || []
    const islem = names.find(n => /^(satılık|kiralık|günlük kiralık|devren)/i.test(n))
        || fieldText(schema, v, "islem_tipi")
    const oda = fieldText(schema, v, "oda_sayisi")
    const min = v.min_metrekare, max = v.max_metrekare
    const m2 = categoryName && /arsa|tarla/i.test(categoryName) && (min || max)
        ? `${min && max ? `${min}-${max}` : min ? `${min}+` : `en fazla ${max}`} m²` : null
    const imar = fieldText(schema, v, "imar_durumu")
    return fitTitle([
        { text: place, drop: 2 },
        { text: islem && !(categoryName || "").toLocaleLowerCase("tr-TR").includes(islem.toLocaleLowerCase("tr-TR")) ? islem : null },
        { text: isUnset(oda) ? null : oda, drop: 3 },
        { text: m2, drop: 3 },
        { text: imar && !isUnset(imar) ? `${imar} İmarlı` : null, drop: 1 },
        { text: categoryName },
    ], suffix)
}

// opts.suffix: talep "Arıyorum" (varsayılan); portföy/satıcı ilanında "" (2026-10-15).
export function buildSmartTitle(categoryName, schema, values, pathNames, opts = {}) {
    const suffix = opts.suffix ?? "Arıyorum"
    const v = values || {}
    const names = (pathNames || []).map(n => String(n))
    const inPath = re => names.some(n => re.test(n)) || re.test(categoryName || "")
    if (v.marka || v.marka_model_donanim?.marka || inPath(/vasıta|araç|otomobil/i)) {
        if (v.marka || v.marka_model_donanim?.marka) return vehicleTitle(schema, v, suffix)
    }
    if (v.oda_sayisi || v.konum || v.imar_durumu || inPath(/emlak|gayrimenkul|konut|daire|arsa/i)) {
        return realEstateTitle(schema, v, categoryName, names, suffix)
    }
    return null
}

export function buildAutoTitleDescription(categoryName, schema, values, pathNames) {
    const parts = buildFeatureParts(schema, values)

    if (!categoryName) return { title: "", description: "" }
    if (!parts.length) return { title: `${categoryName} Arıyorum`, description: "" }

    const smart = buildSmartTitle(categoryName, schema, values, pathNames)

    // Başlığa sadece ilk birkaç anlamlı değer eklenir (kısa/okunur kalsın
    // diye) — sayısal/tarihsel alanlarda etiket de eklenir (tek başına
    // "3" ya da "7 Ağu 2026" anlamsız kalır), select/cascade gibi zaten
    // kendini açıklayan alanlarda sadece değer yazılır.
    const needsLabel = new Set(["number", "date", "date_range", "time"])
    const titleBits = parts.slice(0, 3).map(p => {
        const field = schema.find(f => f.label === p.label)
        return needsLabel.has(field?.type) ? `${p.label}: ${p.text}` : p.text
    })
    let title = smart || `${categoryName} Arıyorum: ${titleBits.join(", ")}`
    if (title.length > 100) title = title.slice(0, 97) + "…"

    const description = `${categoryName} arıyorum:\n` + parts.map(p => `• ${p.label}: ${p.text}`).join("\n")

    return { title, description }
}

// İlan Başlığı Şablonu — admin panelinde (TitleTemplateEditor.jsx) seçilen
// alanlardan SIRAYLA ve prefix/suffix ile bir başlık üretir. buildAutoTitleDescription'ın
// "ilk birkaç doldurulmuş alanı otomatik seç" mantığının YERİNE, admin'in
// BİLEREK seçtiği alanları kullanır — bkz. backend DynamicForm model
// dokümanı / 2026_08_10_110000_add_title_template_to_dynamic_forms_table.php.
//
// template boşsa (fields tanımsız/boş) ya da seçilen alanların HİÇBİRİ
// henüz doldurulmamışsa null döner — çağıran taraf (GenericDemandPage.jsx/
// vehicle/index.jsx/realestate/index.jsx) bu durumda eski otomatik
// davranışa (buildAutoTitleDescription) düşer, böylece kullanıcı formu
// doldururken başlık kutusu asla boş kalmaz.
// Bir cascade kademesinin (ör. Yıl, Donanım) TEK BAŞINA değerini kısa bir
// metne çevirir — describeDynamicFieldValue'nun cascade dalıyla AYNI
// mantık (diziyse ", " ile birleştir), ama SADECE o kademe için, tüm
// kademeleri " / " ile birleştirmeden (bkz. buildTitleFromTemplate'teki
// "alanKey::kademeKey" ayrıştırması, 2026-08-15 Gökay isteği).
function describeCascadeLevelValue(val) {
    if (val === undefined || val === null || val === "") return null
    if (Array.isArray(val)) return val.length ? val.join(", ") : null
    return String(val)
}

export function buildTitleFromTemplate(template, schema, values) {
    const fieldKeys = template?.fields
    if (!fieldKeys?.length) return null

    const parts = fieldKeys
        .map(key => {
            // "alanKey" (düz alan) ya da "alanKey::kademeKey" (bir cascade'in
            // TEK bir kademesi, bkz. admin TitleTemplateEditor.jsx
            // expandTitleTemplateOptions — Yıl/Donanım gibi çoklu seçim
            // kademelerini tüm cascade'i kalabalıklaştırmadan başlığa
            // eklemeyi sağlar).
            const [fieldKey, levelKey] = key.split("::")
            const field = (schema || []).find(f => f.key === fieldKey)
            if (!field) return null
            if (levelKey) {
                if (field.type !== "cascade") return null
                const cascadeVal = values?.[field.key]
                const levelVal = cascadeVal && typeof cascadeVal === "object" ? cascadeVal[levelKey] : undefined
                return describeCascadeLevelValue(levelVal)
            }
            return describeDynamicFieldValue(field, values?.[field.key])
        })
        .filter(Boolean)

    if (!parts.length) return null

    const bits = [template.prefix, parts.join(" "), template.suffix]
        .map(s => (s || "").trim())
        .filter(Boolean)
    return bits.join(" ")
}

// "cascade" alanları (Marka→Model→Donanım, İl→İlçe→Mahalle gibi) değerlerini
// KENDİ iç içe objesinde tutar (values[field.key] = {levelKey: seçilenDeğer}).
// Bazı backend tüketiciler (PortfolioMatcher marka/model/emlak eşleştirmesi,
// bölge/il-ilçe eşleştirmesi) hâlâ DÜZ üst seviye "features" anahtarı okuyor
// — eskiden bu köprü her talep sayfasının kendi elle yazdığı buildFeatures()
// fonksiyonunda kurulurdu (bkz. vehicle/index.jsx, realestate/index.jsx).
// Artık bu köprü admin panelden (bkz. admin CascadeLevelsEditor.jsx
// "Düz Alana da Yaz") KODSUZ kurulabiliyor — bir kademenin flatten_key'i
// doluysa, o kademenin seçili değeri submit'te AYRICA düz bir "features"
// anahtarı olarak da yazılır (iç içe obje SİLİNMEZ, sadece yanına eklenir).
// Dönüş: SADECE flatten edilen ek anahtarları içeren bir obje (values'un
// kendisi DEĞİL) — çağıran taraf {...values, ...flattenCascadeFeatures(...)}
// şeklinde birleştirir (bkz. useDemandForm.js submit()).
// Kategori ağacında slug'a göre kategoriyi arar (sınırsız derinlik, kök DAHİL
// — sadece yaprak değil). Eskiden GenericDemandPage.jsx'te YEREL (dosyaya
// özel) bir fonksiyondu; PortfolioCategoryFormPage.jsx da (Faz 2 — kök
// kategorisi olan kategorilerde sayfa içi alt kategori seçimi) AYNI arama
// mantığına ihtiyaç duyunca buraya (paylaşılan yardımcı fonksiyonların
// yanına) taşındı.
export function findCategoryBySlug(nodes, slug) {
    for (const node of nodes) {
        if (node.slug === slug) return node
        if (node.children?.length) {
            const found = findCategoryBySlug(node.children, slug)
            if (found) return found
        }
    }
    return null
}

export function flattenCascadeFeatures(schema, values) {
    const out = {}
    for (const field of schema || []) {
        if (field.type !== "cascade") continue
        const val = values?.[field.key]
        if (!val || typeof val !== "object") continue
        for (const level of field.levels || []) {
            if (!level.flatten_key) continue
            const levelVal = val[level.key]
            if (levelVal === undefined) continue
            out[level.flatten_key] = levelVal
        }
    }
    return out
}

// Alan etiketinin yanındaki (?) yardım balonu — eskiden native `title`
// niteliğine güveniyordu (fareyle üzerine gelip GECİKMELİ görünen, dokunmatik
// cihazlarda HİÇ görünmeyen tarayıcı tooltip'i) — bu yüzden admin'in
// yazdığı açıklamalar pratikte "görünmüyor" gibi algılanıyordu. Artık kendi
// çizdiğimiz, hover VE tıklamayla açılıp kapanan (dokunmatik uyumlu) koyu
// bir balon — bkz. CheckboxMultiSelect'teki aynı "kendi bileşenimiz" felsefesi.
function HelpIcon({ text }) {
    const [open, setOpen] = useState(false)
    if (!text) return null
    return (
        <span
            className="relative inline-flex flex-shrink-0"
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
        >
            <button
                type="button"
                onClick={e => { e.preventDefault(); e.stopPropagation(); setOpen(o => !o) }}
                aria-label="Açıklamayı göster"
                aria-expanded={open}
                className="p-1.5 -m-1.5 rounded-full text-gray-300 hover:text-purple-500 cursor-help outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40"
            >
                <Info size={12} />
            </button>
            {open && (
                <span className="absolute z-30 left-1/2 -translate-x-1/2 bottom-full mb-1.5 w-max max-w-[220px] px-2.5 py-1.5 rounded-md bg-gray-900 text-white text-meta font-medium leading-snug shadow-lg normal-case tracking-normal">
                    {text}
                    <span className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-4 border-transparent border-t-gray-900" />
                </span>
            )}
        </span>
    )
}

// 2026-11-28, Gökay: etiket ikonları tutarlı olsun — form ayarlarında kimi alanda ikon var kimisinde yok
// (Fiyat/Bütçe ikonlu, Başlık/Açıklama ikonsuz). Kural: ikon yalnızca grup başlığı gibi davranan
// alanlarda (marka-model kademesi, dosya/fotoğraf, hasar haritası, donanım grupları) gösterilir.
const ICON_TYPES = ["cascade", "file", "component_status", "equipment_groups"]
const labelIcon = field => (ICON_TYPES.includes(field.type) ? field.icon : null)

function FieldLabel({ label, required, icon, helpText, style, htmlFor }) {
    const Icon = icon ? fieldIconComponent(icon) : null
    return (
        <label htmlFor={htmlFor} className={`flex items-center gap-1.5 text-[13px] font-semibold text-[#41475d] ${htmlFor ? "cursor-pointer" : ""}`} style={style}>
            {Icon && (
                <Suspense fallback={null}>
                    <Icon size={12} className="text-gray-400 flex-shrink-0" />
                </Suspense>
            )}
            <span>{label}{required && <span className="text-red-500 ml-0.5">*</span>}</span>
            <HelpIcon text={helpText} />
        </label>
    )
}

// TR telefon — başında sıfır OLMADAN, "(344) 215 63 99" şeklinde 3-3-2-2
// gruplu gösterim. Ham değer (values[field.key]) her zaman baştaki sıfır
// atılmış, en fazla 10 haneli SADE rakam dizisi olarak saklanır — parantez/
// boşluklar sadece EKRANDA gösterilir (admin FormBuilderCanvas.jsx'teki
// AYNI iki fonksiyon).
function sanitizeTRPhoneDigits(input) {
    let d = input.replace(/[^0-9]/g, "")
    if (d.startsWith("0")) d = d.slice(1)
    return d.slice(0, 10)
}
function formatTRPhone(d) {
    if (!d) return ""
    let out = "(" + d.slice(0, 3)
    if (d.length >= 3) out += ")"
    if (d.length > 3) out += " " + d.slice(3, 6)
    if (d.length > 6) out += " " + d.slice(6, 8)
    if (d.length > 8) out += " " + d.slice(8, 10)
    return out
}

// 2026-09-29, Gökay: "talep sayfasındaki formlar, fontlar ... anasayfa ile
// bütünlük içinde olsun" — bu dosyanın ORTAK görsel dili Anasayfa'ya
// (DemandRow.jsx, BuyIntentMenu.jsx, kategori sekmeleri) göre sadeleştirildi
// ve bu bileşeni kullanan TÜM talep/portföy formlarına yansıyor:
//   - Etiketler: 9px BÜYÜK HARF + geniş aralık → 12px normal, semibold gray-700.
//   - Inputlar: gri dolgulu 12px → beyaz, 13px, rounded-md, gray-300 çerçeve,
//     odakta mor çerçeve + yumuşak halka.
//   - Seçim butonları (radio/checkbox/süre): 10px kalın → 12px medium;
//     seçili mor dolu, seçili değil beyaz + gri çerçeve (mor hover yok).
//   - Adım çubuğu: yeşil "geçildi" → açık mor tik (tek vurgu rengi);
//     İleri/Geri: gradyan + BÜYÜK HARF → Anasayfa'daki düz purple-700 buton.
//   - Hata metinleri 10px kalın → 11px; erişilebilirlik için aria-pressed/
//     role=switch/aria-current eklendi.
//   - Aynı gün Gökay: "form elemanları biraz daha küçük olabilir, tasarıma
//     uygun ölçekte puntoları biraz küçültelim" — bir kademe küçültüldü:
//     etiket 12→11.5px, input 13→12px (py-2.5→py-2), seçim butonları
//     12→11.5px, adım dairesi 24→22px, İleri/Geri 13→12px, toggle 36→32px,
//     alanlar arası dikey boşluk gap-y-6→gap-y-5.
//   - Aynı gün Gökay: "form elemanları arasındaki boşlukları erişilebilirlik
//     standartlarında ayarla" — yazı boyutları AYNI, sadece aralık/tıklama
//     alanları: WCAG 2.5.8 (hedef ≥ 24×24px) için aç/kapa (32×18 → 38×24
//     tıklama alanı), yardım (i) ikonu (12 → 24px), seçili etiket kaldır (×)
//     (≈13 → 24px); inputlar min 40px, seçim butonları min 32px ve aralarında
//     8px; etiket–alan arası 4 → 6px (seçim gruplarında 8px) — etiket kendi
//     alanına, alanlar arası boşluktan (20px) belirgin şekilde daha yakın
//     (WCAG 1.3.1 görsel ilişki). Aç/kapa ve × butonlarına erişilebilir ad.
// 2026-12-03, Gökay: sade form elemanları (mobil talep formuyla aynı dil) — beyaz zemin, ince gri çerçeve,
// 44px yükseklik; odakta siyah çerçeve + sarı halka, hatada kırmızı çerçeve.
function fieldInputClass(hasError) {
    return `w-full min-h-[44px] px-3.5 py-2.5 bg-white border text-body text-gray-900 rounded-lg outline-none transition-colors placeholder:text-gray-500 ${
        hasError ? "border-red-500 border-2 focus:ring-2 focus:ring-red-500/20" : "border-[#d6dbe3] hover:border-gray-400 focus:border-ink focus:ring-2 focus:ring-brand/60"
    }`
}

// 2–3 kısa seçenek: gri iz üstünde beyaz seçili parça
function SegmentGroup({ label, options, value, onPick }) {
    return (
        <div role="radiogroup" aria-label={label} className="flex rounded-lg bg-[#e4e7ec] p-[3px]">
            {options.map(o => {
                const on = value === o.value
                return (
                    <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => onPick(o.value)}
                            className={`flex-1 min-h-[40px] px-2 rounded-md text-body transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink ${on ? "bg-white shadow-sm font-bold text-ink" : "font-medium text-[#41475d] hover:text-ink"}`}>
                        {o.label}
                    </button>
                )
            })}
        </div>
    )
}

// 4 seçenek: beyaz kart içinde radyo listesi
function RadioList({ label, options, value, onPick }) {
    return (
        <div role="radiogroup" aria-label={label} className="rounded-lg border border-[#d6dbe3] bg-white overflow-hidden">
            {options.map((o, i) => {
                const on = value === o.value
                return (
                    <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => onPick(o.value)}
                            className={`w-full flex items-center gap-3 min-h-[44px] px-3.5 text-left text-body outline-none hover:bg-gray-50 focus-visible:bg-gray-100 ${i > 0 ? "border-t border-[#eef0f3]" : ""} ${on ? "font-semibold text-ink" : "text-gray-800"}`}>
                        <span className={`w-5 h-5 rounded-full shrink-0 ${on ? "border-[6px] border-ink" : "border-2 border-[#9aa1ad]"}`} aria-hidden="true" />
                        {o.label}
                    </button>
                )
            })}
        </div>
    )
}

// Seçim alanı görünümü (mobil ile aynı kural): 2–3 kısa seçenek → segment · 4 → radyo listesi · fazlası → açılır liste
function choiceMode(options) {
    if (options.length <= 3 && options.every(o => String(o.label).length <= 12)) return "segment"
    if (options.length <= 4) return "radio"
    return "select"
}

// options: normalizeOptions() ile geçirilmiş [{value,label}] listesi —
// isSelected/onToggle çağıranın verdiği KARŞILAŞTIRMA/YAZMA birimi
// value'dur (opt.value), ekranda görünen opt.label'dır.
function ChipGroup({ options, isSelected, onToggle }) {
    return (
        <div className="flex flex-wrap gap-2">
            {options.map(o => {
                const sel = isSelected(o.value)
                return (
                    <button key={o.value} type="button" onClick={() => onToggle(o.value)}
                            aria-pressed={sel}
                            className={`min-h-[32px] px-3 py-1.5 rounded-md text-meta font-medium border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40 ${
                                sel ? "bg-brand text-ink border-brand-hover"
                                    : "bg-white text-gray-700 border-gray-300 hover:border-gray-400 hover:bg-gray-50"
                            }`}>
                        {o.label}
                    </button>
                )
            })}
        </div>
    )
}

// Statik kaynaklı bir kademenin, verilen üst değere göre seçeneklerini
// [{value,label}] çiftlerine çevirir — admin FormBuilderCanvas'taki
// CascadeLevelsEditor > StaticOptionsEditor ile AYNI sözleşme: kök kademe
// düz bir dizi, alt kademeler {üstDeğer: [...]} şeklinde bir harita.
// Statik kaynaklı bir kademenin, verilen üst değere göre seçeneklerini
// [{value,label}] çiftlerine çevirir. `source.options` bir DİZİ ise (ör.
// Yıl — üst değerden BAĞIMSIZ, sabit bir liste) kademenin pozisyonundan
// (kök mü değil mi) bağımsız olarak HER ZAMAN aynı düz listeyi döner —
// eskiden bu sadece kök kademede (parentValue === undefined) çalışıyordu,
// index>0'daki bir DİZİ kaynak sessizce boş dönerdi (Gökay'ın isteğiyle
// eklenen Model→Yıl→Donanım sıralamasında Yıl kademesi tam bu duruma
// düşüyordu, bkz. 2026-08-12). `source.options` bir NESNE ise (ör. Model→
// Donanım, üst değere göre GRUPLANMIŞ liste, {"208":[...],"308":[...]})
// üst değere göre arama yapılır — bu davranış DEĞİŞMEDİ.
// 2026-08-25 DÜZELTME, Gökay: "marka model ve donanım yıl seçiminden sonra
// donanım kısmı çalışmıyor" — Yıl kademesi sonradan Model ile Donanım
// arasına eklendiğinde (bkz. backend restructureVehicleCascadeAddYilLevel
// migration'ı) Donanım'ın statik seçenek haritası HÂLÂ Model ADINA göre
// anahtarlı bırakıldı (ör. {"208":[...],"A3":[...]}) — ama bu fonksiyon
// SADECE "bir önceki kademe"nin (artık Yıl) değerine bakıyordu, o değer
// haritada hiç anahtar olarak bulunmadığı için Donanım her zaman boş
// dönüyordu. Artık TEK bir atanın değil, en yakından en uzağa TÜM
// ataların değerlerine bakılıyor — haritanın anahtarlarından biriyle
// eşleşen İLK ata bulunur (normal 2 kademeli senaryolarda bu zaten "bir
// önceki kademe" ile aynı sonucu verir, davranış değişmez). Yıl gibi
// araya sonradan eklenen, haritada hiç anahtarı olmayan bir kademe
// böylece sessizce atlanmış olur.
function cascadeStaticOptionsFor(level, ancestorValues) {
    const src = level.source?.options
    if (Array.isArray(src)) {
        return src.map(v => ({ value: v, label: v }))
    }
    const map = src && typeof src === "object" ? src : {}
    for (let i = ancestorValues.length - 1; i >= 0; i--) {
        const candidate = ancestorValues[i]
        if (candidate !== undefined && candidate !== "" && Object.prototype.hasOwnProperty.call(map, candidate)) {
            return (map[candidate] || []).map(v => ({ value: v, label: v }))
        }
    }
    return []
}

// Çoklu seçim kademeleri (ör. Mahalle) için — eski native <select multiple>
// (ctrl+tıkla seç, hep açık, kaç seçenek sığdığı belli olmayan) yerine, tek
// satırlık bir "select list" görünümü: tıklayınca açılan bir panelde her
// seçenek bir CHECKBOX satırı. Kapalıyken seçili olanlar özetlenir (admin
// CascadePreview.jsx'teki AYNI bileşenin canlı form karşılığı).
function CheckboxMultiSelect({ options, value, onChange, disabled, loading, placeholder = "Seçin..." }) {
    const [open, setOpen] = useState(false)
    const ref = useRef(null)
    const btnRef = useRef(null)
    const panelRef = useRef(null)
    // 2026-12-02 (Gökay: "mahalle seçimi ilgili divin içinde kalıyor, altında kalıyor"): liste artık kartın
    // içinde absolute değil, body'ye portal ile fixed konumda açılıyor — üst kartların overflow'u kesemez.
    // Altta yer yoksa yukarı açılır; kaydırma/yeniden boyutlandırmada butonu izler.
    const [pos, setPos] = useState(null)
    // 2026-12-02: uzun listelerde (ör. 141 mahalle) üstte arama kutusu
    const [q, setQ] = useState("")
    const searchable = options.length > 10

    useEffect(() => {
        if (!open) return
        setQ("")
        const place = () => {
            const r = btnRef.current?.getBoundingClientRect()
            if (!r) return
            const want = searchable ? 280 : 224, gap = 4
            const below = window.innerHeight - r.bottom - gap - 8
            const up = below < Math.min(want, 160) && r.top > below
            const maxH = Math.max(120, Math.min(want, up ? r.top - gap - 8 : below))
            setPos({ left: r.left, width: r.width, maxH, ...(up ? { bottom: window.innerHeight - r.top + gap } : { top: r.bottom + gap }) })
        }
        place()
        const handleClick = e => {
            if (ref.current?.contains(e.target) || panelRef.current?.contains(e.target)) return
            setOpen(false)
        }
        const handleKey = e => { if (e.key === "Escape") setOpen(false) }
        document.addEventListener("mousedown", handleClick)
        document.addEventListener("keydown", handleKey)
        window.addEventListener("scroll", place, true)
        window.addEventListener("resize", place)
        return () => {
            document.removeEventListener("mousedown", handleClick)
            document.removeEventListener("keydown", handleKey)
            window.removeEventListener("scroll", place, true)
            window.removeEventListener("resize", place)
        }
    }, [open])

    const arr = Array.isArray(value) ? value : []
    const toggle = v => onChange(arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v])

    const selectedLabels = options.filter(o => arr.includes(o.value)).map(o => o.label)
    const ql = q.trim().toLocaleLowerCase("tr-TR")
    const shown = ql ? options.filter(o => String(o.label).toLocaleLowerCase("tr-TR").includes(ql)) : options
    const summary = arr.length === 0
        ? (disabled ? placeholder : loading ? "Yükleniyor..." : "Seçin...")
        : selectedLabels.length <= 2
            ? selectedLabels.join(", ")
            : `${arr.length} seçili`

    return (
        <div ref={ref} className="relative">
            <button
                ref={btnRef}
                type="button"
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={() => setOpen(o => !o)}
                className={`flex items-center justify-between text-left ${fieldInputClass(false)} disabled:opacity-40 disabled:cursor-not-allowed ${disabled ? "" : "cursor-pointer"}`}
            >
                <span className={`truncate ${arr.length === 0 ? "text-gray-500" : "text-gray-700"}`}>{summary}</span>
                {loading ? <Loader2 size={11} className="text-gray-400 animate-spin flex-shrink-0 ml-2" /> : <ChevronDown size={11} className="text-gray-400 flex-shrink-0 ml-2" />}
            </button>
            {open && !disabled && pos && createPortal(
                <div ref={panelRef} role="listbox" aria-multiselectable="true"
                     style={{ position: "fixed", left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH }}
                     className="z-[60] flex flex-col bg-white border border-gray-200 rounded-md shadow-lg">
                    {searchable && (
                        <div className="p-2 border-b border-gray-100 shrink-0">
                            <input type="search" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Ara..."
                                   aria-label="Seçeneklerde ara"
                                   className="w-full h-9 px-2.5 bg-white border border-gray-300 hover:border-gray-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 rounded-md text-meta text-gray-900 outline-none placeholder:text-gray-400" />
                        </div>
                    )}
                    <div className="overflow-y-auto py-1 min-h-0">
                    {options.length === 0 && <p className="px-3 py-2 text-label text-gray-500">Seçenek yok</p>}
                    {shown.length === 0 && options.length > 0 && <p className="px-3 py-2 text-label text-gray-500">Sonuç yok</p>}
                    {shown.map(o => {
                        const checked = arr.includes(o.value)
                        return (
                            <label key={o.value} className="flex items-center gap-2.5 min-h-[36px] px-3 py-2 hover:bg-gray-50 cursor-pointer">
                                <input type="checkbox" checked={checked} onChange={() => toggle(o.value)} className="w-3.5 h-3.5 accent-purple-700 flex-shrink-0" />
                                <span className="text-meta text-gray-800 truncate">{o.label}</span>
                            </label>
                        )
                    })}
                    </div>
                </div>,
                document.body
            )}
            {arr.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                    {selectedLabels.map((label, i) => (
                        <span key={arr[i]} className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-full bg-purple-50 text-purple-700 text-meta font-medium">
                            {label}
                            <button type="button" onClick={() => toggle(arr[i])} aria-label={`${label} seçimini kaldır`}
                                    className="w-6 h-6 -my-1 -mr-1 flex items-center justify-center rounded-full hover:bg-purple-200 text-purple-500 hover:text-purple-700 transition-colors">
                                <X size={10} />
                            </button>
                        </span>
                    ))}
                </div>
            )}
        </div>
    )
}

// "cascade" (kademeli seçim, ör. Marka→Model→Donanım, İl→İlçe→Mahalle) —
// admin panelde tanımlanan levels[] sırasıyla N adet birbirine bağlı
// select render eder. Değer field.key altında TEK bir obje olarak tutulur:
// { [levelKey]: seçilenDeğer }. "api" kaynaklı kademeler üst kademe
// değiştikçe gerçek bir istek atar (bkz. admin CascadePreview — BİREBİR
// aynı fetch mantığı, aynı /car-brands vb. endpoint'lere bağlanabilir).
function CascadeField({ field, val, onChange, err }) {
    const levels = field.levels || []
    const value = val && typeof val === "object" ? val : {}
    const [apiOptions, setApiOptions] = useState({})
    const [apiLoading, setApiLoading] = useState({})
    // Bir kademenin son fetch'te kullandığı parametre seti + o fetch'in
    // "bilet"i (token) — 2026-08-15 düzeltmesi (Gökay: "Yıl'ı çoklu seçip
    // sonra Donanım'ı da çoklu seçince Marka/Model'in seçili değeri bir
    // anda boşalıyor"). Eskiden bu effect, HERHANGİ bir kademe değişince
    // (value'nun TAMAMI JSON.stringify ile karşılaştırılıyordu) TÜM api
    // kademelerini (Kategori/Marka/Model/Donanım) YENİDEN çekiyordu — Yıl/
    // Donanım artık çoklu seçim olduğu için art arda birkaç checkbox
    // tıklaması bile kısa sürede onlarca gereksiz istek tetikliyordu
    // (her tıklamada 4 kademe × fetch), bu da muhtemelen rate limit'e
    // takılıp Marka/Model'in listesini boşaltıyordu. Şimdi: (1) bir
    // kademe SADECE kendi gerçek atalarının değeri değiştiyse yeniden
    // çekilir (lastFetchKeyRef), (2) eskimiş (stale) bir yanıt — ör. hızlı
    // art arda tıklamada önceki isteğin SONRA dönmesi — artık görmezden
    // gelinir (fetchTokenRef).
    const lastFetchKeyRef = useRef({})
    const fetchTokenRef = useRef({})

    const parentValueFor = index => {
        if (index === 0) return undefined
        const prevKey = levels[index - 1]?.key
        const prevVal = value[prevKey]
        return Array.isArray(prevVal) ? prevVal[0] : prevVal
    }

    useEffect(() => {
        levels.forEach((level, index) => {
            if ((level.source?.type || "static") !== "api") return
            if (!level.source?.url) return
            const parentValue = parentValueFor(index)
            if (index > 0 && (parentValue === undefined || parentValue === "")) {
                lastFetchKeyRef.current[index] = null
                setApiOptions(prev => (prev[index]?.length ? { ...prev, [index]: [] } : prev))
                return
            }

            // Bu kademeden önceki TÜM kademelerin seçili değerleri, o
            // kademenin kendi "query_param"ıyla (boşsa key) query parametresi
            // olarak eklenir — /car-versions gibi birden fazla üst değer
            // isteyen (?brand=..&model=..) API'ler için gerekli.
            const params = {}
            for (let i = 0; i < index; i++) {
                const ancestor = levels[i]
                const ancestorRaw = value[ancestor.key]
                const ancestorVal = Array.isArray(ancestorRaw) ? ancestorRaw[0] : ancestorRaw
                const paramName = ancestor.query_param || ancestor.key
                if (paramName && ancestorVal !== undefined && ancestorVal !== "") params[paramName] = ancestorVal
            }

            // Bu kademenin fetch'ini belirleyen atalar GERÇEKTEN değişmediyse
            // (ör. sadece Yıl/Donanım checkbox'ı değişti, Marka'nın tek atası
            // olan Kategori aynı kaldıysa) hiç fetch etme.
            const fetchKey = JSON.stringify(params)
            if (lastFetchKeyRef.current[index] === fetchKey) return
            lastFetchKeyRef.current[index] = fetchKey

            const token = (fetchTokenRef.current[index] = (fetchTokenRef.current[index] || 0) + 1)
            setApiLoading(prev => ({ ...prev, [index]: true }))
            api.get(proxiedUrl(level.source.url), { params })
                .then(res => {
                    if (fetchTokenRef.current[index] !== token) return // eskimiş yanıt — yok say
                    const valueKey = level.source.value_key || "id"
                    const labelKey = level.source.label_key || "name"
                    const list = Array.isArray(res.data) ? res.data : (res.data?.data || [])
                    setApiOptions(prev => ({ ...prev, [index]: list.map(item => ({ value: item[valueKey], label: item[labelKey] })) }))
                })
                .catch(() => {
                    if (fetchTokenRef.current[index] !== token) return
                    setApiOptions(prev => ({ ...prev, [index]: [] }))
                })
                .finally(() => {
                    if (fetchTokenRef.current[index] === token) setApiLoading(prev => ({ ...prev, [index]: false }))
                })
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(levels), JSON.stringify(value)])

    // 2026-09-30: ilk kademe statik ve TEK seçenekliyse (ör. Vasıta › Otomobil
    // formunda "Araç Tipi: Otomobil") kendiliğinden seçilir — kullanıcı tek
    // seçenekli bir kutuyu elle seçmek zorunda kalmaz, marka listesi hemen yüklenir.
    const firstLevel = levels[0]
    const firstStaticOpts = firstLevel && (firstLevel.source?.type || "static") === "static" && !firstLevel.multiple
        ? cascadeStaticOptionsFor(firstLevel, [])
        : []
    const firstValue = firstLevel ? value[firstLevel.key] : undefined
    useEffect(() => {
        if (firstStaticOpts.length === 1 && (firstValue === undefined || firstValue === "")) {
            onChange(field.key, { ...value, [firstLevel.key]: firstStaticOpts[0].value })
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [field.key, firstStaticOpts.length, firstValue])

    if (!levels.length) return null

    const setLevelValue = (index, newVal) => {
        const next = { ...value, [levels[index].key]: newVal }
        levels.forEach((lvl, i) => { if (i > index) delete next[lvl.key] }) // kademeli sıfırlama
        onChange(field.key, next)
    }

    return (
        <div key={field.key} className="sm:col-span-2 flex flex-col gap-2 text-left">
            <div className="flex items-center gap-1.5">
                <Link2 size={12} className="text-gray-400 flex-shrink-0" />
                <span className="text-meta font-semibold text-gray-700">
                    {field.hidden_levels?.length ? levels.filter(l => !field.hidden_levels.includes(l.key)).map(l => l.label).join(" / ") : field.label}
                </span>
                {field.required && <span className="text-red-500 text-meta">*</span>}
                <HelpIcon text={field.help_text} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {levels.map((level, index) => {
                    // Seçim ekranında seçilmiş kademe (2026-10-15, SelectionSummary) — değeri
                    // korunur (alt kademelerin listesi buna göre gelir), sadece gösterilmez.
                    if ((field.hidden_levels || []).includes(level.key)) return null
                    const type = level.source?.type || "static"
                    const parentValue = parentValueFor(index)
                    const disabled = index > 0 && (parentValue === undefined || parentValue === "")
                    // Statik kaynaklı kademeler için TÜM önceki kademelerin
                    // değerleri (en yakından en uzağa) — bkz. yukarıdaki
                    // cascadeStaticOptionsFor notu. "disabled" hâlâ SADECE bir
                    // önceki kademeye bakıyor (kullanıcı akışı hep sırayla).
                    const ancestorValues = []
                    for (let i = 0; i < index; i++) {
                        const raw = value[levels[i].key]
                        ancestorValues.push(Array.isArray(raw) ? raw[0] : raw)
                    }
                    const options = type === "api" ? (apiOptions[index] || []) : cascadeStaticOptionsFor(level, ancestorValues)
                    const loading = !!apiLoading[index]
                    const levelVal = value[level.key]

                    if (level.multiple) {
                        return (
                            <div key={level.key} className={`flex flex-col gap-1.5 ${COL_SPAN_CLASSES[levelWidth(level)]}`}>
                                <label className="text-meta font-medium text-gray-500">{level.label}</label>
                                <CheckboxMultiSelect
                                    options={options}
                                    value={levelVal}
                                    onChange={v => setLevelValue(index, v)}
                                    disabled={disabled}
                                    loading={loading}
                                    placeholder="Önce üst kademeyi seç"
                                />
                            </div>
                        )
                    }

                    return (
                        <div key={level.key} className={`flex flex-col gap-1.5 ${COL_SPAN_CLASSES[levelWidth(level)]}`}>
                            <label className="text-meta font-medium text-gray-500">{level.label}</label>
                            <div className="relative">
                                <select aria-label={level.label} disabled={disabled} value={levelVal || ""}
                                        onChange={e => setLevelValue(index, e.target.value)}
                                        className={`appearance-none cursor-pointer ${fieldInputClass(false)} disabled:opacity-40 disabled:cursor-not-allowed`}>
                                    <option value="">{disabled ? "Önce üst kademeyi seç" : loading ? "Yükleniyor..." : "Seçin..."}</option>
                                    {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </select>
                                {loading ? (
                                    <Loader2 size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 animate-spin pointer-events-none" />
                                ) : (
                                    <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#41475d] pointer-events-none" />
                                )}
                            </div>
                        </div>
                    )
                })}
            </div>
            {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
        </div>
    )
}

// VehicleDamageSchema.jsx (components/portfolio/) ile AYNI görsel dil —
// araç kategorisinin kendi özel hasar sistemine BİLEREK DOKUNULMADI, bu
// BAŞKA kategoriler için admin'in serbestçe tanımladığı bir "parça/bileşen
// × durum" ızgarası. İlk durum seçeneği "varsayılan/sorunsuz" kabul edilir
// ve seçildiğinde objeden silinir — sadece farklı işaretlenen parçalar
// veriye yazılır (bkz. dynamicFieldHasValue).
// "border" sadece özet sayaç rozetlerinde (aşağıda) kullanılıyor — Tailwind
// JIT tarayıcısı çalışma anında birleştirilen class string'lerini (ör.
// `"border-" + renk`) TESPİT EDEMEDİĞİ için (bkz. admin FormPreviewModal.jsx
// AYNI not) her ton burada TAM, sabit bir class string olarak yazılı.
const COMPONENT_STATUS_PALETTE = [
    { color: "text-gray-500",    bg: "bg-gray-100",    dot: "bg-gray-400",    border: "border-gray-200"    },
    { color: "text-amber-700",   bg: "bg-amber-50",    dot: "bg-amber-400",   border: "border-amber-100"   },
    { color: "text-purple-700",  bg: "bg-purple-50",   dot: "bg-purple-600",  border: "border-purple-100"  },
    { color: "text-red-700",     bg: "bg-red-50",      dot: "bg-red-600",     border: "border-red-100"     },
    { color: "text-blue-700",    bg: "bg-blue-50",     dot: "bg-blue-600",    border: "border-blue-100"    },
    { color: "text-emerald-700", bg: "bg-emerald-50",  dot: "bg-emerald-600", border: "border-emerald-100" },
]

function ComponentStatusField({ field, val, onChange, err }) {
    const parts = field.parts || []
    const statuses = field.statuses || []
    const value = val && typeof val === "object" ? val : {}
    const durumlar = statuses.map((s, i) => ({ ...s, ...COMPONENT_STATUS_PALETTE[i % COMPONENT_STATUS_PALETTE.length] }))
    const defaultVal = statuses[0]?.value

    if (!parts.length || !statuses.length) return null

    const set = (key, v) => {
        const next = { ...value }
        if (v === defaultVal) delete next[key]
        else next[key] = v
        onChange(field.key, next)
    }

    // "Görsel Araç Haritası" modu — bkz. VehicleDamageMap.jsx dosya başı
    // notu (2026-08-16, Gökay'ın istediği, ui5-damage-selector-main
    // örneğinden esinlenen tıklanabilir araç diyagramı). Veri formatı ve
    // "set" fonksiyonu liste moduyla AYNI, sadece SUNUM farklı.
    if (field.display_mode === "visual_car") {
        return (
            <div key={field.key} className="sm:col-span-2 flex flex-col gap-2 text-left">
                <div className="flex items-center gap-1.5">
                    <Wrench size={11} className="text-amber-700 flex-shrink-0" />
                    <span className="text-label font-semibold text-amber-700">{field.label}</span>
                    {field.required && <span className="text-red-500 text-meta">*</span>}
                    <HelpIcon text={field.help_text} />
                </div>
                <VehicleDamageMap parts={parts} statuses={statuses} value={value} onSet={set} onResetAll={() => onChange(field.key, {})} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    return (
        <div key={field.key} className="sm:col-span-2 flex flex-col gap-2 text-left">
            <div className="flex items-center gap-1.5">
                <Wrench size={11} className="text-amber-700 flex-shrink-0" />
                <span className="text-label font-semibold text-amber-700">{field.label}</span>
                {field.required && <span className="text-red-500 text-meta">*</span>}
                <HelpIcon text={field.help_text} />
            </div>
            <div className="overflow-x-auto">
                <div className="grid gap-0 mb-1 min-w-fit" style={{ gridTemplateColumns: `1fr repeat(${durumlar.length}, 52px)` }}>
                    <div className="text-meta font-medium text-gray-500 pl-2 pb-1">Parça</div>
                    {durumlar.map(d => (
                        <div key={d.value} className="flex flex-col items-center gap-1 pb-1">
                            <div className={`w-2.5 h-2.5 rounded-full ${d.dot}`} />
                            <span className={`text-[10px] font-semibold text-center leading-tight ${d.color}`}>{d.label}</span>
                        </div>
                    ))}
                </div>
                <div className="flex flex-col gap-0.5">
                    {parts.map((p, i) => {
                        const current = value[p.key] || defaultVal
                        const aktif = durumlar.find(d => d.value === current) || durumlar[0]
                        return (
                            <div key={p.key} className={`grid items-center rounded-md py-1.5 transition-colors ${current !== defaultVal ? aktif.bg : i % 2 === 0 ? "bg-gray-50" : "bg-white"}`}
                                 style={{ gridTemplateColumns: `1fr repeat(${durumlar.length}, 52px)` }}>
                                <span className={`text-label font-bold pl-2 leading-tight ${current !== defaultVal ? aktif.color : "text-gray-700"}`}>{p.label}</span>
                                {durumlar.map(d => {
                                    const sel = current === d.value
                                    return (
                                        <div key={d.value} className="flex justify-center">
                                            <button type="button" onClick={() => set(p.key, d.value)}
                                                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${sel ? `${d.dot} border-transparent` : "bg-white border-gray-200 hover:border-gray-300"}`}>
                                                {sel && <div className="w-2 h-2 rounded-full bg-white" />}
                                            </button>
                                        </div>
                                    )
                                })}
                            </div>
                        )
                    })}
                </div>
            </div>
            {/* Özet sayaçlar — varsayılan (ilk/"sorunsuz") durum HARİÇ her
                durum için, kaç parçanın o durumda işaretlendiği. Eskiden bu
                sadece Vasıta'nın kendi elle kodlanmış hasar bileşeninde
                (VehicleDamageSchema.jsx) vardı — artık BURADA, jenerik alan
                tipinde olduğu için admin'in tanımladığı HERHANGİ bir
                component_status alanı (hasar ızgarası olsun olmasın) aynı
                özeti otomatik alır. */}
            {durumlar.slice(1).some(d => parts.some(p => value[p.key] === d.value)) && (
                <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100">
                    {durumlar.slice(1).map((d, i) => {
                        const count = parts.filter(p => value[p.key] === d.value).length
                        if (!count) return null
                        return (
                            <div key={d.value} className={`flex items-center gap-1.5 ${d.bg} border ${d.border} px-3 py-1.5 rounded-md`}>
                                <div className={`w-2 h-2 rounded-full ${d.dot}`} />
                                <span className={`text-label font-bold ${d.color}`}>{i + 2}. {d.label}: {count} parça</span>
                            </div>
                        )
                    })}
                </div>
            )}
            {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
        </div>
    )
}

// Donanım Grupları alanı — admin panelde N grup (ör. "Güvenlik", "İç
// Donanım", "Dış Donanım", "Multimedya"), her grubun altında N madde (ör.
// "ABS", "AEB", "BAS"...) serbestçe tanımlanır (bkz. admin
// EquipmentGroupsEditor.jsx). Canlı formda her madde tek tıkla açık (yeşil
// tik) / kapalı (soluk) işaretlenir — sahibinden.com'daki "Donanım"
// bölümüyle aynı görsel dil (kullanıcının referans ekran görüntüsü).
// Değer field.key altında checkbox/multiselect'teki AYNI DÜZ dizi: seçili
// madde ETİKETLERİ — hangi grupta olduğu bilgisi SADECE şema tanımında
// (field.groups[].items) tutulur, değerde tekrar edilmez (bir madde adı
// birden fazla grupta TANIMLANMAMALI — admin editörü bunu engellemez ama
// pratikte anlamsız olur).
function EquipmentGroupsField({ field, val, onChange, err }) {
    const groups = field.groups || []
    const selected = Array.isArray(val) ? val : []
    if (!groups.length) return null

    const toggle = item => onChange(field.key, selected.includes(item) ? selected.filter(x => x !== item) : [...selected, item])

    return (
        <div key={field.key} className="flex flex-col gap-4 text-left">
            <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
            {groups.map((g, gi) => (
                <div key={g.label || gi} className="flex flex-col gap-2">
                    <p className="text-meta font-bold text-blue-600">{g.label}</p>
                    <div className="bg-amber-50/50 border border-amber-100 rounded-lg p-3">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2.5">
                            {(g.items || []).map(item => {
                                const isSel = selected.includes(item)
                                return (
                                    <button key={item} type="button" onClick={() => toggle(item)}
                                            className="flex items-center gap-1.5 text-left min-w-0 group">
                                        <Check size={13} className={`flex-shrink-0 transition-colors ${isSel ? "text-green-600" : "text-gray-300"}`} />
                                        <span className={`text-label font-bold truncate transition-colors ${isSel ? "text-gray-800" : "text-gray-400 group-hover:text-gray-500"}`}>
                                            {item}
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                </div>
            ))}
            {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
        </div>
    )
}

function isImageFile(f) {
    const src = `${f?.mime || f?.type || ""} ${f?.name || ""} ${f?.url || ""}`.toLowerCase()
    return /image\//.test(src) || /\.(jpe?g|png|webp|gif|heic|heif)(\?|\s|$)/.test(src)
}

function formatSize(bytes) {
    if (!bytes) return ""
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// Dosya Yükleme alanı — /api/dynamic-uploads'a form_id + field_key ile
// yükler (bkz. backend DynamicUploadController). formId, kategorinin
// bağlı olduğu DynamicForm'un id'si (bkz. GenericDemandPage/
// PortfolioCategoryPage > category.form_id) — formId yoksa (kategori
// henüz bir forma bağlanmamışsa) yükleme yapılamaz, kullanıcıya bildirilir.
// PortfolioController::uploadImages/uploadDocuments'taki gibi bir
// moderasyon akışı YOK — dosya yüklenir yüklenmez değer olarak yazılır.
function FileField({ field, val, onChange, err, formId }) {
    const cfg = field.file_config || {}
    const multiple = !!cfg.multiple
    const accept = cfg.accept || []
    const maxKb = cfg.max_size_kb || 10240
    const [uploading, setUploading] = useState(false)
    const [localError, setLocalError] = useState("")
    const [dragOver, setDragOver] = useState(false)

    const files = multiple ? (Array.isArray(val) ? val : []) : (val ? [val] : [])
    const acceptAttr = accept.length ? accept.map(a => `.${a}`).join(",") : undefined

    // 2026-11-27, Gökay: fotoğraf alanlarında (yalnızca resim türleri kabul eden, JPG'ye izinli alan —
    // ör. "Fotoğraflar") seçilen resimler önce hazırlık penceresine gider: kırp/döndür, 1600px kare +
    // filigran (portföy galerisiyle aynı). Belge alanları (PDF kabul eden, ör. Ekspertiz Raporu) olduğu gibi.
    const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "heic", "heif", "gif"]
    const photoField = accept.length > 0 && accept.every(a => IMAGE_EXT.includes(a)) && (accept.includes("jpg") || accept.includes("jpeg"))
    const [staged, setStaged] = useState(null)
    const pick = list => {
        const arr = Array.from(list || [])
        if (!arr.length) return
        const imgs = photoField ? arr.filter(f => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name)) : []
        const rest = arr.filter(f => !imgs.includes(f))
        if (rest.length) doUpload(rest)
        if (imgs.length) setStaged(multiple ? imgs : imgs.slice(0, 1))
    }

    const validateClient = file => {
        if (accept.length) {
            const ext = file.name.split(".").pop()?.toLowerCase()
            if (!accept.includes(ext)) return `İzin verilmeyen dosya türü — kabul edilenler: ${accept.join(", ").toUpperCase()}`
        }
        if (file.size > maxKb * 1024) return `Dosya çok büyük — azami ${Math.round(maxKb / 1024)}MB`
        return null
    }

    const doUpload = async fileList => {
        if (!formId) { setLocalError("Bu form için dosya yükleme şu an kullanılamıyor."); return }
        setLocalError("")
        // Çoklu seçimde her yüklenen dosya bir öncekilerin üzerine eklenir (aynı turdaki
        // önceki onChange'ler `files` prop'una henüz yansımamış olabilir).
        let uploaded = files
        for (const file of fileList) {
            const clientErr = validateClient(file)
            if (clientErr) { setLocalError(clientErr); continue }
            setUploading(true)
            try {
                const fd = new FormData()
                fd.append("form_id", formId)
                fd.append("field_key", field.key)
                fd.append("file", file)
                // 2026-11-27: çok hızlı yüklemede sunucu 429 (Too Many Attempts) dönerse istenen süre
                // kadar bekleyip en fazla 2 kez yeniden dener; kullanıcıya bekleme notu gösterilir.
                let res
                for (let attempt = 0; ; attempt++) {
                    try { res = await api.post("/dynamic-uploads", fd); break }
                    catch (err) {
                        if (err.response?.status !== 429 || attempt >= 2) throw err
                        const wait = Math.min(30, Math.max(3, Number(err.response.headers?.["retry-after"]) || 5))
                        setLocalError(`Çok hızlı yükleme yapıldı, ${wait} sn sonra otomatik devam edecek…`)
                        await new Promise(r => setTimeout(r, wait * 1000))
                        setLocalError("")
                    }
                }
                uploaded = multiple ? [...uploaded, res.data] : [res.data]
                if (multiple) onChange(field.key, uploaded)
                else onChange(field.key, res.data)
            } catch (e) {
                setLocalError(e.response?.status === 429
                    ? "Kısa sürede çok fazla dosya yüklendi. Bir dakika sonra kalanları ekleyin."
                    : e.response?.data?.message || "Yükleme başarısız oldu.")
            } finally {
                setUploading(false)
            }
        }
    }

    const removeAt = i => {
        if (multiple) onChange(field.key, files.filter((_, idx) => idx !== i))
        else onChange(field.key, null)
    }

    return (
        <div key={field.key} className="sm:col-span-2 flex flex-col gap-2 text-left">
            <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
            {staged && <ImageStager files={staged} onCancel={() => setStaged(null)} onConfirm={async processed => { await doUpload(processed); setStaged(null) }} />}

            {(multiple || files.length === 0) && (
                <label
                    onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={e => { e.preventDefault(); setDragOver(false); pick(e.dataTransfer.files) }}
                    className={`border-2 border-dashed rounded-lg py-5 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer transition-colors ${
                        dragOver ? "border-purple-400 bg-purple-50/40" : "border-gray-200 hover:border-purple-300 hover:bg-purple-50/20"
                    }`}
                >
                    {uploading ? <Loader2 size={18} className="text-purple-400 animate-spin" /> : <Upload size={18} className="text-gray-300" />}
                    <p className="text-label font-bold text-gray-600">{uploading ? "Yükleniyor..." : "Dosyayı buraya sürükle ya da tıkla"}</p>
                    <p className="text-label text-gray-500">{accept.length ? accept.join(", ").toUpperCase() : "Tüm türler"} · maks. {Math.round(maxKb / 1024)}MB</p>
                    <input type="file" accept={acceptAttr} multiple={multiple} className="hidden" disabled={uploading}
                           onChange={e => { pick(e.target.files); e.target.value = "" }} />
                </label>
            )}

            {/* 2026-12-03, Gökay: görseller liste değil küçük kareler */}
            {files.length > 0 && files.every(f => isImageFile(f)) && (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {files.map((f, i) => (
                        <div key={i} className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50 group">
                            <a href={f.url} target="_blank" rel="noreferrer" title={f.name} className="block w-full h-full">
                                <img src={f.url} alt={f.name || `Görsel ${i + 1}`} loading="lazy" className="w-full h-full object-cover" />
                            </a>
                            <button aria-label={`${f.name || "Görseli"} kaldır`} type="button" onClick={() => removeAt(i)}
                                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-white/90 shadow flex items-center justify-center text-red-600 hover:bg-white">
                                <X size={13} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
            {files.length > 0 && !files.every(f => isImageFile(f)) && (
                <div className="flex flex-col gap-1.5">
                    {files.map((f, i) => (
                        <div key={i} className="flex items-center gap-2 px-2.5 py-2 bg-gray-50 border border-gray-200 rounded-md">
                            <FileText size={13} className="text-gray-400 flex-shrink-0" />
                            <a href={f.url} target="_blank" rel="noreferrer" className="flex-1 min-w-0 text-label font-bold text-gray-700 truncate hover:text-purple-700">{f.name}</a>
                            <span className="text-label text-gray-500 flex-shrink-0">{formatSize(f.size)}</span>
                            <button aria-label="Kaldır" type="button" onClick={() => removeAt(i)} className="p-0.5 rounded-md text-red-500 hover:bg-red-50 flex-shrink-0">
                                <X size={13} />
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {localError && <p className="text-meta text-red-600 font-medium">{localError}</p>}
            {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
        </div>
    )
}

function renderField(field, values, onChange, errors, formId, onAiGenerate, generatingAi) {
    const val = values[field.key]
    // 2026-12-03: sunucu hatası yoksa anında sınır/biçim uyarısı (km, m², tarih, plaka…)
    const err = errors[field.key] || fieldLimitError(field, val, values)
    const options = normalizeOptions(field.options)

    if (field.type === "cascade") {
        return <CascadeField key={field.key} field={field} val={val} onChange={onChange} err={err} />
    }

    if (field.type === "component_status") {
        return <ComponentStatusField key={field.key} field={field} val={val} onChange={onChange} err={err} />
    }

    if (field.type === "file") {
        return <FileField key={field.key} field={field} val={val} onChange={onChange} err={err} formId={formId} />
    }

    if (field.type === "divider") {
        // Gerçek bir alan değil — salt görsel bir ayırıcı çizgi, değer
        // taşımaz. Rengi inline style ile uygulanıyor (Tailwind class değil,
        // admin serbestçe her rengi seçebilsin diye — bkz. admin
        // FormBuilderCanvas.jsx FieldPreview aynı yaklaşım).
        return <div key={field.key} className="w-full h-[2px] rounded-full my-1" style={{ backgroundColor: field.color || "#e2e8f0" }} />
    }

    if (field.type === "info_text") {
        // "Açıklayıcı Metin" — gerçek bir GİRDİ alanı DEĞİL, admin'in
        // müşteri/uzman formuna serbestçe eklediği bilgi/uyarı/kural metni
        // (2026-08-14, Gökay isteği). Admin FormBuilderCanvas.jsx'teki
        // FieldPreview info_text dalıyla BİREBİR AYNI 4 görünüm (span/p/
        // badge/alert) — ikon varsa metnin BAŞINDA, field.style'daki
        // "Etiket Rengi/Yazı Boyutu/Yazı Kalınlığı" burada METNİN kendisine
        // uygulanıyor (fieldLabelStyle bu alan için repurpose edildi).
        // divider gibi değer taşımaz — dynamicFieldHasValue/statSchema
        // filtrelemesinde zorunluluk/tamamlanma sayaçlarına dahil edilmez.
        const Icon = field.icon ? fieldIconComponent(field.icon) : null
        const iconEl = Icon && (
            <Suspense fallback={null}>
                <Icon size={field.display === "badge" ? 11 : 13} className="flex-shrink-0" />
            </Suspense>
        )
        const content = field.content || ""
        const textStyle = fieldLabelStyle(field)
        const display = field.display || "p"
        if (!content) return null
        if (display === "span") {
            return <span key={field.key} className="inline-flex items-center gap-1.5 text-meta text-gray-600" style={textStyle}>{iconEl}{content}</span>
        }
        if (display === "badge") {
            return (
                <span key={field.key} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-meta font-bold" style={textStyle}>
                    {iconEl}{content}
                </span>
            )
        }
        if (display === "alert") {
            return (
                <div key={field.key} className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-meta leading-relaxed">
                    {iconEl}<span style={textStyle}>{content}</span>
                </div>
            )
        }
        // "p" (paragraf) — varsayılan
        return <p key={field.key} className="flex items-start gap-1.5 text-meta text-gray-600 leading-relaxed" style={textStyle}>{iconEl}{content}</p>
    }

    if (field.type === "textarea") {
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left sm:col-span-2">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <textarea aria-label={field.label} aria-invalid={err ? true : undefined} rows={3} value={val || ""} onChange={e => onChange(field.key, e.target.value)}
                          placeholder={field.placeholder || ""} className={`${fieldInputClass(err)} resize-none`} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if ((field.type === "select" || field.type === "radio") && options.length && choiceMode(options) !== "select") {
        const Comp = choiceMode(options) === "segment" ? SegmentGroup : RadioList
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <Comp label={field.label} options={options} value={val} onPick={v => onChange(field.key, v)} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "select" || field.type === "radio") {
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <div className="relative">
                    <select aria-label={field.label} aria-invalid={err ? true : undefined} value={val || ""} onChange={e => onChange(field.key, e.target.value)}
                            className={`appearance-none cursor-pointer ${fieldInputClass(err)}`}>
                        <option value="">{field.placeholder || "Seçin..."}</option>
                        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#41475d] pointer-events-none" />
                </div>
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "radio") {
        return (
            <div key={field.key} className="flex flex-col gap-2 text-left sm:col-span-2">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <ChipGroup options={options} isSelected={o => val === o} onToggle={o => onChange(field.key, o)} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "checkbox") {
        const arr = Array.isArray(val) ? val : []
        return (
            <div key={field.key} className="flex flex-col gap-2 text-left sm:col-span-2">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <ChipGroup options={options} isSelected={o => arr.includes(o)}
                           onToggle={o => onChange(field.key, arr.includes(o) ? arr.filter(x => x !== o) : [...arr, o])} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "multiselect") {
        const arr = Array.isArray(val) ? val : []
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <select aria-label={field.label} aria-invalid={err ? true : undefined} multiple value={arr}
                        onChange={e => onChange(field.key, Array.from(e.target.selectedOptions).map(o => o.value))}
                        className={`${fieldInputClass(err)} h-24`}>
                    {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <p className="text-meta text-gray-500">Birden fazla seçmek için Ctrl/Cmd tuşunu basılı tutun.</p>
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "equipment_groups") {
        return <EquipmentGroupsField key={field.key} field={field} val={val} onChange={onChange} err={err} />
    }

    if (field.type === "toggle") {
        return (
            <div key={field.key} className="flex items-center gap-3 min-h-[32px] sm:col-span-2">
                {/* Görünür anahtar 32×18px; dıştaki buton 3px dolguyla
                    38×24px tıklama alanı sağlıyor (WCAG 2.5.8). */}
                {/* 2026-11-28: etikete tıklamak da anahtarı değiştirir (önceden yalnızca anahtar çalışıyordu). */}
                <button type="button" id={`tg-${field.key}`} onClick={() => onChange(field.key, !val)}
                        role="switch" aria-checked={!!val}
                        className="p-[3px] -m-[3px] rounded-full flex-shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ink">
                    {/* 2026-12-03: sade anahtar — açık: siyah iz + sarı top, kapalı: gri iz + beyaz top */}
                    <span className={`block w-10 h-6 rounded-full transition-colors relative ${val ? "bg-ink" : "bg-[#d6dbe3]"}`}>
                        <span className={`absolute top-[3px] w-[18px] h-[18px] rounded-full shadow transition-all ${val ? "left-[19px] bg-brand" : "left-[3px] bg-white"}`} />
                    </span>
                </button>
                <FieldLabel htmlFor={`tg-${field.key}`} label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "date") {
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <input aria-label={field.label} aria-invalid={err ? true : undefined} type="date" value={val || ""} onChange={e => onChange(field.key, e.target.value)}
                       min={dateBounds(field.key).min} max={dateBounds(field.key).max} className={fieldInputClass(err)} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "date_range") {
        // Değer field.key altında TEK bir obje: { start, end } (ISO tarih
        // dizgeleri). dynamicFieldHasValue ikisinin de dolu olmasını arar —
        // yarım bir aralık (sadece başlangıç girilmiş) "dolu" sayılmaz.
        // date_limit: "none" (varsayılan) | "past" (bugün ve öncesi) |
        // "future" (bugün ve sonrası) — admin builder'da seçilir, DateRangeCalendar
        // kendi içinde günleri devre dışı bırakarak uyguluyor (bkz.
        // DateRangeCalendar.jsx). Görsel takvim — eski iki ayrı native
        // <input type="date"> kutusu yerine (bkz. dosya başındaki not).
        const range = val && typeof val === "object" ? val : {}
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left sm:col-span-2">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <DateRangeCalendar value={range} onChange={next => onChange(field.key, next)} dateLimit={field.date_limit || "none"} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "time") {
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <input aria-label={field.label} aria-invalid={err ? true : undefined} type="time" value={val || ""} onChange={e => onChange(field.key, e.target.value)}
                       className={fieldInputClass(err)} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "email") {
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <input aria-label={field.label} aria-invalid={err ? true : undefined} type="email" value={val || ""} onChange={e => onChange(field.key, e.target.value)}
                       placeholder={field.placeholder || "ornek@eposta.com"} className={fieldInputClass(err)} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "phone") {
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <input aria-label={field.label} aria-invalid={err ? true : undefined} type="tel" value={formatTRPhone(val || "")} onChange={e => onChange(field.key, sanitizeTRPhoneDigits(e.target.value))}
                       placeholder={field.placeholder || "(555) 555 55 55"} className={fieldInputClass(err)} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "url") {
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <input aria-label={field.label} aria-invalid={err ? true : undefined} type="url" value={val || ""} onChange={e => onChange(field.key, e.target.value)}
                       placeholder={field.placeholder || "https://..."} className={fieldInputClass(err)} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "number") {
        // number_format: "integer" (varsayılan, sadece rakam) | "decimal"
        // (tek nokta izinli) | "currency" (binlik ayraçlı gösterim + sembol
        // — ör. vehicle/form.jsx'teki Takas Fiyatı alanıyla aynı görsel
        // mantık). Ham değer HER ZAMAN ayraçsız rakam(lar) olarak saklanır
        // (values[field.key]) — binlik ayraç sadece EKRANDA gösterilir.
        const format = field.number_format || "integer"
        const symbol = field.currency_symbol || "₺"
        const displayVal = format === "currency" && val ? Number(val).toLocaleString("tr-TR") : (val || "")
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <div className="relative">
                    <input aria-label={field.label} aria-invalid={err ? true : undefined}
                        type="text"
                        inputMode={format === "decimal" ? "decimal" : "numeric"}
                        value={displayVal}
                        placeholder={field.placeholder || ""}
                        onChange={e => {
                            const raw = format === "decimal"
                                ? e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1")
                                : e.target.value.replace(/[^0-9]/g, "")
                            onChange(field.key, raw)
                        }}
                        className={`${fieldInputClass(err)} ${format === "currency" ? "pr-8" : ""}`} />
                    {format === "currency" && <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-meta font-medium text-gray-500">{symbol}</span>}
                </div>
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "system_budget" || field.type === "system_price") {
        // "number" tipiyle AYNI ham-değer/format mantığı (bkz. yukarıdaki
        // "number" dalı) — tek fark sembol her zaman ₺ (sabit), döviz
        // seçeneği YOK (bkz. dosya başındaki DEFAULT_DURATION_PRESETS notu).
        // system_price (2026-08-16) — system_budget'in UZMAN tarafındaki
        // eşdeğeri, portfolio_items.price'a bridge olur (bkz.
        // PortfolioCategoryFormPage.jsx mergedValues/mergedOnChange).
        const format = field.number_format || "integer"
        const displayVal = format === "decimal" ? (val || "") : (val ? Number(val).toLocaleString("tr-TR") : "")
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <div className="relative">
                    <input aria-label={field.label} aria-invalid={err ? true : undefined}
                        type="text"
                        inputMode={format === "decimal" ? "decimal" : "numeric"}
                        value={displayVal}
                        onChange={e => {
                            const raw = format === "decimal"
                                ? e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1")
                                : e.target.value.replace(/[^0-9]/g, "")
                            onChange(field.key, raw)
                        }}
                        placeholder={field.placeholder || (format === "decimal" ? "ör. 15000.50" : "ör. 15.000")}
                        className={`${fieldInputClass(err)} pr-8`} />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-meta font-medium text-gray-500">₺</span>
                </div>
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "system_eids") {
        // EİDS Yetki Doğrulama (Sistem) — 2026-08-19, Gökay: "hazır
        // modüller içine bunu eklememişsin". Diğer sistem alanları gibi
        // TEK bir düz değere değil, İKİ reserved key'e bridge olur: kodun
        // kendisi field.key altında (modülde sabit "eids_code" — bkz.
        // admin fieldModules.js "eids_verification" modülü), doğrulama
        // durumu ise HER ZAMAN sabit "eids_verified" key'i altında (bkz.
        // PortfolioCategoryFormPage.jsx mergedValues/mergedOnChange — price/
        // title/description İLE AYNI desen, sadece bu tip ikinci bir
        // reserved key daha kullanıyor). "eids_type" (values.eids_type) da
        // sayfa tarafından enjekte edilen SALT OKUNUR üçüncü bir reserved
        // key — hangi kök kategoriye (vasita/gayrimenkul) göre sorgu
        // atılacağını EidsVerificationField'a söyler, kendisi hiç
        // değiştirilmez (bkz. PortfolioCategoryFormPage.jsx category?.root_slug).
        const eidsType = values.eids_type
        if (eidsType !== "vasita" && eidsType !== "gayrimenkul") {
            // Yanlış kategoriye eklenmiş (kök tipi taşıt/taşınmaz değil) —
            // EİDS hiç zorunlu değil, admin'e formu düzeltmesi için net bir
            // uyarı göster (backend zaten sadece bu iki kök tipte zorunlu
            // tutuyor, bkz. PortfolioController::store()).
            return (
                <div key={field.key} className="flex flex-col gap-1.5 text-left">
                    <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                    <div className="border rounded-lg p-3 border-gray-200 bg-gray-50 text-meta font-medium text-gray-500">
                        Bu alan sadece kök kategorisi Vasıta ya da Gayrimenkul olan kategorilerde anlamlıdır — bu kategoride EİDS zorunlu değil.
                    </div>
                </div>
            )
        }
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left">
                <EidsVerificationField
                    type={eidsType}
                    code={val || ""}
                    onCodeChange={v => onChange(field.key, v)}
                    verified={!!values.eids_verified}
                    onVerifiedChange={v => onChange("eids_verified", v)}
                />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "system_duration") {
        const presets = field.duration_presets?.length ? field.duration_presets : DEFAULT_DURATION_PRESETS
        return (
            <div key={field.key} className="flex flex-col gap-2 text-left sm:col-span-2">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <div className="flex gap-2">
                    {presets.map(p => {
                        const sel = val === p.hrs
                        return (
                            <button key={p.hrs} type="button" onClick={() => onChange(field.key, p.hrs)}
                                    aria-pressed={sel}
                                    className={`flex-1 min-h-[32px] py-1.5 rounded-md text-meta font-medium border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40 ${sel ? "bg-brand text-ink border-brand-hover" : "bg-white text-gray-700 border-gray-300 hover:border-gray-400 hover:bg-gray-50"}`}>
                                {p.label}
                            </button>
                        )
                    })}
                </div>
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "system_title") {
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                    <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                    {/* "Başlık ve Açıklamayı AI ile Oluştur" — 2026-08-26, Gökay
                        isteği. system_title/system_description modülünü kullanan
                        kategorilerde (ör. kök "Vasıta" formu) eski sabit input/
                        textarea bloğu hiç render EDİLMEDİĞİ için buton BURAYA,
                        modülün kendi etiket satırına eklendi — bkz. vehicle/
                        form.jsx, realestate/form.jsx, GenericDemandPage.jsx'teki
                        AYNI butonun (hasSystemTitle false olan kategoriler için)
                        eşdeğeri. onAiGenerate verilmemişse (bu bileşenin portföy
                        tarafındaki gibi diğer kullanımlarında) hiçbir şey değişmez. */}
                    {onAiGenerate && (
                        <button type="button" onClick={onAiGenerate} disabled={generatingAi}
                                className="flex-shrink-0 flex items-center gap-1 text-meta font-semibold text-purple-700 hover:text-purple-800 disabled:opacity-50 transition-colors">
                            {generatingAi ? <Loader2 size={11} className="animate-spin" aria-hidden="true" /> : <Sparkles size={11} aria-hidden="true" />}
                            {/* 2026-11-28: başlık yazılmışsa metni temel alıp iyileştirir */}
                            {generatingAi ? "Hazırlanıyor…" : (String(val || "").trim() ? "AI ile Düzenle" : "AI ile Oluştur")}
                        </button>
                    )}
                </div>
                <input aria-label={field.label} aria-invalid={err ? true : undefined} type="text" value={val || ""} onChange={e => onChange(field.key, e.target.value)}
                       placeholder={field.placeholder || ""} className={fieldInputClass(err)} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    if (field.type === "system_description") {
        return (
            <div key={field.key} className="flex flex-col gap-1.5 text-left sm:col-span-2">
                <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
                <textarea aria-label={field.label} aria-invalid={err ? true : undefined} rows={4} value={val || ""} onChange={e => onChange(field.key, e.target.value)}
                          placeholder={field.placeholder || ""} className={`${fieldInputClass(err)} resize-none`} />
                {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
            </div>
        )
    }

    // "text" (varsayılan) — field.plate_province_target set edilmişse
    // (bkz. yukarıdaki TR_PLATE_PROVINCES/provinceFromPlate notu) yazılan
    // değerden il kodu çözülüp AYNI şemadaki belirtilen key'e sahip alana
    // otomatik yazılır. Hedef alan hâlâ SIRADAN bir metin alanı — admin/
    // kullanıcı isterse elle üzerine yazıp değiştirebilir (sadece Plaka
    // TEKRAR değişirse üzerine yazılır, bkz. handleTextChange).
    const provinceTarget = field.plate_province_target
    const handleTextChange = raw => {
        // 2026-12-03: plaka / şasi büyük harfe çevrilir
        const v = UPPERCASE_KEYS.has(field.key) ? raw.toLocaleUpperCase("tr-TR") : raw
        onChange(field.key, v)
        if (provinceTarget) {
            const province = provinceFromPlate(v)
            if (province) onChange(provinceTarget, province)
        }
    }
    return (
        <div key={field.key} className="flex flex-col gap-1.5 text-left">
            <FieldLabel label={field.label} required={field.required} icon={labelIcon(field)} helpText={field.help_text} style={fieldLabelStyle(field)} />
            <input aria-label={field.label} aria-invalid={err ? true : undefined} type="text" value={val || ""} onChange={e => handleTextChange(e.target.value)}
                   placeholder={field.placeholder || ""} className={fieldInputClass(err)} />
            {err && <p role="alert" className="text-meta text-red-600 font-medium">{err}</p>}
        </div>
    )
}

// schema'yı section'a göre gruplar — ilk görülme sırasını korur. Boş/tanımsız
// section ("") için de bir grup oluşur (başlıksız, en sonda değil, sırasına
// sadık kalınır — backend'deki collect()->groupBy() ile birebir aynı davranış).
export function groupBySection(schema) {
    const order = []
    const map = new Map()
    for (const field of schema) {
        const key = (field.section || "").trim()
        if (!map.has(key)) {
            map.set(key, [])
            order.push(key)
        }
        map.get(key).push(field)
    }
    return order.map(key => ({ section: key, fields: map.get(key) }))
}

// Bu bileşenin içindeki isWizard koşuluyla BİREBİR AYNI — sayfa seviyesinde
// (GenericDemandPage.jsx, PortfolioCategoryPage.jsx) sihirbaz aktifken zaten
// adım çubuğunun gösterdiği "{kategori} ÖZELLİKLERİ" gibi tekrarlı üst
// başlığı gizlemek için dışa açıldı.
export function isSectionWizard(schema, useSteps) {
    const groups = groupBySection(schema)
    return !!useSteps && groups.some(g => g.section !== "") && groups.length > 1
}

// Adım çubuğu — eskiden bağlı ok/şerit sekmeler (dolgu renkli, birbirine ok
// ucuyla kenetlenen) tasarımdaydı. Gökay'ın isteğiyle (2026-08-15) talep
// formundaki BESPOKE sihirbazın (FormShell.jsx "Adım Göstergesi" — bkz. o
// dosya, /demands/create/vehicle ekran görüntüsü referans alındı) numaralı
// yuvarlak + etiket stiline birebir çevrildi: açık gri şerit içinde, eşit
// genişlikte hücrelere yayılmış "○ 1  Adım Adı" grupları — aktif adım mor
// dolgulu/halkalı, geçilmiş adım yeşil tikli, gelecek adım soluk gri. Tek
// fark: FormShell.jsx'teki adım göstergesi salt görsel (tıklanamaz), burada
// HÂLÂ tıklanabilir <button> (serbestçe adımlar arası atlama — nihai
// doğrulama zaten çağıranın submit'inde tam şema üzerinden tekrar yapılıyor,
// bkz. bu dosyanın üst dokümantasyonu) — mevcut davranış korunuyor, sadece
// görünüm değişti.
//
// 2026-09-29, Gökay: "step bar arka alan rengini haritadaki gri renk ile
// aynı yapalım" — zemin bg-gray-50 → Anasayfa harita paneliyle
// (CityDemandMap.jsx) AYNI bg-gray-200. Aynı gün altına eklenen ince
// tamamlanma çizgisi "kaldır, sağa dairesel grafik ekle" ile kaldırıldı
// (bkz. RightPanel.jsx). Yükseklik SABİT 60px — "sol taraftaki Talep
// Oluştur butonunun yüksekliği ile step bar yüksekliği aynı olsun" (bkz.
// BuyIntentMenu.jsx CreateDemandButton, o da h-[60px]).
function StepBar({ groups, safeStep, onStepClick }) {
    return (
        <div className="w-full h-[60px] flex items-center bg-gray-200 px-4 sm:px-6">
            <div className="w-full grid gap-2 text-center" style={{ gridTemplateColumns: `repeat(${groups.length}, minmax(0, 1fr))` }}>
                {groups.map((g, i) => {
                    const step = i + 1
                    const isActive = safeStep === step
                    const isPassed = safeStep > step
                    return (
                        <button
                            key={g.section || i}
                            type="button"
                            onClick={() => onStepClick(step)}
                            aria-current={isActive ? "step" : undefined}
                            className="flex flex-col items-center gap-1 min-w-0 min-h-[32px] justify-center px-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40"
                        >
                            <div className="flex items-center gap-2 min-w-0">
                                <span className={`w-[22px] h-[22px] rounded-full flex items-center justify-center text-label font-bold flex-shrink-0 transition-all ${
                                    isActive ? "bg-brand text-ink ring-4 ring-purple-100"
                                        : isPassed ? "bg-purple-50 text-purple-700"
                                            : "bg-white text-gray-400 border border-gray-300"
                                }`}>
                                    {isPassed ? <Check size={11} className="stroke-[3]" /> : step}
                                </span>
                                <span className={`text-meta truncate ${isActive ? "font-semibold text-gray-900" : isPassed ? "font-medium text-gray-700" : "font-medium text-gray-600"}`}>
                                    {g.section || `Adım ${step}`}
                                </span>
                            </div>
                        </button>
                    )
                })}
            </div>
        </div>
    )
}

// useSteps=true VE en az bir alan section taşıyorsa (ve 2+ section
// varsa), alanlar TEK uzun kaydırmalı sayfa yerine section'lara göre
// Geri/Sonraki'li bir sihirbaz (wizard) olarak gösterilir — bkz. admin
// DynamicFormBuilderPage.jsx "Adım Adım Göster" anahtarı, backend
// DynamicForm::$use_steps. Bütçe/süre/başlık/açıklama bu bileşenin
// DIŞINDA kalır (GenericDemandPage.jsx/PortfolioCategoryPage.jsx kendi
// düzeninde, her zaman görünür) — SADECE kategoriye özel alanlar adımlanır.
// Section'sız formlarda useSteps true olsa bile davranış DEĞİŞMEZ.
//
// onStepChange (opsiyonel): { isWizard, currentStep, totalSteps } ile her
// adım değişikliğinde çağrılır — bu bileşenin adım state'i KENDİ İÇİNDE
// yaşadığı için (dışarıdan currentStep prop'u YOK), submit butonu gibi
// bileşenin DIŞINDA kalan öğelerin (bkz. GenericDemandPage.jsx "Yayın
// Ayarları" adımı SON adım değilken de görünen buton şikayeti) "şu an son
// adımda mıyız" bilgisine ihtiyacı olduğunda kullanılır.
// jumpToStep (opsiyonel): { step } nesnesi — her YENİ nesnede sihirbaz o
// adıma geçer (2026-10-07: yarım kalan talep taslağı geri yüklenince
// kullanıcı kaldığı adımdan devam etsin diye, bkz. GenericDemandPage).
// stepBarFullBleed (opsiyonel, varsayılan false): true ise step bar'a
// -mx-6 negatif kenar boşluğu uygulanır — SADECE çağıran sayfanın bu
// bileşeni px-6 iç boşluklu bir kapta render ettiği durumlarda (bkz.
// GenericDemandPage.jsx) step bar'ı o boşluğu iptal edip panelin sol/sağ
// kenarına tam yaslamak için kullanılır. PortfolioCategoryPage.jsx
// (px-5'lik modal içeriği) bu prop'u vermiyor — varsayılan davranış
// (boşluksuz stil değişikliği yok) aynen korunuyor.
// collapseOptional (2026-10-15, portföy formu "Tasarım A"): adımda sadece
// zorunlu alanlar (+ sistem alanları: fiyat/başlık/açıklama/EİDS, fotoğraflar,
// bilgi metinleri) açık; diğerleri "Daha fazla detay ekle" altında. stickyNav:
// Geri/Sonraki ekranın altına sabitlenir. İkisi de varsayılan kapalı — talep
// formu aynen kalır.
function isPrimaryField(f) {
    if (f.required) return true
    if ((f.type || "").startsWith("system_") || f.type === "info_text") return true
    return f.type === "file" && /foto|görsel|resim/i.test(`${f.key} ${f.label}`)
}

function FieldGroup({ fields, values, onChange, errors, formId, onAiGenerate, generatingAi, collapseOptional }) {
    const visible = fields.filter(field => isFieldVisible(field, values))
    // Adımda hiç zorunlu/sistem alanı yoksa (ör. "Durum & Hasar") gizleyecek bir şey yok — hepsi açık.
    const collapse = collapseOptional && visible.some(isPrimaryField)
    const primary = collapse ? visible.filter(isPrimaryField) : visible
    const optional = collapse ? visible.filter(f => !isPrimaryField(f) && f.type !== "divider") : []
    // Düzenlemede dolu isteğe bağlı alan varsa bölüm açık gelir.
    const [open, setOpen] = useState(() => optional.some(f => dynamicFieldHasValue(f, values[f.key])))
    const grid = list => (
        <div className={`grid grid-cols-1 sm:grid-cols-12 ${FIELD_GRID_GAP}`}>
            {list.map(field => (
                <div key={field.key} className={COL_SPAN_CLASSES[fieldWidth(field)]} style={fieldContainerStyle(field)}>
                    {renderField(field, values, onChange, errors, formId, onAiGenerate, generatingAi)}
                </div>
            ))}
        </div>
    )
    return (
        <div className="flex flex-col gap-4">
            {primary.length > 0 && grid(primary)}
            {optional.length > 0 && (
                <div className="rounded-lg border border-dashed border-gray-300">
                    <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
                            className="w-full flex items-center gap-2 px-4 min-h-[48px] text-left rounded-lg hover:bg-gray-50">
                        <span className="w-6 h-6 rounded-full bg-purple-50 text-purple-700 flex items-center justify-center text-emph font-bold shrink-0">{open ? "−" : "+"}</span>
                        <span className="flex-1 min-w-0">
                            <span className="block text-body font-semibold text-gray-900">{open ? "Ek detayları gizle" : `Daha fazla detay ekle (${optional.length})`}</span>
                            <span className="block text-meta text-gray-500">İsteğe bağlı — doldurdukça uygun talepler daha isabetli eşleşir</span>
                        </span>
                        <ChevronDown size={16} className={`text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
                    </button>
                    {open && <div className="px-4 pb-4 pt-1">{grid(optional)}</div>}
                </div>
            )}
        </div>
    )
}

export default function DynamicCategoryFields({ schema = [], values = {}, onChange, errors = {}, formId, useSteps = false, onStepChange, stepBarFullBleed = false, onAiGenerate = undefined, generatingAi = false, jumpToStep = null, collapseOptional = false, stickyNav = false, hideNavOnLastStep = false, header = null }) {
    const [currentStep, setCurrentStep] = useState(1)
    // "Sonraki"ye basılınca o adımdaki zorunlu alanlar doluysa geçilir,
    // değilse burada tutulan hata mesajları errors prop'uyla birleştirilip
    // ilgili alanların altında gösterilir (parent'ın state'ine dokunmadan —
    // bu bileşenin kendi iç doğrulaması, GenericDemandPage'in submit'teki
    // TAM şema doğrulamasının yerini almaz, ona ek bir ilk-savunma hattı).
    const [stepErrors, setStepErrors] = useState({})

    // Kategori/form değişince (formId farklılaşınca) sihirbaz baştan başlar.
    useEffect(() => {
        setCurrentStep(1)
        setStepErrors({})
    }, [formId])

    useEffect(() => {
        if (!jumpToStep?.step) return
        setCurrentStep(jumpToStep.step)
        setStepErrors({})
    }, [jumpToStep])

    // Hook kuralları gereği (koşulsuz, her render'da aynı sırada çağrılmalı)
    // groups/isWizard/safeStep hesaplaması ve onStepChange effect'i, altdaki
    // erken return'lerden (schema boşsa/section yoksa/wizard değilse) ÖNCE
    // yapılıyor — schema boşken groupBySection([]) boş dizi döner, güvenli.
    const groups = groupBySection(schema)
    const hasNamedSections = groups.some(g => g.section !== "")
    const isWizard = useSteps && hasNamedSections && groups.length > 1
    const safeStep = Math.min(Math.max(currentStep, 1), groups.length || 1)

    useEffect(() => {
        onStepChange?.({ isWizard, currentStep: isWizard ? safeStep : 1, totalSteps: isWizard ? groups.length : 1 })
    }, [isWizard, safeStep, groups.length])

    if (!schema.length) return null

    // Hiçbir alan section taşımıyorsa eskisiyle birebir aynı: tek düz grid,
    // başlıksız — geriye dönük uyumluluk bilerek korunuyor.
    if (!hasNamedSections) {
        return (
            <>{header && <div className="mb-4">{header}</div>}
            <div className={`grid grid-cols-1 sm:grid-cols-12 ${FIELD_GRID_GAP}`}>
                {schema.filter(field => isFieldVisible(field, values)).map(field => (
                    <div key={field.key} className={COL_SPAN_CLASSES[fieldWidth(field)]} style={fieldContainerStyle(field)}>
                        {renderField(field, values, onChange, errors, formId, onAiGenerate, generatingAi)}
                    </div>
                ))}
            </div></>
        )
    }

    if (!isWizard) {
        return (
            <div className="flex flex-col gap-5">
                {header}
                {groups.map(({ section, fields }) => {
                    // Bölümün arkaplan rengi — aynı section'daki alanlardan
                    // İLKİNİN section_color'ı esas alınır (bkz. admin
                    // FormBuilderCanvas.jsx updateSectionColor, aynı adı taşıyan
                    // TÜM alanlara aynı anda yazıyor). Başlığın altındaki ince
                    // çizgi de AYNI mantıkla section_border_color'dan okunur —
                    // Kenarlık Rengi'nde (field.style.border_color) olduğu gibi
                    // BİLEREK varsayılan KAPALI (Gökay'ın isteğiyle, 2026-08-12
                    // — "başlıkların hemen altında çizgi var" şikayeti üzerine):
                    // renk seçilmemişse çizgi HİÇ çizilmez, eskiden HER ZAMAN
                    // sabit gri (border-gray-100) çizilirdi.
                    const sectionColor = fields.find(f => f.section_color)?.section_color
                    const sectionBorderColor = fields.find(f => f.section_border_color)?.section_border_color
                    return (
                        <div key={section || "__ungrouped__"} className={sectionColor ? "rounded-lg p-3 -m-3" : undefined} style={sectionColor ? { backgroundColor: sectionColor } : undefined}>
                            {section !== "" && (
                                <p
                                    className="text-body font-semibold text-gray-900 mb-3 pb-2"
                                    style={sectionBorderColor ? { borderBottom: `1px solid ${sectionBorderColor}` } : undefined}
                                >
                                    {section}
                                </p>
                            )}
                            <div className={`grid grid-cols-1 sm:grid-cols-12 ${FIELD_GRID_GAP}`}>
                                {fields.filter(field => isFieldVisible(field, values)).map(field => (
                                    <div key={field.key} className={COL_SPAN_CLASSES[fieldWidth(field)]} style={fieldContainerStyle(field)}>
                                        {renderField(field, values, onChange, errors, formId, onAiGenerate, generatingAi)}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )
                })}
            </div>
        )
    }

    // ── Sihirbaz (wizard) render ────────────────────────────────
    // safeStep yukarıda (early return'lerden önce, onStepChange effect'i
    // için) zaten hesaplandı — burada tekrar hesaplanmıyor.
    const group = groups[safeStep - 1]
    const sectionColor = group.fields.find(f => f.section_color)?.section_color
    const mergedErrors = { ...errors, ...stepErrors }

    const goNext = () => {
        const errs = {}
        group.fields.forEach(f => {
            if (f.type === "divider" || !f.required) return
            if (!isFieldVisible(f, values)) return
            if (!dynamicFieldHasValue(f, values[f.key])) errs[f.key] = `${f.label} zorunludur.`
        })
        if (Object.keys(errs).length > 0) { setStepErrors(errs); return }
        setStepErrors({})
        setCurrentStep(s => Math.min(s + 1, groups.length))
    }
    const goPrev = () => { setStepErrors({}); setCurrentStep(s => Math.max(s - 1, 1)) }
    // Adım rozetlerine doğrudan tıklayarak istenen adıma atlanabilir —
    // ileri/geri fark etmeksizin serbest gezinme (nihai doğrulama zaten
    // GenericDemandPage'in submit'inde TAM şema üzerinden tekrar yapılıyor,
    // bkz. bu dosyanın üst dokümantasyonu).
    const goToStep = step => { setStepErrors({}); setCurrentStep(step) }

    return (
        <div className="flex flex-col gap-5">
            <div className={stepBarFullBleed ? "-mx-6" : undefined}>
                <StepBar groups={groups} safeStep={safeStep} onStepClick={goToStep} />
            </div>
            {header}

            <div className={sectionColor ? "rounded-lg p-3 -m-3" : undefined} style={sectionColor ? { backgroundColor: sectionColor } : undefined}>
                {collapseOptional ? (
                    <FieldGroup key={safeStep} fields={group.fields} values={values} onChange={onChange} errors={mergedErrors} formId={formId}
                                onAiGenerate={onAiGenerate} generatingAi={generatingAi} collapseOptional />
                ) : (
                <div className={`grid grid-cols-1 sm:grid-cols-12 ${FIELD_GRID_GAP}`}>
                    {group.fields.filter(field => isFieldVisible(field, values)).map(field => (
                        <div key={field.key} className={COL_SPAN_CLASSES[fieldWidth(field)]} style={fieldContainerStyle(field)}>
                            {renderField(field, values, onChange, mergedErrors, formId, onAiGenerate, generatingAi)}
                        </div>
                    ))}
                </div>
                )}
            </div>

            {!(hideNavOnLastStep && safeStep >= groups.length) && <div className={`pt-4 border-t border-gray-100 flex items-center justify-between gap-3 ${stickyNav ? "sticky bottom-0 z-10 bg-white -mx-6 px-6 pb-4" : ""}`}>
                {safeStep > 1 ? (
                    <button type="button" onClick={goPrev}
                            className="flex items-center gap-1.5 min-h-[40px] px-4 py-2 bg-white border border-gray-300 hover:border-gray-400 text-gray-700 hover:text-gray-900 rounded-lg text-meta font-semibold transition-colors">
                        <ArrowLeft size={14} /> Geri
                    </button>
                ) : <div />}
                {safeStep < groups.length ? (
                    <button type="button" onClick={goNext}
                            className="flex items-center gap-1.5 min-h-[40px] bg-brand hover:bg-brand-hover text-ink px-5 py-2 rounded-lg text-meta font-semibold shadow-sm transition-colors ml-auto">
                        Sonraki <ArrowRight size={14} />
                    </button>
                ) : null}
            </div>}
        </div>
    )
}
