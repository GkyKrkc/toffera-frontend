export function sanitizePrice(val) {
    return String(val).replace(/[^0-9]/g, "")
}

export const BOYA_OPTIONS    = ["1-3 Parça", "3-5 Parça", "5+ Parça"]
export const DEGISEN_OPTIONS = ["1-3 Parça", "3-5 Parça", "5+ Parça"]
export const KABUL_EDILEMEZ_OPTIONS = [
    "Ön Kaput", "Tavan", "Sağ Ön Çamurluk", "Sol Ön Çamurluk",
    "Bagaj Kapağı", "Direkler (A/B/C)", "Podye / Şase", "Motor",
    "Sel / Su Baskını", "İç Döşeme Hasarı", "Ağır Koku",
]
export const TESLIM_TARIHI_OPTIONS = [
    "Hazır / Hemen", "3-6 Ay", "6-12 Ay", "1-2 Yıl", "2+ Yıl (proje aşaması)",
]
export const DURATION_PRESETS = [
    { label:"1 Gün", hrs:24 },
    { label:"2 Gün", hrs:48 },
    { label:"3 Gün", hrs:72 },
    { label:"5 Gün", hrs:120 },
]

// NOT: Burada eskiden UZMANLIK_MAP + buildTitle()/buildDescription() vardı —
// dinamik motora geçişten (bkz. vehicle/index.jsx, GenericDemandPage.jsx
// buildAutoTitleDescription) kalma ÖLÜ kod: backend hiçbir zaman
// "uzmanlik_alani" alanını okumuyordu (DemandController::store() validate()
// kurallarında yok, hiçbir yerde $request->input() ile de okunmuyor —
// grep ile doğrulandı) ve buildTitle/buildDescription artık hiçbir yerden
// çağrılmıyordu. "Hangi talebin hangi uzmana gideceği" segmentasyonu
// GERÇEKTE tamamen category_id + user_category_permissions üzerinden
// çalışıyor (bkz. CategoryAccessService, PortfolioMatcher) — "uzmanlık
// alanı" diye ayrı bir yönlendirme boyutu hiç var olmamış. Dinamik mimari
// yol haritasının (backend/docs/DINAMIK_MIMARI_YOL_HARITASI.md) Faz 1
// kapsamında, bu ölü kodun Vasıta/Emlak'ı jenerik motora geçişte
// "korunması gereken bir mekanizma" sanılmaması için kaldırıldı.