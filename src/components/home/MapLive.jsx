// Anasayfa harita paneli "canlı" parçaları (2026-11-10, Gökay örnek tasarımı onayladı):
//   - MapPings: talebi olan illerde nabız gibi atan mor noktalar + sırayla dönen
//     "yeni talep" baloncuğu (son talepler /demands/stats/pulse'tan).
//   - MiniBars / MiniLine / AgentStack: sağdaki butonların küçük grafikleri.
//   - AppDownloadCard: "Mobil uygulamayı indir" (mağaza linkleri yokken "Yakında").
import { useEffect, useState } from "react"
import { Smartphone } from "lucide-react"
import { normalizeProvinceName } from "@/lib/provinceNames"

// GEÇİCİ DEMO (2026-11-10, Gökay: "şimdilik görmek için sahte data ekle") —
// true iken harita paneli (noktalar, baloncuk, buton grafikleri) aşağıdaki
// sahte verilerle çalışır; veritabanına hiçbir şey yazılmaz. YAYIN ÖNCESİ false yap.
export const MAP_DEMO = true
const ago = m => new Date(Date.now() - m * 60000).toISOString()
export const DEMO_PULSE = {
    demands: { today: 12, series: [3, 5, 4, 8, 7, 10, 12] },
    listings: { total: 128, week: 18, series: [1, 2, 2, 3, 2, 4, 4] },
    agents: { total: 42, initials: ["G", "E", "O", "K"] },
    recent: [
        { id: 0, il: "İstanbul", title: "BMW 3.20i", created_at: ago(2) },
        { id: 0, il: "Ankara", title: "Kiralık 3+1 daire", created_at: ago(9) },
        { id: 0, il: "İzmir", title: "Toyota Corolla Hybrid", created_at: ago(17) },
        { id: 0, il: "Antalya", title: "Satılık 2+1 deniz manzaralı", created_at: ago(26) },
        { id: 0, il: "Konya", title: "Ford Transit Custom", created_at: ago(41) },
        { id: 0, il: "Gaziantep", title: "Satılık müstakil ev", created_at: ago(58) },
    ],
}
export const DEMO_CITIES = {
    "İstanbul": { total: 30 }, "Ankara": { total: 14 }, "İzmir": { total: 11 }, "Antalya": { total: 6 },
    "Bursa": { total: 7 }, "Konya": { total: 4 }, "Kayseri": { total: 3 }, "Erzurum": { total: 2 },
    "Gaziantep": { total: 5 }, "Samsun": { total: 3 }, "Trabzon": { total: 2 }, "Adana": { total: 4 },
}

const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

function timeAgo(iso) {
    if (!iso) return ""
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
    if (m < 1) return "az önce"
    if (m < 60) return `${m} dk önce`
    const h = Math.round(m / 60)
    if (h < 24) return `${h} sa önce`
    return `${Math.round(h / 24)} gün önce`
}

// İllerin harita üzerindeki merkezleri (wrapper'a göre px) — SVG ölçeklendiği
// için yeniden boyutlanmada tekrar ölçülür.
function useCityCenters(wrapRef) {
    const [centers, setCenters] = useState({})
    useEffect(() => {
        const el = wrapRef.current
        if (!el) return
        const measure = () => {
            const base = el.getBoundingClientRect()
            const next = {}
            el.querySelectorAll("g[data-iladi]").forEach(g => {
                const r = g.getBoundingClientRect()
                if (!r.width) return
                next[normalizeProvinceName(g.getAttribute("data-iladi"))] = { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 }
            })
            setCenters(next)
        }
        // Harita SVG'si geç çizilebiliyor — iller bulunana kadar kısa aralıklarla dene.
        let tries = 0
        const iv = setInterval(() => {
            measure()
            if (++tries > 20 || el.querySelector("g[data-iladi]")?.getBoundingClientRect().width) clearInterval(iv)
        }, 150)
        const ro = new ResizeObserver(measure)
        ro.observe(el)
        return () => { clearInterval(iv); ro.disconnect() }
    }, [wrapRef])
    return centers
}

export function MapPings({ wrapRef, cityStats, recent }) {
    const centers = useCityCenters(wrapRef)
    const [idx, setIdx] = useState(0)
    const list = (recent || []).filter(r => centers[r.il])
    useEffect(() => {
        // "Hareketi azalt" açıkken de içerik değişir, sadece animasyonlar kapalı.
        if (list.length < 2) return
        const t = setInterval(() => setIdx(i => i + 1), reduced() ? 6000 : 4500)
        return () => clearInterval(t)
    }, [list.length])

    const cities = Object.entries(cityStats || {}).filter(([name, s]) => (s?.total ?? 0) > 0 && centers[name])
    const max = Math.max(1, ...cities.map(([, s]) => s.total))
    const cur = list.length ? list[idx % list.length] : null
    const pos = cur ? centers[cur.il] : null
    const w = wrapRef.current?.clientWidth || 0
    // Baloncuk ilin üstünde; kenarlara taşmasın diye yatayda kelepçelenir,
    // sivri uç ise her zaman ilin tam üstünü gösterir.
    const TIP_HALF = 160
    const tipX = pos ? Math.min(Math.max(pos.x, TIP_HALF), Math.max(TIP_HALF, w - TIP_HALF)) : 0

    return (
        <div className="absolute inset-0 pointer-events-none z-10" aria-hidden="true">
            <style>{`
                @keyframes tmQuake { 0% { transform: scale(1); opacity: .95 } 100% { transform: scale(5.5); opacity: 0 } }
                @keyframes tmFlashDot { 0%, 55% { background-color: #facc15 } 100% { background-color: #6b21a8 } }
                @keyframes tmFlashHalo { 0%, 55% { background-color: rgba(250, 204, 21, .35) } 100% { background-color: rgba(147, 51, 234, .2) } }
                @keyframes tmTip { 0% { opacity: 0; transform: translateY(6px) } 10%, 88% { opacity: 1; transform: translateY(0) } 100% { opacity: 0; transform: translateY(-4px) } }
            `}</style>
            {cities.map(([name, s]) => {
                const c = centers[name]
                const size = 7 + Math.round((s.total / max) * 7)
                const active = cur && cur.il === name
                return (
                    <span key={name} className="absolute" style={{ left: c.x, top: c.y, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }}>
                        {/* Sabit halkalar (her il) */}
                        <span key={active ? `h1-${idx}` : "h1"} className="absolute rounded-full bg-purple-600/10" style={{ inset: -size * 0.9, animation: active ? "tmFlashHalo 3.2s ease-out both" : undefined }} />
                        <span key={active ? `h2-${idx}` : "h2"} className="absolute rounded-full bg-purple-600/20" style={{ inset: -size * 0.45, animation: active ? "tmFlashHalo 3.2s ease-out both" : undefined }} />
                        {/* Richter dalgaları — sadece yeni talep gelen ilde, baloncukla aynı anda.
                            Sarı parlama (renk değişimi) "hareketi azalt" açıkken de gösterilir; dalgalar gösterilmez. */}
                        {active && !reduced() && [0, 0.6, 1.2].map(d => (
                            <span key={`${idx}-${d}`} className="absolute inset-0 rounded-full border-[2.5px] border-yellow-400 bg-yellow-300/20"
                                  style={{ animation: `tmQuake 1.8s ease-out ${d}s 2 both` }} />
                        ))}
                        <span key={active ? `d-${idx}` : "d"} className="absolute inset-0 rounded-full ring-2 ring-white/70 bg-purple-700"
                              style={{ animation: active ? "tmFlashDot 3.2s ease-out both" : undefined }} />
                    </span>
                )
            })}
            {cur && pos && (
                <div key={`${cur.il}-${idx}`} className="absolute" style={{ left: tipX, top: pos.y - 14, transform: "translate(-50%, -100%)" }}>
                    <div style={{ animation: reduced() ? "none" : "tmTip 4.5s ease-in-out both" }}>
                        <div className="bg-white rounded-lg shadow-lg px-3 py-1.5 text-meta text-gray-900 whitespace-nowrap max-w-[360px] truncate">
                            <b>{cur.il}</b> · Yeni talep: <span className="text-purple-700 font-semibold">{cur.title}</span> <span className="text-gray-400">· {timeAgo(cur.created_at)}</span>
                        </div>
                        <span className="absolute w-2.5 h-2.5 bg-white rotate-45 -bottom-1 shadow-[2px_2px_3px_rgba(0,0,0,.06)]" style={{ left: `calc(50% + ${pos.x - tipX}px)`, marginLeft: -5 }} />
                    </div>
                </div>
            )}
        </div>
    )
}

// Butonların sol ikonu: anasayfa istatistik halkası gibi dolarak çizilen
// dairesel halka, ortada ikon (2026-11-10, Gökay).
const RING_COLORS = { purple: "text-purple-500", indigo: "text-indigo-500", green: "text-green-500", teal: "text-teal-500", orange: "text-orange-500" }
const RING_ICON = { purple: "text-purple-700", indigo: "text-indigo-700", green: "text-green-700", teal: "text-teal-700", orange: "text-orange-700" }
const RING_D = "M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
export function RingIcon({ icon: Icon, color = "purple", dash = 80, delay = 0 }) {
    const [on, setOn] = useState(false)
    useEffect(() => { const t = setTimeout(() => setOn(true), 150 + delay); return () => clearTimeout(t) }, [delay])
    const full = on || reduced()
    return (
        <span className="relative w-10 h-10 shrink-0 group-hover:scale-105 transition-transform">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                <path className="text-gray-100 stroke-current" strokeWidth="3.2" fill="none" d={RING_D} />
                <path className={`${RING_COLORS[color]} stroke-current`} strokeWidth="3.2" fill="none" strokeLinecap="round" d={RING_D}
                      strokeDasharray={full ? `${dash}, 100` : "0, 100"} style={{ transition: "stroke-dasharray 1200ms ease-out" }} />
            </svg>
            <span className={`absolute inset-0 flex items-center justify-center ${RING_ICON[color]}`}><Icon size={16} aria-hidden="true" /></span>
        </span>
    )
}

// Sayfa açılınca dolarak çizilen küçük grafikler.
function useGrow() {
    const [on, setOn] = useState(false)
    useEffect(() => { const t = setTimeout(() => setOn(true), 150); return () => clearTimeout(t) }, [])
    return on || reduced()
}

export function MiniBars({ series }) {
    const on = useGrow()
    const max = Math.max(1, ...series)
    return (
        <svg width="52" height="24" viewBox="0 0 52 24" className="shrink-0" aria-hidden="true">
            {series.map((v, i) => {
                const h = Math.max(2, Math.round((v / max) * 22))
                return <rect key={i} x={i * 7.5} y={24 - (on ? h : 2)} width="5" height={on ? h : 2} rx="1.5" fill="#7c3aed" opacity={0.35 + i * 0.1}
                             style={{ transition: `all 700ms ease-out ${i * 70}ms` }} />
            })}
        </svg>
    )
}

export function MiniLine({ series }) {
    const on = useGrow()
    const max = Math.max(1, ...series)
    const pts = series.map((v, i) => [Math.round((i / (series.length - 1)) * 50) + 1, 21 - Math.round((v / max) * 17)])
    const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ")
    const last = pts[pts.length - 1]
    return (
        <svg width="52" height="24" viewBox="0 0 52 24" className="shrink-0" aria-hidden="true">
            <path d={`${d} L51 24 L1 24 Z`} fill="#16a34a" opacity={on ? 0.12 : 0} style={{ transition: "opacity 900ms ease-out 400ms" }} />
            <path d={d} fill="none" stroke="#16a34a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" pathLength="1"
                  strokeDasharray="1" strokeDashoffset={on ? 0 : 1} style={{ transition: "stroke-dashoffset 1100ms ease-out" }} />
            <circle cx={last[0]} cy={last[1]} r="2.4" fill="#16a34a" opacity={on ? 1 : 0} style={{ transition: "opacity 300ms ease-out 1000ms" }} />
        </svg>
    )
}

const AV_COLORS = ["bg-amber-500", "bg-emerald-500", "bg-indigo-500", "bg-pink-500"]
export function AgentStack({ initials }) {
    const on = useGrow()
    return (
        <span className="flex shrink-0" aria-hidden="true">
            {initials.slice(0, 4).map((ch, i) => (
                <span key={i} className={`w-5 h-5 rounded-full ${AV_COLORS[i]} border-2 border-white text-[9px] font-bold text-white flex items-center justify-center ${i ? "-ml-1.5" : ""}`}
                      style={{ opacity: on ? 1 : 0, transform: on ? "none" : "translateX(-4px)", transition: `all 400ms ease-out ${i * 120}ms` }}>{ch}</span>
            ))}
        </span>
    )
}

const APP_STORE_URL = import.meta.env.VITE_APP_STORE_URL || ""
const PLAY_STORE_URL = import.meta.env.VITE_PLAY_STORE_URL || ""

function StoreBadge({ href, top, name, icon }) {
    const inner = (
        <>
            {icon}
            <span className="flex flex-col leading-none min-w-0">
                <span className="text-[9px] opacity-80 truncate">{href ? top : "Yakında"}</span>
                <span className="text-meta font-semibold mt-0.5 truncate">{name}</span>
            </span>
        </>
    )
    const cls = "flex-1 min-w-0 h-10 px-2.5 rounded-md bg-gray-900 text-white flex items-center gap-2"
    return href
        ? <a href={href} target="_blank" rel="noopener noreferrer" className={`${cls} hover:bg-black`}>{inner}</a>
        : <span className={`${cls} opacity-90 cursor-default`} aria-disabled="true">{inner}</span>
}

const AppleIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff" aria-hidden="true" className="shrink-0"><path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.9-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.7ZM14.2 5.6c.6-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.4-.6.7-1.1 1.8-1 2.9 1.1.1 2.2-.6 2.8-1.3Z" /></svg>
const PlayIcon = <svg width="15" height="16" viewBox="0 0 24 26" aria-hidden="true" className="shrink-0"><path d="M1 1.5 14 13 1 24.5c-.4-.3-.6-.8-.6-1.4V2.9c0-.6.2-1.1.6-1.4Z" fill="#22c55e" /><path d="M18.5 8.8 14 13 1 1.5c.3-.2.8-.3 1.3-.1l16.2 7.4Z" fill="#3b82f6" /><path d="M18.5 17.2 2.3 24.6c-.5.2-1 .1-1.3-.1L14 13l4.5 4.2Z" fill="#ef4444" /><path d="M22.6 11.1c1.1.6 1.1 2.2 0 2.8l-4.1 3.3L14 13l4.5-4.2 4.1 2.3Z" fill="#facc15" /></svg>

export function AppDownloadCard() {
    return (
        <section className="bg-white rounded-lg shadow-sm p-3" aria-label="Mobil uygulama">
            <div className="flex items-center gap-2.5 mb-2.5">
                <span className="w-8 h-8 rounded-md bg-purple-50 text-purple-700 flex items-center justify-center shrink-0"><Smartphone size={16} aria-hidden="true" /></span>
                <span className="min-w-0">
                    <span className="block text-meta font-semibold text-gray-900">Mobil uygulamayı indir</span>
                    <span className="block text-label text-gray-500">Teklifler cebine bildirim olarak gelsin</span>
                </span>
            </div>
            <div className="flex gap-1.5">
                <StoreBadge href={APP_STORE_URL} top="App Store'dan" name="İndir" icon={AppleIcon} />
                <StoreBadge href={PLAY_STORE_URL} top="Google Play'den" name="Edinin" icon={PlayIcon} />
            </div>
        </section>
    )
}

