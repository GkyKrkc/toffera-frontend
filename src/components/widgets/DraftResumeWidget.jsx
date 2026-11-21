// W67 Yarım kalan talep (2026-11-16, Gökay: "kaldığım yerden devam et seçeneğini daha
// kullanışlı hale getirsek, sağ üst panelde demo ilan şeklinde göstersek … güzel bir
// widget yap"). Tarayıcıda saklanan taslağı (lib/demandDraft.js) bir talep kartı gibi
// önizler: kategori ikonu, başlık, doldurulmuş özelliklerden birkaçı (etiket), bütçe
// (yalnızca sahibine — taslak bu tarayıcıda), doluluk çubuğu, kalınan adım, kayıt zamanı;
// "Kaldığım yerden devam et" / "Yeni başla".
// props: { draft, schema, category, onContinue, onDiscard, compact }
//   draft  : { title, desc, maxBudget, features, savedAt, extra: { step } }
//   schema : kategorinin form_schema'sı (etiket ve seçenek adları için)
//   compact: dar ekranda formun üstü için kısa hali
//
// 2026-11-16, Gökay: "yanıp sönsün dikkat çeksin, ilk açılışta sayfanın diğer yerleri
// flu gözüküp çerçeve şeklinde burası dikkat çektirilsin; Yeni başla → Yeni Olarak".
//   - Kart karar verilene kadar sarı hale ile yanıp söner (hareket azaltmada yok).
//   - İlk açılışta (aynı taslak için bir kez, sessionStorage) odak: sayfa bulanık +
//     karartılmış, kartın aynısı tam yerinde sarı çerçeveyle üstte çizilir (sağ sütun
//     sticky olduğu için z-index ile öne alınamıyor → portal kopyası). Boş yere tıklama,
//     Esc ya da bir düğme odağı kapatır. Sayfada iki örnek varsa (dar/geniş ekran)
//     yalnızca GÖRÜNEN örnek odak açar.
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { History, RotateCcw, Trash2, Wallet, Clock, X } from "lucide-react"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"
import { draftAgeText } from "@/lib/demandDraft"

const filled = v => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0) && !(typeof v === "object" && !Array.isArray(v) && !Object.values(v).some(x => x !== "" && x != null))
function optionLabel(field, v) {
    const o = (field.options || []).find(x => String(x && typeof x === "object" ? (x.value ?? x.label) : x) === String(v))
    return o && typeof o === "object" ? (o.label ?? o.value) : (o ?? v)
}
/** Alan değerini kısa, okunur metne çevirir (seçenek adı, kademeli alan, liste, evet). */
function valueText(field, v) {
    if (field.type === "select" || field.type === "radio") return String(optionLabel(field, v))
    if (Array.isArray(v)) return v.map(x => optionLabel(field, x)).join(", ")
    if (typeof v === "object") return (field.levels || []).map(l => v[l.key]).filter(Boolean).join(" ") || Object.values(v).filter(Boolean).join(" ")
    if (typeof v === "boolean") return v ? field.label : null
    if (field.type === "number") return `${field.label}: ${Number(v).toLocaleString("tr-TR")}`
    return String(v)
}

const DEMO = {
    draft: {
        title: "2. el Toyota Corolla, 2019 ve üzeri", maxBudget: 1250000, savedAt: Date.now() - 1000 * 60 * 60 * 3,
        features: { arac_kateg: "2_el_arac", marka_model_donanim: { marka: "Toyota", model: "Corolla" }, yakit: "Hibrit", vites: "Otomatik" },
        extra: { step: 2 },
    },
    schema: [
        { key: "arac_kateg", type: "select", label: "Araç Kategori", options: [{ label: "2. El Araç", value: "2_el_arac" }] },
        { key: "marka_model_donanim", type: "cascade", label: "Marka / Model", levels: [{ key: "marka" }, { key: "model" }] },
        { key: "yakit", type: "select", label: "Yakıt", options: ["Hibrit"] },
        { key: "vites", type: "select", label: "Vites", options: ["Otomatik"] },
        { key: "kasa_tipi", type: "select", label: "Kasa" }, { key: "renk", type: "select", label: "Renk" },
        { key: "km", type: "number", label: "En fazla km" }, { key: "yil", type: "number", label: "Yıl" },
    ],
    category: { name: "Otomobil", slug: "vasita-otomobil" },
}

const SEEN_KEY = "tm_draft_spotlight_seen"
export default function DraftResumeWidget({ draft, schema, category, onContinue, onDiscard, compact = false, demo = false }) {
    if (demo || !draft) ({ draft, schema, category } = DEMO)
    const ref = useRef(null)
    const [spot, setSpot] = useState(false)
    const [rect, setRect] = useState(null)
    // İlk açılış odağı — yalnızca görünen örnek, aynı taslak için bir kez.
    useEffect(() => {
        if (demo) return
        const el = ref.current
        if (!el || el.offsetParent === null) return
        let seen = null
        try { seen = sessionStorage.getItem(SEEN_KEY) } catch { /* yok say */ }
        if (seen === String(draft.savedAt)) return
        try { sessionStorage.setItem(SEEN_KEY, String(draft.savedAt)) } catch { /* yok say */ }
        el.scrollIntoView({ block: "center", behavior: "smooth" })
        const t = setTimeout(() => setSpot(true), 450)
        return () => clearTimeout(t)
    }, [demo, draft.savedAt])
    useEffect(() => {
        if (!spot) return
        const measure = () => { const r = ref.current?.getBoundingClientRect(); if (r) setRect({ top: r.top, left: r.left, width: r.width }) }
        const onKey = e => { if (e.key === "Escape") setSpot(false) }
        measure()
        window.addEventListener("resize", measure)
        window.addEventListener("scroll", measure, true)
        document.addEventListener("keydown", onKey)
        return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); document.removeEventListener("keydown", onKey) }
    }, [spot])
    const act = fn => () => { setSpot(false); fn?.() }
    const fields = (schema || []).filter(f => f.key && !String(f.type || "").startsWith("system_"))
    const feats = draft.features || {}
    const chips = fields.filter(f => filled(feats[f.key])).map(f => valueText(f, feats[f.key])).filter(Boolean).slice(0, compact ? 3 : 5)
    const filledCount = fields.filter(f => filled(feats[f.key])).length
    const pct = fields.length ? Math.round((filledCount / fields.length) * 100) : 0
    const title = draft.title?.trim() || `${category?.name || "Yeni"} talebi`
    const step = draft.extra?.step

    const actions = (
        <div className="grid grid-cols-[1fr_auto] gap-1.5">
            <button type="button" onClick={act(onContinue)}
                    className="h-10 min-w-0 px-2 rounded-lg bg-brand hover:bg-brand-hover text-ink flex items-center justify-center gap-1 text-label font-bold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-header/40">
                <RotateCcw size={12} className="shrink-0" aria-hidden="true" /> <span className="truncate">Kaldığım yerden devam et</span>
            </button>
            <button type="button" onClick={act(onDiscard)} title="Taslağı sil, yeni olarak başla"
                    className="h-10 px-2.5 rounded-lg border border-gray-200 hover:border-ink text-gray-700 hover:text-ink flex items-center justify-center gap-1 text-label font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-header/40">
                <Trash2 size={12} className="shrink-0" aria-hidden="true" /> Yeni Olarak
            </button>
        </div>
    )

    const card = (inSpot = false) => (
        <section role="status" aria-label="Yarım kalan talebiniz"
                 className={`bg-white rounded-lg overflow-hidden ${inSpot ? "ring-4 ring-brand shadow-2xl" : "shadow-sm w67-pulse"}`}>
            <header className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2">
                <h2 className="flex items-center gap-2 text-emph font-semibold text-gray-900">
                    <span className="w-7 h-7 rounded-md bg-brand text-ink flex items-center justify-center shrink-0"><History size={14} strokeWidth={2.25} aria-hidden="true" /></span>
                    Yarım kalan talebiniz
                </h2>
                <span className="flex items-center gap-1 text-label text-gray-500 shrink-0"><Clock size={11} aria-hidden="true" />{draftAgeText(draft.savedAt)}</span>
            </header>

            <div className="px-3.5 pb-3.5">
                {/* Önizleme kartı — talep listesindeki satırın "taslak" hali */}
                <div className="relative rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3">
                    <span className="absolute -top-2 right-2.5 rounded bg-ink text-brand text-[10px] font-extrabold px-1.5 py-px">TASLAK</span>
                    <div className="flex items-start gap-2.5">
                        <span className="w-9 h-9 rounded-md bg-header text-brand flex items-center justify-center shrink-0">
                            <CategoryIcon slug={category?.slug} icon={category?.icon} size={15} />
                        </span>
                        <span className="min-w-0 flex-1">
                            <b className="block text-body font-semibold text-gray-900 leading-snug line-clamp-2">{title}</b>
                            <span className="block text-label text-gray-500">{category?.name}</span>
                        </span>
                    </div>
                    {chips.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-1" aria-label="Doldurduğunuz bilgiler">
                            {chips.map((t, i) => <li key={i} className="rounded-full bg-white border border-gray-200 px-2 py-0.5 text-label font-medium text-gray-700 max-w-full truncate">{t}</li>)}
                        </ul>
                    )}
                    {!compact && draft.maxBudget > 0 && (
                        <p className="mt-2 flex items-center gap-1.5 text-label text-gray-600 tabular-nums" title="Bütçeniz satıcılara gösterilmez">
                            <Wallet size={12} className="text-gray-400" aria-hidden="true" /> En fazla {Number(draft.maxBudget).toLocaleString("tr-TR")} ₺
                        </p>
                    )}
                    <div className="mt-2.5 flex items-center gap-2">
                        <span className="flex-1 h-1.5 rounded-full bg-gray-200 overflow-hidden"><span className="block h-full rounded-full bg-brand-hover" style={{ width: `${pct}%` }} /></span>
                        <span className="text-label font-semibold text-gray-700 tabular-nums">%{pct} dolu</span>
                    </div>
                    {step > 1 && <p className="mt-1 text-label text-gray-500">{step}. adımda kaldınız</p>}
                </div>

                <div className="mt-3">{actions}</div>
                {!compact && <p className="mt-2 text-label text-gray-500">Taslak yalnızca bu tarayıcıda, 7 gün saklanır. Yüklenen dosyalar saklanmaz.</p>}
            </div>
        </section>
    )

    return (
        <>
            <style>{`
                @keyframes w67Pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(250,204,21,.0), 0 1px 2px rgba(0,0,0,.06) } 50% { box-shadow: 0 0 0 6px rgba(250,204,21,.55), 0 1px 2px rgba(0,0,0,.06) } }
                .w67-pulse { animation: w67Pulse 1.6s ease-in-out infinite }
                @keyframes w67Fade { from { opacity: 0 } to { opacity: 1 } }
                @media (prefers-reduced-motion: reduce) { .w67-pulse { animation: none; box-shadow: 0 0 0 2px var(--color-brand) } }
            `}</style>
            <div ref={ref} style={spot ? { visibility: "hidden" } : undefined}>{card(false)}</div>
            {spot && rect && createPortal(
                <div className="fixed inset-0 z-[90]" style={{ animation: "w67Fade .25s ease-out both" }}>
                    <div className="absolute inset-0 bg-ink/45 backdrop-blur-[3px]" onClick={() => setSpot(false)} aria-hidden="true" />
                    <div className="absolute" style={{ top: rect.top, left: rect.left, width: rect.width }}>
                        <span className="absolute -top-8 left-0 flex items-center gap-1.5 rounded-full bg-brand text-ink text-label font-bold px-2.5 py-1 shadow">
                            Yarım kalan bir talebiniz var
                        </span>
                        <button type="button" onClick={() => setSpot(false)} aria-label="Kapat"
                                className="absolute -top-8 right-0 w-7 h-7 rounded-full bg-white text-ink shadow flex items-center justify-center hover:bg-brand"><X size={14} /></button>
                        {card(true)}
                    </div>
                </div>,
                document.body
            )}
        </>
    )
}
