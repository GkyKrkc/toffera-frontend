// ─────────────────────────────────────────────────────────────
// apiCache.js
// 2026-08-24, Gökay: talepler/il sayfasında (ve aslında sitenin her
// yerinde) "ara sıra 429 Too Many Requests / sunucuyla bağlantıda geçici
// bir sorun oldu" şikayeti. Kök sebep: kategori ağacı (GET /categories)
// ve şirket bilgisi (GET /company-info) neredeyse hiç değişmeyen veriler
// olmasına rağmen 13 farklı sayfa/component KENDİ BAŞINA, birbirinden
// habersiz, her mount'ta ayrı bir istek atıyordu (HomePage, VitrinPage,
// MarketPage, CityDemandsPage, CategoryTree, QuickCreateButtons,
// PortfolioSidebar, PortfolioCategoryPage, PortfolioCategoryFormPage,
// GenericDemandPage, vehicle/index, realestate/index, Footer,
// ContactPage). Bu uçlar backend'de auth:sanctum OLMADAN "herkese açık"
// grupta (bkz. routes/api.php) — yani giriş yapmış olsan bile IP bazlı,
// TÜM ziyaretçiler arasında paylaşımlı 60/dk (şimdi yükseltildi) kovadan
// harcıyorlar. Sayfalar arası gezinme + kategori/yaprak tıklamaları bu
// kovayı hızla dolduruyordu.
//
// Çözüm: modül seviyesinde TEK bir promise cache'i. İlk çağıran gerçek
// isteği atar, TTL süresince (5 dk) sonraki TÜM çağıranlar (aynı anda
// mount olan birden fazla component dahil) AYNI promise'i paylaşır —
// network isteği başına sadece BİR HTTP çağrısı gider. Hata durumunda
// cache hemen temizlenir ki bir sonraki çağıran tekrar denesin.
//
// Not: axios response'unun `.data`'sını ÇÖZÜLMÜŞ halde döndürür (yani
// `getCategories().then(data => ...)` — `r.data` değil, doğrudan `data`).
// Eskiden `api.get("/categories").then(r => setX(r.data || []))` yazan
// yerler artık `getCategories().then(data => setX(data || []))` olarak
// güncellendi.

import api from "./axios"

const TTL_MS = 5 * 60 * 1000 // 5 dakika

function makeCachedFetcher(url) {
    let cache = null // { promise, timestamp }

    return function fetchCached({ force = false } = {}) {
        const isStale = !cache || (Date.now() - cache.timestamp > TTL_MS)
        if (force || isStale) {
            const promise = api.get(url).then(r => r.data)
            cache = { promise, timestamp: Date.now() }
            promise.catch(() => {
                // Başarısız isteği cache'lemeyelim — bir sonraki çağıran tekrar denesin.
                if (cache && cache.promise === promise) cache = null
            })
        }
        return cache.promise
    }
}

export const getCategories = makeCachedFetcher("/categories")
export const getCompanyInfo = makeCachedFetcher("/company-info")
// 2026-10-07: genel site ayarları (tanıtım turu, sloganlar) — Header her
// sayfada slogan şeridi için okuyor, istek başına tek çağrı.
export const getSiteSettings = makeCachedFetcher("/site-settings")
