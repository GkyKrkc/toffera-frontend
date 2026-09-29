// Seçenek listelerinin (select/radio/checkbox/multiselect) SABİT value /
// DEĞİŞEBİLİR label ayrımı — admin/src/components/categories/optionUtils.js
// ile AYNI mantık (bkz. o dosyanın başındaki uzun not, Gökay'ın 2026-08-26
// isteği). Bu kopya SADECE OKUMA amaçlı: frontend hiçbir zaman yeni bir
// seçenek TANIMLAMAZ, sadece admin'in kaydettiği options dizisini (eski
// düz string dizisi YA DA yeni {value,label} dizisi olabilir) normalize
// edip gösterir — iki dosyanın ayrı tutulmasının sebebi bu iki app'in
// (admin/frontend) ayrı build/deploy edilmesi, ortak bir paket yok.

function slugify(s) {
    const map = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", İ: "i" }
    return (s || "")
        .toLowerCase()
        .replace(/[çğışöüİ]/g, ch => map[ch] ?? ch)
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "") || "secenek"
}

function uniqueValue(base, taken) {
    if (!taken.has(base)) return base
    let i = 2
    while (taken.has(`${base}_${i}`)) i++
    return `${base}_${i}`
}

// [str, ...] veya [{value,label}, ...] — ne gelirse gelsin [{value,label}]
// döner. value zaten varsa DOKUNULMAZ, yoksa (eski düz string kaydı)
// label'dan üretilir — bu üretim SADECE görüntüleme/seçim anındadır,
// backend'e hiçbir şey YAZMAZ (yazma admin tarafında olur).
export function normalizeOptions(rawOptions) {
    const taken = new Set()
    return (rawOptions || []).map(opt => {
        if (opt && typeof opt === "object" && !Array.isArray(opt)) {
            const label = opt.label ?? String(opt.value ?? "")
            const value = opt.value || uniqueValue(slugify(label), taken)
            taken.add(value)
            return { value, label }
        }
        const label = String(opt ?? "")
        const value = uniqueValue(slugify(label), taken)
        taken.add(value)
        return { value, label }
    })
}
