import { useEffect, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
    Bell, BriefcaseBusiness, ChevronRight, ClipboardList, HandCoins, Home as House, List, LogOut, Map as MapIcon,
    MessageSquare, Package, Plus, Radar, ShieldCheck, Store, Timer, X,
} from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import { getCategories } from "@/lib/apiCache"

// ─────────────────────────────────────────────────────────────
// SiteMenu — web sitesi telefondan/tabletten açılınca ☰ ile soldan açılan menü (2026-12-03, Gökay: "Öneri 1").
// Mobil uygulamadaki yan menünün (Y1) aynısı: hesap satırı + talep oluştur, Genel / Alıcı / Satıcı bölümleri,
// en altta Kategoriler, Ayarlar · Yasal · Hesabım ve Çıkış. Açık sayfa sol sarı çizgiyle işaretli.
// Masaüstünde (lg ve üstü) görünmez; orada sağ üstteki hesap menüsü aynı işi görür.
// ─────────────────────────────────────────────────────────────
export default function SiteMenu({ open, onClose, unreadNotifications = 0, unreadMessages = 0, onCategory }) {
    const { user, isAuthenticated, isAgent, canSell, logout } = useAuth()
    const navigate = useNavigate()
    const { pathname, search } = useLocation()
    const panelRef = useRef(null)
    const [cats, setCats] = useState([])

    useEffect(() => { if (open && !cats.length) getCategories().then(t => setCats((t || []).filter(c => c.is_active !== false))).catch(() => {}) }, [open, cats.length])
    useEffect(() => {
        if (!open) return
        const prev = document.body.style.overflow
        document.body.style.overflow = "hidden"
        const onKey = e => { if (e.key === "Escape") onClose() }
        document.addEventListener("keydown", onKey)
        panelRef.current?.focus()
        return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey) }
    }, [open, onClose])
    // sayfa değişince kapan
    useEffect(() => { onClose() }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps

    const here = (to) => {
        const [p, q] = to.split("?")
        return p === pathname && (q ? search.includes(q) : !search.includes("tab="))
    }
    const name = user?.company_name || user?.name || ""
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toLocaleUpperCase("tr-TR") || "TM"
    const seller = isAgent || canSell

    const Row = ({ to, Icon, label, badge }) => {
        const on = here(to)
        return (
            <Link to={to} onClick={onClose} aria-current={on ? "page" : undefined}
                  className={`flex items-center gap-3 h-11 pr-4 text-emph border-l-[3px] ${on ? "pl-[13px] border-brand bg-brand-soft/60 font-bold text-ink" : "pl-[13px] border-transparent text-gray-700 hover:bg-gray-50"}`}>
                <Icon size={18} className={on ? "text-ink" : "text-gray-500"} aria-hidden="true" />
                <span className="flex-1">{label}</span>
                {badge > 0 && <span className="min-w-[20px] h-[18px] px-1.5 rounded-full bg-red-600 text-white text-label font-bold flex items-center justify-center">{badge > 9 ? "9+" : badge}</span>}
            </Link>
        )
    }
    const Group = ({ title, children }) => (
        <div role="group" aria-label={title}>
            <p className="px-4 pt-3 pb-1 text-meta font-semibold text-gray-500">{title}</p>
            {children}
        </div>
    )

    return (
        <div className={`fixed inset-0 z-[80] lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={open ? undefined : ""}>
            <div onClick={onClose} className={`absolute inset-0 bg-gray-900/50 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} />
            <nav ref={panelRef} tabIndex={-1} aria-label="Site menüsü"
                 className={`absolute inset-y-0 left-0 w-[86%] max-w-[340px] bg-white shadow-2xl flex flex-col outline-none transition-transform duration-300 ease-out ${open ? "translate-x-0" : "-translate-x-full"}`}>
                {/* Hesap satırı */}
                <div className="px-4 pt-3.5 pb-3 flex flex-col gap-3 border-b border-gray-100">
                    <div className="flex items-center gap-2.5">
                        {isAuthenticated ? (
                            <>
                                <span className="w-[38px] h-[38px] rounded-full bg-header text-brand text-meta font-extrabold flex items-center justify-center shrink-0" aria-hidden="true">{initials}</span>
                                <span className="flex-1 min-w-0">
                                    <span className="block text-emph font-bold text-ink truncate">{name}</span>
                                    <Link to="/account" onClick={onClose} className="text-meta text-gray-600 hover:underline">{seller ? "Satıcı hesabı" : "Bireysel hesap"} · Profili gör</Link>
                                </span>
                            </>
                        ) : (
                            <span className="flex-1 flex gap-2">
                                <Link to="/login" onClick={onClose} className="flex-1 h-10 rounded-lg border border-gray-300 text-body font-semibold text-gray-900 flex items-center justify-center">Giriş yap</Link>
                                <Link to="/register" onClick={onClose} className="flex-1 h-10 rounded-lg bg-header text-white text-body font-semibold flex items-center justify-center">Üye ol</Link>
                            </span>
                        )}
                        <button type="button" onClick={onClose} aria-label="Menüyü kapat" className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center shrink-0"><X size={18} /></button>
                    </div>
                    <Link to={isAgent ? "/ilan-ver" : "/talep-olustur"} onClick={onClose}
                          className="h-10 rounded-lg bg-brand hover:bg-brand-hover text-ink text-emph font-extrabold flex items-center justify-center gap-1.5">
                        <Plus size={16} strokeWidth={2.6} aria-hidden="true" /> {isAgent ? "İlan ver" : "Ücretsiz talep oluştur"}
                    </Link>
                </div>

                <div className="flex-1 overflow-y-auto overscroll-contain pb-2">
                    <Group title="Genel">
                        <Row to="/" Icon={House} label="Anasayfa" />
                        <Row to="/market" Icon={List} label="Tüm talepler" />
                        <Row to="/vitrin" Icon={Store} label="Vitrin ilanları" />
                        <Row to="/harita" Icon={MapIcon} label="Canlı talep haritası" />
                    </Group>
                    {isAuthenticated && (
                        <Group title="Alıcı">
                            <Row to="/dashboard" Icon={ClipboardList} label="Taleplerim" />
                            <Row to="/dashboard?tab=kapora" Icon={Timer} label="Opsiyon & Kapora" />
                            <Row to="/mesajlar" Icon={MessageSquare} label="Mesajlar" badge={unreadMessages} />
                            <Row to="/dashboard?tab=notifications" Icon={Bell} label="Bildirimler" badge={unreadNotifications} />
                            <Row to="/radarim" Icon={Radar} label="Radarım" />
                            <Row to="/fiyat-teklifleri?tab=gonderdigim" Icon={HandCoins} label="Fiyat tekliflerim" />
                        </Group>
                    )}
                    {isAuthenticated && seller && (
                        <Group title="Satıcı">
                            <Row to="/market?eslesme=1" Icon={BriefcaseBusiness} label="Bana uygun talepler" />
                            <Row to="/dashboard?tab=overview" Icon={HandCoins} label="Tekliflerim" />
                            <Row to="/portfolio" Icon={Package} label="Portföyüm" />
                            <Row to="/guven-karnem" Icon={ShieldCheck} label="Güven karnem" />
                            <Row to="/fiyat-teklifleri?tab=gelen" Icon={HandCoins} label="Gelen fiyat teklifleri" />
                        </Group>
                    )}
                    {cats.length > 0 && (
                        <Group title="Kategoriler">
                            {cats.map(c => (
                                <button key={c.id} type="button"
                                        onClick={() => { onClose(); onCategory ? onCategory(c.slug) : navigate(`/market?kategori=${c.slug}`) }}
                                        className="w-full flex items-center h-11 pl-4 pr-4 text-emph text-gray-700 hover:bg-gray-50 border-l-[3px] border-transparent">
                                    <span className="flex-1 text-left">{c.name}</span>
                                    {typeof c.demand_count === "number" && <span className="text-meta text-gray-500 tabular-nums mr-1">{c.demand_count}</span>}
                                    <ChevronRight size={15} className="text-gray-400" aria-hidden="true" />
                                </button>
                            ))}
                        </Group>
                    )}
                </div>

                <div className="border-t border-gray-100 px-4 py-3 flex items-center justify-between">
                    <span className="text-meta text-gray-600">
                        {isAuthenticated && <><Link to="/settings" onClick={onClose} className="hover:underline">Ayarlar</Link> · </>}
                        <Link to="/yasal-metinler" onClick={onClose} className="hover:underline">Yasal</Link>
                        {isAuthenticated && <> · <Link to="/account" onClick={onClose} className="hover:underline">Hesabım</Link></>}
                    </span>
                    {isAuthenticated && (
                        <button type="button" onClick={() => { onClose(); logout?.(); navigate("/") }} className="inline-flex items-center gap-1.5 text-body font-bold text-red-600 hover:text-red-700">
                            <LogOut size={14} aria-hidden="true" /> Çıkış
                        </button>
                    )}
                </div>
            </nav>
        </div>
    )
}
