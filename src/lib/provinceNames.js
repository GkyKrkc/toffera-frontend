// ─────────────────────────────────────────────────────────────
// provinceNames.js
// 2026-08-24, Gökay: "il/ilçe bilgileri useTurkiyeLocation.js'e göre
// kıyaslama yapıyor, bunu biliyor musun" sorusu üzerine yapılan inceleme —
// sistemde il adları İKİ FARKLI kaynaktan geliyordu:
//   1) useTurkiyeLocation.js → api.turkiyeapi.dev — talep formu, adres,
//      bayilik başvurusu, features.il/ilce hep BURADAN yazılıyor. Bu,
//      sistemin RESMİ/kanonik il ismi kaynağı.
//   2) turkey-map-react (CityDemandMap.jsx anasayfa haritası, DealersMapPage
//      galeri/emlakçı haritası) — kendi gömülü SVG veri setinde KENDİ il
//      isimlerini taşıyor, turkiyeapi'den bağımsız, ayrı bir kaynak.
//
// 81 il tek tek karşılaştırıldı (turkiyeapi.dev/v1/provinces?fields=name
// vs. node_modules/turkey-map-react/lib/data/index.js) — TEK fark:
// kütüphane "Hakkâri" (â ile) yazıyor, turkiyeapi (ve dolayısıyla
// features.il, kullanıcı adresleri, /talepler/il/:il linkleri) "Hakkari"
// yazıyor. MySQL tarafında utf8mb4_unicode_ci collation aksanı yok
// sayıp bunu perdeliyordu, ama SAF JAVASCRIPT karşılaştırmalarında
// (ör. CityDemandMap'in "bu benim ilim mi" vurgusu, DealersMapPage'in
// hover'da işletme sayısı gösterimi) "Hakkâri" !== "Hakkari" olduğu için
// SESSİZCE kırılıyordu — Hakkari'li bir kullanıcı haritada kendi ilini
// hiç vurgulu göremez, Hakkari'ye hover'da işletme sayısı hep 0 görünürdü.
//
// Harita kütüphanesinin kendi veri setini DEĞİŞTİREMEYİZ (node_modules,
// paket güncellenince ezilir) — bunun yerine haritadan çıkan HER il adı
// (onHover/onClick/karşılaştırma) buradan geçirilip tek kanonik isme
// (turkiyeapi.dev) çevriliyor. Şu an sadece 1 kayıt var ama harita
// kütüphanesi ileride güncellenip başka bir isim değiştirirse buraya
// eklemek yeterli — sistemin geri kalanı (backend, useTurkiyeLocation)
// HİÇ dokunulmuyor, tek doğru kaynak hep turkiyeapi.dev kalıyor.
// ─────────────────────────────────────────────────────────────
const MAP_LIBRARY_TO_CANONICAL_NAME = {
    "Hakkâri": "Hakkari",
}

export function normalizeProvinceName(name) {
    if (!name) return name
    return MAP_LIBRARY_TO_CANONICAL_NAME[name] || name
}
