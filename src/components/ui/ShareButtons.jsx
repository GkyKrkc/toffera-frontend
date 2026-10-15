import { useEffect, useRef, useState } from "react"
import { Check, Link2, Mail, Share2 } from "lucide-react"

// ─────────────────────────────────────────────────────────────
// ShareButtons — sosyal medya paylaşımı (2026-10-02, Gökay).
//   url   : paylaşılacak tam adres (varsayılan: mevcut sayfa)
//   title : paylaşım metni (WhatsApp/X/Telegram/e-posta)
//   variant: "icons" (yan yana ikonlar) | "menu" (tek "Paylaş" butonu + açılır liste)
// Mobilde (Web Share API varsa) "Paylaş" butonu cihazın kendi paylaşım
// penceresini açar; tüm uygulamalar (Instagram dahil) orada listelenir.
// Harici paylaşım betikleri/izleyicileri YOK — yalnızca düz paylaşım linkleri.
// ─────────────────────────────────────────────────────────────

const Svg = ({ children, label }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" data-label={label}>{children}</svg>
)

const NETWORKS = [
    {
        key: "whatsapp", name: "WhatsApp", color: "hover:text-[#25D366]",
        href: (u, t) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}`,
        icon: <Svg><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.03c-.25.69-1.44 1.32-1.98 1.4-.51.08-1.15.11-1.86-.12-.43-.14-.98-.32-1.69-.62-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.2-1.6-1.2-3.05s.76-2.16 1.03-2.46c.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.49-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.39-.25.67-.15.27.1 1.73.82 2.03.97.3.15.49.22.57.35.07.12.07.71-.18 1.4z"/></Svg>,
    },
    {
        key: "x", name: "X", color: "hover:text-black",
        href: (u, t) => `https://twitter.com/intent/tweet?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`,
        icon: <Svg><path d="M17.75 3h3.07l-6.71 7.67L22 21h-6.18l-4.84-6.33L5.44 21H2.37l7.18-8.2L2 3h6.34l4.37 5.78L17.75 3zm-1.08 16.18h1.7L7.4 4.73H5.58l11.09 14.45z"/></Svg>,
    },
    {
        key: "facebook", name: "Facebook", color: "hover:text-[#1877F2]",
        href: u => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`,
        icon: <Svg><path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06C2 17.08 5.66 21.24 10.44 22v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22C18.34 21.24 22 17.08 22 12.06z"/></Svg>,
    },
    {
        key: "linkedin", name: "LinkedIn", color: "hover:text-[#0A66C2]",
        href: u => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`,
        icon: <Svg><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></Svg>,
    },
    {
        key: "telegram", name: "Telegram", color: "hover:text-[#26A5E4]",
        href: (u, t) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`,
        icon: <Svg><path d="M11.94 2C6.45 2 2 6.48 2 12s4.45 10 9.94 10S21.9 17.52 21.9 12 17.43 2 11.94 2zm4.88 6.8-1.63 7.7c-.12.55-.44.68-.9.42l-2.48-1.83-1.2 1.15c-.13.13-.24.24-.5.24l.18-2.53 4.6-4.16c.2-.18-.04-.28-.31-.1l-5.69 3.58-2.45-.77c-.53-.17-.54-.53.11-.79l9.58-3.69c.44-.16.83.11.69.78z"/></Svg>,
    },
    {
        key: "email", name: "E-posta", color: "hover:text-gray-900",
        href: (u, t) => `mailto:?subject=${encodeURIComponent(t)}&body=${encodeURIComponent(`${t}\n\n${u}`)}`,
        icon: <Mail size={16} aria-hidden="true" />,
    },
]

// "BMW 320d — Otomobil Talebi" → "BMW 320d arıyorum" (SharePreviewController::searchTitle ile aynı kural).
export function searchTitle(title) {
    const t = (title || "").trim()
    if (!t) return "Teklif Meydanı"
    if (/ar[ıi]yor|aran[ıi]yor/iu.test(t)) return t
    return t.replace(/\s*[—–-]\s*[^—–-]*\btalebi\s*$/iu, "").replace(/[\s.,;:—–-]+$/u, "") + " arıyorum"
}

export default function ShareButtons({ url, title = "Teklif Meydanı", variant = "icons", className = "", networks = ["whatsapp", "x", "facebook", "linkedin", "telegram", "email"] }) {
    const [copied, setCopied] = useState(false)
    const [open, setOpen] = useState(false)
    const ref = useRef(null)
    const shareUrl = url || (typeof window !== "undefined" ? window.location.href.split("#")[0] : "")
    // Cihazın paylaşım penceresi yalnızca dokunmatik cihazlarda — masaüstü
    // tarayıcılar (ör. Mac Chrome) da destekliyor ama orada kendi listemiz daha kullanışlı.
    const canNative = typeof navigator !== "undefined" && !!navigator.share
        && typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches
    const list = NETWORKS.filter(n => networks.includes(n.key))

    useEffect(() => {
        if (!open) return
        const close = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
        const esc = e => { if (e.key === "Escape") setOpen(false) }
        document.addEventListener("mousedown", close)
        document.addEventListener("keydown", esc)
        return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc) }
    }, [open])

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl)
        } catch {
            const ta = document.createElement("textarea"); ta.value = shareUrl; document.body.appendChild(ta); ta.select()
            try { document.execCommand("copy") } catch { /* yok */ } finally { ta.remove() }
        }
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
    }

    const nativeShare = async () => {
        try { await navigator.share({ title, text: title, url: shareUrl }) } catch { /* kullanıcı vazgeçti */ }
    }

    const iconBtn = "w-8 h-8 inline-flex items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
    const openPopup = (e, href) => {
        if (href.startsWith("mailto:")) return
        e.preventDefault()
        window.open(href, "_blank", "noopener,noreferrer,width=640,height=560")
    }

    if (variant === "menu") {
        return (
            <div ref={ref} className={`relative ${className}`}>
                <button type="button" onClick={canNative ? nativeShare : () => setOpen(o => !o)} aria-expanded={canNative ? undefined : open} aria-haspopup={canNative ? undefined : "menu"}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-md border border-gray-300 hover:border-gray-400 bg-white text-[12.5px] font-medium text-gray-700 hover:text-gray-900 transition-colors">
                    <Share2 size={14} aria-hidden="true" /> Paylaş
                </button>
                {open && (
                    <div role="menu" className="absolute right-0 top-full mt-1.5 z-30 w-52 bg-white rounded-lg shadow-lg border border-gray-100 py-1">
                        {list.map(n => (
                            <a key={n.key} role="menuitem" href={n.href(shareUrl, title)} target="_blank" rel="noopener noreferrer" onClick={e => { openPopup(e, n.href(shareUrl, title)); setOpen(false) }}
                               className={`flex items-center gap-2.5 px-3 min-h-[38px] text-[13px] text-gray-700 hover:bg-gray-50 ${n.color}`}>
                                {n.icon} {n.name}
                            </a>
                        ))}
                        <button type="button" role="menuitem" onClick={copy} className="w-full flex items-center gap-2.5 px-3 min-h-[38px] text-[13px] text-gray-700 hover:bg-gray-50 border-t border-gray-100">
                            {copied ? <Check size={16} className="text-green-600" /> : <Link2 size={16} />} {copied ? "Bağlantı kopyalandı" : "Bağlantıyı kopyala"}
                        </button>
                    </div>
                )}
            </div>
        )
    }

    return (
        <div className={`flex items-center gap-0.5 ${className}`} role="group" aria-label="Paylaş">
            {canNative && (
                <button type="button" onClick={nativeShare} className={`${iconBtn} sm:hidden`} aria-label="Paylaş">
                    <Share2 size={16} />
                </button>
            )}
            {list.map(n => (
                <a key={n.key} href={n.href(shareUrl, title)} target="_blank" rel="noopener noreferrer"
                   onClick={e => openPopup(e, n.href(shareUrl, title))}
                   className={`${iconBtn} ${n.color} ${canNative ? "hidden sm:inline-flex" : ""}`}
                   aria-label={`${n.name} ile paylaş`} title={`${n.name} ile paylaş`}>
                    {n.icon}
                </a>
            ))}
            <button type="button" onClick={copy} className={`${iconBtn} ${copied ? "text-green-600" : "hover:text-gray-900"}`}
                    aria-label={copied ? "Bağlantı kopyalandı" : "Bağlantıyı kopyala"} title={copied ? "Kopyalandı" : "Bağlantıyı kopyala"}>
                {copied ? <Check size={16} /> : <Link2 size={16} />}
            </button>
            <span className="sr-only" aria-live="polite">{copied ? "Bağlantı panoya kopyalandı" : ""}</span>
        </div>
    )
}
