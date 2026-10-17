// ─────────────────────────────────────────────────────────────
// Radar (2026-10-13, Gökay) — kayıtlı takip: il/ilçe/kategori/filtre/arama.
// Eşleşen yeni talepte site bildirimi + isteğe bağlı günlük e-posta özeti
// (backend RadarMatcher / radars:digest). Portföyden bağımsız, herkes kullanır.
// ─────────────────────────────────────────────────────────────
import api from "@/lib/axios"

const PENDING_KEY = "tm_pending_radar"

// Kriterleri karşılaştırılabilir hale getir (boş değerler atılır).
export function normalizeCriteria(c = {}) {
    const out = {}
    if (c.target === "listings") out.target = "listings" // Radar 2. aşama: satıcı ilanları
    if (c.il) out.il = c.il
    if (c.il && c.ilce) out.ilce = c.ilce
    if (c.category_slug) out.category_slug = c.category_slug
    const f = Object.fromEntries(Object.entries(c.filters || {}).filter(([, v]) => !(v === null || v === "" || v === false || (Array.isArray(v) && v.length === 0))))
    if (out.category_slug && Object.keys(f).length) out.filters = f
    if (c.search?.trim()) out.search = c.search.trim()
    return out
}

const withTarget = c => ({ ...c, target: c?.target || "demands" })
export const sameCriteria = (a, b) => JSON.stringify(sortKeys({ ...normalizeCriteria(a), target: withTarget(a).target })) === JSON.stringify(sortKeys({ ...normalizeCriteria(b), target: withTarget(b).target }))
function sortKeys(o) {
    if (!o || typeof o !== "object" || Array.isArray(o)) return o
    return Object.fromEntries(Object.keys(o).sort().map(k => [k, sortKeys(o[k])]))
}

// Radar listesi tek istekte paylaşılır (sayfadaki birden çok düğme aynı listeyi kullanır).
let cache = null
export function fetchRadars(force = false) {
    if (!cache || force) cache = api.get("/radars").then(r => r.data).catch(e => { cache = null; throw e })
    return cache
}
export const invalidateRadars = () => { cache = null }

export async function createRadar(criteria) {
    const res = await api.post("/radars", normalizeCriteria(criteria))
    invalidateRadars()
    return res.data
}

// Misafir "Radara ekle"ye basınca seçim saklanır; girişten sonra Header oluşturur.
export function savePendingRadar(criteria) {
    try { localStorage.setItem(PENDING_KEY, JSON.stringify(normalizeCriteria(criteria))) } catch { /* yok say */ }
}
export function takePendingRadar() {
    try {
        const raw = localStorage.getItem(PENDING_KEY)
        localStorage.removeItem(PENDING_KEY)
        return raw ? JSON.parse(raw) : null
    } catch { return null }
}

// Radar kriterlerinden liste adresi — "Listeyi aç".
export function radarListUrl(r) {
    if (r.target === "listings") return "/vitrin" // Vitrin filtreleri adresten okunmuyor — sayfada seçilir
    const q = new URLSearchParams()
    if (r.category_slug) q.set("kategori", r.category_slug)
    if (r.il && r.ilce) q.set("ilce", r.ilce)
    if (r.search) q.set("ara", r.search)
    if (r.filters && Object.keys(r.filters).length) q.set("f", JSON.stringify(r.filters))
    const base = r.il ? `/talepler/il/${encodeURIComponent(r.il)}` : "/market"
    return q.toString() ? `${base}?${q}` : base
}
