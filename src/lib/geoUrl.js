// İl/ilçe/mahalle verisi kendi sunucumuzdaki önbellekli ara katmandan gelir
// (backend GeoProxyController, 2026-11-09). Formlarda kayıtlı eski
// "https://api.turkiyeapi.dev/v1/..." adresleri çalışma anında çevrilir —
// form ayarlarını tek tek değiştirmeye gerek yok. Diğer adresler aynen kalır.
const TURKIYE_API = /^https?:\/\/api\.turkiyeapi\.dev\/v1\//i

export const proxiedUrl = url => (typeof url === "string" ? url.replace(TURKIYE_API, "/geo/") : url)
