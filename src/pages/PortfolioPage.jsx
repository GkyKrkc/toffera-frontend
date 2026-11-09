// ─────────────────────────────────────────────────────────────
// PortfolioPage.jsx — Route: /portfolio ve /portfolio/:categorySlug
//
// 2026-10-14, Gökay: "portföy ekleme bölümünü talepler/il sayfasındaki
// tasarıma benzet; bireysel ile uzman ayrımı iyi yapılsın; sol menüde
// anasayfadaki kategori menüsü olsun, istediği kategoriyi seçip ilan
// eklesin". Eski PortfolioRedirect + PortfolioCategoryPage'in yerini aldı.
//
// İl sayfasıyla aynı iskelet (3 / 6 / 3):
//   sol   — Yeni ilan ekle, durum sekmeleri + anasayfa kategori menüsü
//           (CategoryAccordionSidebar, portföy sayılarıyla; sadece ilan
//           eklenebilen kategoriler). Telefonda çekmece.
//   orta  — başlık satırı (kategori + sayı + bu kategoriye ilan ekle),
//           arama, ilan satırları.
//   sağ   — hak kartı: bireyselde ana kategori başına 1 ilan (bir ev, bir
//           araç…), uzmanda paket/kategori limitleri; satıcıya eşleşen talepler.
// Kurallar backend'de: CategoryAccessService (per_root_portfolio_limit,
// paket limitleri), GET /my-portfolio/summary.
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import {
    Plus, Search, X, Edit2, Trash2, Image as ImageIcon, Package, Loader2,
    SlidersHorizontal, ChevronRight, User as UserIcon, BadgeCheck, Sparkle, Infinity as InfinityIcon,
} from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import PanelHeader from "@/components/dashboard/PanelHeader"
import MobileDrawer from "@/components/layout/MobileDrawer"
import CategoryAccordionSidebar from "@/components/home/CategoryAccordionSidebar"
import ImageUploadModal from "@/components/portfolio/ImageUploadModal"
import OfferStatsButton from "@/components/portfolio/OfferStatsButton"
import { findCategoryBySlug } from "@/components/category/DynamicCategoryFields"
import { useToast } from "@/components/ui/Toast"
import { useAuth } from "@/store/AuthContext"
import { usePageTitle } from "@/hooks/usePageTitle"
import useMediaQuery from "@/hooks/useMediaQuery"
import { getCategories } from "@/lib/apiCache"
import api from "@/lib/axios"

const STATUS = {
    available: { label: "Satışta", cls: "bg-green-50 text-green-800" },
    reserved:  { label: "Rezerve", cls: "bg-amber-50 text-amber-800" },
    sold:      { label: "Satıldı", cls: "bg-gray-100 text-gray-600" },
}

const isLeaf = n => !(n?.children || []).some(c => c.is_active !== false)

export default function PortfolioPage() {
    const { categorySlug = "" } = useParams()
    const navigate = useNavigate()
    const toast = useToast()
    const { canOffer, user } = useAuth()
    const isDesktop = useMediaQuery("(min-width: 1024px)")
    const [drawerOpen, setDrawerOpen] = useState(false)
    const closeDrawer = useCallback(() => setDrawerOpen(false), [])

    const [tree, setTree] = useState([])
    useEffect(() => { getCategories().then(t => setTree(t || [])).catch(() => {}) }, [])
    const node = categorySlug ? findCategoryBySlug(tree, categorySlug) : null
    usePageTitle(node ? `${node.name} — Portföyüm` : "Portföyüm")

    const [summary, setSummary] = useState(null)
    const loadSummary = useCallback(() => {
        api.get("/my-portfolio/summary").then(r => setSummary(r.data)).catch(() => setSummary(s => s || { roots: [], allowed_category_ids: [], category_counts: {}, status_counts: {} }))
    }, [])
    useEffect(() => { loadSummary() }, [loadSummary])

    const [status, setStatus] = useState("")
    const [searchDraft, setSearchDraft] = useState("")
    const [search, setSearch] = useState("")
    const [items, setItems] = useState([])
    const [loading, setLoading] = useState(true)
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(false)
    const [total, setTotal] = useState(0)
    const [imageItem, setImageItem] = useState(null)

    const fetchItems = useCallback((p = 1) => {
        setLoading(true)
        api.get("/my-portfolio", { params: { page: p, per_page: 20, ...(categorySlug ? { category: categorySlug } : {}), ...(status ? { status } : {}), ...(search ? { search } : {}) } })
            .then(r => {
                const data = r.data.data || []
                setItems(prev => p === 1 ? data : [...prev, ...data])
                setHasMore(!!r.data.next_page_url)
                setTotal(r.data.total ?? data.length)
                setPage(p)
            })
            .catch(() => { if (p === 1) setItems([]) })
            .finally(() => setLoading(false))
    }, [categorySlug, status, search])
    useEffect(() => { fetchItems(1) }, [fetchItems])

    const refresh = () => { fetchItems(1); loadSummary() }

    // Menü sayıları: kategorinin kendisi + alt dalları (GET /my-portfolio/summary).
    const counts = summary?.category_counts || {}
    const countFor = useCallback(function countFor(n) {
        return (counts[n.id] || 0) + (n.children || []).reduce((a, c) => a + countFor(c), 0)
    }, [counts])
    const allowedIds = summary?.allowed_category_ids

    const selectCategory = slug => {
        setDrawerOpen(false)
        navigate(slug ? `/portfolio/${slug}` : "/portfolio")
    }

    // Seçili kategoriye ilan eklenebilir mi (yaprak + izin + limit)?
    const rootOf = slug => tree.find(r => r.slug === slug || !!findCategoryBySlug(r.children || [], slug))
    const addState = useMemo(() => {
        if (!summary || !node || !isLeaf(node)) return null
        if (!summary.allowed_category_ids?.includes(node.id)) return { ok: false, reason: "Bu kategori hesap türünüze açık değil" }
        const root = rootOf(node.slug)
        const r = summary.roots?.find(x => x.slug === root?.slug)
        if (r?.limit != null && r.used >= r.limit) return { ok: false, reason: `${r.name} hakkınız dolu` }
        if (summary.total_limit != null && summary.total_used >= summary.total_limit) return { ok: false, reason: "Toplam ilan hakkınız dolu" }
        const lim = summary.category_limits?.[node.id]
        if (lim != null && (counts[node.id] || 0) >= lim) return { ok: false, reason: `Bu kategoride ${lim} ilan hakkınız dolu` }
        return { ok: true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [summary, node?.id, tree])

    const handleDelete = async (item) => {
        if (!window.confirm(`"${item.title}" silinsin mi?`)) return
        try {
            await api.delete(`/my-portfolio/${item.id}`)
            toast({ message: "İlan silindi." })
            refresh()
        } catch (err) {
            toast({ message: err.response?.data?.message || "Silinemedi.", type: "error" })
        }
    }
    const handleStatus = async (item, value) => {
        try {
            await api.put(`/my-portfolio/${item.id}`, { status: value })
            refresh()
        } catch (err) {
            toast({ message: err.response?.data?.message || "Durum güncellenemedi.", type: "error" })
        }
    }

    const sc = summary?.status_counts || {}
    const statusTabs = (
        <div className="grid grid-cols-4 bg-gray-100 rounded-md p-0.5" role="tablist" aria-label="İlan durumu">
            {[["", "Tümü", sc.total], ["available", "Satışta", sc.available], ["reserved", "Rezerve", sc.reserved], ["sold", "Satıldı", sc.sold]].map(([v, label, n]) => (
                <button key={label} type="button" role="tab" aria-selected={status === v} onClick={() => setStatus(v)}
                        className={`h-8 flex items-center justify-center gap-1 text-[11.5px] font-medium rounded transition-colors ${status === v ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
                    {label}{typeof n === "number" && <span className={`text-[10px] tabular-nums ${status === v ? "text-purple-700" : "text-gray-500"}`}>{n}</span>}
                </button>
            ))}
        </div>
    )

    const sidebar = (
        <>
            {/* Yeni ilan: kategori seçim sayfası (/ilan-ver → /portfolio/:slug/add) */}
            <Link to="/ilan-ver" className="group w-full min-h-[60px] flex items-center gap-3 px-4 rounded-lg bg-gradient-to-r from-indigo-950 via-purple-900 to-purple-700 !text-white shadow-sm">
                <span className="w-9 h-9 rounded-md bg-white/15 flex items-center justify-center shrink-0"><Plus size={18} /></span>
                <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-semibold leading-tight">Yeni İlan Ekle</span>
                    <span className="block text-[11.5px] text-purple-100 truncate mt-0.5">Kategori seçin, satmak istediğinizi ekleyin</span>
                </span>
                <ChevronRight size={16} className="text-purple-200 group-hover:text-white shrink-0" />
            </Link>
            <div className="bg-white rounded-lg shadow-sm p-2">{statusTabs}</div>
            {allowedIds ? (
                <CategoryAccordionSidebar selected={categorySlug} onSelect={selectCategory} countFor={countFor}
                                          allowedIds={allowedIds} allLabel="Tüm İlanlarım" ariaLabel="Portföy kategorileri" />
            ) : <div className="h-40 bg-white rounded-lg shadow-sm animate-pulse" />}
            {!isDesktop && (
                <button type="button" onClick={closeDrawer}
                        className="sticky bottom-0 w-full min-h-[44px] rounded-lg bg-purple-700 text-white text-[13px] font-semibold shadow-md">
                    {total} ilanı göster
                </button>
            )}
        </>
    )

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />
            <main className={`max-w-[1200px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>
                <PanelHeader />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {isDesktop && (
                        <aside className="lg:col-span-3 min-w-0" aria-label="Kategoriler">
                            <div className="space-y-4 lg:sticky lg:top-4">{sidebar}</div>
                        </aside>
                    )}

                    <div className="lg:col-span-6 min-w-0">
                        {/* Başlık satırı — il sayfasıyla aynı dil */}
                        <section className="mb-3 bg-white rounded-lg shadow-sm px-3 py-2.5 flex items-center gap-2" aria-labelledby="pf-title">
                            <h1 id="pf-title" className="text-[15px] sm:text-[16px] font-semibold text-gray-900 flex items-center gap-1.5 min-w-0 flex-1 pl-1">
                                <Package size={16} className="text-purple-700 shrink-0" aria-hidden="true" />
                                <span className="truncate">{node?.name || "Portföyüm"}</span>
                            </h1>
                            <span className="hidden sm:inline-flex items-baseline gap-1 shrink-0 text-[12px] text-gray-500 whitespace-nowrap">
                                <span className="text-[15px] font-semibold text-gray-900 tabular-nums">{loading && items.length === 0 ? "…" : total}</span> ilan
                            </span>
                            {addState?.ok && (
                                <Link to={`/portfolio/${categorySlug}/add`}
                                      className="h-9 shrink-0 inline-flex items-center gap-1.5 px-3 rounded-md bg-purple-700 hover:bg-purple-800 !text-white text-[12px] font-semibold shadow-sm">
                                    <Plus size={14} /> <span className="hidden sm:inline">Bu kategoriye ekle</span><span className="sm:hidden">Ekle</span>
                                </Link>
                            )}
                            {addState && !addState.ok && (
                                <span className="shrink-0 text-[11.5px] font-medium text-amber-800 bg-amber-50 px-2 py-1 rounded-md">{addState.reason}</span>
                            )}
                        </section>

                        <div className="mb-4 flex items-center gap-2">
                            <div className="relative flex-1 min-w-0">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                <input type="text" value={searchDraft} onChange={e => setSearchDraft(e.target.value)}
                                       onKeyDown={e => { if (e.key === "Enter") setSearch(searchDraft.trim()) }}
                                       placeholder="İlanlarımda ara..." aria-label="İlanlarımda ara"
                                       className="w-full h-9 pl-8 pr-8 bg-white shadow-sm border border-transparent hover:border-gray-300 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 rounded-md text-[13px] text-gray-900 outline-none placeholder:text-gray-400" />
                                {searchDraft && (
                                    <button type="button" aria-label="Aramayı temizle" onClick={() => { setSearchDraft(""); setSearch("") }}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"><X size={13} /></button>
                                )}
                            </div>
                            {!isDesktop && (
                                <button type="button" onClick={() => setDrawerOpen(true)} aria-haspopup="dialog"
                                        className="h-9 shrink-0 flex items-center gap-1.5 px-2.5 rounded-md bg-white shadow-sm text-[12px] font-semibold text-gray-800">
                                    <SlidersHorizontal size={14} className="text-purple-700" aria-hidden="true" /> Kategori
                                </button>
                            )}
                        </div>
                        {!isDesktop && <div className="mb-3 bg-white rounded-lg shadow-sm p-1">{statusTabs}</div>}

                        {loading && items.length === 0 ? (
                            <ul className="space-y-2" aria-hidden="true">
                                {[0, 1, 2].map(i => <li key={i} className="h-[68px] bg-white rounded-md border border-gray-200 animate-pulse" />)}
                            </ul>
                        ) : items.length === 0 ? (
                            <div className="bg-white rounded-lg shadow-sm px-6 py-10 text-center">
                                <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4 text-gray-400"><Package size={20} /></div>
                                <p className="text-[15px] font-semibold text-gray-900">
                                    {search ? "Aramanıza uyan ilan yok" : node ? `${node.name} kategorisinde ilanınız yok` : "Henüz ilanınız yok"}
                                </p>
                                <p className="text-[13px] text-gray-500 mt-1 max-w-md mx-auto">
                                    {summary?.is_individual
                                        ? "Satmak istediğiniz evi, aracı ya da eşyayı ekleyin; ona uyan talepler size bildirilsin."
                                        : "Portföyünüze ilan ekleyin; eşleşen alıcı talepleri size bildirilsin ve teklif verirken ilanınızı seçin."}
                                </p>
                                {addState?.ok
                                    ? <Link to={`/portfolio/${categorySlug}/add`} className="mt-5 inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-purple-700 hover:bg-purple-800 !text-white text-[13px] font-semibold"><Plus size={15} /> Bu kategoriye ilan ekle</Link>
                                    : <Link to="/ilan-ver" className="mt-5 inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-purple-700 hover:bg-purple-800 !text-white text-[13px] font-semibold"><Plus size={15} /> Kategori seçip ilan ekle</Link>}
                            </div>
                        ) : (
                            <ul className="flex flex-col">
                                {items.map(item => {
                                    const editTo = `/portfolio/${item.category?.slug || categorySlug}/${item.id}/edit`
                                    const cover = item.images?.[0]?.url || item.features?.fotograflar?.[0]?.url
                                    return (
                                        <li key={item.id} className="bg-white border border-gray-200 rounded-md mb-2 flex items-center gap-3 p-2.5 hover:shadow-sm transition-shadow">
                                            <Link to={editTo} className="relative w-12 h-12 shrink-0 rounded-md bg-gray-100 flex items-center justify-center overflow-hidden" aria-label={`${item.title} düzenle`}>
                                                {cover ? <img src={cover} alt="" loading="lazy" className="w-full h-full object-cover" /> : <ImageIcon size={16} className="text-gray-300" />}
                                            </Link>
                                            <div className="flex-1 min-w-0">
                                                <Link to={editTo} className="block text-[12.5px] font-semibold text-gray-900 truncate hover:text-purple-700">{item.title}</Link>
                                                <p className="text-[11px] text-gray-500 mt-0.5 truncate tabular-nums">
                                                    {item.price ? `${Number(item.price).toLocaleString("tr-TR")} ₺` : "Fiyat yok"}
                                                    {item.category?.name ? ` · ${item.category.name}` : ""}
                                                    {item.district ? ` · ${item.district}` : ""}
                                                </p>
                                            </div>
                                            {item.moderation_status && item.moderation_status !== "approved" && (
                                                <span className={`hidden sm:inline text-[10.5px] font-medium px-2 py-1 rounded-md shrink-0 ${item.moderation_status === "rejected" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}
                                                      title={item.moderation_status === "rejected" ? item.moderation_note : undefined}>
                                                    {item.moderation_status === "rejected" ? "Reddedildi" : "İncelemede"}
                                                </span>
                                            )}
                                            <select value={item.status} onChange={e => handleStatus(item, e.target.value)} aria-label="Durum"
                                                    className={`h-8 text-[11.5px] font-medium px-2 rounded-md border-0 outline-none cursor-pointer shrink-0 ${STATUS[item.status]?.cls || "bg-gray-100 text-gray-600"}`}>
                                                {Object.entries(STATUS).map(([v, { label }]) => <option key={v} value={v}>{label}</option>)}
                                            </select>
                                            <div className="hidden sm:flex items-center shrink-0">
                                                <button onClick={() => setImageItem(item)} aria-label="Fotoğraflar" className="w-8 h-8 flex items-center justify-center rounded-md text-gray-500 hover:text-purple-700 hover:bg-purple-50"><ImageIcon size={15} /></button>
                                                <Link to={editTo} aria-label="Düzenle" className="w-8 h-8 flex items-center justify-center rounded-md text-gray-500 hover:text-purple-700 hover:bg-purple-50"><Edit2 size={15} /></Link>
                                                <button onClick={() => handleDelete(item)} aria-label="Sil" className="w-8 h-8 flex items-center justify-center rounded-md text-gray-500 hover:text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>
                                                <OfferStatsButton item={item} accent="purple" />
                                            </div>
                                            <button onClick={() => handleDelete(item)} aria-label="Sil" className="sm:hidden w-8 h-8 flex items-center justify-center rounded-md text-gray-400 hover:text-red-600 shrink-0"><Trash2 size={15} /></button>
                                        </li>
                                    )
                                })}
                                {hasMore && (
                                    <li className="list-none">
                                        <button onClick={() => fetchItems(page + 1)} disabled={loading}
                                                className="w-full h-10 flex items-center justify-center gap-1.5 text-[12px] font-semibold text-gray-600 hover:text-gray-900 bg-white border border-dashed border-gray-300 rounded-md">
                                            {loading ? <Loader2 size={14} className="animate-spin" /> : null} Daha fazla göster
                                        </button>
                                    </li>
                                )}
                            </ul>
                        )}
                    </div>

                    <aside className="lg:col-span-3 min-w-0" aria-label="İlan hakları">
                        <div className="space-y-4 lg:sticky lg:top-4">
                            <QuotaCard summary={summary} />
                            {canOffer && user?.status === "active" && <MatchCard />}
                        </div>
                    </aside>
                </div>
            </main>

            {!isDesktop && (
                <MobileDrawer open={drawerOpen} onClose={closeDrawer} title="Kategoriler">{sidebar}</MobileDrawer>
            )}
            <Footer />

            {imageItem && (
                <ImageUploadModal item={imageItem} basePath="/my-portfolio" onClose={() => setImageItem(null)}
                                  onUpdate={imgs => setItems(prev => prev.map(i => i.id === imageItem.id ? { ...i, images: imgs } : i))} />
            )}
        </div>
    )
}

function maxCategoryLimit(limits) {
    const v = Object.values(limits || {}).filter(x => x != null)
    return v.length ? Math.max(...v) : null
}

// Hak kartı — bireysel: ana kategori başına 1 ilan; uzman: paket/kategori limitleri.
function QuotaCard({ summary }) {
    if (!summary) return <div className="h-48 bg-white rounded-lg shadow-sm animate-pulse" />
    const roots = summary.roots || []

    if (summary.is_individual) {
        return (
            <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-labelledby="quota-title">
                <div className="p-4">
                    <span className="w-10 h-10 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center"><UserIcon size={20} /></span>
                    <h2 id="quota-title" className="text-[15px] font-semibold text-gray-900 mt-3">Bireysel hesap</h2>
                    <p className="text-[12.5px] text-gray-600 leading-relaxed mt-1">
                        Kendi eşyanızı satmak için her ana kategoride {summary.per_root_limit ?? 1} ilan ekleyebilirsiniz — bir ev, bir araç…
                    </p>
                </div>
                <ul className="border-t border-gray-100 divide-y divide-gray-100">
                    {roots.map(r => {
                        const full = r.limit != null && r.used >= r.limit
                        return (
                            <li key={r.slug} className="px-4 py-2.5 flex items-center gap-2 text-[12.5px]">
                                <span className="flex-1 font-medium text-gray-800">{r.name}</span>
                                <span className={`tabular-nums font-semibold ${full ? "text-amber-700" : "text-gray-700"}`}>{r.used}/{r.limit ?? "∞"}</span>
                                {full ? <span className="text-[10.5px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded">dolu</span>
                                      : <span className="text-[10.5px] text-green-800 bg-green-50 px-1.5 py-0.5 rounded">boş</span>}
                            </li>
                        )
                    })}
                </ul>
                <p className="px-4 py-3 border-t border-gray-100 text-[11.5px] text-gray-500 leading-relaxed">
                    Satılan ilan hakkınızdan düşer. Galeri ya da emlak ofisiyseniz uzman hesabıyla çok sayıda ilan girebilirsiniz — <Link to="/uzman-ol" className="text-purple-700 font-medium hover:underline">uzman hesabına geçin</Link>.
                </p>
            </section>
        )
    }

    const plan = summary.plan
    return (
        <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-labelledby="quota-title">
            <div className="p-4">
                <span className="w-10 h-10 rounded-lg bg-orange-50 text-orange-700 flex items-center justify-center"><BadgeCheck size={20} /></span>
                <h2 id="quota-title" className="text-[15px] font-semibold text-gray-900 mt-3">{summary.group_name || "Uzman hesabı"}</h2>
                <p className="text-[12.5px] text-gray-600 leading-relaxed mt-1">
                    {plan
                        ? <>Paketiniz: <span className="font-semibold text-gray-900">{plan.name}</span>{plan.ends_at && <> · {new Date(plan.ends_at).toLocaleDateString("tr-TR")} tarihine kadar</>}</>
                        : "Aktif paketiniz yok — standart ilan hakları geçerli."}
                </p>
            </div>
            <dl className="border-t border-gray-100 divide-y divide-gray-100 text-[12.5px]">
                <div className="px-4 py-2.5 flex items-center justify-between">
                    <dt className="text-gray-600">Kategori başına ilan</dt>
                    <dd className="font-semibold text-gray-900">
                        {plan?.unlimited ? <span className="inline-flex items-center gap-1"><InfinityIcon size={14} /> Sınırsız</span>
                            : plan?.per_category_limit ?? maxCategoryLimit(summary.category_limits) ?? "—"}
                    </dd>
                </div>
                <div className="px-4 py-2.5 flex items-center justify-between">
                    <dt className="text-gray-600">Aktif ilanınız</dt>
                    <dd className="font-semibold text-gray-900 tabular-nums">{summary.total_used}{summary.total_limit != null ? ` / ${summary.total_limit}` : ""}</dd>
                </div>
            </dl>
            <div className="p-3 border-t border-gray-100">
                <Link to="/abonelik" className="flex items-center justify-center gap-1 min-h-[40px] rounded-md bg-orange-600 hover:bg-orange-700 !text-white text-[13px] font-semibold">
                    {plan?.unlimited ? "Paketimi gör" : "Paketi yükselt"} <ChevronRight size={15} />
                </Link>
            </div>
        </section>
    )
}

// Satıcı: portföyüyle eşleşen aktif talepler (Türkiye geneli, bkz. OfferController::matchSummary).
function MatchCard() {
    const [data, setData] = useState(null)
    useEffect(() => { api.get("/agent/match-summary").then(r => setData(r.data)).catch(() => setData(false)) }, [])
    if (data === false) return null
    return (
        <Link to="/market" className="group block bg-white rounded-lg shadow-sm p-4 hover:shadow-md transition-shadow">
            <span className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0"><Sparkle size={18} /></span>
                <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-semibold text-gray-900">
                        {data === null ? "Talepler taranıyor…" : data.count > 0 ? <>{data.count} talep portföyünüzle eşleşiyor</> : "Şu an eşleşen talep yok"}
                    </span>
                    <span className="block text-[12px] text-gray-600">Talepleri görün, uygun olanlara teklif verin</span>
                </span>
                <ChevronRight size={16} className="text-gray-400 group-hover:text-purple-700 shrink-0" />
            </span>
        </Link>
    )
}
