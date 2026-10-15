// ─────────────────────────────────────────────────────────────
// CategorySelectPage.jsx — kategori seçimi (talep ve ilan için ortak)
// Rotalar: /talep-olustur (alıcı, mode="demand") · /ilan-ver (satıcı, mode="portfolio")
//
// 2026-10-09, Gökay: önce ekran görüntüsündeki gibi renkli kutulu bir seçim
// sayfası; aynı gün "kurumsal yapıya uygun, daha profesyonel bir tasarım" →
// tek kurumsal renk ailesi (lacivert/mor), adım göstergesi (1 Kategori ›
// 2 Bilgiler › 3 Yayın), arama en üstte, yatay kategori kartları, tek
// çerçeve içinde bölmeli alt kategori sütunları (Miller sütunları), altta
// seçim yolu + Devam çubuğu (telefonda ekrana sabit), yan panelde güven
// unsurları ve püf noktaları.
//
// - Kelimeyle arama: kategori adları + araç marka/model verisi (carData) +
//   emlak eş anlamlıları. "passat" → Vasıta › Otomobil.
// - Uç kategori seçilince Devam → talep formu (/demands/create/:slug) ya da
//   ilan formu (/portfolio/:slug/add, giriş gerektirir).
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
    Search, ChevronRight, ArrowRight, Lightbulb, X, Info, Check, ShieldCheck, BadgePercent, Lock,
    FileCheck2, Layers, Home, ArrowLeft,
} from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"
import { getCategories } from "@/lib/apiCache"
import api from "@/lib/axios"
import { useSelectionSteps } from "@/lib/selectionSteps"
import useMediaQuery from "@/hooks/useMediaQuery"
import { usePageTitle } from "@/hooks/usePageTitle"
import { useAuth } from "@/store/AuthContext"
import CAR_DATA from "@/data/carData"

const STEPS = {
    demand:    ["Kategori", "Talep bilgileri", "Yayın"],
    portfolio: ["Kategori", "İlan bilgileri", "Onay ve yayın"],
}
const TRUST = {
    demand: [
        { icon: ShieldCheck, title: "Onaylı satıcılar", text: "Teklifler kimliği ve yetki belgesi doğrulanmış satıcılardan gelir." },
        { icon: BadgePercent, title: "Uyum yüzdesi", text: "Her teklifin talebinize ne kadar uyduğunu kriter kriter görürsünüz." },
        { icon: Lock, title: "İletişim bilgileriniz gizli", text: "Bir teklifi kabul edene kadar telefonunuz paylaşılmaz." },
    ],
    portfolio: [
        { icon: Layers, title: "Otomatik eşleşme", text: "İlanınız uygun taleplerle eşleşir; yeni uygun talepler size bildirim olarak gelir." },
        { icon: BadgePercent, title: "Eşleşme yüzdesi", text: "Hasar haritası ve ekspertiz raporu eşleşme puanınızı yükseltir." },
        { icon: FileCheck2, title: "Onaylı ilan", text: "İlan ve belgeler yayından önce moderasyondan geçer." },
    ],
}

const COPY = {
    demand: {
        title: "Ne arıyorsunuz?",
        lead: "Talebinizin kategorisini seçin; onaylı satıcılar size teklif göndersin.",
        searchPh: "Ne arıyorsunuz? (ör. passat, 3+1)",
        example: "Ör: audi a3, kiralık daire",
        next: "Talep formuna devam et",
        to: slug => `/demands/create/${slug}`,
        tips: [
            "Ne kadar çok özellik belirtirseniz (marka, model, yıl, hasar tercihi…) size o kadar isabetli teklif gelir.",
            "Bütçenizi gerçekçi girin; tekliflerin size uyum yüzdesi hesaplanırken fiyat bütçenizle karşılaştırılır.",
            "Konumu ilçe ve mahalleye kadar seçerseniz yakınınızdaki satıcılar öne çıkar.",
            "Teklifleri karşılaştırırken \"Talebinize uyum\" yüzdesine ve ekspertiz raporuna bakın.",
            "Bir teklifi kabul edene kadar iletişim bilgileriniz satıcılarla paylaşılmaz.",
        ],
    },
    portfolio: {
        title: "Ne satıyorsunuz?",
        lead: "İlanınızın kategorisini seçin; uygun taleplere otomatik eşleşsin.",
        searchPh: "Ne satıyorsunuz? (ör. passat, villa)",
        example: "Ör: audi a3, satılık daire",
        next: "İlan formuna devam et",
        to: slug => `/portfolio/${slug}/add`,
        tips: [
            "Kaporta hasar haritasını eksiksiz doldurun; boyasız araç arayan alıcılarla eşleşme yüzdeniz buna göre hesaplanır.",
            "Ekspertiz raporunu yükleyin: rapor isteyen alıcılarda tam puan alırsınız, sadece \"rapor var\" işaretlemek yarım puandır.",
            "Gün ışığında, farklı açılardan çekilmiş net fotoğraflar ekleyin.",
            "Fiyatı gerçekçi girin; alıcının bütçesine uyan ilanlar daha yüksek eşleşir.",
            "Bilgileriniz teklif detayında alıcıya gösterilir; doğru ve eksiksiz beyan güven oluşturur.",
        ],
    },
}

const norm = s => (s || "").toLocaleLowerCase("tr-TR").replace(/[^\p{L}\p{N}+ ]/gu, " ").replace(/\s+/g, " ").trim()

// Ağaçtaki her uç kategori için tam yol + arama anahtar kelimeleri.
function buildLeaves(tree) {
    const leaves = []
    const walk = (nodes, path) => nodes.forEach(n => {
        const p = [...path, n]
        if (n.children?.length) walk(n.children, p)
        else leaves.push({ node: n, path: p })
    })
    walk(tree, [])

    // Araç marka/model verisi → otomobil / SUV yaprakları (carData.tip).
    const carWords = { otomobil: new Set(), suv: new Set(), ticari: new Set() }
    CAR_DATA.forEach(b => b.modeller.forEach(m => {
        const bucket = m.tip === "SUV" || m.tip === "Pickup" ? "suv" : m.tip === "Ticari" ? "ticari" : "otomobil"
        carWords[bucket].add(norm(b.marka)); carWords[bucket].add(norm(m.ad)); carWords[bucket].add(norm(`${b.marka} ${m.ad}`))
    }))
    const EXTRA = [
        [/otomobil/, () => [...carWords.otomobil, "araba", "araç", "sedan", "hatchback"]],
        [/suv|pick/, () => [...carWords.suv, "jip", "cip", "4x4", "arazi"]],
        [/ticari/, () => [...carWords.ticari, "kamyonet", "kamyon", "minibüs", "otobüs"]],
        [/motosiklet/, () => ["motor", "scooter", "motorsiklet"]],
        [/minivan|panelvan/, () => ["minivan", "panelvan", "van"]],
        [/daire/, () => ["daire", "apartman", "1+1", "2+1", "3+1", "4+1", "5+1", "ev"]],
        [/mustakil/, () => ["müstakil", "bahçeli ev", "ev"]],
        [/villa/, () => ["villa", "yazlık"]],
        [/arsa/, () => ["arsa", "tarla", "arazi"]],
        [/isyeri/, () => ["işyeri", "dükkan", "ofis", "mağaza", "büro"]],
    ]
    return leaves.map(l => {
        const extra = EXTRA.filter(([re]) => re.test(l.node.slug)).flatMap(([, fn]) => fn())
        return { ...l, label: l.path.map(n => n.name).join(" › "), haystack: [...l.path.map(n => norm(n.name)), ...extra.map(norm)] }
    })
}

function searchLeaves(leaves, q) {
    const tokens = norm(q).split(" ").filter(t => t.length >= 2)
    if (!tokens.length) return []
    return leaves
        .map(l => {
            let score = 0
            for (const t of tokens) {
                if (l.haystack.some(h => h === t)) score += 3
                else if (l.haystack.some(h => h.startsWith(t) || h.includes(` ${t}`))) score += 2
                else if (l.haystack.some(h => h.includes(t))) score += 1
            }
            return { ...l, score }
        })
        .filter(l => l.score > 0)
        .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label, "tr"))
        .slice(0, 8)
}

function TipsModal({ tips, onClose }) {
    useEffect(() => {
        const k = e => e.key === "Escape" && onClose()
        document.addEventListener("keydown", k)
        return () => document.removeEventListener("keydown", k)
    }, [onClose])
    return (
        <div className="fixed inset-0 z-[80] bg-indigo-950/50 flex items-center justify-center p-4" onClick={onClose}>
            <div role="dialog" aria-modal="true" aria-labelledby="tips-title" className="bg-white rounded-xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                    <h2 id="tips-title" className="text-[15px] font-semibold text-gray-900 flex items-center gap-2"><Lightbulb size={17} className="text-amber-500" /> Püf noktaları</h2>
                    <button type="button" onClick={onClose} aria-label="Kapat" className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"><X size={16} /></button>
                </div>
                <ol className="p-5 space-y-3">
                    {tips.map((t, i) => (
                        <li key={i} className="flex gap-3 text-[13px] text-gray-700 leading-relaxed">
                            <span className="w-6 h-6 rounded-full bg-purple-50 text-purple-700 text-[12px] font-semibold flex items-center justify-center shrink-0">{i + 1}</span>
                            {t}
                        </li>
                    ))}
                </ol>
            </div>
        </div>
    )
}


// 2026-10-15: beyaz başlık kartı içinde (il sayfası tasarımı) — açık zemin renkleri.
function Stepper({ steps }) {
    return (
        <ol className="flex items-center gap-2" aria-label="Adımlar">
            {steps.map((s, i) => (
                <li key={s} className="flex items-center gap-2 min-w-0">
                    <span className={`flex items-center gap-1.5 min-w-0 ${i === 0 ? "text-gray-900" : "text-gray-400"}`} aria-current={i === 0 ? "step" : undefined}>
                        <span className={`w-5 h-5 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${i === 0 ? "bg-purple-700 text-white" : "bg-gray-100 text-gray-500"}`}>{i + 1}</span>
                        <span className={`text-[12px] font-medium truncate ${i === 0 ? "" : "hidden xl:inline"}`}>{s}</span>
                    </span>
                    {i < steps.length - 1 && <span className="w-4 xl:w-6 h-px bg-gray-200 shrink-0" aria-hidden="true" />}
                </li>
            ))}
        </ol>
    )
}

// Seçim adımı sütunu (bkz. lib/selectionSteps.js) — kategori sütunlarıyla aynı görünüm.
function StepColumn({ title, options, value, onPick, mobile = false }) {
    return (
        <div className={mobile ? "" : "md:w-[220px] md:shrink-0"}>
            {!mobile && <p className="px-4 h-10 flex items-center text-[11px] font-semibold tracking-[0.08em] uppercase text-gray-500 bg-gray-50 border-b border-gray-200 truncate">{title}</p>}
            {options == null ? (
                <div className="p-3 space-y-2" aria-hidden="true">{[0, 1, 2, 3].map(i => <div key={i} className="h-7 rounded bg-gray-100 animate-pulse" />)}</div>
            ) : options.length === 0 ? (
                <p className="px-4 py-3 text-[12px] text-gray-500">Seçenek bulunamadı — formda girebilirsiniz.</p>
            ) : (
                <ul className={`${mobile ? "" : "md:max-h-[340px] md:overflow-y-auto"} py-1`}>
                    {options.map(o => {
                        const on = value === o.value
                        const extra = o.value.startsWith("__")
                        return (
                            <li key={o.value}>
                                <button type="button" onClick={() => onPick(o.value)} aria-pressed={on}
                                        className={`w-full ${mobile ? "min-h-[48px] text-[14px]" : "min-h-[38px] text-[13px]"} flex items-center gap-2 pl-3.5 pr-3 text-left border-l-[3px] transition-colors ${
                                            on ? "border-l-purple-700 bg-purple-50 text-purple-900 font-semibold" : `border-l-transparent hover:bg-gray-50 ${extra ? "text-gray-500 italic" : "text-gray-700"}`}`}>
                                    <span className="flex-1 min-w-0 truncate">{o.label}</span>
                                    {on ? <Check size={14} className="text-purple-700" strokeWidth={2.5} /> : mobile && <ChevronRight size={15} className="text-gray-300" />}
                                </button>
                            </li>
                        )
                    })}
                </ul>
            )}
        </div>
    )
}

export default function CategorySelectPage({ mode = "demand" }) {
    const copy = COPY[mode]
    usePageTitle(mode === "demand" ? "Talep Oluştur" : "İlan Ver")
    const navigate = useNavigate()
    const { user, canSell, isAgent } = useAuth()
    const [tree, setTree] = useState(null)
    const [failed, setFailed] = useState(false)
    const [path, setPath] = useState([]) // seçili düğümler (kök → …)
    const [q, setQ] = useState("")
    const [tipsOpen, setTipsOpen] = useState(false)
    const columnsRef = useRef(null)

    useEffect(() => {
        getCategories().then(d => setTree(Array.isArray(d) ? d : [])).catch(() => { setFailed(true); setTree([]) })
    }, [])

    // Satıcıda sadece ilan ekleyebileceği kategoriler (atalarıyla birlikte).
    const [availIds, setAvailIds] = useState(null)
    const shownTree = useMemo(() => {
        if (!tree || !availIds) return tree
        const prune = ns => ns.map(n => {
            const kids = prune(n.children || [])
            return (availIds.has(n.id) || kids.length) ? { ...n, children: kids } : null
        }).filter(Boolean)
        return prune(tree)
    }, [tree, availIds])
    const leaves = useMemo(() => (shownTree ? buildLeaves(shownTree) : []), [shownTree])
    const results = useMemo(() => searchLeaves(leaves, q), [leaves, q])
    const selected = path[path.length - 1]
    const isLeaf = !!selected && !selected.children?.length
    const columns = path.filter(n => n.children?.length)
    const countOf = n => (mode === "demand" && n.demand_count > 0 ? n.demand_count : null)
    const leafCount = n => (n.children?.length ? n.children.reduce((s, c) => s + leafCount(c), 0) : 1)

    const choose = (level, node) => setPath(p => [...p.slice(0, level), node])

    // ── Seçim adımları (lib/selectionSteps.js) — tüm kategorilerde ortak şablon.
    // Satıcı (ilan) modunda şema satıcı formundan (available-categories) gelir;
    // ayrıca sadece yetkili kategoriler listelenir, hakkı dolu olanlar seçilemez.
    const seller = mode === "portfolio"
    const isMobile = !useMediaQuery("(min-width: 768px)")
    const [avail, setAvail] = useState(null) // { [kategoriId]: {form_schema, can_add, root_used, root_limit, root_name} }
    useEffect(() => {
        if (!seller || !user || !canSell) { setAvail(null); return }
        api.get("/my-portfolio/available-categories", { params: { page_context: "form" } })
            .then(r => {
                const list = r.data?.data || []
                setAvail(Object.fromEntries(list.map(c => [c.id, c])))
                setAvailIds(new Set(list.map(c => c.id)))
            })
            .catch(() => setAvail({}))
    }, [seller, user?.id, canSell])
    const leafAvail = isLeaf && avail ? avail[selected.id] : null
    const leafFull = !!leafAvail && leafAvail.can_add === false
    const stepSchema = isLeaf ? (seller ? leafAvail?.form_schema : selected.form_schema) : null
    const steps = useSelectionSteps(stepSchema || null, { seller })
    const canContinue = isLeaf && !leafFull && (!seller || !avail || steps.complete)

    const goToLeaf = leaf => {
        let url = copy.to(leaf.slug)
        if (leaf.id === selected?.id) {
            const q = steps.toQuery()
            if (q.toString()) url += `?${q}`
        }
        navigate(url)
    }

    // Mobil "Geri": önce son adım cevabı, yoksa kategori yolu geri alınır.
    const mobileBack = () => { if (!steps.back()) setPath(p => p.slice(0, -1)) }

    // Yeni sütun açılınca yatayda görünür kıl (çok kademeli ağaçlarda).
    useEffect(() => {
        const el = columnsRef.current
        if (el) el.scrollTo({ left: el.scrollWidth, behavior: "smooth" })
    }, [path.length, steps.panels.length])

    return (
        <div className="min-h-screen flex flex-col bg-gray-50">
            <Header />

            <main className={`max-w-[1200px] mx-auto w-full px-4 ${PAGE_TOP_GAP} ${isLeaf ? "pb-28 lg:pb-12" : "pb-12"} flex-1`}>
                {/* 2026-10-15, Gökay: "üstteki mor alan çok yüksek, il sayfası tasarımına
                    uygun hale getirelim" — mor band yerine il sayfasındaki gibi beyaz başlık kartı. */}
                <section className="mb-4 bg-white rounded-lg shadow-sm px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2" aria-labelledby="cs-title">
                    <div className="min-w-0 flex-1">
                        <h1 id="cs-title" className="text-[17px] font-semibold text-gray-900 leading-tight">{copy.title}</h1>
                        <p className="text-[12.5px] text-gray-500 mt-0.5 truncate">{copy.lead}</p>
                    </div>
                    <Stepper steps={STEPS[mode]} />
                    <button type="button" onClick={() => setTipsOpen(true)}
                            className="shrink-0 hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-gray-200 hover:border-gray-300 text-[12.5px] font-medium text-gray-700">
                        <Lightbulb size={14} className="text-amber-500" /> Püf noktaları
                    </button>
                </section>
                {mode === "portfolio" && (!user || !canSell) && (
                    <div className="mb-4 flex items-start gap-3 bg-white border border-gray-200 border-l-4 border-l-amber-400 rounded-lg p-4 shadow-sm" role="status">
                        <Info size={16} className="text-amber-500 shrink-0 mt-0.5" />
                        <p className="text-[13px] text-gray-700 leading-relaxed">
                            {!user
                                ? <>İlan vermek için <strong className="text-gray-900">satıcı hesabıyla giriş yapmanız</strong> gerekir. Kategoriyi seçtikten sonra giriş ekranına yönlendirilirsiniz.</>
                                : <>Hesabınız şu an alıcı hesabı. İlan verebilmek için satıcı (galeri, emlak ofisi ya da bireysel satıcı) başvurusu gerekir — <Link to="/dashboard" className="font-semibold text-purple-700 hover:underline">panelinizden</Link> başvurabilirsiniz.</>}
                        </p>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <section className="lg:col-span-8 xl:col-span-9 bg-white rounded-xl shadow-sm border border-gray-200/70 min-w-0">
                        {/* 1) Arama */}
                        <div className="p-5 sm:p-6 border-b border-gray-100">
                            <label htmlFor="cat-search" className="block text-[13px] font-semibold text-gray-900 mb-2">Kategori ara</label>
                            <div className="relative">
                                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input id="cat-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={copy.searchPh} autoComplete="off"
                                       className="w-full h-12 pl-10 pr-3 bg-gray-50 border border-gray-200 hover:border-gray-300 focus:bg-white focus:border-purple-500 focus:ring-4 focus:ring-purple-100 rounded-lg text-[14px] text-gray-900 placeholder:text-gray-400 outline-none transition-all" />
                            </div>
                            {q.trim().length >= 2 ? (
                                results.length ? (
                                    <ul className="mt-2 border border-gray-200 rounded-lg divide-y divide-gray-100 overflow-hidden" aria-label="Arama sonuçları">
                                        {results.map(r => (
                                            <li key={r.node.id}>
                                                <button type="button" onClick={() => { setPath(r.path); setQ("") }}
                                                        className="w-full min-h-[50px] flex items-center gap-3 px-3.5 text-left hover:bg-purple-50/60 transition-colors group">
                                                    <span className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0">
                                                        <CategoryIcon slug={r.node.slug} icon={r.node.icon} size={15} />
                                                    </span>
                                                    <span className="flex-1 min-w-0 text-[13px] text-gray-500 truncate">
                                                        {r.path.slice(0, -1).map(n => n.name).join(" › ")}{r.path.length > 1 && " › "}<span className="font-semibold text-gray-900">{r.node.name}</span>
                                                    </span>
                                                    <span className="text-[12px] font-medium text-purple-700 opacity-0 group-hover:opacity-100 transition-opacity hidden sm:inline">Seç</span>
                                                    <ArrowRight size={15} className="text-gray-300 group-hover:text-purple-700 shrink-0" />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="mt-2 text-[12.5px] text-gray-500">"{q.trim()}" için uygun kategori bulunamadı. Aşağıdan listeden seçebilirsiniz.</p>
                                )
                            ) : (
                                <p className="mt-2 text-[12px] text-gray-500">{copy.example}</p>
                            )}
                        </div>

                        {/* 2) Listeden seç */}
                        <div className="p-5 sm:p-6">
                            <p className="text-[13px] font-semibold text-gray-900 mb-3">veya listeden seçin</p>

                            {shownTree === null ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3" aria-hidden="true">
                                    {[0, 1].map(i => <div key={i} className="h-[76px] rounded-lg bg-gray-100 animate-pulse" />)}
                                </div>
                            ) : failed || !shownTree.length ? (
                                <p className="text-[13px] text-gray-500">Kategoriler şu an yüklenemedi, lütfen sayfayı yenileyin.</p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                                    {shownTree.map(root => {
                                        const active = path[0]?.id === root.id
                                        const subs = root.children?.length || 0
                                        return (
                                            <button key={root.id} type="button" onClick={() => choose(0, root)} aria-pressed={active}
                                                    className={`group flex items-center gap-3.5 min-h-[76px] px-4 rounded-lg border text-left transition-all outline-none focus-visible:ring-4 focus-visible:ring-purple-100 ${
                                                        active ? "border-purple-600 bg-purple-50/50 shadow-sm" : "border-gray-200 bg-white hover:border-purple-300 hover:shadow-sm"}`}>
                                                <span className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 transition-colors ${active ? "bg-purple-700 text-white" : "bg-purple-50 text-purple-700 group-hover:bg-purple-100"}`}>
                                                    <CategoryIcon slug={root.slug} icon={root.icon} size={20} />
                                                </span>
                                                <span className="flex-1 min-w-0">
                                                    <span className="block text-[15px] font-semibold text-gray-900 leading-tight">{root.name}</span>
                                                    <span className="block text-[12px] text-gray-500 mt-0.5">
                                                        {subs ? `${leafCount(root)} kategori` : "Tek kategori"}{countOf(root) ? ` · ${countOf(root)} aktif talep` : ""}
                                                    </span>
                                                </span>
                                                {active ? <Check size={17} className="text-purple-700 shrink-0" strokeWidth={2.5} /> : <ChevronRight size={17} className="text-gray-300 group-hover:text-purple-500 shrink-0" />}
                                            </button>
                                        )
                                    })}
                                </div>
                            )}

                            {/* Alt kategoriler — tek çerçevede bölmeli sütunlar */}
                            {!isMobile && columns.length > 0 && (
                                <div className="mt-5">
                                    <nav aria-label="Seçim yolu" className="flex flex-wrap items-center gap-1 text-[12.5px] mb-2.5">
                                        <button type="button" onClick={() => setPath([])} className="inline-flex items-center gap-1 text-gray-500 hover:text-purple-700">
                                            <Home size={13} /> Tüm kategoriler
                                        </button>
                                        {path.map((n, i) => (
                                            <span key={n.id} className="inline-flex items-center gap-1">
                                                <ChevronRight size={13} className="text-gray-300" />
                                                <button type="button" onClick={() => setPath(p => p.slice(0, i + 1))}
                                                        className={i === path.length - 1 ? "font-semibold text-gray-900" : "text-gray-500 hover:text-purple-700"}>{n.name}</button>
                                            </span>
                                        ))}
                                    </nav>
                                    <div ref={columnsRef} className="border border-gray-200 rounded-lg overflow-hidden md:overflow-x-auto">
                                        <div className="flex flex-col md:flex-row md:min-w-full divide-y md:divide-y-0 md:divide-x divide-gray-200">
                                            {columns.map((node, level) => (
                                                <div key={node.id} className="md:w-[250px] md:shrink-0">
                                                    <p className="px-4 h-10 flex items-center text-[11px] font-semibold tracking-[0.08em] uppercase text-gray-500 bg-gray-50 border-b border-gray-200">{node.name}</p>
                                                    <ul className="md:max-h-[340px] md:overflow-y-auto py-1">
                                                        {node.children.map(ch => {
                                                            const on = path[level + 1]?.id === ch.id
                                                            return (
                                                                <li key={ch.id}>
                                                                    <button type="button" onClick={() => choose(level + 1, ch)} aria-pressed={on}
                                                                            className={`w-full min-h-[42px] flex items-center gap-2.5 pl-3.5 pr-3 text-left text-[13px] border-l-[3px] transition-colors ${
                                                                                on ? "border-l-purple-700 bg-purple-50 text-purple-900 font-semibold" : "border-l-transparent text-gray-700 hover:bg-gray-50"}`}>
                                                                        <CategoryIcon slug={ch.slug} icon={ch.icon} size={15} className={on ? "text-purple-700" : "text-gray-400"} />
                                                                        <span className="flex-1 min-w-0 truncate">{ch.name}</span>
                                                                        {avail && avail[ch.id]?.can_add === false && <span className="text-[10.5px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded font-normal">hak dolu</span>}
                                                                        {countOf(ch) && <span className="text-[11px] text-gray-400 tabular-nums font-normal">{countOf(ch)}</span>}
                                                                        {ch.children?.length > 0
                                                                            ? <ChevronRight size={14} className={on ? "text-purple-700" : "text-gray-300"} />
                                                                            : on && <Check size={14} className="text-purple-700" strokeWidth={2.5} />}
                                                                    </button>
                                                                </li>
                                                            )
                                                        })}
                                                    </ul>
                                                </div>
                                            ))}
                                            {steps.panels.map(pn => (
                                                <StepColumn key={pn.id} title={pn.title} options={pn.options} value={pn.value} onPick={v => steps.pick(pn, v)} />
                                            ))}
                                            <div className="hidden md:block flex-1 min-w-[40px] bg-gray-50/50" aria-hidden="true" />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                            {/* Telefon: yan yana sütun yerine tek liste — seçince sıradaki liste açılır,
                                üstte Geri ve seçim yolu (2026-10-15, Gökay: "mobil uyumu da güzel olur"). */}
                            {isMobile && path.length > 0 && (() => {
                                const stepPanel = isLeaf ? steps.panels[steps.panels.length - 1] : null
                                const catNode = !stepPanel ? (isLeaf ? path[path.length - 2] : selected) : null
                                const title = stepPanel ? stepPanel.title : catNode?.name
                                return (
                                    <div className="mt-5 border border-gray-200 rounded-lg overflow-hidden">
                                        <div className="flex items-center gap-2 px-2 h-12 bg-gray-50 border-b border-gray-200">
                                            <button type="button" onClick={mobileBack} aria-label="Geri"
                                                    className="w-9 h-9 flex items-center justify-center rounded-md text-gray-600 hover:bg-white"><ArrowLeft size={17} /></button>
                                            <span className="flex-1 min-w-0">
                                                <span className="block text-[13.5px] font-semibold text-gray-900 truncate">{title}</span>
                                                <span className="block text-[11px] text-gray-500 truncate">{[...path.map(n => n.name), ...steps.labels].join(" › ")}</span>
                                            </span>
                                        </div>
                                        {stepPanel ? (
                                            <StepColumn mobile options={stepPanel.options} value={stepPanel.value} onPick={v => steps.pick(stepPanel, v)} />
                                        ) : catNode?.children?.length ? (
                                            <ul className="py-1">
                                                {catNode.children.map(ch => {
                                                    const on = selected?.id === ch.id
                                                    const full = avail && avail[ch.id]?.can_add === false
                                                    return (
                                                        <li key={ch.id}>
                                                            <button type="button" onClick={() => choose(path.indexOf(catNode) + 1, ch)} aria-pressed={on}
                                                                    className={`w-full min-h-[48px] flex items-center gap-2.5 pl-3.5 pr-3 text-left text-[14px] border-l-[3px] ${on ? "border-l-purple-700 bg-purple-50 text-purple-900 font-semibold" : "border-l-transparent text-gray-700"}`}>
                                                                <CategoryIcon slug={ch.slug} icon={ch.icon} size={16} className={on ? "text-purple-700" : "text-gray-400"} />
                                                                <span className="flex-1 min-w-0 truncate">{ch.name}</span>
                                                                {full && <span className="text-[10.5px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded">hak dolu</span>}
                                                                {countOf(ch) && <span className="text-[11px] text-gray-400 tabular-nums">{countOf(ch)}</span>}
                                                                {on ? <Check size={15} className="text-purple-700" /> : <ChevronRight size={15} className="text-gray-300" />}
                                                            </button>
                                                        </li>
                                                    )
                                                })}
                                            </ul>
                                        ) : null}
                                        {isLeaf && !stepPanel && steps.hasSteps === false && (
                                            <p className="px-4 py-3 text-[12.5px] text-gray-600">Kategori seçildi. Aşağıdan devam edin.</p>
                                        )}
                                    </div>
                                )
                            })()}
                        {/* 3) Devam çubuğu — telefonda ekrana sabit */}
                        <div className={`${isLeaf ? "fixed lg:static inset-x-0 bottom-0 z-40 lg:z-auto shadow-[0_-4px_16px_rgba(0,0,0,0.06)] lg:shadow-none" : ""} bg-white lg:bg-gray-50/70 border-t border-gray-200 lg:rounded-b-xl px-4 sm:px-6 py-3.5 flex items-center gap-3`}
                             style={isLeaf ? { paddingBottom: "max(0.875rem, env(safe-area-inset-bottom))" } : undefined}>
                            <div className="flex-1 min-w-0">
                                <p className={`text-[11px] ${leafFull ? "text-amber-700 font-medium" : "text-gray-500"}`}>
                                    {!isLeaf ? "Henüz kategori seçilmedi"
                                        : leafFull ? (leafAvail.root_limit != null ? `${leafAvail.root_name} ilan hakkınız dolu` : "Bu kategoride ilan hakkınız dolu")
                                        : seller && avail && !steps.complete ? "Seçimleri tamamlayın"
                                        : "Seçiminiz"}
                                </p>
                                <p className={`text-[13px] truncate ${isLeaf ? "font-semibold text-gray-900" : "text-gray-400"}`}>
                                    {path.length ? [...path.map(n => n.name), ...steps.labels].join(" › ") : "Arayın ya da listeden seçin"}
                                </p>
                            </div>
                            <button type="button" disabled={!canContinue} onClick={() => goToLeaf(selected)}
                                    className="shrink-0 inline-flex items-center gap-1.5 h-11 px-4 sm:px-5 rounded-lg bg-purple-700 hover:bg-purple-800 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white text-[13.5px] font-semibold transition-colors">
                                <span className="hidden sm:inline">{copy.next}</span><span className="sm:hidden">Devam et</span> <ArrowRight size={15} />
                            </button>
                        </div>
                    </section>

                    {/* Yan panel */}
                    <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200/70 p-5">
                            <h2 className="text-[13px] font-semibold text-gray-900 mb-3">{mode === "demand" ? "Neden Teklif Meydanı?" : "Satıcılar için"}</h2>
                            <ul className="space-y-3.5">
                                {TRUST[mode].map(t => (
                                    <li key={t.title} className="flex gap-3">
                                        <span className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0"><t.icon size={15} /></span>
                                        <span>
                                            <span className="block text-[13px] font-semibold text-gray-900">{t.title}</span>
                                            <span className="block text-[12px] text-gray-500 leading-relaxed mt-0.5">{t.text}</span>
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200/70 p-5">
                            <h2 className="text-[13px] font-semibold text-gray-900 mb-3 flex items-center gap-2"><Lightbulb size={15} className="text-amber-500" /> Püf noktaları</h2>
                            <ul className="space-y-2.5">
                                {copy.tips.slice(0, 3).map((t, i) => (
                                    <li key={i} className="flex gap-2.5 text-[12.5px] text-gray-600 leading-relaxed">
                                        <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-semibold flex items-center justify-center shrink-0 mt-px">{i + 1}</span>{t}
                                    </li>
                                ))}
                            </ul>
                            <button type="button" onClick={() => setTipsOpen(true)} className="mt-3 text-[12.5px] font-semibold text-purple-700 hover:underline">Tümünü gör</button>
                        </div>
                        <p className="text-[12px] text-gray-500 px-1">
                            {mode === "demand"
                                ? <>Satıcı mısınız? <Link to="/ilan-ver" className="font-semibold text-purple-700 hover:underline">İlan verin</Link></>
                                : isAgent ? null : <>Bir şey mi arıyorsunuz? <Link to="/talep-olustur" className="font-semibold text-purple-700 hover:underline">Ücretsiz talep oluşturun</Link></>}
                        </p>
                    </aside>
                </div>
            </main>
            <Footer />
            {tipsOpen && <TipsModal tips={copy.tips} onClose={() => setTipsOpen(false)} />}
        </div>
    )
}
