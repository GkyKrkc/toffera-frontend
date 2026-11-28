import { useEffect, useId, useRef } from "react"
import { Loader2 } from "lucide-react"

// 2026-11-28, Gökay: erişilebilirlik denetimi — sayfa içi "Emin misiniz?" onay kutusu (kabul et, reddet,
// satışı onayla, anlaşmadan vazgeç). Açılınca klavye odağı kutuya gelir ve ekran okuyucu soruyu okur
// (role="alertdialog"); Esc iptal eder, iptal edilince odak tetikleyen düğmeye döner.
const TONES = {
    amber: { box: "bg-amber-50 border-amber-200", title: "text-amber-900", text: "text-amber-900", btn: "bg-green-700 hover:bg-green-800 text-white" },
    green: { box: "bg-green-50 border-green-200", title: "text-green-900", text: "text-green-900", btn: "bg-green-700 hover:bg-green-800 text-white" },
    red:   { box: "bg-red-50 border-red-200", title: "text-red-900", text: "text-red-900", btn: "bg-red-700 hover:bg-red-800 text-white" },
}

export default function ConfirmBox({ tone = "amber", title = "Emin misiniz?", children, confirmLabel, cancelLabel = "Vazgeç", onConfirm, onCancel, busy = false, className = "" }) {
    const ref = useRef(null)
    const back = useRef(null)
    const id = useId()
    const c = TONES[tone] || TONES.amber
    useEffect(() => {
        back.current = document.activeElement
        ref.current?.focus()
        const el = back.current
        return () => { if (el && document.contains(el)) el.focus?.() }
    }, [])
    return (
        <div ref={ref} tabIndex={-1} role="alertdialog" aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`}
             onKeyDown={e => { if (e.key === "Escape" && !busy) { e.stopPropagation(); onCancel?.() } }}
             className={`space-y-2 rounded-lg outline-none ${className}`}>
            <div className={`border rounded-lg p-3 ${c.box}`}>
                <p id={`${id}-t`} className={`text-body font-semibold mb-1 ${c.title}`}>{title}</p>
                <div id={`${id}-d`} className={`text-meta leading-relaxed ${c.text}`}>{children}</div>
            </div>
            <div className="flex gap-2">
                <button type="button" onClick={onCancel} disabled={busy}
                        className="flex-1 min-h-[44px] text-body font-medium text-gray-800 bg-white border border-gray-400 hover:bg-gray-50 rounded-lg disabled:opacity-60">{cancelLabel}</button>
                <button type="button" onClick={onConfirm} disabled={busy} aria-busy={busy || undefined}
                        className={`flex-1 min-h-[44px] text-body font-semibold rounded-lg inline-flex items-center justify-center gap-2 disabled:opacity-60 ${c.btn}`}>
                    {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}{busy ? "İşleniyor…" : confirmLabel}
                </button>
            </div>
        </div>
    )
}
