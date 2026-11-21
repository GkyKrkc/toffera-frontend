// Anasayfa sol sütunu: "Almak istiyorum / Satmak istiyorum" sekmeli tek kart
// (2026-11-11, Gökay — eski "Ücretsiz Talep Oluştur" butonu + "Arıyorum"
// menüsünün yerine). Beyaz kart, seçili sekme arduvaz (header rengi), sarı
// ikonlar ve sarı buton. Masaüstünde yüksekliği anasayfa harita paneliyle eşit
// (data-map-panel ölçülür); aradaki boşluk kategori kutularını büyütür.
//   Almak  → talep oluşturma (/demands/create/<kök>, /talep-olustur)
//   Satmak → ilan verme (/ilan-ver; misafir orada girişe yönlenir)
// Uzman hesabı talep oluşturmaz: sekme yok, yalnızca "Satmak" içeriği.
// Seçilen sekme tarayıcıda hatırlanır (localStorage, yalnızca kolaylık).
// Vasıta/Gayrimenkul tıklanınca alt seçenekler (Sıfır, 2. El, Kiralık … /
// Satılık, Kiralık, Devremülk) kutuların altında kare kutucuklar olarak açılır;
// Almak → talep formu, Satmak → ilan ekleme. Veri eski "Arıyorum" menüsüyle
// ortak (useIntentOptions).
//
// Görünüm B (2026-11-11, Gökay seçti — "Arduvaz başlık"): üst bant header
// rengi (bg-header), sekmeler kayan sarı hap; kutucuklarda toplam talep
// sayısı; alt seçenekler hap (chip) olarak açılır.
import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ShoppingBag, Tag, LayoutGrid, Plus, ArrowRight, ShieldCheck, ChevronRight } from "lucide-react"
import { useAuth } from "@/store/AuthContext"
import { useIntentOptions, OptionIcon } from "@/components/home/BuyIntentMenu"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"

const TAB_KEY = "tm_intent_tab"

const CONTENT = {
    buy: {
        title: "Ne almak istiyorsunuz?",
        sub: "Talebinizi ücretsiz bırakın, onaylı satıcılar size teklif getirsin.",
        tiles: [
            { slug: "vasita", label: "Vasıta", to: "/demands/create/vasita", optionsKey: "vehicle" },
            { slug: "gayrimenkul", label: "Gayrimenkul", to: "/demands/create/gayrimenkul", optionsKey: "realestate" },
            { icon: LayoutGrid, label: "Diğer", to: "/talep-olustur" },
        ],
        cta: { label: "Ücretsiz talep oluştur", to: "/talep-olustur" },
    },
    sell: {
        title: "Ne satmak istiyorsunuz?",
        sub: "Ürününüzü ilan verin, size uyan alıcı talepleri bildirim olarak gelsin.",
        tiles: [
            { slug: "vasita", label: "Vasıta", to: "/ilan-ver", optionsKey: "vehicle" },
            { slug: "gayrimenkul", label: "Gayrimenkul", to: "/ilan-ver", optionsKey: "realestate" },
            { icon: LayoutGrid, label: "Diğer", to: "/ilan-ver" },
        ],
        cta: { label: "Ücretsiz ilan ver", to: "/ilan-ver" },
    },
}

function readTab() {
    try { return localStorage.getItem(TAB_KEY) === "sell" ? "sell" : "buy" } catch { return "buy" }
}

export default function IntentCard() {
    const { isAgent } = useAuth()
    const [tab, setTab] = useState(readTab)
    const mode = isAgent ? "sell" : tab
    const c = CONTENT[mode]
    const navigate = useNavigate()
    const intentOptions = useIntentOptions()
    const [openKey, setOpenKey] = useState(null)
    // Satmak sekmesinde aynı seçenekler ilan ekleme sayfasına gider:
    // /demands/create/<slug>?k=v → /portfolio/<slug>/add?k=v (form seçimi adresten okur).
    // Satmak: bireysel kullanıcı sıfır araç satmaz (bayi/galeri = uzman hesabı satar).
    const optionsFor = key => (intentOptions[key]?.options || [])
        .filter(o => mode === "buy" || isAgent || !/sıfır/.test(o.label.toLocaleLowerCase("tr-TR")))
        .map(o => mode === "buy" ? o : {
        ...o, to: o.to.replace(/^\/demands\/create\/([^?]+)/, "/portfolio/$1/add"),
    })

    // Masaüstünde harita paneliyle aynı yükseklik (panel genişliğe göre değişir).
    const [panelH, setPanelH] = useState(null)
    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1024px)")
        let ro = null, tries = 0, timer = null
        const attach = () => {
            const el = document.querySelector("[data-map-panel]")
            if (!el) { if (++tries < 30) timer = setTimeout(attach, 200); return }
            const update = () => setPanelH(mq.matches ? Math.round(el.getBoundingClientRect().height) : null)
            update()
            ro = new ResizeObserver(update); ro.observe(el)
            mq.addEventListener?.("change", update)
        }
        attach()
        return () => { clearTimeout(timer); ro?.disconnect() }
    }, [])

    const choose = next => {
        setTab(next)
        setOpenKey(null)
        try { localStorage.setItem(TAB_KEY, next) } catch { /* yok say */ }
    }

    const tileCount = key => {
        const opts = optionsFor(key)
        if (!opts.length || opts.some(o => o.count == null)) return null
        return opts.reduce((s, o) => s + o.count, 0)
    }

    return (
        <section style={panelH ? { minHeight: panelH } : undefined}
                 className="bg-white text-ink rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,.06),0_8px_24px_-12px_rgba(65,71,93,.35)] flex flex-col"
                 aria-label={isAgent ? "İlan ver" : "Almak ya da satmak istiyorum"}>
            <div className="relative bg-header text-white px-3.5 pt-3.5 pb-[26px] overflow-hidden">
                <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 w-32 h-32 rounded-full bg-[radial-gradient(circle,rgba(250,204,21,.22),transparent_70%)]" />
                {!isAgent && (
                    <div role="tablist" aria-label="Ne yapmak istiyorsunuz?" className="relative grid grid-cols-2 p-[3px] rounded-full bg-white/10">
                        <span aria-hidden="true"
                              className={`absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-full bg-brand transition-transform duration-300 ease-[cubic-bezier(.4,.1,.2,1)] motion-reduce:transition-none ${mode === "sell" ? "translate-x-full" : ""}`} />
                        {[["buy", ShoppingBag, "Almak istiyorum"], ["sell", Tag, "Satmak istiyorum"]].map(([key, Icon, label]) => {
                            const on = mode === key
                            return (
                                <button key={key} type="button" role="tab" aria-selected={on} onClick={() => choose(key)}
                                        className={`relative z-10 h-[34px] rounded-full flex items-center justify-center gap-1.5 text-body lg:text-meta font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                                            on ? "!text-ink" : "text-white/80 hover:text-white"}`}>
                                    <Icon size={15} aria-hidden="true" /> {label}
                                </button>
                            )
                        })}
                    </div>
                )}
                <h2 className={`relative text-title font-bold leading-tight tracking-[-0.01em] ${isAgent ? "" : "mt-4"}`}>{c.title}</h2>
                <p className="relative text-meta text-white/70 mt-1 leading-relaxed">{c.sub}</p>
            </div>

            <div className="relative -mt-3 bg-white rounded-t-xl px-3.5 pt-3.5 pb-3.5 flex flex-col flex-1">
                {/* Kategoriler — satır menü (2026-11-12, Gökay: C'deki satır menüsü, üst bant B olarak kalsın).
                    Vasıta/Gayrimenkul tıklanınca alt seçenekler satırın altında akordeon gibi açılır. */}
                <ul className="-mx-1.5 shrink-0" aria-label="Kategoriler">
                    {c.tiles.map(({ icon: Icon, slug, label, to, optionsKey }) => {
                        const opts = optionsKey ? optionsFor(optionsKey) : []
                        const hasOpts = opts.length > 0
                        const open = hasOpts && openKey === optionsKey
                        const n = optionsKey ? tileCount(optionsKey) : null
                        const sub = hasOpts ? opts.map(o => o.label.replace(/\s+Araç$/i, "")).join(" · ") : "Tüm kategorilerden seçin"
                        const cls = `group w-full flex items-center gap-2.5 px-1.5 py-1.5 rounded-[10px] text-left !text-ink transition-colors outline-none focus-visible:ring-2 focus-visible:ring-header/40 ${
                            open ? "bg-gray-100" : "hover:bg-gray-100"}`
                        const inner = (
                            <>
                                {/* 2026-11-12, Gökay: Almak → sarı ikon kutusu, Satmak → arduvaz. */}
                                <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                    mode === "buy"
                                        ? (open ? "bg-brand-hover text-ink" : "bg-brand text-ink group-hover:bg-brand-hover")
                                        : (open ? "bg-ink text-white" : "bg-header text-white group-hover:bg-ink")}`}>
                                    {slug ? <CategoryIcon slug={slug} size={15} /> : <Icon size={15} strokeWidth={2.25} aria-hidden="true" />}
                                </span>
                                <span className="flex-1 min-w-0">
                                    <span className="flex items-baseline justify-between gap-2">
                                        <span className="text-body font-semibold leading-tight truncate">{optionsKey ? label : "Diğer kategoriler"}</span>
                                        {n != null && n > 0 && (
                                            <span className="text-label font-semibold text-header tabular-nums whitespace-nowrap">{n} {mode === "buy" ? "talep" : "alıcı"}</span>
                                        )}
                                    </span>
                                    <span className="block text-label text-gray-500 leading-snug mt-0.5 truncate">{sub}</span>
                                </span>
                                <ChevronRight size={16} aria-hidden="true"
                                              className={`shrink-0 transition-transform duration-200 ${open ? "rotate-90 text-ink" : "text-gray-400 group-hover:text-ink"}`} />
                            </>
                        )
                        return (
                            <li key={label}>
                                {hasOpts ? (
                                    <button type="button" aria-expanded={open} aria-controls={`intent-opts-${optionsKey}`}
                                            onClick={() => setOpenKey(k => (k === optionsKey ? null : optionsKey))} className={cls}>{inner}</button>
                                ) : (
                                    <Link to={to} className={cls}>{inner}</Link>
                                )}
                                {hasOpts && (
                                    <div id={`intent-opts-${optionsKey}`}
                                         className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                                        <ul className="overflow-hidden" aria-label={`${label} seçenekleri`}>
                                            {opts.map(opt => (
                                                <li key={opt.key}>
                                                    <button type="button" tabIndex={open ? 0 : -1} onClick={() => navigate(opt.to)}
                                                            className="group/opt w-full flex items-center gap-2 pl-[50px] pr-3 min-h-[32px] rounded-lg text-left hover:bg-brand-soft transition-colors outline-none focus-visible:bg-brand-soft">
                                                        <OptionIcon icon={opt.icon} />
                                                        <span className="flex-1 min-w-0 truncate text-meta font-medium text-gray-800">{opt.label.replace(/\s+Araç$/i, "")}</span>
                                                        {opt.count != null && <span className="text-label text-gray-500 tabular-nums shrink-0">{opt.count}</span>}
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </li>
                        )
                    })}
                </ul>

                {/* Kart haritaya eşit uzunsa artan boşluk burada toplanır (en az 12px). */}
                <div className="flex-1 min-h-3" aria-hidden="true" />

                <Link to={c.cta.to}
                      className="h-11 shrink-0 rounded-lg bg-brand hover:bg-brand-hover !text-ink flex items-center justify-center gap-2 text-emph font-bold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-header/40">
                    <Plus size={18} strokeWidth={2.5} aria-hidden="true" /> {c.cta.label}
                </Link>

                {mode === "buy" ? (
                    <p className="mt-2.5 shrink-0 flex items-center justify-center gap-1.5 text-label text-gray-500">
                        <ShieldCheck size={13} aria-hidden="true" /> Bütçeniz ve iletişim bilgileriniz gizli kalır
                    </p>
                ) : (
                    <Link to="/market" className="mt-2.5 shrink-0 flex items-center justify-center gap-1.5 text-meta font-semibold !text-header hover:!text-ink">
                        Alıcı taleplerine teklif verin <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                )}
            </div>
        </section>
    )
}
