import { useEffect, useState } from "react"
import { getSiteSettings } from "@/lib/apiCache"

// Admin panelden yönetilen sloganlar (Sistem › Genel Ayarlar › Sloganlar,
// backend SiteSetting). Yüklenene kadar loaded=false — bileşenler bu sürede
// hiçbir şey göstermez (varsayılan metnin bir an görünüp değişmesin diye).
export default function useSlogans() {
    const [state, setState] = useState({ loaded: false, slides: [], homeEnabled: false, stripEnabled: false, slideMs: 2900 })
    useEffect(() => {
        let alive = true
        getSiteSettings()
            .then(s => {
                if (!alive) return
                setState({
                    loaded: true,
                    slides: Array.isArray(s?.slogans) ? s.slogans.filter(x => x?.text?.trim()) : [],
                    homeEnabled: s?.slogans_home_enabled !== false,
                    stripEnabled: s?.slogans_strip_enabled !== false,
                    slideMs: Math.round((Number(s?.slogan_seconds) || 2.9) * 1000),
                })
            })
            .catch(() => alive && setState(st => ({ ...st, loaded: true })))
        return () => { alive = false }
    }, [])
    return state
}
