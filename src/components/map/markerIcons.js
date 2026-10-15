import L from "leaflet"
import { formatClusterCount } from "./mapFormat"

// Leaflet DivIcon'ları. Aynı görünüm için aynı nesne yeniden kullanılıyor —
// her render'da yeni ikon üretmek react-leaflet'e marker'ın DOM'unu baştan
// kurdurur (titreme + gereksiz iş).
const clusterCache = new Map()

// Rozet boyutu sayıyla büyür (3 kademe) — büyük kümeler ilk bakışta seçilsin.
export function clusterIcon(count) {
    const label = formatClusterCount(count)
    const tier = count >= 1000 ? "lg" : count >= 100 ? "md" : "sm"
    const key = `${tier}:${label}`
    if (!clusterCache.has(key)) {
        const size = tier === "lg" ? 56 : tier === "md" ? 46 : 38
        clusterCache.set(key, L.divIcon({
            className: "pm-icon",
            html: `<span class="pm-cluster pm-cluster--${tier}">${label}</span>`,
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
        }))
    }
    return clusterCache.get(key)
}
