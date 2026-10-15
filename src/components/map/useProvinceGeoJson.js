import { useEffect, useState } from "react"
import { loadProvinces } from "./geoData"

// İl sınırları GeoJSON'u (bkz. geoData.js) — Galeri/Emlakçı Bul ve emlak haritası.
export default function useProvinceGeoJson() {
    const [state, setState] = useState({ data: null, error: null })
    useEffect(() => {
        let cancelled = false
        loadProvinces()
            .then(data => { if (!cancelled) setState({ data, error: null }) })
            .catch(error => { if (!cancelled) setState({ data: null, error }) })
        return () => { cancelled = true }
    }, [])
    return state
}
