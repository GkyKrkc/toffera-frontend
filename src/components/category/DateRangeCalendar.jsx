import { useState, useEffect, useRef } from "react"
import { ChevronLeft, ChevronRight, Calendar } from "lucide-react"

// admin/src/components/categories/DateRangeCalendar.jsx İLE BİREBİR AYNI —
// "İki Tarih Arası" (date_range) alanının canlı formdaki GÖRSEL takvimi.
// Eski iki ayrı native <input type="date"> kutusu yerine, TEK bir ay
// görünümünde giriş gününe ve çıkış gününe tıklanan, aradaki günlerin
// vurgulandığı bir aralık takvimi (Airbnb/booking.com tarzı). Ek kütüphane
// YOK. Takvim artık HER ZAMAN açık değil — bir "date input" tetikleyici
// (değer yokken bugünün tarihini soluk gösterir, seçim yapılınca aralığı
// gösterir) tıklanınca altında bir popover olarak açılır; aralık
// tamamlanınca ya da dışarı tıklanınca kapanır. Değer şekli DEĞİŞMEDİ:
// hâlâ { start, end } (ISO "YYYY-AA-GG") — bu sadece bir RENDER değişikliği,
// dynamicFieldHasValue/PortfolioMatcher'ın hiçbiri etkilenmiyor.
const WEEKDAYS = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"]
const MONTH_NAMES = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]

function pad2(n) { return String(n).padStart(2, "0") }
function toISO(y, m, d) { return `${y}-${pad2(m + 1)}-${pad2(d)}` }
function parseISO(iso) {
    if (!iso) return null
    const [y, m, d] = iso.split("-").map(Number)
    if (!y || !m || !d) return null
    return { y, m: m - 1, d }
}
function todayISO() {
    const t = new Date()
    return toISO(t.getFullYear(), t.getMonth(), t.getDate())
}
function formatDisplay(iso) {
    const p = parseISO(iso)
    if (!p) return "—"
    return `${p.d} ${MONTH_NAMES[p.m].slice(0, 3)} ${p.y}`
}

export default function DateRangeCalendar({ value, onChange, dateLimit = "none" }) {
    const range = value && typeof value === "object" ? value : {}
    const anchor = parseISO(range.start) || parseISO(range.end)
    const now = new Date()
    const [open, setOpen] = useState(false)
    const [viewYear, setViewYear] = useState(anchor?.y ?? now.getFullYear())
    const [viewMonth, setViewMonth] = useState(anchor?.m ?? now.getMonth())
    const ref = useRef(null)

    useEffect(() => {
        if (!open) return
        const handleClick = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
        document.addEventListener("mousedown", handleClick)
        return () => document.removeEventListener("mousedown", handleClick)
    }, [open])

    const today = todayISO()
    const minISO = dateLimit === "future" ? today : null
    const maxISO = dateLimit === "past" ? today : null
    const isDisabled = iso => (minISO && iso < minISO) || (maxISO && iso > maxISO)

    const firstDay = new Date(viewYear, viewMonth, 1)
    const startWeekday = (firstDay.getDay() + 6) % 7 // Pazartesi = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells = []
    for (let i = 0; i < startWeekday; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) cells.push(d)

    const handlePick = d => {
        const iso = toISO(viewYear, viewMonth, d)
        if (isDisabled(iso)) return
        if (!range.start || (range.start && range.end)) {
            onChange({ start: iso, end: undefined })
        } else if (iso < range.start) {
            onChange({ start: iso, end: range.start })
            setOpen(false)
        } else {
            onChange({ start: range.start, end: iso })
            setOpen(false)
        }
    }

    const goMonth = delta => {
        let m = viewMonth + delta, y = viewYear
        if (m < 0) { m = 11; y -= 1 }
        if (m > 11) { m = 0; y += 1 }
        setViewMonth(m); setViewYear(y)
    }

    const hasValue = !!(range.start || range.end)
    const triggerLabel = range.start
        ? `${formatDisplay(range.start)}${range.end ? " – " + formatDisplay(range.end) : ""}`
        : formatDisplay(today)

    return (
        <div ref={ref} className="relative max-w-[280px]">
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="w-full flex items-center gap-2 px-3 py-2.5 bg-white border border-gray-300 hover:border-gray-400 focus:border-purple-400 rounded text-xs font-medium outline-none transition-all"
            >
                <Calendar size={13} className="text-gray-400 flex-shrink-0" />
                <span className={`truncate ${hasValue ? "text-gray-700 font-bold" : "text-gray-500"}`}>{triggerLabel}</span>
            </button>

            {open && (
                <div className="absolute z-20 mt-1 w-full border border-gray-200 rounded-lg p-3 bg-white shadow-lg">
                    <div className="flex items-center justify-between mb-2">
                        <button aria-label="Önceki ay" type="button" onClick={() => goMonth(-1)} className="p-1 rounded hover:bg-gray-100 text-gray-500 transition-colors">
                            <ChevronLeft size={14} />
                        </button>
                        <span className="text-xs font-bold text-gray-700">{MONTH_NAMES[viewMonth]} {viewYear}</span>
                        <button aria-label="Sonraki ay" type="button" onClick={() => goMonth(1)} className="p-1 rounded hover:bg-gray-100 text-gray-500 transition-colors">
                            <ChevronRight size={14} />
                        </button>
                    </div>
                    <div className="grid grid-cols-7 gap-0.5 mb-1">
                        {WEEKDAYS.map(w => <div key={w} className="text-center text-label font-bold text-gray-500 py-1">{w}</div>)}
                    </div>
                    <div className="grid grid-cols-7 gap-0.5">
                        {cells.map((d, i) => {
                            if (!d) return <div key={i} />
                            const iso = toISO(viewYear, viewMonth, d)
                            const disabled = isDisabled(iso)
                            const isStart = iso === range.start
                            const isEnd = iso === range.end
                            const inRange = !!(range.start && range.end && iso > range.start && iso < range.end)
                            return (
                                <button
                                    key={i}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => handlePick(d)}
                                    className={`h-7 text-label font-medium rounded transition-colors ${
                                        disabled ? "text-gray-300 cursor-not-allowed"
                                            : (isStart || isEnd) ? "bg-purple-600 text-white font-bold"
                                            : inRange ? "bg-purple-100 text-purple-700"
                                            : "text-gray-700 hover:bg-purple-100"
                                    }`}
                                >
                                    {d}
                                </button>
                            )
                        })}
                    </div>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-200 text-meta font-medium text-gray-500">
                        <span>Giriş: <span className="font-bold text-gray-700">{formatDisplay(range.start)}</span></span>
                        <span>Çıkış: <span className="font-bold text-gray-700">{formatDisplay(range.end)}</span></span>
                    </div>
                </div>
            )}
        </div>
    )
}
