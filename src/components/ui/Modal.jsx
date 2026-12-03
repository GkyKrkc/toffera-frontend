import { useEffect, useId, useRef } from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

const FOCUSABLE_SELECTOR = [
  "a[href]", "button:not([disabled])", "textarea:not([disabled])",
  "input:not([disabled])", "select:not([disabled])",
  "[tabindex]:not([tabindex=\"-1\"])",
].join(", ")

export function Modal({ open, onClose, title, children, size = "md", className }) {
  // 2026-08-24, Gökay: "kullanılabilirlik analizi" — bu paylaşılan Modal
  // (teklif/ödeme/resim-belge yükleme/şifremi unuttum vb. 7+ yerde
  // kullanılıyor) role/aria-modal/aria-labelledby TAŞIMIYORDU, açılışta
  // odağı içeri ALMIYORDU, kapanışta tetikleyen elemana GERİ VERMİYORDU
  // ve Tab tuşuyla arkadaki sayfaya SIZILABİLİYORDU (focus trap yoktu) —
  // klavye/ekran okuyucu kullanan biri için modal neredeyse görünmez bir
  // katmandı. Aşağıdaki 3 değişiklik bunu düzeltiyor: (1) dialogRef +
  // role/aria-modal/aria-labelledby, (2) açılışta odağı dialogRef'e taşıyıp
  // kapanışta modalı açan elemana geri veren effect, (3) Tab/Shift+Tab'ı
  // dialog içindeki ilk/son odaklanabilir elemanla saran bir keydown
  // handler (ESC'yle AYNI handler'a eklendi).
  const dialogRef = useRef(null)
  const previouslyFocusedRef = useRef(null)
  const titleId = useId()

  // ESC tuşu ile kapat + Tab focus trap
  useEffect(() => {
    if (!open) return

    const handler = (e) => {
      if (e.key === "Escape") { onClose?.(); return }
      if (e.key !== "Tab" || !dialogRef.current) return

      const focusable = Array.from(dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR))
      if (focusable.length === 0) { e.preventDefault(); return }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement

      if (e.shiftKey && (active === first || !dialogRef.current.contains(active))) {
        e.preventDefault(); last.focus()
      } else if (!e.shiftKey && (active === last || !dialogRef.current.contains(active))) {
        e.preventDefault(); first.focus()
      }
    }
    document.addEventListener("keydown", handler)
    return () => document.removeEventListener("keydown", handler)
  }, [open, onClose])

  // Odak yönetimi: açılışta tetikleyen elemanı hatırla ve odağı dialog'a
  // taşı; kapanışta odağı tetikleyen elemana geri ver.
  useEffect(() => {
    if (open) {
      previouslyFocusedRef.current = document.activeElement
      const t = setTimeout(() => {
        const focusable = dialogRef.current?.querySelector(FOCUSABLE_SELECTOR)
        ;(focusable || dialogRef.current)?.focus()
      }, 0)
      return () => clearTimeout(t)
    } else if (previouslyFocusedRef.current) {
      previouslyFocusedRef.current.focus?.()
      previouslyFocusedRef.current = null
    }
  }, [open])

  // Body scroll kilitle
  useEffect(() => {
    if (open) document.body.style.overflow = "hidden"
    else document.body.style.overflow = ""
    return () => { document.body.style.overflow = "" }
  }, [open])

  if (!open) return null

  const sizes = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
    "2xl": "max-w-2xl",
    "5xl": "max-w-5xl", // 2026-12-03: teklif karşılaştırma tablosu
  }

  return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={onClose}
        />

        {/* Modal */}
        <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            tabIndex={-1}
            className={cn(
            "relative w-full bg-white rounded-xl shadow-2xl outline-none",
            "animate-in fade-in-0 zoom-in-95 duration-200",
            sizes[size],
            className
        )}>
          {/* Header */}
          {title && (
              <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100">
                <h2 id={titleId} className="text-lg font-bold text-gray-800">{title}</h2>
                <button
                    onClick={onClose}
                    aria-label="Kapat"
                    className="p-1.5 rounded-full text-gray-400 hover:text-red-500 hover:bg-gray-100 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
          )}

          {/* İçerik */}
          <div className="px-6 py-6">
            {children}
          </div>
        </div>
      </div>
  )
}
