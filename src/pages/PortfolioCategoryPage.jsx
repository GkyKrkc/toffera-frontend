import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import {
    Plus, Search, X, RefreshCw, Edit2, Trash2, Image as ImageIcon,
    Package, AlertCircle,
} from "lucide-react"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import PanelHeader from "@/components/dashboard/PanelHeader"
import PortfolioSidebar from "@/components/portfolio/PortfolioSidebar"
import ImageUploadModal from "@/components/portfolio/ImageUploadModal"
import OfferStatsButton from "@/components/portfolio/OfferStatsButton"
import PageGrid from "@/components/layout/PageGrid"
import FormWidgets from "@/components/category/FormWidgets"
import { findCategoryBySlug } from "@/components/category/DynamicCategoryFields"
import { useToast } from "@/components/ui/Toast"
import api from "@/lib/axios"
import { getCategories } from "@/lib/apiCache"

const STATUS_LABEL = {
    available: { label: "Satışta", cls: "bg-green-50 text-green-800" },
    reserved:  { label: "Rezerve", cls: "bg-amber-50 text-amber-800" },
    sold:      { label: "Satıldı", cls: "bg-gray-100 text-gray-600" },
}

export default function PortfolioCategoryPage() {
    const { categorySlug } = useParams()
    const navigate = useNavigate()
    const toast = useToast()

    const [category, setCategory] = useState(null)
    const [categoryLoading, setCategoryLoading] = useState(true)
    // Faz 3 — bkz. yol haritası: :categorySlug bir kök/grup kategoriyse
    // (children'ı varsa — ör. ileride Vasıta bu jenerik sayfaya taşınırsa),
    // tek bir "category" kaydı yok (izinler yaprak kategoriler bazında) —
    // bunun yerine groupNode set edilir ve liste VehicleListPage'in
    // kullandığı AYNI `type` (kök kategori slug'ı → portfolio_items.type)
    // filtresiyle TÜM alt kategorileri birleştirerek çekilir. Yaprak
    // kategorilerde davranış birebir eskisiyle aynı (groupNode hep null).
    const [groupNode, setGroupNode] = useState(null)
    const [items, setItems] = useState([])
    const [itemsLoading, setItemsLoading] = useState(true)
    const [search, setSearch] = useState("")
    const [statusFilter, setStatusFilter] = useState("")
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(false)
    const [counts, setCounts] = useState({ total: 0, available: 0, reserved: 0, sold: 0 })

    const [imageItem, setImageItem] = useState(null)

    // Kategori bilgisini + limit/kullanım durumunu sidebar'ın kullandığı
    // aynı endpoint'ten çekiyoruz — tek doğru kaynak. Ayrıca kategori
    // AĞACINA bakılıyor (Faz 3) — kök/grup tespiti Faz 2'deki AYNI desen.
    useEffect(() => {
        setCategoryLoading(true)
        setCategory(null)
        setGroupNode(null)
        Promise.all([
            getCategories(),
            // page_context=list — bkz. backend Category::widgetsFor() notu
            // (2026-08-12): bu SAYFANIN (liste) widget setini, ekle/düzenle
            // formunun setinden AYIRIR. Aksi halde sadece tek-kayıt bağlamında
            // anlamlı widget'lar (ör. Fotoğraf & Belge Galerisi) burada da
            // boş/bozuk görünürdü.
            api.get("/my-portfolio/available-categories", { params: { page_context: "list" } }),
        ]).then(([tree, availRes]) => {
            const avail = availRes.data.data || []
            const node = findCategoryBySlug(tree || [], categorySlug)
            if (node?.children?.length) {
                setGroupNode(node)
            } else {
                setCategory(avail.find(c => c.slug === categorySlug) || null)
            }
        }).catch(() => {})
            .finally(() => setCategoryLoading(false))
    }, [categorySlug])

    const fetchItems = (reset = false) => {
        if (!category && !groupNode) return
        setItemsLoading(true)
        // requestPage: reset'te her zaman 1'den başla, "Daha Fazla Yükle"de
        // bir sonraki sayfayı iste (page state'i BİR SONRAKİ istenecek
        // sayfayı tutar, en son çekilen sayfayı değil).
        const requestPage = reset ? 1 : page
        const params = groupNode
            ? { type: groupNode.slug, status: statusFilter || undefined, page: requestPage }
            : { category_id: category.id, status: statusFilter || undefined, page: requestPage }
        api.get("/my-portfolio", { params })
            .then(res => {
                const data = res.data.data || []
                setItems(prev => reset ? data : [...prev, ...data])
                setHasMore(!!res.data.next_page_url)
                setPage(requestPage + 1)
            })
            .catch(() => setItems([]))
            .finally(() => setItemsLoading(false))
    }

    const fetchCounts = () => {
        if (!category && !groupNode) return
        const params = groupNode ? { type: groupNode.slug, per_page: 1000 } : { category_id: category.id, per_page: 1000 }
        api.get("/my-portfolio", { params })
            .then(res => {
                const all = res.data.data || []
                setCounts({
                    total: all.length,
                    available: all.filter(i => i.status === "available").length,
                    reserved: all.filter(i => i.status === "reserved").length,
                    sold: all.filter(i => i.status === "sold").length,
                })
            })
            .catch(() => {})
    }

    useEffect(() => { setPage(1); fetchItems(true); fetchCounts() }, [category?.id, groupNode?.id, statusFilter])

    const filtered = items.filter(item =>
        !search || item.title?.toLowerCase().includes(search.toLowerCase())
    )

    // Kök/grup modunda tek bir kategori kaydı (dolayısıyla tek bir limit)
    // yok — "Yeni Ekle" her zaman açık, alt kategori seçimi ve limit
    // kontrolü PortfolioCategoryFormPage.jsx'in Faz 2'deki alt kategori
    // seçicisinde (dolu olan seçenekler tek tek devre dışı) yapılıyor.
    // "Talep Özeti / form tamamlanma" widget'ı yalnızca formda içerik gösterir —
    // liste sayfasında boş bir sütun kaplamasın.
    const listRightWidgets = (category?.right_widgets || []).filter(w => w.type !== "form_progress_summary")
    const limitReached = !groupNode && category && category.limit !== null && category.current >= category.limit

    // Ekleme/Düzenleme artık bir MODAL değil, talep formuyla (demands/create/
    // :slug) aynı yapıdaki TAM SAYFA — bkz. PortfolioCategoryFormPage.jsx.
    const openAddForm = () => navigate(`/portfolio/${categorySlug}/add`)
    const openEditForm = (item) => navigate(`/portfolio/${categorySlug}/${item.id}/edit`)

    const handleDelete = async (item) => {
        if (!confirm(`"${item.title}" silinsin mi?`)) return
        try {
            await api.delete(`/my-portfolio/${item.id}`)
            toast({ message: "Silindi." })
            fetchItems(true); fetchCounts()
        } catch (err) {
            toast({ message: err.response?.data?.message || "Silinemedi.", type: "error" })
        }
    }

    const handleStatusChange = async (item, status) => {
        try {
            await api.put(`/my-portfolio/${item.id}`, { status })
            fetchItems(true); fetchCounts()
        } catch (err) {
            toast({ message: err.response?.data?.message || "Durum güncellenemedi.", type: "error" })
        }
    }

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            <main className={`max-w-[1200px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>

                <PanelHeader />

                {/* Eskiden burada breadcrumb + ikon + başlık + kullanım metnini
                    taşıyan ayrı bir beyaz kart vardı — PanelHeader'ın hemen
                    altında, sol menüde (PortfolioSidebar) zaten aynı kategori
                    adı/kotası görünürken tekrar ediyordu ve tasarımı bozuyordu
                    (kullanıcı isteği). Kaldırıldı — sadece "Yeni Ekle" butonu,
                    çıplak/kutusuz halde sağda kalıyor. */}
                {/* 2026-10-01: Konya (şehir) sayfasıyla aynı dil — 60 px başlık satırı:
                    kategori adı + kota, sağda birincil "Yeni ilan ekle". */}
                <div className="mb-4 h-[60px] bg-white rounded-lg shadow-sm px-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex items-center gap-2">
                        <Package size={18} className="text-purple-700 shrink-0" aria-hidden="true" />
                        <h1 className="text-[18px] font-semibold text-gray-900 truncate">{category?.name || groupNode?.name || "Portföyüm"}</h1>
                        {category && category.limit !== null && (
                            <span className="text-[12px] text-gray-500 tabular-nums shrink-0">{category.current}/{category.limit} ilan</span>
                        )}
                    </div>
                    <button onClick={openAddForm} disabled={categoryLoading || limitReached}
                            className="inline-flex items-center gap-1.5 min-h-[40px] bg-purple-700 hover:bg-purple-800 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed text-white px-4 rounded-lg text-[13px] font-semibold transition-colors shadow-sm shrink-0">
                        <Plus size={15} /> {limitReached ? "Limit doldu" : "Yeni ilan ekle"}
                    </button>
                </div>

                <PageGrid
                    leftSpan={3}
                    centerSpan={listRightWidgets.length ? 8 : 12}
                    rightSpan={4}
                    wrapCenter={false}
                    right={listRightWidgets.length ? <FormWidgets widgets={listRightWidgets} /> : null}
                    left={
                        <>
                            <PortfolioSidebar />
                            {category?.left_widgets?.length > 0 && (
                                <FormWidgets widgets={category.left_widgets} />
                            )}
                        </>
                    }
                    center={
                        <div className="space-y-4">

                        {category?.middle_widgets?.length > 0 && (
                            <FormWidgets widgets={category.middle_widgets} />
                        )}

                        {!categoryLoading && !category && !groupNode && (
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-2.5">
                                <AlertCircle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                                <p className="text-[13px] text-amber-900 leading-relaxed">
                                    Bu kategoriye erişiminiz yok ya da kategori bulunamadı. Sol menüden size tanımlı bir kategori seçin.
                                </p>
                            </div>
                        )}

                        {limitReached && (
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-2.5">
                                <AlertCircle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                                <p className="text-[13px] text-amber-900 leading-relaxed">
                                    Bu kategoride portföy limitinize ({category.limit}) ulaştınız. Yeni ekleyebilmek için mevcut bir kaydı silmeniz ya da üyelik planınızı yükseltmeniz gerekir.
                                </p>
                            </div>
                        )}

                        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-gray-100">
                                <div className="relative flex-1">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input type="text" placeholder="Başlığa göre ara..." aria-label="İlanlarda ara"
                                           value={search} onChange={e => setSearch(e.target.value)}
                                           className="w-full min-h-[40px] pl-9 pr-8 bg-white border border-gray-300 hover:border-gray-400 rounded-md text-[13px] text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-colors placeholder:text-gray-400" />
                                    {search && <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={12} /></button>}
                                </div>
                                <div className="flex items-center gap-0.5 bg-gray-100 p-1 rounded-lg flex-shrink-0 flex-wrap" role="tablist" aria-label="Durum">
                                    {[
                                        { key: "", label: `Tümü (${counts.total})` },
                                        { key: "available", label: `Satışta (${counts.available})` },
                                        { key: "reserved", label: `Rezerve (${counts.reserved})` },
                                        { key: "sold", label: `Satıldı (${counts.sold})` },
                                    ].map(f => (
                                        <button key={f.key} onClick={() => setStatusFilter(f.key)} role="tab" aria-selected={statusFilter === f.key}
                                                className={`min-h-[32px] px-3 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap ${
                                                    statusFilter === f.key ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"
                                                }`}>
                                            {f.label}
                                        </button>
                                    ))}
                                </div>
                                <button onClick={() => { fetchItems(true); fetchCounts() }} aria-label="Yenile" className="w-9 h-9 flex items-center justify-center rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors flex-shrink-0">
                                    <RefreshCw size={15} />
                                </button>
                            </div>

                            {itemsLoading && items.length === 0 ? (
                                <div className="p-4 space-y-2">
                                    {[1, 2, 3].map(i => <div key={i} className="h-14 bg-gray-100 rounded animate-pulse" />)}
                                </div>
                            ) : filtered.length === 0 ? (
                                <div className="text-center py-16 px-4">
                                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3 text-gray-400">
                                        <Package size={22} />
                                    </div>
                                    <p className="text-[14px] font-semibold text-gray-900">Kayıt bulunamadı</p>
                                    <p className="text-[13px] text-gray-500 mt-1 mb-4">
                                        {search ? "Arama kriterlerinize uygun kayıt yok." : "Bu kategoride henüz portföyünüze bir şey eklemediniz."}
                                    </p>
                                    {!limitReached && (
                                        <button onClick={openAddForm}
                                                className="inline-flex items-center gap-1.5 min-h-[40px] bg-purple-700 hover:bg-purple-800 text-white px-4 rounded-lg text-[13px] font-semibold transition-colors">
                                            <Plus size={15} /> İlk ilanı ekle
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div>
                                    {filtered.map(item => (
                                        <div key={item.id} className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors">
                                            <div className="relative w-14 h-14 flex-shrink-0">
                                                <div className="w-14 h-14 rounded-lg bg-gray-100 flex items-center justify-center overflow-hidden">
                                                    {item.images?.[0]?.url
                                                        ? <img src={item.images[0].url} alt="" loading="lazy" className="w-full h-full object-cover" />
                                                        : <ImageIcon size={16} className="text-gray-300" />}
                                                </div>
                                                {item.images?.length > 0 && (
                                                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-purple-700 text-white text-[10px] font-semibold rounded-full flex items-center justify-center ring-2 ring-white">
                                                        {item.images.length}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-[14px] font-semibold text-gray-900 truncate">{item.title}</p>
                                                <p className="text-[12px] text-gray-500 mt-0.5 tabular-nums">
                                                    {item.price ? `${Number(item.price).toLocaleString("tr-TR")} ₺` : "Fiyat belirtilmemiş"}
                                                    {item.district ? ` · ${item.district}` : ""}
                                                </p>
                                            </div>
                                            {/* bkz. VehicleListPage.jsx aynı desen — moderasyon
                                                onayı bekleyen/reddedilen kayıtlar sellera görünsün. */}
                                            {item.moderation_status && item.moderation_status !== "approved" && (
                                                <span className={`text-[11px] font-medium px-2 py-1 rounded-md flex-shrink-0 ${
                                                    item.moderation_status === "rejected" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"
                                                }`} title={item.moderation_status === "rejected" ? item.moderation_note : undefined}>
                                                    {item.moderation_status === "rejected" ? "Reddedildi" : "İncelemede"}
                                                </span>
                                            )}
                                            <select value={item.status}
                                                    onChange={e => handleStatusChange(item, e.target.value)}
                                                    aria-label="Durum"
                                                    className={`min-h-[32px] text-[12px] font-medium px-2.5 rounded-md border-0 outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-purple-300 ${STATUS_LABEL[item.status]?.cls || "bg-gray-100 text-gray-600"}`}>
                                                {Object.entries(STATUS_LABEL).map(([val, { label }]) => (
                                                    <option key={val} value={val}>{label}</option>
                                                ))}
                                            </select>
                                            <button onClick={() => setImageItem(item)} aria-label="Fotoğraflar"
                                                    className="w-8 h-8 flex items-center justify-center rounded-md text-gray-500 hover:text-purple-700 hover:bg-purple-50 transition-colors flex-shrink-0">
                                                <ImageIcon size={15} />
                                            </button>
                                            <button onClick={() => openEditForm(item)} aria-label="Düzenle"
                                                    className="w-8 h-8 flex items-center justify-center rounded-md text-gray-500 hover:text-purple-700 hover:bg-purple-50 transition-colors flex-shrink-0">
                                                <Edit2 size={15} />
                                            </button>
                                            <button onClick={() => handleDelete(item)} aria-label="Sil"
                                                    className="w-8 h-8 flex items-center justify-center rounded-md text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors flex-shrink-0">
                                                <Trash2 size={15} />
                                            </button>
                                            <OfferStatsButton item={item} accent="purple" />
                                        </div>
                                    ))}
                                    {hasMore && (
                                        <div className="p-3">
                                            <button onClick={() => fetchItems(false)}
                                                    className="w-full py-2.5 text-[12px] font-bold text-gray-500 hover:text-gray-800 border border-dashed border-gray-200 hover:border-gray-300 rounded transition-colors">
                                                Daha Fazla Yükle
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        </div>
                    }
                />
            </main>

            <Footer />

            {imageItem && (
                <ImageUploadModal
                    item={imageItem}
                    basePath="/my-portfolio"
                    onClose={() => setImageItem(null)}
                    onUpdate={imgs => setItems(prev => prev.map(i => i.id === imageItem.id ? { ...i, images: imgs } : i))}
                />
            )}
        </div>
    )
}