// 2026-12-03, Gökay: alan sınırları ve biçimleri — sunucudaki DynamicFieldValidator::LIMITS ile aynı tablo
// (mobil: lib/fieldLimits.ts). Burada yalnızca anında uyarı için; asıl kontrol sunucuda.
export const FIELD_LIMITS = {
    km: [0, 2000000, "km"], takas_km: [0, 2000000, "km"],
    metrekare: [1, 1000000, "m²"], net_metrekare: [1, 1000000, "m²"], min_metrekare: [1, 1000000, "m²"], max_metrekare: [1, 1000000, "m²"],
    bina_yasi: [0, 200, "yıl"], max_bina_yasi: [0, 200, "yıl"], kat_sayisi: [1, 200, "kat"], min_kat_sayisi: [1, 200, "kat"],
    tramer_tutari: [0, 100000000, "₺"], tramer_tutari_2: [0, 100000000, "₺"], tramer_limit: [0, 100000000, "₺"],
    aidat: [0, 1000000, "₺"], depozito: [0, 100000000, "₺"], takas_fiyat: [0, 1000000000, "₺"],
    yatak_kapasitesi: [1, 100000, ""], min_yatak: [1, 100000, ""], tesis_oda: [1, 100000, ""], min_oda: [1, 100000, ""],
    kalan_yil: [0, 99, "yıl"], hafta_sayisi_adet: [1, 52, "hafta"],
}
const DEFAULT_NUMBER = [0, 1000000000000, ""]
const PAIRS = [["min_metrekare", "max_metrekare"], ["min_kat_sayisi", "kat_sayisi"], ["model_yili_min", "model_yili_max"]]
const DAY = 86400000
const DATE_RANGES = { muayene_tarihi: [3 * 365, 3 * 365], muayene_tarihi_2: [3 * 365, 3 * 365], tramer_tarihi: [40 * 365, 0], tramer_tarihi_2: [40 * 365, 0] }
export const UPPERCASE_KEYS = new Set(["plaka", "sasi_no"])
const PATTERNS = {
    plaka: [/^(0[1-9]|[1-7][0-9]|8[01])\s?[A-Z]{1,3}\s?[0-9]{2,4}$/u, "Plaka biçimi geçersiz (ör. 34 ABC 123)."],
    sasi_no: [/^[A-HJ-NPR-Z0-9]{17}$/, "Şasi numarası 17 karakter olmalı (I, O, Q harfleri kullanılmaz)."],
}
const fmt = n => Number(n).toLocaleString("tr-TR")
const dstr = d => d.toLocaleDateString("tr-TR")

/** Girilen değer sınır/biçim dışındaysa hata metni, değilse null. values: aynı formdaki diğer değerler (çift kontrolü). */
export function fieldLimitError(field, value, values = {}) {
    if (!field || value === undefined || value === null || value === "" || Array.isArray(value) || typeof value === "object") return null
    const key = field.key
    // en az ≤ en çok (her alan tipinde)
    for (const [a, b] of PAIRS) {
        if (key === b && values[a] !== undefined && values[a] !== null && values[a] !== "" && Number(values[a]) > Number(value)) return `${field.label}, en az değerden küçük olamaz.`
    }
    if (field.type === "number") {
        const n = Number(value)
        if (!Number.isFinite(n)) return `${field.label} sayı olmalı.`
        const [min, max, unit] = FIELD_LIMITS[key] || DEFAULT_NUMBER
        if (n < min || n > max) return `${field.label} ${fmt(min)} ile ${fmt(max)}${unit ? ` ${unit}` : ""} arasında olmalı.`
        return null
    }
    if (field.type === "date") {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return `${field.label} geçerli bir tarih olmalı.`
        const [y, m, dd] = String(value).split("-").map(Number)
        const d = new Date(y, m - 1, dd)
        if (d.getFullYear() !== y || d.getMonth() !== m - 1 || d.getDate() !== dd) return `${field.label} geçerli bir tarih olmalı.`
        const [back, fwd] = DATE_RANGES[key] || [150 * 365, 10 * 365]
        const today = new Date(); today.setHours(0, 0, 0, 0)
        const from = new Date(today.getTime() - back * DAY), to = new Date(today.getTime() + fwd * DAY)
        if (d < from || d > to) return `${field.label} ${dstr(from)} ile ${dstr(to)} arasında olmalı.`
        return null
    }
    if (PATTERNS[key]) {
        const [re, msg] = PATTERNS[key]
        return re.test(String(value).trim().toLocaleUpperCase("tr-TR")) ? null : msg
    }
    return null
}

/** Tarih alanı için <input type=date> min/max. */
export function dateBounds(key) {
    const [back, fwd] = DATE_RANGES[key] || [150 * 365, 10 * 365]
    const t = new Date(); t.setHours(12, 0, 0, 0)
    const iso = d => d.toISOString().slice(0, 10)
    return { min: iso(new Date(t.getTime() - back * DAY)), max: iso(new Date(t.getTime() + fwd * DAY)) }
}
