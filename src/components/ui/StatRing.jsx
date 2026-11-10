import { useEffect, useState } from "react"

// Dairesel istatistik — anasayfa harita panelinin altındaki halkayla aynı dil
// (CityDemandMap.jsx): renkli halka 0'dan dolar, ortadaki sayı sayarak artar.
// 2026-11-10, Gökay: panelimdeki düz sayı kutuları yerine.
const COLORS = {
    purple: { bar: "text-purple-500", text: "text-purple-700" },
    green: { bar: "text-green-500", text: "text-green-700" },
    teal: { bar: "text-teal-500", text: "text-teal-700" },
    orange: { bar: "text-orange-500", text: "text-orange-700" },
    indigo: { bar: "text-indigo-500", text: "text-indigo-700" },
}
const RING = "M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"

function useCountUp(target, duration = 900) {
    const [v, setV] = useState(0)
    useEffect(() => {
        if (target == null) return
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setV(target); return }
        let raf
        const start = performance.now()
        const tick = now => {
            const p = Math.min(1, (now - start) / duration)
            setV(Math.round(target * (1 - Math.pow(1 - p, 3))))
            if (p < 1) raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(raf)
    }, [target, duration])
    return v
}

// value: sayı (null = yükleniyor), percent: halkanın doluluk oranı (0–100).
export default function StatRing({ value, percent = 0, label, desc, color = "purple" }) {
    const c = COLORS[color] || COLORS.purple
    const shown = useCountUp(value)
    const [filled, setFilled] = useState(false)
    useEffect(() => {
        if (value == null) return
        const t = setTimeout(() => setFilled(true), 100)
        return () => clearTimeout(t)
    }, [value])
    const dash = Math.max(0, Math.min(100, percent))
    return (
        <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3 text-center sm:text-left bg-white border border-gray-200 rounded-lg px-3 py-3 min-w-0">
            <div className="relative w-12 h-12 shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                    <path className="text-gray-100 stroke-current" strokeWidth="3.6" fill="none" d={RING} />
                    {dash > 0 && (
                        <path className={`${c.bar} stroke-current transition-all duration-[1200ms] ease-out`} strokeWidth="3.6" fill="none" strokeLinecap="round"
                              strokeDasharray={filled ? `${dash}, 100` : "0, 100"} d={RING} />
                    )}
                </svg>
                <div className={`absolute inset-0 flex items-center justify-center font-bold text-meta tabular-nums ${c.text}`}>
                    {value == null ? "—" : shown.toLocaleString("tr-TR")}
                </div>
            </div>
            <div className="flex flex-col min-w-0 max-w-full">
                <span className="text-meta font-semibold text-gray-700 truncate">{label}</span>
                {desc && <span className="text-label text-gray-500 truncate">{desc}</span>}
            </div>
        </div>
    )
}
