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
import { VitrinPromoWidget } from "@/components/widgets/Placed.jsx"
import RadarButton from "@/components/radar/RadarButton.jsx"
import { useState, useEffect, useRef } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import SellerIdentityCard, { sellerKindLabel } from "@/components/market/SellerIdentityCard.jsx"
import { useTurkiyeLocation } from "@/hooks/useTurkiyeLocation"
import api from "@/lib/axios"
import { sampleImage } from "@/lib/sampleImages"
import { getCategories } from "@/lib/apiCache"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import { usePageTitle } from "@/hooks/usePageTitle"
import Footer from "@/components/layout/Footer"
import ShareButtons from "@/components/ui/ShareButtons.jsx"
import PageGrid from "@/components/layout/PageGrid"
import WidgetShell from "@/components/widgets/WidgetShell.jsx"
import PageStrip, { stripButtonClass } from "@/components/layout/PageStrip.jsx"
import { SpecRow, Card, Gallery } from "@/components/market/DetailParts.jsx"
import ConversationPanel from "@/components/messages/ConversationPanel.jsx"
import { DepositSummary } from "@/components/market/DepositFields.jsx"
import ListingBidBox from "@/components/market/ListingBidBox.jsx"
import ListingQr from "@/components/market/ListingQr.jsx"
import FormWidgets from "@/components/category/FormWidgets"
import DynamicFilterPanel, { CollapsibleSection } from "@/components/category/DynamicFilterPanel"
import VehicleDamageMap from "@/components/category/VehicleDamageMap"
import { findCategoryBySlug, describeDynamicFieldValue } from "@/components/category/DynamicCategoryFields"
import { fieldIconComponent } from "@/components/category/fieldIcons.js"
import {
    User, MessageSquare, ShoppingBag, Package, Timer,
    ChevronRight, Heart, MapPin, X,
    LayoutGrid, List, Filter, Star, Phone, ChevronLeft,
    ChevronDown, ArrowLeft, Map as MapIcon, Camera, Calendar, Hash, FileText, ListChecks, Car,
    Store,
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

// temsili görseller: bkz. lib/sampleImages.js

// 2026-11-17, Gökay (ekli tasarım örneği): kartta tarih etiketi — "Bugün", "Dün", "12 Kas".
function shortDate(iso) {
    if (!iso) return ""
    const d = new Date(iso), now = new Date()
    const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
    const diff = Math.round((day(now) - day(d)) / 86400000)
    if (diff === 0) return "Bugün"
    if (diff === 1) return "Dün"
    return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" })
}

export default function VitrinPage() {
    const { isAgent, isAuthenticated } = useAuth() // uzman hesabı talep oluşturmaz (2026-10-15)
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

    // 2026-11-13: ?kategori=<slug> (anasayfa W65 "Tüm Satış İlanları") — ağaç gelince
    // kök → Kategori, yaprak → Kategori + Alt Kategori olarak seçilip liste süzülür.
    // Ara seviye (yaprak olmayan alt kategori) Vitrin'de süzülemediği için kökü seçer.
    const initialKat = searchParams.get("kategori");
    const pendingLeaf = useRef(null);
    useEffect(() => {
        getCategories().then(data => {
            const tree = data || [];
            setCategoryTree(tree);
            if (!initialKat) return;
            const path = (function walk(nodes, acc) {
                for (const n of nodes || []) {
                    const p = [...acc, n];
                    if (n.slug === initialKat) return p;
                    const hit = walk(n.children, p);
                    if (hit) return hit;
                }
                return null;
            })(tree, []);
            if (!path) { fetchPortfolio(); return; }
            const root = path[0], node = path[path.length - 1];
            const leaf = path.length > 1 && !node.children?.length ? node.slug : "";
            pendingLeaf.current = leaf;
            setSelectedType(root.slug);
            const params = { type: root.slug, ...(leaf ? { category: leaf } : {}) };
            setAppliedFilter(params);
            fetchPortfolio(params);
        }).catch(() => { if (initialKat) fetchPortfolio(); });
        // eslint-disable-next-line react-hooks/exhaustive-deps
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
        setSelectedLeafSlug(pendingLeaf.current || "")
        pendingLeaf.current = null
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
        if (initialKat) return; // ?kategori= varsa ilk çekim ağaç gelince (yukarıda)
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
                <main className={`max-w-site mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>


                    {/* Sol/orta/sağ widget kolonları — bkz. Widget::PAGE_KEYS
                        "vitrin", admin panelde Sayfa Widget Yerleşimi. Hiç
                        widget bağlanmamışsa left/right null geçilir, PageGrid
                        o kolonu hiç render etmez — sayfa eskisi gibi tam
                        genişlik kalır. */}
                    {selectedItem ? (
                        <VitrinDetail item={selectedItem} categoryTree={categoryTree} isAgent={isAgent} isAuthenticated={isAuthenticated} navigate={navigate}
                                      activeImageIndex={activeImageIndex} setActiveImageIndex={setActiveImageIndex} onBack={closeItem} />
                    ) : (
                    <PageGrid
                        left={pageWidgets.left_widgets.length ? <FormWidgets widgets={pageWidgets.left_widgets} /> : null}
                        right={pageWidgets.right_widgets.length ? <FormWidgets widgets={pageWidgets.right_widgets} /> : null}
                        centerSpan={pageWidgets.right_widgets.length ? 8 : 12}
                        wrapCenter={false}
                        center={
                            <>
                            {/* 2026-11-27, Gökay: talep sayfasıyla (market/:id) aynı dil — gri çizgili üst şerit:
                                solda geri dön + başlık/konum/sayı, sağda radar, harita ve görünüm. */}
                            <PageStrip onBack={() => navigate(-1)} title="Vitrin"
                                       subtitle={<>
                                           <MapPin size={12} className="text-purple-700 shrink-0" aria-hidden="true" />
                                           {loc.selectedProvince ? `${loc.selectedDistrict?.name ? loc.selectedDistrict.name + ", " : ""}${loc.selectedProvince.name}` : "Tüm Türkiye"}
                                           {!portfolioLoading && <span className="text-gray-500">· {portfolioItems.length} ilan</span>}
                                       </>}>
                                {/* Alıcı: bu seçime uyan yeni ilan çıkınca haber al (uzmana gösterilmez). */}
                                {!isAgent && (
                                    <RadarButton compact criteria={{ target: "listings", il: appliedFilter.il, ilce: appliedFilter.ilce, category_slug: appliedFilter.category || appliedFilter.type, filters: appliedFilter.filters }} />
                                )}
                                <button type="button" onClick={() => navigate("/harita?mod=ilan")} className={stripButtonClass}>
                                    <MapIcon size={14} aria-hidden="true" /> Haritada gör
                                </button>
                                <div className="flex items-center bg-white border border-gray-300 rounded-md p-0.5" role="group" aria-label="Görünüm">
                                    <button type="button" onClick={() => setViewMode('grid')} aria-label="Izgara görünümü" aria-pressed={viewMode === 'grid'}
                                            className={`w-8 h-7 rounded flex items-center justify-center transition-colors ${viewMode === 'grid' ? 'bg-ink text-brand' : 'text-gray-500 hover:text-gray-800'}`}>
                                        <LayoutGrid size={14} />
                                    </button>
                                    <button type="button" onClick={() => setViewMode('list')} aria-label="Liste görünümü" aria-pressed={viewMode === 'list'}
                                            className={`w-8 h-7 rounded flex items-center justify-center transition-colors ${viewMode === 'list' ? 'bg-ink text-brand' : 'text-gray-500 hover:text-gray-800'}`}>
                                        <List size={14} />
                                    </button>
                                </div>
                            </PageStrip>
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                                {/* SOL: FİLTRE SIDEBAR — 2026-08-23, Gökay: referans (sahibinden
                                    tarzı) sol filtre paneli — "araç için filtre alanına sol
                                    tarafa bunlardan bırakabiliriz". Eskiden Kategori/Alt Kategori/
                                    İl/İlçe tek yatay bar'daydı; artık CityDemandsPage/MarketPage
                                    İLE AYNI desende, sol sabit kartta, katlanabilir bölümler
                                    (CollapsibleSection) halinde. */}
                                <div className="lg:col-span-3 space-y-3 lg:sticky lg:top-4 self-start">
                                    <WidgetShell icon={Filter} tone="slate" title="Filtrele" headingLevel="h2">
                                        <CollapsibleSection title="Kategori">
                                            <div className="flex flex-col gap-2">
                                                <select aria-label="Kategori"
                                                    value={selectedType}
                                                    onChange={e => setSelectedType(e.target.value)}
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer text-gray-800">
                                                    <option value="">Tüm Kategoriler</option>
                                                    {categoryTree.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                                                </select>
                                                {/* Faz 4 — bkz. dosya başı state notu: seçilen kök
                                                    kategorinin altındaki yaprak kategoriler; biri
                                                    seçilince aşağıda o kategoriye özel detaylı
                                                    filtreler (DynamicFilterPanel) görünür. */}
                                                <select aria-label="Alt kategori"
                                                    value={selectedLeafSlug}
                                                    disabled={!selectedType || subcategories.length === 0}
                                                    onChange={e => setSelectedLeafSlug(e.target.value)}
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed text-gray-800">
                                                    <option value="">Tüm Alt Kategoriler</option>
                                                    {subcategories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                                                </select>
                                            </div>
                                        </CollapsibleSection>

                                        <CollapsibleSection title="Konum">
                                            <div className="flex flex-col gap-2">
                                                <select aria-label="İl"
                                                    value={loc.selectedProvince?.id || ""}
                                                    onChange={e => {
                                                        const p = loc.provinces.find(p => p.id === Number(e.target.value));
                                                        loc.setSelectedProvince(p || null);
                                                    }}
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer text-gray-800">
                                                    <option value="">{loc.loadingProv ? "Yükleniyor..." : "Tüm İller"}</option>
                                                    {loc.provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                                </select>
                                                <select aria-label="İlçe"
                                                    value={loc.selectedDistrict?.id || ""}
                                                    disabled={!loc.selectedProvince}
                                                    onChange={e => {
                                                        const d = loc.districts.find(d => d.id === Number(e.target.value));
                                                        loc.setSelectedDistrict(d || null);
                                                    }}
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed text-gray-800">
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
                                        <button
                                            onClick={handleFilterClick}
                                            className="w-full mt-3 flex items-center justify-center gap-1.5 min-h-[42px] bg-brand hover:bg-brand-hover text-ink px-4 rounded-lg text-emph font-semibold transition-colors shadow-sm"
                                        >
                                            <Filter size={14} /> Filtrele
                                        </button>
                                    </WidgetShell>
                                    {/* 2026-11-17: W30 satıcıya Vitrin'e çık çağrısı. */}
                                    {isAgent && <VitrinPromoWidget />}
                                </div>

                                {/* SAĞ: VİTRİN */}
                                <div className="lg:col-span-9 min-w-0">
                                    {pageWidgets.middle_widgets.length > 0 && (
                                        <div className="flex flex-col gap-4 mb-6">
                                            <FormWidgets widgets={pageWidgets.middle_widgets} />
                                        </div>
                                    )}

                                    <WidgetShell icon={ShoppingBag} title="Vitrindeki ilanlar" headingLevel="h2"
                                                 aside={!portfolioLoading && <span className="text-label font-semibold text-gray-500 tabular-nums shrink-0">{portfolioItems.length} ilan</span>}>
                                {/* 2026-11-27: fotoğraflar teklif detayındaki gibi kart içinde, köşeleri yuvarlak, 4:3 ve daha küçük */}
                                <div className={viewMode === 'grid' ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5" : "flex flex-col gap-2"}>
                                    {portfolioLoading ? (
                                        [...Array(12)].map((_, i) => (
                                            <div key={i} className={`rounded-lg border border-gray-100 skeleton ${viewMode === 'grid' ? 'h-52' : 'h-24'}`} />
                                        ))
                                    ) : portfolioItems.length === 0 ? (
                                        <div className="col-span-full flex flex-col items-center justify-center py-14 px-4 text-center">
                                            <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3"><ShoppingBag size={22} className="text-gray-400" /></div>
                                            <p className="text-emph font-semibold text-gray-900">Bu filtrelere uyan ilan yok</p>
                                            <p className="text-body text-gray-500 mt-1">Farklı bir il, ilçe ya da kategori deneyin.</p>
                                        </div>
                                    ) : portfolioItems.map((item) => {
                                        const { title, location, price, category, CategoryIcon } = derivePortfolioDisplay(item, categoryTree)
                                        return (
                                            <div
                                                key={item.id}
                                                onClick={() => {
                                                    setSelectedItem(item);
                                                    setActiveImageIndex(0);
                                                    window.scrollTo({ top: 0, behavior: "smooth" });
                                                    // Liste endpoint'i (/portfolio/featured) yalnızca cover_url döndürüyor.
                                                    // Modal'da diğer fotoğrafların gözükmesi için ilanın tam detayını
                                                    // ayrıca çekip selectedItem'ı güncelliyoruz.
                                                    api.get(`/portfolio/${item.id}`)
                                                        .then(r => setSelectedItem(prev => (prev && prev.id === item.id ? { ...prev, ...r.data } : prev)))
                                                        .catch(err => console.error("Portföy detay isteği başarısız:", err.response?.status, err.response?.data || err.message));
                                                }}
                                                role="button" tabIndex={0}
                                                onKeyDown={e => { if (e.key === "Enter") e.currentTarget.click() }}
                                                className={`bg-white rounded-lg border border-gray-200 hover:border-gray-400 hover:shadow-md transition-all duration-200 flex group cursor-pointer relative h-full p-2 gap-2 focus-visible:outline-2 focus-visible:outline-header ${viewMode === 'grid' ? 'flex-col' : 'flex-row items-center'}`}
                                            >

                                                <div className={`bg-gray-100 relative overflow-hidden flex-shrink-0 rounded-md aspect-[4/3] ${viewMode === 'grid' ? 'w-full' : 'w-28 sm:w-32'}`}>
                                                    {item.cover_url ? (
                                                        <img src={item.cover_url} alt={title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                                                    ) : sampleImage(item) ? (
                                                        <>
                                                            <img src={sampleImage(item)} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                                                            <span className="absolute bottom-1.5 left-1.5 bg-black/55 text-white text-label font-semibold px-1 py-px rounded">Temsili görsel</span>
                                                        </>
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center bg-gray-100">
                                                            {CategoryIcon ? <CategoryIcon size={24} className="text-gray-300" /> : <Package size={24} className="text-gray-300" />}
                                                        </div>
                                                    )}
                                                    {/* Kategori etiketi (ekli tasarım: fotoğrafın sol üstü). */}
                                                    <span className="absolute top-1.5 left-1.5 bg-white/95 px-1.5 py-px text-label font-bold text-gray-800 rounded shadow-sm">{item.category_name || category}</span>
                                                </div>

                                                <div className={`flex flex-1 min-w-0 ${viewMode === 'grid' ? 'flex-col px-0.5' : 'flex-col sm:flex-row sm:items-center gap-1 sm:gap-4'}`}>
                                                    <div className={`${viewMode === 'grid' ? '' : 'flex-1 min-w-0'}`}>
                                                        <h3 className="text-meta text-gray-900 font-semibold leading-snug line-clamp-2 group-hover:underline" title={title}>
                                                            {title}
                                                        </h3>
                                                    </div>

                                                    <div className={`${viewMode === 'grid' ? 'mt-auto pt-1.5' : 'sm:text-right flex flex-col sm:items-end sm:min-w-[160px]'}`}>
                                                        <p className="text-emph text-gray-900 font-bold tracking-tight tabular-nums mb-1">{price}</p>
                                                        <div className="flex items-center justify-between gap-2 text-label font-medium text-gray-500 pt-1.5 border-t border-gray-100 w-full">
                                                            <span className="flex items-center gap-1 min-w-0"><MapPin size={12} className="text-gray-400 flex-shrink-0" /><span className="truncate">{location}</span></span>
                                                            {item.created_at && <span className="shrink-0">{shortDate(item.created_at)}</span>}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                                    </WidgetShell>
                                </div>
                            </div>
                            </>
                        }
                    />
                    )}
                </main>
            </div>

            <Footer />
        </div>
    );
}

// ── İlan detayı (2026-11-17, Gökay: ekli tasarım örneğindeki gibi — modal yerine sayfa gövdesi) ──
// Üstte Geri dön + konum yolu; solda başlık, büyük fotoğraf (sayaç, önceki/sonraki), küçük
// resimler, açıklama ve hasar haritası; sağda fiyat kartı (konum/tarih/ilan no + özellikler
// tablosu) ve satıcı kartı. Sahte bilgi/çalışmayan düğme yok (2026-09-30 kuralı): görüntülenme
// sayısı, telefon ve mesaj düğmesi eklenmedi — satıcıya talep üzerinden ulaşılır.
function VitrinDetail({ item, categoryTree, isAgent, isAuthenticated, navigate, activeImageIndex, setActiveImageIndex, onBack }) {
    const { title, location, price, category, CategoryIcon } = derivePortfolioDisplay(item, categoryTree)
    const sample = sampleImage(item)
    const gallery = item.images?.length ? item.images : item.cover_url ? [{ id: "cover", url: item.cover_url }] : sample ? [{ id: "sample", url: sample, sample: true }] : []
    const idx = Math.min(activeImageIndex, Math.max(0, gallery.length - 1))
    const activeImg = gallery[idx]?.url
    const go = d => setActiveImageIndex(i => (i + d + gallery.length) % gallery.length)
    const specs = (item.agent_schema || []).filter(f => f.key !== "konum").map(f => {
        const raw = (item.features || {})[f.key]
        if (f.type === "toggle") return raw ? { label: f.label, value: "Evet" } : null
        const value = describeDynamicFieldValue(f, raw)
        return value ? { label: f.label, value } : null
    }).filter(Boolean)
    const damage = (item.component_schema || []).filter(f => f.display_mode === "visual_car" && f.key)
    const catName = item.category_name || category
    const [zoom, setZoom] = useState(null)
    // 2026-11-27, Gökay: satıcıya mesaj (teklif sayfasındaki mesajlaşmanın aynısı). İletişim bilgileri sunucuda maskelenir.
    const [chat, setChat] = useState(null) // { id, demand_title, other_party }
    const [confirmOption, setConfirmOption] = useState(false)
    const [optionBusy, setOptionBusy] = useState(false)
    const startOption = async () => {
        if (!isAuthenticated) { navigate("/login", { state: { from: `/vitrin?ilan=${item.id}` } }); return }
        setOptionBusy(true)
        try { const r = await api.post(`/buyer/listings/${item.id}/option`); navigate(r.data.deposit_url) }
        catch (e) { alert(e.response?.data?.message || "Opsiyon başlatılamadı."); setOptionBusy(false); setConfirmOption(false) }
    }
    const [chatBusy, setChatBusy] = useState(false)
    const openChat = async () => {
        if (!isAuthenticated) { navigate("/login", { state: { from: `/vitrin?ilan=${item.id}` } }); return }
        setChatBusy(true)
        try { const r = await api.post(`/conversations/listings/${item.id}`); setChat(r.data.data) }
        catch (e) { alert(e.response?.data?.message || "Mesajlaşma başlatılamadı.") }
        finally { setChatBusy(false) }
    }

    return (
        <>
            {/* 2026-11-27, Gökay: teklif detayıyla (market/:id/offers/:id) aynı iskelet — sayfa şeridi, solda
                başlık kartı + 4:3 galeri + özellikler, altında kartlar; sağda dar yan sütun. Parçalar ortak
                (components/market/DetailParts.jsx); yalnızca kartların içeriği ilana özgü. */}
            <PageStrip onBack={onBack} backLabel="Vitrine dön">
                <nav aria-label="Konum" className="hidden sm:flex items-center gap-1.5 min-w-0 text-meta text-gray-600">
                    <button type="button" onClick={onBack} className="font-semibold hover:text-gray-900 hover:underline">Vitrin</button>
                    <ChevronRight size={13} aria-hidden="true" />
                    <span className="font-semibold text-gray-800 truncate max-w-[280px]">{catName}</span>
                </nav>
            </PageStrip>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* ── ANA SÜTUN ── */}
                <div className="lg:col-span-9 space-y-4 min-w-0">
                    <section className="bg-white rounded-lg shadow-sm" aria-label={title}>
                        <div className="p-5 border-b border-gray-100">
                            {/* 2026-11-28, Gökay: etiketler solda; ilan no + tarih + karekod aynı satırın sağında */}
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-3">
                                <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 text-meta font-medium text-gray-700 bg-gray-100 rounded-md px-2 py-0.5">
                                    {CategoryIcon ? <CategoryIcon size={13} className="text-gray-500" /> : <Package size={13} className="text-gray-500" />} {catName}
                                </span>
                                {location && location !== "—" && (
                                    <span className="inline-flex items-center gap-1.5 text-meta font-medium text-gray-700 bg-gray-100 rounded-md px-2 py-0.5">
                                        <MapPin size={13} className="text-gray-500" /> {location}
                                    </span>
                                )}
                                <span className="inline-flex items-center gap-1.5 text-meta font-medium rounded-md px-2 py-0.5 bg-green-50 text-green-700">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500" /> Yayında
                                </span>
                            </div>
                                <div className="flex items-center gap-3 text-meta text-gray-500">
                                    <span className="flex flex-col items-end leading-tight">
                                        <span className="inline-flex items-center gap-1 tabular-nums font-semibold text-gray-700"><Hash size={13} className="text-gray-400" />İlan no {item.id}</span>
                                        {item.created_at && <span className="inline-flex items-center gap-1 mt-0.5"><Calendar size={12} className="text-gray-400" />{new Date(item.created_at).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</span>}
                                    </span>
                                    <ListingQr url={`${window.location.origin}/vitrin?ilan=${item.id}`} label={`İlan no ${item.id} — karekod`} />
                                </div>
                            </div>
                            {/* başlık solda, fiyat en sağda kalın sarı */}
                            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                                <h1 className="text-page font-semibold text-gray-900 leading-snug min-w-0">{title}</h1>
                                <p className="text-[28px] leading-none font-black text-[#eab308] tabular-nums tracking-tight shrink-0">{price}</p>
                            </div>
                        </div>
                        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-6">
                            <div className="md:col-span-7"><Gallery images={gallery} onZoom={setZoom} /></div>
                            <div className="md:col-span-5">
                                <h2 className="text-body font-semibold text-gray-900 mb-1">Özellikler</h2>
                                {specs.length
                                    ? <dl>{specs.map(sp => <SpecRow key={sp.label} label={sp.label} value={sp.value} />)}</dl>
                                    : <p className="text-meta text-gray-500 py-2">Satıcı özellik girmemiş.</p>}
                            </div>
                        </div>
                    </section>

                    {item.description && (
                        <Card title="İlan açıklaması" icon={FileText}>
                            <p className="text-body text-gray-700 leading-relaxed whitespace-pre-line">{item.description}</p>
                        </Card>
                    )}

                    {damage.map(f => (
                        <Card key={f.key} title={f.label || "Kaporta & hasar"} icon={Car}>
                            <VehicleDamageMap parts={f.parts || []} statuses={f.statuses || []} value={(item.features || {})[f.key] || {}} onSet={() => {}} readOnly />
                        </Card>
                    ))}
                </div>

                {/* ── YAN SÜTUN (sağda, teklif detayıyla aynı) ── */}
                <div className="lg:col-span-3 space-y-3 lg:sticky lg:top-4 self-start">
                    <SellerIdentityCard name={item.agent_name || "Onaylı satıcı"} kind={sellerKindLabel(item.agent_type)} card={item.seller_card}
                                        verifiedText="Onaylı satıcı · ilan moderasyondan geçti" />

                    {/* 2026-11-28, Gökay: vitrinden opsiyonla — satıcı kapora belirlediyse. Kabul → kapora ödeme →
                        genel merkez onayı → araç X gün tekliflere kapalı → iki taraflı satış onayı (kapora fiyattan düşülür). */}
                    {/* 2026-12-03, Gökay: fiyat teklifi (pazarlık) — bireysel alıcı da satıcı da verebilir */}
                    <ListingBidBox item={item} isAuthenticated={isAuthenticated} navigate={navigate} />
                    {/* 2026-11-28: kart her zaman görünür; düğme yalnızca alıcı + kaporalı + müsait ilanda etkin */}
                    {(() => {
                        const hasDeposit = Number(item.deposit_amount) > 0
                        const available = item.item_status === "available"
                        // 2026-12-03, Gökay: satıcı da başka satıcının ilanını opsiyonlayabilir (galerici galericiden alır)
                        const canOption = !item.is_mine && hasDeposit && available
                        const note = item.is_mine
                            ? (hasDeposit ? "Alıcılar bu düğmeyle ilanınızı opsiyonlayabilir." : "Bu düğmenin alıcılar için çalışması için ilanınıza opsiyon kaporası girin.")
                            : !available ? (item.item_status === "sold" ? "Bu araç satıldı." : "Bu araç şu an başka bir alıcı için opsiyonlu.")
                            : !hasDeposit ? "Satıcı bu ilan için opsiyon kaporası belirlemedi. Satıcıya mesaj yazabilirsiniz." : null
                        return (
                            <section className="bg-white rounded-lg shadow-sm p-4">
                                <button type="button" onClick={() => canOption && setConfirmOption(true)} disabled={!canOption || optionBusy} aria-disabled={!canOption}
                                        className="w-full min-h-[46px] bg-ink hover:bg-gray-800 text-brand font-bold rounded-lg flex items-center justify-center gap-2 transition-colors disabled:bg-gray-200 disabled:text-gray-500 disabled:cursor-not-allowed">
                                    <Timer size={16} aria-hidden="true" /> {optionBusy ? "Hazırlanıyor..." : "Opsiyonla"}
                                </button>
                                {hasDeposit && available && <DepositSummary optionDays={item.option_days} depositAmount={item.deposit_amount} className="mt-3" />}
                                {note && <p className="text-meta text-gray-600 mt-2 leading-snug">{note}</p>}
                                {item.is_mine && item.category_slug && (
                                    <button type="button" onClick={() => navigate(`/portfolio/${item.category_slug}/${item.id}/edit`)}
                                            className="mt-2 text-meta font-semibold text-gray-700 underline hover:text-gray-900">
                                        {hasDeposit ? "Opsiyon ayarlarını düzenle" : "Kapora belirle (ilanı düzenle)"}
                                    </button>
                                )}
                            </section>
                        )
                    })()}

                    {/* Satıcıya mesaj — teklif sayfasındaki "Satıcıya soru sor" düğmesiyle aynı */}
                    {!item.is_mine && (
                        <section className="bg-white rounded-lg shadow-sm p-4">
                            <button type="button" onClick={openChat} disabled={chatBusy}
                                    className="w-full flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:border-purple-300 hover:bg-purple-50 text-left transition-colors disabled:opacity-60">
                                <span className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-purple-50"><MessageSquare size={16} className="text-purple-600" /></span>
                                <span className="min-w-0">
                                    <span className="block text-body font-semibold text-gray-900">{chatBusy ? "Açılıyor..." : "Satıcıya mesaj yaz"}</span>
                                    <span className="block text-meta text-gray-500">İlan hakkında doğrudan yazışın</span>
                                </span>
                            </button>
                            <p className="text-label text-gray-500 mt-2 leading-snug">Güvenliğiniz için yazışmada telefon, e-posta ve IBAN gibi iletişim bilgileri otomatik gizlenir.</p>
                        </section>
                    )}

                    {/* Uzman hesabı talep oluşturmaz (2026-10-15); kendi ilanında da gösterilmez (2026-12-03). */}
                    {!isAgent && !item.is_mine && (
                        <section className="bg-white rounded-lg shadow-sm p-4">
                            <button type="button"
                                    onClick={() => navigate(item.category_slug ? `/demands/create/${item.category_slug}` : "/talep-olustur")}
                                    className="w-full min-h-[46px] bg-brand hover:bg-brand-hover text-ink font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors">
                                Buna benzer bir talep oluştur
                            </button>
                            <p className="text-meta text-gray-500 text-center mt-2 leading-relaxed">Talebinizi oluşturun; bu satıcı dahil onaylı satıcılar size teklif göndersin.</p>
                        </section>
                    )}

                    <section className="bg-white rounded-lg shadow-sm p-4">
                        <p className="text-meta font-semibold text-gray-700 mb-1">Paylaş</p>
                        <ShareButtons className="-ml-1.5" url={`${window.location.origin}/vitrin?ilan=${item.id}`} title={`${title} — Teklif Meydanı Vitrin`} />
                    </section>
                </div>
            </div>

            {confirmOption && (
                <div className="fixed inset-0 z-[110] bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Opsiyon onayı">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-5">
                        <h3 className="text-emph font-bold text-gray-900">Bu aracı opsiyonlamak istiyor musunuz?</h3>
                        <p className="text-body text-gray-700 mt-2"><b>{title}</b> · {price}</p>
                        <DepositSummary optionDays={item.option_days} depositAmount={item.deposit_amount} className="mt-3" />
                        <p className="text-meta text-gray-500 mt-3">Onaylarsanız kapora ödeme sayfasına yönlendirilirsiniz. Ödeme genel merkez tarafından onaylanınca araç sizin için ayrılır.</p>
                        <div className="mt-4 flex justify-end gap-2">
                            <button type="button" onClick={() => setConfirmOption(false)} disabled={optionBusy} className="h-10 px-4 rounded-lg border border-gray-300 text-meta font-semibold text-gray-700">Vazgeç</button>
                            <button type="button" onClick={startOption} disabled={optionBusy} className="h-10 px-5 rounded-lg bg-brand hover:bg-brand-hover text-ink text-meta font-bold disabled:opacity-60">{optionBusy ? "Hazırlanıyor..." : "Opsiyonla ve kaporayı öde"}</button>
                        </div>
                    </div>
                </div>
            )}

            {chat && <ConversationPanel conversationId={chat.id} conversationMeta={chat} onClose={() => setChat(null)} />}

            {zoom && (
                <div className="fixed inset-0 z-[110] bg-black/90 flex items-center justify-center p-4" onClick={() => setZoom(null)} role="dialog" aria-label="Büyük görsel">
                    <button type="button" onClick={() => setZoom(null)} aria-label="Kapat" className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"><X size={20} /></button>
                    <img src={zoom} alt="Büyük görsel" className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl" onClick={e => e.stopPropagation()} />
                </div>
            )}
        </>
    )
}
