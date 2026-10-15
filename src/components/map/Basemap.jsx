import { useEffect, useState } from "react"
import { TileLayer, useMap } from "react-leaflet"
import "maplibre-gl/dist/maplibre-gl.css"
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet"
import { BOUNDARY_ATTRIBUTION, RASTER_FALLBACK, VECTOR_BASEMAP } from "./mapConfig"

// ─────────────────────────────────────────────────────────────
// Basemap — haritaların altlığı (2026-09-30, Gökay: "görüntü yenisahibi'deki
// gibi net değil"). OSM'nin 256 px PNG karoları Retina ekranlarda 2 kat
// büyütüldüğü için bulanık görünüyordu. Artık OpenFreeMap vektör karoları
// (MapLibre GL, Leaflet katmanı olarak): yazı/yol her ekranda keskin, API
// anahtarı ve kullanım sınırı yok. Leaflet katmanları (il sınırları, kümeler,
// pinler) aynen üstte çalışmaya devam eder.
// WebGL yoksa (eski cihaz/tarayıcı) eski raster altlığa (OSM) düşer.
// Emlak haritası (PropertyMap.jsx) bunu kullanmıyor — doğrudan MapLibre.
// ─────────────────────────────────────────────────────────────

function webglSupported() {
    try {
        const canvas = document.createElement("canvas")
        return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"))
    } catch {
        return false
    }
}

// Not (2026-09-30): eskiden ilk "error" olayında raster'a düşülüyordu; stil
// yüklenirken gelen önemsiz bir karo/glyph hatası bile tetikleyip vektörü
// sessizce devre dışı bırakıyordu (bulanık harita şikâyetinin kök nedeni).
// Artık yalnızca WebGL yoksa raster'a düşülür. pixelRatio ≥ 2: referans
// sitedeki gibi 1x/1.5x ekranlarda da süper örneklemeli, keskin çizim.
function VectorLayer() {
    const map = useMap()
    useEffect(() => {
        const layer = maplibreGL({
            style: VECTOR_BASEMAP.style,
            interactive: false,
            pixelRatio: Math.max(window.devicePixelRatio || 1, 2),
        })
        layer.addTo(map)
        map.attributionControl?.addAttribution(BOUNDARY_ATTRIBUTION)
        return () => {
            map.attributionControl?.removeAttribution(BOUNDARY_ATTRIBUTION)
            map.removeLayer(layer)
        }
    }, [map])
    return null
}

export default function Basemap() {
    const [vector] = useState(() => webglSupported())
    if (!vector) return <TileLayer {...RASTER_FALLBACK} />
    return <VectorLayer />
}
