// ─────────────────────────────────────────────────────────────
// DesignShell — /tasarim önizleme sayfalarının ortak çerçevesi (2026-10-17).
// Tema seçici (A/B/C), yazı tiplerini yükler, sayfayı arama motorlarına
// kapatır (noindex). Canlı sitenin hiçbir sayfasına dokunmaz.
// Yeni tasarım dilindeki header/footer da burada (DsHeader/DsFooter).
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from "react"
import { Link, NavLink } from "react-router-dom"
import { Search, Bell, MessageSquare, Plus, Menu, Palette, Radar } from "lucide-react"
import { THEMES, themeStyle, FONT_HREF } from "@/components/ds/theme"
import { Button } from "@/components/ds"

const KEY = "tm_ds_theme"

export function useDsTheme() {
    const [theme, setTheme] = useState(() => { try { return localStorage.getItem(KEY) || "mor" } catch { return "mor" } })
    useEffect(() => { try { localStorage.setItem(KEY, theme) } catch { /* yok say */ } }, [theme])
    return [theme, setTheme]
}

function useHeadSetup() {
    useEffect(() => {
        const link = document.createElement("link")
        link.rel = "stylesheet"; link.href = FONT_HREF
        const meta = document.createElement("meta")
        meta.name = "robots"; meta.content = "noindex, nofollow"
        document.head.append(link, meta)
        return () => { link.remove(); meta.remove() }
    }, [])
}

function ThemeBar({ theme, setTheme }) {
    return (
        <div className="sticky top-0 z-[80] bg-[#111018] text-white">
            <div className="max-w-[1200px] mx-auto px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-white/70"><Palette size={14} /> TASARIM ÖNİZLEMESİ</span>
                <nav className="flex gap-1 text-[12.5px]">
                    {[["/tasarim", "Stil rehberi"], ["/tasarim/anasayfa", "Anasayfa demosu"]].map(([to, l]) => (
                        <NavLink key={to} to={to} end className={({ isActive }) => `px-2.5 h-7 inline-flex items-center rounded-md ${isActive ? "bg-white/15 text-white" : "text-white/70 hover:text-white"}`}>{l}</NavLink>
                    ))}
                </nav>
                <span className="flex-1" />
                <div className="flex gap-1" role="radiogroup" aria-label="Tema">
                    {Object.entries(THEMES).map(([k, t]) => (
                        <button key={k} type="button" role="radio" aria-checked={theme === k} onClick={() => setTheme(k)}
                                className={`h-7 px-2.5 rounded-md text-[12px] font-medium inline-flex items-center gap-1.5 ${theme === k ? "bg-white text-[#111018]" : "bg-white/10 text-white/80 hover:bg-white/20"}`}>
                            <span className="w-3 h-3 rounded-full" style={{ background: t.vars["--tm-primary"] }} />
                            <span className="w-3 h-3 rounded-full -ml-2.5 ring-1 ring-black/20" style={{ background: t.vars["--tm-accent"] }} />
                            {t.name}
                        </button>
                    ))}
                </div>
                <Link to="/" className="text-[12px] text-white/60 hover:text-white">Siteye dön →</Link>
            </div>
        </div>
    )
}

export default function DesignShell({ children }) {
    useHeadSetup()
    const [theme, setTheme] = useDsTheme()
    return (
        <div style={themeStyle(theme)} className="min-h-screen bg-(--tm-bg) text-(--tm-ink) antialiased">
            <ThemeBar theme={theme} setTheme={setTheme} />
            {typeof children === "function" ? children(theme) : children}
        </div>
    )
}

// ── Yeni tasarım dilinde header/footer (demo) ──────────────────────────────
export function DsHeader() {
    return (
        <header style={{ background: "var(--tm-header)" }} className="text-white">
            <div className="max-w-[1200px] mx-auto px-4 h-16 flex items-center gap-4">
                <button type="button" aria-label="Menü" className="lg:hidden -ml-1 w-10 h-10 flex items-center justify-center rounded-(--tm-radius-sm) hover:bg-white/10"><Menu size={20} /></button>
                <Link to="/tasarim/anasayfa" className="flex items-center gap-2 shrink-0">
                    <span className="w-9 h-9 rounded-(--tm-radius-sm) bg-(--tm-accent) text-(--tm-accent-ink) font-extrabold text-[18px] flex items-center justify-center">₺</span>
                    <span className="leading-tight">
                        <span className="block text-[17px] font-bold tracking-tight">Teklif Meydanı</span>
                        <span className="hidden sm:block text-[10.5px] text-white/60 tracking-[0.12em] uppercase">Talep edin · teklif alın</span>
                    </span>
                </Link>
                <div className="hidden md:block flex-1 max-w-[520px] relative">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/60" />
                    <input placeholder="Marka, model, şehir ya da talep no ara" className="w-full h-10 pl-10 pr-3 rounded-(--tm-radius-sm) bg-white/10 border border-white/15 text-[14px] text-white placeholder:text-white/55 outline-none focus:bg-white focus:text-(--tm-ink) focus:placeholder:text-(--tm-muted)" />
                </div>
                <span className="flex-1 md:hidden" />
                <nav className="hidden lg:flex items-center gap-1 text-[14px] text-white/85">
                    {["Talepler", "Vitrin", "Harita"].map(l => <a key={l} className="px-3 h-9 inline-flex items-center rounded-(--tm-radius-sm) hover:bg-white/10 cursor-pointer">{l}</a>)}
                </nav>
                <div className="flex items-center gap-1">
                    {[Radar, MessageSquare, Bell].map((I, i) => <button key={i} type="button" className="hidden sm:flex w-10 h-10 items-center justify-center rounded-full hover:bg-white/10"><I size={19} /></button>)}
                    <Button variant="accent" size="sm" icon={Plus} className="ml-1">Ücretsiz talep</Button>
                </div>
            </div>
        </header>
    )
}

export function DsFooter() {
    return (
        <footer className="mt-16 bg-[#121119] text-white/70">
            <div className="max-w-[1200px] mx-auto px-4 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-[14px]">
                {[["Kurumsal", ["Hakkımızda", "İletişim", "Yasal metinler"]], ["Alıcılar", ["Talep oluştur", "Radar", "Nasıl çalışır?"]], ["Satıcılar", ["İlan ver", "Uzman hesabı", "Paketler"]], ["Destek", ["Sık sorulanlar", "Reklam ver", "Bize yazın"]]].map(([h, ls]) => (
                    <div key={h}>
                        <p className="text-[12px] font-semibold tracking-[0.1em] uppercase text-white mb-3">{h}</p>
                        <ul className="space-y-2">{ls.map(l => <li key={l} className="hover:text-white cursor-pointer">{l}</li>)}</ul>
                    </div>
                ))}
            </div>
            <div className="border-t border-white/10 py-5 text-center text-[12.5px]">© 2026 Teklif Meydanı</div>
        </footer>
    )
}
