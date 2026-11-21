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
    ChevronDown, ArrowLeft, Map as MapIcon, Camera, Calendar, Hash, FileText, ListChecks, Car,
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

// 2026-11-17, Gökay: "temsili resimler ekle" — fotoğrafı olmayan ilanlarda kategoriye uygun
// temsili fotoğraf (Unsplash, ücretsiz lisans; images.unsplash.com'dan doğrudan). İlanın kendi
// fotoğrafıyla karışmasın diye üzerinde "Temsili görsel" etiketi gösterilir. Kök kategori
// bilinmiyorsa (ör. ileride eklenen kategoriler) eskisi gibi kategori ikonu.
const U = id => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=70`
const SAMPLE_IMAGES = {
    vasita: ["1617704548623-340376564e68", "1560958089-b8a1929cea89", "1584345604476-8ec5e12e42dd"].map(U),
    emlak: ["1600596542815-ffad4c1539a9", "1600607687920-4e2a09cf159d", "1600566753190-17f0baa2a6c3", "1512917774080-9991f1c4c750"].map(U),
}
function sampleImage(item) {
    const root = item?.type === "gayrimenkul" ? "emlak" : item?.type
    const list = SAMPLE_IMAGES[root]
    return list ? list[Number(item?.id || 0) % list.length] : null
}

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

                    <button
                        onClick={() => navigate("/")}
                        className="inline-flex items-center gap-1.5 min-h-[32px] text-meta font-medium text-gray-500 hover:text-gray-900 transition-colors mb-3"
                    >
                        <ArrowLeft size={14} /> Taleplere dön
                    </button>

                    {/* Sol/orta/sağ widget kolonları — bkz. Widget::PAGE_KEYS
                        "vitrin", admin panelde Sayfa Widget Yerleşimi. Hiç
                        widget bağlanmamışsa left/right null geçilir, PageGrid
                        o kolonu hiç render etmez — sayfa eskisi gibi tam
                        genişlik kalır. */}
                    {selectedItem ? (
                        <VitrinDetail item={selectedItem} categoryTree={categoryTree} isAgent={isAgent} navigate={navigate}
                                      activeImageIndex={activeImageIndex} setActiveImageIndex={setActiveImageIndex} onBack={closeItem} />
                    ) : (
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
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer text-gray-800">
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
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed text-gray-800">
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
                                                    className="w-full min-h-[40px] px-2.5 border border-gray-300 hover:border-gray-400 rounded-md text-body outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200 bg-white transition-colors cursor-pointer text-gray-800">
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
                                    </div>

                                    <button
                                        onClick={handleFilterClick}
                                        className="w-full mt-3 flex items-center justify-center gap-1.5 min-h-[44px] bg-brand hover:bg-brand-hover text-ink px-4 rounded-lg text-emph font-semibold transition-colors shadow-sm"
                                    >
                                        <Filter size={14} /> Filtrele
                                    </button>
                                    {/* 2026-11-17: W30 satıcıya Vitrin'e çık çağrısı. */}
                                    {isAgent && <div className="mt-4"><VitrinPromoWidget /></div>}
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
                                            <p className="text-body text-gray-500 mt-0.5 flex items-center gap-1.5">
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
                                                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-md border border-gray-300 hover:border-gray-400 text-body font-medium text-gray-700 hover:text-gray-900 transition-colors">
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
                                                className={`bg-white rounded-lg border border-gray-200 hover:border-ink hover:shadow-lg transition-all duration-300 overflow-hidden flex group cursor-pointer relative h-full focus-visible:outline-2 focus-visible:outline-header ${viewMode === 'grid' ? 'flex-col' : 'flex-col sm:flex-row'}`}
                                            >

                                                <div className={`bg-gray-100 relative overflow-hidden flex-shrink-0 ${viewMode === 'grid' ? 'w-full aspect-[4/3]' : 'w-full sm:w-56 h-40 sm:h-36'}`}>
                                                    {item.cover_url ? (
                                                        <img src={item.cover_url} alt={title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                                                    ) : sampleImage(item) ? (
                                                        <>
                                                            <img src={sampleImage(item)} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                                                            <span className="absolute bottom-2 left-2 bg-black/55 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded">Temsili görsel</span>
                                                        </>
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center bg-gray-100">
                                                            {CategoryIcon ? <CategoryIcon size={24} className="text-gray-300" /> : <Package size={24} className="text-gray-300" />}
                                                        </div>
                                                    )}
                                                    {/* Kategori etiketi (ekli tasarım: fotoğrafın sol üstü). */}
                                                    <span className="absolute top-2 left-2 bg-white/95 px-2 py-0.5 text-label font-bold text-gray-800 rounded-md shadow-sm">{item.category_name || category}</span>
                                                </div>

                                                <div className={`p-3 flex flex-1 ${viewMode === 'grid' ? 'flex-col' : 'flex-col sm:flex-row sm:items-center'}`}>
                                                    <div className={`${viewMode === 'grid' ? '' : 'flex-1 pr-4'}`}>
                                                        <h3 className={`text-body text-gray-900 font-semibold leading-snug mb-2 group-hover:underline ${viewMode === 'grid' ? 'line-clamp-2' : 'line-clamp-2 sm:text-[15px]'}`} title={title}>
                                                            {title}
                                                        </h3>
                                                    </div>

                                                    <div className={`${viewMode === 'grid' ? 'mt-auto' : 'sm:text-right mt-2 sm:mt-0 flex flex-col sm:items-end sm:min-w-[180px]'}`}>
                                                        <p className={`text-gray-900 font-extrabold tracking-tight tabular-nums ${viewMode === 'grid' ? 'text-[17px] mb-2' : 'text-lg mb-2'}`}>{price}</p>
                                                        <div className="flex items-center justify-between gap-2 text-label font-medium text-gray-500 pt-2 border-t border-gray-100 w-full">
                                                            <span className="flex items-center gap-1 min-w-0"><MapPin size={12} className="text-gray-400 flex-shrink-0" /><span className="truncate">{location}</span></span>
                                                            {item.created_at && <span className="shrink-0">{shortDate(item.created_at)}</span>}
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
function VitrinDetail({ item, categoryTree, isAgent, navigate, activeImageIndex, setActiveImageIndex, onBack }) {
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
    const initials = (item.agent_name || "TM").split(" ").map(w => w[0]).slice(0, 2).join("").toLocaleUpperCase("tr-TR")

    return (
        <article className="bg-white rounded-lg shadow-sm p-4 sm:p-6" aria-label={title}>
            <div className="flex items-center gap-3 text-meta text-gray-500 mb-5 pb-4 border-b border-gray-100 min-w-0">
                <button type="button" onClick={onBack} className="shrink-0 flex items-center gap-1 font-semibold text-gray-700 hover:text-ink bg-gray-100 hover:bg-gray-200 px-3 h-8 rounded-md transition-colors">
                    <ArrowLeft size={14} aria-hidden="true" /> Geri dön
                </button>
                <nav aria-label="Konum" className="hidden sm:flex items-center gap-1.5 min-w-0">
                    <button type="button" onClick={onBack} className="hover:text-ink">Vitrin</button>
                    <ChevronRight size={13} aria-hidden="true" />
                    <span>{catName}</span>
                    <ChevronRight size={13} aria-hidden="true" />
                    <span className="text-gray-900 font-medium truncate">{title}</span>
                </nav>
            </div>

            <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
                {/* Sol: başlık, galeri, açıklama */}
                <div className="flex-1 min-w-0">
                    <h1 className="text-page font-bold text-gray-900 leading-tight mb-4">{title}</h1>

                    <div className="relative rounded-lg overflow-hidden bg-gray-100 border border-gray-200 aspect-[4/3] mb-3 group/g">
                        {activeImg ? (
                            <img src={activeImg} alt={title} className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center">
                                {CategoryIcon ? <CategoryIcon size={44} className="text-gray-300" /> : <Package size={44} className="text-gray-300" />}
                            </div>
                        )}
                        {gallery.length > 1 && (
                            <>
                                <button type="button" onClick={() => go(-1)} aria-label="Önceki fotoğraf" className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-ink flex items-center justify-center shadow opacity-0 group-hover/g:opacity-100 focus-visible:opacity-100 transition-opacity"><ChevronLeft size={18} /></button>
                                <button type="button" onClick={() => go(1)} aria-label="Sonraki fotoğraf" className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-ink flex items-center justify-center shadow opacity-0 group-hover/g:opacity-100 focus-visible:opacity-100 transition-opacity"><ChevronRight size={18} /></button>
                            </>
                        )}
                        {gallery[idx]?.sample && (
                            <span className="absolute top-3 left-3 bg-black/60 text-white text-meta font-semibold px-2.5 py-1 rounded-md">Temsili görsel · satıcı fotoğraf eklemedi</span>
                        )}
                        {gallery.length > 0 && (
                            <span className="absolute bottom-3 right-3 bg-black/60 text-white px-2.5 py-1 rounded-md text-meta flex items-center gap-1.5 tabular-nums">
                                <Camera size={14} aria-hidden="true" /> {idx + 1} / {gallery.length}
                            </span>
                        )}
                    </div>

                    {gallery.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1 mb-6">
                            {gallery.map((img, i) => (
                                <button key={img.id ?? i} type="button" onClick={() => setActiveImageIndex(i)} aria-label={`${i + 1}. fotoğraf`}
                                        className={`w-24 h-16 sm:w-28 sm:h-20 rounded-md overflow-hidden shrink-0 border-2 transition-all ${i === idx ? "border-ink" : "border-transparent opacity-70 hover:opacity-100"}`}>
                                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                                </button>
                            ))}
                        </div>
                    )}

                    {item.description && (
                        <section className="bg-gray-50 rounded-lg p-5 mt-2">
                            <h2 className="text-emph font-bold text-gray-900 mb-3 flex items-center gap-2">
                                <span className="w-7 h-7 rounded-md bg-header text-white flex items-center justify-center"><FileText size={14} aria-hidden="true" /></span> İlan açıklaması
                            </h2>
                            <p className="text-body text-gray-700 leading-relaxed whitespace-pre-line">{item.description}</p>
                        </section>
                    )}

                    {damage.map(f => (
                        <section key={f.key} className="bg-gray-50 rounded-lg p-5 mt-4">
                            <h2 className="text-emph font-bold text-gray-900 mb-3 flex items-center gap-2">
                                <span className="w-7 h-7 rounded-md bg-header text-white flex items-center justify-center"><Car size={14} aria-hidden="true" /></span> {f.label || "Hasar durumu"}
                            </h2>
                            <VehicleDamageMap parts={f.parts || []} statuses={f.statuses || []} value={(item.features || {})[f.key] || {}} onSet={() => {}} readOnly />
                        </section>
                    ))}
                </div>

                {/* Sağ: fiyat + özellikler, satıcı */}
                <div className="w-full lg:w-80 xl:w-96 shrink-0 flex flex-col gap-4">
                    <section className="border border-gray-200 rounded-lg p-5">
                        <p className="text-[28px] font-extrabold text-gray-900 tabular-nums tracking-tight pb-4 mb-4 border-b border-gray-100">{price}</p>
                        <ul className="flex flex-col gap-2.5 text-body text-gray-600">
                            {location && location !== "—" && <li className="flex items-center gap-2"><MapPin size={15} className="text-gray-400" aria-hidden="true" /><span className="font-medium text-gray-900">{location}</span></li>}
                            {item.created_at && <li className="flex items-center gap-2"><Calendar size={15} className="text-gray-400" aria-hidden="true" /><span className="font-medium text-gray-900">İlan tarihi:</span> {new Date(item.created_at).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</li>}
                            <li className="flex items-center gap-2"><Hash size={15} className="text-gray-400" aria-hidden="true" /><span className="font-medium text-gray-900">İlan no:</span> <span className="tabular-nums">{item.id}</span></li>
                        </ul>
                        <ShareButtons className="mt-3 -ml-1.5" url={`${window.location.origin}/vitrin?ilan=${item.id}`} title={`${title} — Teklif Meydanı Vitrin`} />

                        {specs.length > 0 && (
                            <>
                                <h2 className="mt-4 pt-4 border-t border-gray-100 mb-2 text-emph font-bold text-gray-900 flex items-center gap-2">
                                    <ListChecks size={16} className="text-gray-500" aria-hidden="true" /> İlan özellikleri
                                </h2>
                                <dl className="flex flex-col">
                                    {specs.map(sp => (
                                        <div key={sp.label} className="flex justify-between gap-3 py-2 border-b border-gray-100 last:border-0">
                                            <dt className="text-meta text-gray-500">{sp.label}</dt>
                                            <dd className="text-meta font-semibold text-gray-900 text-right break-words">{sp.value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </>
                        )}
                    </section>

                    <section className="bg-gray-50 rounded-lg p-5">
                        <div className="flex items-center gap-3 mb-4">
                            <span className="w-12 h-12 rounded-full bg-header text-brand flex items-center justify-center font-extrabold text-title shrink-0">{initials}</span>
                            <div className="min-w-0">
                                <p className="font-bold text-gray-900 text-emph truncate">{item.agent_name || "Onaylı satıcı"}</p>
                                <span className="mt-1 inline-flex items-center gap-1 text-label font-semibold text-green-700 bg-green-50 px-2 py-0.5 rounded-md">
                                    <ShieldCheck size={12} aria-hidden="true" /> Onaylı satıcı
                                </span>
                            </div>
                        </div>
                        <p className="text-meta text-gray-500 text-center bg-white py-2 rounded-md mb-4">İlan moderasyondan geçti</p>
                        {/* Uzman hesabı talep oluşturmaz (2026-10-15). */}
                        {!isAgent && (
                            <>
                                <button type="button"
                                        onClick={() => navigate(item.category_slug ? `/demands/create/${item.category_slug}` : "/talep-olustur")}
                                        className="w-full min-h-[46px] bg-brand hover:bg-brand-hover text-ink font-bold rounded-lg flex items-center justify-center gap-2 transition-colors">
                                    Buna benzer bir talep oluştur
                                </button>
                                <p className="text-meta text-gray-500 text-center mt-2 leading-relaxed">Talebinizi oluşturun; bu satıcı dahil onaylı satıcılar size teklif göndersin.</p>
                            </>
                        )}
                    </section>
                </div>
            </div>
        </article>
    )
}
