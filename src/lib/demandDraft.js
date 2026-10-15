// ─────────────────────────────────────────────────────────────
// demandDraft.js — yarım kalan talep formunun taslağı
//
// 2026-10-07, Gökay: misafir talep formunu doldurup "AI ile Oluştur"a ya da
// "Gönder"e basınca girişe yönleniyordu; giriş/kayıt sonrası formdaki her
// şey kayboluyordu. Artık form doldurulurken taslak SÜREKLİ localStorage'a
// yazılıyor (bkz. useDemandForm.js), sayfaya dönülünce "Yarım kalan
// talebinize devam etmek ister misiniz?" kartı çıkıyor (GenericDemandPage).
//
// - localStorage (sessionStorage değil): kayıt/doğrulama yeni sekmede
//   açılsa ya da sekme kapansa da taslak kalsın.
// - Tek taslak tutulur (en son doldurulan kategori) — giriş sonrası
//   yönlendirme (AuthPage, ProfileSetupPage) nereye gideceğini buradan bilir.
// - 7 günden eski taslak yok sayılır; çıkış yapılınca silinir (ortak
//   bilgisayarda bir sonraki kişi görmesin, bkz. AuthContext logout).
// - Dosya yüklemeleri (File nesneleri) saklanamaz.
// ─────────────────────────────────────────────────────────────
const KEY = "toffera_demand_draft"
const MAX_AGE_MS = 7 * 24 * 3600 * 1000

export function readDemandDraft() {
    try {
        const raw = localStorage.getItem(KEY)
        if (!raw) return null
        const draft = JSON.parse(raw)
        if (!draft?.categorySlug || !draft.savedAt || Date.now() - draft.savedAt > MAX_AGE_MS) {
            localStorage.removeItem(KEY)
            return null
        }
        return draft
    } catch { return null }
}

export function saveDemandDraft(draft) {
    try { localStorage.setItem(KEY, JSON.stringify({ ...draft, savedAt: Date.now() })) } catch { /* depolama kapalı/dolu — sessizce vazgeç */ }
}

export function clearDemandDraft() {
    try { localStorage.removeItem(KEY) } catch { /* yoksay */ }
}

// Giriş/kayıt sonrası yönlendirme için: taslak varsa o talep formunun adresi.
export function demandDraftPath() {
    const d = readDemandDraft()
    return d ? `/demands/create/${d.categorySlug}` : null
}

// "5 dakika önce" gibi kısa göreli zaman (devam kartında).
export function draftAgeText(savedAt) {
    const min = Math.round((Date.now() - savedAt) / 60000)
    if (min < 1) return "az önce"
    if (min < 60) return `${min} dakika önce`
    const h = Math.round(min / 60)
    if (h < 24) return `${h} saat önce`
    return `${Math.round(h / 24)} gün önce`
}
