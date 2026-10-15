// Harita etiketleri için kısa fiyat: 3450000 → "3.45 M ₺", 850000 → "850 B ₺".
// Tam fiyat popup'ta gösteriliyor (formatFullPrice).
export function formatShortPrice(value) {
    const n = Number(value)
    if (!Number.isFinite(n) || n <= 0) return null
    if (n >= 1_000_000_000) return `${trimNumber(n / 1_000_000_000)} Mr ₺`
    if (n >= 1_000_000) return `${trimNumber(n / 1_000_000)} M ₺`
    if (n >= 1_000) return `${Math.round(n / 1_000)} B ₺`
    return `${Math.round(n)} ₺`
}

export function formatFullPrice(value) {
    const n = Number(value)
    if (!Number.isFinite(n) || n <= 0) return "Fiyat belirtilmemiş"
    return `${n.toLocaleString("tr-TR", { maximumFractionDigits: 0 })} ₺`
}

// 3.4500 → "3.45", 12.0 → "12" (en fazla iki ondalık, sondaki sıfırlar atılır).
function trimNumber(n) {
    return String(Number(n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2)))
}

// 1234 → "1.234" — küme rozetinde çok büyük sayılar "12,4 B" gibi kısalır.
export function formatClusterCount(count) {
    if (count >= 10_000) return `+${(count / 1000).toFixed(0)} B`
    if (count >= 1_000) return `+${(count / 1000).toFixed(1).replace(".", ",")} B`
    return `+${count}`
}
