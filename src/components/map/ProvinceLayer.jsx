import { useEffect, useMemo, useRef } from "react"
import { GeoJSON, useMap } from "react-leaflet"
import L from "leaflet"
import { CHOROPLETH_COLORS, ZOOM } from "./mapConfig"

// ─────────────────────────────────────────────────────────────
// ProvinceLayer — düşük zoom'da il sınırları, ilan sayısına göre boyalı
// (choropleth). Orta zoom'a geçildiğinde silinmiyor, saydamlaşıyor: kullanıcı
// hangi ilde olduğunu kaybetmesin, kümeler de okunur kalsın.
//   geojson : FeatureCollection (properties.name = il adı)
//   counts  : { [il]: ilanSayısı }
//   visible : true → choropleth, false → ince sınır çizgisi
//   onSelect: (il) => void — il'e tıklanınca (isteğe bağlı)
//   unit    : tooltip'teki birim (varsayılan "ilan")
// ─────────────────────────────────────────────────────────────

// Sıfır hariç sayıları eşit aralıklı kademelere böler (en yüksek il = en koyu).
function colorFor(count, max) {
    if (!count) return CHOROPLETH_COLORS[0]
    const steps = CHOROPLETH_COLORS.length - 1
    const idx = Math.max(1, Math.ceil((count / Math.max(max, 1)) * steps))
    return CHOROPLETH_COLORS[Math.min(idx, steps)]
}

function styleFor(count, max, visible) {
    return visible
        // İlanı/işletmesi olmayan il şeffaf — eskiden açık gri %85 ile tüm
        // Türkiye beyaz bir sisle kaplanıyordu.
        ? { color: "#94a3b8", weight: 1, fillColor: colorFor(count, max), fillOpacity: count ? 0.55 : 0, opacity: 0.7 }
        : { color: "#111111", weight: 1, fillOpacity: 0, opacity: 0.25, dashArray: "3 4" }
}

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))
}

export default function ProvinceLayer({ geojson, counts, visible, onSelect, unit = "ilan" }) {
    const map = useMap()
    const layerRef = useRef(null)
    const max = useMemo(() => Math.max(0, ...Object.values(counts || {})), [counts])
    // onEachFeature bir kez (katman kurulurken) bağlanıyor; olay işleyicileri
    // güncel sayımı/görünürlüğü ref'ten okur.
    const stateRef = useRef({ counts, max, visible, onSelect })
    stateRef.current = { counts, max, visible, onSelect }

    // Stil ve tooltip'ler sayım/görünürlük değişince yerinde güncelleniyor —
    // GeoJSON katmanını yeniden kurmak (key değiştirmek) 81 poligonu baştan
    // çizdirirdi.
    useEffect(() => {
        const layer = layerRef.current
        if (!layer) return
        layer.eachLayer(l => {
            const name = l.feature.properties.name
            const count = counts?.[name] || 0
            l.setStyle(styleFor(count, max, visible))
            // Saydam modda poligonlar tıklama/hover yakalamasın.
            const el = l.getElement?.()
            if (el) el.style.pointerEvents = visible ? "" : "none"
            if (visible) {
                l.bindTooltip(
                    `<strong>${escapeHtml(name)}</strong><br>${count ? `${count.toLocaleString("tr-TR")} ${unit}` : `Henüz ${unit} yok`}`,
                    { sticky: true, className: "pm-tooltip", direction: "top", offset: [0, -8] },
                )
            } else {
                l.unbindTooltip()
            }
        })
        if (!visible) layer.bringToBack()
    }, [counts, max, visible, geojson, unit])

    const onEachFeature = (feature, l) => {
        l.on({
            mouseover: () => { if (stateRef.current.visible) l.setStyle({ weight: 2, color: "#000000" }) },
            mouseout: () => {
                const { counts: c, max: m, visible: v } = stateRef.current
                l.setStyle(styleFor(c?.[feature.properties.name] || 0, m, v))
            },
            click: () => {
                if (!stateRef.current.visible) return
                stateRef.current.onSelect?.(feature.properties.name)
                // İlin sınırlarına sığdır, ama en az kümeleme seviyesine in.
                const target = map.getBoundsZoom(l.getBounds())
                map.flyTo(l.getBounds().getCenter(), Math.max(ZOOM.PROVINCE_FOCUS, Math.min(target, 10)), { animate: true, duration: 0.8 })
            },
        })
    }

    if (!geojson) return null
    return (
        <GeoJSON
            ref={layerRef}
            data={geojson}
            style={f => styleFor(counts?.[f.properties.name] || 0, max, visible)}
            onEachFeature={onEachFeature}
            bubblingMouseEvents={false}
            renderer={L.svg({ padding: 0.5 })}
        />
    )
}
