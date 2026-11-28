import { useState, useEffect, useRef, useCallback, Fragment } from "react"
import { useNavigate, Link } from "react-router-dom"
import { useTurkiyeLocation } from "@/hooks/useTurkiyeLocation"
import { useAuth } from "@/store/AuthContext"
import api from "@/lib/axios"
import { getCategories } from "@/lib/apiCache"
import { usePageTitle } from "@/hooks/usePageTitle"
import { loadEcho } from "@/lib/echoLazy"
import Header from "@/components/layout/Header"
import Footer from "@/components/layout/Footer"
import { HOME_TOP_GAP } from "@/components/layout/PageMain.jsx"
import FormWidgets from "@/components/category/FormWidgets"
import PageGrid from "@/components/layout/PageGrid"
import MobileDrawer from "@/components/layout/MobileDrawer"
import useMediaQuery from "@/hooks/useMediaQuery"
import CityDemandMap from "@/components/home/CityDemandMap"
import CategoryAccordionSidebar from "@/components/home/CategoryAccordionSidebar"
import { CreateDemandButton } from "@/components/home/BuyIntentMenu"
import IntentCategoryCard from "@/components/widgets/IntentCategoryCard.jsx"
import HomeAttention from "@/components/widgets/AttentionWidgets.jsx"
import HowItWorksStrip from "@/components/widgets/HowItWorksStrip.jsx"
import { RadarWidget, AgentMatchesWidget } from "@/components/home/HomeWidgets.jsx"
import HomepageTour from "@/components/home/HomepageTour"
import CategoryIcon from "@/components/category/CategoryIcon.jsx"
import DemandRow from "@/components/demand/DemandRow.jsx"
import AdSlot, { isAdAfter } from "@/components/ads/AdSlot.jsx"
import {
    Car, Wrench,
    Building2, Laptop,
    Filter, ShieldCheck,
    Tag, ChevronDown, Lock, ArrowRight,
} from 'lucide-react';

// "Almak İstiyorum" / "Satmak İstiyorum" altında açılan yatay kategori şeridi.
// amac: "buy" → talep (demand) oluşturma sayfalarına götürür.
// amac: "sell" → portföy ekleme sayfalarına götürür (giriş yoksa register'a).
const ACTION_CATEGORIES = [
    { id: "gayrimenkul", name: "Gayrimenkul", icon: Building2, buyPath: "/demands/create/realestate", sellPath: "/portfolio/emlak/add" },
    { id: "vasita", name: "Vasıta", icon: Car, buyPath: "/demands/create/vehicle", sellPath: "/portfolio/vasita/add" },
    { id: "elektronik", name: "Elektronik", icon: Laptop, comingSoon: true },
];


// Talep satırı görünümü (ikon/başlık/konum/kategori/teklif/geri sayım)
// artık paylaşılan tek bileşende — bkz. components/demand/DemandRow.jsx
// (deriveDemandDisplay de oradan dışa aktarılıyor).

// Boş anasayfa için hızlı başlangıç (2026-11-09). Slug'lar kategori ağacındaki
// gerçek düğümler; ağaçta yoksa GenericDemandPage zaten "kategori bulunamadı" der.
const QUICK_START = [
    { slug: "vasita-otomobil",                 icon: "car",       label: "Otomobil",        hint: "Sıfır ya da 2. el" },
    { slug: "vasita-arazi-suv-pickup",         icon: "car-front", label: "Arazi & SUV",     hint: "Pick-up dahil" },
    { slug: "vasita-motosiklet",               icon: "bike",      label: "Motosiklet",      hint: "Her hacim" },
    { slug: "gayrimenkul-satilik-daire",       icon: "building",  label: "Satılık daire",   hint: "Konut" },
    { slug: "gayrimenkul-kiralik-daire",       icon: "building",  label: "Kiralık daire",   hint: "Konut" },
    { slug: "gayrimenkul-satilik-mustakil-ev", icon: "home",      label: "Müstakil ev",     hint: "Satılık" },
]

export default function HomePage() {
    usePageTitle() // varsayılan site başlığına döner — başka bir sayfadan geri gelindiğinde başlık takılı kalmasın diye
    const navigate = useNavigate();
    const loc = useTurkiyeLocation();
    const { isAuthenticated, user, isAgent } = useAuth();

    // Kullanıcının varsayılan adresindeki il — CityDemandMap.jsx'teki
    // AYNI hesap (o dosyada haritanın "sizin iliniz" vurgusunu belirliyor,
    // bkz. o dosyanın Revizyon 10 notu). 2026-08-21, Gökay: UX incelemesi —
    // "harita vurgusu ile sol panel senkron değil" bulgusu. Kök sebep,
    // haritanın userCity'ye göre, sol paneldeki CityStatsSidePanel'in ise
    // TAMAMEN BAĞIMSIZ bir "en çok talep gören il" varsayılanına göre
    // vurgu göstermesiydi — ikisi görsel olarak kopuktu. Artık ikisi de
    // ÖNCE giriş yapmış kullanıcının kendi ilini, o yoksa (misafir/adres
    // girmemiş) en çok talep gören ili gösteriyor.
    const userCity = (user?.addresses?.find(a => a.is_default) || user?.addresses?.[0])?.city?.trim() || null;
    // 2026-10-08: reklam hedeflemesi için ziyaretçinin ili — sayfada seçili il,
    // yoksa giriş yapmış kullanıcının kayıtlı adresi. Bilinmiyorsa (misafir)
    // sadece "Tüm Türkiye" reklamları çıkar (bkz. AdController::show).
    const adCity = loc.selectedProvince?.name || userCity || undefined;
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    // 2026-10-07, Gökay: "mobil görünüme geçildiğinde sidemenü gözükmüyor ya da
    // çalışmıyor" — lg (1024px) altında kategori menüsü soldan açılan çekmecede
    // (MobileDrawer), talep oluşturma butonları haritanın altında. Aynı
    // bileşenler iki yerde birden render edilmesin diye ekran genişliğine göre
    // TEK yerde render ediliyor.
    const isDesktop = useMediaQuery("(min-width: 1024px)");
    const closeMobileMenu = useCallback(() => setIsMobileMenuOpen(false), []);

    // Kategoriden BAĞIMSIZ, admin panelden Anasayfa'ya (page_key="homepage")
    // bağlanan sol/orta/sağ widget'lar — bkz. backend Widget::PAGE_KEYS,
    // GET /page-widgets/{pageKey}. Diğer sayfalarla (Vitrin, Vasıta/Emlak
    // Portföy Listeleri) AYNI paylaşılan PageGrid iskeletini kullanıyor —
    // mobil hamburger aç/kapa davranışı `left` prop'unun İÇERİĞİNE
    // (isMobileMenuOpen ? 'block' : 'hidden' lg:block) taşındı, PageGrid'in
    // kendisi sadece kolon genişliği/sırası ile ilgileniyor.
    // 2026-08-30→2026-09-01: `left` sütunu kısa süreliğine kaldırılıp
    // QuickCreateButtons `position: fixed` bir FAB'a çevrilmişti (bkz. o
    // dosyanın Revizyon 7 notu) — Gökay butonun o TASARIMINI beğendi ama
    // konumunu ESKİ HALİNE (sol sütun, normal akış) geri istedi (Revizyon 8),
    // bu yüzden `left` slotu ve mobil hamburger burada GERİ GETİRİLDİ; buton
    // artık yine bu sütunun içinde, sadece `position: fixed` DEĞİL.
    // WebSocket'e bağlı canlı talep listesi animasyonları (rowRefs/listRef)
    // merkez kolonun İÇİNDE, değişmeden duruyor.
    //
    // ÖNEMLİ: Sol kolondaki "Almak İstiyorum" kategori ağacı ARTIK
    // hardcoded DEĞİL — kendisi de bir "hazır widget" (bkz. FormWidgets.jsx
    // > "demand_category_tree" tipi, CategoryTree.jsx). Admin bu widget'ı
    // Sayfa Widget Yerleşimi'nden (page_key="homepage", zone="left")
    // kaldırırsa sol kolon TAMAMEN kaybolur — "panel pasifleştirme"
    // ihtiyacı, ayrı bir bayrak/anahtar EKLEMEDEN, widget'ı kaldırmakla
    // çözülüyor (bkz. proje genelindeki "widget yoksa panel yok" ilkesi).
    const [pageWidgets, setPageWidgets] = useState({ left_widgets: [], middle_widgets: [], right_widgets: [] });
    // Layout shift önleme (bkz. VitrinPage.jsx'teki AYNI not) — pageWidgets
    // dönene kadar grid'in nihai şeklini (left kolon var mı, centerSpan 8
    // mi 12 mi) commit etmiyoruz, aksi halde sayfa önce tam genişlik açılıp
    // istek dönünce daralıyordu.
    const [pageWidgetsLoaded, setPageWidgetsLoaded] = useState(false);

    // "Şehrine Göre Keşfet" haritası (CityDemandMap.jsx) İLE sol sütundaki
    // yeni il-istatistik paneli (CityStatsSidePanel.jsx) AYNI hover verisini
    // paylaşıyor — 2026-08-20, Gökay: "kategori menülerini kaldır, menülerin
    // yerinde haritada üzerine geldiğimizde gözükecek şehire dair tooltip
    // içinde yazan istatistikler yazsın". Bu yüzden state burada, iki
    // bileşenin ORTAK atası HomePage'te tutuluyor (lifted state) — cityStats
    // tek seferlik burada çekiliyor, hoveredCity haritadaki onHover'dan
    // güncelleniyor, panel SADECE okuyor.
    const [cityStats, setCityStats] = useState({});
    const [hoveredCity, setHoveredCity] = useState(null);
    useEffect(() => {
        api.get("/demands/stats/cities")
            .then(r => setCityStats(r.data || {}))
            .catch(() => setCityStats({}));
    }, []);

    useEffect(() => {
        api.get("/page-widgets/homepage", { params: { side: "customer" } })
            .then(r => setPageWidgets({
                left_widgets: r.data.left_widgets || [],
                middle_widgets: r.data.middle_widgets || [],
                right_widgets: r.data.right_widgets || [],
            }))
            .catch(() => {})
            .finally(() => setPageWidgetsLoaded(true));
    }, []);

    // ── YAPIM AŞAMASI GİRİŞ EKRANI ──────────────────────────────────────
    // Site henüz yayına hazır olmadığı için anasayfa, SMS OTP ekranına
    // benzer bir erişim kodu girişiyle korunuyor. Kod bir kere doğru
    // girilince sessionStorage'a yazılıyor, aynı sekme/oturumda tekrar
    // sorulmuyor. Sabit kod — gerçek bir OTP/SMS akışı değil.
    const GATE_CODE = "456123";
    const [siteUnlocked, setSiteUnlocked] = useState(
        () => sessionStorage.getItem("toffera_site_unlocked") === "1"
    );
    const [gateOtp, setGateOtp] = useState(["", "", "", "", "", ""]);
    const [gateError, setGateError] = useState(false);

    const checkGateCode = (code) => {
        if (code === GATE_CODE) {
            sessionStorage.setItem("toffera_site_unlocked", "1");
            setSiteUnlocked(true);
        } else {
            setGateError(true);
            setTimeout(() => {
                setGateOtp(["", "", "", "", "", ""]);
                document.getElementById("gate-otp-0")?.focus();
            }, 400);
        }
    };

    const handleGateOtpChange = (i, val) => {
        if (!/^\d?$/.test(val)) return;
        const next = [...gateOtp]; next[i] = val; setGateOtp(next);
        setGateError(false);
        if (val && i < 5) document.getElementById(`gate-otp-${i + 1}`)?.focus();
        if (val && i === 5) {
            const code = next.join("");
            if (code.length === 6) checkGateCode(code);
        }
    };

    const handleGateOtpKeyDown = (i, e) => {
        if (e.key === "Backspace" && !gateOtp[i] && i > 0)
            document.getElementById(`gate-otp-${i - 1}`)?.focus();
    };

    // Anasayfa artık SADECE talepleri listeliyor (vitrin/portföy vitrini
    // /vitrin sayfasına taşındı). Backend zaten yalnızca onaylı
    // (moderation_status=approved) talepleri döndürüyor — bkz.
    // DemandController::index(). Üstteki Kategori/İl/İlçe/Mahalle filtresi
    // buraya bağlı; ilk açılışta filtre boş → tüm Türkiye geneli listelenir.
    const [demands, setDemands] = useState([]);
    // demandsLoading: SADECE ilk açılışta (henüz hiç liste yokken) iskelet
    // göstermek için. demandsRefreshing: sekme/filtre değişince eski liste
    // yerinde kalıp soluklaşırken true.
    const [demandsLoading, setDemandsLoading] = useState(true);
    const [demandsRefreshing, setDemandsRefreshing] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState("");

    // 2026-09-29, Gökay: "kategori sekmelerine tıkladığımda sayfa gereksiz
    // olarak yenilenip duruyor, çirkin bir görüntü oluşturuyor" — kök sebep:
    // her tıklamada demandsLoading=true yapılıyordu, 20 satırlık liste
    // SİLİNİP 6 satırlık iskelete dönüyor, sayfa bir anda kısalıp (kaydırma
    // konumu zıplıyor) veri gelince tekrar uzuyordu. Artık:
    //   1) Eski liste ekranda KALIYOR, yenisi gelene kadar sadece soluklaşıyor
    //      (demandsRefreshing) — iskelet SADECE ilk açılışta.
    //   2) Parametre bazlı önbellek (demandsCacheRef): daha önce açılmış bir
    //      sekmeye dönülünce liste ANINDA gösteriliyor, arka planda sessizce
    //      tazeleniyor.
    //   3) İstek sırası (demandsReqRef): hızlı art arda tıklamada GEÇ dönen
    //      eski bir cevap yeni sekmenin listesinin üzerine yazmıyor.
    const demandsCacheRef = useRef(new Map());
    const demandsReqRef = useRef(0);

    const fetchDemands = (params = {}) => {
        const key = JSON.stringify(params);
        const reqId = ++demandsReqRef.current;
        const cached = demandsCacheRef.current.get(key);
        if (cached) setDemands(cached);
        else setDemandsRefreshing(true);

        api.get("/demands", { params: { per_page: 20, ...params } })
            .then(r => {
                const list = r.data.data || r.data || [];
                demandsCacheRef.current.set(key, list);
                if (reqId === demandsReqRef.current) setDemands(list);
            })
            .catch(() => {
                if (reqId === demandsReqRef.current && !cached) setDemands([]);
            })
            .finally(() => {
                if (reqId !== demandsReqRef.current) return;
                setDemandsLoading(false);
                setDemandsRefreshing(false);
            });
    };

    // İlk açılış: hiçbir filtre yok → tüm Türkiye geneli.
    useEffect(() => {
        fetchDemands();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleFilterClick = () => {
        const params = {};
        if (selectedCategory) params.category = selectedCategory;
        if (loc.selectedProvince?.name) params.il = loc.selectedProvince.name;
        if (loc.selectedDistrict?.name) params.ilce = loc.selectedDistrict.name;
        if (loc.selectedNeighborhoods?.length) params.mahalle = loc.selectedNeighborhoods.map(n => n.name);
        fetchDemands(params);
    };

    // Kategori sekmeleri (bkz. Talepler listesinin hemen üstü) — 2026-08-20,
    // Gökay: "aşağıdaki ilanları resimdeki tab menu şeklinde Ana kategori
    // isimleri ile göster" (referans: bir sekmeli "İlanlarım" ekranı). Kök
    // kategoriler burada AYRI bir GET /categories ile çekiliyor (CategoryTree.
    // jsx/QuickCreateButtons.jsx'in AYNI uç noktası, ayrı bir çağrı — bu
    // sayfada zaten kategori ağacı çekilmiyordu). Sekmeye tıklamak
    // selectedCategory'yi (üstteki, ESKİ filtre bloğundan kalma ama HÂLÂ
    // fetchDemands/Reverb canlı filtresine bağlı state) günceller ve
    // demandsları o kategoriyle yeniden çeker.
    const [categoryTabs, setCategoryTabs] = useState([]);
    useEffect(() => {
        getCategories()
            .then(data => setCategoryTabs(data || []))
            .catch(() => setCategoryTabs([]));
    }, []);

    const handleCategoryTabClick = (slug) => {
        // Zaten açık olan sekmeye tekrar tıklamak listeyi yeniden çekmesin.
        if (slug === selectedCategory) return;
        setSelectedCategory(slug);
        const params = {};
        if (slug) params.category = slug;
        fetchDemands(params);
    };

    // ── CANLI İZLEME (Reverb/Echo) ──────────────────────────────────
    // Talep kabul/iptal edildiğinde satırın "kum tanesi gibi dağılması"
    // için: satır DOM referansları (id -> li elemanı) ve listeyi saran
    // konteynerin referansı. Parçacıklar konteynere absolute eklenip Web
    // Animations API ile savrulup kayboluyor, animasyon bitince kendini
    // temizliyor — React state'ine hiç girmiyor.
    const rowRefs = useRef({});
    const listRef = useRef(null);

    const spawnDustParticles = (rowEl) => {
        const container = listRef.current;
        if (!container || !rowEl) return;
        const rect = rowEl.getBoundingClientRect();
        const crect = container.getBoundingClientRect();
        const count = 24;
        for (let i = 0; i < count; i++) {
            const p = document.createElement("span");
            p.style.position = "absolute";
            p.style.width = "3px";
            p.style.height = "3px";
            p.style.borderRadius = "50%";
            p.style.background = "#9ca3af";
            p.style.pointerEvents = "none";
            p.style.zIndex = "5";
            const x = rect.left - crect.left + Math.random() * rect.width;
            const y = rect.top - crect.top + Math.random() * rect.height;
            p.style.left = `${x}px`;
            p.style.top = `${y}px`;
            container.appendChild(p);
            const dx = (Math.random() - 0.5) * 90;
            const dy = (Math.random() - 0.5) * 70 - 20;
            const anim = p.animate(
                [
                    { transform: "translate(0,0)", opacity: 1 },
                    { transform: `translate(${dx}px,${dy}px)`, opacity: 0 },
                ],
                { duration: 550 + Math.random() * 250, easing: "ease-out" }
            );
            anim.onfinish = () => p.remove();
        }
    };

    // Aktif filtreleri, WebSocket olayı geldiği anda okuyabilmek için ref'te
    // tutuyoruz — aksi halde tek seferlik effect'in closure'ı bayatlar.
    const selectedCategoryRef = useRef(selectedCategory);
    useEffect(() => { selectedCategoryRef.current = selectedCategory; }, [selectedCategory]);
    const provinceRef = useRef(loc.selectedProvince);
    useEffect(() => { provinceRef.current = loc.selectedProvince; }, [loc.selectedProvince]);
    const districtRef = useRef(loc.selectedDistrict);
    useEffect(() => { districtRef.current = loc.selectedDistrict; }, [loc.selectedDistrict]);

    // Herkese açık 'demands' kanalı — giriş yapılmış olsun ya da olmasın
    // (bkz. backend routes/channels.php: bu kanal public, auth gerekmiyor).
    // 3 olay: yeni talep onaylandı / durumu değişti (kabul/iptal) / bir
    // talebe onaylı teklif geldi. Sadece görsel state güncelliyor, veri
    // kaynağı yine DB — WebSocket burada da salt tetikleyici.
    // handlePublished/handleStatusChanged/handleOfferCount component
    // seviyesinde tanımlı — hem gerçek Reverb event'leri hem de aşağıdaki
    // (Eski geçici test bloğu 2026-10-02 kaldırıldı) animasyon mantığı
    // tek yerde kalsın diye.
    const handlePublished = useCallback((data) => {
        // 2026-11-25: süzgeç virgülle birden fazla kategori olabilir (menüde "Daire" = satılık + kiralık).
        const catOk   = !selectedCategoryRef.current || selectedCategoryRef.current.split(",").includes(data.category?.slug);
        const ilOk    = !provinceRef.current || data.features?.il === provinceRef.current.name;
        const ilceOk  = !districtRef.current || data.features?.ilce === districtRef.current.name;
        if (!catOk || !ilOk || !ilceOk) return;

        setDemands(prev => {
            if (prev.some(d => d.id === data.id)) return prev;
            return [{ ...data, _justAdded: true }, ...prev];
        });
        setTimeout(() => {
            setDemands(prev => prev.map(d => d.id === data.id ? { ...d, _justAdded: false } : d));
        }, 1200);
    }, []);

    const handleStatusChanged = useCallback((data) => {
        if (data.status === "active") return; // hâlâ aktifse listede kalmalı
        spawnDustParticles(rowRefs.current[data.id]);
        setDemands(prev => prev.map(d => d.id === data.id ? { ...d, _removing: true } : d));
        setTimeout(() => {
            setDemands(prev => prev.filter(d => d.id !== data.id));
            delete rowRefs.current[data.id];
        }, 550);
    }, []);

    const handleOfferCount = useCallback((data) => {
        setDemands(prev => prev.map(d => d.id === data.id ? { ...d, offers_count: data.offers_count, _bump: true } : d));
        setTimeout(() => {
            setDemands(prev => prev.map(d => d.id === data.id ? { ...d, _bump: false } : d));
        }, 700);
    }, []);

    useEffect(() => {
        let channel = null, off = false;
        loadEcho().then(({ default: echo }) => {
            if (off) return;
            channel = echo.channel("demands");
            channel.listen(".demand.published", handlePublished);
            channel.listen(".demand.status.changed", handleStatusChanged);
            channel.listen(".demand.offer.count.changed", handleOfferCount);
        }).catch(() => {});

        return () => {
            off = true;
            if (!channel) return;
            channel.stopListening(".demand.published", handlePublished);
            channel.stopListening(".demand.status.changed", handleStatusChanged);
            channel.stopListening(".demand.offer.count.changed", handleOfferCount);
        };
    }, [handlePublished, handleStatusChanged, handleOfferCount]);

    // "Almak İstiyorum" / "Satmak İstiyorum" altında açılan kategori şeridi:
    // null | "buy" | "sell"
    const [actionMenu, setActionMenu] = useState(null);
    const actionMenuRef = useRef(null);

    useEffect(() => {
        function handleClickOutsideAction(event) {
            if (actionMenuRef.current && !actionMenuRef.current.contains(event.target)) {
                setActionMenu(null);
            }
        }
        document.addEventListener("mousedown", handleClickOutsideAction);
        return () => document.removeEventListener("mousedown", handleClickOutsideAction);
    }, []);

    const handleActionCategoryClick = (cat) => {
        if (cat.comingSoon) return;
        if (actionMenu === "buy") {
            navigate(cat.buyPath);
        } else if (actionMenu === "sell") {
            navigate(isAuthenticated ? cat.sellPath : "/register");
        }
        setActionMenu(null);
    };

    // Animasyon State'i
    const [progressState, setProgressState] = useState(false);

    // --- Filtre State'leri (İl/İlçe artık useTurkiyeLocation'dan geliyor; Mahalle çoklu seçim panel state'i) ---
    const [isMahalleOpen, setIsMahalleOpen] = useState(false);
    const mahalleRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(event) {
            if (mahalleRef.current && !mahalleRef.current.contains(event.target)) {
                setIsMahalleOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        const initialTimer = setTimeout(() => setProgressState(true), 100);
        const interval = setInterval(() => {
            setProgressState(false);
            setTimeout(() => setProgressState(true), 100);
        }, 5000);
        return () => { clearTimeout(initialTimer); clearInterval(interval); };
    }, []);

    // Site henüz yapım aşamasında — erişim kodu doğrulanmadan asıl
    // anasayfa içeriği hiç render edilmiyor.
    if (!siteUnlocked) {
        return (
            <div className="min-h-screen font-sans text-gray-800 flex items-center justify-center p-4">
                <div className={`w-full max-w-sm bg-white border border-gray-200 rounded-2xl shadow-xl p-8 flex flex-col items-center text-center transition-transform ${gateError ? 'animate-shake' : ''}`}>
                    <style>{`
                        @keyframes gateShake { 10%, 90% { transform: translateX(-1px); } 20%, 80% { transform: translateX(2px); } 30%, 50%, 70% { transform: translateX(-4px); } 40%, 60% { transform: translateX(4px); } }
                        .animate-shake { animation: gateShake 0.4s; }
                    `}</style>

                    <div className="w-14 h-14 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                        <Wrench size={26} className="text-purple-600" />
                    </div>

                    <h1 className="text-lg font-bold text-gray-800 mb-1">Site yapım aşamasında</h1>
                    <p className="text-sm text-gray-500 mb-6">
                        Teklif Meydanı şu anda hazırlanıyor. Devam etmek için erişim kodunu girin.
                    </p>

                    <div className="flex gap-2 justify-center mb-4">
                        {gateOtp.map((digit, i) => (
                            <input key={i} id={`gate-otp-${i}`}
                                   type="text" inputMode="numeric" maxLength={1} value={digit}
                                   onChange={e => handleGateOtpChange(i, e.target.value)}
                                   onKeyDown={e => handleGateOtpKeyDown(i, e)}
                                   autoFocus={i === 0}
                                   className={`w-11 h-12 text-center text-xl font-extrabold text-gray-800 bg-white border-2 rounded-xl focus:ring-4 outline-none transition-all ${
                                       gateError
                                           ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                                           : 'border-gray-200 focus:border-purple-500 focus:ring-purple-500/20'
                                   }`}
                            />
                        ))}
                    </div>

                    {gateError && (
                        <p className="text-xs text-red-500 mb-4 flex items-center gap-1">
                            <Lock size={11} /> Kod hatalı, tekrar deneyin.
                        </p>
                    )}

                    <button
                        onClick={() => checkGateCode(gateOtp.join(""))}
                        disabled={gateOtp.some(d => !d)}
                        className="w-full bg-brand hover:bg-brand-hover disabled:opacity-40 text-ink font-bold py-3 rounded-xl transition-all shadow-lg hover:shadow-purple-500/30 transform hover:-translate-y-0.5"
                    >
                        Giriş Yap
                    </button>

                    <p className="text-meta text-gray-300 mt-6 flex items-center gap-1">
                        <ShieldCheck size={11} /> Teklif Meydanı © {new Date().getFullYear()}
                    </p>
                </div>
            </div>
        );
    }

    // bkz. dosya başı pageWidgetsLoaded notu.
    // 2026-09-01, Gökay bg-slate-50 denemesini "sevmedim geri al" dedi —
    // bg-white'a GERİ ALINDI.
    // 2026-09-03, Gökay: "ana sayfanın arka alanını hafif gri renk
    // yapalım" — bkz. aşağıdaki asıl içerik sarmalayıcısındaki (yaklaşık
    // 60 satır aşağıda) AYNI notun TAM açıklaması. Yükleniyor ekranı da
    // (bu blok) o değişiklikle TUTARLI kalsın diye (beyazdan griye ani
    // bir "flaş" olmasın) aynı `bg-gray-50`'ye çevrildi. ÖNEMLİ: bu
    // `bg-slate-50` DEĞİL — o, 2026-09-01'de reddedilen, MAVİMSİ bir ton
    // (Tailwind'in slate paleti); burada kullanılan `gray-50` NÖTR/saf
    // gri, farklı bir palet.
    // 2026-09-03, Gökay: "ana sayfa açılırken kare şeklinde bir tanıtım
    // yazısı açılsın ... IntroTextAnimation içeriğini bu açılış kısmında
    // gösterelim" denenmişti (IntroTextAnimation ortalanmış bir kart
    // olarak gösteriliyordu), ardından "ilk başta gözüken IntroTextAnimation'u
    // kaldır" denilerek GERİ ALINDI — yükleniyor ekranı eski haline (küçük
    // dönen spinner) döndü.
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
            {/* 2026-09-03, Gökay: "ana sayfanın arka alanını hafif gri
                renk yapalım" — kök sarmalayıcı `bg-white`'tan (bkz. aşağı,
                Revizyon "sayfanın arka alanını tam beyaz yap" notu — o
                istek zamanında geçerliydi, artık BU yeni istekle
                GÜNCELLENDİ) çok açık/nötr bir griye (`bg-gray-50`)
                çevrildi. Kartların/satırların KENDİ arka planları
                (`bg-white` — talep listesi, CTA kutuları, harita/kategori
                panelleri vb.) DOKUNULMADI; artık bu açık gri zemin
                sayesinde o beyaz kartlar daha belirgin/ayrışık duruyor. */}

            {/* Özel Animasyonlar için Style Bloğu */}
            <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

        /* 2026-09-29: canlı giriş/teklif vurguları indigo yerine nötr —
           talepler bölümü "çok renkli olmasın" isteğiyle sadeleştirildi. */
        @keyframes demandSlideIn {
          0%   { opacity: 0; transform: translateY(-10px); background-color: rgba(17,24,39,0.04); }
          60%  { opacity: 1; transform: translateY(0); }
          100% { opacity: 1; transform: translateY(0); background-color: transparent; }
        }
        .animate-demand-in { animation: demandSlideIn 1.1s ease-out; }

        @keyframes demandBump {
          0%   { transform: scale(1); }
          35%  { transform: scale(1.3); color: #111827; }
          100% { transform: scale(1); }
        }
        .animate-demand-bump { animation: demandBump 0.6s ease-out; }

        /* 2026-08-25, Gökay: "anasayfa arka planı çok sade, kurumsal
           yapıya uygun animasyonlu efektler" isteği — çok düşük opaklıkta,
           yavaşça yer değiştiren iki "aurora" leke + soluk nokta ızgarası.
           Kurumsal ciddiyeti bozmasın diye opaklık bilerek çok düşük
           tutuldu (bkz. aşağıdaki inline stiller), sadece dikkatli
           bakınca fark edilir. */
        @keyframes auroraDrift {
          0%   { transform: translate(-4%, -4%) scale(1); }
          50%  { transform: translate(4%, 3%) scale(1.08); }
          100% { transform: translate(-4%, -4%) scale(1); }
        }
        .aurora-blob { animation: auroraDrift 22s ease-in-out infinite; }

        @keyframes gridBreathe {
          0%, 100% { opacity: 0.05; }
          50%      { opacity: 0.08; }
        }
        .dot-grid { animation: gridBreathe 7s ease-in-out infinite; }

        @media (prefers-reduced-motion: reduce) {
          .aurora-blob, .dot-grid { animation: none; }
        }
      `}</style>

            <Header
                showCategoryMenuToggle
                isMobileMenuOpen={isMobileMenuOpen}
                onMobileMenuToggle={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            />

            {!isDesktop && (
                <MobileDrawer open={isMobileMenuOpen} onClose={closeMobileMenu} title="Kategoriler">
                    <CategoryAccordionSidebar selected={selectedCategory}
                                              onSelect={slug => { handleCategoryTabClick(slug); closeMobileMenu() }} />
                </MobileDrawer>
            )}

            {/* Anasayfa tanıtım/onboarding turu — 2026-08-20, Gökay: "hepsini
                yapalım gerektiğinde bunu adminden kapatabilelim". Görünür bir
                şey render etmiyor, sadece admin ayarını (GET /site-settings)
                kontrol edip driver.js turunu tetikliyor — bkz.
                components/home/HomepageTour.jsx. */}
            <HomepageTour />

            {/* ANA İÇERİK - HOME VİEW */}
            {/* 2026-08-25 DÜZELTME, Gökay: "hâlâ görünmüyor" — `relative` TEK
                BAŞINA yeni bir "stacking context" oluşturmuyor (z-index
                belirtilmemişse), bu yüzden aşağıdaki dekoratif katmandaki
                -z-10 buradan kaçıp çok daha üstteki bir ata bağlamına
                (neredeyse sayfanın en altına, body'nin arkasına) düşüyordu —
                opaklığı ne kadar artırsam boşuna, hiçbir zaman görünmüyordu.
                `isolate` EXPLICIT olarak yeni bir yerel stacking context açar,
                -z-10 artık SADECE bu sarmalayıcı İÇİNDE (main'in arkasında,
                ama kendi arka planının önünde) kalır.
                2026-09-02, Gökay: "harita panelinde sağ üst köşedeki talep
                butonunun dalga boyları sadece harita paneli içinde
                gözüküyor, panel dışına doğru yayılım gösterebilir, sanırım
                z-index'den kaynaklanıyor" — HAKLI: `overflow-hidden` KÖK
                SEBEPTİ. Bu class SADECE yukarıdaki -z-10 aurora/nokta
                dekoratif katmanını (mor blob'lar) taşırmasın diye
                eklenmişti — o katman "sayfanın arka alanını tam beyaz yap"
                isteğiyle ÇOKTAN kaldırılmıştı (bkz. az aşağıdaki not), yani
                `overflow-hidden` artık HİÇBİR ŞEYİ taşmaktan korumuyordu,
                sadece CityDemandMap.jsx'teki QuickCreateButtons FAB'ının
                sinyal halkalarını (qcb-wave) bu sarmalayıcının sınırında
                KESİYORDU. KALDIRILDI — `isolate` (stacking context, taşma/
                clip ile ilgisi yok) KORUNDU. */}
            <div className="relative isolate flex flex-col flex-1 w-full">

                {/* 2026-09-01, Gökay: "sayfanın arka alanını tam beyaz yap" — mor
                    aurora blob'lar + noktalı grid dekoratif katmanı (2026-08-25
                    düzeltmesiyle görünür hale getirilmişti) TAMAMEN KALDIRILDI,
                    başka bir dekoratif katman eklenmedi. Kök sarmalayıcının rengi
                    (yukarıda) 2026-09-03'te `bg-white` → `bg-gray-50`'ye
                    güncellendi (bkz. o dosyanın kendi notu) — buradaki karar
                    (dekoratif katman eklenmemesi) hâlâ geçerli, sadece renk
                    DEĞERİ değişti. */}

                <main className={`max-w-site mx-auto w-full px-4 ${HOME_TOP_GAP} pb-6 flex-1`}>
                    <h1 className="sr-only">Teklif Meydanı — ne almak istediğinizi yazın, satıcılar size teklif versin</h1>
                    {/* 2026-09-05, Gökay: "pankartların gözüktüğü aralığın
                        yüksekliğini biraz artıralım, header ile ana sayfa
                        gövdesi arasında 100px'lik yaklaşık bir boşluk olsun" —
                        üst dolgu `py-6` (24px üst/alt) yerine PAGE_TOP_GAP
                        (bkz. components/layout/PageMain.jsx — 2026-09-25,
                        Gökay: "diğer tüm sayfalarda da aynı olsun, her
                        sayfada ayrı ayrı olmasın" — artık TEK sabit, tüm
                        sayfalar aynı yerden okuyor) — Header ile aşağıdaki gri harita paneli
                        arasındaki boşluk artık ~100px, bu da OfferPlacards'ın
                        (bkz. CityDemandMap.jsx) panelin üstüne doğru
                        yükseldiği alanı da orantılı olarak büyütüyor —
                        pankartlar artık Header'a bu kadar yakın/örtüşür
                        durmuyor, daha ferah bir aralıkta beliriyorlar. */}

                    <PageGrid
                        leftSpan={3}
                        centerSpan={pageWidgets.right_widgets.length > 0 ? 8 : 12}
                        rightSpan={4}
                        wrapCenter={false}
                        left={isDesktop &&
                            <div className="space-y-4">
                                {/* 2026-09-01, Gökay: "sol tarafdaki yeni talep ekle butonunu,
                                    harita tarafında 'Şehrine Göre Keşfet...' yazısının altına
                                    al" — QuickCreateButtons ARTIK BURADA DEĞİL, taşındı: bkz.
                                    CityDemandMap.jsx (harita kartının sol buton sütunu,
                                    açıklama notunun altı).
                                    2026-09-01, Gökay kendi yazdığı React kodunu vererek:
                                    "bu kodu ana sayfada sol taraftaki talep butonunun altına
                                    uyarla, style yapısı aynen korunsun içerik aynen korunsun
                                    şimdilik gerçek kategorileri bağlama" — akordeon kategori
                                    menüsü, BİREBİR verilen kod/stil ile. Şu an sabit/kurgusal
                                    menuData kullanıyor (bkz. o dosyanın başındaki uyarı notu)
                                    — gerçek kategori API'sine BİLEREK bağlanmadı. */}
                                {/* 2026-09-03, Gökay: önce "kategori menüsünün hemen üstüne
                                    aynı şekilde Almak İstiyorum diye bir başlık ve açılan bir
                                    menü" istendi, sonra ekran görüntüsüyle "bu menüyü sevmedim,
                                    bunun yerine buton menülerden bırakalım" denip GERİ ALINDI —
                                    bkz. BuyIntentMenu.jsx'in kendi Revizyon 1/2 notu (TAM
                                    mekanizma/tıklama hedefleri orada). Artık açılıp kapanan bir
                                    şey YOK, iki düz "Emlak/Araç Almak İstiyorum" butonu. `space-y-4`
                                    (bu sarmalayıcı) sayesinde CategoryAccordionSidebar ile
                                    arasında otomatik boşluk var, ayrı bir margin eklemeye
                                    gerek kalmadı.
                                    2026-09-03, Gökay: "Ana sayfadaki kategori menüsünü kes ve
                                    birebir aynı şekilde talepler/il/Kahramanmaraş ... sayfasına
                                    koy" denendi (CategoryAccordionSidebar buradan kaldırılmıştı),
                                    hemen ardından "geri al sevmedim" dendi — <CategoryAccordionSidebar />
                                    TEKRAR buraya kondu, CityDemandsPage.jsx de kendi eski
                                    (CategorySidebarMenu) haline döndü. */}
                                {/* 2026-11-11, Gökay: "Almak / Satmak istiyorum" sekmeli arduvaz kart (IntentCard). */}
                                {/* 2026-11-13, Gökay: "bunu anasayfaya uyarlayalım" — W65 birleşik kart, W01 (IntentCard)
                                    + W02 (CategoryAccordionSidebar) yerine. Satır = listeyi süzer, + = talep/ilan. */}
                                {/* 2026-11-16: alıcıya o anki en önemli durum (opsiyon bitiyor / yeni teklif) — W68/W69. */}
                                <HomeAttention stacked />
                                {/* 2026-11-17, Gökay: sol menü yalnızca "Almak istiyorum" (talep oluşturma) — W74.
                                    Uzman hesabı talep oluşturmadığı için uzmana W65'in satış hali gösterilir. */}
                                <IntentCategoryCard buyOnly={!isAgent} selected={selectedCategory} onSelect={handleCategoryTabClick} />
                                {/* 2026-11-13: kişisel widget (veri yoksa görünmez) — bkz. HomeWidgets.jsx.
                                    Aynı gün Gökay: Taleplerim (W03), En çok aranan (W06), Şehrinde bugün (W07),
                                    Son anlaşmalar (W08), Öne çıkan uzmanlar (W09) "şimdilik anasayfadan kaldıralım"
                                    — Widget Kütüphanesi'nde (/widget) duruyorlar. */}
                                <AgentMatchesWidget />
                                <RadarWidget />
                                {/* 2026-10-07: sponsorlu alan (300×250) — bkz. AdSlot.jsx */}
                                <AdSlot placement="home_sidebar" variant="box" il={adCity} />
                            </div>
                        }
                        center={
                            // 2026-09-02, Gökay: "pankartlar gözükmüyor ... acaba
                            // duman efektinin z index inde mi kalıyor" — DevTools'ta
                            // kanıtlandı: SORUN Z-INDEX DEĞİLDİ. Bu sarmalayıcının
                            // `overflow-hidden`'ı, içindeki CityDemandMap.jsx'in
                            // panelin ÜST kenarını aşıp yükselmesi gereken
                            // OfferPlacards.jsx pankartlarını fiziksel olarak
                            // KESİYORDU (zorla verilen z-index:9999 + katı arka plan
                            // bile hiçbir şeyi göstermedi — kesin kanıt). Bu class
                            // BİREBİR AYNI türden bir soruna daha önce de (bkz.
                            // yukarıdaki 2026-09-02 tarihli, QuickCreateButtons'ın
                            // dalga halkaları hakkındaki not) yol açmıştı.
                            //
                            // İLK DÜZELTME (`overflow-x-hidden`) YANLIŞ ÇIKTI — "yine
                            // gözükmedi" sonrası canlı sitede TEKRAR DevTools ile
                            // kanıtlandı: CSS'in az bilinen bir kuralı gereği, bir
                            // eksen (`overflow-x`) "visible" DIŞINDA bir değer
                            // (`hidden`) alınca, DİĞER eksenin (`overflow-y`)
                            // hesaplanan değeri — SİZ AÇIKÇA "visible" yazsanız BİLE —
                            // otomatik olarak "auto"YA DÖNÜŞÜYOR (bkz. CSS Overflow
                            // spesifikasyonu: "if one is neither visible nor clip,
                            // the other computes to auto"). "auto" da tıpkı "hidden"
                            // gibi bir SCROLL/CLİP KAPSAYICISI oluşturuyor — yani
                            // `overflow-x-hidden` YAZINCA, `overflow-y` GERÇEKTE HİÇBİR
                            // ZAMAN "visible" OLAMIYOR, dikey taşma YİNE KESİLİYORDU.
                            // Bu kombinasyon (yatayı kes, dikeyi kesme) CSS'te SADECE
                            // overflow: clip + overflow-clip-margin gibi daha yeni/
                            // farklı bir mekanizma ile mümkün, basit overflow-x/y
                            // ikilisiyle MÜMKÜN DEĞİL. Aşağıdaki "KATEGORİ SEKMELERİ"
                            // şeridi zaten KENDİ `overflow-x-auto`'suna sahip olduğu
                            // için bu dış sarmalayıcının yatay taşmayı ayrıca
                            // engellemesine gerek YOKTU — bu yüzden class TAMAMEN
                            // KALDIRILDI (aynı dosyadaki, yukarıdaki 2026-09-02
                            // tarihli diğer overflow-hidden düzeltmesiyle AYNI
                            // sonuca varıldı).
                            <div>

                        {pageWidgets.middle_widgets.length > 0 && (
                            <div className="flex flex-col gap-4 mb-6">
                                <FormWidgets widgets={pageWidgets.middle_widgets} />
                            </div>
                        )}


                        {/* ŞEHRİNE GÖRE KEŞFET — 2026-08-19, Gökay isteği: taleplerin hemen
                            üstüne, il bazlı harita (bkz. components/home/CityDemandMap.jsx).
                            hoveredCity/cityStats artık BURADA (HomePage) yönetiliyor.
                            2026-08-30: haritanın üstündeki yatay CityStatsSidePanel şeridi
                            KALDIRILDI — Gökay: "harita üzerindeki alana gerek kalmadı" (artık
                            aynı 3 istatistik, hover edilen ilin YANINDA açılan bir pop-up ile
                            gösteriliyor, bkz. CityDemandMap.jsx Revizyon 17). */}
                        {/* 2026-11-09: telefonda asıl iş (talep oluştur) haritadan önce. Üstteki
                            boşluğa çekiliyor; altındaki 100px slogan/pankart alanı (bkz.
                            CityDemandMap — haritanın üstüne yükselirler). */}
                        {!isDesktop && <HomeAttention className="mb-4" />}
                        {!isDesktop && <div className="mb-[100px]"><IntentCategoryCard buyOnly={!isAgent} selected={selectedCategory} onSelect={handleCategoryTabClick} /></div>}

                        <div data-tour="city-map">
                            <CityDemandMap
                                hoveredCity={hoveredCity}
                                onHoverCity={setHoveredCity}
                                cityStats={cityStats}
                            />
                        </div>

                        {/* 2026-11-13: telefonda kişisel widget haritanın altında (masaüstünde sol sütunda). */}
                        {!isDesktop && (
                            <div className="mt-4 empty:hidden">
                                <AgentMatchesWidget />
                            </div>
                        )}

                        {/* Telefon/tablet: talep oluşturma butonları sol sütun yerine
                            burada, haritanın ALTINDA (üstündeki alan sloganlar ve
                            pankartlar için — bkz. CityDemandMap/IntroSlogans). */}

                        {/* KATEGORİ SEKMELERİ — 2026-08-20, Gökay isteği (referans ekran
                            görüntüsü): "aşağıdaki ilanları resimdeki tab menu şeklinde
                            Ana kategori isimleri ile göster". "Tümü" + kök kategoriler,
                            aktif sekme kalın siyah + mor alt çizgi, altında ince bir
                            ayraç — tıklayınca demandsları o kategoriyle yeniden çeker
                            (bkz. yukarıdaki handleCategoryTabClick).
                            Revizyon 2 (Gökay: "tab menülere anakategorilerden gelen
                            ikonları bırak ve puntolar daha büyük olsun, aktif menünün
                            alt tarafındaki çizgi borderi daha kalın olsun") — kategori
                            ikonu (admin'de seçilen, CategoryTree.jsx/QuickCreateButtons.
                            jsx'teki AYNI fieldIconComponent çözümlemesi) eklendi, yazı
                            text-sm'ten text-base'e büyüdü, aktif alt çizgi border-b-2'den
                            border-b-[3px]'e kalınlaştı.
                            Revizyon 3 (2026-09-03, Gökay hazır bir React kodu vererek:
                            "anasayfadaki ilanlar bölümünü böyle yap" denedi, sonra
                            "sevmedim geri al" dedi) — beyaz kart çerçeveli liste, başlık
                            şeridi ve "Sırala / Filtrele" butonu TAMAMEN GERİ ALINDI,
                            sekmeler + liste ESKİ (Revizyon 2) haline döndürüldü.
                            Revizyon 4 (2026-09-29, Gökay: "tüm ilanlar yazısını tüm talepler
                            diye değiştir, kategori menüsündeki ikon paketini kullan, çok
                            renkli olmasın, kurumsal profesyonellikte bir görünüm") —
                            ikonlar artık CategoryIcon.jsx'ten (sol menüyle aynı: Emlak ev,
                            Vasıta FA araba) ve renksiz (aktifte gray-900, pasifte gray-400);
                            sitenin mor vurgusu SADECE aktif sekmenin 2px alt çizgisinde
                            kaldı. Yazılar text-base'ten 14px'e indi, pasif sekmeler de
                            okunur (gray-500). Sağdaki link "Tüm Talepler" oldu, mor yerine
                            nötr gri + ok. Ekran okuyucular için tablist/tab/aria-selected,
                            klavye için focus-visible halkası eklendi; mobilde yatay kayan
                            şeridin kaydırma çubuğu gizlendi (hide-scrollbar). */}
                        {/* 2026-11-17, Gökay onayı: yeni gelen sistemi anlasın — W72 tek satırlık "nasıl çalışır". */}
                        <HowItWorksStrip className="mb-5" />

                        <div data-tour="category-tabs" className="mb-3 flex items-end gap-6 border-b border-gray-200">
                            <div role="tablist" aria-label="Talep kategorileri" className="flex items-end gap-6 overflow-x-auto hide-scrollbar min-w-0">
                                {[{ id: "all", slug: "", name: "Tümü" }, ...categoryTabs].map(cat => {
                                    const active = selectedCategory === cat.slug
                                    return (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            onClick={() => handleCategoryTabClick(cat.slug)}
                                            className={`-mb-px flex-shrink-0 flex items-center gap-2 pb-3 pt-1 text-emph whitespace-nowrap border-b-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40 rounded-t-sm ${
                                                active
                                                    ? "border-purple-700 font-semibold text-gray-900"
                                                    : "border-transparent font-medium text-gray-600 hover:text-gray-900 hover:border-gray-300"
                                            }`}
                                        >
                                            {cat.slug && (
                                                <CategoryIcon
                                                    slug={cat.slug}
                                                    icon={cat.icon}
                                                    size={15}
                                                    className={active ? "text-gray-900" : "text-gray-400"}
                                                />
                                            )}
                                            {cat.name}
                                        </button>
                                    )
                                })}
                            </div>

                            {/* TÜM TALEPLER — 2026-08-20, Gökay isteği: sekme menüsünün en
                                sağına, tıklanınca il/ilçe/mahalle + kategoriye özel
                                (Vasıta: marka/model/km/yıl, Emlak: ayrı alanlar) detaylı
                                filtreleme sunan "Talep Pazaryeri" sayfasına (bkz.
                                MarketPage.jsx, zaten mevcuttu) götüren bir link. ml-auto
                                ile sekme sayısından bağımsız her zaman en sağda kalır;
                                sekme şeridinin DIŞINDA olduğu için mobilde kaydırınca
                                kaybolmuyor. */}
                            <Link
                                to="/market"
                                className="ml-auto flex-shrink-0 flex items-center gap-1 pb-3 pt-1 text-body font-semibold text-gray-600 hover:text-gray-900 whitespace-nowrap transition-colors group/all outline-none focus-visible:ring-2 focus-visible:ring-purple-500/40 rounded-lg"
                            >
                                Tüm Talepler
                                <ArrowRight size={14} className="transition-transform group-hover/all:translate-x-0.5" />
                            </Link>
                        </div>

                        {/* TALEPLER — 2026-09-26, Gökay 3. geri bildirim: "padding değerini
                            sıfırla, arka gri alanı kaldır, item arka alanlarını hafif sarı
                            renkte yap" — dış gri sarmalayıcı (bg-gray-200 + dolgu) tamamen
                            kaldırıldı, liste artık doğrudan sayfa zemininin üzerinde.
                            6. geri bildirim ("sarı rengi kaldır, tamamiyle beyaz renk olsun,
                            köşeler hafif radius olsun") — satırların (bkz. DemandRow.jsx)
                            arka planı tekrar beyaza döndü, köşelere hafif `rounded-md`
                            eklendi; buradaki skeleton da AYNI şekilde güncellendi. */}
                        <ul
                            ref={listRef}
                            data-tour="demand-list"
                            aria-busy={demandsLoading || demandsRefreshing}
                            className={`flex flex-col relative transition-opacity duration-200 ${demandsRefreshing ? "opacity-50 pointer-events-none" : "opacity-100"}`}
                        >
                            {demandsLoading ? (
                                // 2026-09-29: iskelet artık gerçek satırın (DemandRow.jsx) şeklini
                                // taklit ediyor — ikon kutusu + iki metin çizgisi + buton —
                                // veri gelince içerik "zıplamasın".
                                [...Array(6)].map((_, i) => (
                                    <li key={i} className="bg-white border border-gray-200 rounded-md mb-2 flex items-center gap-3 p-2.5 skeleton" aria-hidden="true">
                                        <div className="w-9 h-9 rounded-md bg-gray-100 flex-shrink-0" />
                                        <div className="flex-1 space-y-2">
                                            <div className="h-3 w-1/2 bg-gray-100 rounded" />
                                            <div className="h-2.5 w-1/4 bg-gray-100 rounded" />
                                        </div>
                                        <div className="w-16 h-7 rounded-md bg-gray-100 flex-shrink-0" />
                                    </li>
                                ))
                            ) : demands.length === 0 ? (
                                // 2026-09-26 (5. geri bildirim, Gökay: "talep bulunamadığı zaman
                                // arka alanı kaldır") — boş-durum kartı arka plansız kalıyor
                                // (kenarlıksız çerçeve dışında şeffaf), diğer satırlardan farklı.
                                // 2026-09-29: yazılar okunur kontrasta çekildi (gray-300 zeminde
                                // neredeyse görünmüyordu) + pazaryerine yönlendiren bir çıkış eklendi.
                                // 2026-11-09 yayın öncesi: hiç filtre yokken "bu filtrelere uyan
                                // talep yok" yanıltıcıydı (yayının ilk günlerinde site boş olacak).
                                (selectedCategory || loc.selectedProvince) ? (
                                <li className="border border-gray-200 rounded-md p-10 text-center">
                                    <p className="text-sm font-semibold text-gray-600">Bu filtrelere uyan talep bulunamadı</p>
                                    <p className="text-xs text-gray-500 mt-1">Farklı bir il/ilçe ya da kategori deneyin</p>
                                    <Link to="/market" className="inline-flex items-center gap-1 mt-4 text-body font-semibold text-gray-700 hover:text-gray-900">
                                        Tüm Talepler <ArrowRight size={14} />
                                    </Link>
                                </li>
                                ) : (
                                // 2026-11-09: site boşken tek buton yerine hızlı başlangıç
                                // kartları (soldaki "Ücretsiz Talep Oluştur" ile aynı butonu
                                // ikinci kez göstermiyoruz). Uzman hesabı talep açamaz → butonu
                                // (Portföye İlan Ekle) görür.
                                <li className="bg-white rounded-lg shadow-sm px-5 py-8 sm:px-8">
                                    <p className="text-title font-semibold text-gray-900 text-center">{isAgent ? "Henüz açık talep yok" : "Ne arıyorsunuz?"}</p>
                                    <p className="text-body text-gray-600 mt-1.5 max-w-md mx-auto leading-relaxed text-center">
                                        {isAgent
                                            ? "Alıcılar talep oluşturdukça burada görünecek. Portföyünüzü şimdiden ekleyin; eşleşen talepler size bildirilsin."
                                            : "Seçin ve ne istediğinizi yazın; onaylı galeri, emlak ofisi ve satıcılar size teklif göndersin. Ücretsiz, bütçeniz gizli kalır."}
                                    </p>
                                    {isAgent ? (
                                        <div className="max-w-[300px] mx-auto mt-5 text-left"><CreateDemandButton /></div>
                                    ) : (
                                        <ul className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
                                            {QUICK_START.map(q => (
                                                <li key={q.slug}>
                                                    <Link to={`/demands/create/${q.slug}`}
                                                          className="group h-full flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:border-purple-300 hover:bg-purple-50/40 transition-colors">
                                                        <span className="w-9 h-9 rounded-md bg-gray-100 text-gray-700 group-hover:bg-brand group-hover:text-ink flex items-center justify-center shrink-0 transition-colors">
                                                            <CategoryIcon slug={q.slug} icon={q.icon} size={16} />
                                                        </span>
                                                        <span className="min-w-0">
                                                            <span className="block text-body font-semibold text-gray-900 truncate">{q.label}</span>
                                                            <span className="block text-label text-gray-500 truncate">{q.hint}</span>
                                                        </span>
                                                    </Link>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </li>
                                )
                            ) : demands.map((d, i) => (
                                // 2026-08-21, Gökay: UX incelemesi — bu satır markup'ı
                                // CityDemandsPage.jsx'te BİREBİR AYNI şekilde elle
                                // tekrar ediliyordu, artık paylaşılan tek bileşen
                                // (bkz. components/demand/DemandRow.jsx). rowRef/
                                // _removing/_bump SADECE bu sayfadaki canlı Reverb
                                // izleme animasyonları için — DemandRow'da opsiyonel.
                                // 2026-10-07: 6. talepten sonra (liste kısaysa sonda) sponsorlu alan — bkz. AdSlot.jsx.
                                <Fragment key={d.id}>
                                <DemandRow
                                    demand={d}
                                    rowRef={el => { if (el) rowRefs.current[d.id] = el; else delete rowRefs.current[d.id]; }}
                                />
                                {isAdAfter(i, demands.length) && <li className="list-none mb-2"><AdSlot placement="list_inline" variant="banner" il={adCity} category={selectedCategory ? selectedCategory.split(",")[0] : undefined} /></li>}
                                </Fragment>
                            ))}
                        </ul>
                            </div>
                        }
                        right={
                            pageWidgets.right_widgets.length > 0
                                ? <FormWidgets widgets={pageWidgets.right_widgets} />
                                : null
                        }
                    />
                </main>
            </div>

            {/* NASIL ÇALIŞIR — 2026-09-26, Gökay: "Nasıl Çalışır? anasayfadaki
                burayı iptal et" — bölüm TAMAMEN kaldırıldı. Önceki amacı
                (2026-08-21, UX incelemesi): "Almak İstiyorum"/"Satmak
                İstiyorum" akışlarını 3'er adımlık basit bir anlatımla
                açıklamaktı — Gökay artık bu açıklamayı anasayfada istemiyor. */}

            {/* KAYDOL ÇAĞRISI (CTA) — 2026-09-29, Gökay: "Geç Kalmayın ...
                bölümünü kaldıralım" — bölüm TAMAMEN kaldırıldı. Önceki amacı
                (2026-08-20): misafir kullanıcıya Footer'ın hemen üstünde
                "Geç Kalmayın" başlığı + "Ücretsiz Kaydol" butonu göstermekti. */}

            {/* FOOTER */}
            <Footer />
        </div>
    );
}
