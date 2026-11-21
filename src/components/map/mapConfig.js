// Emlak haritası zoom eşikleri — tek yerde, bileşenler buradan okur.
export const ZOOM = {
    MIN: 5,
    MAX: 18,
    // ≤ PROVINCE_MAX: il sınırları (choropleth), noktalar gizli.
    PROVINCE_MAX: 7,
    // supercluster bu zoom'a kadar kümeler; STREET_MIN ve üstünde her ilan
    // tek tek fiyat etiketiyle görünür.
    CLUSTER_MAX: 14,
    STREET_MIN: 15,
    // İl'e tıklanınca yaklaşılan seviye (ilk kümeleme seviyesi).
    PROVINCE_FOCUS: 8,
}

// Kesirli zoom (MapLibre) için il modu sınırı — sayfa ve harita aynı kuralı kullanır.
export const isProvinceMode = zoom => zoom < ZOOM.PROVINCE_MAX + 0.5

export const TURKEY_BOUNDS = [[35.7, 25.5], [42.2, 44.9]]

// Altlık: OpenFreeMap vektör karoları (bkz. Basemap.jsx) — Retina'da keskin,
// ücretsiz, anahtarsız. WebGL yoksa RASTER_FALLBACK (OSM PNG) kullanılır.
export const VECTOR_BASEMAP = {
    style: "https://tiles.openfreemap.org/styles/liberty",
    attribution:
        '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> katkıcıları · İl sınırları: <a href="https://www.geoboundaries.org" target="_blank" rel="noopener">geoBoundaries</a> (CC BY 4.0)',
}

// Leaflet + MapLibre eklentisi stilin kendi kaynak yazısını zaten ekliyor;
// orada sadece il sınırı kaynağı eklenir (yazı iki kez çıkmasın).
export const BOUNDARY_ATTRIBUTION = 'İl sınırları: <a href="https://www.geoboundaries.org" target="_blank" rel="noopener">geoBoundaries</a> (CC BY 4.0)'

export const RASTER_FALLBACK = {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları · İl sınırları: <a href="https://www.geoboundaries.org">geoBoundaries</a> (CC BY 4.0)',
    maxZoom: 19,
}

export const SUPERCLUSTER_OPTIONS = {
    radius: 90,
    maxZoom: ZOOM.CLUSTER_MAX,
    minPoints: 2,
}

// Choropleth renk skalası (açıktan koyuya, sitenin mor aksanı).
export const CHOROPLETH_COLORS = ["#f3f4f6", "#fef9c3", "#fef08a", "#fde047", "#facc15", "#eab308", "#a16207"]

// ── Emlak haritası v2 (2026-09-30, Gökay'ın yenisahibi referansı) ──────
// Bölgeler ortalama fiyata göre boyanır: ucuz → yeşil, orta → sarı,
// pahalı → kırmızı (referanstaki skala). Açıktan koyuya değil, fiyat
// seviyesini anlatan bir renk dizisi.
export const PRICE_COLORS = ["#4ade80", "#a3e635", "#facc15", "#fb923c", "#ef4444"]

// Sınır çizgileri — seviyeler birbirinden ayırt edilsin diye farklı renk/kalınlık.
export const BORDER = {
    province: "#334155",   // il: koyu lacivert-gri, kalın
    district: "#2563eb",   // ilçe: mavi
    neighborhood: "#a16207", // mahalle: koyu sarı
    selected: "#0f172a",
}

export const SATELLITE = {
    tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
    attribution: "Uydu: © Esri",
}

// Talep yoğunluğu renkleri (az → çok) — fiyat skalasından ayrı, marka moru.
export const DEMAND_COLORS = ["#fef9c3", "#fde047", "#facc15", "#eab308", "#a16207"]
