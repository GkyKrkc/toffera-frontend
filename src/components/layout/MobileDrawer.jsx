// ─────────────────────────────────────────────────────────────
// MobileDrawer.jsx — soldan açılan menü çekmecesi (telefon + tablet)
//
// 2026-10-07, Gökay: "mobil görünüme geçildiğinde sidemenü gözükmüyor ya da
// çalışmıyor". Eskiden hamburger, sol sütunu sayfa akışında `block` yapıyordu;
// tek sütunlu düzende o sütun en SONDA olduğu için menü sayfanın dibinde,
// footer'ın üstünde açılıyordu (kullanıcı hiçbir şey olmadı sanıyordu).
// Tablette (768–1023px) ise hamburger gizli, sütun da yoktu.
//
// Artık lg (1024px) altında sol sütun içeriği bu çekmecede: arka plan
// karartması, kaydırılabilir panel, Esc / karartmaya dokunma / kapat ile
// kapanır, açıkken sayfa kaydırması kilitlenir, odak panele taşınır.
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef } from "react"
import { X } from "lucide-react"

export default function MobileDrawer({ open, onClose, title = "Menü", children }) {
    const panelRef = useRef(null)

    useEffect(() => {
        if (!open) return
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        const onKey = e => { if (e.key === "Escape") onClose() }
        document.addEventListener("keydown", onKey)
        panelRef.current?.focus()
        return () => {
            document.body.style.overflow = prevOverflow
            document.removeEventListener("keydown", onKey)
        }
    }, [open, onClose])

    return (
        // Kapalıyken `inert`: ekran dışındaki panelin bağlantılarına Tab ile gidilemez.
        <div className={`fixed inset-0 z-[70] lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={open ? undefined : ""}>
            <div onClick={onClose}
                 className={`absolute inset-0 bg-indigo-950/50 backdrop-blur-[2px] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
            <aside ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
                   className={`absolute inset-y-0 left-0 w-[86%] max-w-[340px] bg-gray-50 shadow-2xl flex flex-col outline-none transition-transform duration-300 ease-out ${open ? "translate-x-0" : "-translate-x-full"}`}>
                <div className="flex items-center justify-between h-14 px-4 bg-gradient-to-r from-indigo-950 via-purple-900 to-purple-700 text-white shrink-0">
                    <span className="text-[15px] font-bold tracking-tight">{title}</span>
                    <button type="button" onClick={onClose} aria-label="Menüyü kapat"
                            className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors">
                        <X size={20} />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
                    {children}
                </div>
            </aside>
        </div>
    )
}
