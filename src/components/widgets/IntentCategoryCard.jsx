// W65 Birleşik Al/Sat + kategori menüsü (2026-11-13, Gökay: "almak istiyorum ve satmak
// istiyorum menüsünü hemen altındaki talep menüsü ile birleştirsek … birleştirilmiş bir
// widget yap"). W01 (IntentCard) + W02 (CategoryAccordionSidebar) tek kartta:
//   - Üst bant W01 ile aynı: arduvaz, kayan sarı sekme (uzmanda sekme yok → Satmak).
//   - Gövde W02'nin ağacı: "Tüm Talepler" + kök/alt kategoriler, talep sayısı rozetleri.
//   - Her satırda İKİ eylem: satıra tıklamak talepleri SÜZER (onSelect), sağdaki sarı
//     "+" o kategoride talep oluşturur (Almak) / ilan verir (Satmak).
//   - Altta ana düğme (Ücretsiz talep oluştur / ilan ver) + güven satırı.
// props: { selected, onSelect } — verilmezse kendi içinde seçim tutar (kütüphane).
//
// 2026-11-13 (Gökay onayı): iki sekme FARKLI şey gösterir —
//   Satmak → "Tüm Alış Talepleri": demand_count, satır ortadaki talep listesini süzer.
//   Almak  → (DÜZELTME aynı gün, Gökay: "Almak tarafındaki kategorilere tıkladığımda ne
//            almak istiyorsam onu belirleyeceğim alanlar çıkmalı, vitrine bağlıyor")
//            satır TALEP FORMUNA götürür: alt kategorisi olan satır açılır/kapanır, en
//            alt kategori /demands/create/<slug> açar. + ve sayılar bu sekmede yok;
//            üst satır "Tüm kategoriler · adım adım seç" → /talep-olustur.
//   Ara katman (2026-11-13, Gökay: "Vasıta'da önce Sıfır, 2. El, Kiralık çıkmalı, sonra
//            alt kategoriler"): bir kökün TÜM alt kategorileri yaprak ve formları AYNI
//            seçim sorusuyla başlıyorsa (Vasıta → arac_kateg) Almak sekmesinde önce o
//            sorunun seçenekleri gelir; yaprak linki ?arac_kateg=<değer> taşır, talep
//            formu soruyu gizleyip üstte özetler (useSelectionPrefill).
//            Kural HER kademede çalışır (ör. Emlak → Satılık → Konut: Daire/Müstakil/Villa/
//            Rezidans ortak form 23 — formun ilk seçim sorusu "Sıfır / 2. El" olursa
//            Konut'un altında önce o seçenekler gelir).
import { useEffect, useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ShoppingBag, Tag, Plus, ChevronDown, LayoutList, ShieldCheck, ArrowRight, ListChecks, Star, Compass, Zap, Clock, CalendarDays, Building2, Sparkles, Car, Key, Palmtree } from "lucide-react"
import { getCategories } from "@/lib/apiCache"
import { useAuth } from "@/store/AuthContext"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"

const TAB_KEY = "tm_intent_tab"
const COPY = {
    buy: { title: "Ne almak istiyorsunuz?", sub: "Ne aradığını yaz, teklifler ayağına gelsin.", plus: "talep oluştur", cta: "Ücretsiz talep oluştur", ctaTo: "/talep-olustur",
           all: "Tüm kategoriler · adım adım seç", hint: "", countKey: null }, // 2026-11-17: ipucu satırı kaldırıldı (Gökay)
    sell: { title: "Ne satmak istiyorsunuz?", sub: "Alıcı taleplerine bakın ya da ilanınızı ücretsiz verin.", plus: "ilan ver", cta: "Ücretsiz ilan ver", ctaTo: "/ilan-ver",
            all: "Tüm Alış Talepleri", hint: "Tıklayın: talepleri süzer", countKey: "demand_count" },
}
// 2026-11-13, Gökay: "iç içe açıldıkça sağa kayma oranını azaltalım" — her kademe
// sabit INDENT kadar içeri girer (iç içe <ul>'ler zaten birikir; satır dolgusu sabit).
const INDENT = 16 // (artık kullanılmıyor — çizgiler LINE_X ile ikon ortasına hizalı)
// 2026-11-13, Gökay: "yukarıdan aşağı inen çizgileri tam ikonun ortasına hizala".
// Alt listenin sol çizgisi (1px border-left) bir üstteki satırın ikon merkezinden geçer:
//   kök satır: 6px dolgu + 6px (pl-1.5) + 28px ikon kutusu/2 = 26 → çizgi 25.5
//   alt satır: 2px dolgu + 6px (pl-1.5) + 13px ikon/2      = 14.5 → çizgi 14
//   ara katman (Sıfır/2. El): 8px (pl-2) + 24px kutu/2       = 20 → çizgi 19.5
const LINE_X = { root: 25.5, child: 14, option: 19.5 }
// 2026-11-17, Gökay (ekran görüntüsündeki menü): Almak modunda "Tüm kategoriler · adım adım seç"
// satırının yerine hızlı erişim menüsü — renkli ikon + ad.
const QUICK_LINKS = [
    { to: "/vitrin", label: "Vitrin ilanları", Icon: Star, color: "text-amber-500" },
    { to: "/harita", label: "Keşfet", Icon: Compass, color: "text-fuchsia-600" },
    { to: "/market?acil=1&sort=ending", label: "Acil talepler", Icon: Zap, color: "text-red-600" },
    { to: "/market?son=48s", label: "Son 48 saat", Icon: Clock, color: "text-sky-600" },
    { to: "/market?son=7g", label: "Son 1 hafta", Icon: CalendarDays, color: "text-indigo-600" },
    { to: "/galeri-emlakci-bul", label: "Firmalar", Icon: Building2, color: "text-violet-600" },
]

const activeOnly = n => (n || []).filter(x => x.is_active !== false)
const isLeaf = n => activeOnly(n.children).length === 0
const countOf = (n, mode) => COPY[mode].countKey ? (n[COPY[mode].countKey] ?? 0) : 0
const createUrl = (mode, n) => mode === "buy" ? `/demands/create/${n.slug}` : isLeaf(n) ? `/portfolio/${n.slug}/add` : "/ilan-ver"

// Kökün alt kategorilerinin ortak ilk seçim sorusu (yoksa null).
const optPairs = f => (f.options || []).map(o => o && typeof o === "object" ? { value: String(o.value ?? o.label), label: String(o.label ?? o.value) } : { value: String(o), label: String(o) })
function splitFieldOf(root) {
    const kids = activeOnly(root.children)
    if (kids.length < 2 || !kids.every(isLeaf)) return null
    // Yalnızca formun EN İLK sorusu (sistem alanları hariç) bir seçim sorusuysa — ör. Vasıta
    // "Araç Kategori". Konut formlarında ilk soru "Konum" olduğu için Oda Sayısı katman olmaz.
    const firstSel = k => {
        const f = (k.form_schema || []).find(x => x.key && !String(x.type || "").startsWith("system_"))
        return f && (f.type === "select" || f.type === "radio") && (f.options || []).length >= 2 ? f : null
    }
    const f0 = firstSel(kids[0])
    if (!f0 || !kids.every(k => firstSel(k)?.key === f0.key)) return null
    return { key: f0.key, options: optPairs(f0) }
}
const OPT_ICONS = [[/sıfır/, Sparkles], [/2\.?\s*el/, Car], [/kiral/, Key], [/devre/, Palmtree]]
const optIcon = l => OPT_ICONS.find(([re]) => re.test(l.toLocaleLowerCase("tr-TR")))?.[1] || Tag

/** Almak sekmesi ara katmanı: Sıfır / 2. El / Kiralık → yaprak kategoriler (?key=value ile). */
function SplitNodes({ root, split, expanded, toggle, navigate, level = 0 }) {
    const kids = activeOnly(root.children)
    return (
        <ul className="border-l border-gray-100" style={{ marginLeft: level === 0 ? LINE_X.root : LINE_X.child }}>
            {split.options.map(o => {
                const k = `${root.slug}:${o.value}`, open = !!expanded[k], Icon = optIcon(o.label)
                return (
                    <li key={o.value}>
                        <button type="button" onClick={() => toggle(k)} aria-expanded={open}
                                className="group/o w-full min-h-[38px] flex items-center gap-2 pl-2 pr-2 text-left hover:bg-gray-50 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-header/40">
                            <span className="w-6 h-6 rounded-md bg-brand-soft text-ink flex items-center justify-center shrink-0 group-hover/o:bg-brand transition-colors"><Icon size={13} aria-hidden="true" /></span>
                            <span className="flex-1 text-body font-semibold text-gray-800">{o.label}</span>
                            <ChevronDown size={14} className={`text-gray-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                        </button>
                        {open && (
                            <ul className="border-l border-gray-100" style={{ marginLeft: LINE_X.option }}>
                                {kids.map(c => (
                                    <li key={c.id}>
                                        <button type="button" onClick={() => navigate(`/demands/create/${c.slug}?${encodeURIComponent(split.key)}=${encodeURIComponent(o.value)}`)}
                                                title={`${o.label} · ${c.name} için talep oluştur`}
                                                className="group/l w-full min-h-[34px] flex items-center gap-2 pl-2 pr-2 text-left hover:bg-brand-soft transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-header/40">
                                            <CategoryIcon slug={c.slug} icon={c.icon} size={13} className="shrink-0 text-gray-400 group-hover/l:text-ink" />
                                            <span className="flex-1 truncate text-body font-medium text-gray-700 group-hover/l:text-ink">{c.name}</span>
                                            <ArrowRight size={13} className="shrink-0 text-gray-300 group-hover/l:text-ink" aria-hidden="true" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </li>
                )
            })}
        </ul>
    )
}

function Node({ node, level, mode, selected, onSelect, expanded, toggle, onCreate, navigate }) {
    const split = mode === "buy" ? splitFieldOf(node) : null
    const kids = activeOnly(node.children)
    const open = !!expanded[node.slug]
    const active = mode === "sell" && selected === node.slug
    const count = countOf(node, mode)
    return (
        <li>
            <div className={`group/n flex items-center gap-1 pr-1.5 transition-colors ${active ? "bg-brand-soft" : "hover:bg-gray-50"}`}
                 style={{ paddingLeft: level === 0 ? 6 : 2 }}>
                <button type="button"
                        onClick={() => mode === "sell" ? onSelect(active ? "" : node.slug) : kids.length ? toggle(node.slug) : onCreate(node)}
                        aria-pressed={mode === "sell" ? active : undefined} aria-expanded={mode === "buy" && kids.length ? open : undefined}
                        title={mode === "sell" ? `${node.name} alış taleplerini göster` : kids.length ? `${node.name} seçeneklerini göster` : `${node.name} için talep oluştur`}
                        className={`flex-1 min-w-0 flex items-center gap-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-header/40 rounded ${level === 0 ? "min-h-[42px] pl-1.5" : "min-h-[34px] pl-1.5"}`}>
                    {level === 0 ? (
                        <span className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                            active ? "bg-ink text-brand" : mode === "buy" ? "bg-brand text-ink" : "bg-header text-white"}`}>
                            <CategoryIcon slug={node.slug} icon={node.icon} size={14} />
                        </span>
                    ) : (
                        <CategoryIcon slug={node.slug} icon={node.icon} size={13} className={`shrink-0 ${active ? "text-ink" : "text-gray-400"}`} />
                    )}
                    <span className={`truncate text-body ${level === 0 ? "font-semibold text-gray-900" : "font-medium text-gray-700"} ${active ? "!text-ink font-semibold" : ""}`}>{node.name}</span>
                    {count > 0 && <span className={`ml-auto shrink-0 rounded-full px-1.5 text-label font-semibold tabular-nums ${active ? "bg-ink text-brand" : "bg-gray-100 text-gray-600"}`}>{count}</span>}
                </button>
                {mode === "sell" && <Link to={createUrl(mode, node)} aria-label={`${node.name}: ${COPY[mode].plus}`} title={`${node.name} · ${COPY[mode].plus}`}
                      className="w-7 h-7 shrink-0 rounded-md flex items-center justify-center !text-ink bg-brand/0 opacity-40 group-hover/n:opacity-100 group-hover/n:bg-brand hover:!bg-brand-hover focus-visible:opacity-100 focus-visible:bg-brand transition-all">
                    <Plus size={14} strokeWidth={2.75} aria-hidden="true" />
                </Link>}
                {mode === "buy" && !kids.length && <ArrowRight size={13} className="shrink-0 mr-2 text-gray-300 group-hover/n:text-ink transition-colors" aria-hidden="true" />}
                {kids.length > 0 ? (
                    <button type="button" onClick={() => toggle(node.slug)} aria-expanded={open} aria-label={`${node.name} alt kategorileri ${open ? "gizle" : "göster"}`}
                            className="w-7 h-7 shrink-0 rounded-md flex items-center justify-center text-gray-400 hover:text-ink hover:bg-gray-100">
                        <ChevronDown size={14} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                    </button>
                ) : <span className="w-7 shrink-0" aria-hidden="true" />}
            </div>
            {split && open && <SplitNodes root={node} split={split} expanded={expanded} toggle={toggle} navigate={navigate} level={level} />}
            {!split && kids.length > 0 && open && (
                <ul className="border-l border-gray-100" style={{ marginLeft: level === 0 ? LINE_X.root : LINE_X.child }}>
                    {kids.map(c => <Node key={c.id} node={c} level={level + 1} mode={mode} selected={selected} onSelect={onSelect} expanded={expanded} toggle={toggle} onCreate={onCreate} navigate={navigate} />)}
                </ul>
            )}
        </li>
    )
}

// 2026-11-17, Gökay: "anasayfada sol menü sadece almak istiyorum olarak kalsın (talep ekleme
// mantığı), diğerini iptal edelim; tekli bir widget olarak da widget sayfasına ekleyelim" —
// `buyOnly` (W74): sekme yok, yalnızca Almak (kategori → talep formu). W65 iki sekmeli hali aynen durur.
export default function IntentCategoryCard({ selected: selectedProp, onSelect: onSelectProp, buyOnly = false }) {
    const { isAgent } = useAuth()
    const navigate = useNavigate()
    const [tab, setTab] = useState(() => { try { return localStorage.getItem(TAB_KEY) === "sell" ? "sell" : "buy" } catch { return "buy" } })
    const mode = buyOnly ? "buy" : isAgent ? "sell" : tab
    const c = COPY[mode]
    const [tree, setTree] = useState(null)
    const [expanded, setExpanded] = useState({})
    const [localSel, setLocalSel] = useState("")
    const selected = selectedProp ?? localSel
    // Satmak: ortadaki talep listesini süzer. Almak: Vitrin'i o kategoride açar.
    const filterDemands = onSelectProp || setLocalSel
    const onSelect = slug => mode === "sell" ? filterDemands(slug) : navigate("/talep-olustur")
    const onCreate = node => navigate(createUrl(mode, node))
    const allActive = mode === "sell" && !selected

    useEffect(() => {
        let alive = true
        getCategories().then(t => {
            if (!alive) return
            const roots = activeOnly(t)
            setTree(roots)
            setExpanded(Object.fromEntries(roots.map(r => [r.slug, true])))
        }).catch(() => alive && setTree([]))
        return () => { alive = false }
    }, [])
    const total = useMemo(() => (tree || []).reduce((a, r) => a + countOf(r, mode), 0), [tree, mode])
    const choose = next => { setTab(next); try { localStorage.setItem(TAB_KEY, next) } catch { /* yok say */ } }
    const toggle = slug => setExpanded(p => ({ ...p, [slug]: !p[slug] }))

    return (
        <section data-tour="intent-card" className="bg-white text-ink rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,.06),0_8px_24px_-12px_rgba(65,71,93,.35)] flex flex-col"
                 aria-label={buyOnly ? "Almak istiyorum" : isAgent ? "İlan ver ve talepleri keşfet" : "Almak ya da satmak istiyorum"}>
            {/* Üst bant — W01 ile aynı */}
            <div className="relative bg-header text-white px-3.5 pt-3.5 pb-[24px] overflow-hidden">
                <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 w-32 h-32 rounded-full bg-[radial-gradient(circle,rgba(250,204,21,.22),transparent_70%)]" />
                {buyOnly && (
                    <span className="relative inline-flex items-center gap-1.5 rounded-full bg-brand text-ink text-meta font-bold px-3 h-7">
                        <ShoppingBag size={14} aria-hidden="true" /> Almak istiyorum
                    </span>
                )}
                {!isAgent && !buyOnly && (
                    <div role="tablist" aria-label="Ne yapmak istiyorsunuz?" className="relative grid grid-cols-2 p-[3px] rounded-full bg-white/10">
                        <span aria-hidden="true" className={`absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-full bg-brand transition-transform duration-300 ease-[cubic-bezier(.4,.1,.2,1)] motion-reduce:transition-none ${mode === "sell" ? "translate-x-full" : ""}`} />
                        {[["buy", ShoppingBag, "Almak istiyorum"], ["sell", Tag, "Satmak istiyorum"]].map(([k, Icon, l]) => (
                            <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => choose(k)}
                                    className={`relative z-10 h-[34px] rounded-full flex items-center justify-center gap-1.5 text-body lg:text-meta font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${mode === k ? "!text-ink" : "text-white/80 hover:text-white"}`}>
                                <Icon size={15} aria-hidden="true" /> {l}
                            </button>
                        ))}
                    </div>
                )}
                <h2 className={`relative text-title font-bold leading-tight tracking-[-0.01em] ${isAgent && !buyOnly ? "" : buyOnly ? "mt-3" : "mt-4"}`}>{c.title}</h2>
                <p className="relative text-meta text-white/70 mt-1 leading-relaxed">{c.sub}</p>
            </div>

            {/* Gövde — W02 ağacı */}
            <div className="relative -mt-3 bg-white rounded-t-xl pt-1.5 flex flex-col flex-1">
                {mode === "buy" ? (
                    <nav aria-label="Hızlı erişim" className="px-1.5 pb-1.5 border-b border-gray-100">
                        <ul>
                            {QUICK_LINKS.map(({ to, label, Icon, color }) => (
                                <li key={to}>
                                    <Link to={to} className="group flex items-center gap-3 min-h-[38px] px-2.5 rounded-lg hover:bg-gray-50 transition-colors">
                                        <Icon size={17} className={`${color} shrink-0`} aria-hidden="true" />
                                        <span className="flex-1 text-body font-medium !text-gray-700 group-hover:!text-ink">{label}</span>
                                        <ArrowRight size={13} className="text-gray-300 group-hover:text-ink transition-colors" aria-hidden="true" />
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                ) : (
                <button type="button" onClick={() => onSelect("")} aria-pressed={mode === "sell" ? allActive : undefined}
                        className={`mx-1.5 min-h-[42px] flex items-center gap-2 px-2 rounded-lg text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-header/40 ${allActive ? "bg-brand-soft" : "hover:bg-gray-50"}`}>
                    <span className="w-7 h-7 rounded-md bg-ink text-brand flex items-center justify-center shrink-0">
                        {mode === "sell" ? <LayoutList size={14} strokeWidth={2.25} aria-hidden="true" /> : <ListChecks size={14} strokeWidth={2.25} aria-hidden="true" />}
                    </span>
                    <span className="text-body font-semibold text-gray-900">{c.all}</span>
                    {total > 0 && <span className={`ml-auto rounded-full px-2 py-px text-label font-bold tabular-nums ${allActive ? "bg-ink text-brand" : "bg-gray-100 text-gray-600"}`}>{total}</span>}
                </button>
                )}
                {(c.hint || mode === "sell") && <p className="px-3.5 pt-2 pb-1 flex items-center justify-between text-label text-gray-400">
                    <span>{c.hint}</span>
                    {mode === "sell" && <span className="flex items-center gap-1"><span className="w-3.5 h-3.5 rounded bg-brand text-ink flex items-center justify-center"><Plus size={9} strokeWidth={3.5} aria-hidden="true" /></span>{c.plus}</span>}
                </p>}
                {tree === null ? (
                    <div className="px-3.5 pb-3 space-y-2" aria-hidden="true">{[0, 1, 2, 3].map(i => <div key={i} className="h-8 rounded bg-gray-100 animate-pulse" />)}</div>
                ) : tree.length === 0 ? (
                    <p className="px-3.5 py-3 text-meta text-gray-500">Kategoriler yüklenemedi.</p>
                ) : (
                    <ul className="pb-1 divide-y divide-gray-100 border-t border-gray-100">
                        {tree.map(r => <Node key={r.id} node={r} level={0} mode={mode} selected={selected} onSelect={onSelect} expanded={expanded} toggle={toggle} onCreate={onCreate} navigate={navigate} />)}
                    </ul>
                )}

                <div className="px-3.5 pb-3.5 pt-2 mt-auto border-t border-gray-100">
                    <button type="button" onClick={() => navigate(c.ctaTo)}
                            className="w-full h-11 rounded-lg bg-brand hover:bg-brand-hover text-ink flex items-center justify-center gap-2 text-emph font-bold shadow-[inset_0_-2px_0_rgba(0,0,0,.12)] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-header/40">
                        <Plus size={18} strokeWidth={2.5} aria-hidden="true" /> {c.cta}
                    </button>
                    {mode === "buy" ? (
                        <p className="mt-2.5 flex items-center justify-center gap-1.5 text-label text-gray-500"><ShieldCheck size={13} aria-hidden="true" /> Bütçeniz ve iletişim bilgileriniz gizli kalır</p>
                    ) : (
                        <Link to="/market" className="mt-2.5 flex items-center justify-center gap-1.5 text-meta font-semibold !text-header hover:!text-ink">Alıcı taleplerine teklif verin <ArrowRight size={14} aria-hidden="true" /></Link>
                    )}
                </div>
            </div>
        </section>
    )
}
