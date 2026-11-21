// Widget Kütüphanesi — /widget (2026-11-13, Gökay). Erişim kodu ister (Gökay:
// "girişteki gibi şifre sorsun, 456123"; anasayfa giriş ekranıyla aynı sabit kod,
// gerçek güvenlik değildir — kod tarayıcı paketinde görünür). Giriş gerekmez,
// arama motorlarına kapalı (noindex). Numaralı widget'lar ve kullanıldıkları
// yerler components/widgets/registry.jsx'ten okunur; önizlemeler örnek veriyle.
import { useEffect, useState } from "react"
import { LayoutGrid, Copy, Check, Lock, Search, X } from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import PageMain from "@/components/layout/PageMain"
import TopPanel from "@/components/layout/TopPanel.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import { WIDGETS, AUDIENCES, PAGES } from "@/components/widgets/registry.jsx"

function useNoIndex() {
    useEffect(() => {
        const m = document.createElement("meta")
        m.name = "robots"; m.content = "noindex, nofollow"
        document.head.appendChild(m)
        return () => m.remove()
    }, [])
}

function CopyId({ id }) {
    const [done, setDone] = useState(false)
    const copy = async () => {
        try { await navigator.clipboard.writeText(id); setDone(true); setTimeout(() => setDone(false), 1500) } catch { /* yok say */ }
    }
    return (
        <button type="button" onClick={copy} title="Numarayı kopyala"
                className="h-7 pl-2 pr-2.5 rounded-md bg-ink text-brand text-meta font-extrabold tabular-nums flex items-center gap-1.5 hover:bg-gray-800 transition-colors">
            {done ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}{id}
        </button>
    )
}

const GATE_CODE = "456123"
const UNLOCK_KEY = "toffera_widget_unlocked"

/** Anasayfa giriş ekranındaki 6 haneli kod kutuları (sekme oturumu boyunca hatırlanır). */
function CodeGate({ onOpen }) {
    const [digits, setDigits] = useState(["", "", "", "", "", ""])
    const [error, setError] = useState(false)
    const check = code => {
        if (code === GATE_CODE) {
            try { sessionStorage.setItem(UNLOCK_KEY, "1") } catch { /* yok say */ }
            onOpen()
        } else {
            setError(true)
            setTimeout(() => { setDigits(["", "", "", "", "", ""]); document.getElementById("wgate-0")?.focus() }, 400)
        }
    }
    const change = (i, v) => {
        if (!/^\d?$/.test(v)) return
        const next = [...digits]; next[i] = v; setDigits(next); setError(false)
        if (v && i < 5) document.getElementById(`wgate-${i + 1}`)?.focus()
        if (v && i === 5 && next.join("").length === 6) check(next.join(""))
    }
    const keyDown = (i, e) => {
        if (e.key === "Backspace" && !digits[i] && i > 0) document.getElementById(`wgate-${i - 1}`)?.focus()
        if (e.key === "Enter" && digits.every(Boolean)) check(digits.join(""))
    }
    const paste = e => {
        const t = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6)
        if (!t) return
        e.preventDefault()
        const next = t.split("").concat(Array(6).fill("")).slice(0, 6); setDigits(next)
        if (t.length === 6) check(t)
    }
    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <PageMain maxWidth="max-w-site">
                <section className={`max-w-sm mx-auto mt-6 bg-white rounded-lg shadow-sm p-7 flex flex-col items-center text-center ${error ? "animate-[wgShake_.4s]" : ""}`}>
                    <style>{"@keyframes wgShake{10%,90%{transform:translateX(-1px)}20%,80%{transform:translateX(2px)}30%,50%,70%{transform:translateX(-4px)}40%,60%{transform:translateX(4px)}}"}</style>
                    <span className="w-11 h-11 rounded-md bg-brand text-ink flex items-center justify-center"><LayoutGrid size={20} aria-hidden="true" /></span>
                    <h1 className="mt-3 text-title font-semibold text-gray-900">Widget Kütüphanesi</h1>
                    <p className="mt-1 mb-5 text-body text-gray-500">Devam etmek için erişim kodunu girin.</p>
                    <div className="flex gap-2 justify-center mb-3" onPaste={paste}>
                        {digits.map((d, i) => (
                            <input key={i} id={`wgate-${i}`} type="text" inputMode="numeric" maxLength={1} value={d} autoFocus={i === 0}
                                   aria-label={`Kodun ${i + 1}. hanesi`}
                                   onChange={e => change(i, e.target.value)} onKeyDown={e => keyDown(i, e)}
                                   className={`w-11 h-12 text-center text-xl font-extrabold text-gray-900 bg-white border-2 rounded-lg outline-none transition-colors ${
                                       error ? "border-red-400" : "border-gray-200 focus:border-header"}`} />
                        ))}
                    </div>
                    {error && <p className="text-meta text-red-500 mb-3 flex items-center gap-1"><Lock size={11} aria-hidden="true" /> Kod hatalı, tekrar deneyin.</p>}
                    <button type="button" onClick={() => check(digits.join(""))} disabled={digits.some(d => !d)}
                            className="w-full h-11 rounded-lg bg-brand hover:bg-brand-hover disabled:opacity-40 text-ink font-bold transition-colors">
                        Giriş Yap
                    </button>
                </section>
            </PageMain>
            <Footer />
        </div>
    )
}

export default function WidgetLibraryPage() {
    usePageTitle("Widget Kütüphanesi")
    useNoIndex()
    const [aud, setAud] = useState("")
    const [page, setPage] = useState("")
    // 2026-11-13, Gökay: "en yukarıya widget numarası ile aratma yeri yap".
    // "W07", "w7", "7" → numara eşleşmesi; diğer metin → ad / açıklama / sayfa.
    const [q, setQ] = useState(() => { try { return decodeURIComponent(location.hash.slice(1)) } catch { return "" } })
    const [unlocked, setUnlocked] = useState(() => {
        try { return sessionStorage.getItem(UNLOCK_KEY) === "1" } catch { return false }
    })

    if (!unlocked) return <CodeGate onOpen={() => setUnlocked(true)} />

    const term = q.trim()
    const num = term.match(/^w?\s*0*(\d+)$/i)?.[1]
    const norm = t => String(t || "").toLocaleLowerCase("tr-TR")
    const matches = w => !term ? true
        : num ? Number(w.id.slice(1)) === Number(num)
        : [w.id, w.name, w.desc, w.page, w.suggest].some(t => norm(t).includes(norm(term)))
    // Arama varken süzgeçler yok sayılır (numarayla aranan her zaman bulunsun).
    const list = WIDGETS.filter(w => term ? matches(w) : (!aud || w.audience === aud) && (!page || w.page === page))
    const used = WIDGETS.filter(w => w.usedIn.length).length

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <PageMain maxWidth="max-w-site">
                <TopPanel title="Widget Kütüphanesi" icon={LayoutGrid}
                          description="Numaralı widget'lar. Bir widget'ı bir sayfaya eklemek için numarasını söyleyin (ör. &quot;W07'yi il sayfasına ekle&quot;). Önizlemeler örnek veriyle çizilir."
                          actions={<span className="inline-flex items-center text-label font-medium px-2.5 py-1 rounded-md bg-white text-gray-700 shadow-sm">{WIDGETS.length} widget · {used} kullanımda</span>} />

                <form role="search" onSubmit={e => e.preventDefault()} className="mb-4">
                    <label htmlFor="widget-search" className="sr-only">Widget ara</label>
                    <div className="relative max-w-xl">
                        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" aria-hidden="true" />
                        <input id="widget-search" type="search" value={q} onChange={e => setQ(e.target.value)} autoFocus autoComplete="off"
                               placeholder="Numara ya da ad ile ara — ör. W07, 7, radar, teklif"
                               className="w-full h-12 pl-11 pr-24 rounded-lg bg-white shadow-sm border border-gray-200 text-body text-gray-900 placeholder:text-gray-400 outline-none focus:border-header focus:ring-4 focus:ring-header/10 [&::-webkit-search-cancel-button]:hidden" />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                            {term && <span className="text-label text-gray-500 tabular-nums">{list.length} sonuç</span>}
                            {term && (
                                <button type="button" onClick={() => setQ("")} aria-label="Aramayı temizle"
                                        className="w-7 h-7 rounded-md text-gray-400 hover:text-ink hover:bg-gray-100 flex items-center justify-center">
                                    <X size={15} aria-hidden="true" />
                                </button>
                            )}
                        </span>
                    </div>
                </form>

                <div role="tablist" aria-label="Kime gösterilir" className={`flex flex-wrap gap-1.5 mb-4 ${term ? "opacity-40 pointer-events-none" : ""}`}>
                    {[["", "Tümü"], ...Object.entries(AUDIENCES)].map(([k, l]) => (
                        <button key={k || "all"} type="button" role="tab" aria-selected={aud === k} onClick={() => setAud(k)}
                                className={`h-8 px-3 rounded-full text-meta font-semibold transition-colors ${aud === k ? "bg-header text-white" : "bg-white text-gray-700 shadow-sm hover:bg-gray-50"}`}>
                            {l}
                        </button>
                    ))}
                </div>

                <div role="tablist" aria-label="Sayfa" className={`flex flex-wrap gap-1.5 -mt-2 mb-4 ${term ? "opacity-40 pointer-events-none" : ""}`}>
                    {["", ...PAGES].map(p => {
                        const n = p ? WIDGETS.filter(w => w.page === p).length : WIDGETS.length
                        if (!n) return null
                        return (
                            <button key={p || "all"} type="button" role="tab" aria-selected={page === p} onClick={() => setPage(p)}
                                    className={`h-7 px-2.5 rounded-md text-label font-semibold transition-colors ${page === p ? "bg-brand text-ink" : "bg-white text-gray-600 shadow-sm hover:bg-gray-50"}`}>
                                {p || "Tüm sayfalar"} <span className="tabular-nums opacity-60">{n}</span>
                            </button>
                        )
                    })}
                </div>

                {list.length === 0 && <p className="text-body text-gray-500 py-8 text-center">{term ? `"${term}" ile eşleşen widget yok. Numaralar W01–${WIDGETS[WIDGETS.length - 1].id}.` : "Bu süzgece uyan widget yok."}</p>}
                <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
                    {list.map(w => (
                        <li key={w.id} className={`flex flex-col gap-2.5 min-w-0 ${w.width === "wide" ? "md:col-span-2 xl:col-span-3" : ""}`}>
                            <div className="flex items-start gap-2.5">
                                <CopyId id={w.id} />
                                <div className="min-w-0 flex-1">
                                    <h2 className="text-emph font-semibold text-gray-900 leading-tight">{w.name}</h2>
                                    <p className="text-meta text-gray-500 mt-0.5 leading-relaxed">{w.desc}</p>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-1.5 text-label">
                                <span className="px-2 py-0.5 rounded-full bg-header text-white font-medium">{w.page}</span>
                                <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 font-medium">{AUDIENCES[w.audience]}</span>
                                <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 font-medium">{w.width === "wide" ? "Geniş" : "Dar (sütun)"}</span>
                                {w.usedIn.length
                                    ? w.usedIn.map(u => <span key={u} className="px-2 py-0.5 rounded-full bg-green-50 text-green-700 font-medium">{u}</span>)
                                    : <span className="px-2 py-0.5 rounded-full bg-brand-soft text-gray-800 font-medium">{w.suggest ? `Önerilen: ${w.suggest}` : "Henüz kullanılmıyor"}</span>}
                            </div>
                            <div className="rounded-lg bg-gray-100 tm-stripes p-4 flex justify-center">
                                <div className={w.width === "wide" ? "w-full" : "w-full max-w-[300px]"}>{w.preview()}</div>
                            </div>
                            <p className="text-label text-gray-400 truncate" title={w.data}>{w.file} · {w.data}</p>
                        </li>
                    ))}
                </ul>
            </PageMain>
            <Footer />
        </div>
    )
}
