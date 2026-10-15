import { useEffect, useMemo, useRef, useState } from "react"
import api from "@/lib/axios"
import { filterMock, getMockListings } from "./mockListings"
import { statsFromPoints } from "./geoData"

// ─────────────────────────────────────────────────────────────
// usePropertyMapData — emlak haritasının veri katmanı (sunumdan ayrı).
//   source     : "api" | "mock"
//   viewport   : { bbox, zoom } | null   (PropertyMap onViewportChange)
//   filters    : { islem?: "satilik"|"kiralik", min_price?, max_price? }
//   selectedIl : seçili il adı (ilçe istatistikleri için)
//   provinces  : il sınırları (örnek veri il içine üretilsin diye)
//   districts  : seçili ilin ilçe sınırları (örnek veride ilçe istatistiği için)
// Döner: { provinceStats, districtStats, total, listings, loading, error, truncated }
//   *Stats: { [bölge]: { count, avg, min, max } }
//
// Performans:
//  - İstatistikler filtre değişince bir kez; ilçe istatistikleri il seçilince.
//  - Noktalar görünen alanın %50 genişletilmiş hâli için istenir; yeni görünüm
//    önceki alanın içindeyse (ve sonuç kesilmemişse) istek atılmaz.
//  - Sürükleme bitince 250 ms beklenir, önceki istek iptal edilir.
// ─────────────────────────────────────────────────────────────

const DEBOUNCE_MS = 250

function expand([w, s, e, n], ratio = 0.5) {
    const dx = (e - w) * ratio
    const dy = (n - s) * ratio
    const r = v => Math.round(v * 1000) / 1000
    return [r(w - dx), r(s - dy), r(e + dx), r(n + dy)]
}

function contains(outer, inner) {
    return outer && inner[0] >= outer[0] && inner[1] >= outer[1] && inner[2] <= outer[2] && inner[3] <= outer[3]
}

function inBbox(l, [w, s, e, n]) {
    return l.lng >= w && l.lng <= e && l.lat >= s && l.lat <= n
}

function cleanParams(filters) {
    return Object.fromEntries(Object.entries(filters || {}).filter(([, v]) => v !== "" && v !== null && v !== undefined))
}

export default function usePropertyMapData({ enabled = true, type = "gayrimenkul", source = "api", viewport, filters, selectedIl, provinces, districts }) {
    const [provinceStats, setProvinceStats] = useState({})
    const [districtStats, setDistrictStats] = useState({})
    const [listings, setListings] = useState([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)
    const [truncated, setTruncated] = useState(false)
    const loadedRef = useRef({ bbox: null, truncated: false, key: null })

    const params = useMemo(() => ({ ...cleanParams(filters), type }), [filters, type])
    const paramsKey = JSON.stringify(params)

    // Örnek veri: filtrelenmiş tüm noktalar (bellekte).
    const mockAll = useMemo(
        // Örnek veri yalnızca emlak için; diğer türlerde boş.
        () => (source === "mock" && provinces ? (type === "gayrimenkul" ? filterMock(getMockListings(provinces), params) : []) : null),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [source, provinces, paramsKey],
    )

    // ── İl istatistikleri
    useEffect(() => {
        if (!enabled) return
        if (source === "mock") {
            if (!mockAll) return
            const acc = {}
            for (const l of mockAll) {
                const a = (acc[l.il] ||= { count: 0, sum: 0, min: null, max: null })
                a.count++; a.sum += l.price
                a.min = a.min === null ? l.price : Math.min(a.min, l.price)
                a.max = a.max === null ? l.price : Math.max(a.max, l.price)
            }
            setProvinceStats(Object.fromEntries(Object.entries(acc).map(([k, a]) => [k, { count: a.count, avg: Math.round(a.sum / a.count), min: a.min, max: a.max }])))
            return
        }
        let cancelled = false
        api.get("/public/portfolio-map/summary", { params })
            .then(res => { if (!cancelled) setProvinceStats(Array.isArray(res.data.data) ? {} : res.data.data || {}) })
            .catch(() => { if (!cancelled) setError("İl bilgileri yüklenemedi.") })
        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, source, paramsKey, mockAll])

    // ── İlçe istatistikleri (il seçiliyken)
    useEffect(() => {
        if (!enabled || !selectedIl) { setDistrictStats({}); return }
        if (source === "mock") {
            if (!mockAll || !districts) return
            setDistrictStats(statsFromPoints(mockAll.filter(l => l.il === selectedIl), districts.features))
            return
        }
        let cancelled = false
        api.get("/public/portfolio-map/districts", { params: { il: selectedIl, ...params } })
            .then(res => { if (!cancelled) setDistrictStats(Array.isArray(res.data.data) ? {} : res.data.data || {}) })
            .catch(() => { if (!cancelled) setDistrictStats({}) })
        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, source, selectedIl, paramsKey, mockAll, districts])

    // ── Görünen alandaki noktalar (her zoom'da — liste paneli de bunları gösterir)
    const bbox = viewport?.bbox
    const bboxKey = bbox ? bbox.map(v => v.toFixed(4)).join(",") : ""

    useEffect(() => {
        if (!enabled || !bbox) return
        const key = `${source}:${paramsKey}`
        const loaded = loadedRef.current
        if (loaded.key === key && !loaded.truncated && contains(loaded.bbox, bbox)) return

        const target = expand(bbox)
        if (source === "mock") {
            if (!mockAll) return
            setListings(mockAll.filter(l => inBbox(l, target)))
            loadedRef.current = { bbox: target, truncated: false, key }
            return
        }

        const controller = new AbortController()
        const timer = setTimeout(() => {
            setLoading(true)
            api.get("/public/portfolio-map/points", {
                params: { bbox: target.join(","), ...params },
                signal: controller.signal,
            })
                .then(res => {
                    setListings(res.data.data || [])
                    setTruncated(!!res.data.truncated)
                    setError(null)
                    loadedRef.current = { bbox: target, truncated: !!res.data.truncated, key }
                })
                .catch(err => {
                    if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return
                    setError("İlanlar yüklenemedi. Haritayı kaydırarak tekrar deneyin.")
                })
                .finally(() => { if (!controller.signal.aborted) setLoading(false) })
        }, DEBOUNCE_MS)

        return () => { clearTimeout(timer); controller.abort() }
        // bbox her moveend'de yeni referans; değer karşılaştırması bboxKey ile.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, bboxKey, source, paramsKey, mockAll])

    const total = useMemo(() => Object.values(provinceStats).reduce((a, s) => a + (s.count || 0), 0), [provinceStats])
    return { provinceStats, districtStats, total, listings, loading, error, truncated }
}
