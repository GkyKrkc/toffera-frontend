// ─────────────────────────────────────────────────────────────
// VitrinPage.jsx — "Anasayfa Vitrini" buradan taşındı.
// Onaylı (moderation_status=approved) öne çıkan portföy ilanlarını
// listeler; üstteki Kategori/İl/İlçe filtresiyle daraltılabilir.
// İlk açılışta filtre yok → tüm Türkiye geneli gösterilir (HomePage'deki
// talep filtresiyle aynı mantık — bkz. PortfolioController::featured()).
// Kart tasarımı ve detay modalı, eskiden HomePage'de olan vitrin
// bileşenleriyle birebir aynı (kullanıcı bu tasarımı onaylamıştı).
// ─────────────────────────────────────────────────────────────
import { useAuth } from "@/store/AuthContext"
import RadarButton from "@/components/radar/RadarButton.jsx"
import { useState, useEffect, useRef } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useTurkiyeLocation } from "@/hooks/useTurkiyeLocation"
import api from "@/lib/axios"
import { getCategories } from "@/lib/apiCache"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import Footer from "@/components/layout/Footer"
import ShareButtons from "@/components/ui/ShareButtons.jsx"
import PageGrid from "@/components/layout/PageGrid"
import FormWidgets from "@/components/category/FormWidgets"
import DynamicFilterPanel, { CollapsibleSection } from "@/components/category/DynamicFilterPanel"
import VehicleDamageMap from "@/components/category/VehicleDamageMap"
import { findCategoryBySlug, describeDynamicFieldValue } from "@/components/category/DynamicCategoryFields"
import { fieldIconComponent } from "@/components/category/fieldIcons.js"
import {
    User, MessageSquare, ShoppingBag, Package,
    ChevronRight, Heart, MapPin, X,
    LayoutGrid, List, Filter, Star, Phone, ShieldCheck, ChevronLeft,
    ChevronDown, ArrowLeft, Map as MapIcon,
} from 'lucide-react';

// Faz 5 (dinamik mimari yol haritası — Vitrin'i tam kategori-bağımsız yap):
// eskiden burada item.type === "gayrimenkul" ile SADECE 2 kategoriyi
// (vasita/gayrimenkul) tanıyan bir "isGayr" dalı vardı — başlık/konum/
// kategori adı/ikon hepsi bu ikisine göre hardcode'luydu, herhangi başka
// bir kategorinin (ör. Hayvancılık) portföy kaydı Vitrin'de YANLIŞ ya da
// eksik gösteriliyordu. Artık:
//   - title: HER kategoride artık zorunlu olan item.title (bkz. Faz 3
//     PortfolioCategoryFormPage/VehicleFormPage) — marka/model'e özel
//     bir fallback'e gerek kalmadı.
//   - location: features.il/ilce (flatten_key ile pek çok kategoride
//     zaten dolduruluyor, bkz. Faz 1/3) → yoksa district → yoksa "—".
//   - category/CategoryIcon: item.type (kök kategori slug'ı) categoryTree
//     içinde (bkz. VitrinPage state'i, GET /categories) aranıp gerçek
//     kategori adı + admin panelde tanımlı ikonu (bkz. fieldIcons.js,
//     CategoryTree.jsx'teki AYNI desen) kullanılıyor — kod değişikliği
//     olmadan yeni bir kategori otomatik doğru görünür.
function derivePortfolioDisplay(item, categoryTree = []) {
    const f = item.features || {}
    const title = item.title || "Portföy İlanı"
    const location = [f.ilce, f.il].filter(Boolean).join(", ") || item.district || "—"
    const price = item.price ? Number(item.price).toLocaleString("tr-TR") + " TL" : "Teklif ile"
    const categoryNode = findCategoryBySlug(categoryTree, item.type)
    const category = categoryNode?.name || item.type || "Portföy"
    const CategoryIcon = categoryNode?.icon ? fieldIconComponent(categoryNode.icon) : null
    return { title, location, price, category, CategoryIcon }
}

export default function VitrinPage() {
    const { isAgent } = useAuth() // uzman hesabı talep oluşturmaz (2026-10-15)
    usePageTitle("Vitrin")
    const navigate = useNavigate();
    const loc = useTurkiyeLocation();
    const [viewMode, setViewMode] = useState('grid');
    const [selectedItem, setSelectedItem] = useState(null);
    const [activeImageIndex, setActiveImageIndex] = useState(0);

    // 2026-09-30: /vitrin?ilan=ID — emlak haritasındaki popup'ın "İlanı incele"
    // linki (bkz. PropertyMapPage.jsx) ilanın detay modalını doğrudan açar.
    const [searchParams, setSearchParams] = useSearchParams();
    const deepLinkId = searchParams.get("ilan");
    useEffect(() => {
        if (!deepLinkId) return;
        api.get(`/portfolio/${deepLinkId}`)
            .then(r => { setSelectedItem({ ...r.data, cover_url: r.data.images?.[0]?.url }); setActiveImageIndex(0); })
            .catch(() => {});
    }, [deepLinkId]);
    const closeItem = () => {
        setSelectedItem(null);
        if (deepLinkId) setSearchParams(p => { p.delete("ilan"); return p; }, { replace: true });
    };

    const [portfolioItems, setPortfolioItems] = useState([]);
    const [portfolioLoading, setPortfolioLoading] = useState(true);
    const [selectedType, setSelectedType] = useState("");

    // Faz 4 (dinamik mimari yol haritası — otomatik filtre sistemi):
    // Kategori (vasita/gayrimenkul) seçilince altındaki YAPRAK
    // kategoriler burada listelenir ("Alt Kategori" seçici) — bir yaprak
    // seçildiğinde o kategorinin filterable=true alanları (bkz. admin
    // FormBuilderCanvas.jsx) DynamicFilterPanel ile otomatik gösterilir.
    // Kategori/İl/İlçe'nin AKSİNE bunlar "Filtrele" butonuna basılmadan
    // uygulanmaz — mevcut sayfanın kurulu UX deseniyle tutarlı.
    const [categoryTree, setCategoryTree] = useState([]);
    const [selectedLeafSlug, setSelectedLeafSlug] = useState("");
    const [filterSchema, setFilterSchema] = useState([]);
    const [filterValues, setFilterValues] = useState({});

    useEffect(() => {
        getCategories().then(data => setCategoryTree(data || [])).catch(() => {});
    }, []);

    // selectedType'ın (vasita/gayrimenkul) altındaki TÜM yaprak kategoriler
    // — çok seviyeli olabilir (ör. Vasıta > 2. El Araç > Otomobil).
    const subcategories = (() => {
        if (!selectedType) return []
        const root = findCategoryBySlug(categoryTree, selectedType)
        if (!root) return []
        const leaves = []
        const walk = (node) => {
            if (!node.children?.length) { leaves.push(node); return }
            node.children.forEach(walk)
        }
        walk(root)
        return leaves
    })()

    useEffect(() => {
        setSelectedLeafSlug("")
        setFilterSchema([])
        setFilterValues({})
    }, [selectedType])

    useEffect(() => {
        if (!selectedLeafSlug) { setFilterSchema([]); setFilterValues({}); return }
        api.get(`/categories/${selectedLeafSlug}/filters`, { params: { side: "agent" } })
            .then(r => setFilterSchema(r.data || []))
            .catch(() => setFilterSchema([]))
    }, [selectedLeafSlug])

    // Kategoriden BAĞIMSIZ, admin panelden bu sayfaya (page_key="vitrin")
    // bağlanan sol/orta/sağ widget'lar — bkz. backend Widget::PAGE_KEYS,
    // GET /page-widgets/{pageKey}. Hiç widget bağlanmamışsa diziler boş
    // kalır, PageGrid ilgili kolonu hiç render etmez (bkz. aşağıdaki
    // kullanım) — sayfa görsel olarak eskisi gibi kalır.
    const [pageWidgets, setPageWidgets] = useState({ left_widgets: [], middle_widgets: [], right_widgets: [] });
    // Layout shift önleme: pageWidgets sonucu gelene kadar grid'in nihai
    // şeklini (left/right kolon var mı, centerSpan 8 mi 12 mi) HİÇ commit
    // etmiyoruz — aksi halde sayfa önce widget'sız (tam genişlik) boyanıp
    // istek dönünce aniden daralıyordu ("içerik sıçraması"). İstek küçük/
    // hızlı olduğu için (admin'in bu sayfaya bağladığı widget listesi) ek
    // gecikme göz ardı edilebilir düzeyde; buna karşılık grid TEK seferde,
    // doğru şekliyle boyanıyor.
    const [pageWidgetsLoaded, setPageWidgetsLoaded] = useState(false);

    useEffect(() => {
        api.get("/page-widgets/vitrin", { params: { side: "customer" } })
            .then(r => setPageWidgets({
                left_widgets: r.data.left_widgets || [],
                middle_widgets: r.data.middle_widgets || [],
                right_widgets: r.data.right_widgets || [],
            }))
            .catch(() => {})
            .finally(() => setPageWidgetsLoaded(true));
    }, []);

    const fetchPortfolio = (params = {}) => {
        setPortfolioLoading(true);
        api.get("/portfolio/featured", { params: { limit: 24, ...params } })
            .then(r => setPortfolioItems(r.data || []))
            .catch(() => setPortfolioItems([]))
            .finally(() => setPortfolioLoading(false));
    };

    // İlk açılış: filtre yok → tüm Türkiye geneli.
    useEffect(() => {
        fetchPortfolio();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Radar (2. aşama, 2026-10-16): "Filtrele" ile UYGULANAN seçim takip edilir.
    const [appliedFilter, setAppliedFilter] = useState({});
    const handleFilterClick = () => {
        const params = {};
        if (selectedType) params.type = selectedType;
        if (loc.selectedProvince?.name) params.il = loc.selectedProvince.name;
        if (loc.selectedDistrict?.name) params.ilce = loc.selectedDistrict.name;
        if (selectedLeafSlug) params.category = selectedLeafSlug;
        if (Object.keys(filterValues).length > 0) params.filters = filterValues;
        setAppliedFilter(params);
        fetchPortfolio(params);
    };

    // bkz. dosya başı pageWidgetsLoaded notu — grid şekli netleşene kadar
    // sadece Header + spinner (VehicleFormPage.jsx/PortfolioCategoryFormPage.jsx
    // ile AYNI, yerleşik yükleniyor deseni).
    if (!pageWidgetsLoaded) {
        return (
            <div className="min-h-screen flex flex-col">
                <Header />
                <div className="flex items-center justify-center flex-1">
                    <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

            <Header onLogoClick={() => setSelectedItem(null)} />

            <div className="flex flex-col flex-1 w-full">
                <main className={`max-w-[1200px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>

                    <button
                        onClick={() => navigate("/")}
                        className="inline-flex items-center gap-1.5 min-h-[32px] text-[12px] font-medium text-gray-500 hover:text-gray-900 transition-colors mb-3"
                    >
                        <ArrowLeft size={14} /> Taleplere dön
                    </button>

                    {/* Sol/orta/sağ widget kolonları — bkz. Widget::PAGE_KEYS
                        "vitrin", admin panelde Sayfa Widget Yerleşimi. Hiç
                        widget bağlanmamışsa left/right null geçilir, PageGrid
                        o kolonu hiç render etmez — sayfa eskisi gibi tam
                        genişlik kalır. */}
                    <PageGrid
                        left={pageWidgets.left_widgets.length ? <FormWidgets widgets={pageWidgets.left_widgets} /> : null}
                        right={pageWidgets.right_widgets.length ? <FormWidgets widgets={pageWidgets.right_widgets} /> : null}
                        centerSpan={pageWidgets.right_widgets.length ? 8 : 12}
                        wrapCenter={false}
                        center={
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                                {/* SOL: FİLTRE SIDEBAR — 2026-08-23, Gökay: referans (sahibinden
                                    tarzı) sol filtre paneli — "araç için filtre alanına sol
                                    tarafa bunlardan bırakabiliriz". Eskiden Kategori/Alt Kategori/
                                    İl/İlçe tek yatay bar'daydı; artık CityDemandsPage/MarketPage
                                    İLE AYNI desende, sol sabit kartta, katlanabilir bölümler
                                    (CollapsibleSection) halinde. */}
                                <div className="lg:col-span-3">
                                    <div className="bg-white rounded-lg shadow-sm p-4">
                                        <CollapsibleSection title="Kategori">
                                            <div className="flex flex-col gap-2">
                                                <select
                                                    value={selectedType}
                                                    onChange={e => setSelectedType(e.target.value)}
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-[13px] outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer text-gray-800">
                                                    <option value="">Tüm Kategoriler</option>
                                                    {categoryTree.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                                                </select>
                                                {/* Faz 4 — bkz. dosya başı state notu: seçilen kök
                                                    kategorinin altındaki yaprak kategoriler; biri
                                                    seçilince aşağıda o kategoriye özel detaylı
                                                    filtreler (DynamicFilterPanel) görünür. */}
                                                <select
                                                    value={selectedLeafSlug}
                                                    disabled={!selectedType || subcategories.length === 0}
                                                    onChange={e => setSelectedLeafSlug(e.target.value)}
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-[13px] outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed text-gray-800">
                                                    <option value="">Tüm Alt Kategoriler</option>
                                                    {subcategories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                                                </select>
                                            </div>
                                        </CollapsibleSection>

                                        <CollapsibleSection title="Konum">
                                            <div className="flex flex-col gap-2">
                                                <select
                                                    value={loc.selectedProvince?.id || ""}
                                                    onChange={e => {
                                                        const p = loc.provinces.find(p => p.id === Number(e.target.value));
                                                        loc.setSelectedProvince(p || null);
                                                    }}
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-[13px] outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer text-gray-800">
                                                    <option value="">{loc.loadingProv ? "Yükleniyor..." : "Tüm İller"}</option>
                                                    {loc.provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                                </select>
                                                <select
                                                    value={loc.selectedDistrict?.id || ""}
                                                    disabled={!loc.selectedProvince}
                                                    onChange={e => {
                                                        const d = loc.districts.find(d => d.id === Number(e.target.value));
                                                        loc.setSelectedDistrict(d || null);
                                                    }}
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-[13px] outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed text-gray-800">
                                                    <option value="">{loc.loadingDist ? "Yükleniyor..." : "Tüm İlçeler"}</option>
                                                    {loc.districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                                </select>
                                            </div>
                                        </CollapsibleSection>

                                        {/* Faz 4 — sadece bir Alt Kategori seçilip o kategoride
                                            filterable=true alan varsa görünür (bkz. state notu).
                                            Kendi bölüm başlıklarını (field.section) gösteriyor,
                                            bordered={false} ile aynı kartın içinde gömülü. */}
                                        {filterSchema.length > 0 && (
                                            <DynamicFilterPanel schema={filterSchema} values={filterValues} onChange={setFilterValues} bordered={false} className="p-0" />
                                        )}
                                    </div>

                                    <button
                                        onClick={handleFilterClick}
                                        className="w-full mt-3 flex items-center justify-center gap-1.5 min-h-[44px] bg-purple-700 hover:bg-purple-800 text-white px-4 rounded-lg text-[14px] font-semibold transition-colors shadow-sm"
                                    >
                                        <Filter size={14} /> Filtrele
                                    </button>
                                </div>

                                {/* SAĞ: VİTRİN */}
                                <div className="lg:col-span-9 min-w-0">
                                    {pageWidgets.middle_widgets.length > 0 && (
                                        <div className="flex flex-col gap-4 mb-6">
                                            <FormWidgets widgets={pageWidgets.middle_widgets} />
                                        </div>
                                    )}

                                    {/* 2026-09-30: başlık kartı — Pazaryeri/Şehir sayfalarıyla aynı dil;
                                        "Haritada gör" → harita sayfasının ilan modu (MapPage). */}
                                    <div className="bg-white rounded-lg shadow-sm p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <h1 className="text-[20px] font-semibold text-gray-900">Vitrin</h1>
                                            <p className="text-[13px] text-gray-500 mt-0.5 flex items-center gap-1.5">
                                                <MapPin size={13} className="text-gray-400" aria-hidden="true" />
                                                {loc.selectedProvince ? `${loc.selectedDistrict?.name ? loc.selectedDistrict.name + ", " : ""}${loc.selectedProvince.name}` : "Tüm Türkiye"}
                                                {!portfolioLoading && <span className="text-gray-400">· {portfolioItems.length} ilan</span>}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {/* Alıcı: bu seçime uyan yeni ilan çıkınca haber al (uzmana gösterilmez). */}
                                            {!isAgent && (
                                                <RadarButton compact criteria={{ target: "listings", il: appliedFilter.il, ilce: appliedFilter.ilce, category_slug: appliedFilter.category || appliedFilter.type, filters: appliedFilter.filters }} />
                                            )}
                                            <button type="button" onClick={() => navigate("/harita?mod=ilan")}
                                                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-md border border-gray-300 hover:border-gray-400 text-[13px] font-medium text-gray-700 hover:text-gray-900 transition-colors">
                                                <MapIcon size={14} aria-hidden="true" /> Haritada gör
                                            </button>
                                            <div className="flex items-center bg-gray-100 rounded-md p-0.5" role="group" aria-label="Görünüm">
                                                <button type="button" onClick={() => setViewMode('grid')} aria-label="Izgara görünümü" aria-pressed={viewMode === 'grid'}
                                                        className={`w-8 h-8 rounded flex items-center justify-center transition-colors ${viewMode === 'grid' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
                                                    <LayoutGrid size={15} />
                                                </button>
                                                <button type="button" onClick={() => setViewMode('list')} aria-label="Liste görünümü" aria-pressed={viewMode === 'list'}
                                                        className={`w-8 h-8 rounded flex items-center justify-center transition-colors ${viewMode === 'list' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}>
                                                    <List size={15} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                <div className={viewMode === 'grid' ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3" : "flex flex-col gap-3"}>
                                    {portfolioLoading ? (
                                        [...Array(12)].map((_, i) => (
                                            <div key={i} className={`bg-white rounded-lg shadow-sm overflow-hidden animate-pulse ${viewMode === 'grid' ? 'h-56' : 'h-32'}`}><div className={`bg-gray-100 ${viewMode === 'grid' ? 'h-32' : 'h-full w-56'}`} /></div>
                                        ))
                                    ) : portfolioItems.length === 0 ? (
                                        <div className="col-span-full flex flex-col items-center justify-center py-16 px-4 text-center bg-white rounded-lg shadow-sm">
                                            <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3"><ShoppingBag size={22} className="text-gray-400" /></div>
                                            <p className="text-[14px] font-semibold text-gray-900">Bu filtrelere uyan ilan yok</p>
                                            <p className="text-[13px] text-gray-500 mt-1">Farklı bir il, ilçe ya da kategori deneyin.</p>
                                        </div>
                                    ) : portfolioItems.map((item) => {
                                        const { title, location, price, category, CategoryIcon } = derivePortfolioDisplay(item, categoryTree)
                                        return (
                                            <div
                                                key={item.id}
                                                onClick={() => {
                                                    setSelectedItem(item);
                                                    setActiveImageIndex(0);
                                                    // Liste endpoint'i (/portfolio/featured) yalnızca cover_url döndürüyor.
                                                    // Modal'da diğer fotoğrafların gözükmesi için ilanın tam detayını
                                                    // ayrıca çekip selectedItem'ı güncelliyoruz.
                                                    api.get(`/portfolio/${item.id}`)
                                                        .then(r => setSelectedItem(prev => (prev && prev.id === item.id ? { ...prev, ...r.data } : prev)))
                                                        .catch(err => console.error("Portföy detay isteği başarısız:", err.response?.status, err.response?.data || err.message));
                                                }}
                                                role="button" tabIndex={0}
                                                onKeyDown={e => { if (e.key === "Enter") e.currentTarget.click() }}
                                                className={`bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow overflow-hidden flex group cursor-pointer relative focus-visible:outline-2 focus-visible:outline-purple-600 ${viewMode === 'grid' ? 'flex-col' : 'flex-col sm:flex-row'}`}
                                            >

                                                <div className={`bg-gray-100 relative overflow-hidden flex-shrink-0 ${viewMode === 'grid' ? 'w-full aspect-[4/3]' : 'w-full sm:w-56 h-40 sm:h-36'}`}>
                                                    {item.cover_url ? (
                                                        <img src={item.cover_url} alt={title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center bg-gray-100">
                                                            {CategoryIcon ? <CategoryIcon size={24} className="text-gray-300" /> : <Package size={24} className="text-gray-300" />}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className={`p-3 flex flex-1 ${viewMode === 'grid' ? 'flex-col' : 'flex-col sm:flex-row sm:items-center'}`}>
                                                    <div className={`${viewMode === 'grid' ? '' : 'flex-1 pr-4'}`}>
                                                        <h3 className={`text-[13px] text-gray-900 font-medium leading-snug mb-1.5 ${viewMode === 'grid' ? 'line-clamp-2' : 'line-clamp-2 sm:text-[15px] sm:font-semibold'}`}>
                                                            {title}
                                                        </h3>
                                                    </div>

                                                    <div className={`${viewMode === 'grid' ? 'mt-auto' : 'sm:text-right mt-2 sm:mt-0 flex flex-row sm:flex-col justify-between items-center sm:items-end'}`}>
                                                        <p className={`text-gray-900 font-semibold tabular-nums ${viewMode === 'grid' ? 'text-[15px] mb-1' : 'text-lg sm:mb-2'}`}>{price}</p>
                                                        <div className={`flex items-center text-gray-500 gap-1 text-[12px]`}>
                                                            <MapPin size={12} className="text-gray-400 flex-shrink-0" />
                                                            <span className="truncate">{location}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                                </div>
                            </div>
                        }
                    />
                </main>
            </div>

            {/* İLAN DETAY MODAL */}
            {selectedItem && (() => {
                const { title, location, price, category, CategoryIcon } = derivePortfolioDisplay(selectedItem, categoryTree)
                const gallery = selectedItem.images?.length
                    ? selectedItem.images
                    : (selectedItem.cover_url ? [{ id: "cover", url: selectedItem.cover_url }] : [])
                const activeImg = gallery[activeImageIndex]?.url || gallery[0]?.url
                const goToPrevImage = () => setActiveImageIndex(prev => (prev === 0 ? gallery.length - 1 : prev - 1))
                const goToNextImage = () => setActiveImageIndex(prev => (prev === gallery.length - 1 ? 0 : prev + 1))

                return (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
                        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeItem}></div>
                        <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col md:flex-row z-10">
                            <button onClick={closeItem} aria-label="Kapat" className="absolute top-3 right-3 z-20 bg-black/50 text-white hover:bg-red-500 rounded-full p-1.5 transition-colors"><X size={20} /></button>

                            {/* Sol: Fotoğraf Galerisi */}
                            <div className="w-full md:w-[55%] bg-gray-100 flex flex-col h-64 md:h-[520px] border-r border-gray-200">
                                <div className="relative flex-1 min-h-0 bg-black group/slider">
                                    {activeImg ? (
                                        <img src={activeImg} alt={title} className="w-full h-full object-contain transition-all duration-300" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-gray-900">
                                            {CategoryIcon ? <CategoryIcon size={40} className="text-gray-600" /> : <Package size={40} className="text-gray-600" />}
                                        </div>
                                    )}
                                    {gallery.length > 1 && (
                                        <>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); goToPrevImage(); }}
                                                className="absolute left-3 top-1/2 -translate-y-1/2 bg-white/30 hover:bg-white p-1.5 rounded-full text-black opacity-0 group-hover/slider:opacity-100 transition-all shadow-md"><ChevronLeft size={20}/></button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); goToNextImage(); }}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 bg-white/30 hover:bg-white p-1.5 rounded-full text-black opacity-0 group-hover/slider:opacity-100 transition-all shadow-md"><ChevronRight size={20}/></button>
                                        </>
                                    )}
                                </div>
                                {gallery.length > 1 && (
                                    <div className="flex-shrink-0 flex gap-2 p-2 overflow-x-auto hide-scrollbar bg-gray-200 border-t border-gray-300">
                                        {gallery.slice(0, 8).map((img, i) => (
                                            <img
                                                key={img.id ?? i}
                                                onClick={() => setActiveImageIndex(i)}
                                                src={img.url}
                                                className={`flex-shrink-0 w-12 h-12 object-cover rounded-lg cursor-pointer border-2 transition-all duration-200 ${activeImageIndex === i ? 'border-purple-600 scale-105' : 'border-transparent hover:border-gray-400 opacity-70 hover:opacity-100'}`}
                                                alt={`thumbnail-${i}`}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Sağ: İlan Detayları — 2026-09-30: sabit/sahte bilgiler
                                ("124 favori", "38 kişi inceliyor", her ilanda "İkinci El /
                                Mülk Sahibi / Bugün") ve hiçbir şey yapmayan butonlar
                                (indirim, mesaj, telefon, favori) kaldırıldı. Özellikler
                                ilanın kendi kategori formundan (agent_schema) geliyor. */}
                            <div className="w-full md:w-[45%] flex flex-col bg-white md:h-[520px] overflow-hidden">
                                <div className="p-5 flex-1 flex flex-col min-h-0 overflow-y-auto">
                                    <span className="self-start text-[12px] font-medium text-gray-700 bg-gray-100 rounded-md px-2 py-0.5 mb-2">{selectedItem.category_name || category}</span>
                                    <h2 className="text-[18px] font-semibold text-gray-900 leading-snug pr-8">{title}</h2>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-gray-500 mt-1.5">
                                        {location && <span className="flex items-center gap-1"><MapPin size={12} className="text-gray-400" />{location}</span>}
                                        <span className="tabular-nums">İlan no {selectedItem.id}</span>
                                        {selectedItem.created_at && <span>{new Date(selectedItem.created_at).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</span>}
                                    </div>
                                    <ShareButtons className="mt-2 -ml-1.5" url={`${window.location.origin}/vitrin?ilan=${selectedItem.id}`}
                                                  title={`${title} — Teklif Meydanı Vitrin`} />

                                    <p className="text-[24px] font-semibold text-gray-900 tabular-nums mt-3 mb-4">{price}</p>

                                    {(() => {
                                        const specs = (selectedItem.agent_schema || [])
                                            .filter(f => f.key !== "konum")
                                            .map(f => {
                                                const raw = (selectedItem.features || {})[f.key]
                                                if (f.type === "toggle") return raw ? { label: f.label, value: "Evet" } : null
                                                const value = describeDynamicFieldValue(f, raw)
                                                return value ? { label: f.label, value } : null
                                            })
                                            .filter(Boolean)
                                        if (!specs.length) return null
                                        return (
                                            <dl className="grid grid-cols-2 gap-2 mb-4">
                                                {specs.map(sp => (
                                                    <div key={sp.label} className="bg-gray-50 rounded-md px-3 py-2">
                                                        <dt className="text-[11px] text-gray-500">{sp.label}</dt>
                                                        <dd className="text-[13px] font-semibold text-gray-900 mt-0.5 break-words">{sp.value}</dd>
                                                    </div>
                                                ))}
                                            </dl>
                                        )
                                    })()}

                                    {selectedItem.description && (
                                        <div className="mb-4">
                                            <h3 className="text-[13px] font-semibold text-gray-900 mb-1">Açıklama</h3>
                                            <p className="text-[13px] text-gray-700 leading-relaxed whitespace-pre-line">{selectedItem.description}</p>
                                        </div>
                                    )}

                                    {(selectedItem.component_schema || [])
                                        .filter(f => f.display_mode === "visual_car" && f.key)
                                        .map(f => (
                                            <div key={f.key} className="mb-4">
                                                <h3 className="text-[13px] font-semibold text-gray-900 mb-1.5">{f.label || "Hasar durumu"}</h3>
                                                <VehicleDamageMap
                                                    parts={f.parts || []}
                                                    statuses={f.statuses || []}
                                                    value={(selectedItem.features || {})[f.key] || {}}
                                                    onSet={() => {}}
                                                    readOnly
                                                />
                                            </div>
                                        ))}

                                    <div className="mt-auto flex items-center gap-3 bg-gray-50 rounded-lg p-3">
                                        <div className="w-9 h-9 bg-gray-200 rounded-full flex items-center justify-center text-gray-700 font-semibold text-[12px] flex-shrink-0">
                                            {(selectedItem.agent_name || "TM").split(" ").map(w => w[0]).slice(0, 2).join("").toLocaleUpperCase("tr-TR")}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-semibold text-gray-900 text-[13px] truncate">{selectedItem.agent_name || "Onaylı satıcı"}</p>
                                            <p className="text-[12px] text-green-700 flex items-center gap-1"><ShieldCheck size={12} /> Onaylı satıcı · moderasyondan geçmiş ilan</p>
                                        </div>
                                    </div>
                                </div>
                                {/* Uzman hesabı talep oluşturmaz (2026-10-15). */}
                                {!isAgent && <div className="p-4 border-t border-gray-100 shrink-0">
                                    <button type="button"
                                            onClick={() => navigate(selectedItem.category_slug ? `/demands/create/${selectedItem.category_slug}` : "/demands/create/gayrimenkul")}
                                            className="w-full min-h-[44px] bg-purple-700 hover:bg-purple-800 text-white rounded-lg font-semibold text-[14px] transition-colors">
                                        Buna benzer bir talep oluştur
                                    </button>
                                    <p className="text-[12px] text-gray-500 text-center mt-2">Talebinizi oluşturun; bu satıcı dahil onaylı satıcılar size teklif göndersin.</p>
                                </div>}
                            </div>
                        </div>
                    </div>
                )
            })()}

            <Footer />
        </div>
    );
}
