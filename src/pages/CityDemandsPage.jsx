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
import { useState, useEffect, useRef, useMemo } from "react"
import { useParams, useSearchParams } from "react-router-dom"
import {
    ChevronDown, ChevronLeft, ChevronRight, WifiOff, Filter, X,
    Home, Car, Key, CarFront, Tag, Sparkles, Search, Loader2,
    Sparkle,
} from "lucide-react"
import Header from "@/components/layout/Header"
import { PAGE_TOP_GAP } from "@/components/layout/PageMain.jsx"
import Footer from "@/components/layout/Footer"
import PageGrid from "@/components/layout/PageGrid"
import Breadcrumb from "@/components/ui/Breadcrumb"
import DynamicFilterPanel, { CollapsibleSection } from "@/components/category/DynamicFilterPanel"
import CategorySidebarMenu from "@/components/category/CategorySidebarMenu"
import DemandRow from "@/components/demand/DemandRow.jsx"
import api from "@/lib/axios"
import { getCategories } from "@/lib/apiCache"
import { usePageTitle } from "@/hooks/usePageTitle"
import { useAuth } from "@/store/AuthContext"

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
const ROOT_ICON_MAP = { [norm("Gayrimenkul")]: Home, [norm("Vasıta")]: CarFront }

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
    { value: "budget_desc", label: "Bütçe: Yüksek → Düşük" },
    { value: "budget_asc", label: "Bütçe: Düşük → Yüksek" },
]

// Talep satırı görünümü artık paylaşılan tek bileşende — bkz.
// components/demand/DemandRow.jsx (HomePage.jsx İLE AYNI satır artık
// gerçekten AYNI kod, elle senkronize edilen kopya değil).

export default function CityDemandsPage() {
    const { il } = useParams()
    usePageTitle(`${il} Talepleri`)
    const { isAgent, user } = useAuth()
    const canMatchPortfolio = isAgent && user?.status === "active"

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
    const effectiveCategorySlug = selectedLeafCategory || selectedSubCategory || selectedCategory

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
    const [matchMode, setMatchMode] = useState(false)
    const [matching, setMatching] = useState(false)
    const [matchData, setMatchData] = useState({}) // { [demandId]: { percent, title } }

    const runMatch = (list) => {
        if (list.length === 0) { setMatchData({}); return }
        setMatching(true)
        Promise.allSettled(
            list.map(d => api.get(`/agent/demands/${d.id}/matching-portfolio`))
        ).then(results => {
            const next = {}
            results.forEach((res, i) => {
                if (res.status !== "fulfilled") return
                const items = res.value.data?.data || []
                if (items.length > 0) {
                    next[list[i].id] = { percent: items[0].match_percent ?? 0, title: items[0].title }
                }
            })
            setMatchData(next)
        }).finally(() => setMatching(false))
    }

    const toggleMatchMode = () => {
        if (matchMode) { setMatchMode(false); setMatchData({}); return }
        setMatchMode(true)
        runMatch(demands)
    }

    // Filtre/sayfa/sıralama değişip liste yenilendiğinde, eşleştirme modu
    // açıksa yeni listeyi de otomatik yeniden puanla.
    useEffect(() => {
        if (matchMode) runMatch(demands)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [demands])

    // Eşleştirme modunda: eşiği geçmeyen (PORTFÖY_MATCH_THRESHOLD altı ya
    // da hiç eşleşmeyen) talepler gizlenir, kalanlar yüzdeye göre büyükten
    // küçüğe sıralanır. Kapalıyken liste backend'den geldiği sırayla kalır.
    const displayedDemands = matchMode
        ? demands
            .filter(d => (matchData[d.id]?.percent ?? 0) >= PORTFOLIO_MATCH_THRESHOLD)
            .sort((a, b) => (matchData[b.id]?.percent ?? 0) - (matchData[a.id]?.percent ?? 0))
        : demands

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
    }, [il, effectiveCategorySlug, sort, minBudget, maxBudget, dynamicFilters, search])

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
            if (minBudget) next.set("min", minBudget)
            if (maxBudget) next.set("max", maxBudget)
            if (search) next.set("ara", search)
            if (sort && sort !== "latest") next.set("sort", sort)
            if (page > 1) next.set("sayfa", String(page))
            if (Object.keys(dynamicFilters).length > 0) next.set("f", JSON.stringify(dynamicFilters))
            setSearchParams(next, { replace: true })
        }, delay)

        return () => clearTimeout(id)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [il, effectiveCategorySlug, selectedCategory, selectedSubCategory, selectedLeafCategory, sort, minBudget, maxBudget, dynamicFilters, search, page])

    const handleCategoryTabClick = (slug) => {
        setSelectedCategory(slug)
        setSelectedSubCategory("") // ana kategori değişince alt kategori seçimi geçersiz
        setSelectedLeafCategory("")
    }

    // Aynı alt kategoriye tekrar tıklanınca seçim kalkar (ana kategoriye döner).
    const handleSubCategoryClick = (rootSlug, slug) => {
        setSelectedCategory(rootSlug)
        setSelectedSubCategory(prev => prev === slug ? "" : slug)
        setSelectedLeafCategory("") // alt kategori değişince yaprak seçimi geçersiz
    }

    // 2026-08-24, Gökay: referans ekran görüntüsü — "Satılık"a tıklayınca
    // altında AÇILAN kaydırmalı kutudaki yaprak kategoriler (Daire, Rezidans,
    // Müstakil Ev...). Aynı yaprağa tekrar tıklanınca seçim kalkar (alt
    // kategoriye döner) — handleSubCategoryClick'teki AYNI aç/kapa deseni.
    const handleLeafClick = (rootSlug, subSlug, leafSlug) => {
        setSelectedCategory(rootSlug)
        setSelectedSubCategory(subSlug)
        setSelectedLeafCategory(prev => prev === leafSlug ? "" : leafSlug)
    }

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
            count: root.demand_count ?? 0,
            isExpanded: !!expandedRoots[root.slug],
            active: selectedCategory === root.slug && !selectedSubCategory,
            onSelect: () => handleCategoryTabClick(root.slug),
            subItems: (root.children || []).map(sub => ({
                id: sub.slug,
                title: sub.name,
                icon: SUB_ICON_MAP[norm(sub.name)] || null,
                count: sub.demand_count ?? 0,
                active: selectedSubCategory === sub.slug,
                onSelect: () => handleSubCategoryClick(root.slug, sub.slug),
                // 2026-08-24, Gökay: referans ekran görüntüsü — bir alt kategoriye
                // tıklanınca, KENDİ çocukları (yaprak kategoriler) altında AÇILAN
                // bir listede gösteriliyor. GET /categories zaten 4 seviyeye kadar
                // eager-load yaptığı için sub.children HAZIR.
                leafItems: (sub.children || []).map(leaf => ({
                    id: leaf.slug,
                    title: leaf.name,
                    count: leaf.demand_count ?? 0,
                    active: selectedLeafCategory === leaf.slug,
                    onSelect: () => handleLeafClick(root.slug, sub.slug, leaf.slug),
                })),
            })),
        }
    })

    return (
        <div className="min-h-screen font-sans text-gray-800 flex flex-col">
            <Header />

            <div className="flex flex-col flex-1 w-full">
                <main className={`max-w-[1200px] mx-auto w-full px-4 ${PAGE_TOP_GAP} pb-6 flex-1`}>
                    {/* 2026-08-24, Gökay: "kullanılabilirlik analizi" — bu sayfada (site
                        genelinde en trafikli sayfalardan biri) hiç <h1> yoktu, sayfa
                        semantik olarak "başlıksızdı" (SEO + ekran okuyucu navigasyonu
                        kaybı). Breadcrumb + arama kutusundaki "{il} içinde ara" zaten
                        görsel olarak konumu yeterince belirttiği için mevcut tasarımı
                        bozmamak adına GÖRSEL OLARAK gizli (sr-only) ama DOM'da gerçek
                        bir h1 — tarayıcı ekranda görünmez, ekran okuyucu ve arama
                        motorları için sayfa başlığı olarak okunur. */}
                    <h1 className="sr-only">{il} Talepleri</h1>

                    {/* BREADCRUMB — bkz. components/ui/Breadcrumb.jsx (proje genelindeki
                        TEK sabit stil, 2026-08-21 Gökay isteği). */}
                    <Breadcrumb items={[{ label: "Anasayfa", to: "/" }, { label: il }]} />

                    <PageGrid
                        leftSpan={3}
                        centerSpan={12}
                        wrapCenter={false}
                        left={
                            <div className="space-y-4">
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
                                                <h2 className="font-bold text-gray-700 text-[11px] uppercase tracking-widest flex items-center gap-1.5">
                                                    <Filter size={12} className="text-purple-500" /> Filtrele
                                                    {hasPendingFilters && (
                                                        <span className="w-1.5 h-1.5 rounded-full bg-purple-500" title="Uygulanmamış değişiklikler var" />
                                                    )}
                                                </h2>
                                                <button
                                                    type="button"
                                                    onClick={clearFilters}
                                                    className="text-[10px] font-bold text-gray-400 hover:text-gray-600 transition-colors flex items-center gap-0.5"
                                                >
                                                    <X size={10} /> Temizle
                                                </button>
                                            </div>

                                            <div className="p-3 pt-0">
                                                {/* 2026-08-23, Gökay: referans (sahibinden tarzı) sol filtre
                                                    sidebar'ı — Bütçe artık DynamicFilterPanel'in kendi
                                                    bölümleriyle AYNI katlanabilir kabuğu (CollapsibleSection)
                                                    paylaşıyor, tek dikey liste halinde. */}
                                                <CollapsibleSection title="Bütçe (₺)">
                                                    <div className="flex items-center gap-1.5">
                                                        <input
                                                            type="number" placeholder="Min" value={minBudgetDraft}
                                                            onChange={e => setMinBudgetDraft(e.target.value)}
                                                            className="w-full px-2.5 py-2 bg-gray-50 border border-dotted border-gray-300 hover:border-gray-400 rounded text-[11px] font-medium text-gray-700 outline-none focus:border-purple-400 transition-all placeholder:text-gray-400"
                                                        />
                                                        <span className="text-gray-300 text-[10px] flex-shrink-0">—</span>
                                                        <input
                                                            type="number" placeholder="Maks" value={maxBudgetDraft}
                                                            onChange={e => setMaxBudgetDraft(e.target.value)}
                                                            className="w-full px-2.5 py-2 bg-gray-50 border border-dotted border-gray-300 hover:border-gray-400 rounded text-[11px] font-medium text-gray-700 outline-none focus:border-purple-400 transition-all placeholder:text-gray-400"
                                                        />
                                                    </div>
                                                </CollapsibleSection>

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
                                                    className="w-full mt-3 flex items-center justify-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white py-2.5 rounded text-[11px] font-bold uppercase tracking-wider transition-all shadow-sm"
                                                >
                                                    <Filter size={12} /> Filtrele
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        }
                        center={
                            <div className="overflow-hidden">
                                {/* 2026-08-24, Gökay: "sağ üstteki Tümü ve ana kategori
                                    gösterme alanını kaldır, sol tarafta zaten var, yerine
                                    search input bırakalım" — yatay kategori sekme şeridi
                                    (Tümü + kök kategoriler, sol sidebar'la BİREBİR aynı bilgiyi
                                    tekrar ediyordu) tamamen kaldırıldı, yerine bu talep şehir
                                    listesini arayan bir arama kutusu geldi (bkz. yukarıdaki
                                    search/searchDraft state notu). Sıralama aynı satırda,
                                    sağda kalmaya devam ediyor. */}
                                <div className="mb-4 flex items-center justify-between gap-3 pb-3 border-b border-gray-200">
                                    <div className="relative flex-1 max-w-md">
                                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                        <input
                                            type="text"
                                            value={searchDraft}
                                            onChange={e => setSearchDraft(e.target.value)}
                                            onKeyDown={e => { if (e.key === "Enter") applySearch() }}
                                            placeholder={`${il} içinde talep ara...`}
                                            className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-dotted border-gray-300 hover:border-gray-400 rounded text-[12px] font-medium text-gray-700 outline-none focus:border-purple-400 transition-all placeholder:text-gray-400"
                                        />
                                        {/* 2026-08-24, Gökay: "bu yenileme efekti listenin animasyonlu
                                            açılmasından oluyor" — haklıydı, listeye dokunan HER görsel
                                            geçiş (skeleton'dan opacity soluklaşmaya kadar) bir "yenilendi"
                                            hissi veriyordu. Liste artık TAMAMEN sabit, arka planda
                                            yenilenirken TEK gösterge burası — küçük, listeden bağımsız
                                            bir dönen ikon. */}
                                        {demandsLoading && demands.length > 0 && (
                                            <Loader2 size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-400 animate-spin" />
                                        )}
                                    </div>

                                    {/* PORTFÖYÜMLE EŞLEŞTİR — 2026-08-25, Gökay: "6 aracımla eşleşen
                                        talepleri yüzdesel benzerlikleriyle filtrelemek istiyorum".
                                        Sadece onaylı (status=active) uzman/bayi hesaplarında görünür —
                                        misafir/alıcı kullanıcının portföyü olmadığı için buton anlamsız
                                        kalırdı. */}
                                    {canMatchPortfolio && (
                                        <button
                                            type="button"
                                            onClick={toggleMatchMode}
                                            disabled={matching}
                                            className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded text-[11px] font-bold border transition-all disabled:opacity-60 ${
                                                matchMode
                                                    ? "bg-purple-600 border-purple-600 text-white shadow-sm"
                                                    : "bg-gray-50 border-dotted border-gray-300 text-gray-600 hover:border-gray-400"
                                            }`}
                                        >
                                            {matching
                                                ? <Loader2 size={12} className="animate-spin" />
                                                : <Sparkle size={12} className={matchMode ? "text-white" : "text-purple-500"} />}
                                            {matchMode ? "Eşleştirmeyi Kapat" : "Portföyümle Eşleştir"}
                                        </button>
                                    )}

                                    <div className="relative flex-shrink-0">
                                        <select
                                            value={sort}
                                            onChange={e => setSort(e.target.value)}
                                            className="appearance-none pl-2.5 pr-7 py-1.5 bg-gray-50 border border-dotted border-gray-300 hover:border-gray-400 rounded text-[11px] font-medium text-gray-700 outline-none focus:border-purple-400 cursor-pointer transition-all"
                                        >
                                            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                        </select>
                                        <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                    </div>
                                </div>

                                {/* Bağlantı/hız sınırı hatası uyarısı — 2026-08-21, Gökay:
                                    "429 Too Many Requests" + "talepler bazen kayboluyor"
                                    şikayeti. Liste artık hata anında SESSİZCE boşalmıyor
                                    (bkz. fetchDemands), bunun yerine kullanıcıya kısa bir
                                    bilgi veriliyor. */}
                                {demandsError && (
                                    <div className="mb-3 flex items-center gap-1.5 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-100 rounded px-3 py-2">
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
                                            <li key={i} className="bg-white border border-gray-200 rounded-sm shadow-sm mb-[5px] h-16 animate-pulse" />
                                        ))
                                    ) : demands.length === 0 ? (
                                        // 2026-08-24, Gökay: "Türkiye geneline aç" öncesi denetim —
                                        // bu boş durum düz metindi, MarketPage/VitrinPage/
                                        // PortfolioCategoryPage/DashboardPage'in HEPSİNDE kullanılan
                                        // "ikon kutusu + kalın başlık + açıklama" deseniyle
                                        // tutarsızdı. Aynı desene getirildi.
                                        <li className="bg-white border border-gray-200 rounded-sm p-10 text-center">
                                            <div className="w-14 h-14 bg-gray-50 border border-gray-200 rounded flex items-center justify-center mx-auto mb-4 text-gray-300">
                                                <Search size={22} />
                                            </div>
                                            <p className="text-sm font-bold text-gray-600">{il} için bu filtrelere uyan talep bulunamadı</p>
                                            <p className="text-xs text-gray-400 font-medium mt-1">Farklı bir kategori deneyin</p>
                                        </li>
                                    ) : matchMode && !matching && displayedDemands.length === 0 ? (
                                        // Eşleştirme modu açık, istekler bitti ama eşiği (%40) geçen
                                        // hiçbir talep yok — "filtreye uyan yok" ile karışmasın diye
                                        // ayrı, portföye özel bir boş durum.
                                        <li className="bg-white border border-gray-200 rounded-sm p-10 text-center">
                                            <div className="w-14 h-14 bg-gray-50 border border-gray-200 rounded flex items-center justify-center mx-auto mb-4 text-gray-300">
                                                <Sparkle size={22} />
                                            </div>
                                            <p className="text-sm font-bold text-gray-600">Portföyünüzle eşleşen bir talep bulunamadı</p>
                                            <p className="text-xs text-gray-400 font-medium mt-1">{il}'deki {demands.length} talepten hiçbiri portföyünüzdeki araçlarla yeterince uyuşmuyor</p>
                                        </li>
                                    ) : displayedDemands.map((d) => (
                                        <DemandRow key={d.id} demand={d} matchPercent={matchMode ? (matchData[d.id]?.percent ?? null) : null} />
                                    ))}
                                </ul>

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
                                {!demandsLoading && totalPages > 1 && (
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
                        }
                    />
                </main>
            </div>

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
            <p className="text-[12px] text-gray-400 font-medium">
                Toplam {totalCount.toLocaleString("tr-TR")} talep — sayfa {page}/{totalPages}
            </p>
            <ul className="flex items-center gap-1">
                <li>
                    <button
                        type="button"
                        onClick={() => onChange(page - 1)}
                        disabled={page <= 1}
                        aria-label="Önceki sayfa"
                        className="w-8 h-8 flex items-center justify-center rounded-sm border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white transition-colors"
                    >
                        <ChevronLeft size={15} />
                    </button>
                </li>
                {pageNumbers.map((p, i) =>
                    p === "..." ? (
                        <li key={`dots-${i}`} className="w-8 h-8 flex items-center justify-center text-gray-300 text-xs select-none">
                            …
                        </li>
                    ) : (
                        <li key={p}>
                            <button
                                type="button"
                                onClick={() => onChange(p)}
                                aria-current={p === page ? "page" : undefined}
                                className={`w-8 h-8 flex items-center justify-center rounded-sm text-[13px] font-semibold transition-colors ${
                                    p === page
                                        ? "bg-purple-600 text-white"
                                        : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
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
                        className="w-8 h-8 flex items-center justify-center rounded-sm border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white transition-colors"
                    >
                        <ChevronRight size={15} />
                    </button>
                </li>
            </ul>
        </nav>
    )
}
