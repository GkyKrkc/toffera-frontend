// ─────────────────────────────────────────────────────────────
// Countdown.jsx — talep süresi (expires_at) için TEK paylaşılan
// geri sayım mantığı ve görünümleri.
//
// 2026-08-21, Gökay: frontend UX incelemesi — "kalan süre" 4 farklı
// sayfada 3 FARKLI FORMATTA gösteriliyordu:
//   - Anasayfa / İl sayfası: "1g 09:12:27" (gün + HH:MM:SS)
//   - Talep Detay:            "1g 9s 11dk" (gün + saat + dakika, kısaltmalı)
//   - Pazaryeri (Market):     "1g 9s 10d"  ("d" dakika mı gün mü karışabilir)
// Her sayfa kendi local useCountdown()/formatlama kopyasını taşıyordu.
// Artık TEK kaynak: formatRemaining() her yerde AYNI "1g 09:12:27" biçimini
// üretiyor; CountdownInline (liste satırları) ve CountdownBadge (renk
// kodlu rozet — talep detay sayfası) bu ortak formatı iki farklı görsel
// kapta sunuyor, sayfaların kendi renk/boyut ihtiyacı className ile
// esnetilebiliyor.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect } from "react"
import { Clock, AlertTriangle, Timer } from "lucide-react"

/** Her saniye güncellenen, expires_at'e göre kalan süreyi hesaplayan hook. */
export function useRemainingTime(expiresAt) {
    const [now, setNow] = useState(() => Date.now())

    useEffect(() => {
        if (!expiresAt) return
        const id = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(id)
    }, [expiresAt])

    if (!expiresAt) return { unlimited: true }

    const diff = new Date(expiresAt).getTime() - now
    if (diff <= 0) return { expired: true }

    const totalSeconds = Math.floor(diff / 1000)
    return {
        expired: false,
        totalMs: diff,
        days: Math.floor(totalSeconds / 86400),
        hours: Math.floor((totalSeconds % 86400) / 3600),
        minutes: Math.floor((totalSeconds % 3600) / 60),
        seconds: totalSeconds % 60,
    }
}

const pad = (n) => String(n).padStart(2, "0")

/** "1g 09:12:27" biçiminde tek satır metin — proje genelinde SABİT format. */
export function formatRemaining(r) {
    if (!r || r.unlimited) return "Süresiz"
    if (r.expired) return "Süresi doldu"
    return `${r.days > 0 ? r.days + "g " : ""}${pad(r.hours)}:${pad(r.minutes)}:${pad(r.seconds)}`
}

/**
 * Sade, ikonlu satır içi geri sayım — talep listesi satırlarında
 * (Anasayfa, İl sayfası, Pazaryeri liste görünümü) kullanılır.
 */
export function CountdownInline({ expiresAt, className = "" }) {
    const r = useRemainingTime(expiresAt)

    if (r.unlimited) {
        return <span className={`text-gray-300 font-medium ${className}`}>Süresiz</span>
    }
    if (r.expired) {
        return <span className={`text-gray-400 font-medium ${className}`}>Süresi doldu</span>
    }
    return (
        <span className={`flex items-center gap-1 tabular-nums whitespace-nowrap font-semibold text-orange-600 ${className}`}>
            <Clock size={10} className="text-orange-400 flex-shrink-0" />
            {formatRemaining(r)}
        </span>
    )
}

/**
 * Aciliyete göre renk kodlu rozet (kırmızı <3s, amber <12s, gri) —
 * Talep Detay sayfası header'ında kullanılır.
 */
export function CountdownBadge({ expiresAt, className = "" }) {
    const r = useRemainingTime(expiresAt)

    if (r.unlimited) {
        return (
            <span className={`text-[12px] font-bold text-gray-500 bg-white border border-gray-200 px-2.5 py-1.5 rounded flex items-center gap-1.5 ${className}`}>
                <Clock size={10} /> Süresiz
            </span>
        )
    }
    if (r.expired) {
        return (
            <span className={`text-[12px] font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded flex items-center gap-1.5 ${className}`}>
                <AlertTriangle size={10} /> Süresi Doldu
            </span>
        )
    }

    const isUrgent = r.totalMs < 3 * 3600000
    const cls = isUrgent
        ? "text-red-700 bg-red-50 border-red-200"
        : r.totalMs < 12 * 3600000
            ? "text-amber-700 bg-amber-50 border-amber-200"
            : "text-gray-600 bg-white border-gray-200"

    return (
        <span className={`text-[12px] font-bold px-2.5 py-1.5 rounded border flex items-center gap-1.5 ${cls} ${className}`}>
            <Timer size={10} />{formatRemaining(r)}
        </span>
    )
}
