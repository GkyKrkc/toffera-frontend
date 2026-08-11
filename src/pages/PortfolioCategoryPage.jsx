import { useState, useEffect } from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import {
    Plus, Search, X, RefreshCw, Edit2, Trash2, Image as ImageIcon,
    ChevronRight, Package, AlertCircle,
} from "lucide-react"
import Header from "@/components/layout/Header"
import PanelHeader from "@/components/dashboard/PanelHeader"
import PortfolioSidebar from "@/components/portfolio/PortfolioSidebar"
import ImageUploadModal from "@/components/portfolio/ImageUploadModal"
import OfferStatsButton from "@/components/portfolio/OfferStatsButton"
import PageGrid from "@/components/layout/PageGrid"
import FormWidgets from "@/components/category/FormWidgets"
import { findCategoryBySlug } from "@/components/category/DynamicCategoryFields"
import { useToast } from "@/components/ui/Toast"
import api from "@/lib/axios"

const STATUS_LABEL = {
    available: { label: "Satışta", cls: "bg-green-100 text-green-700" },
    reserved:  { label: "Rezerve", cls: "bg-amber-100 text-amber-700" },
    sold:      { label: "Satıldı", cls: "bg-gray-100 text-gray-500" },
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
            api.get("/categories"),
            api.get("/my-portfolio/available-categories"),
        ]).then(([treeRes, availRes]) => {
            const avail = availRes.data.data || []
            const node = findCategoryBySlug(treeRes.data || [], categorySlug)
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
        <div className="min-h-screen bg-gray-200 font-sans text-gray-800 flex flex-col">
            <Header />

            <main className="max-w-[1200px] mx-auto w-full px-4 py-6 flex-1">

                <PanelHeader />

                {/* Breadcrumb + kategori başlığı — ÖNCEDEN PanelHeader'ın hemen
                    altında, kendi kabı olmadan (çıplak metin) duruyordu; üstteki
                    rozet satırıyla (Teklif/Kabul/Kota) görsel olarak birbirine
                    karışıyordu. Artık diğer sayfalardaki (ör. GenericDemandPage.jsx
                    başlık barı) desenle tutarlı, kendi beyaz kartında — net bir
                    ayrım çizgisi oluşuyor. */}
                <div className="bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden mb-6">
                    <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 px-4 pt-3">
                        <Link to="/portfolio" className="hover:text-purple-700 transition-colors">Portföy</Link>
                        <ChevronRight size={10} />
                        <span className="text-gray-700">{category?.name || groupNode?.name || "..."}</span>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 py-3">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <div className="w-7 h-7 bg-purple-50 rounded flex items-center justify-center text-purple-700 flex-shrink-0">
                                    <Package size={14} />
                                </div>
                                <h1 className="text-base font-bold text-gray-800">{category?.name || groupNode?.name || "Portföy"}</h1>
                            </div>
                            <p className="text-gray-400 text-xs font-medium">
                                {groupNode
                                    ? `Bu kategoriye bağlı tüm alt kategorilerdeki kayıtlar (${counts.total}).`
                                    : category
                                        ? category.limit === null
                                            ? "Sınırsız portföy ekleyebilirsiniz."
                                            : `${category.current}/${category.limit} kullanıldı.`
                                        : "Yükleniyor..."}
                            </p>
                        </div>
                        <button onClick={openAddForm} disabled={categoryLoading || limitReached}
                                className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded text-xs font-bold uppercase tracking-wider transition-all shadow-sm flex-shrink-0">
                            <Plus size={13} /> {limitReached ? "Limit Doldu" : "Yeni Ekle"}
                        </button>
                    </div>
                </div>

                <PageGrid
                    leftSpan={3}
                    centerSpan={category?.right_widgets?.length ? 8 : 12}
                    rightSpan={4}
                    wrapCenter={false}
                    right={category?.right_widgets?.length ? <FormWidgets widgets={category.right_widgets} /> : null}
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
                            <div className="bg-amber-50 border border-amber-200 rounded-sm p-4 flex items-start gap-2.5">
                                <AlertCircle size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
                                <p className="text-xs text-amber-800 font-medium leading-relaxed">
                                    Bu kategoriye erişiminiz yok ya da kategori bulunamadı. Sol menüden size tanımlı bir kategori seçin.
                                </p>
                            </div>
                        )}

                        {limitReached && (
                            <div className="bg-amber-50 border border-amber-200 rounded-sm p-4 flex items-start gap-2.5">
                                <AlertCircle size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
                                <p className="text-xs text-amber-800 font-medium leading-relaxed">
                                    Bu kategoride portföy limitinize ({category.limit}) ulaştınız. Yeni ekleyebilmek için mevcut bir kaydı silmeniz ya da üyelik planınızı yükseltmeniz gerekir.
                                </p>
                            </div>
                        )}

                        <div className="bg-white border border-gray-200 rounded-sm shadow-sm overflow-hidden">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-gray-200 bg-gray-50">
                                <div className="relative flex-1">
                                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input type="text" placeholder="Başlığa göre ara..."
                                           value={search} onChange={e => setSearch(e.target.value)}
                                           className="w-full pl-8 pr-8 py-2 bg-white border border-gray-200 rounded text-xs font-medium text-gray-700 outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-colors placeholder:text-gray-400" />
                                    {search && <button onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><X size={12} /></button>}
                                </div>
                                <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded border border-gray-200 flex-shrink-0 flex-wrap">
                                    {[
                                        { key: "", label: `Tümü (${counts.total})` },
                                        { key: "available", label: `Satışta (${counts.available})` },
                                        { key: "reserved", label: `Rezerve (${counts.reserved})` },
                                        { key: "sold", label: `Satıldı (${counts.sold})` },
                                    ].map(f => (
                                        <button key={f.key} onClick={() => setStatusFilter(f.key)}
                                                className={`px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-wider rounded transition-all whitespace-nowrap ${
                                                    statusFilter === f.key ? "bg-white text-purple-700 shadow-sm" : "text-gray-400 hover:text-gray-700"
                                                }`}>
                                            {f.label}
                                        </button>
                                    ))}
                                </div>
                                <button onClick={() => { fetchItems(true); fetchCounts() }} className="w-8 h-8 flex items-center justify-center rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors flex-shrink-0">
                                    <RefreshCw size={13} />
                                </button>
                            </div>

                            {itemsLoading && items.length === 0 ? (
                                <div className="p-4 space-y-2">
                                    {[1, 2, 3].map(i => <div key={i} className="h-14 bg-gray-100 rounded animate-pulse" />)}
                                </div>
                            ) : filtered.length === 0 ? (
                                <div className="text-center py-16 px-4">
                                    <div className="w-12 h-12 bg-purple-50 rounded flex items-center justify-center mx-auto mb-3 text-purple-300">
                                        <Package size={22} />
                                    </div>
                                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Kayıt Bulunamadı</p>
                                    <p className="text-[10px] text-gray-400 font-medium mt-1 mb-4">
                                        {search ? "Arama kriterlerinize uygun kayıt yok." : "Bu kategoride henüz portföyünüze bir şey eklemediniz."}
                                    </p>
                                    {!limitReached && (
                                        <button onClick={openAddForm}
                                                className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded text-xs font-bold uppercase tracking-wider transition-all">
                                            <Plus size={12} /> İlk Kaydı Ekle
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div>
                                    {filtered.map(item => (
                                        <div key={item.id} className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors">
                                            <div className="relative w-12 h-12 flex-shrink-0">
                                                <div className="w-12 h-12 rounded bg-gray-100 border border-gray-200 flex items-center justify-center overflow-hidden">
                                                    {item.images?.[0]?.url
                                                        ? <img src={item.images[0].url} alt="" className="w-full h-full object-cover" />
                                                        : <ImageIcon size={16} className="text-gray-300" />}
                                                </div>
                                                {item.images?.length > 0 && (
                                                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-purple-600 text-white text-[7px] font-bold rounded-full flex items-center justify-center">
                                                        {item.images.length}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs font-bold text-gray-800 truncate">{item.title}</p>
                                                <p className="text-[10px] text-gray-400 font-medium mt-0.5">
                                                    {item.price ? `${Number(item.price).toLocaleString("tr-TR")} TL` : "Fiyat belirtilmemiş"}
                                                    {item.district ? ` · ${item.district}` : ""}
                                                </p>
                                            </div>
                                            {/* bkz. VehicleListPage.jsx aynı desen — moderasyon
                                                onayı bekleyen/reddedilen kayıtlar sellera görünsün. */}
                                            {item.moderation_status && item.moderation_status !== "approved" && (
                                                <span className={`text-[8px] font-bold px-2 py-1 rounded border flex-shrink-0 ${
                                                    item.moderation_status === "rejected" ? "bg-red-50 text-red-600 border-red-100" : "bg-amber-50 text-amber-700 border-amber-100"
                                                }`} title={item.moderation_status === "rejected" ? item.moderation_note : undefined}>
                                                    {item.moderation_status === "rejected" ? "Reddedildi" : "İncelemede"}
                                                </span>
                                            )}
                                            <select value={item.status}
                                                    onChange={e => handleStatusChange(item, e.target.value)}
                                                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded border-0 outline-none cursor-pointer ${STATUS_LABEL[item.status]?.cls || "bg-gray-100 text-gray-600"}`}>
                                                {Object.entries(STATUS_LABEL).map(([val, { label }]) => (
                                                    <option key={val} value={val}>{label}</option>
                                                ))}
                                            </select>
                                            <button onClick={() => setImageItem(item)}
                                                    className="w-7 h-7 flex items-center justify-center rounded text-gray-400 hover:text-purple-600 hover:bg-purple-50 transition-colors flex-shrink-0">
                                                <ImageIcon size={13} />
                                            </button>
                                            <button onClick={() => openEditForm(item)}
                                                    className="w-7 h-7 flex items-center justify-center rounded text-gray-400 hover:text-purple-600 hover:bg-purple-50 transition-colors flex-shrink-0">
                                                <Edit2 size={13} />
                                            </button>
                                            <button onClick={() => handleDelete(item)}
                                                    className="w-7 h-7 flex items-center justify-center rounded text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors flex-shrink-0">
                                                <Trash2 size={13} />
                                            </button>
                                            <OfferStatsButton item={item} accent="purple" />
                                        </div>
                                    ))}
                                    {hasMore && (
                                        <div className="p-3">
                                            <button onClick={() => fetchItems(false)}
                                                    className="w-full py-2.5 text-[10px] font-bold text-gray-500 hover:text-gray-800 border border-dashed border-gray-200 hover:border-gray-300 rounded transition-colors">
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