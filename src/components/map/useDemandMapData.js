import { useEffect, useState } from "react"
import api from "@/lib/axios"

// ─────────────────────────────────────────────────────────────
// useDemandMapData — talep haritasının verisi (sadece bölge bazlı sayılar;
// talep verenin nokta konumu hiç yok — bkz. backend DemandMapController).
//   kategori : kategori slug'ı (boş = tümü)
//   il, ilce : seçim
// Döner: { provinceStats, districtStats, nbStats, nbUnspecified, total, error }
//   *Stats: { [bölge]: { count } }
// ─────────────────────────────────────────────────────────────
export default function useDemandMapData({ enabled = true, kategori, il, ilce }) {
    const [provinceStats, setProvinceStats] = useState({})
    const [districtStats, setDistrictStats] = useState({})
    const [nb, setNb] = useState({ stats: {}, unspecified: 0 })
    const [total, setTotal] = useState(0)
    const [error, setError] = useState(null)
    const params = kategori ? { kategori } : {}

    useEffect(() => {
        if (!enabled) return
        let cancelled = false
        api.get("/public/demand-map/summary", { params })
            .then(r => { if (!cancelled) { setProvinceStats(r.data.data || {}); setTotal(r.data.total || 0); setError(null) } })
            .catch(() => { if (!cancelled) setError("Talep bilgileri yüklenemedi.") })
        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, kategori])

    useEffect(() => {
        setDistrictStats({})
        if (!enabled || !il) return
        let cancelled = false
        api.get("/public/demand-map/districts", { params: { ...params, il } })
            .then(r => { if (!cancelled) setDistrictStats(r.data.data || {}) })
            .catch(() => {})
        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, kategori, il])

    useEffect(() => {
        setNb({ stats: {}, unspecified: 0 })
        if (!enabled || !il || !ilce) return
        let cancelled = false
        api.get("/public/demand-map/neighborhoods", { params: { ...params, il, ilce } })
            .then(r => { if (!cancelled) setNb({ stats: r.data.data || {}, unspecified: r.data.unspecified || 0 }) })
            .catch(() => {})
        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, kategori, il, ilce])

    return { provinceStats, districtStats, nbStats: nb.stats, nbUnspecified: nb.unspecified, total, error }
}
