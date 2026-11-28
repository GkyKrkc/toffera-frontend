import { createContext, useContext, useState, useCallback, useRef } from "react"
import { CheckCircle, XCircle, AlertCircle, X } from "lucide-react"

const ToastContext = createContext(null)

const icons = {
  success: <CheckCircle size={18} className="text-emerald-500" />,
  error:   <XCircle size={18} className="text-red-500" />,
  warning: <AlertCircle size={18} className="text-amber-500" />,
}

let seq = 0

// 2026-11-28, Gökay: erişilebilirlik denetimi — bildirimler 3 sn'de kayboluyordu (okumaya yetmiyor,
// WCAG 2.2.1). Artık süre metin uzunluğuna göre (en az 5 sn, hatalarda 8 sn), fare üstündeyken ya da
// klavye odağı bildirimdeyken süre durur. Hatalar ayrı bir role="alert" bölgesinden hemen duyurulur;
// başarı mesajları "polite" kalır (odağı çalmaz).
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef({})

  const remove = useCallback((id) => {
    clearTimeout(timers.current[id]?.t); delete timers.current[id]
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])
  const schedule = useCallback((id, ms) => {
    clearTimeout(timers.current[id]?.t)
    timers.current[id] = { t: setTimeout(() => remove(id), ms), ms, at: Date.now() }
  }, [remove])

  const toast = useCallback(({ message, type = "success", duration }) => {
    const id = ++seq
    const ms = duration ?? Math.max(type === "error" ? 8000 : 5000, String(message || "").length * 70)
    setToasts(prev => [...prev, { id, message, type }])
    schedule(id, ms)
  }, [schedule])

  const pause = id => { const x = timers.current[id]; if (x) { clearTimeout(x.t); x.left = Math.max(1500, x.ms - (Date.now() - x.at)) } }
  const resume = id => { const x = timers.current[id]; if (x) schedule(id, x.left ?? x.ms) }

  const item = t => (
    <div key={t.id} onMouseEnter={() => pause(t.id)} onMouseLeave={() => resume(t.id)} onFocus={() => pause(t.id)} onBlur={() => resume(t.id)}
         className={`flex items-center gap-3 px-4 py-3 bg-white rounded-xl shadow-lg border min-w-[280px] max-w-sm animate-in slide-in-from-right-5 duration-300 ${t.type === "error" ? "border-red-200" : "border-gray-100"}`}>
      <span aria-hidden="true">{icons[t.type] || icons.success}</span>
      <p className="text-body text-gray-900 flex-1">{t.type === "error" && <span className="sr-only">Hata: </span>}{t.message}</p>
      <button type="button" onClick={() => remove(t.id)} aria-label="Bildirimi kapat" className="p-1 -m-1 rounded text-gray-500 hover:text-gray-800 focus-visible:outline-2 focus-visible:outline-ink">
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  )

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-4 right-4 z-[200] flex flex-col gap-2">
        <div role="alert" aria-live="assertive" className="flex flex-col gap-2">{toasts.filter(t => t.type === "error").map(item)}</div>
        <div role="status" aria-live="polite" className="flex flex-col gap-2">{toasts.filter(t => t.type !== "error").map(item)}</div>
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error("useToast must be used within ToastProvider")
  return ctx
}
