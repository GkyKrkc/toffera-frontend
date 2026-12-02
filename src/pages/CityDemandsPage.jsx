// ─────────────────────────────────────────────────────────────
// CityDemandsPage.jsx — Route: /talepler/il/:il
// "Şehrine Göre Keşfet" haritasında (bkz. HomePage.jsx > CityDemandMap.jsx)
// bir ile tıklanınca açılan sayfa.
//
// Revizyon 2 (2026-08-20, Gökay: "haritada tıkladığımızda açılan il
//   ilanları sayfasını birebir resimdeki gibi yap arka alanını beyaz
//   yap" — referans görsel: Anasayfa'nın kendisi) — sayfa artık kendi
//   minimal tasarımı yerine Anasayfa'nın (HomePage.jsx) BİREBİR AYNI
//   iskeletini kullanıyor: beyaz arka alan, sağda kategori sekmeleri +
//   Anasayfa'daki İLE AYNI talep satırı tasarımı (ikon kutusu, başlık/
//   konum, kategori rozeti, teklif sayısı, geri sayım).
//
// Revizyon 3 (2026-08-21, Gökay: ekran görüntüsü — "kırmızı çerçeveli
//   yeri kaldır, filtre elemanlarının etrafındaki borderleri kaldır,
//   form elemanlarının etrafında dotted border olsun") — sol sütunun
//   en üstündeki il istatistik paneli (CityStatsSidePanel — Toplam
//   Talep/Bugün Eklenen/Bugün Tamamlanan) TAMAMEN kaldırıldı; bu sayfada
//   zaten Anasayfa'daki gibi "hover'a göre değişen" bir kullanım senaryosu
//   yoktu (il sabit), panel sadece gereksiz yer kaplıyordu. Ayrıca
//   Sıralama/Filtrele kutularının dış çerçeveleri (border) kaldırılıp
//   sadece shadow ile ayrıştırılıyor, input/select gibi form elemanları
//   ise solid yerine DOTTED border kullanıyor — proje genelinde
//   CityStatsSidePanel'in istatistik satırlarında zaten kullanılan AYNI
//   "dotted" deseni (bkz. components/home/CityStatsSidePanel.jsx).
//
// 2026-08-23, Gökay: sahibinden tarzı akordiyon kategori menüsü denendi,
// beğenilmedi — GERİ ALINDI, sonra Gökay'ın yüklediği sidebar_menu.tsx
// BİREBİR (stil/renk kodu/ikon) uygulandı, aynı gün İKİNCİ bir referans
// (v2 — düz stroke ikonlar, Tailwind renk class'ları, dikey çizgili alt
// liste) geldi ve bileşen paylaşılan hale getirilip
// components/category/CategorySidebarMenu.jsx'e taşındı (bkz. o dosyanın
// başındaki not). Burada sadece VERİ eşlemesi (ROOT/SUB_ICON_MAP,
// ROOT_STYLE_MAP — 2026-09-03'te Anasayfa'yla görsel eşleşme için
// ROOT_COLOR_MAP'in yerini aldı, bkz. az aşağıdaki not) kalıyor.
// ─────────────────────────────────────────────────────────────
import { useState, useEffect, useRef, useMemo, useCallback, Fragment } from "react"
import AdSlot, { isAdAfter } from "@/components/ads/AdSlot.jsx"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import {
    ChevronDown, ChevronLeft, ChevronRight, WifiOff, Filter, X,
    Home, Car, Key, CarFront, Tag, Sparkles, Search, Loader2,
    Sparkle, MapPin, Clock, MessageSquare, Map as MapIcon, Store, CheckCircle2, SlidersHorizontal } from "lucide-react"
import { CreateDemandButton } from "@/components/home/BuyIntentMenu"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import Footer from "@/components/layout/Footer"
import DynamicFilterPanel, { CollapsibleSection } from "@/components/category/DynamicFilterPanel"
import CategorySidebarMenu from "@/components/category/CategorySidebarMenu"
import DemandRow from "@/components/demand/DemandRow.jsx"
import RadarButton from "@/components/radar/RadarButton.jsx"
import api from "@/lib/axios"
import { locative, locativeKi } from "@/lib/trSuffix"
import { getCategories } from "@/lib/apiCache"
import { usePageTitle } from "@/hooks/usePageTitle"
import { useAuth } from "@/store/AuthContext"
import useMediaQuery from "@/hooks/useMediaQuery"
import MobileDrawer from "@/components/layout/MobileDrawer"
import { CityDistrictsWidget } from "@/components/widgets/Placed.jsx"
import StatusSwitchWidget from "@/components/widgets/StatusSwitchWidget.jsx"

const SITE_URL = "https://teklifmeydani.com"

// "3 saat önce" — il özetindeki "Son talep" satırı için (2026-10-13).
function timeAgo(iso) {
    if (!iso) return ""
    const sec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
    if (sec < 60) return "az önce"
    const steps = [[60, "dakika"], [24, "saat"], [30, "gün"], [12, "ay"]]
    let v = sec / 60
    for (const [n, unit] of steps) {
        if (v < n) return `${Math.floor(v)} ${unit} önce`
        v /= n
    }
    return `${Math.floor(v)} yıl önce`
}

// 2026-08-25, Gökay: "portföyümle eşleştir" isteği — backend'de ZATEN
// kurulu olan PortfolioMatcher::MATCH_THRESHOLD (bkz. backend/app/
// Services/PortfolioMatcher.php) İLE AYNI eşik: eşleştirme modunda bu
// yüzdenin altındaki talepler "uygun değil" sayılıp listeden gizlenir.
const PORTFOLIO_MATCH_THRESHOLD = 40

// 2026-09-03, Gökay: "sevmedim, şuanki anasayfadaki menüyü direk oraya
// kopyala" denenip sonra "değişikliği geri al" dendi. Aynı gün "Ana
// sayfadaki kategori menüsünü kes ve birebir aynı şekilde talepler/il/
// Kahramanmaraş ... sayfasına koy" dendi (CategoryAccordionSidebar
// buraya taşınmıştı), hemen ardından "geri al sevmedim" dendi — bu sayfa
// TEKRAR kendi paylaşılan bileşenine (CategorySidebarMenu.jsx) döndü,
// CategoryAccordionSidebar.jsx de Anasayfa'daki eski (sahte veri)
// haline geri döndürüldü.
//
// 2026-08-23, Gökay'ın yüklediği sidebar_menu.tsx'teki (v2) menuData'nın
// BİREBİR karşılığı — kategori adına göre (Türkçe locale-safe küçük harfe
// çevrilip) eşlenir. Gerçek kategori ağacı admin'den geldiği (GET
// /categories) için sabit id yerine AD eşleştirmesi kullanılıyor.
//
// 2026-08-24 DÜZELTME, Gökay: "kategorideki ikonlar neden gözükmedi" —
// aşağıdaki isimler ÖNCEDEN v2 referans dosyasının kendi statik mockup
// verisinden (Emlak, Konut, İş Yeri, Arsa, Bina, Devre Mülk, Turistik
// Tesis...) BİREBİR kopyalanmıştı, ama bu isimler PROJENİN gerçek kategori
// ağacıyla (bkz. backend/database/seeders/CategorySeeder.php) HİÇ
// eşleşmiyordu — kök kategori "Emlak" değil "Gayrimenkul", alt kategoriler
// de "Konut/Arsa/Bina" değil "Satılık/Kiralık" (Gayrimenkul altında) ve
// "Sıfır Araç/2. El Araç" (Vasıta altında). norm() eşleşmesi hep boşa
// düşüp ikon/renk hep null/varsayılana düşüyordu (sayfa kırılmasın diye
// BİLEREK sessiz düşen bir fallback — ama bu yüzden hata hiç fark
// edilmedi). Şimdi isimler GERÇEK CategorySeeder ağacıyla birebir —
// QuickTestCategorySeeder'ın test kategorileri (Vasıta>Otomobil,
// Gayrimenkul>Daire) de olası eşleşme için eklendi. Eşleşmeyen bir
// kategori gelirse (isim farklı/yeni eklenmiş) yine ikon olmadan,
// varsayılan mor renkle gösterilir — sayfa kırılmaz.
const norm = (s) => (s || "").trim().toLocaleLowerCase("tr")

// 2026-09-03, Gökay: önce "buradaki sol taraftaki menü yerine, Ana
// sayfadaki kategori menüsünü bırak" dendi, bu sayfanın kendi menüsü
// (CategorySidebarMenu.jsx) görsel olarak Anasayfa'ya BENZETİLDİ; sonra
// birkaç kez "direkt kopyala"/"geri al" arasında gidip geldi (bkz. dosya
// başı Revizyon notları) — sonuçta bu sayfa TEKRAR kendi paylaşılan
// bileşenini (CategorySidebarMenu.jsx) kullanıyor.
// 2026-09-29: Gayrimenkul ikonu Anasayfa menüsündeki (CategoryAccordionSidebar.jsx) gibi Home.
// 2026-09-30: Emlak kökünün adı artık "Emlak" — eski "Gayrimenkul" anahtarıyla ikon bulunamıyordu.
const ROOT_ICON_MAP = { [norm("Gayrimenkul")]: Home, [norm("Emlak")]: Home, [norm("Vasıta")]: CarFront }

// 2026-09-03, Gökay: "Ana sayfadaki kategori menüsünü bırak" (sonra "sadece
// görünüşü kopyala" seçildi) — CategorySidebarMenu.jsx'in beklediği
// per-kök renk/hover/nokta rengi. Anasayfa'daki CategoryAccordionSidebar.
// jsx'in CATEGORY_COLORS'uyla (emlak/gayrimenkul → #facc15 sarı, vasita →
// indigo, default → mor) BİREBİR aynı tonlar — marka tutarlılığı için.
const ROOT_STYLE_MAP = {
    [norm("Gayrimenkul")]: { color: "text-[#facc15]", hoverBg: "hover:bg-[#facc15]/10", dot: "before:bg-[#facc15]" },
    [norm("Vasıta")]: { color: "text-indigo-500", hoverBg: "hover:bg-indigo-50/60", dot: "before:bg-indigo-500" },
}
const DEFAULT_ROOT_STYLE = { color: "text-purple-500", hoverBg: "hover:bg-purple-50/60", dot: "before:bg-purple-500" }

const SUB_ICON_MAP = {
    // Gayrimenkul > ... (CategorySeeder.php)
    [norm("Satılık")]: Tag,
    [norm("Kiralık")]: Key,
    [norm("Daire")]: Home, // QuickTestCategorySeeder test kategorisi
    // Vasıta > ... (CategorySeeder.php) — Car referansı CategoryAccordionSidebar.jsx'te
    // "araç ikonu mu" tespiti için KULLANILIYOR (bkz. o dosyadaki `icon === Car`
    // kontrolü, otomatik FA'ya dönüyor), bu yüzden import'u/referansı KORUNDU.
    [norm("Sıfır Araç")]: Sparkles,
    [norm("2. El Araç")]: Car,
    [norm("Otomobil")]: Car, // QuickTestCategorySeeder test kategorisi
}

// MarketPage.jsx'teki SORT_OPTIONS ile AYNI seçenekler — proje genelinde
// kabul edilmiş "senkron kopya" deseni (bkz. deriveDemandDisplay/
// DemandCountdown notu), oradan export edilmediği için burada da var.
const SORT_OPTIONS = [
    { value: "latest", label: "En Yeni" },
    { value: "oldest", label: "En Eski" },
    { value: "most_offers", label: "En Fazla Teklif" },
    { value: "ending", label: "Süresi Yaklaşan" }, // 2026-11-17 (acil talepler)
    { value: "budget_desc", label: "Bütçe: Yüksek → Düşük" },
    { value: "budget_asc", label: "Bütçe: Düşük → Yüksek" },
]

// Talep satırı görünümü artık paylaşılan tek bileşende — bkz.
// components/demand/DemandRow.jsx (HomePage.jsx İLE AYNI satır artık
// gerçekten AYNI kod, elle senkronize edilen kopya değil).

export default function CityDemandsPage() {
    // 2026-10-13, Gökay: "/market'i il sayfasına benzet ama Türkiye geneli olsun" —
    // aynı sayfa /market'te il olmadan (Türkiye geneli) çalışıyor. Farklar:
    // ilçe yerine il seçimi (seçince il sayfasına gider), metinlerde "Türkiye
    // genelinde", kanonik adres /market.
    const { il } = useParams()
    const isNational = !il
    const navigate = useNavigate()
    const placeName = il || "Türkiye"
    const inPlace = il ? locative(il) : "Türkiye genelinde"
    const inPlaceKi = il ? locativeKi(il) : "Türkiye genelindeki"
    const pageUrl = il ? `${SITE_URL}/talepler/il/${encodeURIComponent(il)}` : `${SITE_URL}/market`
    usePageTitle(il ? `${il} Talepleri` : "Tüm Talepler")

    // 2026-09-30, Gökay: "/talepler/il/Konya buraların çok eksiği var" —
    // şehre özel özet (başlık kartı) + sol menüde ŞEHRE ÖZEL kategori
    // sayıları. Eskiden menü kategori ağacının Türkiye geneli sayacını
    // gösteriyordu: Konya'da talep yokken "Vasıta (5)" yazıyordu.
    const [cityStats, setCityStats] = useState(null)
    useEffect(() => {
        let alive = true
        setCityStats(null)
        api.get("/demands/stats/city", { params: il ? { il } : {} })
            .then(r => { if (alive) setCityStats(r.data) })
            .catch(() => { if (alive) setCityStats({ active: 0, today_added: 0, offers: 0, category_counts: {}, district_counts: {} }) })
        return () => { alive = false }
    }, [il])
    // 2026-10-13: sol menüdeki "Aktif / Sonuçlanan" seçimine göre sayılar
    // (backend DemandStatsController::city closed_category_counts).
    const cityCount = node => {
        const counts = durum === "sonuclanan" ? cityStats?.closed_category_counts : cityStats?.category_counts
        const own = counts?.[node.id] || 0
        return own + (node.children || []).reduce((sum, c) => sum + cityCount(c), 0)
    }

    // Şehirde hiç talep yoksa boş durumun altında Türkiye genelindeki son
    // talepler gösterilir — sayfa boş kalmasın, kullanıcı başka taleplere geçebilsin.
    const [nationalLatest, setNationalLatest] = useState([])
    useEffect(() => {
        if (isNational || !cityStats || cityStats.active > 0) { setNationalLatest([]); return }
        api.get("/demands", { params: { per_page: 5 } })
            .then(r => setNationalLatest(r.data.data || []))
            .catch(() => setNationalLatest([]))
    }, [cityStats])
    const { isAgent, canOffer, canSell, user, isAdmin } = useAuth()
    // 2026-10-13: bütçe sıralaması/filtresi sadece admin'e (bütçe gizliliği).
    const sortOptions = isAdmin ? SORT_OPTIONS : SORT_OPTIONS.filter(o => !o.value.startsWith("budget_"))

    // Kartta artık görünmeyen açıklama cümlesi arama motorları için sayfa açıklaması.
    useEffect(() => {
        const meta = document.querySelector('meta[name="description"]')
        if (!meta) return
        const prev = meta.getAttribute("content")
        meta.setAttribute("content", `${inPlaceKi} alıcıların açık taleplerini inceleyin, uygun olanlara teklif verin ya da kendi talebinizi ücretsiz oluşturun.`)
        return () => { if (prev !== null) meta.setAttribute("content", prev) }
    }, [il])
    const canMatchPortfolio = canOffer && user?.status === "active"

    // 2026-10-13: SEO — kanonik adres (filtreli/sayfalı URL'ler aynı sayfaya
    // bağlanır) ve yapılandırılmış veri (breadcrumb + listelenen talepler).
    useEffect(() => {
        const link = document.createElement("link")
        link.rel = "canonical"
        link.href = pageUrl
        document.head.querySelectorAll('link[rel="canonical"]').forEach(el => el.remove())
        document.head.appendChild(link)
        return () => link.remove()
    }, [il])

    // Mobilde sol sütun (Ücretsiz Talep, Aktif/Sonuçlanan, ilçe, kategoriler)
    // çekmecede açılır — 2026-10-13, Gökay'a sunulan eleştiri #2: telefonda bu
    // bölüm sayfanın en altına düşüyordu. Tek yerde render edilsin diye.
    const isDesktop = useMediaQuery("(min-width: 1024px)")
    const [drawerOpen, setDrawerOpen] = useState(false)
    const closeDrawer = useCallback(() => setDrawerOpen(false), []) // MobileDrawer effect'i onClose'a bağlı
    useEffect(() => { if (isDesktop) setDrawerOpen(false) }, [isDesktop])

    // 2026-10-13: satıcı kutusu — "Portföyünüzle eşleşen N talep"
    // (backend OfferController::matchSummary, PortfolioMatcher ile aynı hesap).
    const [matchSummary, setMatchSummary] = useState(null)
    useEffect(() => {
        if (!canMatchPortfolio) { setMatchSummary(null); return }
        let alive = true
        api.get("/agent/match-summary", { params: il ? { il } : {} })
            .then(r => { if (alive) setMatchSummary(r.data) })
            .catch(() => { if (alive) setMatchSummary(null) })
        return () => { alive = false }
    }, [canMatchPortfolio, il])

    // Filtre durumu URL query string'inde tutulur — sayfa yenilenince ya
    // da link paylaşılınca (ör. "Kahramanmaraş'ta Vasıta, X-Y ₺ arası"
    // filtreli hali) korunur. 2026-08-21, Gökay: "buraya nasıl bir sistem
    // yapabiliriz filtrelemek için" konuşması. Dinamik filtre alanlarının
    // (dynamicFilters) anahtarları kategoriye göre DEĞİŞKEN olduğu için
    // (bkz. DynamicFilterPanel.jsx — admin'in tanımladığı şemadan gelir)
    // ayrı ayrı query param açmak yerine tek bir `f` parametresinde JSON
    // olarak taşınıyor; diğerleri (kategori/alt/min/max/sort) okunabilir
    // ayrı parametreler.
    const [searchParams, setSearchParams] = useSearchParams()

    const [demands, setDemands] = useState([])
    const [demandsLoading, setDemandsLoading] = useState(true)
    const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get("kategori") || "")

    // Kategori sekmeleri — Anasayfa'daki AYNI GET /categories.
    const [categoryTabs, setCategoryTabs] = useState([])
    useEffect(() => {
        getCategories()
            .then(data => setCategoryTabs(data || []))
            .catch(() => {})
    }, [])

    // 2026-08-21, Gökay: "ta menüdeki ana kategorilere tıklandığında yan sol
    // tarafta ana kategoriye ait alt kategoriler gözüksün onlara tıklandıkça
    // onlara bağlı filtre form elemanları altında listelensin" — ana kategori
    // sekmesi (selectedCategory) seçilince, GET /categories'in zaten getirdiği
    // `children` dizisinden alt kategoriler solda listeleniyor (bkz. aşağıdaki
    // subCategories). Bir alt kategoriye tıklanınca hem "etkin kategori"
    // (effectiveCategorySlug) hem de filtre şeması O alt kategoriye kayıyor —
    // her düğümün KENDİ filterable=true alanları farklı olabilir (bkz. admin
    // FormBuilderCanvas.jsx "Filtreye ekle").
    const [selectedSubCategory, setSelectedSubCategory] = useState(() => searchParams.get("alt") || "")

    // 2026-08-24, Gökay: referans ekran görüntüsü — bir alt kategoriye
    // (ör. "Satılık") tıklanınca, onun KENDİ çocukları (yaprak kategoriler,
    // ör. Daire/Rezidans/Müstakil Ev...) sağında/altında kaydırmalı bir
    // kutuda listeleniyor. Backend zaten GET /categories'te 4 seviyeye kadar
    // (`children.children.children.children`) eager-load yaptığı için
    // `sub.children` veride HAZIR duruyordu, sadece frontend'te hiç
    // gösterilmiyordu (bkz. CategorySidebarMenu.jsx'teki yeni leafItems).
    const [selectedLeafCategory, setSelectedLeafCategory] = useState(() => searchParams.get("yaprak") || "")
    // 2026-12-02 (Gökay: "alt kategorilere kadar filtreleme", mobil ile eş): 4. seviye (Konut › Daire/Villa…)
    const [selectedDeepCategory, setSelectedDeepCategory] = useState(() => searchParams.get("derin") || "")
    const effectiveCategorySlug = selectedDeepCategory || selectedLeafCategory || selectedSubCategory || selectedCategory

    // 2026-08-23, Gökay: sidebar_menu.tsx'teki "expandedItems" state'inin
    // BİREBİR karşılığı — başlangıçta TÜM kökler açık (dosyadaki
    // { emlak: true, vasita: true } ile aynı davranış, ama sabit id'ler
    // yerine categoryTabs'tan gelen HERHANGİ bir kök için genelleştirildi).
    // 2026-08-24, Gökay: "ana kategoriler kapalı gelsin" — varsayılan artık
    // KAPALI (false), kullanıcı tıklayınca açılıyor.
    const [expandedRoots, setExpandedRoots] = useState({})
    useEffect(() => {
        if (categoryTabs.length === 0) return
        setExpandedRoots(prev => {
            const next = { ...prev }
            categoryTabs.forEach(c => { if (!(c.slug in next)) next[c.slug] = false })
            return next
        })
    }, [categoryTabs])
    const toggleRoot = (slug) => setExpandedRoots(prev => ({ ...prev, [slug]: !prev[slug] }))

    // Bütçe aralığı + sıralama — MarketPage.jsx'teki İLE AYNI parametreler,
    // backend zaten destekliyor (bkz. DemandController::index sort/
    // min_budget/max_budget).
    //
    // 2026-08-21, Gökay: "yenisahibi.com.tr/emlak filtre paneli gibi" —
    // referans incelemesi sonrası karar: bütçe + kategoriye özel dinamik
    // filtreler artık HER TUŞ VURUŞUNDA istek atmıyor (bu, 429/flicker
    // bug'larının kök sebebiydi). Bunun yerine yenisahibi'ndeki "doldur,
    // sonra Filtrele'ye bas" deseni uygulanıyor: minBudget/maxBudget/
    // dynamicFilters artık "UYGULANMIŞ" (fetch'e ve URL'e giden) değerler;
    // aşağıdaki *Draft state'leri ise SADECE input'lara bağlı taslak
    // değerler — "Filtrele" butonuna basılana kadar network'e hiç
    // dokunmazlar (bkz. applyFilters). Sıralama (sort) ve kategori/alt
    // kategori seçimi BİLEREK bu deseninin DIŞINDA tutuldu — yenisahibi'nde
    // de Sırala paneli ayrı/anlık çalışıyor, kategori/alt kategori seçimi
    // de tek tıkla bağlam değiştiren bir aksiyon (ince ayar filtresi değil).
    const [minBudget, setMinBudget] = useState(() => searchParams.get("min") || "")
    const [maxBudget, setMaxBudget] = useState(() => searchParams.get("max") || "")
    const [minBudgetDraft, setMinBudgetDraft] = useState(() => searchParams.get("min") || "")
    const [maxBudgetDraft, setMaxBudgetDraft] = useState(() => searchParams.get("max") || "")
    const [sort, setSort] = useState(() => searchParams.get("sort") || "latest")
    // 2026-10-02: "" = aktif talepler, "sonuclanan" = kapanmış talepler (sonuç özetiyle).
    const [durum, setDurum] = useState(() => searchParams.get("durum") === "sonuclanan" ? "sonuclanan" : "")
    // 2026-11-17: anasayfa hızlı erişim — ?son=48s|7g (son 48 saat / 1 hafta), ?acil=1 (süresi 48 saatte dolacak).
    const [son, setSon] = useState(() => ["48s", "7g"].includes(searchParams.get("son")) ? searchParams.get("son") : "")
    const [acil, setAcil] = useState(() => searchParams.get("acil") === "1")
    // 2026-10-13: ilçe filtresi (backend GET /demands?ilce= zaten destekliyor).
    const [ilce, setIlce] = useState(() => searchParams.get("ilce") || "")

    // 2026-08-24, Gökay: "sağ üstteki Tümü ve ana kategori gösterme alanını
    // kaldır, sol tarafta zaten var, yerine search input bırakalım" — yatay
    // kategori sekme şeridi (Tümü + kök kategoriler) kaldırıldı, aynı yere
    // bir arama kutusu geldi. Backend zaten title/description/district
    // üzerinde ?search= desteğiyle geliyordu (bkz. DemandController::index),
    // sadece frontend'te hiç bağlanmamıştı. minBudget/maxBudget'teki AYNI
    // draft+uygula deseni yerine, Enter'a basınca ya da arama ikonuna
    // tıklayınca tetiklenen basit bir arama (her tuş vuruşunda istek YOK).
    const [search, setSearch] = useState(() => searchParams.get("ara") || "")
    const [searchDraft, setSearchDraft] = useState(() => searchParams.get("ara") || "")
    const applySearch = () => setSearch(searchDraft.trim())
    // Header'daki arama /market?ara=… adresine gelir; sayfa zaten açıkken de uygulansın.
    const urlAra = searchParams.get("ara") || ""
    useEffect(() => {
        setSearch(prev => (prev === urlAra ? prev : urlAra))
        setSearchDraft(prev => (prev.trim() === urlAra ? prev : urlAra))
    }, [urlAra])

    // 2026-08-24, Gökay: "bu sayfada binlerce ilan birikecek" — eskiden
    // sadece per_page=24 gönderilip backend'in current_page/last_page/total
    // bilgisi TAMAMEN atılıyordu (setDemands(res.data.data)), yani 24'ten
    // fazla sonuç olduğunda kullanıcının GERİ KALANINA erişecek hiçbir yolu
    // yoktu. Klasik, URL'e senkron (?sayfa=) numaralı sayfalama eklendi —
    // sonsuz kaydırma (infinite scroll) YERİNE bilerek: erişilebilirlik
    // (klavye/ekran okuyucu ile öngörülebilir gezinme, footer'a
    // ulaşılabilir kalması) ve performans (DOM her zaman TEK sayfalık ~24
    // satırla sınırlı kalır, sonsuz kaydırmada olduğu gibi sınırsız büyüyüp
    // tarayıcıyı yavaşlatmaz) açısından daha sağlıklı.
    const [page, setPage] = useState(() => parseInt(searchParams.get("sayfa") || "1", 10) || 1)
    const [totalPages, setTotalPages] = useState(1)
    const [totalCount, setTotalCount] = useState(0)

    // MarketPage.jsx/VitrinPage.jsx İLE AYNI Faz 4 deseni: etkin kategorinin
    // filterable=true alanları GET /categories/{slug}/filters ile çekilip
    // DynamicFilterPanel'e veriliyor. Etkin kategori değişince şema yeniden
    // çekilir ve eski filtre değerleri sıfırlanır.
    const [filterSchema, setFilterSchema] = useState([])
    const initialDynamicFilters = () => {
        const raw = searchParams.get("f")
        if (!raw) return {}
        try { return JSON.parse(raw) } catch { return {} }
    }
    const [dynamicFilters, setDynamicFilters] = useState(initialDynamicFilters)
    const [dynamicFiltersDraft, setDynamicFiltersDraft] = useState(initialDynamicFilters)

    // Taslak (draft) UYGULANMIŞ değerlerden farklıysa "Filtrele" butonu
    // bunu küçük bir noktayla belirtir — kullanıcı doldurduğu filtrelerin
    // henüz listeye yansımadığını fark etsin diye.
    const hasPendingFilters = useMemo(() => {
        return minBudgetDraft !== minBudget
            || maxBudgetDraft !== maxBudget
            || JSON.stringify(dynamicFiltersDraft) !== JSON.stringify(dynamicFilters)
    }, [minBudgetDraft, maxBudgetDraft, dynamicFiltersDraft, minBudget, maxBudget, dynamicFilters])

    // "Filtrele" butonuna basılınca taslak değerler UYGULANIR — bu, minBudget/
    // maxBudget/dynamicFilters'ı değiştirdiği için aşağıdaki mevcut fetch
    // effect'i (zaten bu üçünü dependency olarak izliyor) otomatik tetiklenir,
    // ayrı bir fetch çağrısına gerek yok.
    const applyFilters = () => {
        setDrawerOpen(false)
        setMinBudget(minBudgetDraft)
        setMaxBudget(maxBudgetDraft)
        setDynamicFilters(dynamicFiltersDraft)
    }

    const clearFilters = () => {
        setMinBudgetDraft("")
        setMaxBudgetDraft("")
        setDynamicFiltersDraft({})
        setMinBudget("")
        setMaxBudget("")
        setDynamicFilters({})
    }

    // Sayfa ilk açıldığında URL'de `f` varsa (paylaşılmış/yenilenmiş bir
    // filtre linki) yukarıdaki ilk state zaten onu taşıyor — bu effect'in
    // İLK çalışmasında dynamicFilters'ı SIFIRLAMIYORUZ (isInitialFilterRun),
    // yoksa URL'den geri yüklenen filtreler mount anında silinirdi. Sonraki
    // çalışmalarda (kullanıcı FARKLI bir kategori/alt kategori seçtiğinde)
    // eskisi gibi sıfırlanır — önceki kategorinin filtre alanları yeni
    // kategoride anlamsız kalacağı için.
    const isInitialFilterRun = useRef(true)
    useEffect(() => {
        if (isInitialFilterRun.current) {
            isInitialFilterRun.current = false
        } else {
            setDynamicFilters({})
            setDynamicFiltersDraft({}) // panel de görsel olarak boşalsın
        }
        if (!effectiveCategorySlug) { setFilterSchema([]); return }
        api.get(`/categories/${effectiveCategorySlug}/filters`, { params: { side: "customer" } })
            .then(r => setFilterSchema(r.data || []))
            .catch(() => {})
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [effectiveCategorySlug])

    // Ardı ardına gelen bir isteğin başarısız olması (429 dahil) ÖNCEKİ
    // başarılı listeyi SİLMESİN — sadece kullanıcıya küçük bir uyarı
    // gösterilir (bkz. aşağıdaki demandsError render'ı). Boş liste SADECE
    // backend gerçekten "sonuç yok" dediğinde gösterilir.
    const [demandsError, setDemandsError] = useState(false)

    const fetchDemands = () => {
        setDemandsLoading(true)
        api.get("/demands", {
            params: {
                il, per_page: 24, sort, page,
                ...(durum ? { durum } : {}),
                ...(son ? { son } : {}),
                ...(acil ? { acil: 1 } : {}),
                ...(ilce ? { ilce } : {}),
                ...(effectiveCategorySlug ? { category: effectiveCategorySlug } : {}),
                ...(minBudget ? { min_budget: minBudget } : {}),
                ...(maxBudget ? { max_budget: maxBudget } : {}),
                ...(search ? { search } : {}),
                ...(Object.keys(dynamicFilters).length > 0 ? { filters: dynamicFilters } : {}),
            },
        })
            .then(res => {
                const payload = res.data
                setDemands(payload.data || payload || [])
                setTotalPages(payload.last_page || 1)
                setTotalCount(payload.total ?? (payload.data || payload || []).length)
                setDemandsError(false)
            })
            .catch(() => setDemandsError(true))
            .finally(() => setDemandsLoading(false))
    }

    // ── PORTFÖYÜMLE EŞLEŞTİR ────────────────────────────────────────
    // 2026-08-25, Gökay isteği: "6 aracımla eşleşen talepleri yüzdesel
    // benzerlikleriyle filtrelemek istiyorum". Skorlama mantığı SIFIRDAN
    // yazılmadı — backend'de zaten PortfolioMatcher servisi ve GET
    // /agent/demands/{id}/matching-portfolio endpoint'i var (OfferModal.jsx
    // teklif verirken hangi portföy öğesinin uygun olduğunu göstermek için
    // AYNI uç noktayı kullanıyor) — o servis marka/model/bütçe/konum/yıl/
    // dinamik "eşleşmede zorunlu" alanlar gibi çok sayıda kriteri zaten
    // doğru şekilde hesaplıyor, burada TEKRAR icat etmek hem tutarsızlık
    // (teklif modalinde başka, listede başka yüzde görünmesi) hem de
    // hatalı bir kopya riski taşırdı. Bu yüzden sayfadaki her talep için
    // (o talebe teklif verirken görünen) AYNI istek paralel atılır, en iyi
    // eşleşen portföy öğesi + yüzdesi alınır.
    // 2026-11-13: anasayfa "Tüm eşleşmeleri gör" → ?eslesme=1 ile açık gelir (aşağıdaki effect ilk yüklemede tarar).
    const [matchMode, setMatchMode] = useState(() => searchParams.get("eslesme") === "1")
    const [matching, setMatching] = useState(false)
    const [matchData, setMatchData] = useState({}) // { [demandId]: { percent, title } }

    // 2026-10-17: tek istekle TÜM aktif talepler (listedeki filtrelerle) taranır —
    // eskiden sadece açık sayfadaki 24 talep puanlanıyordu (backend
    // DemandController::matchingForAgent, aynı PortfolioMatcher hesabı).
    const [matchList, setMatchList] = useState([])
    const [matchScanned, setMatchScanned] = useState(0)
    const runMatch = () => {
        setMatching(true)
        api.get("/agent/demands/matching", {
            params: {
                ...(il ? { il } : {}),
                ...(ilce ? { ilce } : {}),
                ...(effectiveCategorySlug ? { category: effectiveCategorySlug } : {}),
                ...(search ? { search } : {}),
                ...(Object.keys(dynamicFilters).length > 0 ? { filters: dynamicFilters } : {}),
            },
        })
            .then(r => {
                const list = r.data?.data || []
                setMatchList(list)
                setMatchScanned(r.data?.scanned ?? list.length)
                setMatchData(Object.fromEntries(list.map(d => [d.id, { percent: d.match_percent, title: d.match_item_title }])))
            })
            .catch(() => { setMatchList([]); setMatchData({}) })
            .finally(() => setMatching(false))
    }

    const toggleMatchMode = () => {
        if (matchMode) { setMatchMode(false); setMatchData({}); setMatchList([]); return }
        setMatchMode(true)
        runMatch()
    }

    // Filtre değişince eşleştirme modu açıksa yeniden tara.
    useEffect(() => {
        if (matchMode) runMatch()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [il, ilce, effectiveCategorySlug, search, JSON.stringify(dynamicFilters)])

    // Eşleştirme modunda liste: sunucunun döndürdüğü eşleşen talepler (yüzdeye göre).
    const displayedDemands = matchMode ? matchList : demands

    useEffect(() => {
        const script = document.createElement("script")
        script.type = "application/ld+json"
        script.text = JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
                {
                    "@type": "BreadcrumbList",
                    itemListElement: [
                        { "@type": "ListItem", position: 1, name: "Anasayfa", item: `${SITE_URL}/` },
                        { "@type": "ListItem", position: 2, name: il ? `${il} Talepleri` : "Tüm Talepler", item: pageUrl },
                    ],
                },
                {
                    "@type": "ItemList",
                    name: `${placeName} alıcı talepleri`,
                    itemListElement: demands.slice(0, 24).map((d, i) => ({
                        "@type": "ListItem", position: i + 1, name: d.title, url: `${SITE_URL}/market/${d.id}`,
                    })),
                },
            ],
        })
        document.head.appendChild(script)
        return () => script.remove()
    }, [il, demands])

    // İl değişince (farklı bir ile tıklanınca) kategori/alt kategori/bütçe
    // seçimini sıfırla — dynamicFilters zaten yukarıdaki effect'te
    // effectiveCategorySlug değişince sıfırlanıyor. Sıralama tercihi
    // (sort) kasıtlı olarak KORUNUYOR — şehir değişse de kullanıcının
    // "en çok teklif alan" gibi tercihi genelde geçerliliğini korur.
    // İLK render'da SIFIRLAMIYORUZ (isInitialCityRun) — yoksa yukarıdaki
    // useState'lerde URL'den (`?kategori=&min=&max=`) geri yüklenen
    // değerler mount anında silinirdi.
    const isInitialCityRun = useRef(true)
    useEffect(() => {
        if (isInitialCityRun.current) {
            isInitialCityRun.current = false
            return
        }
        setSelectedCategory("")
        setSelectedSubCategory("")
        setSelectedLeafCategory("")
        setMinBudget("")
        setMaxBudget("")
        setMinBudgetDraft("")
        setMaxBudgetDraft("")
        setSearch("")
        setSearchDraft("")
        setIlce("")
    }, [il])

    // İl / etkin kategori / sıralama / bütçe / detaylı filtre
    // değerlerinden HERHANGİ biri değişince listeyi yeniden çek VE URL'i
    // güncelle — TEK bir debounce'lu effect'te birleştirildi.
    //
    // 2026-08-21, Gökay: "böyle hiç olmadı, sayfa sürekli yenileniyor"
    // (kategoriye tıklayınca) — kök sebep, önceki sürümde bütçe/dinamik
    // filtreleri AYRI bir obje+debounce zincirinden geçirmekti: kategori
    // değişince dynamicFilters {} 'e sıfırlanıyor, bu YENİ bir obje
    // referansı üretiyor, o da debounce zincirini TEKRAR tetikleyip
    // ~450ms sonra İKİNCİ bir (gereksiz) fetch+URL güncellemesi
    // yapıyordu — kategori tıklamalarında liste art arda iki kez
    // yükleniyor/kayboluyor gibi görünüyordu. Çözüm: TEK bir setTimeout
    // tabanlı debounce — her bağımlılık değişikliğinde (tıklama ya da
    // yazma farketmez) önceki zamanlayıcı iptal edilip yenisi kurulur,
    // sadece son değer için TEK istek atılır.
    // İlk yüklemede (sayfa yeni açıldığında) 300ms'lik bekleme OLMADAN
    // hemen çekiliyor — kullanıcı boş boş bekleme hissetmesin diye;
    // sonraki her değişiklikte (tıklama/yazma) normal debounce uygulanır.
    // İl/kategori/sıralama/bütçe/detaylı filtrelerden biri değişince artık
    // görünmeyen bir sayfada takılı kalınmasın diye sayfa 1'e döner —
    // sadece `page`'in KENDİSİ değiştiğinde DEĞİL (o zaten kullanıcının
    // bilerek tıkladığı sayfa numarasıdır). İLK render'da SIFIRLAMIYORUZ
    // (isInitialPageResetRun) — yoksa URL'den (?sayfa=3) geri yüklenen
    // paylaşılmış bir link mount anında 1'e düşerdi.
    const isInitialPageResetRun = useRef(true)
    useEffect(() => {
        if (isInitialPageResetRun.current) {
            isInitialPageResetRun.current = false
            return
        }
        setPage(1)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [il, effectiveCategorySlug, sort, minBudget, maxBudget, dynamicFilters, search, durum, ilce, son, acil])

    const isInitialFetchRun = useRef(true)
    useEffect(() => {
        const delay = isInitialFetchRun.current ? 0 : 300
        isInitialFetchRun.current = false

        const id = setTimeout(() => {
            fetchDemands()

            const next = new URLSearchParams()
            if (selectedCategory) next.set("kategori", selectedCategory)
            if (selectedSubCategory) next.set("alt", selectedSubCategory)
            if (selectedLeafCategory) next.set("yaprak", selectedLeafCategory)
            if (selectedDeepCategory) next.set("derin", selectedDeepCategory)
            if (minBudget) next.set("min", minBudget)
            if (maxBudget) next.set("max", maxBudget)
            if (search) next.set("ara", search)
            if (sort && sort !== "latest") next.set("sort", sort)
            if (durum) next.set("durum", durum)
            if (son) next.set("son", son)
            if (acil) next.set("acil", "1")
            if (ilce) next.set("ilce", ilce)
            if (page > 1) next.set("sayfa", String(page))
            if (Object.keys(dynamicFilters).length > 0) next.set("f", JSON.stringify(dynamicFilters))
            setSearchParams(next, { replace: true })
        }, delay)

        return () => clearTimeout(id)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [il, effectiveCategorySlug, selectedCategory, selectedSubCategory, selectedLeafCategory, selectedDeepCategory, sort, minBudget, maxBudget, dynamicFilters, search, page, durum, ilce, son, acil])

    const handleCategoryTabClick = (slug) => {
        setSelectedCategory(slug)
        setSelectedSubCategory("") // ana kategori değişince alt kategori seçimi geçersiz
        setSelectedLeafCategory("")
        setSelectedDeepCategory("")
    }

    // Aynı alt kategoriye tekrar tıklanınca seçim kalkar (ana kategoriye döner).
    const handleSubCategoryClick = (rootSlug, slug) => {
        setSelectedCategory(rootSlug)
        setSelectedSubCategory(prev => prev === slug ? "" : slug)
        setSelectedLeafCategory("") // alt kategori değişince yaprak seçimi geçersiz
        setSelectedDeepCategory("")
    }

    // 2026-08-24, Gökay: referans ekran görüntüsü — "Satılık"a tıklayınca
    // altında AÇILAN kaydırmalı kutudaki yaprak kategoriler (Daire, Rezidans,
    // Müstakil Ev...). Aynı yaprağa tekrar tıklanınca seçim kalkar (alt
    // kategoriye döner) — handleSubCategoryClick'teki AYNI aç/kapa deseni.
    const handleLeafClick = (rootSlug, subSlug, leafSlug) => {
        setSelectedCategory(rootSlug)
        setSelectedSubCategory(subSlug)
        setSelectedLeafCategory(prev => prev === leafSlug ? "" : leafSlug)
        setSelectedDeepCategory("")
    }
    // Seçili yaprağın (ör. Konut) alt kategorileri — liste üstünde seçim satırı olarak
    const deepOptions = (() => {
        const root = categoryTabs.find(c => c.slug === selectedCategory)
        const sub = root?.children?.find(c => c.slug === selectedSubCategory)
        const leaf = sub?.children?.find(c => c.slug === selectedLeafCategory)
        return leaf?.children || []
    })()

    // 2026-08-23, Gökay: sidebar_menu.tsx'i besleyen veri — categoryTabs'ı
    // (GET /categories) menuData şekline çevirir: ad eşleşmesiyle ikon/renk
    // (bkz. dosya başı ROOT_ICON_MAP/SUB_ICON_MAP/ROOT_STYLE_MAP), gerçek
    // demand_count, ve gerçek onSelect callback'leri. Eşleşmeyen kategori
    // adları da (ikon/renk olmadan, varsayılan mor tonuyla) render edilir —
    // sayfa asla kırılmaz. CategorySidebarMenu.jsx'in beklediği şekil:
    // 2. seviyenin çocukları `leafItems` (CategoryAccordionSidebar.jsx'teki
    // gibi iç içe `subItems` DEĞİL), kök öğede `color`/`hoverBg`/`dot`/
    // `isCar`/`isExpanded` alanları VAR.
    const menuData = categoryTabs.map(root => {
        const style = ROOT_STYLE_MAP[norm(root.name)] || DEFAULT_ROOT_STYLE
        return {
            id: root.slug,
            title: root.name,
            icon: ROOT_ICON_MAP[norm(root.name)] || null,
            // 2026-08-24, Gökay: "vasıta ile ilgili ikonlar Font Awesome fa-solid
            // fa-car olsun" — kök seviyede sadece Vasıta için FA glyph'ine geçiliyor.
            isCar: norm(root.name) === norm("Vasıta"),
            color: style.color,
            hoverBg: style.hoverBg,
            dot: style.dot,
            count: cityStats ? cityCount(root) : 0, // şehre özel (bkz. cityStats)
            isExpanded: !!expandedRoots[root.slug],
            active: selectedCategory === root.slug && !selectedSubCategory,
            onSelect: () => handleCategoryTabClick(root.slug),
            subItems: (root.children || []).map(sub => ({
                id: sub.slug,
                title: sub.name,
                icon: SUB_ICON_MAP[norm(sub.name)] || null,
                count: cityStats ? cityCount(sub) : 0,
                active: selectedSubCategory === sub.slug,
                onSelect: () => handleSubCategoryClick(root.slug, sub.slug),
                // 2026-08-24, Gökay: referans ekran görüntüsü — bir alt kategoriye
                // tıklanınca, KENDİ çocukları (yaprak kategoriler) altında AÇILAN
                // bir listede gösteriliyor. GET /categories zaten 4 seviyeye kadar
                // eager-load yaptığı için sub.children HAZIR.
                leafItems: (sub.children || []).map(leaf => ({
                    id: leaf.slug,
                    title: leaf.name,
                    count: cityStats ? cityCount(leaf) : 0,
                    active: selectedLeafCategory === leaf.slug,
                    onSelect: () => handleLeafClick(root.slug, sub.slug, leaf.slug),
                })),
            })),
        }
    })

    const districtOptions = Object.entries(cityStats?.district_counts || {})
    // Türkiye geneli: il seçilince o ilin sayfasına geçilir (kategori/durum korunur).
    const goToCity = name => {
        if (!name) return
        const q = new URLSearchParams()
        if (selectedCategory) q.set("kategori", selectedCategory)
        if (durum) q.set("durum", durum)
        navigate(`/talepler/il/${encodeURIComponent(name)}${q.toString() ? `?${q}` : ""}`)
    }
    const mobileFilterCount = [effectiveCategorySlug, ilce, minBudget || maxBudget, Object.keys(dynamicFilters).length > 0].filter(Boolean).length

    // Aktif / Sonuçlanan — kategori kartının üstünde; telefonda listenin üstünde de.
    // 2026-11-17: W73 StatusSwitchWidget — iki seçim kutusu (sayı + alt yazı) ve sonuçlanma oranı çubuğu.
    const durumTabs = (
        <StatusSwitchWidget value={durum} onChange={setDurum} active={cityStats?.active} closed={cityStats?.closed} todayAdded={cityStats?.today_added} />
    )

    // Sol sütun içeriği — masaüstünde sütunda, telefonda çekmecede (tek render).
    const sidebar = (
        <>
            {/* 2026-10-13, Gökay: "ücretsiz talep oluştur butonunu sol taraf kategori üzerine al" */}
            {cityStats?.active !== 0 && <CreateDemandButton />}
            {/* 2026-08-24, Gökay: "tümü seçeneğini kaldıralım, sadece ana
                kategoriler gözüksün, alt kategoriye tıklayınca ilgili
                filtreler gözüksün ama hepsi tek bir div çerçevesi içinde
                olsun ayrı ayrı değil" — kategori menüsü ("Tümü" satırı
                kaldırıldı) ve altındaki Filtrele paneli artık TEK bir dış
                çerçevede (bordered={false} + border-t ile ayrılan tek
                bölüm) — iki ayrı kutu/gölge yerine tek kart.
                2026-09-03, Gökay: "Anasayfadaki kategori menüsünü direkt
                oraya kopyala"/"kes ve sayfasına koy" birkaç kez denenip her
                seferinde "geri al" dendi — kategori menüsü TEKRAR kendi
                paylaşılan bileşeni CategorySidebarMenu (bkz. components/
                category/CategorySidebarMenu.jsx, Anasayfa'ya GÖRSEL olarak
                benzetilmiş, gerçek filtrelemeyi kendi callback'leriyle
                yürüten sürüm). */}
            {/* 2026-09-29, Gökay: Anasayfa menü kartıyla aynı — border yok, rounded-lg. */}
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                {/* 2026-10-13, Gökay: Aktif / Sonuçlanan kategori kartının içinde, en üstte.
                    Aktif = açık zarf, sonuçlanan = kapalı zarf; seçim listeyi ve kategori sayılarını değiştirir. */}
                <div className="p-2 border-b border-gray-100">
                    {durumTabs}
                </div>
                <CategorySidebarMenu
                    menuData={menuData}
                    onToggle={toggleRoot}
                    bordered={false}
                />

                {/* FİLTRELE PANELİ — 2026-08-21, Gökay: "yenisahibi.com.tr/
                    emlak?kategori=Konut sol tarafta konuta ait filtreler
                    gözüküyor burayı iyi incele" isteği üzerine referans
                    incelemesi. O sitede (bir İLAN sitesi) tüm alanlar
                    doldurulup EN ALTTAKİ "Ara" butonuna basılınca TEK istekle
                    uygulanıyor — hiçbir alan anlık istek atmıyor. Bizim talep
                    sitesi olmamız burada bir engel değil: kategoriye özel
                    filtrelenebilir alanlar (DynamicFilterPanel, admin'in
                    "filterable" işaretlediği form alanlarından geliyor) zaten
                    AYNI mantıkla çalışıyor, sadece SUNUM/tetikleme deseni
                    farklıydı. Bütçe + dinamik filtreler artık BU panelde
                    taslak (Draft) tutuluyor, "Filtrele" butonuna basılana
                    kadar hiçbir network isteği atılmıyor — önceki
                    canlı-debounce yaklaşımının kök sebep olduğu 429/flicker
                    bug'larını (bkz. dosya başındaki notlar) bu tasarım
                    kökten ortadan kaldırıyor.
                    2026-08-24, Gökay: "flitreler alt kategorilere tıklanınca
                    gelsin" — panel artık SADECE bir alt kategori (selectedSubCategory)
                    seçiliyken render ediliyor, ana kategori tek başına yeterli
                    değil (Bütçe genel bir filtre olsa da, kategoriye özel bir
                    seçim yapılmadan filtre alanı göstermek kafa karıştırıyordu).
                    2026-08-24 (2. geri bildirim), Gökay: "seçeneklere her
                    tıklamada sayfa yenileniyor gibi çok saçma bir görüntü
                    oluşturuyor" — kök sebep bu paneli `{cond && (...)}` ile
                    ANİDEN DOM'a ekleyip/çıkarmaktı (sol sidebar'ın sticky
                    yüksekliği her tıklamada zıplıyordu). Kategori ağacındaki
                    kök genişlet/daralt (bkz. CategorySidebarMenu.jsx
                    item.isExpanded) İLE AYNI max-height/opacity geçiş deseni
                    buraya da uygulandı — panel artık PÜskürmüyor, yumuşakça
                    açılıp kapanıyor. */}
                <div className={`overflow-hidden transition-all duration-300 ease-in-out ${selectedSubCategory ? "max-h-[900px] opacity-100" : "max-h-0 opacity-0"}`}>
                    <div className="border-t border-gray-100">
                        <div className="p-3 flex items-center justify-between">
                            <h2 className="text-body font-semibold text-gray-900 flex items-center gap-1.5">
                                <Filter size={14} className="text-gray-400" /> Filtrele
                                {hasPendingFilters && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-purple-500" title="Uygulanmamış değişiklikler var" />
                                )}
                            </h2>
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="text-meta font-medium text-gray-500 hover:text-gray-800 transition-colors flex items-center gap-1"
                            >
                                <X size={12} /> Temizle
                            </button>
                        </div>

                        <div className="p-3 pt-0">
                            {/* 2026-08-23, Gökay: referans (sahibinden tarzı) sol filtre
                                sidebar'ı — Bütçe artık DynamicFilterPanel'in kendi
                                bölümleriyle AYNI katlanabilir kabuğu (CollapsibleSection)
                                paylaşıyor, tek dikey liste halinde. */}
                            {isAdmin && <CollapsibleSection title="Bütçe (₺)">
                                <div className="flex items-center gap-1.5">
                                    <input aria-label="En düşük bütçe"
                                        type="number" placeholder="Min" value={minBudgetDraft}
                                        onChange={e => setMinBudgetDraft(e.target.value)}
                                        className="w-full min-h-[36px] px-2.5 py-2 bg-white border border-gray-300 hover:border-gray-400 rounded-md text-meta text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-colors placeholder:text-gray-400"
                                    />
                                    <span className="text-gray-300 text-meta flex-shrink-0">—</span>
                                    <input aria-label="En yüksek bütçe"
                                        type="number" placeholder="Maks" value={maxBudgetDraft}
                                        onChange={e => setMaxBudgetDraft(e.target.value)}
                                        className="w-full min-h-[36px] px-2.5 py-2 bg-white border border-gray-300 hover:border-gray-400 rounded-md text-meta text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 transition-colors placeholder:text-gray-400"
                                    />
                                </div>
                            </CollapsibleSection>}

                            {/* Kategoriye özel detaylı filtreler — etkin kategori (alt
                                kategori seçiliyse o, değilse ana kategori) filterable=true
                                alan taşıyorsa görünür (bkz. yukarıdaki filterSchema effect
                                notu). DynamicFilterPanel artık KENDİ bölüm başlıklarını
                                (field.section) CollapsibleSection ile gösteriyor, ayrıca
                                bir "Detaylar" etiketine gerek yok. bordered={false}: bu
                                panel zaten üstteki "Filtrele" kartının içinde, KENDİ
                                çerçevesi olursa çerçeve içinde çerçeve görünürdü. */}
                            {filterSchema.length > 0 && (
                                <DynamicFilterPanel schema={filterSchema} values={dynamicFiltersDraft} onChange={setDynamicFiltersDraft} bordered={false} className="p-0" />
                            )}

                            <button
                                type="button"
                                onClick={applyFilters}
                                className="w-full mt-3 min-h-[40px] flex items-center justify-center gap-1.5 bg-brand hover:bg-brand-hover text-ink py-2.5 rounded-lg text-meta font-semibold transition-colors shadow-sm"
                            >
                                <Filter size={14} /> Filtreyi Uygula
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            {/* 2026-10-13: sol sütunun altı boş kalıyordu — talebi en çok olan ilçeler;
                tıklayınca ilçe filtresi uygulanır (yeniden tıklayınca kalkar). */}
            {districtOptions.length > 0 && durum === "" && (
                <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-labelledby="popular-districts">
                    <h2 id="popular-districts" className="px-4 pt-3 pb-1.5 text-meta font-semibold text-gray-500">{isNational ? "Talep olan iller" : "Talep olan ilçeler"}</h2>
                    <ul className="pb-1.5">
                        {districtOptions.slice(0, 8).map(([name, n]) => (
                            <li key={name}>
                                <button type="button" onClick={() => isNational ? goToCity(name) : setIlce(prev => prev === name ? "" : name)} aria-pressed={isNational ? undefined : ilce === name}
                                        className={`w-full flex items-center gap-2 px-4 py-2 text-body text-left transition-colors ${ilce === name ? "bg-purple-50 text-purple-800 font-semibold" : "text-gray-700 hover:bg-gray-50"}`}>
                                    <MapPin size={13} className={ilce === name ? "text-purple-700" : "text-gray-400"} aria-hidden="true" />
                                    <span className="flex-1 truncate">{name}</span>
                                    <span className="text-label tabular-nums text-gray-500">{n}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            {!isDesktop && (
                <button type="button" onClick={() => setDrawerOpen(false)}
                        className="sticky bottom-0 w-full min-h-[44px] rounded-lg bg-brand hover:bg-brand-hover text-ink text-body font-semibold shadow-md">
                    {demandsLoading ? "Yükleniyor…" : `${totalCount.toLocaleString("tr-TR")} talebi göster`}
                </button>
            )}
        </>
    )

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            <div className="flex flex-col flex-1 w-full">
                <main className={`max-w-site mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>
                    {/* 2026-08-24, Gökay: "kullanılabilirlik analizi" — bu sayfada (site
                        genelinde en trafikli sayfalardan biri) hiç <h1> yoktu, sayfa
                        semantik olarak "başlıksızdı" (SEO + ekran okuyucu navigasyonu
                        kaybı). Breadcrumb + arama kutusundaki "{il} içinde ara" zaten
                        görsel olarak konumu yeterince belirttiği için mevcut tasarımı
                        bozmamak adına GÖRSEL OLARAK gizli (sr-only) ama DOM'da gerçek
                        bir h1 — tarayıcı ekranda görünmez, ekran okuyucu ve arama
                        motorları için sayfa başlığı olarak okunur. */}
                    {/* 2026-09-30: sr-only h1 yerine GÖRÜNÜR şehir başlık kartı — hangi
                        şehirde olunduğu, aktif talep/teklif özeti ve talep oluşturma. */}

                    {/* 2026-10-13, Gökay: "sol, orta ve sağ olmak üzere üç parçalı; solda
                        sadece kategori menüleri kalsın, diğerleri sağ sütuna; sağ ve sol
                        genişlikler aynı" — 3 / 6 / 3. Telefonda sıra: liste, sağ sütun
                        (harita/özet/talep oluştur/satıcı), kategori menüsü. */}
                    {/* 2026-11-09, Gökay: üstteki reklam alanı kaldırıldı; yerine il adı,
                        ilçe, sayı, eşleştir, arama, sıralama, radar — soldan başlayan tam
                        genişlik; 2026-11-10: zemin ve yükseklik sağdaki "Haritada görüntüle" ile aynı (gray-200, 60px), toplam sayaç kaldırıldı. Arama kutusu orta
                        sütun genişliğinde. Masaüstünde tek satır, alttaki 3/6/3 sütunlarla hizalı:
                        sol = il adı, orta = arama, sağ = eşleştir/sıralama/radar. */}
                    <div className="mb-4 space-y-3 p-3 rounded-lg bg-gray-200 tm-stripes lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-center lg:h-[60px] lg:py-0 lg:px-3">
                        <section className="flex items-center gap-2 min-w-0 lg:col-span-3" aria-labelledby="city-title">
                            <h1 id="city-title" className="text-title font-semibold text-gray-900 leading-tight flex items-center gap-1.5 min-w-0 flex-1 sm:flex-none shrink sm:max-w-[280px] lg:flex-1 lg:max-w-none">
                                <MapPin size={16} className="text-purple-700 shrink-0 hidden sm:block" aria-hidden="true" />
                                <span className="truncate">{il || "Türkiye geneli"}</span><span className="sr-only"> Talepleri</span>
                            </h1>
                            {/* 2026-10-13, Gökay: ilçe seçimi sol sütundan il adının yanına alındı;
                                yalnızca aktif talebi olan ilçeler (il özeti district_counts). */}
                            {districtOptions.length > 0 && (
                                <div className="relative min-w-0 w-[106px] sm:w-[180px] lg:w-[120px] shrink-0">
                                    <select value={isNational ? "" : ilce} onChange={e => isNational ? goToCity(e.target.value) : setIlce(e.target.value)} aria-label={isNational ? "İl" : "İlçe"}
                                            className="appearance-none w-full h-9 pl-2.5 pr-7 bg-white border border-gray-300 hover:border-gray-400 rounded-md text-body text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 cursor-pointer truncate">
                                        <option value="">{isNational ? "Tüm iller" : "Tüm ilçeler"}</option>
                                        {districtOptions.map(([name, n]) => <option key={name} value={name}>{name}{durum ? "" : ` (${n})`}</option>)}
                                        {!isNational && ilce && !districtOptions.some(([name]) => name === ilce) && <option value={ilce}>{ilce}</option>}
                                    </select>
                                    <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" aria-hidden="true" />
                                </div>
                            )}
                            <span className="hidden sm:block lg:hidden flex-1" aria-hidden="true" />
                        </section>
                        {/* 2026-10-13, Gökay: arama satırı — arama kutusu ve sıralama (telefonda
                            + kategori çekmecesi düğmesi). Aktif/Sonuçlanan kategori kartında. */}
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0 lg:contents">
                        <div className="relative basis-full sm:basis-auto flex-1 min-w-0 lg:col-span-6">
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                            <input
                                type="text"
                                value={searchDraft}
                                onChange={e => setSearchDraft(e.target.value)}
                                onKeyDown={e => { if (e.key === "Enter") applySearch() }}
                                placeholder="Talep ara..."
                                aria-label={il ? `${il} içinde talep ara` : "Talep ara"}
                                className="w-full h-9 pl-8 pr-8 bg-white shadow-sm border border-transparent hover:border-gray-300 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-200 rounded-md text-body text-gray-900 outline-none transition-colors placeholder:text-gray-400"
                            />
                            {/* Liste arka planda yenilenirken tek gösterge (2026-08-24 notu). */}
                            {demandsLoading && demands.length > 0 && (
                                <Loader2 size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-400 animate-spin" />
                            )}
                        </div>
                        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 lg:col-span-3 lg:min-w-0">
                            {canMatchPortfolio && (
                                <button
                                    type="button"
                                    onClick={toggleMatchMode}
                                    disabled={matching}
                                    title={matchMode ? "Eşleştirmeyi kapat" : "Portföyümle eşleştir"}
                                    aria-label={matchMode ? "Eşleştirmeyi kapat" : "Portföyümle eşleştir"}
                                    className={`flex-shrink-0 h-9 flex items-center gap-1.5 px-2.5 rounded-md text-meta font-semibold border transition-colors disabled:opacity-60 ${
                                        matchMode
                                            ? "bg-brand border-brand-hover text-ink"
                                            : "bg-white border-gray-300 text-gray-700 hover:border-gray-400"
                                    }`}
                                >
                                    {matching
                                        ? <Loader2 size={12} className="animate-spin" />
                                        : <Sparkle size={12} className={matchMode ? "text-white" : "text-purple-500"} />}
                                    <span className="whitespace-nowrap hidden sm:inline lg:hidden">{matchMode ? "Kapat" : "Eşleştir"}</span>
                                </button>
                            )}
                        <div className="relative flex-1 min-w-0 sm:flex-none lg:flex-1">
                            <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sıralama"
                                    className="appearance-none h-9 w-full sm:w-[104px] lg:w-full pl-2.5 pr-7 bg-white shadow-sm border border-transparent hover:border-gray-300 rounded-md text-meta text-gray-900 outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 cursor-pointer transition-colors truncate">
                                {sortOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                            <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                        </div>
                        {/* Radar (2026-10-13): o anki seçim (il, ilçe, kategori, filtre, arama) kaydedilir.
                            Uzun il adlarında üst satırdan taşıyordu — arama satırına alındı; telefonda sadece ikon. */}
                        {durum === "" && (
                            <RadarButton compact criteria={{ il, ilce, category_slug: effectiveCategorySlug, filters: dynamicFilters, search }} />
                        )}
                        {/* Telefonda kategori/filtre çekmecesi (sol sütun). */}
                        {!isDesktop && (
                            <button type="button" onClick={() => setDrawerOpen(true)} aria-haspopup="dialog" aria-label="Kategoriler ve filtreler"
                                    className="relative h-9 shrink-0 flex items-center gap-1.5 px-2.5 rounded-md bg-white shadow-sm text-meta font-semibold text-gray-800">
                                <SlidersHorizontal size={14} className="text-purple-700" aria-hidden="true" /> Kategori
                                {mobileFilterCount > 0 && <span className="min-w-[17px] h-[17px] px-1 rounded-full bg-brand text-ink text-[10px] flex items-center justify-center">{mobileFilterCount}</span>}
                            </button>
                        )}
                        </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {isDesktop && (
                            <aside className="lg:col-span-3 min-w-0" aria-label="Kategoriler">
                                <div className="space-y-4 lg:sticky lg:top-4">{sidebar}</div>
                            </aside>
                        )}
                        <div className="lg:col-span-6 min-w-0">
                                {deepOptions.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Alt kategori">
                                        {[{ slug: "", name: "Tümü" }, ...deepOptions].map(c => {
                                            const on = selectedDeepCategory === c.slug
                                            return (
                                                <button key={c.slug || "all"} type="button" aria-pressed={on}
                                                        onClick={() => { setSelectedDeepCategory(c.slug); setPage(1) }}
                                                        className={`h-8 px-3 rounded-md text-meta font-semibold border transition-colors ${on ? "bg-header border-header text-white" : "bg-white border-gray-300 text-gray-700 hover:border-gray-400"}`}>
                                                    {c.name}
                                                </button>
                                            )
                                        })}
                                    </div>
                                )}
                                {/* 2026-10-01, Gökay: breadcrumb kaldırıldı; şehir başlık kartı
                                    sağ sütunun üstüne alındı (sol menüyle aynı hizadan başlar) —
                                    üstte başlık, altta üç büyük sayı kutusu. */}
                                {/* 2026-10-01: kompakt şehir başlığı (yükseklik yarıya indi) — açıklama
                                    cümlesi karttan kaldırıldı, sayfanın meta açıklamasına taşındı
                                    (bkz. yukarıdaki useEffect); sayı kutularında ikon yok. */}
                                {/* 2026-10-01: tek satır araç çubuğu (60 px, soldaki "Haritada görüntüle" ile aynı
                                    yükseklik) — il adı + arama + Portföyümle Eşleştir + sıralama. Sayılar sol
                                    sütuna taşındı. */}
                                {/* 2026-10-13, Gökay: "paylaş butonuna gerek yok; il adı, arama,
                                    portföyümle eşleştir ve filtre tek satıra güzelce sığsın" —
                                    Aktif/Sonuçlanan sol menünün üstüne taşındı; eşleştir ve
                                    sıralama küçültüldü. Arama kutusu aşağıda kendi satırında. */}
                                {/* 2026-11-17: hızlı erişimden gelen süzgeç rozetleri (kaldırılabilir). */}
                                {(son || acil) && (
                                    <div className="mb-3 flex flex-wrap gap-1.5">
                                        {son && <button type="button" onClick={() => setSon("")} className="h-8 px-3 rounded-full bg-ink text-brand text-meta font-semibold flex items-center gap-1.5">{son === "48s" ? "Son 48 saat" : "Son 1 hafta"} <span aria-hidden="true">×</span><span className="sr-only">süzgecini kaldır</span></button>}
                                        {acil && <button type="button" onClick={() => setAcil(false)} className="h-8 px-3 rounded-full bg-ink text-brand text-meta font-semibold flex items-center gap-1.5">Acil · süresi 48 saatte doluyor <span aria-hidden="true">×</span><span className="sr-only">süzgecini kaldır</span></button>}
                                    </div>
                                )}
                                {/* 2026-10-13: telefonda Aktif/Sonuçlanan listenin hemen üstünde de var —
                                    sadece çekmecede kalınca "Sonuçlanan" hiç görülmüyordu. */}
                                {!isDesktop && <div className="mb-3 bg-white rounded-lg shadow-sm p-1">{durumTabs}</div>}
                                {/* Bağlantı/hız sınırı hatası uyarısı — 2026-08-21, Gökay:
                                    "429 Too Many Requests" + "talepler bazen kayboluyor"
                                    şikayeti. Liste artık hata anında SESSİZCE boşalmıyor
                                    (bkz. fetchDemands), bunun yerine kullanıcıya kısa bir
                                    bilgi veriliyor. */}
                                {demandsError && (
                                    <div className="mb-3 flex items-center gap-1.5 text-meta font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                                        <WifiOff size={12} className="flex-shrink-0" />
                                        Sunucuyla bağlantıda geçici bir sorun oldu{demands.length > 0 ? " — son yüklenen sonuçlar gösteriliyor." : ", lütfen birkaç saniye sonra tekrar deneyin."}
                                    </div>
                                )}

                                {/* TALEPLER — Anasayfa'daki liste satırı İLE AYNI tasarım
                                    (bkz. HomePage.jsx: varsayılan bg-purple-50, hover'da
                                    bg-white — 2026-08-20 Gökay isteğiyle "ters mantık").
                                    2026-08-24, Gökay: "seçeneklere her tıklamada sayfa
                                    yenileniyor gibi çok saçma bir görüntü" — önce liste her
                                    yenilemede TAMAMEN 6 gri iskelete boşalıyordu, bunu bir
                                    opacity soluklaşma geçişiyle yumuşattım; Gökay sonra BU
                                    geçişin KENDİSİNİN de "yenileniyor" hissi verdiğini fark
                                    etti (haklı — her tıklamada listenin görünür şekilde
                                    solup netleşmesi hâlâ bir "animasyonlu açılış"). Artık
                                    liste arka planda yenilenirken HİÇBİR GÖRSEL DEĞİŞİKLİK
                                    YOK (opacity/skeleton yok) — eski satırlar donuk durur,
                                    yeni veri gelince SESSİZCE yerlerini alır. Kullanıcıya
                                    "bir şeyler oluyor" bilgisi, listeye hiç dokunmadan,
                                    arama kutusunun sağındaki küçük dönen ikonla veriliyor
                                    (aşağıda) — tek gösterge O, liste sabit kalıyor. */}
                                <ul className="flex flex-col relative">
                                    {(demandsLoading && demands.length === 0) || (matchMode && matching && demands.length === 0) ? (
                                        [...Array(6)].map((_, i) => (
                                            <li key={i} className="bg-white border border-gray-200 rounded-md mb-2 flex items-center gap-3 p-2.5 skeleton" aria-hidden="true">
                                                <div className="w-9 h-9 rounded-md bg-gray-100 shrink-0" />
                                                <div className="flex-1 space-y-2"><div className="h-3 w-1/2 bg-gray-100 rounded" /><div className="h-2.5 w-1/4 bg-gray-100 rounded" /></div>
                                                <div className="w-16 h-7 rounded-md bg-gray-100 shrink-0" />
                                            </li>
                                        ))
                                    ) : demands.length === 0 ? (
                                        // 2026-08-24, Gökay: "Türkiye geneline aç" öncesi denetim —
                                        // bu boş durum düz metindi, MarketPage/VitrinPage/
                                        // PortfolioCategoryPage/DashboardPage'in HEPSİNDE kullanılan
                                        // "ikon kutusu + kalın başlık + açıklama" deseniyle
                                        // tutarsızdı. Aynı desene getirildi.
                                        // 2026-09-30: boş durum yeniden tasarlandı — şehirde HİÇ talep yoksa
                                        // "ilk talebi siz oluşturun" + talep oluşturma butonu; filtre
                                        // sonucu boşsa filtreyi temizleme önerisi. Altında (şehir boşsa)
                                        // Türkiye genelindeki son talepler listeleniyor (aşağıda).
                                        <li className="bg-white rounded-lg shadow-sm px-6 py-10 text-center">
                                            <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4 text-gray-400">
                                                {cityStats?.active === 0 ? <MapPin size={20} /> : <Search size={20} />}
                                            </div>
                                            {durum === "sonuclanan" ? (
                                                <>
                                                    <p className="text-[15px] font-semibold text-gray-900">{inPlace} son 6 ayda sonuçlanan talep yok</p>
                                                    <p className="text-body text-gray-500 mt-1 max-w-md mx-auto">Satışla, süre dolumuyla ya da talep sahibince kapanan talepler burada sonuçlarıyla birlikte listelenir.</p>
                                                    <button type="button" onClick={() => setDurum("")}
                                                            className="mt-4 inline-flex items-center gap-1.5 min-h-[40px] px-4 bg-white border border-gray-300 hover:border-gray-400 rounded-lg text-meta font-semibold text-gray-700">
                                                        Aktif taleplere dön
                                                    </button>
                                                </>
                                            ) : cityStats?.active === 0 ? (
                                                <>
                                                    <p className="text-[15px] font-semibold text-gray-900">{inPlace} henüz açık talep yok</p>
                                                    {!isAgent && <p className="text-body text-gray-500 mt-1 max-w-md mx-auto">İlk talebi siz oluşturun; {inPlaceKi} onaylı satıcılar size teklif göndersin.</p>}
                                                    <div className="max-w-[300px] mx-auto mt-5 text-left"><CreateDemandButton /></div>
                                                </>
                                            ) : (
                                                <>
                                                    <p className="text-[15px] font-semibold text-gray-900">Bu filtrelere uyan talep bulunamadı</p>
                                                    <p className="text-body text-gray-500 mt-1">{inPlace} {cityStats?.active ?? ""} aktif talep var — filtreleri değiştirmeyi deneyin.</p>
                                                    <button type="button" onClick={clearFilters}
                                                            className="mt-4 inline-flex items-center gap-1.5 min-h-[40px] px-4 bg-white border border-gray-300 hover:border-gray-400 rounded-lg text-meta font-semibold text-gray-700 transition-colors">
                                                        <X size={14} /> Filtreleri Temizle
                                                    </button>
                                                </>
                                            )}
                                        </li>
                                    ) : matchMode && matching && matchList.length === 0 ? (
                                        <li className="bg-white rounded-lg shadow-sm px-6 py-10 text-center text-body text-gray-500 flex items-center justify-center gap-2">
                                            <Loader2 size={16} className="animate-spin text-purple-600" /> Portföyünüz tüm taleplerle karşılaştırılıyor…
                                        </li>
                                    ) : matchMode && !matching && displayedDemands.length === 0 ? (
                                        // Eşleştirme modu açık, istekler bitti ama eşiği (%40) geçen
                                        // hiçbir talep yok — "filtreye uyan yok" ile karışmasın diye
                                        // ayrı, portföye özel bir boş durum.
                                        <li className="bg-white rounded-lg shadow-sm px-6 py-10 text-center">
                                            <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4 text-gray-400">
                                                <Sparkle size={20} />
                                            </div>
                                            <p className="text-[15px] font-semibold text-gray-900">Portföyünüzle eşleşen bir talep bulunamadı</p>
                                            <p className="text-body text-gray-500 mt-1">{inPlaceKi} {matchScanned} aktif talepten hiçbiri portföyünüzdeki ilanlarla yeterince uyuşmuyor</p>
                                        </li>
                                    ) : displayedDemands.map((d, i) => (
                                        <Fragment key={d.id}>
                                            <DemandRow compact inCity={!isNational} demand={d} matchPercent={matchMode ? (matchData[d.id]?.percent ?? null) : null} />
                                            {/* 2026-10-07: sponsorlu alan, bu ile hedeflenmiş reklamlar öncelikli — bkz. AdSlot.jsx */}
                                            {isAdAfter(i, displayedDemands.length) && <li className="list-none mb-2"><AdSlot placement="list_inline" variant="banner" il={il} /></li>}
                                        </Fragment>
                                    ))}
                                </ul>

                                {nationalLatest.length > 0 && demands.length === 0 && !demandsLoading && (
                                    <section className="mt-6" aria-labelledby="national-latest">
                                        <div className="flex items-center justify-between mb-3">
                                            <h2 id="national-latest" className="text-emph font-semibold text-gray-900">Türkiye genelindeki son talepler</h2>
                                            <Link to="/market" className="text-meta font-semibold text-gray-600 hover:text-gray-900 inline-flex items-center gap-1">
                                                Tüm Talepler <ChevronRight size={14} />
                                            </Link>
                                        </div>
                                        <ul className="flex flex-col">
                                            {nationalLatest.map(d => <DemandRow key={d.id} compact demand={d} />)}
                                        </ul>
                                    </section>
                                )}

                                {/* 2026-08-24, Gökay: "binlerce ilan birikecek, hız ve
                                    erişilebilirlik yönünden en sağlıklısı" isteği üzerine
                                    eklendi. Sonsuz kaydırma (infinite scroll) YERİNE klasik
                                    numaralı sayfalama tercih edildi çünkü:
                                    - Performans: DOM'da her zaman en fazla 24 satır kalıyor,
                                      binlerce ilan birikse bile sayfa asla ağırlaşmıyor.
                                    - Erişilebilirlik: klavye/ekran okuyucu kullanıcıları
                                      belirli bir sayfaya (aria-current, gerçek <button>'lar)
                                      doğrudan gidebiliyor; sonsuz kaydırmada Footer'a hiç
                                      ulaşılamaz ve odak yönetimi ciddi bir sorun olurdu.
                                    - Paylaşılabilirlik: ?sayfa=3 URL'e yazıldığı için link
                                      paylaşılabiliyor, geri/ileri tuşları çalışıyor. */}
                                {!matchMode && !demandsLoading && totalPages > 1 && (
                                    <Pagination
                                        page={page}
                                        totalPages={totalPages}
                                        totalCount={totalCount}
                                        onChange={(p) => {
                                            setPage(p)
                                            window.scrollTo({ top: 0, behavior: "smooth" })
                                        }}
                                    />
                                )}
                        </div>
                        <aside className="lg:col-span-3 min-w-0" aria-label={`${placeName} özeti`}>
                            <div className="space-y-4 lg:sticky lg:top-4">
                                {/* Telefonda talep oluşturma düğmesi sol sütunla çekmeceye gitti; burada da görünsün. */}
                                {!isDesktop && cityStats?.active !== 0 && <CreateDemandButton />}
                                {/* 2026-11-17: W29 ilçelere göre talepler (yalnızca il sayfasında, en az 2 ilçe). */}
                                <CityDistrictsWidget il={il} />
                                {/* 2026-10-01: bu ilin talepleri talep haritasında (il seçili açılır). */}
                                <Link to={il ? `/harita?il=${encodeURIComponent(il)}` : "/harita"}
                                      className="group h-[60px] flex items-center gap-3 px-4 rounded-lg bg-gray-200 tm-stripes transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/40">
                                    {/* Anasayfadaki "Vasıta Arıyorum" satırıyla aynı: harita grisi zemin, beyaz ikon kutusu, hover'da mor. */}
                                    <span className="w-9 h-9 rounded-md bg-white text-gray-700 group-hover:bg-brand group-hover:text-ink flex items-center justify-center shrink-0 transition-colors">
                                        <MapIcon size={18} aria-hidden="true" />
                                    </span>
                                    <span className="flex-1 min-w-0">
                                        <span className="block text-emph font-semibold text-gray-900 leading-tight">Haritada görüntüle</span>
                                        <span className="block text-meta text-gray-600 truncate mt-0.5">{il ? `${il} taleplerini` : "Tüm talepleri"} haritada görün</span>
                                    </span>
                                    <ChevronRight size={16} className="text-gray-500 group-hover:text-gray-800 shrink-0" aria-hidden="true" />
                                </Link>
                                {/* Şehir özeti — haritada görüntüle butonunun altında (2026-10-01). */}
                                <section className="bg-white rounded-lg shadow-sm overflow-hidden" aria-label={`${placeName} özeti`}>
                                    {/* 2026-10-13: sıfır olan kutular gizli (boş il "0 0 0" göstermesin);
                                        altında son talebin ne zaman geldiği. */}
                                    {(() => {
                                        const boxes = [
                                            { id: "active", label: "Aktif talep", value: cityStats?.active },
                                            { id: "today", label: "Bugün eklenen", value: cityStats?.today_added },
                                            { id: "offers", label: "Verilen teklif", value: cityStats?.offers },
                                        ].filter(b => !cityStats || b.value > 0)
                                        if (boxes.length === 0) return null
                                        return (
                                            <dl className={`grid divide-x divide-gray-100 ${["grid-cols-1", "grid-cols-2", "grid-cols-3"][boxes.length - 1]}`}>
                                                {boxes.map(({ id, label, value }) => (
                                                    <div key={id} className="px-1 py-3 flex flex-col-reverse items-center justify-center text-center gap-1">
                                                        <dt className="text-label leading-tight text-gray-500">{label}</dt>
                                                        <dd className="text-[18px] font-semibold text-gray-900 tabular-nums leading-none">{value ?? "…"}</dd>
                                                    </div>
                                                ))}
                                            </dl>
                                        )
                                    })()}
                                    {cityStats && (
                                        <p className={`flex items-center justify-center gap-1.5 px-3 py-2.5 text-meta text-gray-600 ${cityStats.active > 0 || cityStats.today_added > 0 || cityStats.offers > 0 ? "border-t border-gray-100" : ""}`}>
                                            <Clock size={13} className="text-gray-400" aria-hidden="true" />
                                            {cityStats.last_demand_at ? <>Son talep: <span className="font-medium text-gray-800">{timeAgo(cityStats.last_demand_at)}</span></> : `${inPlace} henüz aktif talep yok`}
                                        </p>
                                    )}
                                    <Link to="/harita" className="flex items-center justify-center gap-1.5 min-h-[36px] border-t border-gray-100 text-meta font-medium text-gray-600 hover:text-purple-700 hover:bg-gray-50">
                                        <MapIcon size={13} aria-hidden="true" /> Diğer şehirler
                                    </Link>
                                </section>
                                {/* 2026-09-30: sol sütunun altı boş kalıyordu — satıcılara
                                    yönelik bilgi kartı (Anasayfa/talep sayfasındaki gri
                                    ipucu kartlarıyla aynı stil). */}
                                {/* 2026-10-01, Gökay: "Bu ilde satıcı mısınız?" — açık turuncu: mor alıcı
                                    butonundan (Ücretsiz Talep Oluştur) ayrışsın, satıcıya seslendiği belli olsun. */}
                                {/* 2026-10-13: satıcıya genel tanıtım yerine kişisel sayı —
                                    "Portföyünüzle eşleşen N talep" + eşleştirme modunu açan düğme. */}
                                {canMatchPortfolio ? (
                                <section className="relative overflow-hidden rounded-lg bg-gradient-to-br from-orange-50 to-orange-100 border border-orange-200 text-gray-900 p-5" aria-labelledby="city-seller-match">
                                    <span aria-hidden="true" className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-orange-500/10" />
                                    <span className="relative w-10 h-10 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center">
                                        <Sparkle size={20} aria-hidden="true" />
                                    </span>
                                    <h2 id="city-seller-match" className="relative text-[15px] font-semibold mt-3 leading-snug">
                                        {matchSummary === null ? "Portföyünüz taranıyor…"
                                            : matchSummary.count > 0 ? <>Portföyünüzle eşleşen <span className="text-orange-700 tabular-nums">{matchSummary.count}</span> talep</>
                                            : "Şu an portföyünüzle eşleşen talep yok"}
                                    </h2>
                                    <p className="relative text-body text-stone-700 leading-relaxed mt-1">
                                        {matchSummary?.count > 0
                                            ? `${inPlaceKi} aktif talepler, portföyünüzdeki ilanlarla en az %${PORTFOLIO_MATCH_THRESHOLD} uyuşuyor.`
                                            : "Portföyünüze ilan ekledikçe eşleşen talepler burada ve bildirimlerinizde görünür."}
                                    </p>
                                    {matchSummary?.count > 0 ? (
                                        <button type="button" onClick={() => { if (!matchMode) toggleMatchMode(); window.scrollTo({ top: 0, behavior: "smooth" }) }}
                                                className="relative mt-4 w-full flex items-center justify-center gap-1 min-h-[40px] rounded-md bg-orange-600 hover:bg-orange-700 text-white text-body font-semibold transition-colors shadow-sm">
                                            Eşleşenleri göster <ChevronRight size={15} />
                                        </button>
                                    ) : (
                                        <Link to="/portfolio"
                                              className="relative mt-4 flex items-center justify-center gap-1 min-h-[40px] rounded-md bg-orange-700 hover:bg-orange-800 !text-white text-body font-semibold transition-colors shadow-sm">
                                            Portföyümü yönet <ChevronRight size={15} />
                                        </Link>
                                    )}
                                </section>
                                ) : (
                                <section className="relative overflow-hidden rounded-lg bg-gradient-to-br from-orange-50 to-orange-100 border border-orange-200 text-gray-900 p-5" aria-labelledby="city-seller-cta">
                                    <span aria-hidden="true" className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-orange-500/10" />
                                    <span aria-hidden="true" className="absolute -right-2 bottom-6 w-12 h-12 rounded-full bg-orange-500/10" />
                                    <span className="relative w-10 h-10 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center">
                                        <Store size={20} aria-hidden="true" />
                                    </span>
                                    <h2 id="city-seller-cta" className="relative text-[16px] font-semibold mt-3">{il ? "Bu ilde satıcı mısınız?" : "Satıcı mısınız?"}</h2>
                                    <p className="relative text-body text-stone-700 leading-relaxed mt-1">
                                        Galeri, emlak ofisi ya da bireysel satıcı olarak {il ? "bu ildeki " : "size uygun "}taleplere teklif verin.
                                    </p>
                                    <ul className="relative mt-3 space-y-1.5 text-meta text-stone-700">
                                        {["Eşleşen talepler size bildirim olarak gelir", "Alıcıya doğrudan teklif gönderirsiniz", "Bireysel satıcılar da sınırlı sayıda ilan girebilir"].map(t => (
                                            <li key={t} className="flex items-start gap-1.5"><CheckCircle2 size={14} className="shrink-0 mt-px text-orange-600" aria-hidden="true" />{t}</li>
                                        ))}
                                    </ul>
                                    <Link to={canSell ? "/portfolio" : user ? "/dashboard" : "/register"}
                                          className="relative mt-4 flex items-center justify-center gap-1 min-h-[40px] rounded-md bg-orange-700 hover:bg-orange-800 !text-white text-body font-semibold transition-colors shadow-sm">
                                        {canSell ? "Portföyümü yönet" : user ? "Panelime git" : "Ücretsiz satıcı ol"} <ChevronRight size={15} />
                                    </Link>
                                </section>
                                )}
                            </div>
                        </aside>
                    </div>
                </main>
            </div>

            {!isDesktop && (
                <MobileDrawer open={drawerOpen} onClose={closeDrawer} title={il ? `${il} — Kategoriler` : "Kategoriler"}>
                    {sidebar}
                </MobileDrawer>
            )}

            <Footer />
        </div>
    )
}

// ─────────────────────────────────────────────────────────────
// Pagination — sade, erişilebilir, numaralı sayfalama kontrolü.
// Sayfa sayısı çok olduğunda ortası "..." ile kısaltılıyor (ör.
// 1 ... 4 5 [6] 7 8 ... 42), her zaman ilk/son sayfa görünür kalıyor.
// aria-current="page" ile aktif sayfa ekran okuyuculara bildiriliyor,
// Önceki/Sonraki butonları uçlarda disabled oluyor.
// ─────────────────────────────────────────────────────────────
function Pagination({ page, totalPages, totalCount, onChange }) {
    const pageNumbers = useMemo(() => {
        const delta = 1
        const range = []
        const rangeWithDots = []
        for (let i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || (i >= page - delta && i <= page + delta)) {
                range.push(i)
            }
        }
        let prev = null
        for (const i of range) {
            if (prev !== null && i - prev > 1) rangeWithDots.push("...")
            rangeWithDots.push(i)
            prev = i
        }
        return rangeWithDots
    }, [page, totalPages])

    return (
        <nav
            aria-label="Sayfalama"
            className="flex items-center justify-between gap-3 mt-4 pt-4 border-t border-gray-200 flex-wrap"
        >
            <p className="text-meta text-gray-500">
                Toplam {totalCount.toLocaleString("tr-TR")} talep — sayfa {page}/{totalPages}
            </p>
            <ul className="flex items-center gap-1">
                <li>
                    <button
                        type="button"
                        onClick={() => onChange(page - 1)}
                        disabled={page <= 1}
                        aria-label="Önceki sayfa"
                        className="w-9 h-9 flex items-center justify-center rounded-md border border-gray-300 bg-white text-gray-600 hover:border-gray-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                        <ChevronLeft size={15} />
                    </button>
                </li>
                {pageNumbers.map((p, i) =>
                    p === "..." ? (
                        <li key={`dots-${i}`} className="w-8 h-8 flex items-center justify-center text-gray-300 text-meta select-none">
                            …
                        </li>
                    ) : (
                        <li key={p}>
                            <button
                                type="button"
                                onClick={() => onChange(p)}
                                aria-current={p === page ? "page" : undefined}
                                className={`w-9 h-9 flex items-center justify-center rounded-md text-body font-semibold tabular-nums transition-colors ${
                                    p === page
                                        ? "bg-brand text-ink"
                                        : "border border-gray-300 bg-white text-gray-700 hover:border-gray-400"
                                }`}
                            >
                                {p}
                            </button>
                        </li>
                    )
                )}
                <li>
                    <button
                        type="button"
                        onClick={() => onChange(page + 1)}
                        disabled={page >= totalPages}
                        aria-label="Sonraki sayfa"
                        className="w-9 h-9 flex items-center justify-center rounded-md border border-gray-300 bg-white text-gray-600 hover:border-gray-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                        <ChevronRight size={15} />
                    </button>
                </li>
            </ul>
        </nav>
    )
}
