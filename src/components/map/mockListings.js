import { TURKEY_PROVINCE_CENTERS } from "@/data/turkeyProvinceCenters"
import { featureBbox, pointInFeature } from "./geoData"

// ─────────────────────────────────────────────────────────────
// Örnek (mock) ilan verisi — SADECE demo/geliştirme içindir
// (/emlak-haritasi?demo=1). Sayfa bu moddayken "örnek veri" uyarısı
// gösterir; gerçek ilanlarla karıştırılmaz. Tohumlu (seeded) üretim: her
// açılışta aynı noktalar. Noktalar ilin sınırları İÇİNDE üretilir (denize
// düşmez). Çıktı şekli backend GET /public/portfolio-map/points ile aynı.
// ─────────────────────────────────────────────────────────────

const CITY_WEIGHTS = {
    "İstanbul": 34, "Ankara": 14, "İzmir": 12, "Antalya": 8, "Bursa": 7, "Kocaeli": 4,
    "Konya": 4, "Mersin": 3, "Muğla": 3, "Adana": 3, "Eskişehir": 2, "Kayseri": 2,
    "Samsun": 2, "Trabzon": 2, "Gaziantep": 2, "Tekirdağ": 2, "Sakarya": 1, "Denizli": 1,
    "Aydın": 1, "Balıkesir": 1, "Yozgat": 1, "Afyonkarahisar": 1, "Kahramanmaraş": 2, "Malatya": 1,
}
// Büyükşehirlerde fiyat seviyesi daha yüksek (renk skalası anlamlı görünsün).
const CITY_PRICE = { "İstanbul": 1.8, "Muğla": 1.6, "Antalya": 1.4, "İzmir": 1.4, "Ankara": 1.1, "Kocaeli": 1.1, "Bursa": 1.0 }

const KINDS = [
    ["1+1 Satılık Daire", 2_200_000, "satilik"], ["2+1 Satılık Daire", 3_400_000, "satilik"], ["3+1 Satılık Daire", 4_900_000, "satilik"],
    ["4+1 Satılık Dubleks", 8_500_000, "satilik"], ["Satılık Müstakil Ev", 6_200_000, "satilik"], ["Satılık Villa", 18_000_000, "satilik"],
    ["Satılık Konut İmarlı Arsa", 2_800_000, "satilik"], ["Satılık Dükkan", 5_600_000, "satilik"],
    ["2+1 Kiralık Daire", 22_000, "kiralik"], ["3+1 Kiralık Daire", 32_000, "kiralik"], ["Kiralık Ofis", 45_000, "kiralik"],
]

function prng(seed) {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

function gaussian(rand) {
    const u = Math.max(rand(), 1e-9)
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand())
}

let cache = null

// provinces: il sınırları FeatureCollection (noktaları il içine sınırlamak için).
export function getMockListings(provinces, total = 2400) {
    if (cache) return cache
    const rand = prng(20260930)
    const weightSum = Object.values(CITY_WEIGHTS).reduce((a, b) => a + b, 0)
    const byName = Object.fromEntries((provinces?.features || []).map(f => [f.properties.name, f]))
    const listings = []
    let id = 1

    for (const [il, weight] of Object.entries(CITY_WEIGHTS)) {
        const center = TURKEY_PROVINCE_CENTERS[il]
        const feature = byName[il]
        if (!center || !feature) continue
        const [w, s, e, n] = featureBbox(feature)
        const count = Math.round((weight / weightSum) * total)
        const spread = weight > 10 ? 0.09 : weight > 3 ? 0.06 : 0.035
        for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
            // Çoğu nokta merkezde yoğun, bir kısmı ilin geneline dağılmış.
            const wide = rand() < 0.15
            const lat = wide ? s + rand() * (n - s) : center[0] + gaussian(rand) * spread
            const lng = wide ? w + rand() * (e - w) : center[1] + gaussian(rand) * spread * 1.3
            if (!pointInFeature([lng, lat], feature)) continue
            const [title, base, islem] = KINDS[Math.floor(rand() * KINDS.length)]
            const factor = (CITY_PRICE[il] || 0.8) * (0.6 + rand() * 0.9)
            const step = islem === "kiralik" ? 500 : 10_000
            listings.push({
                id: id++,
                title: `${il}'de ${title}`,
                price: Math.round((base * factor) / step) * step,
                lat: +lat.toFixed(6),
                lng: +lng.toFixed(6),
                approx: false,
                cover_url: null,
                category: islem === "kiralik" ? "Kiralık" : "Satılık",
                islem,
                il,
                ilce: null,
            })
            i++
        }
    }
    cache = listings
    return listings
}

export function filterMock(listings, { islem, min_price, max_price } = {}) {
    return listings.filter(l =>
        (!islem || l.islem === islem) &&
        (!min_price || l.price >= Number(min_price)) &&
        (!max_price || l.price <= Number(max_price)))
}
