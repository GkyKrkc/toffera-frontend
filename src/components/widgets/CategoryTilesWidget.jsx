// W66 Kutu kutu kategori seçimi (2026-11-13, Gökay: "widget sayfasına kutu kutu
// kategorileri gösteren bir menü bar yap" — ekran görüntüsündeki "Adım Adım Kategori
// Seç" düzeninden esinlenildi, sitenin sarı/arduvaz diliyle; ikonlarda gölge YOK).
//   - Kutular: üstte ince sarı şerit, arduvaz daire içinde sarı ikon, ad.
//   - Kutuya tıklayınca alt kategoriler yine kutu olarak gelir (üstte konum yolu);
//     en alt kategori formu açar. Vasıta'da Sıfır / 2. El / Kiralık ara adımı
//     (formun ilk sorusu ortaksa — W65 ile aynı kural, ?arac_kateg= ön seçimi).
//   - "veya" + kelime ile arama: tüm ağaçta ad eşleşmesi, sonuç yoluyla listelenir.
// props: { mode = "buy" | "sell", title }
//   buy  → /demands/create/<slug>   sell → /portfolio/<slug>/add
import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ChevronRight, ChevronLeft, Search, Sparkles, Car, Key, Palmtree, Tag, ArrowRight, X } from "lucide-react"
import { getCategories } from "@/lib/apiCache"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"

const activeOnly = n => (n || []).filter(x => x.is_active !== false)
const isLeaf = n => activeOnly(n.children).length === 0
const norm = s => String(s || "").toLocaleLowerCase("tr-TR")
const optPairs = f => (f.options || []).map(o => o && typeof o === "object"
    ? { value: String(o.value ?? o.label), label: String(o.label ?? o.value) } : { value: String(o), label: String(o) })
function splitFieldOf(node) {
    const kids = activeOnly(node.children)
    if (kids.length < 2 || !kids.every(isLeaf)) return null
    const firstSel = k => {
        const f = (k.form_schema || []).find(x => x.key && !String(x.type || "").startsWith("system_"))
        return f && (f.type === "select" || f.type === "radio") && (f.options || []).length >= 2 ? f : null
    }
    const f0 = firstSel(kids[0])
    if (!f0 || !kids.every(k => firstSel(k)?.key === f0.key)) return null
    return { key: f0.key, label: f0.label, options: optPairs(f0) }
}
const OPT_ICONS = [[/sıfır|yeni/, Sparkles], [/2\.?\s*el|hazır/, Car], [/kiral/, Key], [/devre/, Palmtree]]
const optIcon = l => OPT_ICONS.find(([re]) => re.test(norm(l)))?.[1] || Tag

function Tile({ icon, label, sub, onClick }) {
    return (
        <button type="button" onClick={onClick}
                className="group relative flex flex-col items-center justify-center gap-2 min-h-[104px] px-2.5 pt-5 pb-3 rounded-lg bg-white border border-gray-200 text-center overflow-hidden transition-all hover:-translate-y-0.5 hover:border-ink hover:shadow-md motion-reduce:hover:translate-y-0 outline-none focus-visible:ring-2 focus-visible:ring-header/40">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand group-hover:bg-brand-hover transition-colors" />
            <span className="w-10 h-10 rounded-full bg-header text-brand flex items-center justify-center group-hover:bg-brand group-hover:text-ink transition-colors">
                {icon}
            </span>
            <span className="text-meta font-semibold text-gray-900 leading-snug [text-wrap:balance]">{label}</span>
            {sub && <span className="-mt-1.5 text-label text-gray-500">{sub}</span>}
        </button>
    )
}

export default function CategoryTilesWidget({ mode = "buy", title }) {
    const navigate = useNavigate()
    const [tree, setTree] = useState(null)
    const [stack, setStack] = useState([]) // { kind: "node", node } | { kind: "split", node, split, option }
    const [q, setQ] = useState("")
    useEffect(() => { getCategories().then(t => setTree(activeOnly(t))).catch(() => setTree([])) }, [])

    const target = (node, extra = "") => mode === "buy" ? `/demands/create/${node.slug}${extra}` : isLeaf(node) ? `/portfolio/${node.slug}/add${extra}` : "/ilan-ver"
    const open = node => isLeaf(node) ? navigate(target(node)) : setStack(s => [...s, { kind: "node", node }])
    const top = stack[stack.length - 1]

    // Arama dizini: her düğüm → yol (Vasıta › Otomobil)
    const index = useMemo(() => {
        const out = []
        const walk = (nodes, path) => (nodes || []).forEach(n => {
            if (n.is_active === false) return
            const p = [...path, n.name]
            out.push({ node: n, path: p })
            walk(n.children, p)
        })
        walk(tree, [])
        return out
    }, [tree])
    const results = q.trim().length >= 2 ? index.filter(x => norm(x.node.name).includes(norm(q.trim()))).slice(0, 8) : []

    let tiles = null
    if (tree) {
        if (!top) tiles = tree.map(n => ({ key: n.id, label: n.name, icon: <CategoryIcon slug={n.slug} icon={n.icon} size={18} />, onClick: () => open(n) }))
        else if (top.kind === "split") tiles = activeOnly(top.node.children).map(c => ({
            key: c.id, label: c.name, icon: <CategoryIcon slug={c.slug} icon={c.icon} size={18} />,
            onClick: () => navigate(target(c, `?${encodeURIComponent(top.split.key)}=${encodeURIComponent(top.option.value)}`)),
        }))
        else {
            const split = splitFieldOf(top.node)
            tiles = split
                ? split.options.map(o => { const I = optIcon(o.label); return { key: o.value, label: o.label, sub: top.node.name, icon: <I size={18} aria-hidden="true" />, onClick: () => setStack(s => [...s, { kind: "split", node: top.node, split, option: o }]) } })
                : activeOnly(top.node.children).map(c => ({ key: c.id, label: c.name, icon: <CategoryIcon slug={c.slug} icon={c.icon} size={18} />, onClick: () => open(c) }))
        }
    }
    const crumbs = stack.map(s => s.kind === "split" ? s.option.label : s.node.name)

    return (
        <section className="bg-white rounded-lg shadow-sm p-4 sm:p-5" aria-label="Kategori seçimi">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="text-title font-semibold text-gray-900">{title || "Adım adım kategori seçin"}</h2>
                {stack.length > 0 && (
                    <nav aria-label="Konum" className="flex items-center gap-1 text-meta min-w-0">
                        <button type="button" onClick={() => setStack(s => s.slice(0, -1))} aria-label="Geri"
                                className="w-7 h-7 rounded-md border border-gray-200 flex items-center justify-center text-gray-600 hover:border-ink hover:text-ink mr-1"><ChevronLeft size={14} /></button>
                        <button type="button" onClick={() => setStack([])} className="text-gray-500 hover:text-ink">Tümü</button>
                        {crumbs.map((c, i) => (
                            <span key={i} className="flex items-center gap-1 min-w-0">
                                <ChevronRight size={12} className="text-gray-300 shrink-0" aria-hidden="true" />
                                {i === crumbs.length - 1 ? <b className="font-semibold text-gray-900 truncate">{c}</b>
                                    : <button type="button" onClick={() => setStack(s => s.slice(0, i + 1))} className="text-gray-500 hover:text-ink truncate">{c}</button>}
                            </span>
                        ))}
                    </nav>
                )}
            </div>

            {tiles === null ? (
                <div className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-2.5" aria-hidden="true">
                    {[0, 1, 2, 3].map(i => <div key={i} className="h-[104px] rounded-lg bg-gray-100 animate-pulse" />)}
                </div>
            ) : (
                <div key={crumbs.join("/")} className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-2.5">
                    {tiles.map(t => <Tile key={t.key} {...t} />)}
                </div>
            )}

            <div className="flex items-center gap-3 my-5" aria-hidden="true">
                <span className="flex-1 h-px bg-gray-200" /><span className="text-meta font-semibold text-gray-500">veya</span><span className="flex-1 h-px bg-gray-200" />
            </div>

            <h3 className="flex items-center gap-2 text-emph font-semibold text-gray-900"><Search size={16} className="text-gray-500" aria-hidden="true" /> Kelime ile arayarak seçin</h3>
            <div className="relative mt-2 max-w-lg">
                <label htmlFor="cat-tiles-q" className="sr-only">Kategori ara</label>
                <input id="cat-tiles-q" type="search" value={q} onChange={e => setQ(e.target.value)} autoComplete="off"
                       placeholder={mode === "buy" ? "Ne aradığınızı yazın" : "Ne sattığınızı yazın"}
                       className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-gray-200 bg-white text-body outline-none focus:border-header focus:ring-4 focus:ring-header/10 [&::-webkit-search-cancel-button]:hidden" />
                {q && <button type="button" onClick={() => setQ("")} aria-label="Temizle" className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-gray-400 hover:text-ink flex items-center justify-center"><X size={15} /></button>}
                {results.length > 0 && (
                    <ul className="mt-1.5 rounded-lg border border-gray-200 bg-white divide-y divide-gray-100 overflow-hidden">
                        {results.map(r => (
                            <li key={r.node.id}>
                                <button type="button" onClick={() => { setQ(""); open(r.node) }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-brand-soft transition-colors">
                                    <CategoryIcon slug={r.node.slug} icon={r.node.icon} size={14} className="text-gray-500 shrink-0" />
                                    <span className="flex-1 min-w-0 truncate text-meta text-gray-500">
                                        {r.path.slice(0, -1).join(" › ")}{r.path.length > 1 && " › "}<b className="font-semibold text-gray-900">{r.path[r.path.length - 1]}</b>
                                    </span>
                                    <ArrowRight size={13} className="text-gray-400 shrink-0" aria-hidden="true" />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                {q.trim().length >= 2 && results.length === 0 && <p className="mt-1.5 text-meta text-gray-500">"{q}" ile eşleşen kategori yok.</p>}
            </div>
            <p className="mt-2 text-label text-gray-500">Ör: otomobil, kiralık daire, arsa</p>
        </section>
    )
}
